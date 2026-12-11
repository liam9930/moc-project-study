#!/usr/bin/env python3
"""文化部其他司處與附屬機關（藝發司、傳藝中心、人文司、交流司）的音樂補助。

先用 crawl-awards.mjs 抓各單位的公告（標題用 --match 先排除駐村、視覺藝術、文學、漫畫等），
這些公告混有大量非音樂的案子，這裡逐案挑出音樂相關的，寫成 data/funders/moc-<id>/grants.csv
（和其他補助單位同樣的欄位；網站遇到 grants.csv 就不會再把 awards.csv 整份當成音樂）。

  node crawl-awards.mjs --unit 53 --out data/funders/moc-53 --match '...'   # 指令見 README
  python3 scripts/build_moc_units.py

判斷方式：
- 傳藝中心的「傳統音樂」類別、族群音樂／原住民族音樂調查推廣專案：整類收（matchedBy=category）。
- 傳藝中心的「傳統戲劇」類別與戲曲專案（戲曲新作、外臺歌仔戲、戲曲復萌）：不收。
- 其他：案名或申請者有音樂字眼才收（matchedBy=keyword），字表沿用客委會的（scripts/crawl_hakka.py），
  另外加上傳統音樂的樂種、樂器、團名常見字。比對前先拿掉「歌仔戲」「歌劇團」（歌仔戲班的常見團名）等戲曲用字，
  以及團名、成語裡的字（見 STRIP）。戲曲團體或戲曲案（OPERA_RE）要有明確的音樂字眼（STRONG_RE）才收。
- 申請者與案名欄位填反的（107–108 年部分公告），依欄位內容對調回來（fix_swapped），note 會註明。
- 音樂劇照收（案名有「音樂」），網站上和其他案子一樣標成「關鍵字判定為音樂」。
每個單位另寫 report.csv：各公告共幾案、收了幾案。
"""
import csv
import os
import re
import sys
from collections import defaultdict

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import crawl_hakka as hk  # noqa: E402

UNITS = {
    '53': ('文化部', '藝術發展司'),
    '47': ('國立傳統藝術中心', ''),
    '35': ('文化部', '人文及出版司'),
    '37': ('文化部', '文化交流司'),
}
TRAD_RE = re.compile(r'南管|北管|絲竹|鑼鼓|十音|琵琶|揚琴|古箏|箏|笙|簫|樂府|樂坊|樂社|管絃|管弦|室內樂|爵士|'
                     r'打擊|嘻哈|饒舌|唱|重奏|合奏|Orchestra|BAND|Band|愛樂|音符|樂音|電聲|交響曲|單曲|EP錄音|杵音|聲音製造所|優人文化')
# 這些詞有音樂字眼但不是音樂：戲曲（歌仔戲班常叫「XX歌劇團」）、舞團、團名或成語裡的字
STRIP = ('歌仔戲', '歌仔', '歌劇團', '爵士芭蕾', '爵士舞', '嘻哈舞', '弦月', '九歌兒童', '鑼鼓喧天', '愛樂劇', '新世代交響曲', '九歌出版',
         '印度愛樂', '鼓仔燈', '詩詞歌賦')
# 戲曲（歌仔戲、布袋戲、京崑、亂彈、高甲戲等）：案名或團名是戲曲，又沒有明確的音樂字眼就不收
OPERA_RE = re.compile(r'歌仔戲|歌劇團|戲曲|布袋戲|掌中|皮影|傀儡|偶戲|木偶|京劇|崑曲|崑劇|豫劇|亂彈|大戲|高甲戲|黃梅戲|採茶戲|客家戲')
STRONG_RE = re.compile(r'音樂(?!劇)|樂團|演奏|樂器|唱片|專輯|合唱|作曲|詞曲')
OPERA_SUB = ('傳統戲劇', '戲曲', '人戲類', '偶戲類')
WHOLE_MUSIC_POINTS = ('族群音樂調查推廣', '原住民族音樂調查推廣')
SKIP_POINTS = ('戲曲新作', '外臺歌仔戲', '歌仔戲旗艦')
# 107–108 年的部分公告，網站上申請者和案名兩欄填反了：申請者欄像案名、案名欄像單位或人名時對調
CASE_LIKE = re.compile(r'計畫|計劃|《|「|年度|音樂會|巡演|演出|專輯|製作|推廣|交流|節')
ORG_LIKE = re.compile(r'團|會|社|坊|集|工作室|公司|基金會|協會|學堂|劇場|藝術$|^[\u4e00-\u9fff]{2,4}$')


