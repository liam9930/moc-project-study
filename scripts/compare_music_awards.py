"""比對受補助藝人與金曲獎、金音創作獎的入圍／得獎名單。

    python3 scripts/fetch_music_awards.py     # 先產生 data/music_awards/nominees.csv
    python3 scripts/compare_music_awards.py

讀 data/awards/artist_aliases.json（影視局流行音樂補助，artist_map 中 high/medium 的藝人），
拿每位藝人的別名去比對入圍列的「入圍者」與其他署名欄（演唱、演奏者等）。不比入圍作品名稱，
也先去掉「feat. 某某」：客串者不是入圍者（金音的作品欄常寫《歌名 feat. 某某》）。
金曲的個人獎（作曲、編曲、製作人…）只比入圍者本人：署名欄的演唱者不是這個獎的入圍者。
報名單位與頒獎嘉賓在 fetch_music_awards.py 就沒收。
金曲獎只算演唱類與演奏類；技術類（錄音、MV、裝幀）入圍的是幕後人員，特別貢獻獎不是競賽，都不算。

輸出到 data/music_awards/：
- funded_matches.csv：每一筆「受補助藝人 × 入圍列」
- funded_artists_awards.csv：每位受補助藝人（已合併重複條目）的補助金額與入圍、得獎年份
- summary.md：重疊比例的統計
- summary.json：同樣的統計，給 build_site_data.py 放上網站

限制：只比影視局流行音樂補助；對不到藝人的案子（公司營運、人才培訓等）不在內；
靠字串比對，EXCLUDE 是人工確認過會誤判的別名，發現新的誤判就加進去重跑。
"""
import csv, json, re, collections
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
NOMINEES = ROOT / 'data/music_awards/nominees.csv'
ALIASES = ROOT / 'data/awards/artist_aliases.json'
OUTDIR = ROOT / 'data/music_awards'

# 會比中別人的別名：Green（Mike Green）、Eyes（9m88《Eyes》）、實驗室、有感覺（好有感覺音樂事業）
EXCLUDE = {'Green', 'Eyes', '實驗室', '有感覺'}
# 別名出現在這些字串裡時不算：別的藝人名字裡剛好含有這個別名
FALSE_CONTEXT = {'JADE': ['JADE EYES'], '黃宣': ['黃宣銘']}
FEAT = re.compile(r'[\(（]?\b(?:feat|ft)\b\.?[^；、／|)）》]*[\)）]?', re.I)
GMA_GROUPS = re.compile(r'演唱類|演奏類')
AWARDS = ['金曲獎', '金音創作獎']


def matcher(alias):
    bad = FALSE_CONTEXT.get(alias, [])
    if re.fullmatch(r'[A-Za-z0-9 .\'&+_-]+', alias):
        rx = re.compile(r'(?<![A-Za-z])' + re.escape(alias) + r'(?![A-Za-z])', re.I)
        test = rx.search
    else:
        test = lambda s: alias in s
    def m(s):
        for b in bad:
            s = re.sub(re.escape(b), ' ', s, flags=re.I)
        return test(s)
    return m


def load_people():
    """artist_aliases.json 有同一人的多個條目（「楊肅浩」「家內事 楊肅浩」），別名互相包含就合併。"""
    al = json.load(open(ALIASES, encoding='utf-8'))
    par = list(range(len(al)))

    def find(i):
        while par[i] != i:
            par[i] = par[par[i]]
            i = par[i]
        return i

    for i, a in enumerate(al):
        for j in range(i + 1, len(al)):
            b = al[j]
            if any(x in b['aliases'] or x in b['artist'] for x in a['aliases'] if len(x) >= 2) or \
               any(x in a['artist'] for x in b['aliases'] if len(x) >= 2):
                par[find(i)] = find(j)
    groups = collections.defaultdict(list)
    for i, a in enumerate(al):
        groups[find(i)].append(a)
    people = []
    for g in groups.values():
        aliases = sorted({x for a in g for x in a['aliases'] if len(x) >= 2 and x not in EXCLUDE}, key=lambda a: (-len(a), a))
        people.append({
            'artist': min((a['artist'] for a in g), key=len),
            'entries': ' / '.join(sorted({a['artist'] for a in g})),
            'amount': max(a['totalAmount'] for a in g),  # 重複條目的金額多半相同，取最大
            'fundYears': sorted({int(y) for a in g for y in a['years']}),
            'aliases': aliases,
            'match': [(x, matcher(x)) for x in aliases],
        })
    return people


def load_rows():
    rows = []
    for r in csv.DictReader(open(NOMINEES, encoding='utf-8-sig')):
        if r['award'] == '金曲獎' and not GMA_GROUPS.search(r['group']):
            continue
        # 個人獎（作曲、編曲、製作人…）的入圍者就是那個人，署名欄是演唱者，不算演唱者入圍；
        # 出版獎（專輯、歌手、樂團）的入圍者常寫專輯名，要看署名欄的演唱者
        use_credits = not (r['award'] == '金曲獎' and '個人獎' in r['group'])
        r['text'] = FEAT.sub(' ', ' | '.join(x for x in (r['nominee'], r['credits'] if use_credits else '') if x))
        r['year'] = int(r['year'])
        rows.append(r)
    return rows


