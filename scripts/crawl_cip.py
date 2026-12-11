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

# 「補助團體私人情形報表」列表只有 111 年以後。更早的報表網站上找不到列表，用搜尋找到的網址直接抓。
# 報表是當年累計，每年只用年底那份；109 年只找到上半年。
OLDER = [
    ('108', '全年', '108年補(捐)助民間團體及個人情形表（全年）',
     'https://www.cip.gov.tw/data/news/document/202009/1601445367538-1.pdf?s=207413C1EF7E32CF&c=0655D014FBDC049A684586829013D40E&fn=029A2FA7DA7C267C1EF690C9D3C462E755ABB3FDA4F26994D0D9FF0F486E0D44FA1E0E69F5AC5DE9'),
    ('108', '全年', '108年原住民族綜合發展基金補(捐)助經費報告表',
     'https://www.cip.gov.tw/data/news/document/202007/1593758130199-1.pdf?s=A56BE1D42C7370C5&c=DACE85A1AB1599D6C95DE3486125ABC9&fn=F138FB3497C8E8AB7D36739A1BA5E1891860AC025EE0B1FA247C45B47E6D2585F75A78F4FA7F629FB1F927AE0241DC4B66209F2E3BDFE360B6944F88F702C29BDD0A5C66B0AC31ED657E6BAB0720463539CAD05EBD2BE8DA'),
    ('109', '上半年', '109年補(捐)助民間團體及個人情形表（1–6 月）',
     'https://www.cip.gov.tw/data/news/document/202009/1601445225785-1.pdf?s=9E58FC862408D2AD&c=0655D014FBDC049A397722E7371DD52E&fn=029A2FA7DA7C267C078BA153622DB89EF4418BE37563DD350539F1F28B2EF54755346407E1788140DD32C0DEFDBABD10'),
    ('110', '第4季', '110年度公務預算對民間團體及個人補(捐)助經費彙總表（截至第4季）',
     'https://www.cip.gov.tw/data/news/202205/T-83615341.pdf?s=A787DCABFA8F9C12&c=8DCAF7C8701B33DBAFE1876DF1CD651A&fn=029A2FA7DA7C267C7B9D17E75B92F79D52B61E3397A76B92ACFFAF67E78F3EAA'),
    ('110', '第4季', '110年度原住民族綜合發展基金預算對民間團體及個人補(捐)助經費彙總表（截至第4季）',
     'https://www.cip.gov.tw/data/news/202205/T-69368010.pdf?s=CA23E760C2EDB401&c=8DCAF7C8701B33DB4BAF575346F093C8&fn=7B9D17E75B92F79D52B61E3397A76B92B6CAECA1F391F67E02D1DE3DCEB210BC'),
    ('110', '第4季', '110年度紓困振興特別預算對民間團體及個人補(捐)助經費彙總表（截至第4季）',
     'https://www.cip.gov.tw/data/news/202211/T-69981894.pdf?s=87C1CB2CCDE4F55B&c=F05028842A6763956AFA55F11C4AC1E6&fn=029A2FA7DA7C267C2E5840EA8087797153AA0E839A522CF052B61E3397A76B92ACFFAF67E78F3EAA'),
]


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
                    who = next((i for i, c in enumerate(cells) if re.search(r'對象|受補[（(]?捐?[)）]?助(單位|者)|申請單位', c) and '縣' not in c), None)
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
                    # 108 年的表有些對象欄寫成「補助○○協會」
                    who = re.sub(r'^補助(?=\S{4})', '', cells[hdr['who']])
                    rows.append({'what': cells[hdr['what']], 'who': who, 'amount': int(a),
                                 'date': cells[hdr['date']] if hdr['date'] is not None and hdr['date'] < len(cells) else ''})
    return rows


# 原民會自己的附屬機關不算補助民間（108 年基金報表是「補助其他政府機關或團體私人」，會列到它們）
OWN_AGENCIES = ('原住民族文化發展中心',)


def empty_report(path):
    """特別預算的報表有時整季沒有補助，表格只有表頭，內容寫「無」或「(無)」"""
    import pdfplumber
    with pdfplumber.open(path) as pdf:
        text = '\n'.join(p.extract_text() or '' for p in pdf.pages)
    return bool(re.search(r'^\s*(\d+\s*)?[(（]?無[)）]?\s*$', text, re.M))


def is_music(r):
    # 「影視音樂文化創意產業補助」的名稱裡有音樂，但電視節目、影片不算
    if hk.NOT_MUSIC_RE.search(r['what']) or r['who'] in OWN_AGENCIES:
        return False
    text = hk.music_text(r).replace('影視音樂', '影視')
    what = r['what']
    for w in hk.EXTRA_NOT:
        what = what.replace(w, '')
    # 客委會看 review.csv 補的字（樂舞、說唱、傳唱、樂器等）也適用：原住民樂舞是歌舞一體的展演
    return bool(hk.MUSIC_RE.search(text) or hk.EXTRA_WHAT_RE.search(what) or hk.EXTRA_WHO_RE.search(r['who']))


def program_of(what):
    if '音樂產業補助' in what:
        return '推展原住民族音樂產業補助'
    if '音樂產業人才' in what:
        return '原住民族音樂產業人才培育'
    if '影視音樂文化創意產業補助' in what:  # 110 年以前「音樂產業補助」的前身
        return '推展原住民族影視音樂文化創意產業補助'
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

    jobs = []  # (公告標題, 年度, 期別, [(PDF 網址, 檔名)])
    for url, title in docs:
        h = hk.get(url)
        pdfs = list(dict.fromkeys(html.unescape(u) for u in re.findall(r'href="(https://www\.cip\.gov\.tw/data/news/[^"]+\.pdf[^"]*)"', h)))
        names = dict(re.findall(r'href="(https://www\.cip\.gov\.tw/data/news/[^"]+\.pdf[^"]*)"[^>]*>\s*([^<]+?)\s*<', h))
        ym = re.match(r'(\d{3})年度第(\d)季', title)
        year, rnd = (ym.group(1), f'第{ym.group(2)}季') if ym else ('', '')
        jobs.append((title, year, rnd, [(u, html.unescape(names.get(html.escape(u), '') or names.get(u, '')) or
                                          os.path.basename(urllib.parse.urlparse(u).path)) for u in pdfs]))
    for year, rnd, title, u in OLDER:
        jobs.append((title, year, rnd, [(u, os.path.basename(urllib.parse.urlparse(u).path))]))

    out, report = [], []
    for title, year, rnd, pdfs in jobs:
        for u, fname in pdfs:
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
                           'note': '' if rows else '本期無補助' if empty_report(path) else '沒有可讀的表格'})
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
