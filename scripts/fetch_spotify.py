"""受補助藝人 × Spotify：找出每組藝人在 Spotify 上的藝人頁，以及「受補助的那張作品」對應的專輯／單曲。

網站的播放器要播受補助的作品；對不到作品時退回藝人頁（播熱門歌），連藝人都對不到就維持另開搜尋。

輸出：data/listen/spotify_map.csv，一組藝人一列：
  artist            網站上的藝人名稱（site/data/artists.json）
  spotifyArtistId   Spotify 藝人 id（對不到留空）
  spotifyArtistName Spotify 上的名稱，人工檢查用
  artistConfidence  high：名稱完全相同；medium：去掉空白、標點、大小寫後相同；low：只是像；none：沒找到
  work              受補助的作品名稱（取最新一筆有作品名的補助）
  workYear          那筆補助的年度（民國）
  albumId           對到的專輯／單曲 id
  albumName         Spotify 上的專輯名稱，人工檢查用
  albumConfidence   high：名稱相同；medium：一方包含另一方或非常像；low：有點像；none：沒對到
  uri               網站要播的：對到作品就是 spotify:album:…，否則 spotify:artist:…，都沒有留空

build_site_data.py 之後只收 high 與 medium；low 要人工看過，確認後把 confidence 改成 high 即可（重跑會保留人工改過的列，見 --refresh）。

需要 Spotify for Developers 的 app（Client Credentials，不需要使用者登入）：
  export SPOTIFY_CLIENT_ID=…  SPOTIFY_CLIENT_SECRET=…
  python3 scripts/fetch_spotify.py              # 只查還沒查過的藝人
  python3 scripts/fetch_spotify.py --refresh    # 全部重查（人工標過 manual 的列仍保留）
  python3 scripts/fetch_spotify.py --limit 20   # 先試 20 組

API 回應快取在 data/raw/spotify/（不進版控）。請求間隔預設 300ms，遇到 429 依 Retry-After 等待。
"""
import argparse, base64, csv, difflib, hashlib, json, os, re, sys, time, urllib.error, urllib.parse, urllib.request
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
ARTISTS = ROOT / 'site' / 'data' / 'artists.json'
GRANTS = ROOT / 'site' / 'data' / 'grants.json'
OUT = ROOT / 'data' / 'listen' / 'spotify_map.csv'
CACHE = ROOT / 'data' / 'raw' / 'spotify'
COLS = ['artist', 'spotifyArtistId', 'spotifyArtistName', 'artistConfidence', 'work', 'workYear',
        'albumId', 'albumName', 'albumConfidence', 'uri', 'note']


def norm(s):
    return re.sub(r'[\s　「」《》〈〉()（）\[\]【】\-_.,，、:：!！?？\'"’&＆/]', '', (s or '')).lower()


class Spotify:
    def __init__(self, cid, secret, delay):
        self.cid, self.secret, self.delay = cid, secret, delay
        self.token, self.expires = None, 0
        CACHE.mkdir(parents=True, exist_ok=True)

    def _auth(self):
        if self.token and time.time() < self.expires - 60:
            return
        req = urllib.request.Request(
            'https://accounts.spotify.com/api/token',
            data=b'grant_type=client_credentials',
            headers={'Authorization': 'Basic ' + base64.b64encode(f'{self.cid}:{self.secret}'.encode()).decode(),
                     'Content-Type': 'application/x-www-form-urlencoded'})
        with urllib.request.urlopen(req) as r:
            d = json.load(r)
        self.token, self.expires = d['access_token'], time.time() + d['expires_in']

    def get(self, path, **params):
        url = f'https://api.spotify.com/v1/{path}?' + urllib.parse.urlencode(params)
        cache = CACHE / (hashlib.sha1(url.encode()).hexdigest() + '.json')
        if cache.exists():
            return json.loads(cache.read_text(encoding='utf-8'))
        for _ in range(5):
            self._auth()
            time.sleep(self.delay)
            try:
                with urllib.request.urlopen(urllib.request.Request(url, headers={'Authorization': f'Bearer {self.token}'})) as r:
                    d = json.load(r)
                cache.write_text(json.dumps(d, ensure_ascii=False), encoding='utf-8')
                return d
            except urllib.error.HTTPError as e:
                if e.code == 429:
                    wait = int(e.headers.get('Retry-After', '5'))
                    print(f'  429，等 {wait} 秒', file=sys.stderr)
                    time.sleep(wait + 1)
                elif e.code == 401:
                    self.token = None
                else:
                    raise
        raise RuntimeError(f'一直失敗：{url}')


def similar(a, b):
    a, b = norm(a), norm(b)
    if not a or not b:
        return 0.0
    if a == b:
        return 1.0
    if len(a) >= 2 and len(b) >= 2 and (a in b or b in a):
        return 0.9
    return difflib.SequenceMatcher(None, a, b).ratio()


