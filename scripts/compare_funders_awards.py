"""從入圍者這邊比：金曲獎、金音創作獎的入圍者，有多少拿過各單位的音樂補助。

    python3 scripts/fetch_music_awards.py      # 先產生 data/music_awards/nominees.csv
    python3 scripts/compare_funders_awards.py

compare_music_awards.py 是從影視局的受補助藝人出發（靠 artist_map 推出的藝人）；
其他單位（國藝會、客委會、原民會、文化部其他司處、地方政府）的名單只有「申請者＋案名」，
沒有藝人對應，所以這裡反過來，拿每位入圍者的名字去比各單位補助的申請者與案名。
影視局也用同一套方法算一次，各單位才能並列。文化部的影視司、藝發司、傳藝中心、人文司、交流司
在總表合成「文化部其他司處」一欄，臺北、新北、新竹、臺中（新聞局、文化局）、臺南、高雄、花蓮合成「地方政府」一欄，
逐單位的數字在「各單位的音樂補助有多少給了入圍者」。

入圍者怎麼取名字：
- 金曲獎只看演唱類、演奏類。個人獎（作曲、編曲、製作人…）取入圍者；出版獎的入圍者若是專輯名（《…》），
  改取署名欄的演唱者、演奏者。
- 括號裡只有一個名字的當本名（「鶴 The Crane（林泰羽）」），列了多人的是團員，不拿來比。
- 別名規則沿用 build_artist_aliases.py 的 aliases()（中英文拆開、太短太常見的不收）。
- 有共同別名的入圍者合併成同一位（「Suming 舒米恩」「舒米恩・魯碧」）；別名包含另一位的別名（至少 3 字）
  也合併（「羅思容」「羅思容與孤毛頭樂團」）。

人工確認過藝人的補助（data/awards/artist_review.csv、data/funders/artist_review.csv 填 Y 的列，套用 artist_names.csv）：
案名沒寫藝人名也算，只要確認的藝人和入圍者有共同別名（funder_matches.csv 的 where 記為「人工確認」）。
網站自動判定藝人的補助也一樣（影視局：artist_map.csv 的 high／medium 套用 artist_names.csv；其他單位：
申請者對得上 artist_aliases.json 的別名），用這位藝人在別名檔裡的全部別名比（where 記為「網站藝人」）：
大支的補助寫「Dwagie」、案名寫專輯名的，靠這裡接上入圍紀錄。

補助年度限 107–115 年，和獎項範圍一致。

輸出到 data/music_awards/：
- funder_matches.csv：每一筆「入圍者 × 補助案」
- nominees_funding.csv：每位入圍者的入圍／得獎年與各單位補助金額
- funders_summary.md：統計
- funders_summary.json：同樣的統計，加上每位入圍者的入圍紀錄與對到的補助案，給 build_site_data.py 放上網站

限制：同名不同人會誤判，確認過的放進 EXCLUDE / FALSE_CONTEXT / ROW_VETO；
原民會有「某某等15人」這種彙總列，個別受補助者看不到，會低估。
新北市文化局的個人申請者名字遮了一字（林○光），比不到。
影視司的票券實名制補助給演唱會主辦單位，案名有藝人名就算該藝人，雖然錢不是給藝人本人。
"""
import csv, json, re, sys, collections, unicodedata
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
sys.path.insert(0, str(ROOT / 'scripts'))
from build_artist_aliases import aliases as make_aliases  # noqa: E402

