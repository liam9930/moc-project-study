#!/usr/bin/env python3
"""臺南市政府文化局「支付或接受的補助」：對民間團體補(捐)助經費明細表（ODS），用關鍵字挑出音樂相關。

列表（公開資訊 > 支付或接受的補助，分頁）→ 每份 ODS → 標準函式庫解 content.xml
→ data/funders/tainan-culture/grants.csv（matchedBy=keyword）、report.csv、review.csv。
ODS 快取在 data/funders/tainan-culture/raw/（不進版控）。不需要額外套件。

明細表是「當年累計」（上半年那份寫「至6月止」，下半年那份寫「至12月止」），
所以同一年只用涵蓋到最晚月份的那一份，不把各期加總。
關鍵字規則沿用 crawl_hakka.py，另加臺南常見的傳統音樂字詞。

「對民間團體補(捐)助經費明細表」是各縣市共用的格式，parse_rows() 與 finish() 也給
crawl_hualien.py（花蓮縣文化局，PDF）用。
"""
import argparse
import csv
import os
import re
import sys
import urllib.parse
import urllib.request
import time
import zipfile
import xml.etree.ElementTree as ET

sys.path.insert(0, os.path.dirname(__file__))
import crawl_hakka as hk  # noqa: E402

BASE = 'https://culture.tainan.gov.tw'
LIST = BASE + '/form/index?Parser=2,8,66,,,,,,,,{p}'
OUT = 'data/funders/tainan-culture'
FUNDER = '臺南市政府文化局'
DELAY = 1.5

COLS = hk.COLS
# 歌仔戲是戲曲，不算音樂（高雄文化局的「音樂類」也不含戲曲）。臺南的「XX歌劇團」都是歌仔戲班
# （明鳳珠、春美、正台光、藝月園等）；「歌劇院」是場館；「石鼓」是古蹟構件
# 「醒獅戰鼓」是舞獅
NOT_MUSIC_WORDS = hk.NOT_MUSIC_WORDS + ('歌仔戲', '歌仔', '歌劇團', '歌劇院', '石鼓', '風箏', '醒獅戰鼓')
# 臺南常見、但客委會的關鍵字沒有的：北管、南管、古箏、擊樂、爵士、重奏，以及只寫團名的南管、太平歌社團。
# 「琴」不單獨用（秀琴歌仔戲）
EXTRA_MUSIC_RE = re.compile(r'北管|南管|箏|二胡|嗩吶|擊樂|爵士|愛樂|重奏|室內樂|鋼琴|提琴|琴中|樂聚|南聲社|振聲社|集英社')
# 事項是視覺藝術補助（展覽「出版專輯」、石雕、攝影專輯、彩墨畫展）或影視（紀錄片、拍片住宿）的不算
NOT_MUSIC_WHAT_RE = re.compile(r'視覺藝術|石雕|攝影|彩墨|書畫|畫展|畫家|紀錄片|拍片')
REVIEW_ALWAYS_RE = re.compile(r'表演藝術|假日文化廣場')

NS = {'table': 'urn:oasis:names:tc:opendocument:xmlns:table:1.0',
      'text': 'urn:oasis:names:tc:opendocument:xmlns:text:1.0'}
T = '{%s}' % NS['table']


def get(url, binary=False):
    time.sleep(DELAY)
    req = urllib.request.Request(url, headers={'User-Agent': hk.UA})
    for i in range(3):
        try:
            with urllib.request.urlopen(req, timeout=90) as r:
                b = r.read()
            return b if binary else b.decode('utf-8', 'replace')
        except Exception:
            if i == 2:
                raise
            time.sleep(5 * (i + 1))


def listing():
    """回傳 [(標題, 檔案網址)]，新到舊。附件連結寫成 href='/df_ufiles/066/...'（單引號）。"""
    files, seen = [], set()
    for p in range(0, 30):
        h = get(LIST.format(p=p))
        found = 0
        for href in re.findall(r"href='(/df_ufiles/066/[^']+)'", h):
            if href in seen:
                continue
            seen.add(href)
            found += 1
            name = urllib.parse.unquote(href.rsplit('/', 1)[1])
            files.append((os.path.splitext(name)[0], BASE + urllib.parse.quote(href, safe='/%')))  # 檔名裡已有 %20
        print(f'  列表第 {p + 1} 頁：{found} 個附件', flush=True)
        last = re.findall(r'Parser=2,8,66,,,,,,,,(\d+)', h)
        if not found or not last or p >= max(int(x) for x in last):
            break
    return files


