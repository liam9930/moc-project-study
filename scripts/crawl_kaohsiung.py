#!/usr/bin/env python3
"""高雄市政府文化局「藝文補助」：表演藝術類獲補助一覽表（PDF）裡的音樂類，加上大港開唱補助列表。

公告列表 → 每則公告的 PDF → pdfplumber 讀表格 → 只留「音樂類」段落
→ data/funders/kaohsiung-culture/grants.csv 與 report.csv。
PDF 快取在 data/funders/kaohsiung-culture/raw/（不進版控）。需要 pdfplumber。

--dump 印出抽到的表格，用來調整解析規則。
"""
import argparse
import csv
import html
import os
import re
import time
import urllib.parse
import urllib.request

UA = 'Mozilla/5.0 (compatible; moc-project-study public grant data)'
BASE = 'https://khcc.kcg.gov.tw/'
LIST = BASE + 'rwd_home02.aspx?ID=$2102&IDK=2&EXEC=L&AP=$2102_SK-340^$2102_PN-{pn}'
OUT = 'data/funders/kaohsiung-culture'
FUNDER, UNIT = '高雄市政府文化局', ''
COLS = ['funder', 'funderUnit', 'year', 'round', 'program', 'basis', 'applicant', 'caseName', 'amount', 'note',
        'matchedBy', 'announcement', 'sourceUrl']
DELAY = 1.5


def get(url, binary=False):
    time.sleep(DELAY)
    url = urllib.parse.quote(url, safe=':/?&=%$^#')
    req = urllib.request.Request(url, headers={'User-Agent': UA})
    for i in range(3):
        try:
            with urllib.request.urlopen(req, timeout=60) as r:
                b = r.read()
            return b if binary else b.decode('utf-8', 'replace')
        except Exception:
            if i == 2:
                raise
            time.sleep(5 * (i + 1))


def announcements():
    docs, seen = [], set()
    for pn in range(1, 15):
        h = get(LIST.format(pn=pn))
        found = 0
        for m in re.finditer(r'href="(rwd_home02\.aspx\?ID=\$2102&(?:amp;)?IDK=2&(?:amp;)?EXEC=D&(?:amp;)?DATA=(\d+)[^"]*)"[^>]*>([^<]+)<', h):
            href, data, title = html.unescape(m.group(1)), m.group(2), re.sub(r'\s+', ' ', html.unescape(m.group(3))).strip()
            if data in seen:
                continue
            seen.add(data)
            found += 1
            if '審查委員' in title or not re.search(r'獲補助|核定|補助經費', title):
                continue
            docs.append({'detail': BASE + href, 'title': title})
        if not found:
            break
    return docs


def amount(s):
    s = (s or '').replace(',', '').replace(' ', '')
    m = re.match(r'([\d.]+)萬', s)
    if m:
        return int(round(float(m.group(1)) * 10000))
    m = re.match(r'\d+', s)
    return int(m.group(0)) if m else None