NOMINEES = ROOT / 'data/music_awards/nominees.csv'
OUTDIR = ROOT / 'data/music_awards'
YEARS = range(107, 116)
# 單位 → (檔案, 總表的欄)。awards.csv 格式（影視局、影視司）的年度從公告標題取
FUNDERS = {
    '影視局': (ROOT / 'data/awards/awards.csv', '影視局'),
    '影視司': (ROOT / 'data/funders/moc-306/awards.csv', '文化部其他司處'),
    '藝發司': (ROOT / 'data/funders/moc-53/grants.csv', '文化部其他司處'),
    '傳藝中心': (ROOT / 'data/funders/moc-47/grants.csv', '文化部其他司處'),
    '人文司': (ROOT / 'data/funders/moc-35/grants.csv', '文化部其他司處'),
    '交流司': (ROOT / 'data/funders/moc-37/grants.csv', '文化部其他司處'),
    '國藝會': (ROOT / 'data/funders/ncaf/grants.csv', '國藝會'),
    '客委會': (ROOT / 'data/funders/hakka/grants.csv', '客委會'),
    '原民會': (ROOT / 'data/funders/cip/grants.csv', '原民會'),
    '臺北市文化局': (ROOT / 'data/funders/taipei-culture/grants.csv', '地方政府'),
    '新北市文化局': (ROOT / 'data/funders/ntpc-culture/grants.csv', '地方政府'),
    '新竹市文化局': (ROOT / 'data/funders/hsinchu-city-culture/grants.csv', '地方政府'),
    '臺中市新聞局': (ROOT / 'data/funders/taichung-news/grants.csv', '地方政府'),
    '臺中市文化局': (ROOT / 'data/funders/taichung-culture/grants.csv', '地方政府'),
    '臺南市文化局': (ROOT / 'data/funders/tainan-culture/grants.csv', '地方政府'),
    '高雄市文化局': (ROOT / 'data/funders/kaohsiung-culture/grants.csv', '地方政府'),
    '花蓮縣文化局': (ROOT / 'data/funders/hualien-culture/grants.csv', '地方政府'),
}
COLS = list(dict.fromkeys(c for _, c in FUNDERS.values()))
# 會比中別的東西的入圍者別名（人工確認過）：一般英文字、嵌在別的詞裡的短名、和劇目同名的專輯名
EXCLUDE = {'Faye',      # Faye 飛（詹雯婷）和飛鴻 FayeHong 不是同一組
           'Friends', 'Peter', 'Sarah', 'Slow', 'SHOU', 'small',
           'Junior',    # SUPER JUNIOR
           '陳冠宇',    # 同名的古典鋼琴家（國藝會、交流司、新竹）比金曲入圍的陳冠宇常見得多
           '小米',      # 小米收穫祭
           '頑童',      # 《頑童與魔法》、頑童音樂製作
           '馬克',      # 查馬克．法拉屋樂
           '十七',      # 第十七屆
           '遠行',      # 十萬八千公里的遠行
           '家和萬事興',  # 戲曲劇目
           '擁抱',      # 與世界擁抱的貝多芬（Maava 擁抱另有完整別名）
           '真愛',      # 真愛桃花源（Makav 真愛另有完整別名）
           '高飛',      # 雲雀高飛
           }
# 別名出現在這些字串裡時不算：別的團體、活動或同名的人
FALSE_CONTEXT = {
    'JADE': ['Jade Music'],          # 加拿大 Jade Music Fest
    'Bazaar': ['Bazaar REC'],        # 黃子軒樂團的計畫名
    'Musa': ['MUSA 奔放'],
    'TRASH': ['Pink Trash'],
    '康康': ['康康康'],
    '張三': ['張三李四'],
    '戴曉君': ['戴曉君獨唱音樂會', '筠聲合唱團戴曉君'],   # 筠聲合唱團的聲樂家
    '嚴俊': ['嚴俊傑'],
    '樂夏': ['管樂夏令營'],
    '賽克': ['馬賽克'],
    '布萊梅': ['布萊梅德意志', '布萊梅弦樂團', '遇見布萊梅'],   # 古典樂團，不是搖滾樂團布萊梅
    '許書豪': ['郭錦慧、許書豪'],     # 古典二重奏，不是歌手許書豪
}
# 整列有這些字串時，這個別名不算（申請者就是同名的另一個人，去掉字串也擋不掉）
ROW_VETO = {'詹佳穎': ['單簧管', '鋼琴獨奏']}   # 高雄的古典鋼琴家詹佳穎，不是 JOYCE 就以斯
FEAT = re.compile(r'\b(?:feat|ft)\b\.?.*', re.I)


