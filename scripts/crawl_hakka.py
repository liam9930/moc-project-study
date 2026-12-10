#!/usr/bin/env python3
"""客家委員會「獎補助結果」的每季「補助情形公告」PDF，用關鍵字挑出音樂相關的補助。

列表（POST 分頁）→ 每則公告的附件 PDF → pdfplumber 讀表格
→ data/funders/hakka/grants.csv（matchedBy=keyword）、report.csv，
以及 review.csv（沒命中關鍵字、但名稱有唱、曲、謠等字的案子，給人工檢查有沒有漏找）。
PDF 快取在 data/funders/hakka/raw/（不進版控）。需要 pdfplumber。

102 年第一、二、四季的 PDF 中文字是圖片，用 macOS Vision OCR 一次轉好存在 manual_102.csv，
遇到這三則公告就讀那個檔（OCR 可能有錯字，金額與日期是 PDF 原本的文字，不受影響）。
"""
import argparse
import csv
import http.cookiejar
import html
import os
import re
import time
import unicodedata
import urllib.parse
import urllib.request

UA = 'Mozilla/5.0 (compatible; moc-project-study public grant data)'
BASE = 'https://www.hakka.gov.tw'
LIST = BASE + '/chhakka/app/data/query?module=givensubsidy&id=326'
OUT = 'data/funders/hakka'
DELAY = 1.5

CN = {'零': 0, '〇': 0, '一': 1, '二': 2, '三': 3, '四': 4, '五': 5, '六': 6, '七': 7, '八': 8, '九': 9}


def cn_year(s):
    """一百一十五 → 115，一百零九 → 109"""
    m = re.match(r'一百([零一二三四五六七八九十]*)', s)
    if not m:
        m2 = re.match(r'(\d{2,3})', s)
        return m2.group(1) if m2 else ''
    rest = m.group(1).lstrip('零')
    if '十' in rest:
        a, _, b = rest.partition('十')
        n = (CN.get(a, 1) if a else 1) * 10 + (CN.get(b, 0) if b else 0)
    else:
        n = CN.get(rest, 0)
    return str(100 + n)


OPENER = urllib.request.build_opener(urllib.request.HTTPCookieProcessor(http.cookiejar.CookieJar()))

MUSIC_RE = re.compile(r'音樂|歌|樂團|樂隊|專輯|演唱|八音|合唱|管樂|弦樂|國樂|樂集|樂曲|唱片|詞曲|作曲|樂器|吟唱|MV|演奏|鼓|music',
                      re.IGNORECASE)
# 名稱有音樂字眼、但其實是硬體工程（紀念館裝修、音樂公園景觀、山歌步道等）的不算
NOT_MUSIC_RE = re.compile(r'工程|規劃設計|裝修|修繕|景觀|營造|建置|設置計畫|興建|整建|步道|公園')
# 有關鍵字但不是音樂的詞：地名鶯歌、鼓山，宗教的詩歌，鼓勵、鼓舞，
# 客語「打嘴鼓」（聊天，客語推廣活動），原民會的鼓睦德工坊（數位轉型案）
NOT_MUSIC_WORDS = ('鶯歌', '鼓山', '詩歌', '鼓勵', '鼓舞', '嘴鼓', '鼓睦德')
# 社區歌謠班、研習、聯誼這類活動：保留，但歸成另一個類別，網站上可以分開看
# 「班」只認這幾種，不然西班牙、大師班、職人專班也會被算進來
COMMUNITY_RE = re.compile(r'研習|(歌謠|歌唱|山歌|合唱|才藝|長青|樂齡|成長|學習|社區)班|講座|宣導|健行|淨山|關懷|聯誼|長青|樂齡')
COMMUNITY_PROGRAM = '社區歌謠研習與聯誼活動（季報表）'
# 命中社區規則的案子裡，專業培訓（北管八音研習、詞曲創作研習、人才培訓）和樂團自己辦的研習、講座另成一類；
# 樂團辦的其他活動（「登山健行音樂會」「樂齡音樂同樂會」）是演出，回到一般類別。
# 社區的歌謠班、歌唱班、媽媽教室就算寫「培訓」也還是社區類，除非教的是八音、北管
PRO_RE = re.compile(r'人才|八音|北管|詞曲|作曲|創作')
ENSEMBLE_RE = re.compile(r'樂團|樂隊|樂集|樂坊|合唱團|國樂|管樂|交響')
TEACH_RE = re.compile(r'研習|培訓|傳習|師資|班|講座|工坊|營')
CLASS_RE = re.compile(r'(歌謠|歌唱|山歌|合唱|才藝|長青|樂齡|成長|學習|社區|研習)班|媽媽教室')
TRAINING_PROGRAM = '音樂人才培訓與樂團研習（季報表）'
GENERAL_PROGRAM = '補助民間團體及個人（季報表）'
# 客家流行音樂的專門計畫沒有公開核定名單，錢都在季報裡；案名寫了計畫名稱的就歸到該計畫
POP_PROGRAMS = [
    (re.compile(r'金曲歌手MV製作及推廣'), '客家流行音樂金曲歌手MV製作及推廣補助'),
    (re.compile(r'介入主流'), '客家流行音樂介入主流推廣補助'),
]
# 沒命中 MUSIC_RE、但可能是音樂的字，列進 review.csv
REVIEW_RE = re.compile(r'唱|曲|謠|調|聲|音|樂|鼓|笛|琴|弦|嗩吶|胡')
REVIEW_NOISE = ('快樂', '歡樂', '樂齡', '樂活', '安樂', '康樂', '語音', '音標', '發音', '拼音', '影音', '音訊', '聲明',
                '調查', '調研', '協調', '調整', '空調', '調適', '觀音', '樂園', '娛樂', '樂業', '和樂', '樂土', '樂利',
                '樂生', '永樂', '同樂', '樂趣', '樂學', '聲望', '聲譽', '曲線', '彎曲', '胡同', '鼓勵', '鼓舞', '聲光')
