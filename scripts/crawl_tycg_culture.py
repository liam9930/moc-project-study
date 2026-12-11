#!/usr/bin/env python3
"""桃園市政府文化局：主計處公開的「桃園市政府對民間團體補(捐)助經費明細表」（全市，半年報），切出文化局那一段，用關鍵字挑出音樂相關。

列表（主計處「補(捐)助民間團體經費明細表」，分頁）→ 每年涵蓋到最晚月份的那一份 → 內頁的 ODS（沒有就用 XLSX）
→ data/funders/tycg-culture/grants.csv（matchedBy=keyword）、report.csv、review.csv。
檔案快取在 data/funders/tycg-culture/raw/（不進版控）。不需要額外套件。

全市的表按機關分段，按「主辦機關」欄位留文化局與所屬機關（見 SECTIONS）的列，各段的「小計」加起來拿來核對。
小計列的位置不一定：110 年起在每段開頭，108–109 年在每段結尾，107 年以前有的年份沒有小計（無法核對）。
解析、關鍵字、合計核對沿用 crawl_tainan.py。

主計處網站不要求壓縮時常在傳到一半卡住，所以一律帶 Accept-Encoding: gzip。
"""
import argparse
import csv
import gzip
import html
import os
import re
import sys
import time
import urllib.parse
import urllib.request

sys.path.insert(0, os.path.dirname(__file__))
import crawl_hakka as hk  # noqa: E402
import crawl_tainan as tn  # noqa: E402

BASE = 'https://dbas.tycg.gov.tw/'
LIST = BASE + 'News.aspx?n=12188&sms=15045&page={p}&PageSize=20'
OUT = 'data/funders/tycg-culture'
FUNDER = '桃園市政府文化局'
# 主辦機關和段名寫法不一（「桃園市政府 文化局」「文化局」「桃園縣政府文化局」「桃園市立 大溪木藝生態博物館」），
# 去掉這些前綴再比。114 年起所屬機關併在文化局一段，更早各自一段
SECTIONS = ('文化局', '藝文設施管理中心', '大溪木藝生態博物館', '圖書館')
# 關鍵字的誤判：文化局的「影視製作案」（電影、紀錄片，題材是音樂人也一樣）、美術和文藝團體的作品「專輯」、
# 社區購置圖書、龍獅鼓藝（舞獅）、舞蹈踩街；九歌兒童劇團與雲門《九歌》、芭蕾舞團、歌仔戲班（歌子戲、大明園歌劇團）
NOT_WHAT_RE = re.compile(r'影視製作|專輯出版|作品專輯|聯展|圖書|龍獅|舞蹈踩街')
NOT_WHO_RE = re.compile(r'九歌|雲門|芭蕾|歌子戲|大明園')
# 財團法人桃園市文化基金會代管的桃園市國樂團（市立樂團）營運與樂器費，每年 3–4 千萬，另歸一類
ORCHESTRA_RE = re.compile(r'國樂團營運|國樂團樂器')
ORCHESTRA_PROGRAM = '桃園市國樂團營運（經財團法人桃園市文化基金會）'
_tn_is_music = tn.is_music


def is_music(r):
    if NOT_WHAT_RE.search(r['what']) or NOT_WHO_RE.search(re.sub(r'\s', '', r['who'])):
        return False
    return _tn_is_music(r)


tn.is_music = is_music  # finish() 用模組內的 is_music 挑音樂、排 review.csv


def section_name(s):
    return re.sub(r'^(桃園市政府|桃園縣政府|桃園市立|桃園縣立|桃園市|桃園縣|市立|縣立)', '', re.sub(r'\s', '', s))
DELAY = 1.5
# 96–98 年的表是「半年報表」（下半年那份只有 7–12 月，不是全年累計），要上下半年相加才是全年，
# 和其他年份的做法不同，先不收；93–95 年的表裡沒有文化局的列。99 年起是全年度累計報表
MIN_YEAR = 99


def get(url, binary=False):
    time.sleep(DELAY)
    req = urllib.request.Request(url, headers={'User-Agent': hk.UA, 'Accept-Encoding': 'gzip'})
    for i in range(3):
        try:
            with urllib.request.urlopen(req, timeout=120) as r:
                b = r.read()
                if r.headers.get('Content-Encoding') == 'gzip':
                    b = gzip.decompress(b)
            return b if binary else b.decode('utf-8', 'replace')
        except Exception:
            if i == 2:
                raise
            time.sleep(10)


def links(h, base):
    for href, text in re.findall(r'<a[^>]+href="([^"]+)"[^>]*>(.*?)</a>', h, re.S):
        yield urllib.parse.urljoin(base, html.unescape(href)), re.sub(r'<[^>]+>|\s+', '', html.unescape(text))


def coverage(title):
    """標題 → (年, 涵蓋到幾月)。新的寫「至114年12月止」，100–104 年寫「上半年」「下半年」。"""
    y = re.search(r'(\d{2,3})年', title)
    m = re.search(r'至\s*\d{2,3}年(\d{1,2})月', title)
    if not y:
        return None, 0
    if m:
        return y.group(1), int(m.group(1))
    return y.group(1), 12 if '下半年' in title or '全年' in title else 6 if '上半年' in title else 0


