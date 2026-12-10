"""政府電子採購網：音樂相關的決標公告（標案）。

標案是政府「買服務」（辦演唱會、音樂節、宣傳活動），和補助不同，網站上分開呈現、不算進補助總額。

做法：
  1. 用決標公告查詢（readTenderAgent），以標案名稱關鍵字（音樂、演唱、樂團）逐年查，只查勞務類。
     工程類（音樂廳興建、修繕）與財物類（樂器、音響設備採購）不收。
  2. 列表有機關、案號、標案名稱、招標方式、決標公告日期、決標金額；得標廠商要進明細頁才有，
     明細頁只對新出現的案子抓，舊的沿用 CSV 裡的資料。
  3. 名稱有工程、印製、清潔等字樣的排除（見 NOT_MUSIC_RE）。

輸出 data/tenders/tenders.csv。對採購網的請求間隔 1.5 秒。

  python3 scripts/crawl_tenders.py                # 107 年到今年
  python3 scripts/crawl_tenders.py --from 114     # 只查 114 年起（每週排程用）
"""
import argparse, csv, datetime, html, http.cookiejar, os, re, sys, time, urllib.parse, urllib.request

BASE = 'https://web.pcc.gov.tw'
LIST = BASE + '/prkms/tender/common/agent/readTenderAgent'
UA = 'Mozilla/5.0 (X11; Linux x86_64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120 Safari/537.36'
OUT = 'data/tenders/tenders.csv'
FIELDS = ['year', 'announceDate', 'awardDate', 'org', 'caseNo', 'seq', 'tenderName', 'tenderWay',
          'amount', 'winners', 'proctrg', 'location', 'keyword', 'pk', 'sourceUrl']
KEYWORDS = ['音樂', '演唱', '樂團']
# 名稱有這些字的多半是場館維護、印刷品、學校音樂班的雜項，不是音樂本身
NOT_MUSIC_RE = re.compile(r'工程|修繕|裝修|整修|監造|規劃設計|設計監造|印製|印刷|清潔|保全|保養|維護|維修|空調|冷氣|消防|機電|'
                          r'音樂班|音樂教室|音響設備|燈光音響設備|車輛|保險')
PAGE_SIZE = 100
DELAY = 1.5

opener = urllib.request.build_opener(urllib.request.HTTPCookieProcessor(http.cookiejar.CookieJar()))
_last = [0.0]


def get(url, tries=3):
    for i in range(tries):
        wait = DELAY - (time.time() - _last[0])
        if wait > 0:
            time.sleep(wait)
        _last[0] = time.time()
        try:
            with opener.open(urllib.request.Request(url, headers={'User-Agent': UA}), timeout=90) as r:
                return r.read().decode('utf-8', 'replace')
        except Exception as e:  # 採購網偶爾逾時，稍等重試
            print(f'  重試 {i + 1}：{e}', file=sys.stderr)
            time.sleep(10 * (i + 1))
    raise RuntimeError(f'抓不到 {url}')


def text(s):
    s = re.sub(r'<script[\s\S]*?</script>', ' ', s)
    return re.sub(r'\s+', ' ', html.unescape(re.sub(r'<[^>]+>', ' ', s))).strip()


def num(s):
    s = re.sub(r'[^\d]', '', s or '')
    return int(s) if s else 0


def search(keyword, start, end, page):
    p = {
        'pageSize': PAGE_SIZE, 'firstSearch': 'true', 'searchType': 'basic', 'searchMode': 'common',
        'isBinding': 'N', 'isLogIn': 'N', 'tenderName': keyword, 'tenderStatus': 'TENDER_STATUS_1',
        'tenderWay': 'TENDER_WAY_ALL_DECLARATION', 'radProctrgCate': 'RAD_PROCTRG_CATE_3',  # 勞務類
        'awardAnnounceStartDate': start, 'awardAnnounceEndDate': end,
    }
    if page > 1:
        p['d-16396-p'] = page
    t = get(LIST + '?' + urllib.parse.urlencode(p))
    m = re.search(r'共有\s*(\d+)\s*筆', text(t))
    total = int(m.group(1)) if m else 0
    body = re.search(r'<tbody[\s\S]*?</tbody>', t)
    rows = []
    for tr in re.findall(r'<tr[\s\S]*?</tr>', body.group(0) if body else ''):
        tds = re.findall(r'<td[^>]*>([\s\S]*?)</td>', tr)
        a = re.search(r'href="(/prkms/urlSelector/common/atm\?pk=[^"]+)"\s+title="([^"]*)"', tr)
        if len(tds) < 8 or not a:
            continue
        case_cell = tds[2]
        rows.append({
            'org': text(tds[1]),
            'caseNo': text(case_cell.split('<br')[0]),
            'corrected': '更正公告' in text(case_cell),
            'tenderName': html.unescape(a.group(2)).strip(),
            'tenderWay': text(tds[3]),
            'category': text(tds[4]),
            'announceDate': text(tds[5]),
            'amount': num(text(tds[6])),
            'seq': text(tds[7]),
            'pk': urllib.parse.parse_qs(urllib.parse.urlparse(html.unescape(a.group(1))).query)['pk'][0],
        })
    return total, rows