COLS = ['funder', 'funderUnit', 'year', 'round', 'program', 'basis', 'applicant', 'caseName', 'amount', 'note',
        'matchedBy', 'announcement', 'sourceUrl']


# 部分 PDF 用了 CJK 相容字（「金」是 U+F90A、「樂」是 U+F914），看起來一樣但比對不到。
# 只轉這兩段，不用整份 NFKC，免得全形標點也被改掉
_COMPAT = re.compile(r'[\u2e80-\u2fdf\uf900-\ufaff]')


def norm(s):
    return _COMPAT.sub(lambda m: unicodedata.normalize('NFKC', m.group(0)), s)


def music_text(r):
    t = r['what'] + ' ' + r['who']
    for w in NOT_MUSIC_WORDS:
        t = t.replace(w, '')
    return t


# 看 review.csv 補的字，只用在客委會（crawl_cip.py 共用 MUSIC_RE，原民會的「樂舞」很多，另外處理）。
# 樂器字只看案名，申請者常有人名帶「琴」
EXTRA_WHAT_RE = re.compile(r'二胡|胡琴|南胡|椰胡|笛|琴|弦|嗩吶|擊樂|說唱|唸唱|念唱|樂舞|傳唱|教唱|唱遊|彈唱|唱客|美聲|聲樂|'
                           r'民謠|主題曲|聲林之王|童謠.*(創作|展演|演出|比賽|唱)|(創作|展演|比賽).*童謠')
EXTRA_WHO_RE = re.compile(r'樂舞|說唱')
EXTRA_NOT = ('琴棋書畫', '笛聲響起', '有聲書', '有聲電子書')
# 客家戲曲（採茶戲、客家大戲）：收，但另成一類（見 program_of）
OPERA_RE = re.compile(r'戲曲|大戲|採茶戲|採茶劇|三腳採茶')
OPERA_PROGRAM = '客家戲曲（季報表）'


def is_opera(r):
    return bool(OPERA_RE.search(r['what']) or re.search(r'採茶', r['who']))


def music_words(r):
    """不算戲曲，有沒有音樂字"""
    what = r['what']
    for w in EXTRA_NOT:
        what = what.replace(w, '')
    return bool(MUSIC_RE.search(music_text(r)) or EXTRA_WHAT_RE.search(what) or EXTRA_WHO_RE.search(r['who']))


def is_music(r):
    if NOT_MUSIC_RE.search(r['what']):
        return False
    return music_words(r) or is_opera(r)


def needs_review(r):
    t = r['what']
    for w in REVIEW_NOISE + NOT_MUSIC_WORDS:
        t = t.replace(w, '')
    return bool(REVIEW_RE.search(t)) and not NOT_MUSIC_RE.search(r['what'])


