#!/usr/bin/env python3
"""彰化縣政府文化局：主計處公開的「彰化縣政府對民間團體補(捐)助經費明細表」（全縣），用「主辦機關」留文化局的列，
再用關鍵字挑出音樂相關。

列表（主計處「民間團體補(捐)助明細」，一頁列出全部）→ 每年的全年表（93–105 年 ODS，106 年起 PDF）
→ data/funders/chcg-culture/grants.csv（matchedBy=keyword）、report.csv、review.csv。
檔案快取在 data/funders/chcg-culture/raw/（不進版控）。PDF 需要 pdfplumber。

有全年表的年份不用上半年表（115 年目前只有上半年）；附屬單位預算（基金）的表不用。108 年列了兩份（第 2 季、第 4 季），兩份都下載，
由 crawl_tainan.finish 按涵蓋月份選。全縣表沒有各機關的小計，文化局的部分無法和表上合計核對。
解析、關鍵字沿用 crawl_tainan.py。
"""
import argparse
import html
import os
import re
import sys

sys.path.insert(0, os.path.dirname(__file__))
import crawl_tainan as tn  # noqa: E402

BASE = 'https://www.chcg.gov.tw/DTO/accounting/'
LIST = BASE + '07other/other01_con.aspx?topsn=3367&data_id=14765'
OUT = 'data/funders/chcg-culture'
FUNDER = '彰化縣政府文化局'
ORG_RE = re.compile(r'文化局')
# 王功兩廣國術龍獅戰鼓團是舞獅
NOT_WHO_RE = re.compile(r'龍獅')
_tn_is_music = tn.is_music


def is_music(r):
    return not NOT_WHO_RE.search(r['who'] + r['what']) and _tn_is_music(r)


tn.is_music = is_music  # finish() 用模組內的 is_music 挑音樂、排 review.csv


def fix_header(rows):
    """93–104 年的表把金額分成各季（或上下半年）幾欄，「累計撥付金額」寫在第二列表頭，
    第一列只寫「撥款情形」；100 年那份累計欄的表頭整格空白。把累計那一欄的表頭改成
    「累計撥付金額」、其他欄的「金額」字樣拿掉，crawl_tainan.parse_rows 才會用對欄。"""
    for i, r in enumerate(rows[:20]):
        flat = [re.sub(r'\s', '', c) for c in r]
        if not any('對象' in c for c in flat):
            continue
        sub = [re.sub(r'\s', '', c) for c in rows[i + 1]] if i + 1 < len(rows) else []
        n = max(len(flat), len(sub))
        both = [(flat[j] if j < len(flat) else '') + (sub[j] if j < len(sub) else '') for j in range(n)]
        acc = next((j for j, c in enumerate(both) if '累計' in c), None)
        if acc is None and not any('金額' in c for c in flat):
            org = next(j for j, c in enumerate(flat) if '主辦' in c)
            acc = org + 1
        if acc is None:
            return rows
        head = [c.replace('金額', '') for c in (r + [''] * n)[:n]]
        head[acc] = '累計撥付金額'
        rows = rows[:i] + [head] + rows[i + 1:]
        if i + 1 < len(rows):
            rows[i + 1] = [c.replace('金額', '') for c in rows[i + 1]]
        return rows
    return rows


def listing():
    """回傳 [(標題, 年, 檔案網址)]，只留全年表。"""
    h = tn.get(LIST)
    out = []
    for href, title in re.findall(r"(getFile\.aspx\?[^'\"]+)['\"][^>]*title=['\"]下載([^'\"]+)", h):
        y = re.match(r'(\d{2,3})(?:年|上半年)', title)
        if not y:
            continue
        out.append((title, y.group(1), BASE + html.unescape(href)))
    return out


def skip_reason(title, full_years):
    y = re.match(r'(\d{2,3})(?:年|上半年)', title).group(1)
    if '上半年' in title and y in full_years:
        return '上半年表，用全年表'
    if '附屬單位' in title:
        return '附屬單位預算（基金）的表，不用'
    return ''


def parse(path):
    if path.endswith('.ods'):
        rows = fix_header(tn.ods_rows(path))
        text = '\n'.join(' '.join(r) for r in rows[:8])
    else:
        import pdfplumber
        rows, text = [], ''
        with pdfplumber.open(path) as pdf:
            for i, page in enumerate(pdf.pages):
                if i == 0:
                    text = page.extract_text() or ''
                for t in page.extract_tables():
                    rows += t
    year, month, unit, _, out = tn.parse_rows(rows, text)
    return year, month, unit, None, [r for r in out if ORG_RE.search(re.sub(r'\s', '', r['org']))]


def unit_name(org):
    return ''


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument('--delay', type=float, default=1.5)
    a = ap.parse_args()
    tn.DELAY = a.delay

    files = listing()
    print(f'彰化縣主計處：{len(files)} 份明細表', flush=True)
    full_years = {y for t, y, _ in files if '上半年' not in t and '附屬單位' not in t}
    parsed, report = [], []
    for title, year, url in files:
        why = skip_reason(title, full_years)
        if why:
            report.append({'title': title, 'file': url, 'rows': 0, 'music': 0, 'note': why})
            continue
        fid = re.search(r'file_id=(\d+)', url).group(1)
        cached = [f for f in os.listdir(os.path.join(OUT, 'raw')) if f.startswith(f'{fid}.')] \
            if os.path.isdir(os.path.join(OUT, 'raw')) else []
        if cached:
            path = os.path.join(OUT, 'raw', cached[0])
        else:
            b = tn.get(url, binary=True)
            ext = 'pdf' if b.startswith(b'%PDF-') else 'ods' if b.startswith(b'PK') else None
            if not ext:
                report.append({'title': title, 'file': url, 'rows': 0, 'music': 0, 'note': '不是 PDF 或 ODS'})
                continue
            path = os.path.join(OUT, 'raw', f'{fid}.{ext}')
            os.makedirs(os.path.dirname(path), exist_ok=True)
            with open(path, 'wb') as f:
                f.write(b)
        try:
            _, month, unit, total, rows = parse(path)
        except Exception as e:
            report.append({'title': title, 'file': url, 'rows': 0, 'music': 0, 'note': f'解析失敗 {e!r}'})
            continue
        if not rows:
            report.append({'title': title, 'file': url, 'rows': 0, 'music': 0, 'note': '沒有文化局的列'})
            continue
        parsed.append({'title': title, 'url': url, 'year': year, 'month': month or 12, 'unit': unit,
                       'total': total, 'rows': rows})
    tn.finish(parsed, report, OUT, FUNDER, '彰化縣政府對民間團體補(捐)助經費明細表（文化局）', unit_name)


if __name__ == '__main__':
    main()
