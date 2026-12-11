#!/usr/bin/env python3
"""苗栗縣政府文化觀光局：對民間團體補(捐)助經費明細表，用關鍵字挑出音樂相關。

兩個來源，格式相同（各縣市共用的明細表）：
- 縣府主計處「民間團體補捐助」：全縣的表，上下半年各一份，105 年起。用「主辦機關」欄位留文化觀光局的列。
- 文化觀光局「支付或接受之補助」：只有文化觀光局的全年表，103–112 年。

每年優先用縣府的下半年表（全年累計）；縣府沒有的年份（103、104 年，或連結失效、只有舊 XLS 的年份）
改用文化觀光局的全年表，再沒有才用縣府的上半年表。只讀 ODS、XLSX（標準函式庫），不讀 XLS、PDF。
→ data/funders/miaoli-culture/grants.csv（matchedBy=keyword）、report.csv、review.csv。
檔案快取在 data/funders/miaoli-culture/raw/（不進版控）。

縣府的表在每個補助對象後面多一列「<對象> 合計」，要跳過，不然會重複計算。
解析、關鍵字、合計核對沿用 crawl_tainan.py。
"""
import argparse
import html
import io
import os
import re
import sys
import urllib.parse
import zipfile

sys.path.insert(0, os.path.dirname(__file__))
import crawl_tainan as tn  # noqa: E402

COUNTY = 'https://www.miaoli.gov.tw/'
COUNTY_LIST = COUNTY + 'News.aspx?n=331&sms=9483&page={p}&PageSize=20'
BUREAU = 'https://www.mlc.gov.tw/form/'
BUREAU_LIST = BUREAU + 'Details.aspx?Parser=2,10,123,,,,240'
OUT = 'data/funders/miaoli-culture'
FUNDER = '苗栗縣政府文化觀光局'
ORG_RE = re.compile(r'文化觀光局|文化局|觀光局')
# 關鍵字的誤判：陶藝特展「土地之歌」、相聲（「相聲少年如歌行」「鼓書相聲」）
NOT_WHAT_RE = re.compile(r'特展|相聲')
_tn_is_music = tn.is_music


def is_music(r):
    return not NOT_WHAT_RE.search(r['what']) and _tn_is_music(r)


tn.is_music = is_music  # finish() 用模組內的 is_music 挑音樂、排 review.csv


def links(h, base):
    for href, attrs, text in re.findall(r'<a[^>]+href="([^"]+)"([^>]*)>(.*?)</a>', h, re.S):
        yield urllib.parse.urljoin(base, html.unescape(href)), attrs, re.sub(r'<[^>]+>|\s+', '', html.unescape(text))


def county_listing():
    """回傳 [(標題, 年, 涵蓋到幾月, 檔案網址或附件彈窗網址)]。"""
    out, seen = [], set()
    for p in range(1, 10):
        h = tn.get(COUNTY_LIST.format(p=p))
        n = 0
        for url, attrs, t in links(h, COUNTY):
            m = re.fullmatch(r'(\d{3})(上|下)半年度對民間團體補\(捐\)助經費明細表', t)
            if not m or t in seen:
                continue
            seen.add(t)
            n += 1
            pop = re.search(r"data-fancyboxOpen='([^']+)'", attrs)
            if pop:  # 附件有多種格式時，連結是 #，附件清單在彈窗裡
                url = urllib.parse.urljoin(COUNTY, html.unescape(pop.group(1)))
            out.append((t, m.group(1), 12 if m.group(2) == '下' else 6, url))
        if not n:
            break
    return out


def bureau_listing():
    """回傳 {年: (標題, 檔案網址)}，ODS 優先，其次 XLSX。"""
    h = tn.get(BUREAU_LIST)
    files = {}
    for href, fmt, title in re.findall(
            r"href='([^']*df_ufiles/123/[^']+)'[^>]*title='下載(\w+)檔案\((.*?)\)_另開視窗'", h):
        y = re.search(r'(\d{3})年度', title)
        if y and fmt in ('ODS', 'XLSX'):
            url = urllib.parse.quote(urllib.parse.urljoin(BUREAU, html.unescape(href)), safe=':/?&=%,')  # 檔名是中文
            files.setdefault(y.group(1), {})[fmt] = (title, url)
    return {y: f.get('ODS') or f['XLSX'] for y, f in files.items()}


