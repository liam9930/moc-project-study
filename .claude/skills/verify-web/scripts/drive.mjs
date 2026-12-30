#!/usr/bin/env node
// 像使用者一樣操作 web/ 的正式建置。用法見 ../SKILL.md，或執行 drive.mjs help。
// 不裝套件：Node 22 以上內建的 WebSocket，加上本機的 Chrome。
// launch 會留一個背景程序，管靜態伺服器與專用的 Chrome，錯誤紀錄才跨得過多次指令；其他指令都是對它發 HTTP。
import { spawn, spawnSync } from "node:child_process";
import { createHash, randomBytes } from "node:crypto";
import fs from "node:fs";
import http from "node:http";
import os from "node:os";
import path from "node:path";
import { fileURLToPath } from "node:url";

const SELF = fileURLToPath(import.meta.url);
const SKILL = path.resolve(path.dirname(SELF), "..");
const REPO = path.resolve(SKILL, "../../..");
const WEB = path.join(REPO, "web");
const DATA = path.join(REPO, "site/data");
const BASE = "/moc-project-study/web"; // 和 GitHub Pages 相同，漏接 basePath 才抓得到
const CACHE = path.join(os.tmpdir(), `verify-web-${createHash("sha1").update(REPO).digest("hex").slice(0, 8)}`);
const SKIP = new Set(["node_modules", ".next", "out", "next-env.d.ts", "tsconfig.tsbuildinfo", ".DS_Store"]);
// 開場導覽的 three.js 與字型從這些網域來；其他外站一律擋掉，驗證時不會連到 Spotify 等服務
const ALLOW = ["127.0.0.1", "cdn.jsdelivr.net", "fonts.googleapis.com", "fonts.gstatic.com"];

const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const die = (m) => {
  console.error(m);
  process.exit(1);
};

function parseArgs(argv) {
  const pos = [];
  const opt = {};
  for (let i = 0; i < argv.length; i++) {
    if (!argv[i].startsWith("--")) pos.push(argv[i]);
    else if (argv[i + 1] === undefined || argv[i + 1].startsWith("--")) opt[argv[i].slice(2)] = true;
    else opt[argv[i].slice(2)] = argv[++i];
  }
  return { pos, opt };
}

// ---------- 建置 ----------

function walk(dir, out = []) {
  for (const e of fs.readdirSync(dir, { withFileTypes: true })) {
    if (SKIP.has(e.name)) continue;
    const p = path.join(dir, e.name);
    if (e.isDirectory()) walk(p, out);
    else if (e.isFile()) out.push(p);
  }
  return out;
}

/** 目前原始碼＋網站資料的指紋：doctor 用它判斷跑的是不是現在的程式。 */
function fingerprint() {
  const h = createHash("sha1").update(BASE);
  for (const f of [...walk(WEB), ...walk(DATA)].sort()) h.update(path.relative(REPO, f)).update(fs.readFileSync(f));
  return h.digest("hex").slice(0, 12);
}

/** 在 repo 外的副本建置，不碰使用者的 web/.next 與 web/out（可能正開著 pnpm dev）。 */
function build(fp) {
  const dest = path.join(CACHE, "builds", fp);
  if (fs.existsSync(path.join(dest, "index.html"))) return dest;
  if (!fs.existsSync(path.join(WEB, "node_modules"))) die("web/node_modules 不存在，先在 web/ 執行 pnpm install");
  const src = path.join(CACHE, `src-${process.pid}`);
  const cp = { recursive: true, verbatimSymlinks: true, mode: fs.constants.COPYFILE_FICLONE };
  try {
    console.log("建置中（原始碼或資料有變，約需一至數分鐘）…");
    fs.mkdirSync(path.join(src, "web"), { recursive: true });
    for (const n of fs.readdirSync(WEB)) if (n === "node_modules" || !SKIP.has(n)) fs.cpSync(path.join(WEB, n), path.join(src, "web", n), cp);
    fs.cpSync(DATA, path.join(src, "site/data"), cp);
    const r = spawnSync("pnpm", ["build"], { cwd: path.join(src, "web"), env: { ...process.env, BASE_PATH: BASE, CI: "1" }, encoding: "utf8", maxBuffer: 1 << 28 });
    if (r.status !== 0) die(`建置失敗\n${`${r.stdout ?? ""}${r.stderr ?? ""}${r.error ?? ""}`.slice(-4000)}`);
    fs.mkdirSync(path.dirname(dest), { recursive: true });
    if (!fs.existsSync(dest)) fs.renameSync(path.join(src, "web/out"), dest);
  } finally {
    fs.rmSync(src, { recursive: true, force: true });
  }
  // 舊的建置沒有別的 run 在用就刪掉
  const used = new Set(liveRuns().map((s) => s.fp));
  for (const n of fs.readdirSync(path.dirname(dest))) if (n !== fp && !used.has(n)) fs.rmSync(path.join(path.dirname(dest), n), { recursive: true, force: true });
  return dest;
}