def detail(pk):
    t = get(f'{BASE}/prkms/urlSelector/common/atm?pk={urllib.parse.quote(pk)}')
    winners = []
    for n in re.findall(r"obtain\[\d+\]\.suppName'\]\"\)\.html\(bidderCnsToImg\(\"([^\"]*)\"\)", t):
        n = html.unescape(n).strip()
        if n and n not in winners:
            winners.append(n)
    tx = text(t)
    def field(label, pat=r'(\S+)'):
        m = re.search(label + r'\s+' + pat, tx)
        return m.group(1).strip() if m else ''
    return {
        'winners': ';'.join(winners),
        'awardDate': field('決標日期', r'(\d{2,3}/\d{2}/\d{2})'),
        'proctrg': field('標的分類', r'<勞務類>\s*(\d+\s+[^\s]+)'),
        'location': field('履約地點', r'(\S+)'),
    }


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument('--from', dest='frm', type=int, default=107, help='從哪個民國年開始（依決標公告日期）')
    ap.add_argument('--to', type=int, default=datetime.date.today().year - 1911)
    args = ap.parse_args()

    old = {}
    if os.path.exists(OUT):
        with open(OUT, encoding='utf-8') as f:
            for r in csv.DictReader(f):
                old[(r['org'], r['caseNo'], r['seq'])] = r
    found = {}
    for y in range(args.frm, args.to + 1):
        ad = y + 1911
        for kw in KEYWORDS:
            page, seen = 1, 0
            while True:
                total, rows = search(kw, f'{ad}/01/01', f'{ad}/12/31', page)
                seen += len(rows)
                for r in rows:
                    if r['category'] != '勞務類' or NOT_MUSIC_RE.search(r['tenderName']):
                        continue
                    key = (r['org'], r['caseNo'], r['seq'])
                    prev = found.get(key)
                    # 同一案同一序號有更正公告時，留公告日較晚的那筆
                    if prev and prev['announceDate'] >= r['announceDate']:
                        if kw not in prev['keyword'].split(';'):
                            prev['keyword'] += ';' + kw
                        continue
                    r['keyword'] = prev['keyword'] + ';' + kw if prev and kw not in prev['keyword'] else kw
                    found[key] = r
                if seen >= total or not rows:
                    break
                page += 1
            print(f'{y} 年「{kw}」：{total} 筆', file=sys.stderr)

    # 合併：本次查得到的年度以本次為準，其他年度沿用舊資料
    out = {k: v for k, v in old.items() if not (args.frm <= int(v['year'] or 0) <= args.to)}
    need = 0
    for key, r in found.items():
        o = old.get(key)
        row = {
            'year': r['announceDate'].split('/')[0], 'announceDate': r['announceDate'], 'org': r['org'],
            'caseNo': r['caseNo'], 'seq': r['seq'], 'tenderName': r['tenderName'], 'tenderWay': r['tenderWay'],
            'amount': r['amount'], 'keyword': r['keyword'], 'pk': r['pk'],
            'sourceUrl': f"{BASE}/prkms/urlSelector/common/atm?pk={r['pk']}",
        }
        if o and o.get('pk') == r['pk'] and o.get('winners'):
            row.update({k: o[k] for k in ('winners', 'awardDate', 'proctrg', 'location')})
        else:
            need += 1
            try:
                row.update(detail(r['pk']))
            except Exception as e:
                print(f'  明細失敗 {r["pk"]}：{e}', file=sys.stderr)
                row.update({k: (o or {}).get(k, '') for k in ('winners', 'awardDate', 'proctrg', 'location')})
            if need % 50 == 0:
                print(f'  已抓 {need} 筆明細', file=sys.stderr)
        out[key] = row

    os.makedirs(os.path.dirname(OUT), exist_ok=True)
    rows = sorted(out.values(), key=lambda r: (r['announceDate'], r['org'], r['caseNo'], r['seq']), reverse=True)
    with open(OUT, 'w', encoding='utf-8', newline='') as f:
        w = csv.DictWriter(f, fieldnames=FIELDS, extrasaction='ignore')
        w.writeheader()
        w.writerows(rows)
    total = sum(int(r['amount'] or 0) for r in rows)
    print(f'標案 {len(rows)} 筆，決標金額合計 {total:,} 元；本次抓明細 {need} 筆', file=sys.stderr)


if __name__ == '__main__':
    main()
