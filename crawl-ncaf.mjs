#!/usr/bin/env node
// 國藝會（財團法人國家文化藝術基金會）補助名單爬蟲（零相依，Node 18+）
//
// 來源：https://www.ncafroc.org.tw/search_founding_list.html
// 一次查詢回傳整年整個性質（常態／專案／國際文化交流）的名單，不分頁。
//
// 用法：
//   node crawl-ncaf.mjs                     # 預設抓 86 年到今年
//   node crawl-ncaf.mjs --from 107 --to 115 --delay 2000
//
// 輸出：data/funders/ncaf/grants.csv（只留音樂相關的案子）
//   常態補助：類別＝音樂的全收（matchedBy=category）
//   專案、國際文化交流：沒有音樂類別，用申請者與計畫名稱的關鍵字挑（matchedBy=keyword）

import { mkdir, writeFile } from 'node:fs/promises';
import path from 'node:path';
import { pathToFileURL } from 'node:url';

const BASE = 'https://www.ncafroc.org.tw/';
const args = Object.fromEntries(
  process.argv.slice(2).reduce((acc, a, i, arr) => {
    if (a.startsWith('--')) acc.push([a.slice(2), arr[i + 1]]);
    return acc;
  }, []),
);
const THIS_YEAR = new Date().getFullYear() - 1911;
const FROM = Number(args.from ?? 86);
const TO = Number(args.to ?? THIS_YEAR);
const DELAY = Number(args.delay ?? 1500); // 對公家網站客氣一點
const OUT = path.resolve('data/funders/ncaf');
const TYPES = { NORMAL: '常態', PROJECT: '專案', COMMUNICATION: '國際文化交流' };

// 專案與國際交流沒有「音樂」類別，用關鍵字判斷。寧可漏也不要誤收，所以只用明確的音樂詞。
export const MUSIC_RE =
  /音樂|樂團|樂隊|樂集|樂坊|合唱|管弦|交響|國樂|爵士|弦樂|室內樂|鋼琴|小提琴|大提琴|演唱|歌手|歌謠|專輯|唱片|作曲|聲樂|打擊樂|嘻哈|饒舌|樂手|Music|Band|Orchestra|Choir|Jazz/i;

const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const decode = (s) =>
  s
    .replace(/&nbsp;/g, ' ')
    .replace(/&amp;/g, '&')
    .replace(/&lt;/g, '<')
    .replace(/&gt;/g, '>')
    .replace(/&quot;/g, '"')
    .replace(/&#0?39;/g, "'")
    .replace(/&#(\d+);/g, (_, n) => String.fromCharCode(Number(n)));
const text = (html) => decode(html.replace(/<[^>]+>/g, ' ')).replace(/\s+/g, ' ').trim();

// 每列是 <td><i>欄名</i><span>值</span></td>；頁面裡有被註解掉的舊欄位，要先拿掉
export function parseRows(html) {
  const clean = html.replace(/<!--[\s\S]*?-->/g, '');
  const table = clean.match(/<table class="table customSM">([\s\S]*?)<\/table>/)?.[1] ?? '';
  const rows = [];
  for (const tr of table.matchAll(/<tr>([\s\S]*?)<\/tr>/g)) {
    const cells = [...tr[1].matchAll(/<td>\s*<i>([\s\S]*?)<\/i>\s*<span>([\s\S]*?)<\/span>\s*<\/td>/g)];
    if (!cells.length) continue;
    rows.push(Object.fromEntries(cells.map((c) => [text(c[1]), text(c[2])])));
  }
  return rows;
}

export function toGrant(r) {
  const nature = r['補助性質'] ?? '';
  const category = r['類別'] ?? '';
  let matchedBy = '';
  if (nature === '常態') {
    if (category === '音樂') matchedBy = 'category';
  } else if (MUSIC_RE.test(`${r['申請者'] ?? ''} ${r['計畫名稱'] ?? ''}`)) {
    matchedBy = 'keyword';
  }
  if (!matchedBy) return null;
  const amount = Number(String(r['補助經費'] ?? r['獲補金額'] ?? '').replace(/[^\d]/g, '')) || 0;
  return {
    funder: '國家文化藝術基金會',
    funderUnit: '',
    year: r['年度'],
    round: r['期別'] ?? '',
    program: [nature, category, r['項目']].filter(Boolean).join('／'),
    basis: nature === '常態' ? '國藝會常態補助' : nature === '專案' ? `國藝會${category}` : '國藝會國際文化交流補助',
    applicant: r['申請者'] ?? '',
    caseName: r['計畫名稱'] ?? '',
    amount,
    note: r['備註'] ?? '',
    matchedBy,
  };
}

async function fetchYear(type, year) {
  const url = new URL('search_founding_list.html', BASE);
  url.search = new URLSearchParams({ searchType: 'applicant', type, year: String(year) });
  const res = await fetch(url, { headers: { 'User-Agent': 'Mozilla/5.0 (subsidy-music-research)' } });
  if (!res.ok) throw new Error(`${res.status} ${url}`);
  return res.text();
}

export const COLS = ['funder', 'funderUnit', 'year', 'round', 'program', 'basis', 'applicant', 'caseName', 'amount', 'note', 'matchedBy'];
export const toCsv = (rows) => {
  const esc = (v) => `"${String(v ?? '').replace(/"/g, '""')}"`;
  return '﻿' + [COLS.join(','), ...rows.map((r) => COLS.map((c) => esc(r[c])).join(','))].join('\n') + '\n';
};

async function main() {
  await mkdir(OUT, { recursive: true });
  const grants = [];
  const report = [];
  for (let y = TO; y >= FROM; y--) {
    for (const type of Object.keys(TYPES)) {
      let rows;
      try {
        rows = parseRows(await fetchYear(type, y));
      } catch (e) {
        console.warn(`✗ ${y} ${TYPES[type]}：${e.message}`);
        report.push({ year: y, type, all: '', music: '', error: e.message });
        await sleep(DELAY);
        continue;
      }
      const music = rows.map(toGrant).filter(Boolean);
      grants.push(...music);
      report.push({ year: y, type, all: rows.length, music: music.length, error: '' });
      console.log(`${y} ${TYPES[type]}：${rows.length} 筆，音樂 ${music.length} 筆`);
      await sleep(DELAY);
    }
  }
  grants.sort((a, b) => b.year - a.year || b.amount - a.amount);
  await writeFile(path.join(OUT, 'grants.csv'), toCsv(grants));
  const rep = ['year,type,all,music,error', ...report.map((r) => [r.year, r.type, r.all, r.music, `"${r.error}"`].join(','))];
  await writeFile(path.join(OUT, 'report.csv'), rep.join('\n') + '\n');
  console.log(`完成：音樂相關 ${grants.length} 筆 → ${OUT}`);
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  main().catch((e) => {
    console.error(e);
    process.exit(1);
  });
}
