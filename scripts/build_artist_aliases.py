"""從 artist_map.csv 產生受補助藝人的比對用別名，輸出 data/awards/artist_aliases.json。

crawl-shows.mjs 會讀這個檔，用演出標題與簡介比對，在每場演出標上 fundedArtists。

    python3 scripts/build_artist_aliases.py

規則：
- 只取 confidence 為 high / medium 的 artist_guess，加上 artist_review.csv 裡人工確認（confirm＝Y）的藝人
- 去掉年份、全形字、「首張」「本土」這類雜訊
- 一個名字拆成中文段與英文段，各自當別名（「呂士軒 Trout Fresh」→「呂士軒」「Trout Fresh」）
- 中文別名至少 2 字、英文至少 3 字母；太常見的字（樂團、音樂、band、live…）不算
- 國藝會補助的音樂團體（scripts/ncaf_groups.py）也加進來，讓演出爬蟲認得
- 其他單位人工確認的藝人（data/funders/artist_review.csv 的 confirm＝Y）也算，當成 high
"""
import csv, json, re, unicodedata, collections
from pathlib import Path

from ncaf_groups import group_names

ROOT = Path(__file__).resolve().parent.parent
SRC = ROOT / 'data/awards/artist_map.csv'
OUT = ROOT / 'data/awards/artist_aliases.json'
REVIEW = ROOT / 'data/awards/artist_review.csv'
NAMES = ROOT / 'data/awards/artist_names.csv'
NCAF = ROOT / 'data/funders/ncaf/grants.csv'
FUNDER_REVIEW = ROOT / 'data/funders/artist_review.csv'

STOP_CJK = {'樂團', '樂隊', '音樂', '工作室', '合唱團', '四重奏', '三重奏', '大樂團', '專輯', '首張', '本土', '台北', '臺北', '台灣', '臺灣', '巡迴', '演唱會', '發行', '計畫'}
STOP_LATIN = {'band', 'the', 'live', 'music', 'tour', 'feat', 'records', 'studio', 'and', 'orchestra', 'quartet', 'trio', 'project', 'taiwan', 'taipei', 'dj', 'mr', 'ft'}
# 太常見、容易誤判的單一名稱：出現在標題時多半不是這個藝人
AMBIGUOUS = {'百合花', '敢敢', '緩緩', '上山', '好樂團', '靜物', '野巢', '看日早晚',
             '世界', '南海', '塑膠', '我是', '水源', '溪流', '畫室', '童心', '遊樂', '銀河', '葉子', '粗大',
             '百頁', '拾音', '飛鴻', '馬尾', '煙圈', '紙鳶', '魚條', '迌迌', '・光',
             'YELLOW', 'Manía', 'ONE'}


def clean(name: str) -> str:
    s = unicodedata.normalize('NFKC', name)
    s = re.sub(r'[《》「」【】]', ' ', s)
    s = re.sub(r'(19|20)\d{2}', ' ', s)
    s = re.sub(r'(首張|本土|專輯|EP)$', ' ', s)
    return re.sub(r'\s+', ' ', s).strip()


def aliases(name: str):
    s = clean(name)
    out = set()
    if s:
        out.add(s)
    runs = re.findall(r'[㐀-鿿぀-ヿ]+', s)
    for run in runs:
        # 兩個字的中文別名最容易誤判（客家、世界、椅子…），只在它就是整個中文名字時才收
        if len(run) >= 3 or (len(run) == 2 and len(runs) == 1):
            if run not in STOP_CJK:
                out.add(run)
        stripped = re.sub('(樂團|樂隊)$', '', run)
        if stripped != run and len(stripped) >= 3:
            out.add(stripped)
    latin = re.findall(r"[A-Za-z][A-Za-z0-9'&.\- ]*[A-Za-z0-9]", s)
    for run in latin:
        run = run.strip()
        words = [w for w in re.split(r'\s+', run) if w.lower() not in STOP_LATIN]
        joined = ' '.join(words)
        # 英文別名至少 4 個字母，除非它就是整個名字（避免 ONE、Man 這類短字）
        if len(re.sub(r'[^A-Za-z]', '', joined)) >= 4 or joined == s:
            out.add(joined)
    return sorted(a for a in out if a not in AMBIGUOUS and len(re.sub(r'\W', '', a)) >= 2)


STEM_TYPE = re.compile(r'(室內|交響|管弦|管絃|管|國|打擊|擊|絃|弦|爵士|合唱|民族|青年|少年|兒童|銅|木|鋼琴|吉他|家)$')
STEM_SKIP = {'方圓之間', '玩樂家族', '台灣揚琴', '台北手風琴', '台灣音樂世紀'}  # 太普通的詞，演出簡介裡常出現


