"""檢查 build_site_data.py 產生的 site/data/*.json，有問題就以非零結束，讓網站部署停下來。

檢查項目：
  1. 補助金額對得回原始資料：各補助單位、各年的筆數與金額加總，和 data/ 底下的原始 CSV 一致
     （影視局與文化部影視司用 awards.csv 格式，沒有年度欄，改用公告逐則對帳，年度再對 artist_map.csv）
  2. 補助 id 就是在 grants.json 裡的位置（artists.json、awards.json 用位置引用）
  3. 藝人不重複：名稱不重複，網站用的網址 id（名稱 sha1 前 10 碼，見 web/lib/data.ts 的 artistId）也不重複
  4. 藝人的補助總額等於他名下各案相加；每筆標了藝人的補助都在那位藝人名下，而且只在一位名下
  5. 入圍紀錄引用的補助與入圍者都存在
  6. Spotify 專輯 id 的格式正確，而且只對到這位藝人名下的補助

執行：python3 scripts/check_site_data.py（在 build_site_data.py 之後）
"""
import collections, csv, hashlib, json, re, sys
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
D = ROOT / 'data'
OUT = ROOT / 'site' / 'data'

errors = []
def fail(msg):
    errors.append(msg)

def read(p):
    return list(csv.DictReader(open(p, encoding='utf-8-sig')))

def load(name):
    return json.load(open(OUT / name, encoding='utf-8'))

def num(s):
    s = re.sub(r'[^\d]', '', str(s or ''))
    return int(s) if s else 0

def year_of(s):
    return int(s) if str(s).isdigit() else None

grants = load('grants.json')
artists = load('artists.json')
awards = load('awards.json') if (OUT / 'awards.json').exists() else None

# ---- 2. 補助 id ----
for i, g in enumerate(grants):
    if g['id'] != i:
        fail(f'grants.json 第 {i} 筆的 id 是 {g["id"]}，應該等於位置')
        break
    if not isinstance(g['amount'], int) or g['amount'] < 0:
        fail(f'補助 {i}（{g["applicant"]}／{g["case"]}）金額不是非負整數：{g["amount"]!r}')

# ---- 1. 金額對帳 ----
# 影視局流行音樂產業組的補助沒有 source 欄（build_site_data.py 最先處理、固定的單位）
MAIN = 'moc-49'
by_source = collections.defaultdict(list)
for g in grants:
    by_source[g.get('source', MAIN)].append(g)

def compare(label, raw, out):
    """raw、out 都是 {鍵: (筆數, 金額)}，列出不一致的鍵。"""
    for k in sorted(set(raw) | set(out), key=str):
        r, o = raw.get(k, (0, 0)), out.get(k, (0, 0))
        if r != o:
            fail(f'{label} {k}：原始資料 {r[0]} 筆 {r[1]:,} 元，網站資料 {o[0]} 筆 {o[1]:,} 元')

def tally(rows, key, amount):
    t = collections.defaultdict(lambda: [0, 0])
    for r in rows:
        t[key(r)][0] += 1
        t[key(r)][1] += amount(r)
    return {k: tuple(v) for k, v in t.items()}

def check_awards_csv(source, rows):
    compare(f'{source} 公告', tally(rows, lambda r: r['title'], lambda r: num(r['amount'])),
            tally(by_source.get(source, []), lambda g: g['announcement'], lambda g: g['amount']))

# 影視局流行音樂產業組：awards.csv 逐則公告；年度由 artist_map.csv 決定（修正過 107–108 年的欄位錯置）
main_raw = read(D / 'awards' / 'awards.csv')
check_awards_csv(MAIN, main_raw)
amap = read(D / 'awards' / 'artist_map.csv')
compare(f'{MAIN} 年度', tally(amap, lambda r: year_of(r['year']), lambda r: num(r['amount'])),
        tally(by_source.get(MAIN, []), lambda g: g['year'], lambda g: g['amount']))

