#!/usr/bin/env python3
"""臺北市政府文化局：藝文補助結果公告（PDF）的音樂類，加上年度演藝團隊的音樂組。

「最新消息」列表 → 標題是補助結果公告的 → 公告附件 PDF → pdfplumber 讀表格
→ data/funders/taipei-culture/grants.csv（matchedBy=category）與 report.csv。
PDF 快取在 data/funders/taipei-culture/raw/（不進版控）。需要 pdfplumber。

三種公告：
- 常態藝文補助（一年兩期）：PDF 依類別分段，每段標題是「XX類」補助結果一覽表，只留音樂類、傳統音樂類。
- 「兩岸/國際文化交流」（出國）補助（一年四期）：表格有「類型」欄，只留類型含「音樂」的。
- 年度演藝團隊：金額寫在公告內文（「台北打擊樂團」新臺幣75萬元），組別在附件的歷年獲選名單，只留音樂組。

文化局「支付或接受之補助」的季報 104 年以後只剩文創發展科，表演藝術的補助要從這些結果公告抓。

--dump 印出每份 PDF 各類別抽到的筆數，用來調整解析規則。
"""
import argparse
import csv
import html
import io
import os
import re
import sys
import urllib.parse

sys.path.insert(0, os.path.dirname(__file__))
import crawl_tainan as tn  # noqa: E402  共用 get()（含間隔與重試）

BASE = 'https://culture.gov.taipei/'
LIST = BASE + 'News.aspx?n=63F36AA6E434AD08&sms=78D644F2755ACCAA&page={p}&PageSize=200'
OUT = 'data/funders/taipei-culture'
FUNDER = '臺北市政府文化局'
COLS = tn.COLS
MUSIC_CATS = ('音樂類', '傳統音樂類')

RE_REGULAR = re.compile(r'(\d{3})年度(?:常態)?第(\d)期藝文補助(?:常態申請補助)?結果')
RE_INTL = re.compile(r'(\d{3})年度第(\d)期藝文補助「兩岸/國際文化交流」')
RE_TEAM = re.compile(r'(\d{3})年(?:度)?「?臺北市(?:年度|傑出)演藝團隊徵選與獎勵計畫」?徵選結果')


def announcements():
    """回傳 [(標題, 內文網址)]。列表的分頁到底以後會一直回傳同一批，沒有新的就停。"""
    out, seen = [], set()
    for p in range(1, 40):
        h = tn.get(LIST.format(p=p))
        new = 0
        for href, title in re.findall(r'<a[^>]+href="(News_Content\.aspx[^"]+)"[^>]*title="([^"]+)"', h):
            href = html.unescape(href)
            if href in seen:
                continue
            seen.add(href)
            new += 1
            title = re.sub(r'\s+', ' ', html.unescape(title)).strip()
            if RE_REGULAR.search(title) or RE_INTL.search(title) or RE_TEAM.search(title):
                out.append((title, BASE + href))
        print(f'  列表第 {p} 頁：{new} 則', flush=True)
        if not new:
            break
    return out


def attachments(h):
    """公告內文的附件：[(檔名, 網址)]，只留 PDF。"""
    out = []
    for href, text in re.findall(r'<a[^>]+href="(https://www-ws\.gov\.taipei/Download\.ashx[^"]+)"[^>]*>(.*?)</a>', h, re.S):
        text = re.sub(r'\s+', ' ', html.unescape(re.sub(r'<[^>]+>', '', text))).strip()
        if re.search(r'\bpdf\b', text, re.I):
            out.append((re.sub(r'\s*pdf\(.*$', '', text, flags=re.I), html.unescape(href)))
    return list(dict.fromkeys(out))


def body_text(h):
    t = re.sub(r'(?s)<(script|style).*?</\1>', '', h)
    return re.sub(r'\s+', ' ', html.unescape(re.sub(r'<[^>]+>', ' ', t)))


def fetch_pdf(name, url):
    path = os.path.join(OUT, 'raw', re.sub(r'[\\/:*?"<>|]', '_', name) + '.pdf')
    os.makedirs(os.path.dirname(path), exist_ok=True)
    if not os.path.exists(path):
        b = tn.get(url, binary=True)
        if not b.startswith(b'%PDF-'):
            return None
        with open(path, 'wb') as f:
            f.write(b)
    return path


def cell(c):
    return re.sub(r'\s+', '', c or '')


def money(s):
    s = cell(s).replace(',', '')
    return int(s) if re.fullmatch(r'\d+', s) else None


def header_index(cells, *keys, avoid=None):
    for i, c in enumerate(cells):
        if any(k in c for k in keys) and not (avoid and avoid in c):
            return i
    return None


