#!/usr/bin/env node
// 抓各場館的演出資料，每天跑一次並累積。Node 18+，不需要安裝套件。
//
//   node crawl-shows.mjs            抓 venues.json 裡的場館
//   node crawl-shows.mjs --debug    另存 iNDIEVOX 原始 HTML 到 data/raw-shows/，方便調整解析
//   node crawl-shows.mjs --delay 2000
//   node crawl-shows.mjs --only culture   只抓文化部藝文活動（並重新標記受補助藝人）
//
// 輸出：
//   data/shows.json  以演出網址為 key 的累積資料（含 firstSeen / lastSeen）
//   data/shows.csv   同一份資料的表格版
//
// KKTIX：https://<子網域>.kktix.cc/events.json（帳號的公開 JSON，含過去場次，最多約 100 筆）
//   - 場館帳號（venues.json 的 kktix）全部收
//   - 主辦單位帳號（organizers.json）與全站最新活動：只收地址或場地名稱對得上 venues.json 的演出
// iNDIEVOX：https://www.indievox.com/partner/search/<場館名>（只有近期場次，所以要每天抓才能累積）
// 文化部藝文活動（音樂類）：全國藝文活動資訊系統的開放資料，國家音樂廳、衛武營等場館的節目多在這裡，
//   票大多在 OPENTIX 賣。只收標題或演出單位對得上受補助藝人的；場館座標資料裡就有，另存 data/culture_venues.json

import { readFile, writeFile, mkdir } from 'node:fs/promises';
import { existsSync, readFileSync } from 'node:fs';
import { pathToFileURL } from 'node:url';

const args = process.argv.slice(2);
const DEBUG = args.includes('--debug');
const DELAY = Number(args[args.indexOf('--delay') + 1]) || 1500;
const ONLY = args.includes('--only') ? args[args.indexOf('--only') + 1] : null;
const UA = 'Mozilla/5.0 (music-map research crawler; contact: weitzai)';
const DATA = 'data';
const today = new Date().toLocaleDateString('sv-SE', { timeZone: 'Asia/Taipei' });

const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

async function get(url) {
  for (let i = 0; i < 3; i++) {
    try {
      const res = await fetch(url, { headers: { 'User-Agent': UA, 'Accept-Language': 'zh-TW' } });
      if (res.status === 404) return null;
      if (!res.ok) throw new Error(`HTTP ${res.status}`);
      return await res.text();
    } catch (e) {
      if (i === 2) { console.warn(`  ✗ ${url}: ${e.message}`); return null; }
      await sleep(2000 * (i + 1));
    }
  }
}

const COUNTY = /(臺北市|台北市|新北市|桃園市|臺中市|台中市|臺南市|台南市|高雄市|基隆市|新竹市|新竹縣|苗栗縣|彰化縣|南投縣|雲林縣|嘉義市|嘉義縣|屏東縣|宜蘭縣|花蓮縣|臺東縣|台東縣|澎湖縣|金門縣|連江縣)/;
// 地址沒寫縣市（文化部藝文活動常見「鳳山區三多一路1號」）時，用行政區推回去；同名的區（東區、中正區⋯⋯）不推
const DISTRICT = (() => {
  const t = JSON.parse(readFileSync('data/districts.json', 'utf8'));
  const seen = new Map();
  for (const [c, ds] of Object.entries(t)) if (Array.isArray(ds)) for (const d of ds) seen.set(d, seen.has(d) ? null : c);
  return seen;
})();
const fromDistrict = (s) => {
  const d = (s || '').replace(/^\s*\d{3,6}\s*/, '').match(/^([^\d\s]{1,3}區)/)?.[1];
  return (d && DISTRICT.get(d)) || '';
};
const county = (s) => (s?.match(COUNTY)?.[1] || '').replace(/^台/, '臺') || fromDistrict(s);

