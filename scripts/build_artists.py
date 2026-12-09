"""從 awards.csv 推出「這一案對應哪位藝人」，輸出 artist_map.csv 與 artist_summary.csv。

規則（由可靠到不可靠）：
  high    樂團名稱欄、創作新聲類個人申請者 → 申請者本身就是藝人
  medium  從案名抽：《專輯》前後的名字、「X首張／第N張／全新…專輯」的 X
  low     抽出來的字串偏長或含可疑字眼，需要人工確認
  none    原聲帶、節目、音樂節、培訓等「不是某位藝人的作品」的案子
"""
import csv, re, sys, collections

src = sys.argv[1] if len(sys.argv) > 1 else 'awards.csv'
rows = list(csv.DictReader(open(src, encoding='utf-8-sig')))

COMPANY = re.compile(r'(股份有限公司|有限公司|工作室|企業社|商號|公司|基金會|協會|樂團管理|文創社|製作所|製樂所)$')

# ---- 1. 修正網站把欄位標反的公告（107–108 年部分頁面） ----
by_ann = collections.defaultdict(list)
for r in rows:
    by_ann[r['announcementId']].append(r)
swapped_ann = set()
for aid, rs in by_ann.items():
    case_like_company = sum(bool(COMPANY.search(r['caseName'].strip())) for r in rs)
    app_like_company = sum(bool(COMPANY.search(r['applicant'].strip())) for r in rs)
    if case_like_company > len(rs) / 2 and app_like_company < case_like_company:
        swapped_ann.add(aid)
        for r in rs:
            r['applicant'], r['caseName'] = r['caseName'], r['applicant']

# ---- 2. 補助類別 ----
def program(title):
    t = re.sub(r'^\d+年', '', title).replace('「', '').replace('」', '').replace('─', '-')
    for key, name in [
        ('創作樂團', '製作發行-創作樂團'), ('創作新聲', '製作發行-創作新聲'), ('錄製升級', '製作發行-錄製升級'),
        ('企製升級', '製作發行-企製升級'), ('影視原創', '製作發行-影視原創'), ('本土語言', '本土語言專輯'),
        ('行銷推廣', '行銷推廣'), ('星品牌', '星品牌經紀'), ('新媒體', '新媒體節目'), ('跨界', '跨界合製'),
        ('人才培訓', '人才培訓'), ('國際活動', '赴國外參與國際活動'), ('文化黑潮', '文化黑潮國際節目'),
    ]:
        if key in t:
            return name
    return '其他'

RELEASE_PROGRAMS = {'製作發行-創作樂團', '製作發行-創作新聲', '製作發行-錄製升級', '製作發行-企製升級', '本土語言專輯'}
ARTIST_PROJECT_PROGRAMS = {'行銷推廣', '星品牌經紀', '赴國外參與國際活動'}  # 常是某藝人的計畫，但也可能是音樂節／公司

# ---- 3. 從案名抽藝人 ----
NOISE_PREFIX = re.compile(
    r'^(\d{2,3}年度?)?[「」\s]*(本土語言)?流行音樂[^：:\-–—]*?(計畫補助案|補助案|補助|計畫|徵案)[」\s]*(第[一二三四五六]類)?[：:\-–—]?\s*'
)
SUFFIX_WORDS = re.compile(
    r'(的)?(?:首張|第[一二三四五六七八九十\d]+張|全新|最新|個人|全創作|創作|跨界|概念|同名|新|首部|雙|'
    r'台語|臺語|客語|原住民族?語|[\u4e00-\u9fff]{1,4}族語|族語|華語|英文|日文|演奏|爵士|現代爵士|電子音樂|饒舌|搖滾|\s)*'
    r'(專輯|EP|單曲|作品|音樂專輯|迷你專輯).*$'
)
PROJECT_WORDS = re.compile(r'(\d{4}年?)?\s*(年度)?(新專輯)?.{0,6}?(行銷|推廣|巡迴|巡演|演唱會|海外|國際|全球|品牌|企劃|企畫|計畫|計劃).*$')
LANG_ONLY = re.compile(r'^(台語|臺語|客語|華語|族語|英文|日文|爵士|演奏|電子音樂|第[一二三四五六]類|補助案?)$')
TRAIL = re.compile(r'[\s\-–—:：,，、/\|\[\]【】()（）"“”\'‘’]+$|^[\s\-–—:：,，、/\|\[\]【】()（）"“”\'‘’]+')
BAD = re.compile(r'(計畫|計劃|企劃|企畫|製作|發行|行銷|巡迴|巡演|演唱會|音樂節|節目|培訓|課程|專案|平台|平臺|推廣|補助|原聲帶|配樂|海外|國際|發展)')

def clean(s):
    s = re.sub(r'\b(19|20)\d{2}\b', '', s)
    s = TRAIL.sub('', s)
    s = TRAIL.sub('', s)
    return s.strip()

