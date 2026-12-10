// 把 venues.json 與 data/regular_venues.json 裡有地址的場館轉成經緯度。
//
// 1. 臺北市：比對臺北市民政局「門牌位置數值資料」（每月更新，政府資料開放授權條款第 1 版）。
//    https://data.gov.tw/dataset/155472 ，座標為 TWD97 二度分帶（EPSG:3826），這裡轉成 WGS84。
//    完全對到門牌 → geoPrecision「門牌」；同街巷但門牌號不在資料裡 → 取同側最接近的號碼，標「鄰近門牌（N號）」。
// 2. 其他縣市或對不到的：OpenStreetMap Nominatim（ODbL，需標示 © OpenStreetMap contributors），
//    通常只對到路段，標「路段（約略）」。
//
// 已有「門牌」等級座標或 geoSource 為 manual 的不重查。強制全部重查：node scripts/geocode.mjs --force
import fs from 'node:fs';
import readline from 'node:readline';
import { Readable } from 'node:stream';

const FORCE = process.argv.includes('--force');
const UA = 'moc-project-study/1.0 (https://github.com/liam9930/moc-project-study)';
const TAIPEI_ADDR_META = 'https://data.gov.tw/api/v2/rest/dataset/155472';
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

// ---------- 地址處理 ----------
export const half = (s = '') => s.replace(/[０-９]/g, (c) => String.fromCharCode(c.charCodeAt(0) - 0xfee0));
export function clean(addr = '') {
  return half(addr).replace(/[（(].*?[)）]/g, '').replace(/\s+/g, '').replace(/台/g, '臺')
    .replace(/(\d+|[一二三四五六七八九十]+)樓.*$/, '').replace(/B\d+.*$/i, '');
}
// 「羅斯福路三段171號」→ { street, lane, alley, num, sub }
export function parseAddr(a) {
  const m = a.match(/^(.+?(?:路|街|大道)(?:[一二三四五六七八九十]+段)?)(?:(\d+)巷)?(?:(\d+)弄)?(\d+)(?:[-之](\d+))?號/);
  if (!m) return null;
  return { street: m[1], lane: m[2] || '', alley: m[3] || '', num: +m[4], sub: m[5] || '' };
}
const stripCity = (a) => clean(a).replace(/^臺北市/, '').replace(/^.{2}區/, '');
const TPE_DIST = ['松山區', '信義區', '大安區', '中山區', '中正區', '大同區', '萬華區', '文山區', '南港區', '內湖區', '士林區', '北投區'];
const distOfCode = (code) => TPE_DIST[+String(code).slice(-3) / 10 - 1] || '';

// ---------- TWD97 TM2 (中央經線 121°E) → WGS84 ----------
export function twd97ToWgs84(x, y) {
  const a = 6378137, f = 1 / 298.257222101, k0 = 0.9999, lon0 = (121 * Math.PI) / 180, dx = 250000;
  const e2 = f * (2 - f), ep2 = e2 / (1 - e2), e1 = (1 - Math.sqrt(1 - e2)) / (1 + Math.sqrt(1 - e2));
  const M = y / k0, mu = M / (a * (1 - e2 / 4 - (3 * e2 ** 2) / 64 - (5 * e2 ** 3) / 256));
  const p = mu + (3 * e1 / 2 - 27 * e1 ** 3 / 32) * Math.sin(2 * mu) + (21 * e1 ** 2 / 16 - 55 * e1 ** 4 / 32) * Math.sin(4 * mu)
    + (151 * e1 ** 3 / 96) * Math.sin(6 * mu) + (1097 * e1 ** 4 / 512) * Math.sin(8 * mu);
  const C1 = ep2 * Math.cos(p) ** 2, T1 = Math.tan(p) ** 2, N1 = a / Math.sqrt(1 - e2 * Math.sin(p) ** 2);
  const R1 = (a * (1 - e2)) / (1 - e2 * Math.sin(p) ** 2) ** 1.5, D = (x - dx) / (N1 * k0);
  const lat = p - ((N1 * Math.tan(p)) / R1) * (D ** 2 / 2 - ((5 + 3 * T1 + 10 * C1 - 4 * C1 ** 2 - 9 * ep2) * D ** 4) / 24
    + ((61 + 90 * T1 + 298 * C1 + 45 * T1 ** 2 - 252 * ep2 - 3 * C1 ** 2) * D ** 6) / 720);
  const lon = lon0 + (D - ((1 + 2 * T1 + C1) * D ** 3) / 6 + ((5 - 2 * C1 + 28 * T1 - 3 * C1 ** 2 + 8 * ep2 + 24 * T1 ** 2) * D ** 5) / 120) / Math.cos(p);
  return [+((lat * 180) / Math.PI).toFixed(6), +((lon * 180) / Math.PI).toFixed(6)];
}

