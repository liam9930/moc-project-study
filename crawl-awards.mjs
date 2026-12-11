#!/usr/bin/env node
// 文化部獎補助資訊網「獲獎補助名單」爬蟲（零相依，Node 18+）
//
// 用法：
//   node crawl-awards.mjs                 # 預設抓「流行音樂產業組」(unitKeyWord ,49,)
//   node crawl-awards.mjs --unit 49 --delay 2000
//   node crawl-awards.mjs --unit 306 --out data/funders/moc-306 --match '流行音樂|金曲'
//     --out   輸出資料夾（預設 ./data）
//     --match 只抓標題符合這個正規式的公告（其他單位的公告常混有非音樂的案子）
//     --list  只抓列表、把公告標題寫進 <out>/list.csv 後結束（挑 --match 用）
//
// 輸出（./data/）：
//   announcements.json  每則公告：標題、條款、單位、日期、各區塊總額、案件、評審、附件
//   awards.csv          攤平後的案件列表（一列一案）
//   raw/<hash>.html     詳細頁原始 HTML 快取，重跑時不會重抓

import { mkdir, writeFile, readFile, access } from 'node:fs/promises';
import { createHash } from 'node:crypto';
import path from 'node:path';
import { pathToFileURL } from 'node:url';

const BASE = 'https://grants.moc.gov.tw/Web/';
const args = Object.fromEntries(
  process.argv.slice(2).reduce((acc, a, i, arr) => {
    if (a.startsWith('--') && a !== '--list') acc.push([a.slice(2), arr[i + 1]]);
    return acc;
  }, []),
);
const UNIT = args.unit ?? '49'; // 49 = 流行音樂產業組
const DELAY = Number(args.delay ?? 1500); // 每次請求間隔，請對公家網站客氣一點
const PER_SIZE = 10;
const OUT = path.resolve(args.out ?? 'data');
const MATCH = args.match ? new RegExp(args.match) : null;
const LIST_ONLY = process.argv.includes('--list');
const RAW = path.join(OUT, 'raw');

const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

// ---------- 簡易 cookie jar ----------
const jar = new Map();
function storeCookies(res) {
  for (const c of res.headers.getSetCookie?.() ?? []) {
    const [pair] = c.split(';');
    const i = pair.indexOf('=');
    jar.set(pair.slice(0, i).trim(), pair.slice(i + 1).trim());
  }
}
const cookieHeader = () => [...jar].map(([k, v]) => `${k}=${v}`).join('; ');

async function http(url, opts = {}) {
  const res = await fetch(new URL(url, BASE), {
    ...opts,
    redirect: 'follow',
    headers: {
      'User-Agent': 'Mozilla/5.0 (subsidy-music-research; contact: you@example.com)',
      Cookie: cookieHeader(),
      Referer: BASE + 'AnnounceName_List.jsp',
      ...opts.headers,
    },
  });
  storeCookies(res);
  if (!res.ok) throw new Error(`${res.status} ${url}`);
  return res.text();
}

// ---------- HTML 小工具（頁面結構很規律，用正規式就夠） ----------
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
const stripMobileLabel = (td) => td.replace(/<span class="fw-bold d-lg-none">[\s\S]*?<\/span>/, '');
const toInt = (s) => {
  const n = Number(String(s).replace(/[^\d]/g, ''));
  return Number.isFinite(n) && String(s).match(/\d/) ? n : null;
};

// ---------- 列表 API ----------
export function parseList(raw) {
  // 回應是 JSON，但 HtmlContent 內含未跳脫的換行，需要寬鬆解析
  const json = JSON.parse(raw.replace(/[\u0000-\u001f]+/g, ' '));
  const rows = [...json.HtmlContent.matchAll(/<tr>([\s\S]*?)<\/tr>/g)].map((m) => {
    const tds = [...m[1].matchAll(/<td[^>]*>([\s\S]*?)<\/td>/g)].map((t) => text(stripMobileLabel(t[1])));
    const href = m[1].match(/href="([^"]+)"/)?.[1];
    return {
      no: toInt(tds[0]),
      publishDate: tds[1],
      category: tds[2],
      title: tds[3],
      agency: tds[4],
      type: tds[5],
      href: href ? decode(href) : null,
    };
  });
  return { total: json.CountNum === undefined ? NaN : Number(json.CountNum), nextOffset: json.Offset, result: json.Result, rows };
}

async function fetchListPage(offset) {
  const body = {
    perSize: PER_SIZE,
    offset,
    keyWord: '',
    unitKeyWord: `,${UNIT},`,
    typeKeyWord: '',
    orderType: 'date0',
    targetVal: '',
    startDate: '',
    endDate: '',
    approveMoney: '',
    stageVal: '',
  };
  const raw = await http('API/AnnounceListData.jsp', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json;charset=UTF-8', 'X-Requested-With': 'XMLHttpRequest' },
    body: JSON.stringify(body),
  });
  return parseList(raw);
}