// ---------- 執行狀態 ----------

const runDir = (run) => path.join(CACHE, "runs", run);
const evidenceDir = (run) => path.join(SKILL, "evidence", run);
function readState(run) {
  try {
    return JSON.parse(fs.readFileSync(path.join(runDir(run), "state.json"), "utf8"));
  } catch {
    return null;
  }
}
/** pid 還活著，而且真的是這支腳本開的（pid 可能被別的程序重用）。 */
function alive(s) {
  if (!s) return false;
  const r = spawnSync("ps", ["-p", String(s.pid), "-o", "command="], { encoding: "utf8" });
  return r.stdout.includes("drive.mjs") && r.stdout.includes(`__daemon ${s.run} `);
}
function liveRuns() {
  const d = path.join(CACHE, "runs");
  return fs.existsSync(d) ? fs.readdirSync(d).map(readState).filter(alive) : [];
}

function findChrome() {
  const c = [
    process.env.CHROME_PATH,
    "/Applications/Google Chrome.app/Contents/MacOS/Google Chrome",
    "/Applications/Microsoft Edge.app/Contents/MacOS/Microsoft Edge",
    "/usr/bin/google-chrome",
    "/usr/bin/chromium",
    "/usr/bin/chromium-browser",
  ].find((p) => p && fs.existsSync(p));
  return c ?? die("找不到 Chrome，用環境變數 CHROME_PATH 指定執行檔");
}

// ---------- 靜態伺服器 ----------

const MIME = { ".html": "text/html; charset=utf-8", ".js": "text/javascript", ".css": "text/css", ".json": "application/json", ".txt": "text/plain; charset=utf-8", ".svg": "image/svg+xml", ".png": "image/png", ".jpg": "image/jpeg", ".ico": "image/x-icon", ".woff2": "font/woff2", ".xml": "application/xml", ".mp3": "audio/mpeg", ".wasm": "application/wasm" };

function serve(root, net) {
  const server = http.createServer(async (req, res) => {
    const send = (code, file) => {
      res.writeHead(code, { "content-type": MIME[path.extname(file)] ?? "application/octet-stream", "cache-control": "no-store" });
      fs.createReadStream(file).pipe(res);
    };
    let p;
    try {
      p = decodeURIComponent(new URL(req.url, "http://x").pathname);
    } catch {
      return res.writeHead(400).end();
    }
    if (p !== BASE && !p.startsWith(`${BASE}/`)) return send(404, path.join(root, "404.html"));
    let f = path.join(root, p.slice(BASE.length));
    if (f !== root && !f.startsWith(root + path.sep)) return res.writeHead(403).end();
    if (fs.existsSync(f) && fs.statSync(f).isDirectory()) {
      // GitHub Pages 會把沒有斜線結尾的資料夾網址轉過去
      if (!p.endsWith("/")) return res.writeHead(301, { location: `${encodeURI(p)}/${new URL(req.url, "http://x").search}` }).end();
      f = path.join(f, "index.html");
    }
    if (net.slowJs && f.endsWith(".js")) await sleep(net.slowJs);
    if (fs.existsSync(f)) send(200, f);
    else send(404, path.join(root, "404.html"));
  });
  return new Promise((r) => server.listen(0, "127.0.0.1", () => r(server)));
}

// ---------- Chrome（CDP） ----------

async function connect(url) {
  const ws = new WebSocket(url);
  await new Promise((ok, no) => ((ws.onopen = ok), (ws.onerror = () => no(new Error("連不上 Chrome")))));
  let id = 0;
  const waiting = new Map();
  const handlers = [];
  ws.onmessage = (e) => {
    const m = JSON.parse(e.data);
    if (!m.id) return handlers.forEach((h) => h(m));
    const w = waiting.get(m.id);
    waiting.delete(m.id);
    if (m.error) w.no(new Error(`${w.method}: ${m.error.message}`));
    else w.ok(m.result);
  };
  return {
    on: (h) => handlers.push(h),
    send: (method, params = {}, sessionId) =>
      new Promise((ok, no) => {
        waiting.set(++id, { ok, no, method });
        ws.send(JSON.stringify({ id, method, params, sessionId }));
      }),
  };
}

