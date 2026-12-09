#!/usr/bin/env node
// 下載 crawl-awards.mjs 抓到的每則公告附件（效益評估表等 PDF）
//
// 用法：先跑過 crawl-awards.mjs，再在同一個資料夾執行
//   node download-attachments.mjs
//   node download-attachments.mjs --only 效益評估   # 只下載檔名含這個字的附件
//
// 輸出：data/attachments/<公告日期>_<公告 id>_<檔名>
//       data/attachments/index.csv  每個檔案對應哪一則公告

import { readFile, writeFile, mkdir, access } from 'node:fs/promises';
import path from 'node:path';

const BASE = 'https://grants.moc.gov.tw/Web/';
const args = Object.fromEntries(
  process.argv.slice(2).reduce((acc, a, i, arr) => {
    if (a.startsWith('--')) acc.push([a.slice(2), arr[i + 1]]);
    return acc;
  }, []),
);
const DELAY = Number(args.delay ?? 1500);
const ONLY = args.only ?? '';
const OUT = path.resolve('data', 'attachments');
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

const jar = new Map();
function storeCookies(res) {
  for (const c of res.headers.getSetCookie?.() ?? []) {
    const [pair] = c.split(';');
    const i = pair.indexOf('=');
    jar.set(pair.slice(0, i).trim(), pair.slice(i + 1).trim());
  }
}
async function get(url, referer = BASE + 'AnnounceName_List.jsp') {
  const res = await fetch(new URL(url, BASE), {
    redirect: 'follow',
    headers: {
      'User-Agent': 'Mozilla/5.0 (subsidy-music-research)',
      Cookie: [...jar].map(([k, v]) => `${k}=${v}`).join('; '),
      Referer: referer,
    },
  });
  storeCookies(res);
  return res;
}
async function refreshSession() {
  jar.clear();
  await get('index.jsp', BASE);
  await sleep(DELAY);
  await get('AnnounceName_List.jsp', BASE + 'index.jsp');
  await sleep(DELAY);
}
const exists = (p) => access(p).then(() => true, () => false);
const safe = (s) => s.replace(/[\\/:*?"<>|\s]+/g, '_').slice(0, 120);

async function main() {
  const anns = JSON.parse(await readFile(path.resolve('data', 'announcements.json'), 'utf8'));
  const jobs = [];
  for (const a of anns)
    for (const f of a.attachments ?? [])
      if (!ONLY || f.name.includes(ONLY)) jobs.push({ a, f });
  console.log(`共 ${jobs.length} 個附件`);
  await mkdir(OUT, { recursive: true });
  await refreshSession();

  const index = [['file', 'announcementId', 'publishDate', 'title', 'attachmentName']];
  const failed = [];
  for (const [i, { a, f }] of jobs.entries()) {
    const file = `${safe(a.publishDate)}_${a.id}_${safe(f.name)}`;
    const dest = path.join(OUT, file);
    index.push([file, a.id, a.publishDate, a.title, f.name]);
    if (await exists(dest)) continue;
    let ok = false;
    for (let attempt = 1; attempt <= 3 && !ok; attempt++) {
      // 附件連結要從所屬公告頁點進去，先開一次公告頁再下載
      await get(a.href);
      await sleep(DELAY);
      const res = await get(f.href, new URL(a.href, BASE).href);
      const buf = Buffer.from(await res.arrayBuffer());
      if (res.ok && buf.subarray(0, 4).toString() === '%PDF') {
        await writeFile(dest, buf);
        ok = true;
      } else if (res.ok && !/text\/html/.test(res.headers.get('content-type') ?? '') && buf.length > 0) {
        await writeFile(dest, buf); // 非 PDF 附件（odt、xlsx…）照存
        ok = true;
      } else {
        console.warn(`  ⚠ 第 ${attempt} 次失敗（${res.status}），重建 session`);
        await refreshSession();
      }
      await sleep(DELAY);
    }
    console.log(`[${i + 1}/${jobs.length}] ${ok ? '✓' : '✗'} ${f.name}`);
    if (!ok) failed.push(`${a.title}｜${f.name}`);
  }
  const esc = (v) => `"${String(v ?? '').replace(/"/g, '""')}"`;
  await writeFile(path.join(OUT, 'index.csv'), '﻿' + index.map((r) => r.map(esc).join(',')).join('\n'));
  console.log(`完成，存在 ${OUT}`);
  if (failed.length) console.log(`✗ ${failed.length} 個失敗：\n` + failed.map((x) => '  - ' + x).join('\n'));
}

main().catch((e) => {
  console.error(e);
  process.exit(1);
});
