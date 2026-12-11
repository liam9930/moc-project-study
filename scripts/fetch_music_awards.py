"""從中文維基百科抓金曲獎（流行音樂作品類）與金音創作獎的入圍、得獎名單，輸出 data/music_awards/nominees.csv。

    python3 scripts/fetch_music_awards.py            # 有快取就用快取
    python3 scripts/fetch_music_awards.py --refresh  # 重新下載

範圍對齊補助資料的 107–115 年：金曲獎第 29–37 屆（屆數 + 78 = 民國年），
金音創作獎第 9–17 屆（屆數 + 98 = 民國年）。要延伸就改 EDITIONS。

原始 wikitext 存在 data/raw/music_awards/（不進版控）。只解析頁面裡「入圍暨得獎名單」一節：
三級標題當「組別」（金曲的演唱類【出版獎】、金音的類型音樂獎項…），四級標題當「獎項」。
表格依表頭對欄位：第一欄是得獎標記（黃色圓點圖），「入圍者／入圍專輯」當 nominee，
「入圍作品」當 work，其他欄（演唱、演奏者、收錄專輯、作曲…）併進 credits；
報名單位與頒獎嘉賓不收，避免比對時把唱片公司或頒獎人當成入圍者。
"""
import argparse, csv, json, re, time, urllib.parse, urllib.request
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
RAW = ROOT / 'data/raw/music_awards'
OUT = ROOT / 'data/music_awards/nominees.csv'

EDITIONS = {
    '金曲獎': (range(29, 38), 78, '第{}屆金曲獎'),
    '金音創作獎': (range(9, 18), 98, '第{}屆金音創作獎'),
}
API = 'https://zh.wikipedia.org/w/api.php'
DELAY = 1.5
SKIP_COLS = re.compile(r'報名單位|頒獎|發行')


def fetch(title: str, path: Path, refresh: bool) -> str:
    if path.exists() and not refresh:
        return json.loads(path.read_text())['parse']['wikitext']
    q = urllib.parse.urlencode({'action': 'parse', 'page': title, 'prop': 'wikitext',
                                'format': 'json', 'formatversion': 2, 'redirects': 1})
    req = urllib.request.Request(f'{API}?{q}', headers={'User-Agent': 'moc-project-study/1.0 (research script)'})
    with urllib.request.urlopen(req, timeout=30) as r:
        body = r.read().decode()
    time.sleep(DELAY)
    data = json.loads(body)
    if 'parse' not in data:
        raise SystemExit(f'{title}：維基百科沒有這頁（{data.get("error", {}).get("info")}）')
    path.parent.mkdir(parents=True, exist_ok=True)
    path.write_text(body)
    return data['parse']['wikitext']


def clean(s: str) -> str:
    s = re.sub(r'\[\[(?:File|檔案|Image):[^\]]*\]\]', '', s)
    s = re.sub(r'<ref[^>]*/>|<ref[^>]*>.*?</ref>', '', s, flags=re.S)
    s = re.sub(r'\{\{(?:small|nowrap)\|([^{}]*)\}\}', r'\1', s)
    s = re.sub(r'\{\{(?:link-en|link-ja|tsl|le|lang)\|(?:[a-z-]+\|)?([^{}|]*)[^{}]*\}\}', r'\1', s)
    s = re.sub(r'\{\{[^{}]*\}\}', '', s)
    s = re.sub(r'\[\[(?:[^\]|]*\|)?([^\]]*)\]\]', r'\1', s)
    s = re.sub(r'-\{(?:[^}]*?:)?([^}]*)\}-', r'\1', s)
    s = re.sub(r'<br\s*/?>', '、', s)
    s = re.sub(r'<[^>]+>', '', s)
    s = s.replace("'''", '').replace("''", '')
    return re.sub(r'\s+', ' ', s).strip(' 、|')


def strip_attr(cell: str) -> str:
    """去掉 `style="..." |`、`rowspan=5 align=center|` 這類儲存格屬性。"""
    m = re.match(r'\s*((?:[a-z-]+\s*=\s*("[^"]*"|[^\s|]+)\s*)+)\|(?!\|)(.*)', cell, re.S)
    return m.group(3) if m else cell


def parse(wikitext: str):
    m = re.search(r'(?m)^==\s*入圍暨得獎名單\s*==\s*$', wikitext)
    if not m:
        return
    sec = wikitext[m.start():]
    j = re.search(r'(?m)^==[^=]', sec[1:])
    sec = sec[:j.start() + 1] if j else sec
    group = cat = ''
    for block in re.split(r'(?m)^(={3,4}[^=\n].*?={3,4})\s*$', sec):
        h = re.fullmatch(r'(={3,4})\s*(.+?)\s*={3,4}', block.strip())
        if h:
            if len(h.group(1)) == 3:
                group = cat = clean(h.group(2))
            else:
                cat = clean(h.group(2))
            continue
        for table in re.findall(r'\{\|.*?\n\|\}', block, re.S):
            header = None
            for r in re.split(r'\n\|-[^\n]*', table)[1:]:
                r = r.split('\n|}')[0].strip('\n')
                if r.startswith('!'):
                    header = [clean(strip_attr(h)) for h in r.lstrip('!').split('!!')]
                    continue
                if not r.startswith('|') or r.startswith('|}'):
                    continue
                cells = r[1:].split('||')
                win = bool(re.search(r'Golden\.svg|Golden.svg', cells[0], re.I))
                vals = [clean(strip_attr(c)) for c in cells[1:]]
                names = (header or [])[1:]
                rec = {'nominee': '', 'work': '', 'credits': []}
                for k, v in enumerate(vals):
                    col = names[k] if k < len(names) else ''
                    if not v or SKIP_COLS.search(col) or (k >= len(names) and 'rowspan' in cells[k + 1]):
                        continue
                    if k == 0:
                        rec['nominee'] = v
                    elif '作品' in col and not rec['work']:
                        rec['work'] = v
                    else:
                        rec['credits'].append(v)
                if rec['nominee']:
                    yield group, cat, win, rec


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument('--refresh', action='store_true')
    args = ap.parse_args()
    out = []
    for award, (eds, offset, fmt) in EDITIONS.items():
        for n in eds:
            title = fmt.format(n)
            w = fetch(title, RAW / f'{title}.json', args.refresh)
            rows = list(parse(w))
            wins = sum(1 for r in rows if r[2])
            print(f'{title}：{len(rows)} 列，得獎 {wins}')
            for group, cat, win, rec in rows:
                out.append({'award': award, 'edition': n, 'year': n + offset, 'group': group,
                            'category': cat, 'winner': 'Y' if win else '', 'nominee': rec['nominee'],
                            'work': rec['work'], 'credits': '；'.join(rec['credits'])})
    OUT.parent.mkdir(parents=True, exist_ok=True)
    with open(OUT, 'w', encoding='utf-8-sig', newline='') as f:
        w = csv.DictWriter(f, fieldnames=list(out[0]))
        w.writeheader()
        w.writerows(out)
    print(f'寫入 {OUT.relative_to(ROOT)}：{len(out)} 列')


if __name__ == '__main__':
    main()