def program_of(r):
    what, who = r['what'], r['who']
    for pat, name in POP_PROGRAMS:
        if pat.search(what.replace(' ', '')):
            return name
    # 只靠戲曲字才算音樂的歸戲曲類；「客家歌謠、八音暨採茶戲推廣」這種本來就有音樂字的照原本分
    if is_opera(r) and not music_words(r):
        return OPERA_PROGRAM
    if not COMMUNITY_RE.search(what):
        return GENERAL_PROGRAM
    if CLASS_RE.search(what) and not re.search(r'八音|北管', what):
        return COMMUNITY_PROGRAM
    if (PRO_RE.search(what) or ENSEMBLE_RE.search(who)) and TEACH_RE.search(what):
        return TRAINING_PROGRAM
    if ENSEMBLE_RE.search(who):
        return GENERAL_PROGRAM
    return COMMUNITY_PROGRAM


def dedupe(rows):
    """季報的金額欄是「含累積金額」，同一案可能在後面幾季重複出現：同年度、同對象、同事項只留金額最大的一筆"""
    best = {}
    for r in rows:
        k = (r['year'], r['applicant'], r['caseName'])
        if k not in best or r['amount'] > best[k]['amount']:
            best[k] = r
    return list(best.values())


def manual_rows():
    """manual_102.csv：公告標題 → 列（格式和 parse_pdf 一樣）"""
    path = os.path.join(OUT, 'manual_102.csv')
    got = {}
    if os.path.exists(path):
        with open(path, encoding='utf-8-sig') as f:
            for r in csv.DictReader(f):
                got.setdefault(r['announcement'], []).append(
                    {'what': r['caseName'], 'who': r['applicant'], 'amount': int(r['amount']), 'date': r['date']})
    return got


def get(url, data=None, binary=False):
    time.sleep(DELAY)
    req = urllib.request.Request(url, data=data, headers={'User-Agent': UA, 'Referer': BASE + '/chhakka/app/data/list?id=326'})
    for i in range(3):
        try:
            with OPENER.open(req, timeout=90) as r:
                b = r.read()
            return b if binary else b.decode('utf-8', 'replace')
        except Exception:
            if i == 2:
                raise
            time.sleep(5 * (i + 1))


def announcements():
    docs, seen = [], set()
    # 先拿 session cookie 與 _csrf，POST 分頁才有效
    first = get(BASE + '/chhakka/app/data/list?id=326')
    csrf = re.search(r'name="_csrf"\s+value="([^"]+)"', first)
    for page in range(0, 40):
        form = {'page': page, 'pageSize': 50, '_csrf': csrf.group(1) if csrf else ''}
        h = get(LIST, data=urllib.parse.urlencode(form).encode())
        found = 0
        # 每則公告是一個 <a href="...serno=..."> 區塊，標題在 <p class="subject">
        for blk in re.split(r'<a\s', h)[1:]:
            href = re.match(r'[^>]*href="([^"]*givensubsidy[^"]*serno=([^"&]+)[^"]*)"', blk)
            subj = re.search(r'class="subject">([^<]+)<', blk.split('</a>')[0])
            if not href or not subj:
                continue
            serno = href.group(2)
            t = re.search(r'(\S+年度第\S季補助情形公告)', subj.group(1))
            if serno in seen or not t:
                continue
            seen.add(serno)
            found += 1
            m = href
            docs.append({'url': urllib.parse.urljoin(BASE, html.unescape(m.group(1))), 'title': t.group(1)})
        print(f'  列表第 {page + 1} 頁：{found} 則季報', flush=True)
        if '查無資料' in h:
            break
    return docs


