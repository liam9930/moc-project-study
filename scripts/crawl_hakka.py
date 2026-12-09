#!/usr/bin/env python3
"""客家委員會「獎補助結果」的每季「補助情形公告」PDF，用關鍵字挑出音樂相關的補助。

列表（POST 分頁）→ 每則公告的附件 PDF → pdfplumber 讀表格
→ data/funders/hakka/grants.csv（matchedBy=keyword）與 report.csv。
PDF 快取在 data/funders/hakka/raw/（不進版控）。需要 pdfplumber。
"""
import argparse
import csv
import html
import os
import re
import time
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
    m = re.match(r'一百([零一二三四五六七八九十]+)', s)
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


def get(url, data=None, binary=False):
    time.sleep(DELAY)
    req = urllib.request.Request(url, data=data, headers={'User-Agent': UA})
    for i in range(3):
        try:
            with urllib.request.urlopen(req, timeout=90) as r:
                b = r.read()
            return b if binary else b.decode('utf-8', 'replace')
        except Exception:
            if i == 2:
                raise
            time.sleep(5 * (i + 1))


def announcements():
    docs, seen = [], set()
    for page in range(0, 40):
        h = get(LIST, data=urllib.parse.urlencode({'page': page}).encode())
        found = 0
        for m in re.finditer(r'href="([^"]*module=givensubsidy[^"]*serno=([0-9a-f-]{36})[^"]*)"[^>]*>([\s\S]*?)</a>', h):
            serno = m.group(2)
            text = re.sub(r'<[^>]+>|\s+', ' ', m.group(3))
            t = re.search(r'(\S+年度第\S季補助情形公告)', text)
            if serno in seen or not t:
                continue
            seen.add(serno)
            found += 1
            docs.append({'url': urllib.parse.urljoin(BASE, html.unescape(m.group(1))), 'title': t.group(1)})
        if not found:
            break
    return docs


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument('--dump', type=int, default=0, help='印出前 N 份 PDF 的表格')
    ap.add_argument('--delay', type=float, default=1.5)
    a = ap.parse_args()
    global DELAY
    DELAY = a.delay
    import pdfplumber

    docs = announcements()
    print(f'客委會：{len(docs)} 則季報公告', flush=True)
    for n, d in enumerate(docs):
        h = get(d['url'])
        atts = [urllib.parse.urljoin(BASE, html.unescape(u)) for u in
                dict.fromkeys(re.findall(r'href="([^"]*/app/data/doc\?[^"]*)"', h))]
        print(d['title'], len(atts), '個附件', flush=True)
        for i, u in enumerate(atts):
            path = os.path.join(OUT, 'raw', f"{d['title']}-{i}.pdf")
            os.makedirs(os.path.dirname(path), exist_ok=True)
            if not os.path.exists(path):
                with open(path, 'wb') as f:
                    f.write(get(u, binary=True))
            if n < a.dump:
                with open(path, 'rb') as f:
                    head = f.read(5)
                print('   附件', i, head)
                if head != b'%PDF-':
                    continue
                with pdfplumber.open(path) as pdf:
                    print('   頁數', len(pdf.pages))
                    for p in pdf.pages[:2]:
                        for t in p.extract_tables()[:1]:
                            for row in t[:12]:
                                print('   ', ' | '.join((c or '').replace('\n', '') for c in row))
                    # 找音樂關鍵字的列
                    k = 0
                    for p in pdf.pages:
                        for t in p.extract_tables():
                            for row in t:
                                s = ' | '.join((c or '').replace('\n', '') for c in row)
                                if re.search(r'音樂|歌|樂團|專輯|演唱|八音', s) and k < 15:
                                    print('   ♪', s)
                                    k += 1


if __name__ == '__main__':
    main()
