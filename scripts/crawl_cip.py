#!/usr/bin/env python3
"""原住民族委員會「補助團體私人情形報表」：每季的補助民間團體及個人情形季報表 PDF，用關鍵字挑出音樂相關。

一季可能有好幾份 PDF（一般、基金、前瞻計畫）。表格解析與關鍵字規則和 crawl_hakka.py 相同。
→ data/funders/cip/grants.csv（matchedBy=keyword）與 report.csv。需要 pdfplumber。
"""
import csv
import html
import os
import re
import sys
import urllib.parse

sys.path.insert(0, os.path.dirname(__file__))
import crawl_hakka as hk  # noqa: E402

BASE = 'https://www.cip.gov.tw/zh-tw/news/data-list/A0B9313839EF53DE/'
LIST = BASE + 'index.html?cumid=A0B9313839EF53DE&currentPage={p}'
OUT = 'data/funders/cip'


def parse_pdf(path):
    """欄位名稱各季不同：事項／用途／計畫名稱、對象／受補助單位、金額。"""
    import pdfplumber
    rows, hdr = [], None
    with pdfplumber.open(path) as pdf:
        for p in pdf.pages:
            for t in p.extract_tables():
                for raw in t:
                    cells = [(c or '').replace('\n', '').strip() for c in raw]
                    what = next((i for i, c in enumerate(cells) if re.search(r'事項|用途|計畫名稱|補助項目', c)), None)
                    who = next((i for i, c in enumerate(cells) if re.search(r'對象|受補助(單位|者)|申請單位', c) and '縣' not in c), None)
                    amt = next((i for i, c in enumerate(cells) if '金額' in c), None)
                    if what is not None and who is not None and amt is not None:
                        hdr = {'what': what, 'who': who, 'amt': amt,
                               'date': next((i for i, c in enumerate(cells) if '日期' in c), None)}
                        continue
                    if not hdr or len(cells) <= max(hdr['what'], hdr['who'], hdr['amt']):
                        continue
                    a = re.sub(r'[^\d]', '', cells[hdr['amt']])
                    if not a:
                        continue
                    rows.append({'what': cells[hdr['what']], 'who': cells[hdr['who']], 'amount': int(a),
                                 'date': cells[hdr['date']] if hdr['date'] is not None and hdr['date'] < len(cells) else ''})
    return rows


def main():
    docs, seen = [], set()
    for p in range(1, 20):
        h = hk.get(LIST.format(p=p))
        items = re.findall(r'<a href="([0-9A-F]{32}-info\.html)"[\s\S]*?<p>([^<]+)</p>', h)
        new = [(u, t.strip()) for u, t in items if u not in seen]
        for u, t in new:
            seen.add(u)
            if '季報表' in t:
                docs.append((BASE + u, t))
        if not new:
            break
    print(f'原民會：{len(docs)} 則季報', flush=True)

    out, report = [], []
    for url, title in docs:
        h = hk.get(url)
        pdfs = list(dict.fromkeys(html.unescape(u) for u in re.findall(r'href="(https://www\.cip\.gov\.tw/data/news/[^"]+\.pdf[^"]*)"', h)))
        names = dict(re.findall(r'href="(https://www\.cip\.gov\.tw/data/news/[^"]+\.pdf[^"]*)"[^>]*>\s*([^<]+?)\s*<', h))
        ym = re.match(r'(\d{3})年度第(\d)季', title)
        year, rnd = (ym.group(1), f'第{ym.group(2)}季') if ym else ('', '')
        for u in pdfs:
            fname = html.unescape(names.get(html.escape(u), '') or names.get(u, '')) or os.path.basename(urllib.parse.urlparse(u).path)
            path = os.path.join(OUT, 'raw', f'{title}-{os.path.basename(urllib.parse.urlparse(u).path)}')
            os.makedirs(os.path.dirname(path), exist_ok=True)
            if not os.path.exists(path):
                with open(path, 'wb') as f:
                    f.write(hk.get(u, binary=True))
            try:
                rows = parse_pdf(path)
            except Exception as e:
                report.append({'title': title, 'file': fname, 'rows': 0, 'music': 0, 'note': f'解析失敗 {e}'})
                continue
            music = [r for r in rows if hk.MUSIC_RE.search((r['what'] + ' ' + r['who']).replace('詩歌', ''))
                     and not hk.NOT_MUSIC_RE.search(r['what'])]
            report.append({'title': title, 'file': fname, 'rows': len(rows), 'music': len(music),
                           'note': '' if rows else '沒有可讀的表格'})
            print(f'{title} {fname}：{len(rows)} 筆，音樂關鍵字 {len(music)} 筆', flush=True)
            for r in music:
                out.append({'funder': '原住民族委員會', 'funderUnit': '', 'year': year, 'round': rnd,
                            'program': '補助民間團體及個人（季報表）', 'basis': '原住民族委員會補助民間團體及個人情形季報表',
                            'applicant': r['who'], 'caseName': r['what'], 'amount': r['amount'],
                            'note': r['date'], 'matchedBy': 'keyword', 'announcement': f'{title}（{fname}）', 'sourceUrl': u})

    best = {}
    for r in out:
        k = (r['year'], r['applicant'], r['caseName'])
        if k not in best or r['amount'] > best[k]['amount']:
            best[k] = r
    print(f'同年度重複出現合併掉 {len(out) - len(best)} 筆')
    out = list(best.values())
    os.makedirs(OUT, exist_ok=True)
    with open(os.path.join(OUT, 'grants.csv'), 'w', newline='', encoding='utf-8-sig') as f:
        w = csv.DictWriter(f, hk.COLS, quoting=csv.QUOTE_ALL)
        w.writeheader()
        w.writerows(out)
    with open(os.path.join(OUT, 'report.csv'), 'w', newline='', encoding='utf-8-sig') as f:
        w = csv.DictWriter(f, ['title', 'file', 'rows', 'music', 'note'], quoting=csv.QUOTE_ALL)
        w.writeheader()
        w.writerows(report)
    print(f'寫入 {len(out)} 筆，合計 {sum(r["amount"] for r in out):,} 元')


if __name__ == '__main__':
    main()
