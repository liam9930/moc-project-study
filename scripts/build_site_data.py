"""把補助名單、藝人對應、效益評估表、演出資料合成網站用的 JSON。

輸出：
  site/data/grants.json   每一筆補助案（含作品、發行、效益說明、試聽搜尋連結）
  site/data/artists.json  每位藝人：補助總額、案子清單、演出場次、Spotify 專輯（有核對過的才有）
  site/data/tenders.json  音樂相關的政府標案（採購），和補助分開，不算進補助總額
  site/data/awards.json   受補助藝人與金曲獎、金音創作獎的重疊（data/music_awards/ 的比對結果）
  site/data/venues.json   售票場館的座標（venues.json 與 data/culture_venues.json），現場頁的地圖用

執行：python3 scripts/build_site_data.py
"""
import csv, json, re, collections, difflib, unicodedata, urllib.parse
from pathlib import Path

from ncaf_groups import group_names

ROOT = Path(__file__).resolve().parent.parent
D = ROOT / 'data'
OUT = ROOT / 'site' / 'data'
OUT.mkdir(parents=True, exist_ok=True)

def read(p):
    return list(csv.DictReader(open(p, encoding='utf-8-sig')))

awards = read(D / 'awards' / 'awards.csv')
amap = read(D / 'awards' / 'artist_map.csv')
evals = read(D / 'awards' / 'eval_table.csv')
shows = read(D / 'shows.csv') if (D / 'shows.csv').exists() else []
assert len(awards) == len(amap)

# 人工確認的藝人比對（data/awards/artist_review.csv）：confirm 填 Y 的列，採用 suggested 當藝人。
# 用公告 id＋申請者＋案名對回 artist_map，重跑 build_artists.py 也不會洗掉。
REVIEW = D / 'awards' / 'artist_review.csv'
reviewed = {
    (r['announcementId'], r['applicant'], r['caseName']): r['suggested'].strip()
    for r in (read(REVIEW) if REVIEW.exists() else [])
    if r['confirm'].strip().upper() == 'Y' and r['suggested'].strip()
}

# 藝人名稱統一（data/awards/artist_names.csv）：同一組藝人的不同寫法、案名殘字。canonical 留空＝不算藝人。
NAMES_CSV = D / 'awards' / 'artist_names.csv'
canonical = {r['variant']: r['canonical'].strip() for r in (read(NAMES_CSV) if NAMES_CSV.exists() else [])}

def norm(s):
    return re.sub(r'[\s　「」《》〈〉()（）\-_.,，、:：!！?？\'"]', '', (s or '')).lower()

def num(s):
    s = re.sub(r'[^\d]', '', s or '')
    return int(s) if s else 0

# ---- 效益評估表：同一案會有多期款，各自一列 ----
STATUS_RANK = {'完成': 3, '執行中': 2, '其他': 1}
def eval_year(e):
    m = re.match(r'\s*(\d{3})', e['plan']) or re.match(r'(\d{3})_', e['file'])
    return m.group(1) if m else ''

PERIOD = re.compile(r'[（(]?第[一二三四123、,，\s]+期款[)）]?|補助款$')
ev_index = collections.defaultdict(list)
for e in evals:
    # 部分「出國活動」表格解析時欄位錯位，計畫名落在 work 欄
    e['_plan'] = norm(PERIOD.sub('', e['plan'] or e['work']))
    ev_index[(eval_year(e), norm(e['target']))].append(e)

def sim(a, b):
    if not a or not b:
        return 0.0
    return difflib.SequenceMatcher(None, a, b).ratio() + (0.5 if a in b or b in a else 0)

# 評估表類別 → 補助名單類別（關鍵字包含即可）
EVAL_PROGRAM = {'出國活動': '國外', '本土語言': '本土語言', '星品牌': '星品牌', '文化黑潮': '文化黑潮'}
RELEASE_EVAL = {'創作樂團', '本土語言', '錄製升級', '企製升級', '創作新聲', '影視原創'}

def same_program(eval_prog, grant_prog):
    return eval_prog == '其他' or EVAL_PROGRAM.get(eval_prog, eval_prog) in grant_prog