const stripTags = (h) => h.replace(/<script[\s\S]*?<\/script>|<style[\s\S]*?<\/style>/gi, ' ')
  .replace(/<[^>]+>/g, ' ').replace(/&nbsp;/g, ' ').replace(/&amp;/g, '&')
  .replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/&quot;/g, '"').replace(/&#39;/g, "'")
  .replace(/\s+/g, ' ').trim();

// ---------- KKTIX ----------
// content 的格式："時間：2026/12/12 20:00(+0800)~21:30\n地點：場館名 / 地址"
function parseKktixContent(content = '') {
  const time = content.match(/時間：([^\n]*)/)?.[1]?.trim() || '';
  const place = content.match(/地點：([^\n]*)/)?.[1]?.trim() || '';
  const [placeName, ...rest] = place.split(' / ');
  return { time, placeName: placeName?.trim() || '', address: rest.join(' / ').trim() };
}

// ---------- 用地址與場地名稱對回場館 ----------
const norm = (s = '') => s.replace(/台/g, '臺').replace(/[\s　()（）・·\-]/g, '').replace(/^\d{3,6}/, '').toLowerCase();

function makeMatcher(venues) {
  // 先比別名（長的優先，避免「Legacy」對到錯的館），再比地址
  const byAlias = venues.flatMap((v) => (v.aliases || [v.name]).map((a) => [norm(a), v]))
    .filter(([a]) => a.length >= 2).sort((a, b) => b[0].length - a[0].length);
  const byAddr = venues.filter((v) => v.address).map((v) => [norm(v.address), v]);
  return (placeName = '', address = '') => {
    const p = norm(placeName), a = norm(address);
    for (const [alias, v] of byAlias) if (p.includes(alias)) return v;
    for (const [addr, v] of byAddr) if (a.includes(addr) || p.includes(addr)) return v;
    return null;
  };
}

const kktixSlug = (url = '') => url.match(/^https?:\/\/([\w-]+)\.kktix\.cc\//)?.[1] || '';

// 每個 KKTIX 帳號抓了什麼，寫進 data/feeds_report.csv，用來確認候選帳號存不存在
const feedReport = [];
async function fetchKktixFeed(url, slug = kktixSlug(url) || url) {
  const raw = await get(url);
  const rep = { slug, title: '', entries: 0, kept: 0, status: raw ? 'ok' : '抓不到或不存在' };
  feedReport.push(rep);
  if (!raw) return Object.assign([], { rep });
  try {
    const json = JSON.parse(raw);
    rep.title = (json.title || '').replace(/ 近期公開活動 - KKTIX$/, '');
    rep.entries = (json.entry || []).length;
    return Object.assign(json.entry || [], { rep });
  } catch { rep.status = '不是 JSON'; console.warn(`  ✗ ${url}: 不是 JSON`); return Object.assign([], { rep }); }
}

// ---------- 受補助藝人 ----------
// data/awards/artist_aliases.json 由 scripts/build_artist_aliases.py 產生
async function loadArtistMatcher() {
  const p = `${DATA}/awards/artist_aliases.json`;
  if (!existsSync(p)) return () => [];
  const list = JSON.parse(await readFile(p, 'utf8'));
  const pats = list.flatMap(({ artist, aliases }) => aliases.map((a) => {
    const esc = a.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
    // 英文名前後不能接英數字，避免 Andr 對到 Andrew
    return [artist, /[A-Za-z]/.test(a) && !/[\u3400-\u9fff]/.test(a)
      ? new RegExp(`(^|[^A-Za-z0-9])${esc}(?![A-Za-z0-9])`, 'i')
      : new RegExp(esc)];
  }));
  return (text = '') => [...new Set(pats.filter(([, re]) => re.test(text)).map(([artist]) => artist))];
}

// venue 有值：場館自己的帳號，全部算這個館。venue 為 null：主辦單位帳號，只留對得上場館的。
function kktixToShows(entries, venue, match) {
  const out = [];
  if (entries.rep) entries.rep.kept = 0;
  for (const e of entries) {
    const c = parseKktixContent(e.content);
    const v = venue || match(c.placeName, c.address);
    if (!v) continue;
    if (entries.rep) entries.rep.kept++;
    out.push({
      id: e.url,
      source: 'kktix',
      venue: v.name,
      city: county(c.address) || v.city,
      start: (e.published || '').slice(0, 16).replace('T', ' '),
      title: (e.title || '').trim(),
      summary: (e.summary || '').replace(/\s+/g, ' ').trim().slice(0, 300),
      organizer: e.author?.name || '',
      placeName: c.placeName,
      address: c.address,
      url: e.url,
      organizerSlug: kktixSlug(e.url),
    });
  }
  return out;
}

// ---------- iNDIEVOX ----------
// 場館頁只列近期場次。先從頁面抓出每個 /activity/detail/<id> 連結，
// 再在連結附近找日期與標題；找不到標題就去詳情頁讀 og:title。
async function crawlIndievox(venue) {
  const url = `https://www.indievox.com/partner/search/${encodeURIComponent(venue.indievox)}`;
  const html = await get(url);
  if (!html) return [];
  if (DEBUG) {
    await mkdir(`${DATA}/raw-shows`, { recursive: true });
    await writeFile(`${DATA}/raw-shows/indievox_${venue.indievox.replace(/\W+/g, '_')}.html`, html);
  }
  const re = /href="((?:https:\/\/www\.indievox\.com)?\/activity\/detail\/([\w-]+))"/g;
  const seen = new Map();
  let m;
  while ((m = re.exec(html))) {
    const id = m[2];
    const window = stripTags(html.slice(m.index, m.index + 2000));
    const date = window.match(/(\d{4})\/(\d{2})\/(\d{2})(?:\s*\([^)]*\))?\s*(\d{1,2}:\d{2})?/);
    const prev = seen.get(id) || {};
    seen.set(id, {
      id,
      date: prev.date || (date ? `${date[1]}-${date[2]}-${date[3]}${date[4] ? ' ' + date[4] : ''}` : ''),
      text: prev.text || window.slice(0, 160),
    });
  }
  const shows = [];
  for (const { id, date } of seen.values()) {
    const detailUrl = `https://www.indievox.com/activity/detail/${id}`;
    await sleep(DELAY);
    const d = await get(detailUrl);
    const title = d ? (d.match(/<meta[^>]+property="og:title"[^>]+content="([^"]*)"/i)?.[1]
      || d.match(/<title>([^<]*)<\/title>/i)?.[1] || '').trim() : '';
    const desc = d ? (d.match(/<meta[^>]+property="og:description"[^>]+content="([^"]*)"/i)?.[1] || '') : '';
    shows.push({
      id: detailUrl,
      source: 'indievox',
      venue: venue.name,
      // 場館縣市未知時，從詳情頁文字找第一個縣市名
      city: venue.city || county(d ? stripTags(d) : ''),
      start: date,
      title: stripTags(title).replace(/\s*[|｜-]\s*iNDIEVOX.*$/i, ''),
      summary: stripTags(desc).slice(0, 300),
      organizer: '',
      placeName: venue.name,
      address: venue.address || '',
      url: detailUrl,
    });
  }
  return shows;
}