def ods_rows(path):
    """每個工作表的每一列，回傳字串串列（合併儲存格展開）。"""
    root = ET.fromstring(zipfile.ZipFile(path).read('content.xml'))
    out = []
    for tb in root.iter(T + 'table'):
        for r in tb.iter(T + 'table-row'):
            cells = []
            for c in r:
                if not c.tag.endswith('table-cell'):
                    continue
                v = ' '.join(''.join(p.itertext()) for p in c.findall('text:p', NS)).strip()
                cells += [v] * min(int(c.get(T + 'number-columns-repeated', '1')), 20)
            while cells and not cells[-1]:
                cells.pop()
            if cells:
                out.append(cells)
    return out


def xlsx_rows(path):
    """XLSX 每個工作表的每一列（標準函式庫解 XML，合併儲存格只保留左上角的值）。"""
    ns = {'m': 'http://schemas.openxmlformats.org/spreadsheetml/2006/main'}
    z = zipfile.ZipFile(path)
    shared = []
    if 'xl/sharedStrings.xml' in z.namelist():
        for si in ET.fromstring(z.read('xl/sharedStrings.xml')).findall('m:si', ns):
            shared.append(''.join(t.text or '' for t in si.iter('{%s}t' % ns['m'])))
    out = []
    for n in sorted(x for x in z.namelist() if re.fullmatch(r'xl/worksheets/sheet\d+\.xml', x)):
        for row in ET.fromstring(z.read(n)).iter('{%s}row' % ns['m']):
            cells = {}
            for c in row.findall('m:c', ns):
                col = re.match(r'[A-Z]+', c.get('r')).group()
                idx = 0
                for ch in col:
                    idx = idx * 26 + ord(ch) - 64
                v = c.find('m:v', ns)
                if c.get('t') == 's' and v is not None:
                    val = shared[int(v.text)]
                elif c.get('t') == 'inlineStr':
                    val = ''.join(t.text or '' for t in c.iter('{%s}t' % ns['m']))
                else:
                    val = v.text if v is not None else ''
                cells[idx - 1] = (val or '').strip()
            if cells:
                r = [''] * (max(cells) + 1)
                for i, v in cells.items():
                    r[i] = v
                out.append(r)
    return out


def parse(path):
    """回傳 (年度, 涵蓋到幾月, 單位倍數, 表上印的合計, [列])。"""
    rows = ods_rows(path)
    return parse_rows(rows, '\n'.join(' '.join(r) for r in rows[:8]))


def parse_rows(rows, text):
    """明細表的儲存格列 → (年度, 涵蓋到幾月, 單位倍數, 表上印的合計, [列])。text 是表頭文字（標題、單位）。"""
    y = re.search(r'(\d{3})\s*年', text)
    m = re.search(r'至\s*(\d{3})?\s*年?\s*(\d{1,2})\s*月', text)
    unit = 1000 if '千元' in text else 1
    hdr, out, total = None, [], None
    for cells in rows:
        cells = [(c or '').replace('\n', '').strip() for c in cells]
        if cells and cells[0].replace(' ', '').startswith('合計'):
            n = next((c.replace(',', '') for c in cells[1:] if re.fullmatch(r'[\d,]+(\.\d+)?', c.strip())), None)
            if n and total is None:
                total = round(float(n) * unit)
        flat = [c.replace(' ', '') for c in cells]  # 有些表頭字間有空格（「補 助 事 項」）
        what = next((i for i, c in enumerate(flat) if '事項' in c or '用途' in c), None)
        who = next((i for i, c in enumerate(flat) if '對象' in c), None)
        amt = next((i for i, c in enumerate(flat) if '金額' in c), None)
        if what is not None and who is not None and amt is not None:
            org = next((i for i, c in enumerate(flat) if '主辦' in c), None)
            hdr = {'what': what, 'who': who, 'amt': amt, 'org': org}
            continue
        if not hdr or len(cells) <= max(hdr['what'], hdr['who'], hdr['amt']):
            continue
        a = cells[hdr['amt']].replace(',', '').strip()
        # 合計、小計列：臺南把「小計」寫在第一欄，花蓮寫在補助對象欄（早期寫成「<團體>小計」）；
        # 也有事項和對象都空白的
        if not re.fullmatch(r'-?\d+(\.\d+)?', a) or any(re.fullmatch(r'合計|.*小計', c) for c in flat) \
                or not (cells[hdr['what']].strip() or cells[hdr['who']].strip()):
            continue
        out.append({'what': cells[hdr['what']], 'who': cells[hdr['who']],
                    'org': cells[hdr['org']] if hdr['org'] is not None and hdr['org'] < len(cells) else '',
                    'amount': round(float(a) * unit), 'date': ''})
    return (y.group(1) if y else '', int(m.group(2)) if m else 0, unit, total, out)