def match_eval(year, keys, case, amount, program):
    """同一申請者同一年可能有多案：用案名和評估表計畫名的相似度挑出同一案，再取進度最新的一列。
    早期評估表的金額是單期款，不一定等於核定總額，所以金額只當加分。"""
    cands = [e for k in keys for e in ev_index.get((year, k), []) if same_program(e['program'], program)]
    if not cands:
        return None
    c = norm(case)
    scored = [(sim(c, e['_plan']) + (0.3 if num(e['approve']) == amount else 0), e) for e in cands]
    top = max(sc for sc, _ in scored)
    plans = {e['_plan'] for _, e in scored}
    if len(plans) > 1 and top < 0.35:
        return None  # 對不出是哪一案，寧可不配
    best_plan = next(e['_plan'] for sc, e in scored if sc == top)
    group = [e for _, e in scored if e['_plan'] == best_plan]
    row = max(group, key=lambda e: (STATUS_RANK.get(e['status'], 0), bool(e['work']), num(e['spent'])))
    return top, (year, norm(row['target']), best_plan), row

def roc_to_ad(s):
    m = re.match(r'(\d{2,3})\s*/\s*(\d{1,2})', s or '')
    return f'{int(m.group(1)) + 1911}-{int(m.group(2)):02d}' if m else ''

def work_from_case(case):
    m = re.search(r'[《【〈](.+?)[》】〉]', case)
    return m.group(1).strip() if m else ''

def listen_links(artist, work):
    q = ' '.join(x for x in (artist, work) if x)
    if not q:
        return {}
    e = urllib.parse.quote(q)
    return {
        'spotify': f'https://open.spotify.com/search/{e}',
        'streetvoice': f'https://streetvoice.com/search/?q={e}',
        'youtube': f'https://www.youtube.com/results?search_query={e}',
    }

claims = collections.defaultdict(list)  # 同一份評估只能配給一筆補助
grants = []
for i, (a, m) in enumerate(zip(awards, amap)):
    year = m['year']
    applicant, case = m['applicant'], m['caseName']
    guess = re.sub(r'\s+', ' ', m['artist_guess']).strip()
    # 和 build_artists.py 的 artist_summary 一致：只有 high / medium 算確定的藝人，low 只當「可能是」
    artist = guess if m['confidence'] in ('high', 'medium') else ''
    confidence = m['confidence']
    manual = reviewed.get((m['announcementId'], applicant, case))
    if manual:
        artist, guess, confidence = manual, manual, 'manual'
    if artist in canonical:
        artist = guess = canonical[artist]
        if not artist:
            confidence = 'none'
    amount = num(m['amount'])
    keys = [norm(applicant)] + ([norm(artist)] if artist else [])
    hit = match_eval(year, keys, case, amount, m['program'])
    ev = hit[2] if hit else None
    if hit:
        claims[hit[1]].append((hit[0], i))
    work = (ev['work'] if ev and ev['work'] and ev['program'] in RELEASE_EVAL else '') or work_from_case(case)
    g = {
        'id': i,
        'year': int(year) if year.isdigit() else None,
        'adYear': int(year) + 1911 if year.isdigit() else None,
        # 目前只抓了影視局流行音樂產業組的公告；之後納入其他單位時由各自的來源填這兩欄
        'funder': '文化部影視及流行音樂產業局',
        'funderUnit': '流行音樂產業組',
        'basis': a['pointName'].strip(),
        'program': m['program'],
        'applicant': applicant,
        'case': case,
        'amount': amount,
        'artist': artist,
        'artistConfidence': confidence,
        'artistGuess': guess if not artist else '',
        # 申請者不是藝人本人、藝人名是從案名比對出來的（build_artists.py 第二輪）
        'artistFromCase': m['method'].startswith('known_artist_in_case'),
        'work': work,
        'publishDate': a['publishDate'],
        'announcement': a['title'],
        'flags': [f for f, v in (('網站重複列', m['duplicate_on_site']), ('待人工確認', m['needs_review'])) if v],
    }
    if ev:
        g['eval'] = {
            'status': ev['status'],
            'tracks': num(ev['tracks']) or None,
            'release': roc_to_ad(ev['release']),
            'benefit': ev['benefit'],
            'use': ev['use'],
            'source': ev['file'],
        }
    g['listen'] = listen_links(artist or guess, work)
    grants.append(g)

# 一份評估被多筆補助搶到時，只留給案名最像的那筆
for plan, cs in claims.items():
    if len(cs) > 1:
        keep = max(cs)[1]
        for _, gi in cs:
            if gi != keep:
                grants[gi].pop('eval', None)
                if grants[gi]['work'] and not work_from_case(grants[gi]['case']):
                    grants[gi]['work'] = ''
                    grants[gi]['listen'] = listen_links(grants[gi]['artist'], '')