def parse_regular(path):
    """常態藝文補助：[(類別, 子表（例如「110年度營運扶植」）, 申請者, 計畫名稱, 申請項目, 金額, 序號)]。"""
    import pdfplumber
    rows, cat, sub, hdr = [], None, '', None
    with pdfplumber.open(path) as pdf:
        for page in pdf.pages:
            if '目錄' in re.sub(r'\s+', '', page.extract_text() or '')[:20]:
                continue
            # 標題要看每個表格上方的文字：同一頁可能先接續上一類的表，再開始下一類（或「營運扶植」子表）
            top = 0
            for tb in page.find_tables():
                # 標題常被畫在表格的前幾列裡：看到表頭列（有「申請者」）為止；接續的表沒有表頭，看到表格上緣為止
                data = tb.extract()
                h = next((i for i, r in enumerate(data) if any('申請者' in cell(c) or '申請單位' in cell(c) for c in r)), None)
                stop = tb.rows[h].bbox[1] if h is not None else tb.bbox[1]
                above = re.sub(r'\s+', '', page.crop((0, top, page.width, max(stop, top))).extract_text() or '')
                top = tb.bbox[3]
                # 「傳統音樂類」補助結果一覽表、「無形文化資產類（含民俗技藝）」…、「傳統音樂類」110年度營運扶植補助結果一覽表
                m = re.search(r'「([^」]+)」([^「」]{0,20}?)補助結果一覽表', above)
                if m:
                    cat, sub = re.sub(r'[（(].*?[）)]', '', m.group(1)), m.group(2)
                # 表頭只印在每個類別的第一頁，接續頁沿用前一頁的欄位位置
                for raw in data:
                    cells = [cell(c) for c in raw]
                    who = header_index(cells, '申請者', '申請單位')
                    amt = header_index(cells, '補助金額', '核定金額')
                    if who is not None and amt is not None:
                        hdr = {'who': who, 'amt': amt, 'what': header_index(cells, '計畫名稱', '計劃名稱'),
                               'item': header_index(cells, '申請', avoid='申請者')}
                        # 「申請金額」「申請項目」都以「申請」開頭：項目欄是沒有「金額」的那一個
                        if hdr['item'] is not None and '金額' in cells[hdr['item']]:
                            hdr['item'] = next((i for i, c in enumerate(cells)
                                                if c.startswith('申請') and '者' not in c and '金額' not in c), None)
                        continue
                    if not hdr or len(cells) <= max(hdr['who'], hdr['amt']):
                        continue
                    a = money(cells[hdr['amt']])
                    if a is None or not cells[hdr['who']]:
                        continue
                    rows.append((cat or '', sub, cells[hdr['who']],
                                 cells[hdr['what']] if hdr['what'] is not None else '',
                                 cells[hdr['item']] if hdr['item'] is not None and hdr['item'] < len(cells) else '', a,
                                 int(cells[0]) if re.fullmatch(r'\d{1,3}', cells[0]) else None))
    return rows


def seq_check(rows):
    """每個類別（子表）的序號應該是 1..N 連號：抽到的筆數和最大序號不同，代表漏抽或混進別的類別。"""
    groups = {}
    for r in rows:
        groups.setdefault((r[0], r[1]), []).append(r[6])
    bad = []
    for (cat, sub), seqs in groups.items():
        nums = [x for x in seqs if x is not None]
        if not nums or sorted(nums) != list(range(1, len(seqs) + 1)):
            bad.append(f"{cat}{sub}：{len(seqs)} 筆，序號 {min(nums, default=0)}–{max(nums, default=0)}")
    return bad


def parse_intl(path):
    """兩岸/國際文化交流：[(類型, 申請者, 計畫名稱, 交流國家, 金額)]。"""
    import pdfplumber
    rows, hdr = [], None
    with pdfplumber.open(path) as pdf:
        for page in pdf.pages:
            for table in page.extract_tables():
                for raw in table:
                    cells = [cell(c) for c in raw]
                    who = header_index(cells, '申請者', '申請單位')
                    amt = header_index(cells, '補助金額', '核定金額')
                    if who is not None and amt is not None:
                        hdr = {'who': who, 'amt': amt, 'what': header_index(cells, '計畫名稱', '計劃名稱'),
                               'type': header_index(cells, '類型', '類別'), 'where': header_index(cells, '國家', '地區')}
                        continue
                    if not hdr or len(cells) <= max(hdr['who'], hdr['amt']):
                        continue
                    a = money(cells[hdr['amt']])
                    if a is None or not cells[hdr['who']]:
                        continue
                    g = lambda k: cells[hdr[k]] if hdr[k] is not None and hdr[k] < len(cells) else ''  # noqa: E731
                    rows.append((g('type'), cells[hdr['who']], g('what'), g('where'), a))
    return rows


def parse_team_list(path):
    """歷年演藝團隊獲選名單：{(年度, 團隊): 組別}。表格是「年度 團隊 組別」左右兩欄並排。"""
    import pdfplumber
    out = {}
    with pdfplumber.open(path) as pdf:
        for page in pdf.pages:
            for line in (page.extract_text() or '').split('\n'):
                for y, team, group in re.findall(r'(\d{2,3})\s+(.+?)\s+(音樂|舞蹈|現代戲劇|傳統戲曲|戲劇|戲曲|其他)(?=\s|$)', line):
                    out[(y, re.sub(r'\s+', '', team))] = group
    return out