def fetch_sheet(url):
    """下載試算表，回傳 (副檔名, bytes)；彈窗網址先找裡面的 ODS／XLSX。不是 ODS／XLSX 就回傳 (None, 說明)。"""
    if 'RelData.aspx' in url:
        h = tn.get(url)
        found = {}
        for u, _, t in links(h, COUNTY):
            m = re.match(r'(ods|xlsx)\(', t, re.I)
            if m:
                found[m.group(1).lower()] = u
        url = found.get('ods') or found.get('xlsx')
        if not url:
            return None, '附件沒有 ODS／XLSX'
    b = tn.get(url, binary=True)
    if not b.startswith(b'PK'):
        return None, '不是 ODS／XLSX（可能是 XLS 或 PDF）'
    names = zipfile.ZipFile(io.BytesIO(b)).namelist()
    return ('ods' if 'content.xml' in names else 'xlsx'), b


def parse(path, county):
    rows = tn.ods_rows(path) if path.endswith('.ods') else tn.xlsx_rows(path)
    # 每個對象後面的「<對象> 合計」列
    rows = [r for r in rows if not any(re.sub(r'\s', '', c).endswith('合計') and len(re.sub(r'\s', '', c)) > 2
                                       for c in r[1:4])]
    year, month, unit, total, out = tn.parse_rows(rows, '\n'.join(' '.join(r) for r in rows[:8]))
    if county:
        out = [r for r in out if ORG_RE.search(re.sub(r'\s', '', r['org']))]
        total = None  # 全縣合計不能拿來核對文化觀光局的部分
    return year, month, unit, total, out


def unit_name(org):
    return ''


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument('--delay', type=float, default=1.5)
    a = ap.parse_args()
    tn.DELAY = a.delay

    county = county_listing()
    bureau = bureau_listing()
    print(f'苗栗縣：縣府 {len(county)} 份、文化觀光局 {len(bureau)} 份', flush=True)
    os.makedirs(os.path.join(OUT, 'raw'), exist_ok=True)
    years = sorted({y for _, y, _, _ in county} | set(bureau), key=int)
    parsed, report = [], []

    def load(kind, title, year, month, url):
        """下載（或讀快取）並解析；成功回傳 True。"""
        for ext in ('ods', 'xlsx'):
            path = os.path.join(OUT, 'raw', f'{kind}-{year}-{month:02d}.{ext}')
            if os.path.exists(path):
                break
        else:
            ext, b = fetch_sheet(url)
            if not ext:
                report.append({'title': title, 'file': url, 'rows': 0, 'music': 0, 'note': b})
                return False
            path = os.path.join(OUT, 'raw', f'{kind}-{year}-{month:02d}.{ext}')
            with open(path, 'wb') as f:
                f.write(b)
        try:
            _, m, unit, total, rows = parse(path, kind == 'county')
        except Exception as e:
            report.append({'title': title, 'file': url, 'rows': 0, 'music': 0, 'note': f'解析失敗 {e!r}'})
            return False
        if not rows:
            report.append({'title': title, 'file': url, 'rows': 0, 'music': 0, 'note': '沒有文化觀光局的列'})
            return False
        parsed.append({'title': title, 'url': url, 'year': year, 'month': m or month, 'unit': unit,
                       'total': total, 'rows': rows})
        return True

    for y in years:
        cands = [('county', t, y, m, u) for t, yy, m, u in county if yy == y and m == 12]
        if y in bureau:
            cands.append(('bureau', bureau[y][0], y, 12, bureau[y][1]))
        cands += [('county', t, y, m, u) for t, yy, m, u in county if yy == y and m == 6]
        for i, c in enumerate(cands):
            if load(*c):
                for rest in cands[i + 1:]:
                    report.append({'title': rest[1], 'file': rest[4], 'rows': 0, 'music': 0,
                                   'note': f'{y} 年已用「{c[1]}」，未下載'})
                break
    tn.finish(parsed, report, OUT, FUNDER, '苗栗縣政府對民間團體補(捐)助經費明細表（文化觀光局）', unit_name)


if __name__ == '__main__':
    main()