// ---------- 詳細頁 ----------
export function parseDetail(html) {
  const main = html.match(/<main[\s\S]*?<\/main>/i)?.[0] ?? html;
  const list = main.match(/<div class="list">([\s\S]*)/)?.[1] ?? main;

  const title = text(list.match(/<h2[^>]*>([\s\S]*?)<\/h2>/)?.[1] ?? '');
  const field = (label) => {
    const li = [...list.matchAll(/<li[^>]*>([\s\S]*?)<\/li>/g)].map((m) => m[1]).find((s) => text(s).startsWith(label));
    return li ? text(li).replace(label, '').replace(/^[:：]\s*/, '').trim() : null;
  };

  // 每個區塊 = 一段標題（團體/公司、個人…）+ 總金額 + 一張 stackedTable
  const sections = [];
  const re = /<span class="h4[^"]*"[^>]*>([\s\S]*?)<\/span>\s*<span class="h5[^"]*">([\s\S]*?)<\/span>\s*<\/span>\s*<\/div>\s*<table class="stackedTable">([\s\S]*?)<\/table>/g;
  for (const m of list.matchAll(re)) {
    const headers = [...m[3].matchAll(/<th[^>]*>([\s\S]*?)<\/th>/g)].map((h) => text(h[1]));
    const tbody = m[3].match(/<tbody>([\s\S]*?)<\/tbody>/)?.[1] ?? '';
    const rows = [];
    let subType = '';
    for (const tr of tbody.matchAll(/<tr[^>]*>([\s\S]*?)<\/tr>/g)) {
      // 區塊內的小標列，例如 <th colspan="4">申請類型 (創作新聲類)</th>
      const sub = tr[1].match(/<th[^>]*colspan[^>]*>([\s\S]*?)<\/th>/);
      if (sub) { subType = text(sub[1]); continue; }
      const cells = [...tr[1].matchAll(/<td[^>]*>([\s\S]*?)<\/td>/g)].map((td) => text(stripMobileLabel(td[1])));
      if (!cells.some(Boolean)) continue;
      rows.push({ ...Object.fromEntries(headers.map((h, i) => [h, cells[i] ?? ''])), _subType: subType });
    }
    // 有些頁面區塊標題只有圖示沒有文字：fa-user = 個人、fa-building-user = 團體/公司
    let recipientType = text(m[1]);
    if (!recipientType) recipientType = /fa-building-user/.test(m[1]) ? '團體/公司' : /fa-user/.test(m[1]) ? '個人' : '';
    sections.push({ recipientType, total: toInt(text(m[2])), headers, rows });
  }

  const judgesBlock = list.match(/<div class="judgingpanels[\s\S]*?<\/div>\s*<\/div>/)?.[0] ?? '';
  const judges = [...judgesBlock.matchAll(/<div class="col">([\s\S]*?)<\/div>/g)].map((m) => text(m[1])).filter(Boolean);

  const attachments = [...list.matchAll(/<a[^>]*href="([^"]+)"[^>]*>([\s\S]*?)<\/a>/g)]
    .map((m) => ({ href: decode(m[1]), name: text(m[2]) }))
    .filter((a) => /\.(pdf|docx?|xlsx?|odt|ods)$/i.test(a.name));

  return {
    title,
    pointName: field('條款名稱'),
    unit: field('受理單位'),
    publishDate: field('發佈日期'),
    publishType: field('發布類別'),
    sections,
    judges,
    attachments,
  };
}

// 不同年份欄位名稱不一致（申請者名稱／樂團名稱／團隊/公司名稱／申請公司/團隊…），統一成固定欄位
const findKey = (row, include, exclude = /$^/) =>
  Object.keys(row).find((k) => k !== '_subType' && include.test(k) && !exclude.test(k));
export function normalizeRow(row) {
  const keys = Object.keys(row).filter((k) => k !== '_subType');
  const amountKey = findKey(row, /金額/);
  const noteKey = findKey(row, /備註/);
  const caseKey = findKey(row, /案件|案名|計畫名稱|作品名稱|專輯名稱/, /金額/);
  let applicantKey = findKey(row, /申請者|樂團|團隊|公司|姓名|單位名稱|得獎者|藝人/, /案件|案名|金額|備註/);
  // 認不出來時，拿第一個不是案名/金額/備註的欄位
  if (!applicantKey) applicantKey = keys.find((k) => ![amountKey, noteKey, caseKey].includes(k));
  const amountRaw = amountKey ? row[amountKey] : '';
  return {
    applicant: applicantKey ? row[applicantKey] : '',
    caseName: caseKey ? row[caseKey] : '',
    amount: toInt(amountRaw),
    note: noteKey ? row[noteKey] : '',
    subType: row._subType ?? '',
    applicantField: applicantKey ?? '',
    raw: row,
  };
}

// 詳細頁應該要有標題區塊；被導回首頁或錯誤頁時就沒有
const isDetailPage = (html) => /<div class="list">/.test(html) && /獲獎補助名單|獲補助名單|得獎名單|入圍/.test(html);

async function refreshSession() {
  jar.clear();
  await http('index.jsp', { headers: { Referer: BASE } });
  await sleep(DELAY);
  await http('AnnounceName_List.jsp', { headers: { Referer: BASE + 'index.jsp' } });
  await sleep(DELAY);
}

// ---------- 主流程 ----------
async function exists(p) {
  try { await access(p); return true; } catch { return false; }
}

async function main() {
  await mkdir(RAW, { recursive: true });

  // 先走一次正常入口，取得 session cookie
  await refreshSession();

  const items = [];
  let offset = 0;
  let total = Infinity;
  while (offset < total) {
    const page = await fetchListPage(offset);
    if (page.result === 'NoData') break;
    if (page.result !== 'Success') throw new Error('列表 API 回傳失敗：' + page.result);
    // 只有第一頁會帶 CountNum，之後的頁面沒有這個欄位
    if (Number.isFinite(page.total)) total = page.total;
    items.push(...page.rows);
    console.log(`列表 ${items.length}/${Number.isFinite(total) ? total : '?'}`);
    if (page.rows.length < PER_SIZE) break;
    offset = Number(page.nextOffset) || offset + PER_SIZE;
    await sleep(DELAY);
  }
  if (Number.isFinite(total) && items.length !== total) console.warn(`⚠ 列表筆數 ${items.length} 與網站顯示的 ${total} 不一致`);
  if (LIST_ONLY) {
    const esc = (v) => `"${String(v ?? '').replace(/"/g, '""')}"`;
    const cols = ['publishDate', 'category', 'title', 'agency', 'type'];
    const out = [cols.join(','), ...items.map((x) => cols.map((c) => esc(x[c])).join(','))];
    await writeFile(path.join(OUT, 'list.csv'), '\ufeff' + out.join('\n'));
    console.log(`列表 ${items.length} 則 → ${path.join(OUT, 'list.csv')}`);
    return;
  }
  if (MATCH) {
    const before = items.length;
    items.splice(0, items.length, ...items.filter((x) => MATCH.test(x.title)));
    console.log(`--match 留下 ${items.length}/${before} 則公告`);
  }

  const announcements = [];
  const failed = [];
  const noTable = [];
  for (const [i, item] of items.entries()) {
    if (!item.href) continue;
    const key = createHash('sha1').update(item.title + item.publishDate).digest('hex').slice(0, 12);
    const file = path.join(RAW, `${key}.html`);
    let html = (await exists(file)) ? await readFile(file, 'utf8') : null;
    if (html && !isDetailPage(html)) html = null; // 舊快取若是錯誤頁就重抓
    for (let attempt = 1; !html && attempt <= 3; attempt++) {
      const got = await http(item.href);
      await sleep(DELAY);
      if (isDetailPage(got)) {
        html = got;
        await writeFile(file, html);
      } else {
        console.warn(`  ⚠ 第 ${attempt} 次取得的不是名單頁（可能被導回首頁），重新建立 session 後再試`);
        await refreshSession();
        await sleep(DELAY * attempt);
      }
    }
    if (!html) {
      failed.push(item);
      console.warn(`  ✗ 放棄：${item.title}`);
      continue;
    }
    const detail = parseDetail(html);
    if (!detail.sections.length) noTable.push(item);
    announcements.push({ id: key, ...item, ...detail });
    const n = detail.sections.reduce((s, x) => s + x.rows.length, 0);
    console.log(`[${i + 1}/${items.length}] ${item.title}：${n} 案、評審 ${detail.judges.length} 位`);
  }

  await writeFile(path.join(OUT, 'announcements.json'), JSON.stringify(announcements, null, 2));

  const cols = ['announcementId', 'publishDate', 'title', 'pointName', 'recipientType', 'subType', 'applicant', 'applicantField', 'caseName', 'amount', 'note'];
  const esc = (v) => `"${String(v ?? '').replace(/"/g, '""')}"`;
  const lines = [cols.join(',')];
  for (const a of announcements)
    for (const s of a.sections)
      for (const r of s.rows) {
        const n = normalizeRow(r);
        lines.push([a.id, a.publishDate, a.title, a.pointName, s.recipientType, n.subType, n.applicant, n.applicantField, n.caseName, n.amount, n.note].map(esc).join(','));
      }
  await writeFile(path.join(OUT, 'awards.csv'), '﻿' + lines.join('\n'));
  console.log(`完成：列表 ${items.length} 則，成功解析 ${announcements.length} 則公告、${lines.length - 1} 案 → ${OUT}`);
  if (noTable.length) console.log(`⚠ ${noTable.length} 則抓到了但沒有名單表格（格式不同，請把 data/raw 裡對應的檔案給我看）：\n` + noTable.map((x) => '  - ' + x.title).join('\n'));
  if (failed.length) console.log(`✗ ${failed.length} 則抓取失敗：\n` + failed.map((x) => '  - ' + x.title).join('\n'));
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  main().catch((e) => {
    console.error(e);
    process.exit(1);
  });
}