def split_names(cell):
    """一格入圍者／署名 → 名字清單。回傳 [(主名, [本名…])]。"""
    out = []
    cell = FEAT.sub('', cell)
    # 先把括號內容抽出來，避免括號裡的「、」被當成分隔
    parts, depth, buf = [], 0, ''
    for ch in cell:
        if ch in '(（【':
            depth += 1
        elif ch in ')）】':
            depth = max(0, depth - 1)
        if depth == 0 and ch in '、／/，,；&＆+':
            parts.append(buf); buf = ''
        else:
            buf += ch
    parts.append(buf)
    for p in parts:
        p = p.strip()
        for q in re.split(r'\s+[xX×]\s+|\s+and\s+', p):
            q = q.strip()
            if not q or q.startswith(('《', '〈', '「')) or '{{' in q:
                continue
            inner = re.findall(r'[(（]([^()（）]*)[)）]', q)
            main = re.sub(r'[(（][^()（）]*[)）]', '', q).strip()
            real = [x.strip() for x in inner if x.strip() and not re.search(r'[、,，]', x)]
            if main:
                out.append((main, real))
    return out


def nominee_names(r):
    if r['award'] == '金曲獎':
        if not re.search(r'演唱類|演奏類', r['group']):
            return []
        if '個人獎' in r['group'] or not r['nominee'].startswith('《'):
            return split_names(r['nominee'])
        names = []
        for c in r['credits'].split('；'):
            if not c.startswith('《'):
                names += split_names(c)
        return names
    return split_names(r['nominee'])


def norm(s):
    return re.sub(r'\s+', '', unicodedata.normalize('NFKC', s)).lower()


def build_entities():
    rows = list(csv.DictReader(open(NOMINEES, encoding='utf-8-sig')))
    ents = []  # {name, aliases:set, noms:[(award, year, winner, category)]}
    for r in rows:
        for main, real in nominee_names(r):
            al = set(make_aliases(main))
            for x in real:
                al |= set(make_aliases(x))
            if al:
                ents.append({'name': main, 'aliases': al,
                             'noms': [(r['award'], int(r['year']), bool(r['winner']), r['category'])],
                             'works': {(r['award'], int(r['year']), r['category']): r['work'] or r['nominee']}})
    # 有共同別名（忽略大小寫、空白）就合併
    par = list(range(len(ents)))

    def find(i):
        while par[i] != i:
            par[i] = par[par[i]]
            i = par[i]
        return i
    owner = {}
    for i, e in enumerate(ents):
        for a in e['aliases']:
            if a in EXCLUDE:  # 一般字（Friends…）不拿來合併不同的入圍者
                continue
            k = norm(a)
            if k in owner:
                par[find(i)] = find(owner[k])
            else:
                owner[k] = i
    # 別名包含另一位的別名（至少 3 字）也算同一位：「羅思容」「羅思容與孤毛頭樂團」、「陳穎達」「陳穎達四重奏」
    keys = sorted(owner, key=len)
    for k in keys:
        if len(k) < 3:
            continue
        for k2 in keys:
            if len(k2) > len(k) and k in k2:
                par[find(owner[k2])] = find(owner[k])
    groups = collections.defaultdict(list)
    for i, e in enumerate(ents):
        groups[find(i)].append(e)
    out = []
    for g in groups.values():
        names = collections.Counter(e['name'] for e in g)
        out.append({'name': names.most_common(1)[0][0],
                    'aliases': sorted({a for e in g for a in e['aliases']}, key=lambda a: (-len(a), a)),
                    'noms': sorted({n for e in g for n in e['noms']}),
                    'works': {k: v for e in g for k, v in e['works'].items()}})
    return out


def matcher(alias):
    bad = FALSE_CONTEXT.get(alias, [])
    veto = ROW_VETO.get(alias, [])
    if re.fullmatch(r'[A-Za-z0-9 .\'&+_-]+', alias):
        rx = re.compile(r'(?<![^\W\d_])' + re.escape(alias) + r'(?![^\W\d_])', re.I)
        test = rx.search
    else:
        test = lambda s: alias in s

    def m(s):
        if any(v in s for v in veto):
            return None
        for b in bad:
            s = re.sub(re.escape(b), ' ', s, flags=re.I)
        return test(s)
    return m


