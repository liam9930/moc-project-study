#!/usr/bin/env python3
"""縣市政府的音樂補助核定名單（PDF）。

- 臺中市政府新聞局：流行音樂產業活動行銷推廣補助（109 年起）、推廣硬地音樂活動補助（107–109 年）
- 高雄市政府文化局：藝文補助「表演藝術類獲補助一覽表」，只留音樂相關（關鍵字）

PDF 下載到 data/funders/<id>/raw/（不進版控），表格用 pdfplumber 讀。
--dump 只印出每個 PDF 抽到的表格，用來調整解析規則。
"""
import argparse
import csv
import html
import json
import os
import re
import sys
import time
import urllib.parse
import urllib.request

UA = 'Mozilla/5.0 (compatible; moc-project-study public grant data)'
DELAY = 1.5


def get(url, binary=False):
    time.sleep(DELAY)
    req = urllib.request.Request(url, headers={'User-Agent': UA})
    with urllib.request.urlopen(req, timeout=60) as r:
        b = r.read()
    return b if binary else b.decode('utf-8', 'replace')


def download(url, path):
    if os.path.exists(path) and os.path.getsize(path) > 0:
        return path
    os.makedirs(os.path.dirname(path), exist_ok=True)
    with open(path, 'wb') as f:
        f.write(get(url, binary=True))
    return path


def pdf_tables(path):
    import pdfplumber
    out = []
    with pdfplumber.open(path) as pdf:
        for page in pdf.pages:
            for t in page.extract_tables():
                out.append([[(c or '').replace('\n', '').strip() for c in row] for row in t])
            if not page.extract_tables():
                out.append([['__TEXT__', page.extract_text() or '']])
    return out


# ---------- 臺中 ----------
TC_BASE = 'https://www.news.taichung.gov.tw'
TC_PAGE = TC_BASE + '/14786/14864/1519161/1519171/1519173/1519567/post'


def taichung_docs():
    h = get(TC_PAGE)
    docs = []
    for m in re.finditer(r'href="(/media/\d+/([^"]+?\.pdf))"', h):
        href, name = m.group(1), urllib.parse.unquote(m.group(2))
        y = re.match(r'(\d{3})年度', name)
        if not y:
            continue
        docs.append({'url': TC_BASE + urllib.parse.quote(href), 'title': name[:-4], 'year': y.group(1)})
    seen, uniq = set(), []
    for d in docs:
        if d['url'] not in seen:
            seen.add(d['url'])
            uniq.append(d)
    return uniq


# ---------- 高雄 ----------
KH_BASE = 'https://khcc.kcg.gov.tw/'
KH_LIST = KH_BASE + 'rwd_home02.aspx?ID=$2102&IDK=2&EXEC=L&AP=$2102_SK-340^$2102_PN-{pn}'


def kaohsiung_docs():
    docs, seen = [], set()
    for pn in range(1, 10):
        h = get(KH_LIST.format(pn=pn))
        found = 0
        for m in re.finditer(r'href="(rwd_home02\.aspx\?ID=\$2102&(?:amp;)?IDK=2&(?:amp;)?EXEC=D&(?:amp;)?DATA=(\d+)[^"]*)"[^>]*>([^<]+)<', h):
            href, data, title = html.unescape(m.group(1)), m.group(2), html.unescape(m.group(3)).strip()
            if data in seen or not re.search(r'獲補助|核定|補助經費', title) or '審查委員' in title:
                continue
            seen.add(data)
            found += 1
            y = re.match(r'\s*(\d{3})年', title)
            docs.append({'detail': KH_BASE + href, 'title': re.sub(r'\s+', ' ', title), 'year': y.group(1) if y else ''})
        if not found:
            break
    for d in docs:
        h = get(d['detail'])
        d['pdfs'] = [urllib.parse.urljoin(KH_BASE, html.unescape(u)) for u in
                     dict.fromkeys(re.findall(r'href="([^"]*PhotoData/[^"]+\.(?:pdf|PDF))"', h))]
    return docs


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument('--only', choices=['taichung', 'kaohsiung'])
    ap.add_argument('--dump', action='store_true')
    ap.add_argument('--delay', type=float, default=1.5)
    a = ap.parse_args()
    global DELAY
    DELAY = a.delay

    if a.only in (None, 'taichung'):
        docs = taichung_docs()
        print(f'臺中：{len(docs)} 份 PDF', flush=True)
        for d in docs:
            p = download(d['url'], f"data/funders/taichung-news/raw/{d['title']}.pdf")
            if a.dump:
                print('=' * 20, d['title'])
                for t in pdf_tables(p):
                    for row in t:
                        print(' | '.join(row))
                    print('-' * 10)

    if a.only in (None, 'kaohsiung'):
        docs = kaohsiung_docs()
        print(f'高雄：{len(docs)} 則公告', flush=True)
        for d in docs:
            for i, u in enumerate(d['pdfs']):
                p = download(u, f"data/funders/kaohsiung-culture/raw/{d['title']}-{i}.pdf")
                if a.dump:
                    print('=' * 20, d['title'], u)
                    for t in pdf_tables(p)[:3]:
                        for row in t[:25]:
                            print(' | '.join(row))
                        print('-' * 10)


if __name__ == '__main__':
    main()
