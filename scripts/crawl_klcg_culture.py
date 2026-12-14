#!/usr/bin/env python3
"""基隆市政府文化觀光局：主計處公開的「基隆市政府對民間團體補(捐)助經費明細表」（全市，半年報，ODS），
用「主辦機關」留文化觀光局（112 年以前是文化局）的列，再用關鍵字挑出音樂相關。

列表（主計處「對民間團體補捐助明細表」）→ 每年的下半年報（至 12 月止，全年累計；今年只有上半年就用上半年）
→ data/funders/klcg-culture/grants.csv（matchedBy=keyword）、report.csv、review.csv。
檔案快取在 data/funders/klcg-culture/raw/（不進版控）。不需要額外套件。

網站上只留 110 年下半年報以後。表上各機關有「<機關>合計」列，「文化局合計」「文化觀光局合計」拿來核對。
解析、關鍵字、合計核對沿用 crawl_tainan.py。
"""
import argparse
import html
import os
import re
import sys
import urllib.parse

sys.path.insert(0, os.path.dirname(__file__))
import crawl_tainan as tn  # noqa: E402

BASE = 'https://www.klcg.gov.tw/'
LIST = BASE + 'tw/accounting/2402.html'
OUT = 'data/funders/klcg-culture'
FUNDER = '基隆市政府文化觀光局'
# 113 年文化局和觀光及城市行銷處合併成文化觀光局；113 年的表兩種寫法都有。觀光及城市行銷處（112 年以前）不收
ORGS = ('文化局', '文化觀光局')
# 藝文團隊、傑出演藝團隊補助的事項只寫「藝文團隊補助款」，要靠團名判斷。臺南的字表之外另加：
# 樂坊、合奏、樂會、「弦」（玩弦四度、弦外之音團）、Musec；九歌兒童劇團是兒童劇
EXTRA_WHO_RE = re.compile(r'樂坊|合奏|樂會|弦|musec', re.I)
NOT_WHO_RE = re.compile(r'九歌')
_tn_is_music = tn.is_music


def is_music(r):
    who = re.sub(r'\s', '', r['who'])
    if NOT_WHO_RE.search(who):
        return False
    return _tn_is_music(r) or bool(EXTRA_WHO_RE.search(who))


tn.is_music = is_music  # finish() 用模組內的 is_music 挑音樂、排 review.csv


def listing():
    """回傳 [(標題, 年, 涵蓋到幾月, 內頁網址)]。"""
    h = tn.get(LIST)
    out, seen = [], set()
    for href, text in re.findall(r'<a[^>]+href="([^"]*2402-\d+\.html)"[^>]*>(.*?)</a>', h, re.S):
        t = re.sub(r'<[^>]+>|\s+', '', html.unescape(text))
        m = re.match(r'(\d{3})年度考核報表民間團體\((上|下)半年報\)', t)
        if not m or t in seen:
            continue
        seen.add(t)
        out.append((t, m.group(1), 12 if m.group(2) == '下' else 6, urllib.parse.urljoin(BASE, html.unescape(href))))
    return out


def attachment(url):
    h = tn.get(url)
    m = re.search(r'href="([^"]*Attachment[^"]+\.ods)"', h)
    return urllib.parse.urljoin(BASE, html.unescape(m.group(1))) if m else None


def parse(path):
    rows = tn.ods_rows(path)
    year, month, unit, _, out = tn.parse_rows(rows, '\n'.join(' '.join(r) for r in rows[:8]))
    total = None
    for r in rows:
        if r and re.sub(r'\s', '', r[0]) in tuple(o + '合計' for o in ORGS):
            n = next((c.replace(',', '') for c in r[1:] if re.fullmatch(r'[\d,]+', c.strip())), None)
            if n:
                total = (total or 0) + int(n) * unit
    return year, month, unit, total, [r for r in out if re.sub(r'\s', '', r['org']) in ORGS]


def unit_name(org):
    return ''


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument('--delay', type=float, default=1.5)
    a = ap.parse_args()
    tn.DELAY = a.delay

    items = listing()
    print(f'基隆市主計處：{len(items)} 份明細表', flush=True)
    full = {y for _, y, m, _ in items if m == 12}
    parsed, report = [], []
    os.makedirs(os.path.join(OUT, 'raw'), exist_ok=True)
    for title, year, month, url in items:
        if month == 6 and year in full:
            report.append({'title': title, 'file': url, 'rows': 0, 'music': 0, 'note': '上半年報，用下半年報（全年累計）'})
            continue
        path = os.path.join(OUT, 'raw', f'{year}-{month:02d}.ods')
        if not os.path.exists(path):
            f_url = attachment(url)
            b = tn.get(f_url, binary=True) if f_url else b''
            if not b.startswith(b'PK'):
                report.append({'title': title, 'file': url, 'rows': 0, 'music': 0, 'note': '找不到 ODS 附件'})
                continue
            with open(path, 'wb') as f:
                f.write(b)
        try:
            _, m, unit, total, rows = parse(path)
        except Exception as e:
            report.append({'title': title, 'file': url, 'rows': 0, 'music': 0, 'note': f'解析失敗 {e!r}'})
            continue
        if not rows:
            report.append({'title': title, 'file': url, 'rows': 0, 'music': 0, 'note': '沒有文化局或文化觀光局的列'})
            continue
        parsed.append({'title': title, 'url': url, 'year': year, 'month': m or month, 'unit': unit,
                       'total': total, 'rows': rows})
    tn.finish(parsed, report, OUT, FUNDER, '基隆市政府對民間團體補(捐)助經費明細表（文化觀光局）', unit_name)


if __name__ == '__main__':
    main()
