#!/usr/bin/env python3
"""新竹市文化局「政府公開資訊 > 支付補助」：民間團體獎補助報表（PDF 季報，106 年第 4 季起），用關鍵字挑出音樂相關。

列表（POST pagesize=100 才拿得到全部）→ 每份 PDF → pdfplumber 讀表格
→ data/funders/hsinchu-city-culture/grants.csv（matchedBy=keyword）、report.csv、review.csv。
PDF 快取在 data/funders/hsinchu-city-culture/raw/（不進版控）。需要 pdfplumber。

表格是各縣市共用的「對民間團體補(捐)助經費明細表」格式，解析、每年選一份、關鍵字、合計核對都沿用
crawl_tainan.py；關鍵字另加童謠、民謠、古琴（見 is_music）。季報是當年累計（「1 月 1 日起至季末」），每年只用涵蓋到最晚月份的那一份；
112 年有合併的「第 1-2 季」「第 1-3 季」。

注意：新竹市文化局是 culture.hccg.gov.tw；hccc.gov.tw 是花蓮縣文化局。下載網址要帶完整的
filedisplay 與 flag=doc 參數，只給 file= 會回傳錯誤訊息的 HTML。
"""
import argparse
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

BASE = 'https://culture.hccg.gov.tw'
LIST = BASE + '/ch/home.jsp?id=236&parentpath=0,5'
OUT = 'data/funders/hsinchu-city-culture'
FUNDER = '新竹市文化局'
# 臺南的字表之外，新竹常見的：客家童謠研習班、民謠、古琴（台灣琴會）。
EXTRA_RE = re.compile(r'童謠|民謠|古琴|琴會')
# 雅韻歌劇坊是歌仔戲班（「歌劇團」已在臺南的排除字裡，「歌劇坊」不能整個排除：台北愛樂歌劇坊是西洋歌劇）
NOT_WHO = ('雅韻歌劇坊',)
_tn_is_music = tn.is_music


def is_music(r):
    who = r['who']
    for w in NOT_WHO:
        who = who.replace(w, '')
    r2 = dict(r, who=who)
    if _tn_is_music(r2):
        return True
    return bool(EXTRA_RE.search(r['what'] + ' ' + who)) and not hk.NOT_MUSIC_RE.search(r['what']) \
        and not tn.NOT_MUSIC_WHAT_RE.search(r['what'])


tn.is_music = is_music  # finish() 用模組內的 is_music 挑音樂、排 review.csv


def listing():
    """回傳 [(標題, 檔案網址)]，只留「補助報表」。"""
    time.sleep(tn.DELAY)
    req = urllib.request.Request(LIST, data=b'pagesize=100', headers={'User-Agent': hk.UA})
    with urllib.request.urlopen(req, timeout=90) as r:
        h = r.read().decode('utf-8', 'replace')
    files, seen = [], set()
    for href, name in re.findall(r'href="(/uploaddowndoc\?file=infopublic/[^"]+)"[^>]*>(.*?)</a>', h, re.S):
        href = html.unescape(href)
        name = re.sub(r'<[^>]+>|\s+', '', html.unescape(name))
        if href in seen or '補助報表' not in name:
            continue
        seen.add(href)
        files.append((name, BASE + href))
    return files


def parse(path, title):
    import pdfplumber
    rows, text = [], ''
    with pdfplumber.open(path) as pdf:
        for i, page in enumerate(pdf.pages):
            if i == 0:
                text = page.extract_text() or ''
            for t in page.extract_tables():
                rows += t
    year, month, unit, total, out = tn.parse_rows(rows, text)
    # 標題抽不到年度或季末月份時，改用列表上的標題（「112年度第3季」實際是第 1-3 季累計）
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
    print(f'新竹市文化局：{len(files)} 份補助報表', flush=True)
    parsed, report = [], []
    for title, url in files:
        fname = re.search(r'file=infopublic/([^&]+)', url).group(1)
        path = os.path.join(OUT, 'raw', fname)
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
            report.append({'title': title, 'file': url, 'rows': 0, 'music': 0, 'note': f'解析失敗 {e!r}'})
            continue
        if not rows:
            report.append({'title': title, 'file': url, 'rows': 0, 'music': 0, 'note': '沒有可讀的表格'})
            continue
        parsed.append({'title': title, 'url': url, 'year': year, 'month': month, 'unit': unit, 'total': total,
                       'rows': rows})
    tn.finish(parsed, report, OUT, FUNDER, '新竹市文化局對民間團體補(捐)助經費明細表',
              lambda org: '' if re.sub(r'\s', '', org) in ('', FUNDER, '文化局', '新竹市政府文化局') else org)


if __name__ == '__main__':
    main()