const KEYS = { Enter: [13, "\r"], Escape: [27], Tab: [9], Backspace: [8], ArrowLeft: [37], ArrowUp: [38], ArrowRight: [39], ArrowDown: [40], " ": [32, " "] };
const HYDRATED = 'document.readyState==="complete"&&Object.keys(document.querySelector("header.site-head")??{}).some(k=>k.startsWith("__reactFiber"))';
const VIEWS = { desktop: [1440, 900, 1, false], mobile: [390, 844, 2, true] };

async function daemon(run, fp, root) {
  const dir = runDir(run);
  const evidence = evidenceDir(run);
  const net = { slowJs: 0 };
  const server = await serve(root, net);
  const origin = `http://127.0.0.1:${server.address().port}`;
  const profile = path.join(dir, "profile");
  // 關掉 Web Share：無頭模式叫得出系統分享選單卻關不掉，分享會卡住；關掉後走複製連結、下載圖卡的路徑
  const chrome = spawn(
    findChrome(),
    ["--headless=new", "--remote-debugging-port=0", `--user-data-dir=${profile}`, "--no-first-run", "--no-default-browser-check", "--mute-audio", "--lang=zh-TW", "--enable-unsafe-swiftshader", "--disable-blink-features=WebShare", `--host-resolver-rules=MAP * ~NOTFOUND , ${ALLOW.map((h) => `EXCLUDE ${h}`).join(" , ")}`, "about:blank"],
    { stdio: "ignore" },
  );
  const quit = async (code = 0) => {
    server.closeAllConnections();
    server.close();
    const gone = new Promise((r) => (chrome.exitCode !== null ? r() : chrome.once("exit", r)));
    chrome.kill();
    await Promise.race([gone, sleep(5000)]);
    fs.rmSync(dir, { recursive: true, force: true, maxRetries: 5, retryDelay: 200 });
    process.exit(code);
  };
  process.on("SIGTERM", () => quit());
  chrome.once("exit", () => quit(1));

  const portFile = path.join(profile, "DevToolsActivePort");
  for (let i = 0; i < 150 && !fs.existsSync(portFile); i++) await sleep(100);
  await sleep(100);
  const [port, wsPath] = fs.readFileSync(portFile, "utf8").trim().split("\n");
  const cdp = await connect(`ws://127.0.0.1:${port}${wsPath}`);
  const { targetId } = await cdp.send("Target.createTarget", { url: "about:blank" });
  const { sessionId } = await cdp.send("Target.attachToTarget", { targetId, flatten: true });
  const S = (m, p) => cdp.send(m, p, sessionId);

  const log = []; // { kind: error | blocked | tab | download, text }
  const requests = new Map();
  const tabs = new Set();
  let onFrame = null;
  cdp.on(({ method, params: p, sessionId: sid }) => {
    if ((method === "Target.targetCreated" || method === "Target.targetInfoChanged") && p.targetInfo.type === "page" && p.targetInfo.targetId !== targetId) {
      const { targetId: t, url } = p.targetInfo;
      // 另開的分頁只記網址就關掉，焦點才會留在受測頁
      if (/^https?:/.test(url) && !tabs.has(t)) {
        tabs.add(t);
        log.push({ kind: "tab", text: decodeURI(url) });
        cdp.send("Target.closeTarget", { targetId: t }).catch(() => {});
      }
    }
    if (method === "Browser.downloadWillBegin") log.push({ kind: "download", text: path.join(evidence, p.suggestedFilename) });
    if (sid !== sessionId) return;
    if (method === "Runtime.exceptionThrown") log.push({ kind: "error", text: p.exceptionDetails.exception?.description ?? p.exceptionDetails.text });
    if (method === "Runtime.consoleAPICalled" && p.type === "error") log.push({ kind: "error", text: p.args.map((a) => a.value ?? a.description).join(" ") });
    if (method === "Network.requestWillBeSent") requests.set(p.requestId, p.request.url);
    if (method === "Network.responseReceived" && p.response.status >= 400) log.push({ kind: "error", text: `HTTP ${p.response.status} ${p.response.url}` });
    if (method === "Network.loadingFailed" && !p.canceled) {
      const url = requests.get(p.requestId) ?? "";
      const own = !/^https?:/.test(url) || ALLOW.includes(new URL(url).hostname);
      log.push({ kind: own ? "error" : "blocked", text: `${p.errorText} ${url}` });
    }
    if (method === "Page.javascriptDialogOpening") S("Page.handleJavaScriptDialog", { accept: true });
    if (method === "Page.screencastFrame") {
      S("Page.screencastFrameAck", { sessionId: p.sessionId }).catch(() => {});
      onFrame?.(p);
    }
  });
  await cdp.send("Target.setDiscoverTargets", { discover: true });
  await cdp.send("Browser.setDownloadBehavior", { behavior: "allow", downloadPath: evidence, eventsEnabled: true });
  await cdp.send("Browser.grantPermissions", { origin, permissions: ["clipboardReadWrite", "clipboardSanitizedWrite"] });
  for (const d of ["Page", "Runtime", "Network", "DOM", "Accessibility"]) await S(`${d}.enable`);

  const view = { size: "desktop", reduced: false };
  async function applyView() {
    const [width, height, deviceScaleFactor, mobile] = VIEWS[view.size];
    await S("Emulation.setDeviceMetricsOverride", { width, height, deviceScaleFactor, mobile });
    await S("Emulation.setTouchEmulationEnabled", { enabled: mobile });
    await S("Emulation.setEmulatedMedia", { features: [{ name: "prefers-reduced-motion", value: view.reduced ? "reduce" : "no-preference" }] });
  }
  await applyView();
  // 另開的分頁會搶走焦點，讓受測頁一直當作有焦點，剪貼簿才能用
  await S("Emulation.setFocusEmulationEnabled", { enabled: true });

  async function evaluate(expression) {
    const r = await S("Runtime.evaluate", { expression, awaitPromise: true, returnByValue: true });
    if (r.exceptionDetails) throw new Error(r.exceptionDetails.exception?.description ?? r.exceptionDetails.text);
    return r.result.value;
  }
  async function until(what, ms, f) {
    const end = Date.now() + ms;
    for (;;) {
      const v = await f().catch(() => null);
      if (v) return v;
      if (Date.now() > end) throw new Error(`等了 ${ms}ms 還沒有：${what}`);
      await sleep(80);
    }
  }
  const pageUrl = (p) => `${origin}${BASE}${p.startsWith("/") ? p : `/${p}`}`;
  async function navigate(p) {
    const r = await S("Page.navigate", { url: pageUrl(p) });
    if (r.errorText) throw new Error(r.errorText);
    // React 接手之前按下去沒有反應，所以等刊頭掛上 React 的內部欄位
    await until("頁面載入並由 React 接手", 30000 + net.slowJs * 4, () => evaluate(HYDRATED));
  }

  // ---------- 用無障礙樹找元素 ----------
  async function axTree() {
    const { frameTree } = await S("Page.getFrameTree");
    const ids = [];
    (function add(t) {
      ids.push(t.frame.id);
      t.childFrames?.forEach(add);
    })(frameTree);
    const all = [];
    for (const frameId of ids) all.push((await S("Accessibility.getFullAXTree", { frameId }).catch(() => ({ nodes: [] }))).nodes);
    return all;
  }
  const prop = (n, k) => n.properties?.find((p) => p.name === k)?.value.value;
  async function find({ role, name, nth }) {
    if (!name && !role) throw new Error("要給 --role 或 --name");
    const nodes = (await axTree()).flat().filter((n) => !n.ignored && n.backendDOMNodeId && (role ? n.role?.value === role : !["StaticText", "InlineTextBox", "RootWebArea"].includes(n.role?.value)));
    const nm = (n) => (n.name?.value ?? "").replace(/\s+/g, " ").trim();
    let hits = name ? nodes.filter((n) => nm(n) === name) : nodes;
    if (name && !hits.length) hits = nodes.filter((n) => nm(n).includes(name));
    const list = () => hits.slice(0, 12).map((n, i) => `  ${i + 1}. ${n.role.value} "${nm(n)}"`).join("\n");
    if (!hits.length) throw new Error(`找不到 ${role ?? "元素"} "${name ?? ""}"，用 snapshot 看畫面上有什麼`);
    if (nth) return hits[nth - 1] ?? Promise.reject(new Error(`只有 ${hits.length} 個`));
    if (hits.length > 1) throw new Error(`對到 ${hits.length} 個，用 --nth 指定：\n${list()}`);
    return hits[0];
  }
  async function on(node, fn, ...args) {
    const { object } = await S("DOM.resolveNode", { backendNodeId: node.backendDOMNodeId });
    const r = await S("Runtime.callFunctionOn", { objectId: object.objectId, functionDeclaration: fn, arguments: args.map((value) => ({ value })), returnByValue: true });
    return r.result.value;
  }
  /** 捲進畫面、等它停下來，回傳中心點。換頁動畫還在跑、被固定在底部的播放列蓋住時會捲開再試，最後還是被蓋住就報錯，不硬點。 */
  async function locate(node) {
    await S("DOM.scrollIntoViewIfNeeded", { backendNodeId: node.backendDOMNodeId });
    const end = Date.now() + 2500;
    let last = "";
    let moved = 0;
    for (;;) {
      const { quads } = await S("DOM.getContentQuads", { backendNodeId: node.backendDOMNodeId });
      const q = quads[0];
      if (!q) throw new Error("元素沒有顯示在畫面上");
      const c = { x: (q[0] + q[4]) / 2, y: (q[1] + q[5]) / 2 };
      const now = `${Math.round(c.x)},${Math.round(c.y)}`;
      // 唱片球一直在轉，不會停；移動超過 8 次就用最新的位置
      if (now === last || ++moved > 8) {
        const cover = await on(node, `function(x,y){const h=this.ownerDocument.elementFromPoint(x,y);return h&&this.contains(h)?"":(h?h.outerHTML.slice(0,160):"（畫面外）")}`, c.x, c.y);
        if (!cover) return c;
        if (Date.now() > end) throw new Error(`點不到，上面是：${cover}`);
        await on(node, `function(){this.scrollIntoView({block:"center",behavior:"instant"})}`);
      }
      last = now;
      await sleep(80);
    }
  }
  const mouse = (type, x, y, buttons = 0) => S("Input.dispatchMouseEvent", { type, x, y, buttons, button: type === "mouseMoved" ? "none" : "left", clickCount: type === "mouseMoved" ? 0 : 1 });
  async function click(node) {
    if (prop(node, "disabled")) throw new Error("按鈕目前是停用的");
    const { x, y } = await locate(node);
    await mouse("mouseMoved", x, y);
    await mouse("mousePressed", x, y, 1);
    await mouse("mouseReleased", x, y);
    await sleep(120);
  }
  async function press(key) {
    const [code, text] = KEYS[key] ?? [key.toUpperCase().charCodeAt(0), key];
    const k = { key, code: key.length === 1 ? undefined : key, windowsVirtualKeyCode: code, text };
    await S("Input.dispatchKeyEvent", { type: text ? "keyDown" : "rawKeyDown", ...k });
    await S("Input.dispatchKeyEvent", { type: "keyUp", ...k, text: undefined });
    await sleep(120);
  }
  const out = (name, ext) => {
    if (!name) throw new Error("要給證據檔名");
    const f = path.join(evidence, path.extname(name) === ext ? name : name + ext);
    if (!f.startsWith(evidence + path.sep)) throw new Error("證據只能存在 evidence/ 底下");
    fs.mkdirSync(path.dirname(f), { recursive: true });
    return f;
  };
  const label = (n) => `${n.role.value} "${n.name?.value ?? ""}"`;

  const commands = {
    async status() {
      return JSON.stringify({ page: await evaluate("location.href"), view, slowJs: net.slowJs });
    },
    async goto([p = "/"]) {
      await navigate(p);
      return evaluate(`location.pathname+location.search+"  "+document.title`);
    },
    async click(_, o) {
      const n = await find(o);
      await click(n);
      return `點了 ${label(n)}\n${await evaluate("location.pathname+location.search")}`;
    },
    async fill([value = ""], o) {
      const n = await find({ role: "searchbox", ...o });
      await click(n);
      await on(n, "function(){this.select()}");
      if (value) await S("Input.insertText", { text: value });
      else await press("Backspace");
      return `輸入「${value}」到 ${label(n)}`;
    },
    // 原生下拉選單在無頭模式打不開，所以直接改值並送 change：唯一一個不是真實輸入的操作
    async select([value], o) {
      const n = await find({ role: "combobox", ...o });
      const got = await on(n, `function(v){const o=[...this.options].find(o=>o.value===v||o.text.trim()===v);if(!o)return null;Object.getOwnPropertyDescriptor(HTMLSelectElement.prototype,"value").set.call(this,o.value);this.dispatchEvent(new Event("change",{bubbles:true}));return o.text}`, value);
      if (!got) throw new Error(`沒有「${value}」這個選項`);
      await sleep(120);
      return `${label(n)} 選了「${got}」`;
    },
    async press([key]) {
      await press(key);
      return `按了 ${key}`;
    },
    async drag(_, o) {
      const n = await find(o);
      const { x, y } = await locate(n).catch(async () => {
        const { quads } = await S("DOM.getContentQuads", { backendNodeId: n.backendDOMNodeId });
        return { x: (quads[0][0] + quads[0][4]) / 2, y: (quads[0][1] + quads[0][5]) / 2 };
      });
      await mouse("mouseMoved", x, y);
      await mouse("mousePressed", x, y, 1);
      for (let i = 1; i <= 12; i++) {
        await mouse("mouseMoved", x + (Number(o.dx ?? 0) * i) / 12, y + (Number(o.dy ?? 0) * i) / 12, 1);
        await sleep(16);
      }
      await mouse("mouseReleased", x + Number(o.dx ?? 0), y + Number(o.dy ?? 0));
      return `拖了 ${label(n)}`;
    },
    async wait(_, o) {
      const ms = Number(o.timeout ?? 8000);
      const has = (t) => evaluate(`document.body.innerText.includes(${JSON.stringify(t)})`);
      if (o.text) await until(`文字「${o.text}」`, ms, () => has(o.text));
      if (o.gone) await until(`「${o.gone}」消失`, ms, async () => !(await has(o.gone)));
      if (o.url) await until(`網址含 ${o.url}`, ms, () => evaluate(`decodeURIComponent(location.href).includes(${JSON.stringify(o.url)})`));
      if (o.role || o.name) await until(`${o.role ?? ""} "${o.name ?? ""}"`, ms, () => find({ ...o, nth: o.nth ?? 1 }));
      return "等到了";
    },
    async text([sel = "main"]) {
      return evaluate(`[...document.querySelectorAll(${JSON.stringify(sel)})].map(e=>e.innerText).join("\\n---\\n")`);
    },
    async eval([js]) {
      return JSON.stringify(await evaluate(js), null, 2) ?? "undefined";
    },
    async snapshot([name]) {
      const lines = [];
      for (const nodes of await axTree()) {
        const byId = new Map(nodes.map((n) => [n.nodeId, n]));
        (function dump(n, depth, above) {
          if (!n) return;
          const role = n.role?.value;
          const text = (n.name?.value ?? "").replace(/\s+/g, " ").trim();
          const show = !n.ignored && !["generic", "none", "InlineTextBox", "LineBreak"].includes(role) && (text || !["paragraph", "listitem", "StaticText"].includes(role)) && !(role === "StaticText" && above.includes(text));
          if (show) {
            const st = ["pressed", "expanded", "disabled", "focused"].filter((k) => ![undefined, false, "false"].includes(prop(n, k)));
            lines.push(`${"  ".repeat(depth)}${role}${text ? ` "${text}"` : ""}${n.value?.value ? ` = ${n.value.value}` : ""}${st.length ? ` [${st.join(", ")}]` : ""}`);
          }
          n.childIds?.forEach((c) => dump(byId.get(c), depth + (show ? 1 : 0), show ? text : above));
        })(nodes[0], 0, "");
      }
      const body = `# ${await evaluate("decodeURI(location.href)")}\n${lines.join("\n")}\n`;
      if (!name) return body;
      const f = out(name, ".txt");
      fs.writeFileSync(f, body);
      return f;
    },
    async screenshot([name], o) {
      const f = out(name, ".png");
      // 等入場動畫播完再拍；一直重複的動畫不等
      if (!o.now) await until("動畫播完", 4000, () => evaluate(`document.getAnimations().every(a=>a.playState!=="running"||a.effect.getComputedTiming().endTime===Infinity||!(a.timeline instanceof DocumentTimeline))`)).catch(() => {});
      const { data } = await S("Page.captureScreenshot", { format: "png", captureBeyondViewport: !!o.full });
      fs.writeFileSync(f, Buffer.from(data, "base64"));
      return f;
    },
    async view([size], o) {
      if (size && !VIEWS[size]) throw new Error("只有 desktop、mobile");
      if (size) view.size = size;
      if (o.motion) view.reduced = o.motion === "reduce";
      await applyView();
      return JSON.stringify(view);
    },
    async slow([ms = "0"]) {
      net.slowJs = Number(ms);
      return `之後每個 .js 晚 ${net.slowJs}ms 才送出`;
    },
    async forget() {
      await S("Storage.clearDataForOrigin", { origin, storageTypes: "all" });
      return "清掉這個網站在專用瀏覽器裡的紀錄，下次 goto 就是第一次來的人";
    },
    /** 從換頁那一刻起錄畫面，並逐格記下元素實際的透明度，用來抓閃現。 */
    async film([p], o) {
      if (!p || !o.name || !o.probe) throw new Error("film <路徑> --name <證據資料夾> --probe <CSS 選擇器> [--ms 最長毫秒]");
      const ms = Number(o.ms ?? 20000);
      const dir = out(o.name, "");
      fs.rmSync(dir, { recursive: true, force: true });
      fs.mkdirSync(dir, { recursive: true });
      const { identifier } = await S("Page.addScriptToEvaluateOnNewDocument", {
        source: `if(top===self){const s=window.__film=[];const f=()=>{const e=[...document.querySelectorAll(${JSON.stringify(o.probe)})];let m=0;for(const x of e){let v=1;for(let n=x;n instanceof Element;n=n.parentElement)v*=+getComputedStyle(n).opacity;m=Math.max(m,v)}if(e.length)s.push([Math.round(performance.now()),+m.toFixed(3)]);if(performance.now()<${ms})requestAnimationFrame(f)};requestAnimationFrame(f)}`,
      });
      const frames = [];
      onFrame = (f) => frames.push(f);
      await S("Page.startScreencast", { format: "jpeg", quality: 70, maxWidth: 1000, maxHeight: 1000, everyNthFrame: 2 });
      try {
        await S("Page.navigate", { url: pageUrl(p) });
        // JS 到得多慢不一定，所以等 React 接手後再錄 2.5 秒（夠一般的開場播完），最長錄到 ms
        const end = Date.now() + ms;
        let ready = 0;
        while (Date.now() < end && !(ready && Date.now() - ready > 2500)) {
          await sleep(100);
          ready ||= (await evaluate(HYDRATED).catch(() => false)) ? Date.now() : 0;
        }
        if (!ready) throw new Error(`錄了 ${ms}ms，React 還沒接手，用 --ms 加長`);
      } finally {
        onFrame = null;
        await S("Page.stopScreencast");
        await S("Page.removeScriptToEvaluateOnNewDocument", { identifier });
      }
      const { t0, samples } = await evaluate("({t0:performance.timeOrigin,samples:window.__film??[]})");
      for (const f of frames) {
        const t = Math.round(f.metadata.timestamp * 1000 - t0);
        if (t >= 0) fs.writeFileSync(path.join(dir, `${String(t).padStart(5, "0")}ms.jpg`), Buffer.from(f.data, "base64"));
      }
      fs.writeFileSync(path.join(dir, "opacity.json"), JSON.stringify({ probe: o.probe, slowJs: net.slowJs, samples }));
      if (!samples.length) throw new Error(`錄的期間找不到 ${o.probe}`);
      const shown = samples.findIndex(([, v]) => v > 0.05);
      const gone = shown < 0 ? -1 : samples.findIndex(([, v], i) => i > shown && v <= 0.05);
      const result = `${samples.length} 個畫格，${shown < 0 ? "從頭到尾都沒出現" : `第一次看得到在 ${samples[shown][0]}ms`}，最後的透明度 ${samples.at(-1)[1]}\n${dir}`;
      if (shown < 0) throw new Error(result);
      if (gone >= 0) throw new Error(`閃現：${samples[shown][0]}ms 出現，${samples[gone][0]}ms 又消失\n${result}`);
      return `沒有閃現。${result}`;
    },
    async log(_, o) {
      const text = log.map((l) => `[${l.kind}] ${l.text}`).join("\n") || "沒有紀錄";
      if (o.clear) log.length = 0;
      return text;
    },
    async errors() {
      const e = log.filter((l) => l.kind === "error");
      if (e.length) throw new Error(e.map((l) => l.text).join("\n"));
      return "沒有例外、console.error，也沒有載入失敗的檔案";
    },
    async stop() {
      setTimeout(() => quit(), 50);
      return "關閉中";
    },
  };

  const token = randomBytes(16).toString("hex");
  const control = http.createServer((req, res) => {
    if (req.headers["x-token"] !== token) return res.writeHead(403).end();
    let body = "";
    req.on("data", (d) => (body += d));
    req.on("end", async () => {
      try {
        const { cmd, pos, opt } = JSON.parse(body);
        if (!Object.hasOwn(commands, cmd)) throw new Error(`沒有 ${cmd} 這個指令，執行 help 看清單`);
        res.end(await commands[cmd](pos, opt));
      } catch (e) {
        res.writeHead(500).end(e.message);
      }
    });
  });
  control.listen(0, "127.0.0.1", () => {
    const tmp = path.join(dir, "state.tmp");
    fs.writeFileSync(tmp, JSON.stringify({ run, pid: process.pid, chrome: chrome.pid, control: control.address().port, token, origin, url: `${origin}${BASE}/`, fp }), { mode: 0o600 });
    fs.renameSync(tmp, path.join(dir, "state.json"));
  });
}

