#!/usr/bin/env python3
"""客家委員會「獎補助結果」的每季「補助情形公告」PDF，用關鍵字挑出音樂相關的補助。

列表（POST 分頁）→ 每則公告的附件 PDF → pdfplumber 讀表格
→ data/funders/hakka/grants.csv（matchedBy=keyword）與 report.csv。
PDF 快取在 data/funders/hakka/raw/（不進版控）。需要 pdfplumber。
"""
import argparse
import csv
import http.cookiejar
import html
import os
import re
import time
import urllib.parse
import urllib.request

UA = 'Mozilla/5.0 (compatible; moc-project-study public grant data)'
BASE = 'https://www.hakka.gov.tw'
LIST = BASE + '/chhakka/app/data/query?module=givensubsidy&id=326'
OUT = 'data/funders/hakka'
DELAY = 1.5

CN = {'零': 0, '〇': 0, '一': 1, '二': 2, '三': 3, '四': 4, '五': 5, '六': 6, '七': 7, '八': 8, '九': 9}


def cn_year(s):
    """一百一十五 → 115，一百零九 → 109"""
    m = re.match(r'一百([零一二三四五六七八九十]*)', s)
    if not m:
        m2 = re.match(r'(\d{2,3})', s)
        return m2.group(1) if m2 else ''
    rest = m.group(1).lstrip('零')
    if '十' in rest:
        a, _, b = rest.partition('十')
        n = (CN.get(a, 1) if a else 1) * 10 + (CN.get(b, 0) if b else 0)
    else:
        n = CN.get(rest, 0)
    return str(100 + n)


OPENER = urllib.request.build_opener(urllib.request.HTTPCookieProcessor(http.cookiejar.CookieJar()))

MUSIC_RE = re.compile(r'音樂|歌|樂團|樂隊|專輯|演唱|八音|合唱|管樂|弦樂|國樂|樂集|樂曲|唱片|詞曲|作曲|樂器|吟唱|MV|演奏')
# 名稱有音樂字眼、但其實是硬體工程（紀念館裝修、音樂公園景觀、山歌步道等）的不算
NOT_MUSIC_RE = re.compile(r'工程|規劃設計|裝修|修繕|景觀|營造|建置|設置計畫|興建|整建|步道|公園')
COLS = ['funder', 'funderUnit', 'year', 'round', 'program', 'basis', 'applicant', 'caseName', 'amount', 'note',
        'matchedBy', 'announcement', 'sourceUrl']


def get(url, data=None, binary=False):
    time.sleep(DELAY)
    req = urllib.request.Request(url, data=data, headers={'User-Agent': UA, 'Referer': BASE + '/chhakka/app/data/list?id=326'})
    for i in range(3):
        try:
            with OPENER.open(req, timeout=90) as r:
                b = r.read()
            return b if binary else b.decode('utf-8', 'replace')
        except Exception:
            if i == 2:
                raise
            time.sleep(5 * (i + 1))


def announcements():
    docs, seen = [], set()
    # 先拿 session cookie 與 _csrf，POST 分頁才有效
    first = get(BASE + '/chhakka/app/data/list?id=326')
    csrf = re.search(r'name="_csrf"\s+value="([^"]+)"', first)
    for page in range(0, 40):
        form = {'page': page, 'pageSize': 50, '_csrf': csrf.group(1) if csrf else ''}
        h = get(LIST, data=urllib.parse.urlencode(form).encode())
        found = 0
        # 每則公告是一個 <a href="...serno=..."> 區塊，標題在 <p class="subject">
        for blk in re.split(r'<a\s', h)[1:]:
            href = re.match(r'[^>]*href="([^"]*givensubsidy[^"]*serno=([^"&]+)[^"]*)"', blk)
            subj = re.search(r'class="subject">([^<]+)<', blk.split('</a>')[0])
            if not href or not subj:
                continue
            serno = href.group(2)
            t = re.search(r'(\S+年度第\S季補助情形公告)', subj.group(1))
            if serno in seen or not t:
                continue
            seen.add(serno)
            found += 1
            m = href
            docs.append({'url': urllib.parse.urljoin(BASE, html.unescape(m.group(1))), 'title': t.group(1)})
        print(f'  列表第 {page + 1} 頁：{found} 則季報', flush=True)
        if '查無資料' in h:
            break
    return docs