def norm_team(s):
    return re.sub(r'[\s「」『』]', '', s)


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument('--delay', type=float, default=1.5)
    ap.add_argument('--dump', action='store_true')
    a = ap.parse_args()
    tn.DELAY = a.delay

    docs = announcements()
    print(f'臺北市文化局：{len(docs)} 則補助結果公告', flush=True)
    out, report, teams, team_groups = [], [], [], {}
    for title, url in docs:
        h = tn.get(url)
        atts = attachments(h)
        m_reg, m_intl, m_team = RE_REGULAR.search(title), RE_INTL.search(title), RE_TEAM.search(title)
        if m_team:
            # 「台北打擊樂團」新臺幣 75萬元
            year = m_team.group(1)
            found = re.findall(r'「([^」]+)」\s*新[臺台]幣\s*([\d.]+)\s*萬元', body_text(h))
            teams += [(year, norm_team(t), int(round(float(v) * 10000)), title, url) for t, v in found]
            report.append({'title': title, 'file': url, 'rows': len(found), 'music': '', 'note': '內文的獲選團隊與金額'})
            # 歷年名單每年都附一份，只要最新的一份
            if atts and not team_groups:
                p = fetch_pdf(f'{year}-演藝團隊-{atts[0][0]}', atts[0][1])
                team_groups = parse_team_list(p) if p else {}
                report.append({'title': atts[0][0], 'file': atts[0][1], 'rows': len(team_groups), 'music': '',
                               'note': '歷年獲選名單（組別）'})
            continue
        if not atts:
            report.append({'title': title, 'file': url, 'rows': 0, 'music': 0, 'note': '沒有 PDF 附件'})
            continue
        m = m_reg or m_intl
        year, period = m.group(1), m.group(2)
        for name, aurl in atts:
            path = fetch_pdf(f'{title}-{name}', aurl)
            if not path:
                report.append({'title': f'{title}／{name}', 'file': aurl, 'rows': 0, 'music': 0, 'note': '下載到的不是 PDF'})
                continue
            try:
                rows = parse_regular(path) if m_reg else parse_intl(path)
            except Exception as e:
                report.append({'title': f'{title}／{name}', 'file': aurl, 'rows': 0, 'music': 0, 'note': f'解析失敗 {e}'})
                continue
            if m_reg:
                music = [r for r in rows if r[0] in MUSIC_CATS]
                cats = sorted({r[0] for r in rows})
                bad = seq_check(music)
                note = ('序號不連續：' + '；'.join(bad) + '。' if bad else '音樂類序號連續。') + \
                    ('類別：' + '、'.join(cats) if cats else '沒有可讀的表格')
                for cat, sub, who, what, item, amt, _ in music:
                    out.append({'funder': FUNDER, 'funderUnit': '', 'year': year, 'round': f'第{period}期',
                                'program': f'藝文補助（常態）－{cat}', 'basis': '臺北市政府文化局藝文補助申請須知',
                                'applicant': who, 'caseName': what, 'amount': amt,
                                'note': '；'.join(x for x in (sub, item) if x),
                                'matchedBy': 'category', 'announcement': title, 'sourceUrl': aurl})
            else:
                music = [r for r in rows if '音樂' in r[0]]
                note = '' if rows else '沒有可讀的表格'
                for typ, who, what, where, amt in music:
                    out.append({'funder': FUNDER, 'funderUnit': '', 'year': year, 'round': f'第{period}期',
                                'program': '藝文補助（兩岸／國際文化交流）', 'basis': '臺北市政府文化局藝文補助申請須知',
                                'applicant': who, 'caseName': what, 'amount': amt, 'note': where,
                                'matchedBy': 'category', 'announcement': title, 'sourceUrl': aurl})
            report.append({'title': f'{title}／{name}', 'file': aurl, 'rows': len(rows), 'music': len(music), 'note': note})
            print(f'{title}：{len(rows)} 筆，音樂 {len(music)} 筆', flush=True)
            if a.dump:
                for r in rows:
                    print('   ', r)

    # 年度演藝團隊：內文的團隊和金額，對歷年名單的組別
    n_team = 0
    for year, team, amt, title, url in teams:
        group = team_groups.get((year, team))
        if group is None:
            print(f'  演藝團隊 {year} {team} 在歷年名單裡找不到組別', flush=True)
            continue
        if group != '音樂':
            continue
        n_team += 1
        out.append({'funder': FUNDER, 'funderUnit': '', 'year': year, 'round': '',
                    'program': '年度演藝團隊（音樂組）', 'basis': '臺北市年度演藝團隊徵選與獎勵計畫',
                    'applicant': team, 'caseName': f'{year}年臺北市年度演藝團隊', 'amount': amt, 'note': '',
                    'matchedBy': 'category', 'announcement': title, 'sourceUrl': url})
    print(f'年度演藝團隊：{len(teams)} 團，音樂組 {n_team} 團')

    out.sort(key=lambda r: (-int(r['year']), r['round'], r['program'], -r['amount']))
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