// ---------- 指令列 ----------

async function call(s, cmd, pos = [], opt = {}) {
  const r = await fetch(`http://127.0.0.1:${s.control}`, { method: "POST", headers: { "x-token": s.token }, body: JSON.stringify({ cmd, pos, opt }) });
  return { ok: r.ok, text: await r.text() };
}

const HELP = `drive.mjs <指令> [--run 名稱]   （不給 --run 就是 default）

launch                          需要時才建置，再開伺服器與專用 Chrome
doctor                          唯讀檢查：程序、網站、是不是目前的程式
stop                            關掉這個 run 開的東西，證據留著
goto <路徑>                     例：goto "/radio?funder=all"
click --role R --name N [--nth] 真的滑鼠點擊；被蓋住、停用、對到多個都會報錯
fill <文字> [--name N --nth]    填搜尋框，空字串是清空
select <值或文字> --name N      原生下拉選單
press <鍵>                      Enter、Escape、Tab、ArrowDown、單一字元
drag --role R --name N --dx --dy
wait --text T | --gone T | --url U | --role R --name N  [--timeout ms]
text [CSS]                      讀文字，預設 main
eval <JS>                       只用來讀狀態
snapshot [檔名]                 無障礙樹；給檔名就存成證據
screenshot <檔名> [--full] [--now]  等入場動畫播完再拍；--now 立刻拍
film <路徑> --name 資料夾 --probe CSS [--ms]   錄開場並抓閃現；--ms 是最長錄多久
view [desktop|mobile] [--motion reduce|normal]
slow <ms>                       模擬線上：每個 .js 晚一點到；0 是取消
forget                          變回第一次來的人
log [--clear]                   錯誤、擋掉的外站、另開的分頁、下載
errors                          有錯誤就以非零結束`;

