"""國藝會補助的音樂團體：哪些申請者算「藝人」（樂團、合唱團、樂集……），在網站上建藝人頁。

build_site_data.py 與 build_artist_aliases.py 都用這裡的規則，兩邊才會一致。

規則：
- 名稱看得出是演出團體的才算（樂團、合唱團、樂集、管樂團、國樂團、打擊樂團、室內樂團、雅集……）
- 協會、學會、基金會、公司、學校、工作室不算：它們是主辦或經紀單位，不是團體本身
- 個人申請者不收：國藝會的個人補助多是作曲、研究、進修，另外處理
- 同一團的不同寫法（臺／台、全形半形、空白）合成一團，用出現最多次的寫法
- 人工修正寫在 data/funders/ncaf/groups.csv：include 填 N 排除、填 Y 強制收；name 可以改成別的寫法（合併兩團）
"""
import collections, csv, re, unicodedata
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
OVERRIDES = ROOT / 'data/funders/ncaf/groups.csv'

GROUP = re.compile(
    r'(樂團|樂集|合唱團|樂坊|樂府|愛樂|管樂|室內樂|交響|國樂|打擊|重奏|絃樂|弦樂|爵士|樂隊|鼓團|樂社|合奏|歌劇坊|雅集|琴會|擊樂'
    r'|ensemble|orchestra|quartet|trio|choir|camerata|consort|band)', re.I)
NOT_GROUP = re.compile(r'(協會|學會|基金會|公司|股份|學校|大學|學院|中學|國小|國中|高中|工作室|事業|公所|教會|政府|聯盟|總會|企業社)')


def key(name: str) -> str:
    s = unicodedata.normalize('NFKC', name or '')
    return re.sub(r'\s+', '', s).replace('臺', '台').lower()


def load_overrides():
    if not OVERRIDES.exists():
        return {}
    return {r['applicant'].strip(): r for r in csv.DictReader(open(OVERRIDES, encoding='utf-8-sig')) if r['applicant'].strip()}


def is_group(name: str) -> bool:
    return bool(GROUP.search(name)) and not NOT_GROUP.search(name)


def group_names(rows):
    """rows：國藝會的補助列（要有 applicant、year）。回傳 {申請者原始寫法: 網站上的團名}。"""
    over = load_overrides()
    picked = []
    for r in rows:
        a = r['applicant'].strip()
        o = over.get(a)
        inc = (o or {}).get('include', '').strip().upper()
        if inc == 'N' or (inc != 'Y' and not is_group(a)):
            continue
        picked.append((a, ((o or {}).get('name') or '').strip() or a, int(r['year']) if str(r['year']).isdigit() else 0))
    # 同一團的寫法：出現最多次的當名稱，一樣多就取最近一年的
    spell = collections.defaultdict(collections.Counter)
    latest = collections.defaultdict(dict)
    for _, name, y in picked:
        spell[key(name)][name] += 1
        latest[key(name)][name] = max(latest[key(name)].get(name, 0), y)
    display = {k: max(c, key=lambda n: (c[n], latest[k][n])) for k, c in spell.items()}
    return {a: display[key(name)] for a, name, _ in picked}
