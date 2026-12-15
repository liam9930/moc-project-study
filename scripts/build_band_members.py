"""受補助樂團的團員對照，讓團員個人拿到的金曲／金音獎顯示在樂團的藝人頁。

金曲、金音的樂手、作曲、作詞、編曲、製作人獎頒給個人（例如幾何碼的簡聿民），
入圍名單比對的是個人名字，所以原本連不到樂團。這支腳本做兩件事：

1. 產生候選清單 data/music_awards/band_members.csv，供人工確認（confirm 填 Y 才算）。
   線索：最佳樂團獎入圍名單上列出的團員；個人獎的作品屬於某個受補助樂團。
   重跑時會保留已填的 confirm、judgment、reason。
2. 已確認的團員，輸出他們「以這個樂團的作品」拿到的個人獎：
   data/music_awards/member_awards.json，build_site_data.py 會讀進藝人頁。
   以別的樂團或別人的作品得的獎不算，避免同一個人在不同樂團重複出現。

執行（要先跑過 build_site_data.py，因為需要 site/data 的藝人與補助）：
    python3 scripts/build_band_members.py
"""
import csv, json, re, collections, unicodedata
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
MA = ROOT / 'data' / 'music_awards'
OUT_CSV = MA / 'band_members.csv'
OUT_JSON = MA / 'member_awards.json'

PERSONAL = ('最佳樂手獎', '最佳作曲人獎', '最佳作詞人獎', '最佳編曲人獎', '最佳專輯製作人獎', '最佳單曲製作人獎')
PRODUCER = ('最佳專輯製作人獎', '最佳單曲製作人獎')


def norm(s):
    return re.sub(r'[\s\W_]', '', unicodedata.normalize('NFKC', s or '')).lower()


def read(p):
    return list(csv.DictReader(open(p, encoding='utf-8-sig')))


noms = read(MA / 'nominees.csv')
artists = json.load(open(ROOT / 'site/data/artists.json', encoding='utf-8'))
grants = json.load(open(ROOT / 'site/data/grants.json', encoding='utf-8'))
aliases = json.load(open(ROOT / 'data/awards/artist_aliases.json', encoding='utf-8'))

A = {}  # norm(名字或別名) → 網站上的藝人名
for a in aliases:
    for n in a['aliases'] + [a['artist']] + a['namesOnSite']:
        A[norm(n)] = a['artist']
for a in artists:
    A[norm(a['name'])] = a['name']


def funded(name):
    k = norm(name)
    return A.get(k) if len(k) >= 2 else None


# 哪些是樂團：入圍過最佳樂團／演唱組合，或拿過創作樂團類補助（最佳新人（團）獎也頒給個人，不算）
bands = set()
for r in noms:
    if r['category'] in ('最佳樂團獎', '最佳演唱組合獎'):
        b = funded(re.sub(r'[《（(].*', '', r['nominee']).strip('、 '))
        if b:
            bands.add(b)
for g in grants:
    if g['artist'] and '樂團' in g['program']:
        bands.add(g['artist'])

# 專輯 → 藝人：補助案的作品名，以及入圍名單 credits 的「藝人、《專輯》」
album = {}
for g in grants:
    if g['artist'] and g['work']:
        album.setdefault(norm(g['work']), g['artist'])
for r in noms:
    for m in re.finditer(r'([^；、《》]+)、《([^》]+)》', r['credits']):
        b = funded(m.group(1))
        if b:
            album.setdefault(norm(m.group(2)), b)
    w = re.findall(r'《([^》]+)》', r['work'])
    b = funded(r['nominee'])
    if b and w:
        album.setdefault(norm(w[0]), b)


def owner_of(r):
    """這一筆入圍的作品屬於哪組受補助藝人。"""
    m = re.search(r'([^；、《》]+)、《([^》]+)》', r['credits'])
    if m:
        o = funded(m.group(1)) or album.get(norm(m.group(2)))
        if o:
            return o
    for x in re.findall(r'《([^》]+)》', r['work'] + r['credits']):
        if norm(x) in album:
            return album[norm(x)]
        if funded(x):
            return funded(x)
    return None


def people(nominee):
    """「王育嘉、簡聿民、林均憲、〈參螺旋〉」→ 三個名字。不拆「/」，那常是名字的一部分。"""
    s = re.sub(r'〈[^〉]*〉|《[^》]*》', '', nominee)
    return [p.strip() for p in re.split(r'[、,，&＆]', s) if p.strip()]


def same_person(a, b):
    """「雲安」與「潘雲安」、「嘟嘟」與「嘟嘟（魯綱宇）」算同一人。"""
    na, nb = norm(a), norm(b)
    return len(min(na, nb, key=len)) >= 2 and (na in nb or nb in na)