# ---- 其他補助單位（data/funders/<id>/）----
# 兩種格式：
#   grants.csv  已統一欄位（crawl-ncaf.mjs 等）
#   awards.csv  crawl-awards.mjs 抓文化部其他單位的原始格式
FUNDER_UNITS = {  # 文化部獎補助資訊網的單位代號 → (補助單位, 承辦單位)
    'moc-306': ('文化部', '影視及流行音樂發展司'),
    'moc-53': ('文化部', '藝術發展司'),
    'moc-47': ('國立傳統藝術中心', ''),
    'moc-35': ('文化部', '人文及出版司'),
    'moc-37': ('文化部', '文化交流司'),
}

alias_to_artist = {}
alias_path = D / 'awards' / 'artist_aliases.json'
if alias_path.exists():
    for a in json.load(open(alias_path, encoding='utf-8')):
        for n in a['aliases'] + [a['artist']]:
            alias_to_artist[norm(n)] = a['artist']

def program_from_title(title, point):
    t = re.sub(r'^\d+年(度)?', '', point or title)
    t = re.sub(r'[「」『』]', '', t)
    t = re.sub(r'(作業要點|補助要點|要點|補助案|獲補助名單|補助名單).*$', '', t)
    return t.replace('文化部', '').strip() or title

# 國藝會補助的音樂團體（樂團、合唱團、樂集……）當成藝人，建藝人頁；規則見 scripts/ncaf_groups.py
NCAF_CSV = D / 'funders' / 'ncaf' / 'grants.csv'
ncaf_group = group_names(read(NCAF_CSV)) if NCAF_CSV.exists() else {}

# 其他單位的人工確認（data/funders/artist_review.csv）：申請者多是公司、藝人名字寫在案名裡（臺中市新聞局），
# 用申請者比對不到，confirm 填 Y 的列直接指定藝人。用「單位資料夾＋年度＋申請者＋案名」對回
FUNDER_REVIEW = D / 'funders' / 'artist_review.csv'
funder_reviewed = {
    (r['funder'].strip(), r['year'].strip(), r['applicant'].strip(), r['caseName'].strip()): r['artist'].strip()
    for r in (read(FUNDER_REVIEW) if FUNDER_REVIEW.exists() else [])
    if r['confirm'].strip().upper() == 'Y' and r['artist'].strip()
}

def ncaf_source(row):
    """國藝會的名單是補助查詢系統一次查出整年同一類，沒有個別公告：用申請要點＋年度＋期別當出處。"""
    if not row.get('funder', '').startswith('國家文化藝術基金會'):
        return ''
    rnd = str(row.get('round', '')).strip()
    return f"{row.get('basis', '').strip() or '國藝會補助'} {row['year']} 年" + (f'第 {rnd} 期' if rnd.isdigit() else '')


def add_other(row, funder, unit, src):
    year = int(row['year']) if str(row['year']).isdigit() else None
    applicant = row['applicant'].strip()
    manual = funder_reviewed.get((src, str(row['year']).strip(), applicant, row['caseName'].strip()), '')
    # 別名是半形（build_artist_aliases.py 做過 NFKC），申請者可能寫全形（「林浩汝ＤＵＮＧＩＳＡＰＯＲ」）
    artist = manual or alias_to_artist.get(norm(applicant)) or alias_to_artist.get(norm(unicodedata.normalize('NFKC', applicant)), '')
    from_group = not artist and src == 'ncaf' and applicant in ncaf_group
    if from_group:
        artist = ncaf_group[applicant]
    case = row['caseName'].strip()
    g = {
        'id': len(grants),
        'year': year,
        'adYear': year + 1911 if year else None,
        'funder': funder,
        'funderUnit': unit,
        'basis': row.get('basis', ''),
        'program': row['program'],
        'applicant': applicant,
        'case': case,
        'amount': num(str(row['amount'])),
        'artist': artist,
        'artistConfidence': 'group' if from_group else ('reviewed' if manual else ('high' if artist else 'none')),
        'artistGuess': '',
        'work': work_from_case(case),
        'publishDate': row.get('publishDate', ''),
        'announcement': row.get('announcement', '') or ncaf_source(row),
        'flags': (['關鍵字判定為音樂'] if row.get('matchedBy') == 'keyword' else [])
                 + (['金額為核定上限，實際撥款依核銷'] if row.get('note', '').startswith('核定上限') else []),
        'source': src,
    }
    g['listen'] = listen_links(artist, g['work']) if artist else {}
    grants.append(g)