def find_alias(p, text):
    return next((x for x, m in p['match'] if m(text)), None)


def pct(a, b):
    return f'{a / b:.1%}' if b else '—'


def main():
    people = load_people()
    rows = load_rows()
    matches = []
    for p in people:
        p['hits'] = []
        for r in rows:
            x = find_alias(p, r['text'])
            if x:
                p['hits'].append(r)
                matches.append({'artist': p['artist'], 'alias': x, **{k: r[k] for k in
                                ('award', 'edition', 'year', 'category', 'winner', 'nominee', 'work', 'credits')}})
        for aw in AWARDS:
            h = [r for r in p['hits'] if r['award'] == aw]
            p[aw] = {'nom': sorted({r['year'] for r in h}), 'win': sorted({r['year'] for r in h if r['winner']}), 'rows': len(h)}

    with open(OUTDIR / 'funded_matches.csv', 'w', encoding='utf-8-sig', newline='') as f:
        w = csv.DictWriter(f, fieldnames=list(matches[0]))
        w.writeheader()
        w.writerows(matches)

    people.sort(key=lambda p: (-p['amount'], p['artist']))
    with open(OUTDIR / 'funded_artists_awards.csv', 'w', encoding='utf-8-sig', newline='') as f:
        w = csv.writer(f)
        w.writerow(['artist', 'entries', 'totalAmount', 'fundYears',
                    '金曲入圍年', '金曲得獎年', '金曲入圍列數', '金音入圍年', '金音得獎年', '金音入圍列數'])
        j = lambda xs: ' '.join(map(str, xs))
        for p in people:
            g, i = p['金曲獎'], p['金音創作獎']
            w.writerow([p['artist'], p['entries'], p['amount'], j(p['fundYears']),
                        j(g['nom']), j(g['win']), g['rows'], j(i['nom']), j(i['win']), i['rows']])

    # ---- 統計 ----
    N = len(people)
    total = sum(p['amount'] for p in people)
    L = ['# 受補助藝人與金曲獎、金音創作獎的重疊', '',
         '由 `scripts/compare_music_awards.py` 產生，不要手改。補助：影視局流行音樂補助 107–115 年中對得到藝人的案子；'
         '獎項：金曲獎第 29–37 屆（演唱類、演奏類）、金音創作獎第 9–17 屆，名單來源為中文維基百科（CC BY-SA 4.0）。', '',
         '## 受補助藝人有多少入圍、得獎', '',
         f'受補助藝人 {N} 位（已合併重複條目），補助共 {total:,} 元。', '',
         '| | 入圍過（人） | 得獎過（人） | 入圍者拿到的補助占比 | 得獎者拿到的補助占比 |', '|---|---|---|---|---|']
    def cond(name):
        return {
            '金曲獎': lambda p: p['金曲獎'],
            '金音創作獎': lambda p: p['金音創作獎'],
            '任一': lambda p: {'nom': p['金曲獎']['nom'] + p['金音創作獎']['nom'], 'win': p['金曲獎']['win'] + p['金音創作獎']['win']},
            '兩者都': lambda p: {'nom': p['金曲獎']['nom'] if p['金曲獎']['nom'] and p['金音創作獎']['nom'] else [],
                              'win': p['金曲獎']['win'] if p['金曲獎']['win'] and p['金音創作獎']['win'] else []},
        }[name]
    J = {'artists': N, 'amount': total, 'overlap': [], 'rank': [], 'timing': []}
    for name in ['金曲獎', '金音創作獎', '任一', '兩者都']:
        c = cond(name)
        nom = [p for p in people if c(p)['nom']]
        win = [p for p in people if c(p)['win']]
        J['overlap'].append({'award': name, 'nominated': len(nom), 'won': len(win),
                             'nominatedAmount': sum(p['amount'] for p in nom), 'wonAmount': sum(p['amount'] for p in win)})
        L.append(f'| {name} | {len(nom)}（{pct(len(nom), N)}） | {len(win)}（{pct(len(win), N)}） | '
                 f'{pct(sum(p["amount"] for p in nom), total)} | {pct(sum(p["amount"] for p in win), total)} |')

    L += ['', '## 依補助金額排名', '', '| 補助金額排名 | 入圍金曲 | 入圍金音 | 入圍任一 | 得獎任一 |', '|---|---|---|---|---|']
    anyc = cond('任一')
    for k in (20, 50, 100, N):  # N = 全部
        t = people[:k]
        J['rank'].append({'top': None if k == N else k, 'gma': sum(1 for p in t if p['金曲獎']['nom']),
                          'gima': sum(1 for p in t if p['金音創作獎']['nom']),
                          'any': sum(1 for p in t if anyc(p)['nom']), 'won': sum(1 for p in t if anyc(p)['win'])})
        L.append(f"| {'全部' if k == N else f'前 {k} 名'} |" + f' {sum(1 for p in t if p["金曲獎"]["nom"])} | {sum(1 for p in t if p["金音創作獎"]["nom"])} | '
                 f'{sum(1 for p in t if anyc(p)["nom"])} | {sum(1 for p in t if anyc(p)["win"])} |')

    L += ['', '## 先補助還是先入圍', '', '比較每位藝人第一次拿補助的年度和第一次入圍的年度（金曲、金音分開算）。', '',
          '| | 先補助後入圍 | 同年 | 先入圍後補助 |', '|---|---|---|---|']
    for aw in AWARDS:
        c = collections.Counter()
        for p in people:
            if p[aw]['nom']:
                a, b = p['fundYears'][0], p[aw]['nom'][0]
                c['先補助' if a < b else '同年' if a == b else '先入圍'] += 1
        L.append(f'| {aw} | {c["先補助"]} | {c["同年"]} | {c["先入圍"]} |')
        J['timing'].append({'award': aw, 'fundedFirst': c['先補助'], 'sameYear': c['同年'], 'nominatedFirst': c['先入圍']})

    # 反方向：入圍者裡有多少拿過補助
    L += ['', '## 入圍者裡有多少拿過補助', '',
          '金曲獎只看演唱者獎項（歌手、樂團、組合、新人），以入圍列計；金音創作獎看全部獎項，以不重複的入圍者計。', '',
          '| 獎項 | 入圍拿過補助 | 得獎拿過補助 |', '|---|---|---|']
    def funded(text):
        return any(find_alias(p, text) for p in people)
    gma = [r for r in rows if r['award'] == '金曲獎' and re.search(r'歌手|樂團|組合|新人', r['category'])]
    def bucket(c):
        return ('最佳新人' if '新人' in c else '樂團／演唱組合' if re.search('樂團|組合', c)
                else '台語、客語、原住民語歌手' if re.search('台語|臺語|客語|原住民', c) else '華語歌手')
    b = collections.defaultdict(lambda: [0, 0, 0, 0])
    for r in gma:
        k = bucket(r['category']); f_ = funded(r['nominee'])
        b[k][0] += 1; b[k][1] += f_
        if r['winner']:
            b[k][2] += 1; b[k][3] += f_
    for k in ['樂團／演唱組合', '最佳新人', '台語、客語、原住民語歌手', '華語歌手']:
        a, f_, w, fw = b[k]
        L.append(f'| 金曲獎・{k} | {f_}/{a}（{pct(f_, a)}） | {fw}/{w}（{pct(fw, w)}） |')
    gima = [r for r in rows if r['award'] == '金音創作獎']
    noms = {r['nominee'] for r in gima}
    wins = {r['nominee'] for r in gima if r['winner']}
    fn = {n for n in noms if funded(n)}
    L.append(f'| 金音創作獎・全部獎項 | {len(fn)}/{len(noms)}（{pct(len(fn), len(noms))}） | '
             f'{len(fn & wins)}/{len(wins)}（{pct(len(fn & wins), len(wins))}） |')
    for cat in ['最佳樂團獎', '最佳新人獎', '最佳專輯獎']:
        rr = [r for r in gima if r['category'] == cat]
        f_ = sum(1 for r in rr if funded(r['nominee']))
        fw = sum(1 for r in rr if r['winner'] and funded(r['nominee']))
        L.append(f'| 金音創作獎・{cat}（列） | {f_}/{len(rr)}（{pct(f_, len(rr))}） | {fw}/{sum(1 for r in rr if r["winner"])} |')

    L += ['', '## 入圍最多的受補助藝人', '', '| 藝人 | 補助金額 | 補助年度 | 金曲入圍／得獎年 | 金音入圍／得獎年 |', '|---|---|---|---|---|']
    top = sorted((p for p in people if anyc(p)['nom']), key=lambda p: (-(p['金曲獎']['rows'] + p['金音創作獎']['rows']), p['artist']))[:30]
    fmt = lambda d: (' '.join(map(str, d['nom'])) + (f'／得獎 {" ".join(map(str, d["win"]))}' if d['win'] else '')) or '—'
    for p in top:
        L.append(f'| {p["artist"]} | {p["amount"]:,} | {" ".join(map(str, p["fundYears"]))} | {fmt(p["金曲獎"])} | {fmt(p["金音創作獎"])} |')
    (OUTDIR / 'summary.md').write_text('\n'.join(L) + '\n', encoding='utf-8')
    (OUTDIR / 'summary.json').write_text(json.dumps(J, ensure_ascii=False, indent=1) + '\n', encoding='utf-8')
    print('\n'.join(L[:30]))


if __name__ == '__main__':
    main()