def find_artist(sp, name):
    items = sp.get('search', q=name, type='artist', market='TW', limit=10)['artists']['items']
    best, conf = None, 'none'
    for it in items:
        if it['name'] == name:
            return it, 'high'
        if norm(it['name']) == norm(name) and conf != 'medium':
            best, conf = it, 'medium'
    if best:
        return best, conf
    # 中英並列的名稱（例如「淺堤 Shallow Levée」）：Spotify 可能只用其中一半
    for it in items:
        if similar(it['name'], name) >= 0.9:
            return it, 'low'
    return None, 'none'


def artist_albums(sp, aid):
    out, offset = [], 0
    while True:
        d = sp.get(f'artists/{aid}/albums', include_groups='album,single,compilation', market='TW', limit=50, offset=offset)
        out += d['items']
        if not d.get('next'):
            return out
        offset += 50


def find_album(albums, work):
    scored = sorted(((similar(a['name'], work), a) for a in albums), key=lambda x: -x[0])
    if not scored or scored[0][0] < 0.6:
        return None, 'none'
    s, a = scored[0]
    return a, 'high' if s == 1.0 else 'medium' if s >= 0.85 else 'low'


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument('--refresh', action='store_true', help='全部重查（note 欄寫了 manual 的列保留）')
    ap.add_argument('--limit', type=int, default=0, help='只查前幾組（依補助總額排序）')
    ap.add_argument('--delay', type=int, default=300, help='請求間隔（毫秒）')
    args = ap.parse_args()

    cid, secret = os.environ.get('SPOTIFY_CLIENT_ID'), os.environ.get('SPOTIFY_CLIENT_SECRET')
    if not cid or not secret:
        sys.exit('請先設定環境變數 SPOTIFY_CLIENT_ID 與 SPOTIFY_CLIENT_SECRET')
    sp = Spotify(cid, secret, args.delay / 1000)

    grants = json.load(open(GRANTS, encoding='utf-8'))
    artists = json.load(open(ARTISTS, encoding='utf-8'))  # 已依補助總額排序
    old = {r['artist']: r for r in csv.DictReader(open(OUT, encoding='utf-8-sig'))} if OUT.exists() else {}

    rows, todo = [], artists[: args.limit] if args.limit else artists
    for n, a in enumerate(todo, 1):
        name = a['name']
        prev = old.get(name)
        if prev and ('manual' in prev.get('note', '') or not args.refresh):
            rows.append(prev)
            continue
        # 最新一筆有作品名稱的補助
        works = sorted((grants[i] for i in a['grants'] if grants[i]['work']), key=lambda g: -(g['year'] or 0))
        work = works[0] if works else None
        row = dict.fromkeys(COLS, '')
        row.update(artist=name, work=work['work'] if work else '', workYear=work['year'] if work else '')

        it, conf = find_artist(sp, name)
        row['artistConfidence'] = conf
        if it:
            row.update(spotifyArtistId=it['id'], spotifyArtistName=it['name'])
            if work:
                albums = artist_albums(sp, it['id'])
                # 最新一筆對不到就往前找其他受補助作品
                for w in works:
                    al, aconf = find_album(albums, w['work'])
                    if al:
                        row.update(work=w['work'], workYear=w['year'], albumId=al['id'], albumName=al['name'], albumConfidence=aconf)
                        break
                else:
                    row['albumConfidence'] = 'none'
        ok_album = row['albumConfidence'] in ('high', 'medium') and row['artistConfidence'] in ('high', 'medium')
        ok_artist = row['artistConfidence'] in ('high', 'medium')
        row['uri'] = f"spotify:album:{row['albumId']}" if ok_album else f"spotify:artist:{row['spotifyArtistId']}" if ok_artist else ''
        rows.append(row)
        print(f"[{n}/{len(todo)}] {name}：藝人 {conf}，作品 {row['albumConfidence'] or '—'} {row['albumName']}")

    # 沒查到的（--limit 時）保留舊結果
    seen = {r['artist'] for r in rows}
    rows += [r for k, r in old.items() if k not in seen]
    OUT.parent.mkdir(parents=True, exist_ok=True)
    with open(OUT, 'w', encoding='utf-8-sig', newline='') as f:
        w = csv.DictWriter(f, COLS, extrasaction='ignore')
        w.writeheader()
        w.writerows(rows)

    c = lambda k, v: sum(1 for r in rows if r[k] == v)
    print(f'\n{len(rows)} 組 → {OUT.relative_to(ROOT)}')
    print(f"藝人：high {c('artistConfidence', 'high')}、medium {c('artistConfidence', 'medium')}、low {c('artistConfidence', 'low')}、none {c('artistConfidence', 'none')}")
    print(f"作品：high {c('albumConfidence', 'high')}、medium {c('albumConfidence', 'medium')}、low {c('albumConfidence', 'low')}")
    print(f"網站能直接播：{sum(1 for r in rows if r['uri'])} 組（其中播受補助作品 {sum(1 for r in rows if r['uri'].startswith('spotify:album'))} 組）")


if __name__ == '__main__':
    main()