def unit_name(org):
    """主辦機關寫法不一（文化局、臺南市政府文化局、文化資產管理處、臺南市文化資產管理處）：
    文化局本身留空，所屬機關統一成「臺南市XX」。"""
    o = re.sub(r'^(臺南市政府|臺南市|台南市)', '', org.replace(' ', ''))
    return '' if o in ('', '文化局') else '臺南市' + o


def is_music(r):
    t = hk.music_text(r)
    for w in NOT_MUSIC_WORDS:
        t = t.replace(w, '')
    return (bool(hk.MUSIC_RE.search(t) or EXTRA_MUSIC_RE.search(t)) and not hk.NOT_MUSIC_RE.search(r['what'])
            and not NOT_MUSIC_WHAT_RE.search(r['what']))


def needs_review(r):
    t = r['what']
    for w in hk.REVIEW_NOISE + NOT_MUSIC_WORDS:
        t = t.replace(w, '')
    # 表演藝術類補助、人才培育、假日文化廣場的事項只寫計畫名稱，看不出是不是音樂，全部列出來
    return ((bool(hk.REVIEW_RE.search(t)) or REVIEW_ALWAYS_RE.search(r['what']))
            and not hk.NOT_MUSIC_RE.search(r['what']) and not NOT_MUSIC_WHAT_RE.search(r['what']))


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument('--delay', type=float, default=1.5)
    a = ap.parse_args()
    global DELAY
    DELAY = a.delay

    files = listing()
    print(f'臺南市文化局：{len(files)} 個附件', flush=True)
    parsed, report = [], []
    for title, url in files:
        if '明細表' not in title and not re.fullmatch(r'\d{3}(全年|上半年)', title):
            report.append({'title': title, 'file': url, 'rows': 0, 'music': 0, 'note': '不是補助明細表，略過'})
            continue
        path = os.path.join(OUT, 'raw', os.path.basename(urllib.parse.unquote(url)))
        os.makedirs(os.path.dirname(path), exist_ok=True)
        if not os.path.exists(path):
            b = get(url, binary=True)
            if not b.startswith(b'PK'):  # 網址錯誤時網站回「系統訊息」HTML
                report.append({'title': title, 'file': url, 'rows': 0, 'music': 0, 'note': '下載到的不是 ODS'})
                continue
            with open(path, 'wb') as f:
                f.write(b)
        try:
            year, month, unit, total, rows = parse(path)
        except Exception as e:
            report.append({'title': title, 'file': url, 'rows': 0, 'music': 0, 'note': f'解析失敗 {e}'})
            continue
        if not rows:
            report.append({'title': title, 'file': url, 'rows': 0, 'music': 0, 'note': '不是補助明細表或沒有資料列'})
            continue
        parsed.append({'title': title, 'url': url, 'year': year, 'month': month, 'unit': unit, 'total': total, 'rows': rows})
    finish(parsed, report, OUT, FUNDER, '臺南市政府文化局對民間團體補(捐)助經費明細表', unit_name)