def extract_from_case(case, project=False):
    c = NOISE_PREFIX.sub('', case.strip())
    c = c.strip('[]【】 ')
    # 開頭被引號包住的團名：「春麵樂隊…、『乩童秩序』樂團之…
    m = re.match(r'^[「『]([^」』《》]{1,20})[」』]\s*(樂團|樂隊)?(之|的)?', c)
    if m and m.end() < len(c):
        return clean(m.group(1) + (m.group(2) or '')), 'quoted_name'
    c = c.lstrip('「『')
    # 「X《專輯》」或「X「專輯」」：取書名號前面
    m = re.match(r'^(.{1,25}?)\s+[\-–—]\s+', c)
    if m and not re.search(r'\d{2,3}年|計畫|計劃', m.group(1)):
        return clean(SUFFIX_WORDS.sub('', m.group(1))), 'before_dash'
    m = re.match(r'^(.{1,30}?)\s*[《「【『<〔]', c)
    if m and clean(SUFFIX_WORDS.sub('', m.group(1))):
        return clean(SUFFIX_WORDS.sub('', m.group(1))), 'before_title_mark'
    # 「《專輯》X首張…」：取書名號後面
    m = re.match(r'^[《「【『〔][^》」】』〕]+[》」】』〕]\s*(.+)$', c)
    if m:
        rest = clean(SUFFIX_WORDS.sub('', m.group(1)))
        if rest:
            return rest, 'after_title_mark'
    # 「X首張專輯…」「X 第三張專輯」
    m = SUFFIX_WORDS.search(c)
    if m and m.start() > 0:
        cand = clean(c[: m.start()])
        if cand:
            return cand, 'before_album_word'
    # 「X - 專輯名」「X – The Demo」
    # 「血肉果汁機：黃金太子哥」
    m = re.match(r'^([^：:《》「」]{1,15})[：:]\s*\S', c)
    if m:
        return clean(m.group(1)), 'before_colon'
    return '', ''

def judge(cand):
    if not cand or LANG_ONLY.match(cand):
        return 'none'
    if BAD.search(cand) or len(cand) > 24 or COMPANY.search(cand):
        return 'low'
    return 'medium'

out = []
seen = set()
for r in rows:
    dup_key = (r['announcementId'], r['applicant'].strip(), r['caseName'].strip(), r['amount'], r.get('subType', ''))
    duplicate = dup_key in seen
    seen.add(dup_key)
    prog = program(r['title'])
    artist, method, conf = '', '', 'none'
    applicant = r['applicant'].strip()
    if r['applicantField'] == '樂團名稱' or prog == '製作發行-創作樂團':
        artist, method, conf = applicant, 'band_name_field', 'high'
    elif prog == '製作發行-創作新聲' and not COMPANY.search(applicant):
        artist, method, conf = applicant, 'individual_applicant', 'high'
        # 創作新聲若案名寫了藝名（如「米弦《人生八點檔》」），一併記錄
        alias, _ = extract_from_case(r['caseName'])
        if alias and alias != applicant and judge(alias) == 'medium':
            method = f'individual_applicant (藝名可能是：{alias})'
    elif prog in RELEASE_PROGRAMS or prog in ARTIST_PROJECT_PROGRAMS:
        artist, method = extract_from_case(r['caseName'], project=prog in ARTIST_PROJECT_PROGRAMS)
        conf = judge(artist)
        if conf == 'none':
            artist, method = '', ''
        if conf != 'none' and prog in ARTIST_PROJECT_PROGRAMS and conf == 'medium':
            conf = 'low'  # 行銷、星品牌、出國案也可能是音樂節或公司，一律人工確認
        if not artist and r['recipientType'].startswith('個人') and not COMPANY.search(applicant):
            artist, method, conf = applicant, 'individual_applicant', 'medium'
    else:
        method = 'not_artist_release'  # 原聲帶、節目、跨界合製、培訓、國際節目
    out.append({
        'announcementId': r['announcementId'],
        'year': r['publishDate'][:3],
        'program': prog,
        'applicant': applicant,
        'caseName': r['caseName'],
        'amount': r['amount'],
        'artist_guess': artist,
        'confidence': conf,
        'method': method,
        'columns_swapped_on_site': 'Y' if r['announcementId'] in swapped_ann else '',
        'duplicate_on_site': 'Y' if duplicate else '',
        'needs_review': 'Y' if conf == 'low' or (conf == 'medium' and (prog not in RELEASE_PROGRAMS or len(artist) > 12 or re.search(r'[\u4e00-\u9fff]\s+[\u4e00-\u9fff]', artist))) else '',
    })

with open('artist_map.csv', 'w', newline='', encoding='utf-8-sig') as f:
    w = csv.DictWriter(f, fieldnames=list(out[0].keys()))
    w.writeheader()
    w.writerows(out)

# ---- 4. 以藝人彙總（只算 high / medium） ----
agg = collections.defaultdict(lambda: {'amount': 0, 'cases': 0, 'years': set(), 'programs': set()})
for o in out:
    if o['confidence'] in ('high', 'medium') and o['artist_guess'] and not o['duplicate_on_site']:
        key = re.sub(r'\s+', ' ', o['artist_guess']).strip()
        a = agg[key]
        a['amount'] += int(o['amount'] or 0)
        a['cases'] += 1
        a['years'].add(o['year'])
        a['programs'].add(o['program'])
with open('artist_summary.csv', 'w', newline='', encoding='utf-8-sig') as f:
    w = csv.writer(f)
    w.writerow(['artist', 'total_amount', 'cases', 'years', 'programs'])
    for k, v in sorted(agg.items(), key=lambda x: -x[1]['amount']):
        w.writerow([k, v['amount'], v['cases'], ' '.join(sorted(v['years'])), ' / '.join(sorted(v['programs']))])

c = collections.Counter(o['confidence'] for o in out)
print('duplicates', sum(o['duplicate_on_site'] == 'Y' for o in out), 'rows', len(out), dict(c), 'swapped announcements', len(swapped_ann), 'artists', len(agg))
