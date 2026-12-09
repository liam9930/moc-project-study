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


def is_music(r):
    # 「影視音樂文化創意產業補助」的名稱裡有音樂，但電視節目、影片不算
    text = (r['what'] + ' ' + r['who']).replace('詩歌', '').replace('影視音樂', '影視')
    return bool(hk.MUSIC_RE.search(text)) and not hk.NOT_MUSIC_RE.search(r['what'])


def program_of(what):
    if '音樂產業補助' in what:
        return '推展原住民族音樂產業補助'
    if '音樂產業人才' in what:
        return '原住民族音樂產業人才培育'
    return '補助民間團體及個人（季報表）'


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
            music = [r for r in rows if is_music(r)]
            report.append({'title': title, 'file': fname, 'rows': len(rows), 'music': len(music),
                           'note': '' if rows else '沒有可讀的表格'})
            print(f'{title} {fname}：{len(rows)} 筆，音樂關鍵字 {len(music)} 筆', flush=True)
            for r in music:
                out.append({'funder': '原住民族委員會', 'funderUnit': '', 'year': year, 'round': rnd,
                            'program': program_of(r['what']), 'basis': '原住民族委員會補助民間團體及個人情形季報表',
                            'applicant': r['who'], 'caseName': r['what'], 'amount': r['amount'],
                            'note': r['date'], 'matchedBy': 'keyword', 'announcement': f'{title}（{fname}）', 'sourceUrl': u})

    # 同一案會在後面幾季（累積金額）或不同份報表（一般／基金）重複出現，案名有時寫得較短：
    # 同年度、同對象，案名相同或金額相同，就算同一案，留金額最大、案名最長的
    best = {}
    for r in sorted(out, key=lambda r: (-r['amount'], -len(r['caseName']))):
        k1 = (r['year'], r['applicant'], r['caseName'])
        k2 = (r['year'], r['applicant'], r['amount'])
        if k1 in best or k2 in best:
            continue
        best[k1] = best[k2] = r
    n = len(out)
    out = list({id(r): r for r in best.values()}.values())
    print(f'重複出現合併掉 {n - len(out)} 筆')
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