def parse_pdf(path, title):
    """回傳 (rows, note)。rows 是 dict：category, applicant, caseName, amount, date"""
    import pdfplumber
    rows, cat, hdr = [], '', None
    whole_doc_music = '大港開唱' in title
    with pdfplumber.open(path) as pdf:
        tables = [t for p in pdf.pages for t in p.extract_tables()]
    if not tables:
        return [], '沒有可讀的表格（可能是掃描檔）'
    for t in tables:
        for raw in t:
            cells = [(c or '').replace('\n', '').strip() for c in raw]
            line = ''.join(cells)
            m = re.search(r'一覽表\s*[—–\-－]+\s*([^\s(（]+類)', line)
            if m:
                cat = m.group(1)
                continue
            if '申請單位' in cells and any('核定' in c for c in cells):
                hdr = {
                    'no': 0,
                    'app': cells.index('申請單位'),
                    'name': next(i for i, c in enumerate(cells) if '活動名稱' in c),
                    'time': next((i for i, c in enumerate(cells) if '活動時間' in c), None),
                    'amt': next(i for i, c in enumerate(cells) if '核定' in c),
                }
                continue
            if not hdr or not line:
                continue
            end = hdr['time'] if hdr['time'] is not None else hdr['amt']
            name = ' '.join(c for c in cells[hdr['name']:end] if c)
            no = cells[hdr['no']]
            amt = amount(cells[hdr['amt']]) if hdr['amt'] < len(cells) else None
            if not no and amt is None and rows:
                # 上一列被折行：把文字接回去
                if cells[hdr['app']]:
                    rows[-1]['applicant'] += cells[hdr['app']]
                if name:
                    rows[-1]['caseName'] += name
                continue
            if not re.match(r'^\d+$', no) or amt is None:
                continue
            rows.append({'category': '音樂類' if whole_doc_music else cat, 'applicant': cells[hdr['app']],
                         'caseName': name, 'amount': amt,
                         'date': cells[hdr['time']] if hdr['time'] is not None else ''})
    return rows, ''


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument('--dump', action='store_true')
    ap.add_argument('--delay', type=float, default=1.5)
    a = ap.parse_args()
    global DELAY
    DELAY = a.delay

    docs = announcements()
    print(f'高雄：{len(docs)} 則公告', flush=True)
    out, report = [], []
    for d in docs:
        h = get(d['detail'])
        pdfs = [urllib.parse.urljoin(BASE, html.unescape(u)) for u in
                dict.fromkeys(re.findall(r'href="([^"]*PhotoData/[^"]+\.(?:pdf|PDF))"', h))]
        title = d['title']
        ym = re.match(r'(\d{3})\s*年\s*(\d+\s*-\s*\d+\s*月)?', title)
        for u in pdfs:
            path = os.path.join(OUT, 'raw', os.path.basename(urllib.parse.urlparse(u).path))
            os.makedirs(os.path.dirname(path), exist_ok=True)
            if not os.path.exists(path):
                with open(path, 'wb') as f:
                    f.write(get(u, binary=True))
            rows, note = parse_pdf(path, title)
            music = [r for r in rows if r['category'] == '音樂類']
            report.append({'title': title, 'pdf': u, 'rows': len(rows), 'music': len(music), 'note': note})
            print(f'{title}：{len(rows)} 筆，音樂類 {len(music)} 筆 {note}', flush=True)
            if a.dump:
                for r in music[:5]:
                    print('   ', r)
            for r in music:
                if '大港開唱' in title:
                    y = re.match(r'(\d{4})', r['caseName'])
                    year, rnd = (str(int(y.group(1)) - 1911) if y else ''), ''
                    program, basis = '大港開唱', '高雄市政府文化局補助'
                else:
                    year = ym.group(1) if ym else ''
                    rnd = re.sub(r'\s', '', ym.group(2)) if ym and ym.group(2) else ''
                    program, basis = '表演藝術活動補助（音樂類）', '高雄市政府文化局藝文活動經費補助作業要點'
                out.append({'funder': FUNDER, 'funderUnit': UNIT, 'year': year, 'round': rnd, 'program': program,
                            'basis': basis, 'applicant': r['applicant'], 'caseName': r['caseName'],
                            'amount': r['amount'], 'note': r['date'], 'matchedBy': 'category',
                            'announcement': title, 'sourceUrl': u})

    with open(os.path.join(OUT, 'grants.csv'), 'w', newline='', encoding='utf-8-sig') as f:
        w = csv.DictWriter(f, COLS, quoting=csv.QUOTE_ALL)
        w.writeheader()
        w.writerows(out)
    with open(os.path.join(OUT, 'report.csv'), 'w', newline='', encoding='utf-8-sig') as f:
        w = csv.DictWriter(f, ['title', 'pdf', 'rows', 'music', 'note'], quoting=csv.QUOTE_ALL)
        w.writeheader()
        w.writerows(report)
    print(f'寫入 {len(out)} 筆音樂類補助，合計 {sum(r["amount"] for r in out):,} 元')


if __name__ == '__main__':
    main()