// ---------- 文化部藝文活動（音樂類） ----------
// 政府資料開放授權，每天更新。一個活動常有好幾個場次（巡演），每個場次各算一筆。
const CULTURE_URL = 'https://cloud.culture.tw/frontsite/trans/SearchShowAction.do?method=doFindTypeJ&category=1';
const flat = (v) => (Array.isArray(v) ? v.join(' ') : String(v || '')).replace(/[\[\]']/g, '').trim();

// 臺北清晨抓常只拿到十幾筆（平常三、四百筆），像是對方還在重建資料：太少就等 5 分鐘再抓，最多三次，留筆數最多的
const CULTURE_MIN = 100;
async function crawlCulture(match, matchArtists, places) {
  const rep = { slug: 'cloud.culture.tw', title: '文化部藝文活動（音樂類）', entries: 0, kept: 0, status: '抓不到' };
  feedReport.push(rep);
  let list = null;
  for (let i = 0; i < 3; i++) {
    if (i) await sleep(5 * 60 * 1000);
    const raw = await get(CULTURE_URL);
    let l = null;
    try { l = raw ? JSON.parse(raw) : null; } catch { rep.status = '不是 JSON'; }
    if (Array.isArray(l) && (!list || l.length > list.length)) list = l;
    console.log(`  文化部藝文活動第 ${i + 1} 次：${Array.isArray(l) ? l.length : 0} 筆`);
    if (list && list.length >= CULTURE_MIN) break;
  }
  if (!list) return [];
  rep.status = list.length >= CULTURE_MIN ? 'ok' : '筆數太少';
  rep.entries = list.length;
  const out = [];
  for (const e of list) {
    const units = [e.showUnit, flat(e.masterUnit), flat(e.subUnit), flat(e.otherUnit)].filter(Boolean).join(' ');
    if (!matchArtists(`${e.title} ${units}`).length) continue;
    rep.kept++;
    const sessions = e.showInfo || [];
    const base = e.webSales || e.sourceWebPromote
      || `https://cloud.culture.tw/frontsite/inquiry/eventInquiryAction.do?method=showEventDetail&uid=${e.UID}`;
    for (const s of sessions) {
      const start = (s.time || '').slice(0, 16).replace(/\//g, '-');
      // 同一個售票頁有好幾場時，網址加上場次時間，才不會被當成同一場
      const url = sessions.length > 1 ? `${base}#${start.replace(/\D/g, '')}` : base;
      const v = match(s.locationName, s.location);
      const venue = v?.name || (s.locationName || '').trim();
      if (!v && venue && Number(s.latitude) && Number(s.longitude)) {
        places[venue] = { name: venue, city: county(s.location), address: s.location || '', lat: Number(s.latitude), lng: Number(s.longitude) };
      }
      out.push({
        id: url,
        source: 'culture',
        venue,
        city: county(s.location) || v?.city || '',
        start,
        title: (e.title || '').trim(),
        // 演出單位放在簡介最前面，標記受補助藝人時才比得到
        summary: [units, (e.descriptionFilterHtml || '').replace(/\s+/g, ' ')].filter(Boolean).join('｜').slice(0, 300),
        organizer: flat(e.masterUnit),
        placeName: s.locationName || '',
        address: s.location || '',
        url,
      });
    }
  }
  return out;
}

// ---------- 累積與輸出 ----------
const CSV_COLS = ['start', 'city', 'venue', 'title', 'fundedArtists', 'organizer', 'organizerSlug', 'source', 'placeName', 'address', 'url', 'firstSeen', 'lastSeen', 'summary'];
const csvCell = (v) => {
  const s = String(v ?? '');
  return /[",\n]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s;
};

async function main() {
  const venues = JSON.parse(await readFile('venues.json', 'utf8'));
  await mkdir(DATA, { recursive: true });
  const dbPath = `${DATA}/shows.json`;
  const db = existsSync(dbPath) ? JSON.parse(await readFile(dbPath, 'utf8')) : {};

  const match = makeMatcher(venues);
  const orgPath = 'organizers.json';
  const orgs = existsSync(orgPath) ? JSON.parse(await readFile(orgPath, 'utf8')) : { seeds: [], discovered: [] };
  orgs.seeds ||= []; orgs.discovered ||= [];
  const venueSlugs = new Set(venues.map((v) => v.kktix).filter(Boolean));

  let added = 0, total = 0;
  const save = (list, label) => {
    for (const s of list) {
      const old = db[s.id];
      if (!old) added++;
      db[s.id] = { ...old, ...s, firstSeen: old?.firstSeen || today, lastSeen: today };
    }
    total += list.length;
    console.log(`${label}：${list.length} 筆`);
  };

  const matchArtists = await loadArtistMatcher();

  if (!ONLY) {
    // 1. 場館自己的帳號
    for (const v of venues) {
      if (v.kktix) save(kktixToShows(await fetchKktixFeed(`https://${v.kktix}.kktix.cc/events.json`), v, match), `${v.name}（KKTIX）`);
      if (v.indievox) save(await crawlIndievox(v), `${v.name}（iNDIEVOX）`);
      if (v.kktix || v.indievox) await sleep(DELAY);
  }

  // 2. KKTIX 全站最新活動：對得上場館的留下，並記住它的主辦單位
  const globalShows = kktixToShows(await fetchKktixFeed('https://kktix.com/events.json'), null, match);
  save(globalShows, 'KKTIX 全站最新');
  for (const s of globalShows) {
    const slug = s.organizerSlug;
    if (slug && !venueSlugs.has(slug) && !orgs.seeds.includes(slug) && !orgs.discovered.includes(slug)) {
      orgs.discovered.push(slug);
      console.log(`  ＋ 發現主辦單位 ${slug}（${s.organizer}）`);
    }
  }

  // 3. 主辦單位帳號：只留辦在已知場館的演出
  for (const slug of [...new Set([...orgs.seeds, ...orgs.discovered])]) {
    if (venueSlugs.has(slug)) continue;
    await sleep(DELAY);
    save(kktixToShows(await fetchKktixFeed(`https://${slug}.kktix.cc/events.json`), null, match), `主辦 ${slug}`);
  }
  await writeFile(orgPath, JSON.stringify(orgs, null, 2) + '\n');
  }

  // 4. 文化部藝文活動（音樂類）：對得上受補助藝人的場次
  if (!ONLY || ONLY === 'culture') {
    const placesPath = `${DATA}/culture_venues.json`;
    const places = Object.fromEntries((existsSync(placesPath) ? JSON.parse(await readFile(placesPath, 'utf8')) : []).map((p) => [p.name, p]));
    save(await crawlCulture(match, matchArtists, places), '文化部藝文活動（音樂類）');
    const sorted = Object.values(places).sort((a, b) => a.name.localeCompare(b.name, 'zh-TW'));
    await writeFile(placesPath, '[\n' + sorted.map((p) => '  ' + JSON.stringify(p)).join(',\n') + '\n]\n');
  }

  // 舊資料城市空著的，用地址再推一次（行政區對照表 data/districts.json 補上之後，舊場次也會跟著補）
  for (const r of Object.values(db)) if (!r.city) r.city = county(r.address);

  // 每次都重新標記受補助藝人，名單更新後舊資料也會跟著更新
  for (const r of Object.values(db)) r.fundedArtists = matchArtists(`${r.title} ${r.summary}`).join('; ');
  const tagged = Object.values(db).filter((r) => r.fundedArtists).length;
  const RCOLS = ['slug', 'title', 'status', 'entries', 'kept'];
  // 只跑一部分（--only）時不覆寫，免得蓋掉其他來源的紀錄
  if (!ONLY) await writeFile(`${DATA}/feeds_report.csv`, '\uFEFF' + [RCOLS.join(','), ...feedReport.map((r) => RCOLS.map((c) => csvCell(r[c])).join(','))].join('\n'));

  const rows = Object.values(db).sort((a, b) => (a.start || '').localeCompare(b.start || ''));
  await writeFile(dbPath, JSON.stringify(db, null, 2));
  await writeFile(`${DATA}/shows.csv`, '﻿' + [CSV_COLS.join(','), ...rows.map((r) => CSV_COLS.map((c) => csvCell(r[c])).join(','))].join('\n'));
  console.log(`\n本次抓到 ${total} 筆，新增 ${added} 筆，累積 ${rows.length} 筆 → ${DATA}/shows.csv`);
  console.log(`其中 ${tagged} 筆有受補助藝人`);

  // 每位受補助藝人：演出幾場、在哪些縣市、雙北以外幾場
  // KKTIX 常把同一場拆成好幾個票區活動（VIP、站席 A/B/C），所以用「場館＋開演時間」算一場
  const byArtist = {};
  for (const r of rows) for (const a of (r.fundedArtists || '').split('; ').filter(Boolean)) {
    const x = (byArtist[a] ||= { artist: a, shows: 0, outsideTaipeiArea: 0, cities: {}, last: '', seen: new Set() });
    const key = `${r.venue}|${r.start}`;
    if (x.seen.has(key)) continue;
    x.seen.add(key);
    x.shows++;
    if (r.city && !['臺北市', '新北市'].includes(r.city)) x.outsideTaipeiArea++;
    x.cities[r.city || '未知'] = (x.cities[r.city || '未知'] || 0) + 1;
    if ((r.start || '') > x.last) x.last = r.start || '';
  }
  const ACOLS = ['artist', 'shows', 'outsideTaipeiArea', 'cities', 'last'];
  const aRows = Object.values(byArtist).sort((a, b) => b.shows - a.shows)
    .map((x) => ({ ...x, cities: Object.entries(x.cities).sort((a, b) => b[1] - a[1]).map(([c, n]) => `${c} ${n}`).join('、') }));
  await writeFile(`${DATA}/funded_artists_shows.csv`, '\uFEFF' + [ACOLS.join(','), ...aRows.map((r) => ACOLS.map((c) => csvCell(r[c])).join(','))].join('\n'));
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  main().catch((e) => { console.error(e); process.exit(1); });
}
