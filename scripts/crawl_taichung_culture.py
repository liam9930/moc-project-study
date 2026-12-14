#!/usr/bin/env python3
"""臺中市政府文化局「支付或接受補助(捐贈)」：會計室的對民間團體補(捐)助經費明細表（季報），用關鍵字挑出音樂相關。

列表（分頁，每頁 30 筆）→ 每年最後一季的檔案（105 年是 XLSX，106 年起是 PDF）
→ data/funders/taichung-culture/grants.csv（matchedBy=keyword）、report.csv、review.csv。
檔案快取在 data/funders/taichung-culture/raw/（不進版控）。PDF 需要 pdfplumber。

表格是各縣市共用的「對民間團體補(捐)助經費明細表」格式，解析、關鍵字、合計核對都沿用 crawl_tainan.py。
季報是當年累計，每年只用最後一季；網站很慢，所以只下載要用的那一份，其他季直接記在 report.csv。
101 年第 3 季是網頁不是檔案，略過。

臺中的流行音樂補助在新聞局（data/funders/taichung-news/），這裡是文化局的表演藝術、節慶等補助。
"""
import argparse
import html
import os
import re
import sys
import urllib.parse

sys.path.insert(0, os.path.dirname(__file__))
import crawl_tainan as tn  # noqa: E402

BASE = 'https://www.culture.taichung.gov.tw'
LIST = BASE + '/2061062/2074984/2078541?PageSize=30&Page={p}&type='
OUT = 'data/funders/taichung-culture'
FUNDER = '臺中市政府文化局'
# 關鍵字的誤判：古物修復（大鐘、鼓架）、舞獅（龍獅戰鼓）、文史或畫冊「專輯」、插畫、展覽、書法（「如歌」）、
# 武藝班；九歌兒童劇團是兒童劇
NOT_WHO = ('九歌兒童劇團', '龍獅戰鼓團')
NOT_WHAT_RE = re.compile(r'修復|古物|古文書|史料|畫會|插畫|展覽|書藝|武藝')
_tn_is_music = tn.is_music


def is_music(r):
    if any(w in r['who'] for w in NOT_WHO) or NOT_WHAT_RE.search(r['what'] + ' ' + r['who']):
        return False
    return _tn_is_music(r)


tn.is_music = is_music  # finish() 用模組內的 is_music 挑音樂、排 review.csv

QUARTER = {'一': 1, '二': 2, '三': 3, '四': 4, '1': 1, '2': 2, '3': 3, '4': 4}


def listing():
    """回傳 [(標題, 年, 季, 檔案網址)]，只留會計室的明細表。"""
    files, seen = [], set()
    for p in range(1, 10):
        h = tn.get(LIST.format(p=p))
        found = 0
        for href, name in re.findall(r'<a[^>]+href="([^"]+)"[^>]*>(.*?)</a>', h, re.S):
            name = re.sub(r'<[^>]+>|\s+', '', html.unescape(name))
            m = re.search(r'對民間團體補\(捐\)助經費明細表-(\d{3})年度第(.)季', name)
            if not m:
                continue
            found += 1
            href = urllib.parse.urljoin(BASE, html.unescape(href))
            href = urllib.parse.quote(href, safe=':/?&=%')  # 檔名是中文
            if href in seen:
                continue
            seen.add(href)
            files.append((m.group(0), m.group(1), QUARTER.get(m.group(2), 0), href))
        if not found or '下一頁' not in h:
            break
    return files


def parse(path):
    if path.lower().endswith('.xlsx'):
        rows = tn.xlsx_rows(path)
        return tn.parse_rows(rows, '\n'.join(' '.join(r) for r in rows[:8]))
    import pdfplumber
    rows, text = [], ''
    with pdfplumber.open(path) as pdf:
        for i, page in enumerate(pdf.pages):
            if i == 0:
                text = page.extract_text() or ''
            for t in page.extract_tables():
                rows += t
    return tn.parse_rows(rows, text)


def unit_name(org):
    """文化局本身留空，所屬機關（港區藝術中心、葫蘆墩文化中心、屯區藝文中心、文化資產處）統一成「臺中市XX」。"""
    o = re.sub(r'^(臺中市政府|臺中市|台中市政府|台中市)', '', re.sub(r'\s', '', org))
    return '' if o in ('', '文化局') else '臺中市' + o


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument('--delay', type=float, default=1.5)
    a = ap.parse_args()
    tn.DELAY = a.delay

    files = listing()
    print(f'臺中市文化局：{len(files)} 份明細表', flush=True)
    last = {}
    for title, year, q, url in files:
        last[year] = max(last.get(year, 0), q)
    parsed, report = [], []
    for title, year, q, url in files:
        if q < last[year]:
            report.append({'title': title, 'file': url, 'rows': 0, 'music': 0,
                           'note': f'由 {year} 年第 {last[year]} 季涵蓋，未下載'})
            continue
        ext = os.path.splitext(urllib.parse.unquote(url))[1].lower()
        if ext not in ('.pdf', '.xlsx'):
            report.append({'title': title, 'file': url, 'rows': 0, 'music': 0, 'note': '不是 PDF 或 XLSX，略過'})
            continue
        path = os.path.join(OUT, 'raw', f'{year}Q{q}{ext}')
        os.makedirs(os.path.dirname(path), exist_ok=True)
        if not os.path.exists(path):
            b = tn.get(url, binary=True)
            if not b.startswith(b'%PDF-' if ext == '.pdf' else b'PK'):
                report.append({'title': title, 'file': url, 'rows': 0, 'music': 0, 'note': '下載到的不是 PDF／XLSX'})
                continue
            with open(path, 'wb') as f:
                f.write(b)
        try:
            y, month, unit, total, rows = parse(path)
        except Exception as e:
            report.append({'title': title, 'file': url, 'rows': 0, 'music': 0, 'note': f'解析失敗 {e!r}'})
            continue
        if not rows:
            report.append({'title': title, 'file': url, 'rows': 0, 'music': 0, 'note': '沒有可讀的表格'})
            continue
        # 年度以列表標題為準；表頭抽不到月份時用季末月份
        parsed.append({'title': title, 'url': url, 'year': year, 'month': month or q * 3, 'unit': unit,
                       'total': total, 'rows': rows})
    tn.finish(parsed, report, OUT, FUNDER, '臺中市政府文化局對民間團體補(捐)助經費明細表', unit_name)


if __name__ == '__main__':
    main()