# 候選：(團員, 樂團) → 這位團員以這個樂團的作品得到的個人獎
cand = collections.defaultdict(list)
listed = collections.defaultdict(set)
for r in noms:
    if r['category'] == '最佳樂團獎':
        m = re.match(r'([^（(]+)[（(](.+)[）)]\s*$', r['nominee'])
        b = funded(m.group(1).strip()) if m else None
        if b:
            for p in re.split(r'[、,，]', m.group(2)):
                p = re.sub(r'【(.+?)】', r'（\1）', p.strip())
                if p:
                    listed[(p, b)].add(f"{r['award']}{r['edition']}屆最佳樂團獎入圍名單")
    if r['category'] not in PERSONAL:
        continue
    o = owner_of(r)
    if not o:
        continue
    for p in people(r['nominee']):
        if funded(p) == o or same_person(p, o):
            continue  # 得獎者就是這組藝人自己（含「藝名(本名)」）
        cand[(p, o)].append(r)
for k in listed:
    cand.setdefault(k, [])

# 同一樂團裡的同一人合併，保留最長的寫法（「嘟嘟（魯綱宇）」）
merged = {}
for (p, b), rs in sorted(cand.items(), key=lambda kv: -len(kv[0][0])):
    hit = next((k for k in merged if k[1] == b and (same_person(p, k[0]) or norm(p) in norm(k[0]))), None)
    if hit:
        merged[hit]['rows'] += rs
        merged[hit]['listed'] |= listed.get((p, b), set())
        merged[hit]['aka'].add(p)
    else:
        merged[(p, b)] = {'rows': list(rs), 'listed': set(listed.get((p, b), set())), 'aka': set()}


def nom_text(r):
    work = (re.findall(r'《[^》]+》|〈[^〉]+〉', r['nominee'] + r['work'] + r['credits']) or [''])[0]
    return f"{r['award']}{r['edition']}屆{r['category']}{'（得獎）' if r['winner'] == 'Y' else '（入圍）'}{work}"


prev = {(r['member'], r['band']): r for r in read(OUT_CSV)} if OUT_CSV.exists() else {}
out = []
for (p, b), e in merged.items():
    cats = {r['category'] for r in e['rows']}
    if e['listed']:
        j, why = '建議採用', '入圍最佳樂團獎時，名單上列出的團員'
    elif b in bands and cats - set(PRODUCER):
        j, why = '建議採用', '以這個樂團的作品得獎，樂手、作曲、作詞、編曲獎多半由團員拿'
    elif b in bands:
        j, why = '不確定', '只有製作人獎，製作人常是團外的人'
    else:
        j, why = '不是團員', f'{b} 不是樂團，{p} 比較可能是合作的作曲人、製作人或樂手'
    row = {'confirm': '', 'judgment': j, 'member': p, 'band': b,
           'won': 'Y' if any(r['winner'] == 'Y' for r in e['rows']) else '',
           'awards': '；'.join(sorted(e['listed']) + [nom_text(r) for r in e['rows']]),
           'aka': '、'.join(sorted(e['aka'])), 'reason': why}
    old = prev.get((p, b))
    if old:  # 保留人工填的
        for k in ('confirm', 'judgment', 'reason'):
            if old.get(k):
                row[k] = old[k]
    out.append(row)

order = {'建議採用': 0, '不確定': 1, '不是團員': 2}
out.sort(key=lambda o: (order.get(o['judgment'], 9), o['band'], o['member']))
with open(OUT_CSV, 'w', encoding='utf-8-sig', newline='') as f:
    w = csv.DictWriter(f, fieldnames=['confirm', 'judgment', 'member', 'band', 'won', 'awards', 'aka', 'reason'])
    w.writeheader()
    w.writerows(out)

# 已確認的團員：以這個樂團的作品得到的個人獎
member_awards = collections.defaultdict(list)
for o in out:
    if o['confirm'].strip().upper() != 'Y':
        continue
    for r in merged[(o['member'], o['band'])]['rows']:
        member_awards[o['band']].append({
            'member': o['member'], 'award': r['award'], 'year': int(r['year']), 'winner': r['winner'] == 'Y',
            'category': r['category'], 'work': (re.findall(r'《[^》]+》|〈[^〉]+〉', r['nominee'] + r['work'] + r['credits']) or [''])[0],
        })
# 同一座獎由幾位團員共得（例如作曲人獎），合成一筆，團員名字用頓號連起來
for band, ms in member_awards.items():
    same = {}
    for m in ms:
        k = (m['award'], m['year'], m['category'], m['work'], m['winner'])
        if k in same:
            if m['member'] not in same[k]['member'].split('、'):
                same[k]['member'] += '、' + m['member']
        else:
            same[k] = dict(m)
    member_awards[band] = list(same.values())
OUT_JSON.write_text(json.dumps(member_awards, ensure_ascii=False, indent=1) + '\n', encoding='utf-8')

c = collections.Counter(o['judgment'] for o in out)
print(f'候選 {len(out)} 組（{dict(c)}）→ {OUT_CSV.relative_to(ROOT)}')
print(f'已確認 {sum(o["confirm"].strip().upper() == "Y" for o in out)} 組，{sum(map(len, member_awards.values()))} 筆團員獎項 → {OUT_JSON.relative_to(ROOT)}')