def parse_pdf(path):
    import pdfplumber
    rows, hdr = [], None
    with pdfplumber.open(path) as pdf:
        for p in pdf.pages:
            for t in p.extract_tables():
                for raw in t:
                    cells = [(c or '').replace('\n', '').strip() for c in raw]
                    if any('事項' in c for c in cells) and any('對象' in c for c in cells):
                        hdr = {
                            'what': next(i for i, c in enumerate(cells) if '事項' in c),
                            'who': next(i for i, c in enumerate(cells) if '對象' in c and '縣' not in c),
                            'amt': next(i for i, c in enumerate(cells) if '金額' in c),
                            'date': next((i for i, c in enumerate(cells) if '日期' in c), None),
                        }
                        continue
                    if not hdr or len(cells) <= hdr['amt']:
                        continue
                    amt = re.sub(r'[^\d]', '', cells[hdr['amt']])
                    if not amt:
                        continue
                    rows.append({'what': cells[hdr['what']], 'who': cells[hdr['who']], 'amount': int(amt),
                                 'date': cells[hdr['date']] if hdr['date'] is not None and hdr['date'] < len(cells) else ''})
    return rows


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument('--delay', type=float, default=1.5)
    a = ap.parse_args()
    global DELAY
    DELAY = a.delay

    docs = announcements()
    print(f'客委會：{len(docs)} 則季報公告', flush=True)
    out, report = [], []
    for d in docs:
        h = get(d['url'])
        atts = [urllib.parse.urljoin(BASE, html.unescape(u)) for u in
                dict.fromkeys(re.findall(r'href="([^"]*/app/data/doc\?[^"]*)"', h))]
        year = cn_year(d['title'])
        q = re.search(r'第(\S)季', d['title'])
        rnd = f'第{q.group(1)}季' if q else ''
        for i, u in enumerate(atts):
            path = os.path.join(OUT, 'raw', f"{d['title']}-{i}.pdf")
            os.makedirs(os.path.dirname(path), exist_ok=True)
            if not os.path.exists(path):
                with open(path, 'wb') as f:
                    f.write(get(u, binary=True))
            with open(path, 'rb') as f:
                if f.read(5) != b'%PDF-':
                    report.append({'title': d['title'], 'file': u, 'rows': 0, 'music': 0, 'note': '不是 PDF'})
                    continue
            try:
                rows = parse_pdf(path)
            except Exception as e:
                report.append({'title': d['title'], 'file': u, 'rows': 0, 'music': 0, 'note': f'解析失敗 {e}'})
                continue
            music = [r for r in rows if MUSIC_RE.search((r['what'] + ' ' + r['who']).replace('詩歌', ''))
                     and not NOT_MUSIC_RE.search(r['what'])]
            report.append({'title': d['title'], 'file': u, 'rows': len(rows), 'music': len(music),
                           'note': '' if rows else '沒有可讀的表格'})
            print(f"{d['title']}：{len(rows)} 筆，音樂關鍵字 {len(music)} 筆", flush=True)
            for r in music:
                out.append({'funder': '客家委員會', 'funderUnit': '', 'year': year, 'round': rnd,
                            'program': '補助民間團體及個人（季報表）', 'basis': '客家委員會補助情形季報表',
                            'applicant': r['who'], 'caseName': r['what'], 'amount': r['amount'],
                            'note': r['date'], 'matchedBy': 'keyword', 'announcement': d['title'], 'sourceUrl': u})

    # 季報的金額欄是「含累積金額」，同一案可能在後面幾季重複出現：同年度、同對象、同事項只留金額最大的一筆
    best = {}
    for r in out:
        k = (r['year'], r['applicant'], r['caseName'])
        if k not in best or r['amount'] > best[k]['amount']:
            best[k] = r
    dup = len(out) - len(best)
    out = list(best.values())
    print(f'同年度重複出現（累積金額）合併掉 {dup} 筆')

    os.makedirs(OUT, exist_ok=True)
    with open(os.path.join(OUT, 'grants.csv'), 'w', newline='', encoding='utf-8-sig') as f:
        w = csv.DictWriter(f, COLS, quoting=csv.QUOTE_ALL)
        w.writeheader()
        w.writerows(out)
    with open(os.path.join(OUT, 'report.csv'), 'w', newline='', encoding='utf-8-sig') as f:
        w = csv.DictWriter(f, ['title', 'file', 'rows', 'music', 'note'], quoting=csv.QUOTE_ALL)
        w.writeheader()
        w.writerows(report)
    print(f'寫入 {len(out)} 筆，合計 {sum(r["amount"] for r in out):,} 元')


if __name__ == '__main__':
    main()