def fix_swapped(applicant, case):
    if CASE_LIKE.search(applicant) and case and not CASE_LIKE.search(case) and len(case) <= 25 and ORG_LIKE.search(case):
        return case, applicant, True
    return applicant, case, False


def music_text(applicant, case):
    t = case + ' ' + applicant
    for w in hk.NOT_MUSIC_WORDS + hk.EXTRA_NOT + STRIP:
        t = t.replace(w, '')
    return t


def is_music_kw(applicant, case):
    if hk.NOT_MUSIC_RE.search(case):
        return False
    t = music_text(applicant, case)
    if OPERA_RE.search(applicant + ' ' + case) and not STRONG_RE.search(t):
        return False
    return bool(hk.MUSIC_RE.search(t) or hk.EXTRA_WHAT_RE.search(t) or TRAD_RE.search(t))


def judge(unit, r):
    """回傳 matchedBy（category / keyword），不收回傳 None"""
    point, sub = r['pointName'], r['subType']
    if unit == '47':
        if any(p in point for p in WHOLE_MUSIC_POINTS) or '傳統音樂' in sub:
            return 'category'
        if any(p in point for p in SKIP_POINTS) or any(s in sub for s in OPERA_SUB):
            return None
    return 'keyword' if is_music_kw(r['applicant'], r['caseName']) else None


def program_of(r):
    t = re.sub(r'^\d+年(度)?', '', r['pointName'] or r['title'])
    t = re.sub(r'[「」『』]', '', t)
    t = re.sub(r'(作業要點|補助要點|處理要點|申請須知|徵件簡章|簡章|要點|補助案|獲補助名單|補助名單).*$', '', t)
    t = t.replace('文化部', '').replace('國立傳統藝術中心', '').strip()
    return t or r['title']


def main():
    root = os.path.join(os.path.dirname(os.path.abspath(__file__)), '..', 'data', 'funders')
    for unit, (funder, funder_unit) in UNITS.items():
        d = os.path.join(root, f'moc-{unit}')
        src = os.path.join(d, 'awards.csv')
        if not os.path.exists(src):
            print(f'moc-{unit}：沒有 awards.csv，先跑 crawl-awards.mjs')
            continue
        with open(src, newline='', encoding='utf-8-sig') as f:
            rows = list(csv.DictReader(f))
        out, stat = [], defaultdict(lambda: [0, 0])
        for r in rows:
            r['applicant'], r['caseName'], swapped = fix_swapped(r['applicant'], r['caseName'])
            key = (r['publishDate'], r['title'])
            stat[key][0] += 1
            by = judge(unit, r)
            if not by:
                continue
            stat[key][1] += 1
            m = re.match(r'(\d{2,3})年', r['title']) or re.match(r'(\d{2,3})/', r['publishDate'])
            note = '；'.join(x for x in (r['subType'], r['note'], '原網站申請者與案名欄位對調，已更正' if swapped else '') if x)
            out.append({'funder': funder, 'funderUnit': funder_unit, 'year': m.group(1) if m else '', 'round': '',
                        'program': program_of(r), 'basis': r['pointName'].strip(), 'applicant': r['applicant'],
                        'caseName': r['caseName'], 'amount': r['amount'], 'note': note, 'matchedBy': by,
                        'announcement': r['title'], 'sourceUrl': ''})
        with open(os.path.join(d, 'grants.csv'), 'w', newline='', encoding='utf-8-sig') as f:
            w = csv.DictWriter(f, hk.COLS, quoting=csv.QUOTE_ALL)
            w.writeheader()
            w.writerows(out)
        with open(os.path.join(d, 'report.csv'), 'w', newline='', encoding='utf-8-sig') as f:
            w = csv.writer(f, quoting=csv.QUOTE_ALL)
            w.writerow(['publishDate', 'title', 'rows', 'music'])
            for (date, title), (n, k) in stat.items():
                w.writerow([date, title, n, k])
        total = sum(int(r['amount'] or 0) for r in out)
        print(f'moc-{unit} {funder}{funder_unit}：{len(rows)} 案中收 {len(out)} 案，合計 {total:,} 元')


if __name__ == '__main__':
    main()