def main():
    rows = list(csv.DictReader(open(SRC, encoding='utf-8-sig')))
    # 人工確認過的比對（artist_review.csv 的 confirm＝Y）也算，當成 high
    if REVIEW.exists():
        ok = {(r['announcementId'], r['applicant'], r['caseName']): r['suggested'].strip()
              for r in csv.DictReader(open(REVIEW, encoding='utf-8-sig'))
              if r['confirm'].strip().upper() == 'Y' and r['suggested'].strip()}
        for r in rows:
            a = ok.get((r['announcementId'], r['applicant'], r['caseName']))
            if a:
                r['artist_guess'], r['confidence'] = a, 'high'
    # 其他單位人工確認的藝人（臺中市新聞局這類申請者是公司、藝人寫在案名的），和上面一樣當成 high。
    # 等國藝會團體處理完才併進去：確認的若是國藝會團體（台灣揚琴樂團），要照團體的方式只用完整團名、收臺／台兩種寫法
    funder_rows = []
    if FUNDER_REVIEW.exists():
        amounts = {}  # 金額從各單位的 grants.csv 查回來
        for r in csv.DictReader(open(FUNDER_REVIEW, encoding='utf-8-sig')):
            if r['confirm'].strip().upper() != 'Y' or not r['artist'].strip():
                continue
            f = r['funder'].strip()
            if f not in amounts:
                src = ROOT / 'data/funders' / f / 'grants.csv'
                amounts[f] = {(g['year'].strip(), g['applicant'].strip(), g['caseName'].strip()): g['amount']
                              for g in (csv.DictReader(open(src, encoding='utf-8-sig')) if src.exists() else [])}
            amt = amounts[f].get((r['year'].strip(), r['applicant'].strip(), r['caseName'].strip()), '0')
            funder_rows.append({'artist_guess': r['artist'].strip(), 'confidence': 'high', 'amount': str(int(float(amt or 0))), 'year': r['year']})
    # 名稱統一（artist_names.csv）：canonical 留空＝不算藝人
    if NAMES.exists():
        canon = {r['variant']: r['canonical'].strip() for r in csv.DictReader(open(NAMES, encoding='utf-8-sig'))}
        for r in rows + funder_rows:
            g = re.sub(r'\s+', ' ', r['artist_guess']).strip()
            if g in canon:
                r['artist_guess'], r['variant'] = canon[g], g  # 舊寫法留著當別名
                if not canon[g]:
                    r['confidence'] = 'none'
    # 同一個藝人在不同年度可能寫法不同（「巴奈」「巴奈2020」「美秀集團2021」），先合併
    total = collections.Counter()
    years = collections.defaultdict(set)
    names = collections.defaultdict(set)
    display = {}
    for r in rows:
        if r['confidence'] not in ('high', 'medium') or not r['artist_guess']:
            continue
        a = clean(r['artist_guess'].strip()) or r['artist_guess'].strip()
        a = display.setdefault(a.lower().replace(' ', ''), a)  # 大小寫、空白不同的寫法算同一位
        total[a] += int(r['amount'] or 0)
        years[a].add(r['year'])
        names[a].add(r['artist_guess'].strip())
        if r.get('variant'):
            names[a].add(r['variant'])
    # 國藝會的音樂團體：只用完整團名比對（不拆段，「森。木管三重奏」不能拆出「木管三重奏」），
    # 名稱和上面重複的（CUBE BAND）併進去，照原本的方式拆
    whole = set()
    if NCAF.exists():
        ncaf = list(csv.DictReader(open(NCAF, encoding='utf-8-sig')))
        groups = group_names(ncaf)
        for r in ncaf:
            g = groups.get(r['applicant'].strip())
            if not g:
                continue
            k = g.lower().replace(' ', '')
            if k not in display:
                whole.add(g)
            a = display.setdefault(k, g)
            total[a] += int(float(r['amount'] or 0))
            years[a].add(r['year'])
            names[a].add(g)
            names[a].add(r['applicant'].strip())
    for r in funder_rows:
        if r['confidence'] != 'high' or not r['artist_guess']:
            continue
        a = clean(r['artist_guess'].strip()) or r['artist_guess'].strip()
        a = display.setdefault(a.lower().replace(' ', ''), a)
        total[a] += int(r['amount'] or 0)
        years[a].add(r['year'])
        names[a].add(r['artist_guess'].strip())
    # 名稱統一的舊寫法也當別名：其他單位的申請者寫法（「iColor愛客樂樂團」「聯合民族管絃樂團」）
    # 不會出現在影視局的案名裡，要在這裡補上，用申請者比對時才對得上
    if NAMES.exists():
        for v, c in canon.items():
            k = (clean(c) or c).lower().replace(' ', '') if c else ''
            if k in display:
                names[display[k]].add(v)
    out = []
    for a, amt in total.most_common():
        if a in whole:
            # 臺／台兩種寫法都收
            al = sorted({v for n in names[a] for v in (clean(n), clean(n).replace('臺', '台'), clean(n).replace('台', '臺'))})
        else:
            al = sorted({x for n in names[a] for x in aliases(n)})
        if al:
            out.append({'artist': a, 'aliases': al, 'totalAmount': amt, 'years': sorted(years[a]), 'namesOnSite': sorted(names[a])})
    # 國藝會團體的演出標題常省略結尾的「樂團」（「小巨人絲竹室內樂系列」）：去掉「樂團」的主幹也當別名。
    # 主幹要至少 4 個字、不以樂種字結尾（「高雄市交響」「藝術室內」會撞到別團），也不能是別人名字的一部分
    every = {x: o['artist'] for o in out for x in o['aliases']}
    for o in out:
        if o['artist'] not in whole:
            continue
        for x in list(o['aliases']):
            m = re.fullmatch(r'(.{4,}?)樂團', x)
            if not m or not re.search(r'[\u4e00-\u9fff]', m.group(1)) or STEM_TYPE.search(m.group(1)):
                continue
            stem = m.group(1)
            if stem not in o['aliases'] and stem.replace('臺', '台') not in STEM_SKIP and not any(stem in y and a != o['artist'] for y, a in every.items()):
                o['aliases'].append(stem)
        o['aliases'].sort()
    OUT.write_text(json.dumps(out, ensure_ascii=False, indent=1) + '\n', encoding='utf-8')
    print(f'{len(out)} 位藝人 → {OUT.relative_to(ROOT)}')


if __name__ == '__main__':
    main()