def parse_pdf(path):
    import pdfplumber
    rows, hdr = [], None
    with pdfplumber.open(path) as pdf:
        for p in pdf.pages:
            for t in p.extract_tables():
                for raw in t:
                    cells = [norm(c or '').replace('\n', '').strip() for c in raw]
                    if any('事項' in c for c in cells) and any('對象' in c for c in cells):
                        hdr = {
                            'what': next(i for i, c in enumerate(cells) if '事項' in c),
                            'who': next(i for i, c in enumerate(cells) if '對象' in c and '縣' not in c),
                            'amt': next(i for i, c in enumerate(cells) if '金額' in c),
                            'date': next((i for i, c in enumerate(cells) if '日期' in c), None),
                        }
                        continue
                    if not hdr or len(cells) <= hdr['amt']:
                        continue
                    amt = re.sub(r'[^\d]', '', cells[hdr['amt']])
                    if not amt:
                        continue
                    rows.append({'what': cells[hdr['what']], 'who': cells[hdr['who']], 'amount': int(amt),
                                 'date': cells[hdr['date']] if hdr['date'] is not None and hdr['date'] < len(cells) else ''})
    return rows


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument('--delay', type=float, default=1.5)
    a = ap.parse_args()
    global DELAY
    DELAY = a.delay

    docs = announcements()
    print(f'客委會：{len(docs)} 則季報公告', flush=True)
    out, report, review = [], [], []
    manual = manual_rows()
    for d in docs:
        h = get(d['url'])
        atts = [urllib.parse.urljoin(BASE, html.unescape(u)) for u in
                dict.fromkeys(re.findall(r'href="([^"]*/app/data/doc\?[^"]*)"', h))]
        year = cn_year(d['title'])
        q = re.search(r'第(\S)季', d['title'])
        rnd = f'第{q.group(1)}季' if q else ''
        for i, u in enumerate(atts):
            path = os.path.join(OUT, 'raw', f"{d['title']}-{i}.pdf")
            os.makedirs(os.path.dirname(path), exist_ok=True)
            if not os.path.exists(path):
                with open(path, 'wb') as f:
                    f.write(get(u, binary=True))
            with open(path, 'rb') as f:
                if f.read(5) != b'%PDF-':
                    report.append({'title': d['title'], 'file': u, 'rows': 0, 'music': 0, 'note': '不是 PDF'})
                    continue
            try:
                rows = manual[d['title']] if d['title'] in manual and i == 0 else parse_pdf(path)
            except Exception as e:
                report.append({'title': d['title'], 'file': u, 'rows': 0, 'music': 0, 'note': f'解析失敗 {e!r}'})
                continue
            music = [r for r in rows if is_music(r)]
            review += [{'year': year, 'round': rnd, 'applicant': r['who'], 'caseName': r['what'], 'amount': r['amount'],
                        'announcement': d['title'], 'sourceUrl': u} for r in rows if not is_music(r) and needs_review(r)]
            report.append({'title': d['title'], 'file': u, 'rows': len(rows), 'music': len(music),
                           'note': ('OCR（manual_102.csv）' if d['title'] in manual and i == 0 else '') if rows else '沒有可讀的表格'})
            print(f"{d['title']}：{len(rows)} 筆，音樂關鍵字 {len(music)} 筆", flush=True)
            for r in music:
                out.append({'funder': '客家委員會', 'funderUnit': '', 'year': year, 'round': rnd,
                            'program': program_of(r), 'basis': '客家委員會補助情形季報表',
                            'applicant': r['who'], 'caseName': r['what'], 'amount': r['amount'],
                            'note': r['date'], 'matchedBy': 'keyword', 'announcement': d['title'], 'sourceUrl': u})

    n = len(out)
    out = dedupe(out)
    print(f'同年度重複出現（累積金額）合併掉 {n - len(out)} 筆')
    review = sorted(dedupe(review), key=lambda r: -r['amount'])

    os.makedirs(OUT, exist_ok=True)
    with open(os.path.join(OUT, 'grants.csv'), 'w', newline='', encoding='utf-8-sig') as f:
        w = csv.DictWriter(f, COLS, quoting=csv.QUOTE_ALL)
        w.writeheader()
        w.writerows(out)
    with open(os.path.join(OUT, 'report.csv'), 'w', newline='', encoding='utf-8-sig') as f:
        w = csv.DictWriter(f, ['title', 'file', 'rows', 'music', 'note'], quoting=csv.QUOTE_ALL)
        w.writeheader()
        w.writerows(report)
    with open(os.path.join(OUT, 'review.csv'), 'w', newline='', encoding='utf-8-sig') as f:
        w = csv.DictWriter(f, ['year', 'round', 'applicant', 'caseName', 'amount', 'announcement', 'sourceUrl'],
                           quoting=csv.QUOTE_ALL)
        w.writeheader()
        w.writerows(review)
    print(f'待人工檢查（沒命中關鍵字但可能是音樂）{len(review)} 筆，見 review.csv')
    print(f'寫入 {len(out)} 筆，合計 {sum(r["amount"] for r in out):,} 元')


if __name__ == '__main__':
    main()
