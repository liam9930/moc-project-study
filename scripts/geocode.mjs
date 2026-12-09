// 把 venues.json 與 data/regular_venues.json 裡有地址、還沒有座標的場館，轉成經緯度。
// 用 OpenStreetMap Nominatim（免金鑰，限每秒 1 次；資料採 ODbL，使用時需標示 © OpenStreetMap contributors）。
// 已有 lat/lng 的不會重查，所以可以每天跟著爬蟲跑。要強制重查：node scripts/geocode.mjs --force
import fs from 'node:fs';

const FORCE = process.argv.includes('--force');
const UA = 'moc-project-study/1.0 (https://github.com/liam9930/moc-project-study)';
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

// 去掉樓層、括號說明，台→臺
function clean(addr = '') {
  return addr
    .replace(/[（(].*?[)）]/g, '')
    .replace(/(\d+|[一二三四五六七八九十]+)樓.*$/, '')
    .replace(/B\d+.*$/i, '')
    .replace(/\s+/g, '')
    .replace(/台/g, '臺');
}
// 只留到路/街＋段（＋巷），作為退一步的查詢
const streetOnly = (a) => a.match(/^.*?(?:路|街|大道)(?:[一二三四五六七八九十]+段)?(?:\d+巷)?/)?.[0] || '';

async function nominatim(q) {
  const url = 'https://nominatim.openstreetmap.org/search?' + new URLSearchParams({
    q, format: 'jsonv2', countrycodes: 'tw', limit: '1', 'accept-language': 'zh-TW', addressdetails: '1',
  });
  for (let i = 0; i < 3; i++) {
    try {
      const res = await fetch(url, { headers: { 'User-Agent': UA } });
      if (res.ok) return (await res.json())[0] || null;
    } catch {}
    await sleep(2000 * (i + 1));
  }
  return null;
}

async function geocode(v, cityDefault) {
  const city = (v.city || cityDefault || '').replace(/台/g, '臺');
  const full = clean(`${city}${v.district || ''}${v.address}`.replace(new RegExp(`^${city}${city}`), city));
  const noDist = v.district ? full.replace(v.district.replace(/台/g, '臺'), '') : '';
  const tries = [[full, 'house'], [noDist, 'house'], [streetOnly(full), 'street']].filter(([q]) => q);
  for (const [q, level] of tries) {
    await sleep(1100);
    const hit = await nominatim(q);
    if (!hit) continue;
    const a = hit.address || {};
    // 縣市要對得上，避免跑到別縣市的同名路
    const hitCity = (a.city || a.county || a.state || '').replace(/台/g, '臺');
    if (city && hitCity && !hitCity.includes(city.replace(/市|縣/, ''))) continue;
    const isHouse = level === 'house' && (a.house_number || ['house', 'building', 'amenity', 'shop'].includes(hit.addresstype));
    return {
      lat: +(+hit.lat).toFixed(6), lng: +(+hit.lon).toFixed(6),
      geoSource: 'nominatim', geoPrecision: isHouse ? '門牌' : '路段（約略）', geoQuery: q,
    };
  }
  return null;
}

async function run(file, list, cityDefault) {
  let done = 0, fail = [];
  for (const v of list) {
    if (!v.address || (!FORCE && v.lat != null)) continue;
    if (v.geoSource && v.geoSource !== 'nominatim' && !FORCE) continue; // 人工或其他來源的座標不覆蓋
    const g = await geocode(v, cityDefault);
    if (g) { Object.assign(v, g); done++; } else fail.push(v.name);
  }
  console.log(`${file}: 新增座標 ${done} 筆${fail.length ? `，查不到：${fail.join('、')}` : ''}`);
}

// venues.json：維持一行一筆的格式
const venues = JSON.parse(fs.readFileSync('venues.json', 'utf8'));
await run('venues.json', venues.filter((v) => v.city), '');
fs.writeFileSync('venues.json', '[\n' + venues.map((v) => '  ' + JSON.stringify(v)).join(',\n') + '\n]\n');

const reg = JSON.parse(fs.readFileSync('data/regular_venues.json', 'utf8'));
await run('regular_venues.json', reg.venues, '臺北市');
fs.writeFileSync('data/regular_venues.json', JSON.stringify(reg, null, 1) + '\n');

// 同步輸出 CSV
const csvq = (s) => `"${String(s ?? '').replace(/"/g, '""')}"`;
const cols = ['name', 'type', 'district', 'address', 'lat', 'lng', 'geoPrecision', 'genres', 'nightsPerWeek', 'weekly', 'announce', 'programs', 'note'];
const rows = reg.venues.map((v) => cols.map((c) => csvq(
  c === 'genres' || c === 'programs' ? (v[c] || []).join('、')
  : c === 'weekly' ? (v.weekly || []).map((w) => `週${w.day} ${w.act}`).join('；')
  : v[c])).join(','));
fs.writeFileSync('data/regular_venues.csv', '﻿' + [cols.join(','), ...rows].join('\n') + '\n');