for d in sorted((D / 'funders').glob('*/')) if (D / 'funders').exists() else []:
    if (d / 'grants.csv').exists():
        for r in read(d / 'grants.csv'):
            add_other(r, r['funder'], r['funderUnit'], d.name)
    elif (d / 'awards.csv').exists() and d.name in FUNDER_UNITS:
        funder, unit = FUNDER_UNITS[d.name]
        for r in read(d / 'awards.csv'):
            m = re.match(r'(\d{2,3})年', r['title']) or re.match(r'(\d{2,3})/', r['publishDate'])
            add_other({
                'year': m.group(1) if m else '',
                'program': program_from_title(r['title'], r['pointName']),
                'basis': r['pointName'].strip(),
                'applicant': r['applicant'], 'caseName': r['caseName'], 'amount': r['amount'],
                'publishDate': r['publishDate'], 'announcement': r['title'],
            }, funder, unit, d.name)

# ---- 藝人 ----
# 演出的城市空著（地址只寫「鳳山區…」）時，用行政區推回縣市；同名的區不推。表和 crawl-shows.mjs 共用
_districts = collections.defaultdict(set)
for _c, _ds in json.load(open(D / 'districts.json', encoding='utf-8')).items():
    if isinstance(_ds, list):
        for _d in _ds:
            _districts[_d].add(_c)
def city_from_address(addr):
    m = re.match(r'\s*(?:\d{3,6}\s*)?([^\d\s]{1,3}區)', addr or '')
    cs = _districts.get(m.group(1), set()) if m else set()
    return next(iter(cs)) if len(cs) == 1 else ''
for s in shows:
    if not s.get('city'):
        s['city'] = city_from_address(s.get('address'))

show_by_artist = collections.defaultdict(list)
for s in shows:
    for name in filter(None, (x.strip() for x in s.get('fundedArtists', '').split(';'))):
        show_by_artist[name].append({k: s[k] for k in ('start', 'city', 'venue', 'title', 'url')})

artists = {}
for g in grants:
    if not g['artist'] or '網站重複列' in g['flags']:
        continue
    a = artists.setdefault(g['artist'], {'name': g['artist'], 'total': 0, 'grants': []})
    a['total'] += g['amount']
    a['grants'].append(g['id'])
for name, a in artists.items():
    a['shows'] = sorted(show_by_artist.get(name, []), key=lambda s: s['start'], reverse=True)
    a['years'] = sorted({grants[i]['year'] for i in a['grants'] if grants[i]['year']})

# Spotify 專輯（data/listen/spotify_map.csv，人工填或 fetch_spotify.py 產生）：只收藝人與作品信心都是 high／medium 的，
# 而且作品要對得回這位藝人名下的補助案（作品名＋年度）。對不回的只印警告，網站退回搜尋連結。
SPOTIFY = D / 'listen' / 'spotify_map.csv'
OK = ('high', 'medium')
for r in read(SPOTIFY) if SPOTIFY.exists() else []:
    if not r['albumId'] or r['artistConfidence'] not in OK or r['albumConfidence'] not in OK:
        continue
    a = artists.get(r['artist'])
    ids = [i for i in a['grants'] if grants[i]['work'] == r['work'] and str(grants[i]['year']) == r['workYear']] if a else []
    if not ids:
        print(f'警告：spotify_map.csv 的「{r["artist"]}」《{r["work"]}》（{r["workYear"]} 年）對不到補助案，沒有放進網站')
        continue
    a['spotify'] = {'album': r['albumId'], 'name': r['albumName'], 'grants': ids}

json.dump(grants, open(OUT / 'grants.json', 'w', encoding='utf-8'), ensure_ascii=False, separators=(',', ':'))
json.dump(sorted(artists.values(), key=lambda a: -a['total']), open(OUT / 'artists.json', 'w', encoding='utf-8'),
          ensure_ascii=False, separators=(',', ':'))

# ---- 場館座標：現場頁地圖用，以場館名稱對回演出 ----
venues = [
    {'name': v['name'], 'city': v.get('city', ''), 'lat': v['lat'], 'lng': v['lng']}
    for v in json.load(open(ROOT / 'venues.json', encoding='utf-8'))
    if v.get('lat') is not None and v.get('lng') is not None
]
# 文化部藝文活動的場館（國家音樂廳、衛武營……）：crawl-shows.mjs 從活動資料裡的座標存下來
cv = D / 'culture_venues.json'
known = {v['name'] for v in venues}
venues += [v for v in (json.load(open(cv, encoding='utf-8')) if cv.exists() else []) if v['name'] not in known]
json.dump(venues, open(OUT / 'venues.json', 'w', encoding='utf-8'), ensure_ascii=False, separators=(',', ':'))

# ---- 標案（政府採購）：另一個檔案，網站上和補助分開呈現 ----
tenders = []
tp = D / 'tenders' / 'tenders.csv'
for r in (read(tp) if tp.exists() else []):
    y = int(r['year']) if r['year'].isdigit() else None
    tenders.append({
        'id': len(tenders), 'year': y, 'adYear': y + 1911 if y else None,
        'date': r['announceDate'], 'org': r['org'], 'caseNo': r['caseNo'],
        'name': r['tenderName'], 'way': r['tenderWay'], 'amount': num(r['amount']), 'url': r['sourceUrl'],
    })