// ---------- 臺北市門牌點 ----------
// 只保留需要的街巷，避免把 116 萬筆全放進記憶體。樓層門牌與地面層同座標，略過。
async function loadTaipeiPoints(wanted) {
  const meta = await (await fetch(TAIPEI_ADDR_META, { headers: { 'User-Agent': UA } })).json();
  const url = meta.result.distribution.find((d) => /csv/i.test(d.resourceFormat)).resourceDownloadUrl;
  const res = await fetch(url, { headers: { 'User-Agent': UA } });
  if (!res.ok) throw new Error(`門牌資料下載失敗 ${res.status}`);
  const rl = readline.createInterface({ input: Readable.fromWeb(res.body), crlfDelay: Infinity });
  const pts = new Map(); // key: 街路段|巷|弄 → [{num, sub, dist, x, y}]
  let n = 0;
  for await (const line of rl) {
    if (n++ === 0) continue;
    const c = line.split(',');
    if (c.length < 11) continue;
    const key = `${c[4].replace(/台/g, '臺')}|${half(c[6]).replace('巷', '')}|${half(c[7]).replace('弄', '')}`;
    if (!wanted.has(key)) continue;
    const m = half(c[8]).match(/^(\d+)(?:之(\d+))?號$/);
    if (!m) continue;
    if (!pts.has(key)) pts.set(key, []);
    pts.get(key).push({ num: +m[1], sub: m[2] || '', dist: distOfCode(c[1]), x: +c[9], y: +c[10] });
  }
  console.log(`門牌資料：讀了 ${n.toLocaleString()} 行，保留 ${[...pts.values()].reduce((s, a) => s + a.length, 0)} 個相關門牌點`);
  return pts;
}

function matchTaipei(v, pts) {
  const p = parseAddr(stripCity(v.address));
  if (!p) return null;
  const want = (v.district || '').replace(/台/g, '臺');
  const list = (pts.get(`${p.street}|${p.lane}|${p.alley}`) || []).filter((q) => !want || !q.dist || q.dist === want);
  if (!list.length) return null;
  let hit = list.find((q) => q.num === p.num && q.sub === p.sub) || list.find((q) => q.num === p.num);
  let precision = '門牌';
  if (!hit) {
    const same = list.filter((q) => q.num % 2 === p.num % 2); // 同一側（單雙號相同）
    hit = (same.length ? same : list).reduce((b, q) => (Math.abs(q.num - p.num) < Math.abs(b.num - p.num) ? q : b));
    precision = `鄰近門牌（${hit.num}號）`;
  }
  const [lat, lng] = twd97ToWgs84(hit.x, hit.y);
  const q = `${p.street}${p.lane && p.lane + '巷'}${p.alley && p.alley + '弄'}${p.num}${p.sub && '之' + p.sub}號`;
  return { lat, lng, geoSource: '臺北市門牌位置數值資料', geoPrecision: precision, geoQuery: q };
}