def load_grants():
    out, seen = [], set()
    for funder, (path, _) in FUNDERS.items():
        for r in csv.DictReader(open(path, encoding='utf-8-sig')):
            if 'title' in r:
                y = re.match(r'(\d+)年', r['title'])
                year = int(y.group(1)) if y else 0
                program = re.sub(r'^\d+年\s*', '', r['pointName']).replace('「', '').replace('」', '').strip()
            else:
                year, program = int(r['year'] or 0), r['program']
            if year not in YEARS:
                continue
            key = (funder, year, r['applicant'].strip(), r['caseName'].strip(), r['amount'])
            if 'title' in r and key in seen:  # 獎補助資訊網本身有重複列
                continue
            seen.add(key)
            out.append({'funder': funder, 'year': year, 'program': program, 'applicant': r['applicant'].strip(),
                        'caseName': r['caseName'].strip(), 'amount': int(float(r['amount'] or 0))})
    return out


def load_reviewed():
    """人工確認的藝人（build_site_data.py 也採用的兩份清單），回傳 {補助的鍵: 藝人}。
    案名沒寫藝人名的（「人生換場」行銷企劃是陳竹昇），用名字比對找不到，靠這裡補上。
    影視局 107–108 年網站的申請者、案名欄位錯置，artist_review 記的是修正後的，所以兩欄不分順序；
    年度從公告標題取，和 artist_map 可能差一年（赴國外的計畫年度），在 manual_artist() 容許。"""
    canon = {r['variant']: r['canonical'].strip()
             for r in csv.DictReader(open(ROOT / 'data/awards/artist_names.csv', encoding='utf-8-sig'))}
    out = {}
    def add(funder, year, a, b, artist):
        artist = canon.get(artist, artist)
        if artist and str(year).strip().isdigit():
            out[(funder, int(year), frozenset((a.strip(), b.strip())))] = artist
    for r in csv.DictReader(open(ROOT / 'data/awards/artist_review.csv', encoding='utf-8-sig')):
        if r['confirm'].strip().upper() == 'Y':
            add('影視局', r['year'], r['applicant'], r['caseName'], r['suggested'].strip())
    folder = {path.parent.name: f for f, (path, _) in FUNDERS.items() if path.parent.parent.name == 'funders'}
    for r in csv.DictReader(open(ROOT / 'data/funders/artist_review.csv', encoding='utf-8-sig')):
        if r['confirm'].strip().upper() == 'Y' and r['funder'].strip() in folder:
            add(folder[r['funder'].strip()], r['year'], r['applicant'], r['caseName'], r['artist'].strip())
    return out


def norm_site(s):
    """和 build_site_data.py 的 norm 一樣（申請者比對別名用），先做 NFKC。"""
    return re.sub(r'[\s　「」《》〈〉()（）\-_.,，、:：!！?？\'"]', '', unicodedata.normalize('NFKC', s or '')).lower()


def load_site_artists():
    """網站自動判定的藝人，規則和 build_site_data.py 相同。
    回傳 (影視局 {補助的鍵: 藝人}, 其他單位 {申請者: 藝人}, {藝人: 別名})。"""
    canon = {r['variant']: r['canonical'].strip()
             for r in csv.DictReader(open(ROOT / 'data/awards/artist_names.csv', encoding='utf-8-sig'))}
    moc = {}
    for r in csv.DictReader(open(ROOT / 'data/awards/artist_map.csv', encoding='utf-8-sig')):
        if r['confidence'] not in ('high', 'medium') or not r['artist_guess'].strip():
            continue
        a = canon.get(r['artist_guess'].strip(), r['artist_guess'].strip())
        if a and r['year'].strip().isdigit():
            moc[('影視局', int(r['year']), frozenset((r['applicant'].strip(), r['caseName'].strip())))] = a
    by_applicant, alias_of = {}, {}
    for e in json.load(open(ROOT / 'data/awards/artist_aliases.json', encoding='utf-8')):
        alias_of[e['artist']] = set(e['aliases']) | {e['artist']}
        for n in e['aliases'] + [e['artist']]:
            by_applicant[norm_site(n)] = e['artist']
    return moc, by_applicant, alias_of