def finish(parsed, report, out_dir, funder, basis, unit_fn):
    """每年選一份（涵蓋到最晚月份的）、挑出音樂、核對合計，寫 grants.csv、report.csv、review.csv。"""
    # 同一年只用涵蓋到最晚月份的那一份（同月份有兩份時用列表上較新的，也就是先出現的）
    best = {}
    for p in parsed:
        if p['year'] not in best or p['month'] > best[p['year']]['month']:
            best[p['year']] = p

    out, review = [], []
    for p in parsed:
        music = [r for r in p['rows'] if is_music(r)]
        used = best[p['year']] is p
        note = '' if used else f"已由「{best[p['year']]['title']}」涵蓋，未採用"
        s = sum(r['amount'] for r in p['rows'])
        if p['total'] is None:
            check = '表上沒有合計列，無法核對'
        elif s == p['total']:
            check = '合計相符'
        elif p['total'] and p['unit'] > 1 and abs(s - p['total']) <= p['unit'] * len(p['rows']) / 2:
            check = f"合計差 {s - p['total']:+,} 元（每筆都四捨五入到千元，在進位誤差內）"
        else:
            check = f"合計不符：表上 {p['total']}，解析 {s}"
        note = '；'.join(x for x in (check, '單位千元' if p['unit'] == 1000 else '', note) if x)
        report.append({'title': p['title'], 'file': p['url'], 'rows': len(p['rows']), 'music': len(music), 'note': note})
        print(f"{p['title']}（{p['year']} 年至 {p['month']} 月）：{len(p['rows'])} 筆，音樂關鍵字 {len(music)} 筆"
              + ('' if used else '，未採用'), flush=True)
        if not used:
            continue
        rnd = '全年' if p['month'] == 12 else f"1-{p['month']}月"
        for r in music:
            out.append({'funder': funder, 'funderUnit': unit_fn(r['org']),
                        'year': p['year'], 'round': rnd,
                        'program': hk.COMMUNITY_PROGRAM.replace('季報表', '補助明細表') if hk.COMMUNITY_RE.search(r['what'])
                        else '補助民間團體（補助明細表）',
                        'basis': basis,
                        'applicant': r['who'], 'caseName': r['what'], 'amount': r['amount'], 'note': '',
                        'matchedBy': 'keyword', 'announcement': p['title'], 'sourceUrl': p['url']})
        review += [{'year': p['year'], 'round': rnd, 'applicant': r['who'], 'caseName': r['what'], 'amount': r['amount'],
                    'announcement': p['title'], 'sourceUrl': p['url']}
                   for r in p['rows'] if not is_music(r) and needs_review(r)]

    out.sort(key=lambda r: (-int(r['year'] or 0), -r['amount']))
    review.sort(key=lambda r: (-int(r['year'] or 0), -r['amount']))
    os.makedirs(out_dir, exist_ok=True)
    with open(os.path.join(out_dir, 'grants.csv'), 'w', newline='', encoding='utf-8-sig') as f:
        w = csv.DictWriter(f, COLS, quoting=csv.QUOTE_ALL)
        w.writeheader()
        w.writerows(out)
    with open(os.path.join(out_dir, 'report.csv'), 'w', newline='', encoding='utf-8-sig') as f:
        w = csv.DictWriter(f, ['title', 'file', 'rows', 'music', 'note'], quoting=csv.QUOTE_ALL)
        w.writeheader()
        w.writerows(report)
    with open(os.path.join(out_dir, 'review.csv'), 'w', newline='', encoding='utf-8-sig') as f:
        w = csv.DictWriter(f, ['year', 'round', 'applicant', 'caseName', 'amount', 'announcement', 'sourceUrl'],
                           quoting=csv.QUOTE_ALL)
        w.writeheader()
        w.writerows(review)
    print(f'採用年度：{", ".join(sorted(best))}')
    print(f'待人工檢查 {len(review)} 筆，見 review.csv')
    print(f'寫入 {len(out)} 筆，合計 {sum(r["amount"] for r in out):,} 元')


if __name__ == '__main__':
    main()