// ---------- Nominatim ----------
async function nominatim(q) {
  const url = 'https://nominatim.openstreetmap.org/search?' + new URLSearchParams({ q, format: 'jsonv2', countrycodes: 'tw', limit: '1', 'accept-language': 'zh-TW', addressdetails: '1' });
  for (let i = 0; i < 3; i++) {
    try { const r = await fetch(url, { headers: { 'User-Agent': UA } }); if (r.ok) return (await r.json())[0] || null; } catch {}
    await sleep(2000 * (i + 1));
  }
  return null;
}
const streetOnly = (a) => a.match(/^.*?(?:路|街|大道)(?:[一二三四五六七八九十]+段)?(?:\d+巷)?/)?.[0] || '';
async function matchNominatim(v, city) {
  const full = clean(`${city}${v.district || ''}${v.address}`.replace(new RegExp(`^${city}${city}`), city));
  for (const q of [full, v.district ? full.replace(v.district, '') : '', streetOnly(full)].filter(Boolean)) {
    await sleep(1100);
    const hit = await nominatim(q);
    if (!hit) continue;
    const a = hit.address || {};
    const hitCity = (a.city || a.county || a.state || '').replace(/台/g, '臺');
    if (city && hitCity && !hitCity.includes(city.replace(/市|縣/, ''))) continue;
    return { lat: +(+hit.lat).toFixed(6), lng: +(+hit.lon).toFixed(6), geoSource: 'nominatim', geoPrecision: a.house_number ? '門牌' : '路段（約略）', geoQuery: q };
  }
  return null;
}

// ---------- 主程式 ----------
if (import.meta.url === `file://${process.argv[1]}`) {
  const venues = JSON.parse(fs.readFileSync('venues.json', 'utf8'));
  const reg = JSON.parse(fs.readFileSync('data/regular_venues.json', 'utf8'));
  const all = [...venues.filter((v) => v.city).map((v) => ({ v, city: v.city })), ...reg.venues.map((v) => ({ v, city: v.city || '臺北市' }))];
  const todo = all.filter(({ v }) => v.address && v.geoSource !== 'manual' && (FORCE || v.lat == null || v.geoPrecision !== '門牌'));
  const isTpe = (c) => c.replace(/台/g, '臺') === '臺北市';

  const wanted = new Set();
  for (const { v, city } of todo) {
    const p = isTpe(city) && parseAddr(stripCity(v.address));
    if (p) wanted.add(`${p.street}|${p.lane}|${p.alley}`);
  }
  let pts = new Map();
  if (wanted.size) {
    try { pts = await loadTaipeiPoints(wanted); } catch (e) { console.log('門牌資料讀取失敗，改用 Nominatim：', e.message); }
  }

  const stat = { 門牌: 0, 鄰近: 0, nominatim: 0, 失敗: [] };
  for (const { v, city } of todo) {
    let g = isTpe(city) ? matchTaipei(v, pts) : null;
    if (!g && (v.lat == null || FORCE)) g = await matchNominatim(v, city.replace(/台/g, '臺'));
    if (!g) { if (v.lat == null) stat.失敗.push(v.name); continue; }
    Object.assign(v, g);
    g.geoSource === 'nominatim' ? stat.nominatim++ : g.geoPrecision === '門牌' ? stat.門牌++ : stat.鄰近++;
  }
  console.log(`座標：門牌 ${stat.門牌}、鄰近門牌 ${stat.鄰近}、Nominatim ${stat.nominatim}${stat.失敗.length ? `；查不到：${stat.失敗.join('、')}` : ''}`);

  fs.writeFileSync('venues.json', '[\n' + venues.map((v) => '  ' + JSON.stringify(v)).join(',\n') + '\n]\n');
  fs.writeFileSync('data/regular_venues.json', JSON.stringify(reg, null, 1) + '\n');
  const csvq = (s) => `"${String(s ?? '').replace(/"/g, '""')}"`;
  const cols = ['name', 'city', 'type', 'district', 'address', 'lat', 'lng', 'geoPrecision', 'geoSource', 'genres', 'nightsPerWeek', 'weekly', 'announce', 'programs', 'note'];
  const rows = reg.venues.map((v) => cols.map((c) => csvq(
    c === 'city' ? v.city || '臺北市' : c === 'genres' || c === 'programs' ? (v[c] || []).join('、') : c === 'weekly' ? (v.weekly || []).map((w) => `週${w.day} ${w.act}`).join('；') : v[c])).join(','));
  fs.writeFileSync('data/regular_venues.csv', '﻿' + [cols.join(','), ...rows].join('\n') + '\n');
}