def manual_artist(reviewed, g):
    pair = frozenset((g['applicant'], g['caseName']))
    dys = (0, 1, -1) if g['funder'] == '影視局' else (0,)
    return next((reviewed[k] for dy in dys if (k := (g['funder'], g['year'] + dy, pair)) in reviewed), None)


def pct(a, b):
    return f'{a / b:.1%}' if b else '—'


def main():
    ents = build_entities()
    grants = load_grants()
    for e in ents:
        e['match'] = [(a, matcher(a)) for a in e['aliases'] if a not in EXCLUDE]  # 排除的別名只是不比對，入圍者仍算在人數裡
    # 人工確認過藝人的補助：藝人的別名和入圍者的別名有交集就算，不必在申請者或案名裡出現
    reviewed = load_reviewed()
    site_moc, by_applicant, alias_of = load_site_artists()
    manual, manual_where = {}, {}
    for gi, g in enumerate(grants):
        a, where = manual_artist(reviewed, g), '人工確認'
        if not a:
            a = manual_artist(site_moc, g) if g['funder'] == '影視局' else by_applicant.get(norm_site(g['applicant']))
            where = '網站藝人'
        if a:
            manual[gi] = alias_of.get(a, set()) | set(make_aliases(a)) | {a}
            manual_where[gi] = where
    print(f'人工確認的補助 {len(reviewed)} 筆；有藝人的補助共對回 {len(manual)} 筆', file=sys.stderr)
    matches = []
    grant_hit = collections.defaultdict(set)  # grant index → 入圍者
    for e in ents:
        e['funded'] = collections.defaultdict(lambda: [0, 0, set()])
        for gi, g in enumerate(grants):
            text = g['applicant'] + ' | ' + g['caseName']
            a = next((a for a, m in e['match'] if m(text)), None)
            if a:
                where = '申請者' if matcher(a)(g['applicant']) else '案名'
            elif gi in manual and (common := {x for x in manual[gi] & {x for x, _ in e['match']}
                                              if not any(v in text for v in ROW_VETO.get(x, []))}):
                a, where = max(common, key=len), manual_where[gi]
            else:
                continue
            matches.append({'nominee': e['name'], 'alias': a, 'where': where, **g})
            e.setdefault('grants', []).append(g)
            f = e['funded'][g['funder']]
            f[0] += g['amount']; f[1] += 1; f[2].add(g['year'])
            grant_hit[gi].add(e['name'])

    for e in ents:
        e['cols'] = collections.defaultdict(int)
        for x, v in e['funded'].items():
            e['cols'][FUNDERS[x][1]] += v[0]

    with open(OUTDIR / 'funder_matches.csv', 'w', encoding='utf-8-sig', newline='') as f:
        w = csv.DictWriter(f, fieldnames=['nominee', 'alias', 'where', 'funder', 'year', 'program', 'applicant', 'caseName', 'amount'])
        w.writeheader()
        w.writerows(sorted(matches, key=lambda m: (m['nominee'], m['funder'], m['year'])))

    fnames = list(FUNDERS)
    j = lambda xs: ' '.join(map(str, sorted(xs)))
    with open(OUTDIR / 'nominees_funding.csv', 'w', encoding='utf-8-sig', newline='') as f:
        w = csv.writer(f)
        w.writerow(['nominee', 'aliases', '金曲入圍年', '金曲得獎年', '金音入圍年', '金音得獎年'] +
                   [f'{x}{k}' for x in fnames for k in ('金額', '筆數', '年度')])
        for e in sorted(ents, key=lambda e: (-sum(v[0] for v in e['funded'].values()), e['name'])):
            ys = lambda aw, win=False: j({y for a, y, wn, _ in e['noms'] if a == aw and (wn or not win)})
            row = [e['name'], ' / '.join(e['aliases']), ys('金曲獎'), ys('金曲獎', True), ys('金音創作獎'), ys('金音創作獎', True)]
            for x in fnames:
                v = e['funded'].get(x, [0, 0, set()])
                row += [v[0] or '', v[1] or '', j(v[2])]
            w.writerow(row)

    # ---- 統計 ----
    L = ['# 金曲獎、金音創作獎入圍者拿過哪些單位的補助', '',
         '由 `scripts/compare_funders_awards.py` 產生，不要手改。入圍者：金曲獎第 29–37 屆（演唱類、演奏類）、'
         '金音創作獎第 9–17 屆，名單來源為中文維基百科（CC BY-SA 4.0）。補助：107–115 年；'
         '用入圍者名字比對補助的申請者與案名，影視局也用同一方法，所以數字和 `summary.md`（從影視局藝人出發）不完全一樣。', '']
    def subset(award=None, cat=None, win=False):
        return [e for e in ents if any((award is None or a == award) and (cat is None or re.search(cat, c)) and (wn or not win)
                                       for a, _, wn, c in e['noms'])]
    groups = [('金曲獎・全部入圍者', subset('金曲獎')), ('金曲獎・得獎者', subset('金曲獎', win=True)),
              ('金曲獎・歌手（華語）', subset('金曲獎', r'華語|國語')),
              ('金曲獎・歌手（台語）', subset('金曲獎', r'台語|臺語')),
              ('金曲獎・歌手（客語）', subset('金曲獎', r'客語')),
              ('金曲獎・歌手（原住民語）', subset('金曲獎', r'原住民')),
              ('金曲獎・樂團／組合', subset('金曲獎', r'樂團|組合')), ('金曲獎・新人', subset('金曲獎', r'新人')),
              ('金音獎・全部入圍者', subset('金音創作獎')), ('金音獎・得獎者', subset('金音創作獎', win=True)),
              ('兩獎合計・入圍者', subset()), ('兩獎合計・得獎者', subset(win=True))]
    L += ['## 入圍者拿過各單位補助的比例', '',
          '以不重複的入圍者（人或團）計。「文化部其他司處」是影視司、藝發司、傳藝中心、人文司、交流司合計；'
          '「地方政府」是臺北市文化局、新北市文化局、新竹市文化局、臺中市新聞局、臺中市文化局、臺南市文化局、高雄市文化局、花蓮縣文化局合計。'
          '影視司主要是票券實名制補助，錢給演唱會主辦單位，案名寫了藝人名就算到該藝人（華語歌手多半是這種）。', '',
          '| 入圍者 | 人數 | ' + ' | '.join(COLS) + ' | 任一單位 | 影視局以外 |', '|---' * (len(COLS) + 4) + '|']
    for label, es in groups:
        n = len(es)
        cells = [f'{sum(1 for e in es if x in e["cols"])}（{pct(sum(1 for e in es if x in e["cols"]), n)}）' for x in COLS]
        anyf = sum(1 for e in es if e['cols'])
        other = sum(1 for e in es if set(e['cols']) - {'影視局'})
        L.append(f'| {label} | {n} | ' + ' | '.join(cells) + f' | {anyf}（{pct(anyf, n)}） | {other}（{pct(other, n)}） |')

    L += ['', '## 各單位的音樂補助有多少給了入圍者', '',
          '補助案的申請者或案名對得到入圍者就算。各單位抓進來的範圍不同（國藝會、藝發司、傳藝中心包含古典、傳統音樂；'
          '客委會與各縣市文化局包含社區歌謠班；影視司主要是票券實名制，受補助的是演唱會主辦單位），'
          '所以占比的意義不一樣，比較時要看下面的計畫別。', '',
          '| 單位 | 補助筆數 | 補助金額 | 對到入圍者的筆數 | 對到入圍者的金額 | 金額占比 |', '|---|---|---|---|---|---|']
    for x in fnames:
        idx = [i for i, g in enumerate(grants) if g['funder'] == x]
        tot = sum(grants[i]['amount'] for i in idx)
        hit = [i for i in idx if i in grant_hit]
        amt = sum(grants[i]['amount'] for i in hit)
        L.append(f'| {x} | {len(idx):,} | {tot:,} | {len(hit):,} | {amt:,} | {pct(amt, tot)} |')

    L += ['', '### 依計畫', '', '只列對到入圍者的計畫。', '', '| 單位 | 計畫 | 筆數 | 對到入圍者 | 金額占比 |', '|---|---|---|---|---|']
    byp = collections.defaultdict(lambda: [0, 0, 0, 0])
    for i, g in enumerate(grants):
        b = byp[(g['funder'], g['program'])]
        b[0] += 1; b[2] += g['amount']
        if i in grant_hit:
            b[1] += 1; b[3] += g['amount']
    for (x, p), (n, h, t, a) in sorted(byp.items(), key=lambda kv: (fnames.index(kv[0][0]), -kv[1][3])):
        if h:
            L.append(f'| {x} | {p} | {n} | {h} | {pct(a, t)} |')

    L += ['', '## 拿過最多單位補助的入圍者', '', '| 入圍者 | 金曲入圍／得獎 | 金音入圍／得獎 | ' + ' | '.join(COLS) + ' |', '|---' * (len(COLS) + 3) + '|']
    def awd(e, aw):
        ys = sorted({y for a, y, _, _ in e['noms'] if a == aw}); ws = sorted({y for a, y, w, _ in e['noms'] if a == aw and w})
        return (' '.join(map(str, ys)) + (f'／得獎 {" ".join(map(str, ws))}' if ws else '')) or '—'
    top = sorted((e for e in ents if e['cols']), key=lambda e: (-len(e['cols']), -sum(e['cols'].values()), e['name']))[:30]
    for e in top:
        cells = [f'{e["cols"][x]:,}' if x in e['cols'] else '—' for x in COLS]
        L.append(f'| {e["name"]} | {awd(e, "金曲獎")} | {awd(e, "金音創作獎")} | ' + ' | '.join(cells) + ' |')
    (OUTDIR / 'funders_summary.md').write_text('\n'.join(L) + '\n', encoding='utf-8')

    # ---- 給網站的 JSON ----
    J = {'cols': COLS, 'funders': {x: FUNDERS[x][1] for x in fnames}, 'groups': [], 'byFunder': [], 'nominees': []}
    for label, es in groups:
        J['groups'].append({'label': label, 'n': len(es),
                            'cols': {x: sum(1 for e in es if x in e['cols']) for x in COLS},
                            'any': sum(1 for e in es if e['cols']),
                            'other': sum(1 for e in es if set(e['cols']) - {'影視局'})})
    for x in fnames:
        idx = [i for i, g in enumerate(grants) if g['funder'] == x]
        hit = [i for i in idx if i in grant_hit]
        J['byFunder'].append({'funder': x, 'col': FUNDERS[x][1], 'grants': len(idx),
                              'amount': sum(grants[i]['amount'] for i in idx),
                              'hit': len(hit), 'hitAmount': sum(grants[i]['amount'] for i in hit)})
    for e in sorted(ents, key=lambda e: e['name']):
        J['nominees'].append({
            'name': e['name'],
            'noms': [{'award': a, 'year': y, 'winner': w, 'category': c, 'work': e['works'].get((a, y, c), '')}
                     for a, y, w, c in e['noms']],
            'grants': [{k: g[k] for k in ('funder', 'year', 'program', 'applicant', 'caseName', 'amount')}
                       for g in sorted(e.get('grants', []), key=lambda g: (g['year'], g['funder'], g['caseName']))],
        })
    (OUTDIR / 'funders_summary.json').write_text(json.dumps(J, ensure_ascii=False, separators=(',', ':')) + '\n', encoding='utf-8')
    print('\n'.join(L[:25]))


if __name__ == '__main__':
    main()