async function main() {
  const [cmd, ...rest] = process.argv.slice(2);
  if (cmd === "__daemon") return daemon(...rest);
  const { pos, opt } = parseArgs(rest);
  const run = opt.run ?? "default";
  if (!/^[\w-]+$/.test(run)) die("--run 只能用英數字、底線、連字號");
  if (!cmd || cmd === "help") return console.log(HELP);
  const s = readState(run);

  if (cmd === "launch") {
    if (alive(s)) die(`run「${run}」已經開著（${s.url}）。要重開先 stop，或用 --run 另開一個`);
    const fp = fingerprint();
    const root = build(fp);
    const dir = runDir(run);
    fs.rmSync(dir, { recursive: true, force: true });
    fs.mkdirSync(dir, { recursive: true });
    fs.mkdirSync(evidenceDir(run), { recursive: true });
    const errlog = path.join(CACHE, `${run}.log`);
    const fd = fs.openSync(errlog, "w");
    const child = spawn(process.execPath, [SELF, "__daemon", run, fp, root], { detached: true, stdio: ["ignore", fd, fd] });
    child.unref();
    for (let i = 0; i < 200; i++) {
      const st = readState(run);
      if (st) return console.log(`開好了 ${st.url}\n證據放在 ${evidenceDir(run)}`);
      if (child.exitCode !== null) break;
      await sleep(100);
    }
    child.kill();
    die(`開不起來\n${fs.readFileSync(errlog, "utf8")}`);
  }

  if (cmd === "stop") {
    if (!alive(s)) {
      fs.rmSync(runDir(run), { recursive: true, force: true });
      return console.log("本來就沒開");
    }
    await call(s, "stop").catch(() => process.kill(s.pid));
    for (let i = 0; i < 80 && alive(s); i++) await sleep(100);
    if (alive(s)) die(`pid ${s.pid} 關不掉`);
    return console.log(`關好了，證據在 ${evidenceDir(run)}`);
  }

  if (!alive(s)) die(`run「${run}」沒有開，先執行 launch`);
  if (cmd === "doctor") {
    const checks = [["背景程序", true, `pid ${s.pid}，Chrome pid ${s.chrome}`]];
    const r = await fetch(s.url).then(async (x) => ({ ok: x.ok, body: await x.text() })).catch((e) => ({ ok: false, body: String(e) }));
    checks.push(["網站", r.ok && r.body.includes("臺灣稅金歌單"), s.url]);
    const st = await call(s, "status").catch((e) => ({ ok: false, text: e.message }));
    checks.push(["瀏覽器", st.ok, st.text]);
    const fp = fingerprint();
    checks.push(["版本", fp === s.fp, fp === s.fp ? fp : `跑的是 ${s.fp}，目前原始碼是 ${fp}：stop 再 launch`]);
    checks.forEach(([n, ok, d]) => console.log(`${ok ? "✓" : "✗"} ${n}  ${d}`));
    process.exit(checks.every((c) => c[1]) ? 0 : 1);
  }
  const r = await call(s, cmd, pos, opt);
  if (!r.ok) die(r.text);
  console.log(r.text);
}

main().catch((e) => die(e.stack));
