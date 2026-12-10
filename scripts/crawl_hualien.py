#!/usr/bin/env python3
"""花蓮縣文化局「政府資訊公開」：對民間團體補(捐)助經費明細表（PDF，107 年起），用關鍵字挑出音樂相關。

列表（便民服務 > 政府資訊公開）→ 每份 PDF → pdfplumber 讀表格
→ data/funders/hualien-culture/grants.csv（matchedBy=keyword）、report.csv、review.csv。
PDF 快取在 data/funders/hualien-culture/raw/（不進版控）。需要 pdfplumber。

表格格式和臺南市文化局的明細表相同（各縣市共用的格式），每年選一份、關鍵字、合計核對都沿用
crawl_tainan.py。每年有第 2 季（至 6 月）與第 4 季（至 12 月）兩份，都是當年累計。
"""
import argparse
import html
import os
import re
import sys
import urllib.parse

sys.path.insert(0, os.path.dirname(__file__))
import crawl_tainan as tn  # noqa: E402

BASE = 'https://www.hccc.gov.tw'
LIST = BASE + '/zh-tw/Download/List/40?page={p}'
OUT = 'data/funders/hualien-culture'
FUNDER = '花蓮縣文化局'


def listing():
    """回傳 [(檔名, 檔案網址)]。附件是 /Utility/DisplayFile?id=<n>，檔名在連結文字裡。"""
    files, seen = [], set()
    for p in range(1, 20):
        h = tn.get(LIST.format(p=p))
        found = 0
        for fid, name in re.findall(r'DisplayFile\?id=(\d+)[^>]*>\s*([^<]+?)\s*<', h):
            name = html.unescape(name)
            if fid in seen or '明細表' not in name:
                continue
            seen.add(fid)
            found += 1
            files.append((re.sub(r'\(?\.pdf\)?$', '', name, flags=re.I), f'{BASE}/Utility/DisplayFile?id={fid}'))
        print(f'  列表第 {p} 頁：{found} 份明細表', flush=True)
        if not found:
            break
    return files


def parse(path, title):
    import pdfplumber
    rows, text = [], ''
    with pdfplumber.open(path) as pdf:
        for i, page in enumerate(pdf.pages):
            if i == 0:
                text = page.extract_text() or ''
            tables = page.extract_tables()
            if not tables:
                # 107 年第 4 季、108 年的格線是 1pt 寬的填色矩形，不是線條：把它們的位置當成格線
                v = sorted({round(r['x0']) for r in page.rects if r['width'] <= 2})
                h = sorted({round(r['top']) for r in page.rects if r['height'] <= 2})
                if len(v) > 2 and len(h) > 2:
                    tables = page.extract_tables({'vertical_strategy': 'explicit', 'horizontal_strategy': 'explicit',
                                                  'explicit_vertical_lines': v, 'explicit_horizontal_lines': h})
            for t in tables:
                rows += t
    year, month, unit, total, out = tn.parse_rows(rows, text)
    # 有些年度第一頁的標題抽不到文字（只有「表4 單位：千元」），改用檔名的年度與季別
    y = re.search(r'(\d{3})年', title)
    q = re.search(r'第(\d)季', title)
    if y and (not year or year != y.group(1)):
        year = y.group(1)
    if not month and q:
        month = int(q.group(1)) * 3
    return year, month, unit, total, out


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument('--delay', type=float, default=1.5)
    a = ap.parse_args()
    tn.DELAY = a.delay

    files = listing()
    print(f'花蓮縣文化局：{len(files)} 份明細表', flush=True)
    parsed, report = [], []
    for title, url in files:
        path = os.path.join(OUT, 'raw', title + '.pdf')
        os.makedirs(os.path.dirname(path), exist_ok=True)
        if not os.path.exists(path):
            b = tn.get(url, binary=True)
            if not b.startswith(b'%PDF-'):
                report.append({'title': title, 'file': url, 'rows': 0, 'music': 0, 'note': '下載到的不是 PDF'})
                continue
            with open(path, 'wb') as f:
                f.write(b)
        try:
            year, month, unit, total, rows = parse(path, title)
        except Exception as e:
            report.append({'title': title, 'file': url, 'rows': 0, 'music': 0, 'note': f'解析失敗 {e}'})
            continue
        if not rows:
            report.append({'title': title, 'file': url, 'rows': 0, 'music': 0, 'note': '沒有可讀的表格'})
            continue
        parsed.append({'title': title, 'url': url, 'year': year, 'month': month, 'unit': unit, 'total': total,
                       'rows': rows})
    tn.finish(parsed, report, OUT, FUNDER, '花蓮縣政府對民間團體補(捐)助經費明細表（文化局）',
              lambda org: '' if re.sub(r'\s', '', org) in ('', FUNDER, '文化局') else org)


if __name__ == '__main__':
    main()