json.dump(tenders, open(OUT / 'tenders.json', 'w', encoding='utf-8'), ensure_ascii=False, separators=(',', ':'))

# ---- 金曲獎、金音創作獎（compare_music_awards.py、compare_funders_awards.py 的結果）----
# 比對腳本讀的是原始名單（影視局 107–108 年申請者、案名欄位錯置），所以用「年度＋金額＋{申請者, 案名}」不分順序對回網站的補助 id；
# 年度容許差一年
MA = D / 'music_awards'
award_stats = None
if (MA / 'funders_summary.json').exists() and (MA / 'summary.json').exists():
    fs = json.load(open(MA / 'funders_summary.json', encoding='utf-8'))
    grant_key = collections.defaultdict(list)
    for g in grants:
        if '網站重複列' not in g['flags']:
            grant_key[(g['year'], g['amount'], frozenset((norm(g['applicant']), norm(g['case']))))].append(g['id'])
    nominees, unmatched = [], 0
    for n in fs['nominees']:
        ids, extra = [], []
        for x in n['grants']:
            pair = frozenset((norm(x['applicant']), norm(x['caseName'])))
            # 赴國外參與國際活動：標題寫計畫年度，artist_map 記公告那一年，會差一年
            hit = next((grant_key[k] for dy in (0, 1, -1) if (k := (x['year'] + dy, x['amount'], pair)) in grant_key), None)
            if hit:
                ids += [i for i in hit if i not in ids]
            else:
                extra.append(x)
                unmatched += 1
        # 入圍者對到的補助裡，網站上已標了藝人的，取最常見的那位當連結
        # 國藝會團體（artistConfidence＝group）的補助常是合作案（「高雄市管樂團 × 大象體操」），
        # 名稱和入圍者對得上才算，免得入圍紀錄連到合作的團體
        names = collections.Counter(
            grants[i]['artist'] for i in ids if grants[i]['artist']
            and (grants[i]['artistConfidence'] != 'group'
                 or norm(n['name']) in norm(grants[i]['artist']) or norm(grants[i]['artist']) in norm(n['name'])))
        nominees.append({'name': n['name'], 'noms': n['noms'], 'grants': ids, 'otherGrants': extra,
                         'artist': names.most_common(1)[0][0] if names else ''})
    for i, n in enumerate(nominees):
        if n['artist'] in artists:
            artists[n['artist']].setdefault('nominees', []).append(i)
    # 團員以這個樂團的作品拿到的個人獎（scripts/build_band_members.py 產生，人工確認過的才有）
    member_path = MA / 'member_awards.json'
    if member_path.exists():
        for band, ms in json.load(open(member_path, encoding='utf-8')).items():
            if band in artists:
                artists[band]['memberNoms'] = ms
    award_stats = {'moc': json.load(open(MA / 'summary.json', encoding='utf-8')),
                   'cols': fs['cols'], 'groups': fs['groups'], 'byFunder': fs['byFunder'], 'nominees': nominees}
    json.dump(award_stats, open(OUT / 'awards.json', 'w', encoding='utf-8'), ensure_ascii=False, separators=(',', ':'))
    json.dump(sorted(artists.values(), key=lambda a: -a['total']), open(OUT / 'artists.json', 'w', encoding='utf-8'),
              ensure_ascii=False, separators=(',', ':'))

with_eval = sum('eval' in g for g in grants)
with_work = sum(bool(g['work']) for g in grants)
released = sum(bool(g.get('eval', {}).get('release')) for g in grants)
print(f'補助案 {len(grants)} 筆，對到效益評估表 {with_eval}，有作品名 {with_work}，有發行年月 {released}')
print(f'標案 {len(tenders)} 筆，決標金額合計 {sum(t["amount"] for t in tenders):,} 元（不算進補助）')
print(f'藝人 {len(artists)} 位，有演出紀錄 {sum(bool(a["shows"]) for a in artists.values())} 位，有 Spotify 專輯 {sum("spotify" in a for a in artists.values())} 位')
if award_stats:
    ns = award_stats['nominees']
    print(f'金曲／金音入圍者 {len(ns)} 位，對到補助 {sum(bool(n["grants"] or n["otherGrants"]) for n in ns)} 位，'
          f'連到藝人頁 {sum(bool(n["artist"]) for n in ns)} 位；補助案對不回網站的 {unmatched} 筆')