seen = {MAIN}
for d in sorted((D / 'funders').glob('*/')):
    if (d / 'grants.csv').exists():
        rows = read(d / 'grants.csv')
        compare(f'{d.name} 年度', tally(rows, lambda r: year_of(r['year']), lambda r: num(r['amount'])),
                tally(by_source.get(d.name, []), lambda g: g['year'], lambda g: g['amount']))
    elif (d / 'awards.csv').exists():
        rows = read(d / 'awards.csv')
        if rows and d.name not in by_source:
            fail(f'data/funders/{d.name}/awards.csv 有 {len(rows)} 筆，網站資料裡一筆都沒有'
                 '（build_site_data.py 的 FUNDER_UNITS 沒有這個單位？）')
            continue
        check_awards_csv(d.name, rows)
    else:
        continue
    seen.add(d.name)
for s in set(by_source) - seen:
    fail(f'網站資料有來源 {s} 的 {len(by_source[s])} 筆補助，但找不到對應的原始資料')

# ---- 3. 藝人不重複 ----
def artist_id(name):  # 和 web/lib/data.ts 的 artistId 一致
    return hashlib.sha1(name.encode('utf-8')).hexdigest()[:10]

names = collections.Counter(a['name'] for a in artists)
for n, c in names.items():
    if c > 1:
        fail(f'藝人「{n}」在 artists.json 出現 {c} 次')
ids = collections.defaultdict(list)
for a in artists:
    ids[artist_id(a['name'])].append(a['name'])
for i, ns in ids.items():
    if len(set(ns)) > 1:
        fail(f'藝人網址 id {i} 撞號：{"、".join(ns)}')
for a in artists:
    if not a['name'].strip():
        fail('artists.json 有名稱空白的藝人')

# ---- 4. 藝人名下的補助 ----
owner = {}
for a in artists:
    for i in a['grants']:
        if not 0 <= i < len(grants):
            fail(f'藝人「{a["name"]}」引用不存在的補助 {i}')
            continue
        if i in owner and owner[i] != a['name']:  # 同名重複已在上面報過
            fail(f'補助 {i} 同時在「{owner[i]}」與「{a["name"]}」名下')
        owner[i] = a['name']
        if grants[i]['artist'] != a['name']:
            fail(f'補助 {i} 標的藝人是「{grants[i]["artist"]}」，卻列在「{a["name"]}」名下')
    total = sum(grants[i]['amount'] for i in a['grants'] if 0 <= i < len(grants))
    if total != a['total']:
        fail(f'藝人「{a["name"]}」的總額 {a["total"]:,} 元，名下各案加起來是 {total:,} 元')
for g in grants:
    if g['artist'] and '網站重複列' not in g['flags'] and g['id'] not in owner:
        fail(f'補助 {g["id"]} 標了藝人「{g["artist"]}」，但不在他名下')

# ---- 5. 入圍紀錄 ----
if awards:
    nominees = awards['nominees']
    for n in nominees:
        bad = [i for i in n['grants'] if not 0 <= i < len(grants)]
        if bad:
            fail(f'入圍者「{n["name"]}」引用不存在的補助 {bad}')
        if n['artist'] and n['artist'] not in names:
            fail(f'入圍者「{n["name"]}」連到不存在的藝人「{n["artist"]}」')
    for a in artists:
        bad = [i for i in a.get('nominees', []) if not 0 <= i < len(nominees)]
        if bad:
            fail(f'藝人「{a["name"]}」引用不存在的入圍紀錄 {bad}')

# ---- 6. Spotify 專輯 ----
for a in artists:
    sp = a.get('spotify')
    if not sp:
        continue
    if not re.fullmatch(r'[0-9A-Za-z]{22}', sp['album']):
        fail(f'藝人「{a["name"]}」的 Spotify 專輯 id 格式不對：{sp["album"]!r}')
    if not sp['name'].strip() or not sp['grants'] or not set(sp['grants']) <= set(a['grants']):
        fail(f'藝人「{a["name"]}」的 Spotify 專輯沒有名稱，或對到不在他名下的補助')

if errors:
    print(f'網站資料檢查沒有通過，{len(errors)} 個問題：', file=sys.stderr)
    for e in errors[:50]:
        print('  - ' + e, file=sys.stderr)
    if len(errors) > 50:
        print(f'  …另外還有 {len(errors) - 50} 個', file=sys.stderr)
    sys.exit(1)
print(f'網站資料檢查通過：補助 {len(grants)} 筆（{len(seen)} 個來源，金額與原始資料相符），藝人 {len(artists)} 位不重複')