def listing():
    """回傳 [(標題, 年, 月, 內頁網址)]。"""
    out, seen = [], set()
    for p in range(1, 10):
        h = get(LIST.format(p=p))
        n = 0
        for url, t in links(h, BASE):
            if 'News_Content.aspx' not in url or '明細表' not in t or url in seen:
                continue
            seen.add(url)
            n += 1
            y, m = coverage(t)
            out.append((t, y, m, url))
        if not n:
            break
    return out


def attachment(url):
    """內頁 → (副檔名, 下載網址)，優先 ODS，其次 XLSX。"""
    h = get(url)
    files = {}
    for u, t in links(h, url):
        m = re.match(r'(ods|xlsx|xls|pdf)\(', t, re.I)
        if m and 'Download.ashx' in u:
            files.setdefault(m.group(1).lower(), u)
    for ext in ('ods', 'xlsx'):
        if ext in files:
            return ext, files[ext]
    return None, ', '.join(sorted(files))


def parse(path):
    """整份表解析後，按主辦機關留文化局與所屬機關的列；各段的「小計」加起來當合計核對。"""
    rows = tn.ods_rows(path) if path.endswith('.ods') else tn.xlsx_rows(path)
    year, month, unit, _, out = tn.parse_rows(rows, '\n'.join(' '.join(r) for r in rows[:8]))
    total = None
    for r in rows:
        c0, c1 = (re.sub(r'\s', '', c) for c in (r + ['', ''])[:2])
        if c1 == '小計' and section_name(c0) in SECTIONS:
            n = next((c.replace(',', '') for c in r[2:] if re.fullmatch(r'[\d,]+', c.strip())), None)
            if n:
                total = (total or 0) + int(n)
    out = [r for r in out if section_name(r['org']) in SECTIONS]
    return year, month, unit, (total * unit if total is not None else None), out


def unit_name(org):
    """文化局本身留空，所屬機關（藝文設施管理中心、大溪木藝生態博物館等）統一成「桃園市XX」。"""
    o = re.sub(r'^(桃園市政府|桃園市立|桃園市)', '', re.sub(r'\s', '', org))
    return '' if o in ('', '文化局') else '桃園市' + o


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument('--delay', type=float, default=1.5)
    a = ap.parse_args()
    global DELAY
    DELAY = a.delay

    items = listing()
    print(f'桃園市主計處：{len(items)} 份明細表', flush=True)
    last = {}
    for _, y, m, _ in items:
        if y:
            last[y] = max(last.get(y, 0), m)
    parsed, report, done = [], [], set()
    for title, y, m, url in items:
        if y and int(y) < MIN_YEAR:
            report.append({'title': title, 'file': url, 'rows': 0, 'music': 0,
                           'note': f'{MIN_YEAR} 年以前是半年報表（非全年累計）或沒有文化局的列，未收'})
            continue
        if not y or m < last[y] or y in done:
            report.append({'title': title, 'file': url, 'rows': 0, 'music': 0,
                           'note': f'由 {y} 年涵蓋到 {last.get(y)} 月的那份涵蓋，未下載' if y else '看不出年度，略過'})
            continue
        done.add(y)
        path = None
        for ext in ('ods', 'xlsx'):
            p = os.path.join(OUT, 'raw', f'{y}-{m:02d}.{ext}')
            if os.path.exists(p):
                path, file_url = p, url
        if not path:
            ext, file_url = attachment(url)
            if not ext:
                report.append({'title': title, 'file': url, 'rows': 0, 'music': 0,
                               'note': f'沒有 ODS／XLSX（有：{file_url or "無"}）'})
                continue
            b = get(file_url, binary=True)
            if not b.startswith(b'PK'):
                report.append({'title': title, 'file': file_url, 'rows': 0, 'music': 0, 'note': '下載到的不是試算表'})
                continue
            path = os.path.join(OUT, 'raw', f'{y}-{m:02d}.{ext}')
            os.makedirs(os.path.dirname(path), exist_ok=True)
            with open(path, 'wb') as f:
                f.write(b)
        try:
            _, month, unit, total, rows = parse(path)
        except Exception as e:
            report.append({'title': title, 'file': url, 'rows': 0, 'music': 0, 'note': f'解析失敗 {e!r}'})
            continue
        if not rows:
            report.append({'title': title, 'file': url, 'rows': 0, 'music': 0, 'note': '找不到文化局的段落'})
            continue
        parsed.append({'title': title, 'url': url, 'year': y, 'month': month or m, 'unit': unit, 'total': total,
                       'rows': rows})
    tn.finish(parsed, report, OUT, FUNDER, '桃園市政府對民間團體補(捐)助經費明細表（文化局與所屬機關）', unit_name)
    relabel_orchestra()


def relabel_orchestra():
    """市立國樂團的營運費不是對外的補助，program 另標，網站上可以分開看。"""
    path = os.path.join(OUT, 'grants.csv')
    with open(path, encoding='utf-8-sig', newline='') as f:
        rows = list(csv.DictReader(f))
    for r in rows:
        if ORCHESTRA_RE.search(r['caseName']):
            r['program'] = ORCHESTRA_PROGRAM
    with open(path, 'w', newline='', encoding='utf-8-sig') as f:
        w = csv.DictWriter(f, hk.COLS, quoting=csv.QUOTE_ALL)
        w.writeheader()
        w.writerows(rows)


if __name__ == '__main__':
    main()
