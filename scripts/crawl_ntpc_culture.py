#!/usr/bin/env python3
"""新北市政府文化局「補助經費」：新北市政府對民間團體補(捐)助經費明細表（PDF 季報，108 年起），用關鍵字挑出音樂相關。

列表（文化局網站的「補助經費」頁，一頁列出全部）→ 每年最後一季的 PDF
→ data/funders/ntpc-culture/grants.csv（matchedBy=keyword）、report.csv、review.csv。
PDF 快取在 data/funders/ntpc-culture/raw/（不進版控）。需要 pdfplumber。

檔名寫「新北市政府」，但內容只有文化局主管的部分（第一列是「文化局主管合計」）。
表格是各縣市共用的格式，解析、關鍵字、合計核對沿用 crawl_tainan.py；合計列寫成「文化局主管合計」，
crawl_tainan.parse_rows 認不得，這裡另外抓。季報是當年累計，每年只下載、只用最後一季。
"""
import argparse
import html
import os
import re
import sys
import urllib.parse

sys.path.insert(0, os.path.dirname(__file__))
import crawl_tainan as tn  # noqa: E402

BASE = 'https://www.culture.ntpc.gov.tw'
LIST = BASE + '/xmdoc/cont?xsmsid=0h298338928991295480&sq=' + urllib.parse.quote('補助經費')
OUT = 'data/funders/ntpc-culture'
FUNDER = '新北市政府文化局'
# 演藝活動補助、傑出演藝團隊的事項只寫計畫名稱，要靠團名判斷。臺南的字表之外，新北常見的音樂團名：
# 「XX樂坊」（國樂、吉他）、Camerata、Ensemble、「三重奏」寫成「三重」、合奏團、樂會；
# 「繫樂文教基金會」是擊樂文教基金會的錯字
EXTRA_WHO_RE = re.compile(r'樂坊|camerata|ensemble|三重$|合奏|樂會|繫樂', re.I)
# 「歌子戲」是歌仔戲的另一種寫法
NOT_WHO_RE = re.compile(r'歌子戲')
_tn_is_music = tn.is_music


def is_music(r):
    who = re.sub(r'\s', '', r['who'])
    if NOT_WHO_RE.search(who):
        return False
    return _tn_is_music(r) or bool(EXTRA_WHO_RE.search(who))


tn.is_music = is_music  # finish() 用模組內的 is_music 挑音樂、排 review.csv


def listing():
    """回傳 [(標題, 年, 季, 檔案網址)]。"""
    h = tn.get(LIST)
    files, seen = [], set()
    for href, name in re.findall(r'<a[^>]+href="([^"]*file_pool[^"]+)"[^>]*>(.*?)</a>', h, re.S):
        name = re.sub(r'<[^>]+>|\s+', '', html.unescape(name))
        m = re.search(r'(\d{3})年度對民間團體補\(捐\)助經費明細表\(第(\d)季\)', name)
        href = urllib.parse.urljoin(BASE, html.unescape(href))
        if not m or href in seen:
            continue
        seen.add(href)
        files.append((name, m.group(1), int(m.group(2)), href))
    return files


def parse(path):
    import pdfplumber
    rows, text = [], ''
    with pdfplumber.open(path) as pdf:
        for i, page in enumerate(pdf.pages):
            if i == 0:
                text = page.extract_text() or ''
            for t in page.extract_tables():
                rows += t
    year, month, unit, total, out = tn.parse_rows(rows, text)
    if total is None:  # 「文化局主管合計」
        for cells in rows:
            c0 = re.sub(r'\s', '', cells[0] or '') if cells else ''
            if c0.endswith('主管合計'):
                n = next((c.replace(',', '') for c in cells[1:] if c and re.fullmatch(r'[\d,]+', c.strip())), None)
                if n:
                    total = int(n) * unit
                    break
    return year, month, unit, total, out


def unit_name(org):
    """文化局本身留空，所屬機關（鶯歌陶瓷博物館、十三行博物館、淡水古蹟博物館、客家文化園區等）統一成「新北市XX」。"""
    o = re.sub(r'^(新北市政府|新北市)', '', re.sub(r'\s', '', org))
    return '' if o in ('', '文化局') else '新北市' + o


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument('--delay', type=float, default=1.5)
    a = ap.parse_args()
    tn.DELAY = a.delay

    files = listing()
    print(f'新北市文化局：{len(files)} 份明細表', flush=True)
    last = {}
    for _, year, q, _ in files:
        last[year] = max(last.get(year, 0), q)
    parsed, report = [], []
    for title, year, q, url in files:
        if q < last[year]:
            report.append({'title': title, 'file': url, 'rows': 0, 'music': 0,
                           'note': f'由 {year} 年第 {last[year]} 季涵蓋，未下載'})
            continue
        path = os.path.join(OUT, 'raw', f'{year}Q{q}.pdf')
        os.makedirs(os.path.dirname(path), exist_ok=True)
        if not os.path.exists(path):
            b = tn.get(url, binary=True)
            if not b.startswith(b'%PDF-'):
                report.append({'title': title, 'file': url, 'rows': 0, 'music': 0, 'note': '下載到的不是 PDF'})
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
        parsed.append({'title': title, 'url': url, 'year': year, 'month': month or q * 3, 'unit': unit,
                       'total': total, 'rows': rows})
    tn.finish(parsed, report, OUT, FUNDER, '新北市政府對民間團體補(捐)助經費明細表（文化局主管）', unit_name)


if __name__ == '__main__':
    main()
