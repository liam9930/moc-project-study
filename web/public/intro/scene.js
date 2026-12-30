// 臺灣稅金歌單：開場導覽樣張「一首歌的誕生」（夜晚立體書）
// 用 papercraft skill（xikhar/papercraft，MIT）的 3D 範本做的：harness.js 是範本原樣（只多一行 H.sound），這支是自己的場景。
//
// PAPER SPEC
// BRIEF    網站開場的分步驟導覽。夜晚、安靜、溫暖。主角是音樂人做的事：寫歌、錄音、上台、被聽見。
//          不能有錢的感覺（不出現硬幣、鈔票、數字），要讓音樂人覺得被尊重；讀者是台下點燈的人。
//          參考：網站本身的極光雜誌配色（夜紫、薰衣草、杏桃、月光米），用來決定色票，不是畫面。
// SUBJECT  一條夜晚的小巷，巷子本身印成五線譜，從寫歌的小屋一路通到舞台；讀者先看到窗邊抱吉他的人。
// STOCK    卡紙；纖維少量（夜裡細節本來就暗）。
// PALETTE  地面 淺 #8c82a3 / 深 #6f6790；巷子紙 #cdc3da；主色（紫系）#a48bc4 #7d68b8 #574781；
//          對比色 杏桃 #ffb28a、橘焰 #ff7a45；窗光月光米 #ffd9a8；植物灰綠 #6f8a72 #55716a；墨 #2a1d33；
//          影子 #2e2672（靛紫）；遠景霧 #1a1440。
// LIGHT    月光從左側 55° 打來（淡藍紫 #c9c8ff），正面補光 0.45，影子靛紫；路燈、窗、燈籠是暖色實光。
// LENS     fov 26，俯角 46–48；清楚的帶約 40%；1080p 最大模糊 16px；每一站畫面下緣有近景植物壓邊。
// FORMAT   網頁全螢幕，橫式為主；直式手機鏡頭拉遠、主體往上移，讓出底部的文字卡。
// GROUND   石板與柏油的紙面；巷子是撕紙長條，上面印五線譜和音符；小屋前的磚埕、錄音室前的地磚、舞台前的廣場鋪面。
// LAYOUT   巷子從右下彎到左上（彎兩次以上）；四站：小屋（右下）→ 錄音室（中）→ 舞台（左上）→ 舞台前的聽眾。
//          巷子兩側成群擺：榕樹、盆栽、機車、郵筒、路燈、長椅、自動販賣機、直立招牌、矮牆、貓。
// MOTION   每一站在鏡頭快到時立起來（近的先起），彈 10% 左右、約 1 秒停住；上一步時反向摺下。
//          鏡頭在兩站之間滑行 2.8 秒，中途微微抬高；最後拉遠看整條巷子。
// LIFE     從屋頂、錄音室、舞台背後飄起的紙音符；燈一盞盞亮起（帶一點閃爍）；植物隨風輕擺。
// TYPES    小屋、錄音室、店屋：箱型摺（boxFold）；舞台：平台（platform）；樹：十字插片；人物、唱機、器材：單張或疊卡。
// SOUND    紙張翻摺聲（範本內建）＋ 毛氈鋼琴，隨站數加厚：哼唱 → 加和弦 → 加低音；燈亮時一個豎琴音。
// BANNED   look.md 的假紙特徵；硬幣、鈔票、金額、任何「算帳」的畫面；真實音樂人的長相。
// QA       每一站的定格、立起一半的畫面、最後的全景，橫式 1600x900 與直式 900x1600。

import * as P2 from './papercraft/lib/paperkit-2d.js';
import { makeCard, boxFold, platform, clusterLayout } from './papercraft/lib/paperkit-3d.js';
import { createHarness, MOODS } from './harness.js';

const C = {
  ground: '#8c82a3', groundD: '#6f6790', groundW: '#9a8ea6', lane: '#cdc3da', laneInk: '#4a3a62',
  lilac: '#a48bc4', violet: '#7d68b8', plum: '#574781', plumD: '#3e3260',
  apricot: '#ffb28a', flame: '#ff7a45', moon: '#ffd9a8', window: '#ffcf8a',
  sage: '#6f8a72', teal: '#55716a', sageL: '#93a88f', ink: '#2a1d33', cream: '#f1e6da', brick: '#b0705a', red: '#c8463a', green: '#3f7a5c',
};
const MOOD = {
  key: '#c9c8ff', ki: 1.7, dir: [-0.82, 0.6, 0.5], fill: '#8a80d0', fi: 0.75, sky: '#4a3e9a', skyG: '#241c3a', si: 0.85, leak: '#2e2672', wrap: 0.4, glow: 1.4, lamp: 4.5,
  post: { exposure: 0.98, tint: [1.0, 0.97, 1.04], saturation: 1.08, haze: '#1a1440', hazeStart: 16, hazeEnd: 70, hazeAmount: 0.8, vignette: 0.14, vignetteColor: '#0c0816', shadowTint: '#1c1648', shadowLift: 0.04 },
};

// ---- 舞台：巷子、四站、鏡頭位置 ---------------------------------------------------------------------------------
const LANE = P2.pathLine([[34, 30], [24, 16], [15, 7], [7, 0], [1, -6], [-4, -13], [-11, -20], [-17, -25]], { step: 0.4 });
const PLAZA = { x: -21, z: -29.5, rx: 11, rz: 5.6 };
// 稅金之河：從畫面下緣的住家那頭流進來，沿著巷子的左手邊，流到舞台旁的池子（不和巷子交叉）
const RIVER = P2.pathLine([[21, 44], [15, 28], [9, 17], [3, 9], [-3, 3.2], [-12, 1], [-20, -5], [-27, -13], [-33, -20]], { step: 0.4 });
const POND = { x: -37, z: -23, rx: 5.6, rz: 3.6 };
const RIVER_LEN = RIVER.pts.reduce((a, p, i) => (i ? a + Math.hypot(p[0] - RIVER.pts[i - 1][0], p[1] - RIVER.pts[i - 1][1]) : 0), 0);
const inPond = (x, z, k = 1) => ((x - POND.x) / (POND.rx * k)) ** 2 + ((z - POND.z) / (POND.rz * k)) ** 2 < 1;
const S = [
  { x: 19, z: 1, view: { t: [16.5, 1.6, 3.5], az: 7, dist: 40 } },          // 1 寫歌的小屋
  { x: -6, z: -7, view: { t: [-4, 1.6, -3.2], az: -5, dist: 44 } },          // 2 錄音室與河
  { x: -21, z: -36, view: { t: [-21, 2.2, -34], az: 0, dist: 42 } },         // 3 舞台
  { x: -21, z: -29, view: { t: [-21, 1.6, -31.5], az: 0, dist: 54 } },       // 4 聽眾
];
const FINAL = { t: [-2, 1, -13], az: 8, dist: 84 };
const COVER = { t: [16.5, 1.6, 3.5], az: 7, dist: 34 };

const H = createHarness({
  ground: C.ground, stock: '#f3ecf0', bounds: { x0: -74, x1: 70, z0: -84, z1: 44 },
  view: { pitch: 47, dist: 40, target: COVER.t, fov: 26 },
  light: { shadowExtent: 75, mapSize: 4096 },
  moods: { ...MOODS, violet: MOOD }, mood: 'violet', autoOpen: false, roam: true, crossTurn: 30,
});
const { THREE } = H;
// 摺紙是同步的，一口氣摺完會卡住主執行緒好幾秒，loading 時按「略過」沒反應（首頁和這頁同源，連外層也一起卡）。
// 每摺一段就看看時間，超過 50ms 讓出一下，按鈕才接得到。模組頂層可以 await，index.html 的 import() 會等全部摺完
let lastBreath = performance.now();
const breathe = async () => { if (performance.now() - lastBreath < 50) return; await new Promise((r) => setTimeout(r, 0)); lastBreath = performance.now(); };
const D = P2.draw2;
let rnd = P2.rng(11);
const between = (a, b) => a + rnd() * (b - a);
const pick = (a) => a[Math.floor(rnd() * a.length)];

// 每個 popup 歸到一站：鏡頭到那一站時才立起來
const STATION = [[], [], [], [], []];      // 0 不用；1..4
const nearestStation = (x, z) => { let b = 1, d = Infinity; S.forEach((s, i) => { if (i === 3) return; const dd = Math.hypot(x - s.x, z - s.z); if (dd < d) { d = dd; b = i + 1; } }); return b; };
let forceStation = 0;
function put(pts, paint, o = {}) {
  const h = H.popup(pts, paint, o);
  const st = o.station || forceStation || nearestStation(o.wx ?? o.x, o.wz ?? o.z);
  STATION[st].push(h); h.station = st;
  return h;
}

// 會發光的東西：一開始全暗，站到了才一盞盞亮（燈亮的曲線：往上衝一點、閃一下再穩住）
const GLOW = [];
function glowable(obj, level = 1.3, station = 1, delay = 0) {
  const fns = []; obj.traverse((o) => { if (o.userData.setGlow) fns.push(o.userData.setGlow); });
  fns.forEach((f) => f(0));
  const g = { fns, level, station, delay, t0: -1, v: 0, on: false }; GLOW.push(g); return g;
}
const LAMPS = [];   // [index in H.lamp order, station, delay]
function lampAt(x, y, z, k, dist, station, delay = 0) { H.lamp(x, y, z, k, dist); LAMPS.push({ i: LAMPS.length, station, delay, k, t0: -1, on: false }); }

// keep-out：巷子、廣場、各站
const keep = [];
const mark = (x, z, r) => keep.push([x, z, r]);
const inPlaza = (x, z, k = 1) => ((x - PLAZA.x) / (PLAZA.rx * k)) ** 2 + ((z - PLAZA.z) / (PLAZA.rz * k)) ** 2 < 1;
const free = (x, z, m = 0) => LANE.dist(x, z) > 2.3 + m && RIVER.dist(x, z) > 2.6 + m && !inPond(x, z, 1.25) && !inPlaza(x, z, 1.08) && keep.every(([kx, kz, r]) => Math.hypot(x - kx, z - kz) > r + m);

// ---- 印好的地面 -------------------------------------------------------------------------------------------------
H.printGround(({ g, ppu, X, Z, rnd: r, washes, torn, bandOf, drifts, water }) => {
  washes([C.ground, C.groundD, C.groundW, C.ground, '#857aa0']);
  // 遠處幾塊深一點的草地（撕紙邊）
  for (const [cx, cz, rx, rz] of [[40, -20, 14, 9], [-50, 10, 16, 10], [10, -48, 13, 8], [-48, -55, 15, 9], [44, 26, 12, 7], [-30, 28, 14, 8]]) {
    const pts = Array.from({ length: 36 }, (_, i) => { const a = i / 36 * 6.283, w = 1 + 0.08 * Math.sin(a * 3 + cx) + 0.05 * Math.sin(a * 7); return [cx + Math.cos(a) * rx * w, cz + Math.sin(a) * rz * w]; });
    torn(pts, P2.rgba('#6c7d70', 0.55), 'rgba(236,228,240,0.35)');
  }
  // 小屋前的磚埕
  { const pts = [[13.5, 5.5], [25, 4.8], [25.5, -2.5], [14, -2]]; torn(pts, P2.rgba('#b98d7e', 0.75)); }
  // 錄音室前的地磚
  { const pts = [[-12, -2.2], [0.5, -2.6], [0.8, -10], [-12.5, -10.5]]; torn(pts, P2.rgba('#a6a0b8', 0.8)); }
  // 舞台前的廣場
  torn(Array.from({ length: 48 }, (_, i) => { const a = i / 48 * 6.283, w = 1 + 0.04 * Math.sin(a * 5); return [PLAZA.x + Math.cos(a) * PLAZA.rx * 1.12 * w, PLAZA.z + Math.sin(a) * PLAZA.rz * 1.25 * w]; }), P2.rgba('#b4a9c2', 0.85));
  // 地磚、鋪面的縫
  g.save(); g.strokeStyle = P2.rgba(C.plumD, 0.28); g.lineWidth = 0.07 * ppu;
  for (let x = -12; x < 1; x += 1.3) { g.beginPath(); g.moveTo(X(x), Z(-2.4)); g.lineTo(X(x + 0.2), Z(-10.2)); g.stroke(); }
  for (let z = -3.5; z > -10.4; z -= 1.3) { g.beginPath(); g.moveTo(X(-12.2), Z(z)); g.lineTo(X(0.6), Z(z - 0.15)); g.stroke(); }
  for (let k = 0; k < 140; k++) { const a = r() * 6.283, rr = Math.sqrt(r()), x = PLAZA.x + Math.cos(a) * PLAZA.rx * 1.05 * rr, z = PLAZA.z + Math.sin(a) * PLAZA.rz * 1.15 * rr, s = (0.35 + r() * 0.35) * ppu;
    g.strokeStyle = P2.rgba(C.plumD, 0.22); g.strokeRect(X(x) - s, Z(z) - s * 0.6, s * 2, s * 1.2); }
  g.strokeStyle = P2.rgba('#7a4a3e', 0.35);
  for (let z = 4.6; z > -2.2; z -= 0.7) { g.beginPath(); g.moveTo(X(13.8), Z(z)); g.lineTo(X(25.2), Z(z - 0.3)); g.stroke(); }
  g.restore();
  // 巷子：撕紙長條，邊上一圈深一點，中間印五線譜和音符
  torn(bandOf(LANE.pts, (t) => 2.15 + Math.sin(t * 19) * 0.12), P2.rgba(P2.shade(C.lane, -0.25), 0.6), 'rgba(0,0,0,0)');
  torn(bandOf(LANE.pts, (t) => 1.75 + Math.sin(t * 23) * 0.1), C.lane);
  const pts = LANE.pts, norm = (i) => { const [ax, az] = pts[Math.max(0, i - 1)], [bx, bz] = pts[Math.min(pts.length - 1, i + 1)], tx = bx - ax, tz = bz - az, n = Math.hypot(tx, tz) || 1; return [-tz / n, tx / n, tx / n, tz / n]; };
  g.strokeStyle = P2.rgba(C.laneInk, 0.42); g.lineWidth = 0.06 * ppu; g.lineCap = 'round';
  for (let l = -2; l <= 2; l++) {
    g.beginPath();
    pts.forEach(([x, z], i) => { const [nx, nz] = norm(i), o = l * 0.42 + Math.sin(i * 0.11 + l) * 0.03; (i ? g.lineTo : g.moveTo).call(g, X(x + nx * o), Z(z + nz * o)); });
    g.stroke();
  }
  // 音符：每隔一段印一顆（實心符頭＋符桿），偶爾一條小節線
  for (let i = 8, k = 0; i < pts.length - 4; i += 7 + Math.floor(r() * 6), k++) {
    const [x, z] = pts[i], [nx, nz, tx, tz] = norm(i);
    if (k % 6 === 5) { g.strokeStyle = P2.rgba(C.laneInk, 0.5); g.lineWidth = 0.08 * ppu; g.beginPath(); g.moveTo(X(x - nx * 0.84), Z(z - nz * 0.84)); g.lineTo(X(x + nx * 0.84), Z(z + nz * 0.84)); g.stroke(); continue; }
    const step = Math.round((r() - 0.5) * 8) * 0.21, hx = x + nx * step, hz = z + nz * step, ang = Math.atan2(tz, tx) - 0.4;
    g.fillStyle = P2.rgba(C.laneInk, 0.62);
    g.beginPath(); g.ellipse(X(hx), Z(hz), 0.25 * ppu, 0.17 * ppu, ang, 0, 7); g.fill();
    const sx = hx + tx * 0.22, sz = hz + tz * 0.22;
    g.strokeStyle = P2.rgba(C.laneInk, 0.62); g.lineWidth = 0.06 * ppu;
    g.beginPath(); g.moveTo(X(sx), Z(sz)); g.lineTo(X(sx + nx * 1.0), Z(sz + nz * 1.0)); g.stroke();
  }
  // 河：撕紙的淺色河岸、靛藍的水、深一點的河心、順著水流的漣漪
  water(bandOf(RIVER.pts, (t) => 1.7 + Math.sin(t * 17) * 0.18), { colors: ['#5b6aa6', '#3f4c88'], rim: '#cfc6dc', rimPts: bandOf(RIVER.pts, (t) => 2.25 + Math.sin(t * 13) * 0.2), deepPts: bandOf(RIVER.pts, 0.7), marks: 'ripples', markColor: 'rgba(225,220,255,0.75)', flow: -0.9 });
  const pondPts = (k) => Array.from({ length: 40 }, (_, i) => { const a = i / 40 * 6.283, w = 1 + 0.07 * Math.sin(a * 3 + 1) + 0.05 * Math.sin(a * 5); return [POND.x + Math.cos(a) * POND.rx * k * w, POND.z + Math.sin(a) * POND.rz * k * w]; });
  water(pondPts(1), { colors: ['#5b6aa6', '#3f4c88'], rim: '#cfc6dc', rimPts: pondPts(1.18), deepPts: pondPts(0.55), marks: 'ripples', markColor: 'rgba(225,220,255,0.75)' });
  // 錄音室門口拖出來的線（印在地上）
  g.strokeStyle = P2.rgba(C.ink, 0.5); g.lineWidth = 0.09 * ppu; g.beginPath();
  for (let t = 0; t <= 1; t += 0.02) { const x = -2.8 + t * 3.4, z = -4.2 + Math.sin(t * 9) * 0.35 + t * 1.2; (t ? g.lineTo : g.moveTo).call(g, X(x), Z(z)); } g.stroke();
  // 小石子、草尖、月光米的小花，聚成一片一片
  drifts((x, y) => {
    const q = r();
    if (q < 0.55) { g.strokeStyle = P2.rgba(q < 0.3 ? '#5f735f' : '#7c8f76', 0.7); g.lineWidth = 1.4; g.beginPath(); g.moveTo(x, y); g.lineTo(x + (r() - 0.5) * 3, y - 4 - r() * 4); g.stroke(); }
    else if (q < 0.8) { g.fillStyle = P2.rgba(r() < 0.5 ? '#5a5070' : '#b3a8c4', 0.6); g.beginPath(); g.ellipse(x, y, 1.6 + r(), 1.1, r() * 3, 0, 7); g.fill(); }
    else { g.fillStyle = r() < 0.6 ? P2.rgba(C.moon, 0.85) : P2.rgba(C.apricot, 0.8); for (let p = 0; p < 5; p++) { const t = p / 5 * 6.283; g.beginPath(); g.arc(x + Math.cos(t) * 1.8, y + Math.sin(t) * 1.8, 1.3, 0, 7); g.fill(); } }
  });
});

await breathe();
// ---- 共用的印刷手法 ----------------------------------------------------------------------------------------------
const finish = (P, k = 0.35) => { P.marks('dot', { color: '#20142a', alpha: 0.1, size: 0.025, density: 0.4 }); P.innerShade('#1e1430', { alpha: k, blurPx: 8 }); };
const paintParts = (draw, glow = null, k = 0.32) => (P) => { P.parts((g, ink) => draw(g, ink)); if (glow) P.glow((g) => glow(g)); finish(P, k); };
const piece = (draw, { w, h, glow = null, name = '' }) => [P2.fromDrawing((g) => draw(g, () => '#000'), { w, h, name }), paintParts(draw, glow)];

// 人物（約 3.3 高）：正面有兩點眼睛；背面（聽眾）頭髮蓋住整個頭
const SHIRTS = [C.lilac, C.apricot, C.moon, C.sageL, '#d99ab0', C.flame, '#9fb4d8'];
const HAIRS = ['#2a1d33', '#3b2a2a', '#4a3a5a', '#24202e', '#5a3a2a'];
function figureDraw({ shirt, pants = C.plumD, hair = HAIRS[0], back = false, arm = 'down', lantern = false, skin = '#e8c2a8' }) {
  return (g, ink) => {
    g.fillStyle = ink(pants); D.rect(g, -0.36, 0, 0.32, 1.45, 0.08); D.rect(g, 0.04, 0, 0.32, 1.45, 0.08);
    g.fillStyle = ink(P2.shade(pants, -0.3)); D.rect(g, -0.42, 0, 0.4, 0.16, 0.06); D.rect(g, 0.02, 0, 0.4, 0.16, 0.06);
    g.fillStyle = ink(shirt); D.rect(g, -0.5, 1.3, 1.0, 1.3, 0.22);
    g.fillStyle = ink(P2.shade(shirt, -0.12)); D.rect(g, -0.66, 1.45, 0.22, 1.05, 0.1);
    if (arm === 'up') { D.poly(g, [[0.38, 2.4], [0.58, 2.48], [0.9, 3.2], [0.72, 3.28]]); }
    else D.rect(g, 0.44, 1.45, 0.22, 1.05, 0.1);
    g.fillStyle = ink(skin); D.rect(g, -0.12, 2.5, 0.24, 0.25);
    D.ell(g, 0, 2.98, 0.37, 0.4);
    g.fillStyle = ink(hair);
    if (back) D.ell(g, 0, 3.02, 0.4, 0.43);
    else { D.ell(g, 0, 3.2, 0.38, 0.24); D.rect(g, -0.4, 2.85, 0.14, 0.4, 0.06); }
    if (!back) { g.fillStyle = ink(C.ink, 'print'); D.ell(g, -0.13, 2.95, 0.04, 0.05); D.ell(g, 0.13, 2.95, 0.04, 0.05); }
    if (lantern) {
      g.fillStyle = ink(C.ink); D.rect(g, 0.78, 3.1, 0.05, 0.4);
      g.fillStyle = ink(C.apricot); D.ell(g, 0.8, 3.62, 0.3, 0.34);
      g.fillStyle = ink(C.flame); D.rect(g, 0.6, 3.92, 0.4, 0.08); D.rect(g, 0.6, 3.27, 0.4, 0.08);
    }
  };
}
const lanternGlow = (g) => { g.beginPath(); g.ellipse(0.8, 3.62, 0.24, 0.28, 0, 0, 7); g.fill(); };

// ---- 第一站：寫歌的小屋 -----------------------------------------------------------------------------------------
forceStation = 1;
{
  const x = 21, z = -1, w = 6, d = 4.2, wallH = 3.8, roofH = 1.6;
  const front = (P) => {
    const { box } = P;
    P.gradient(P2.shade(C.lilac, 0.1), P2.shade(C.lilac, -0.1));
    P.marks('hatch', { color: P2.shade(C.lilac, -0.35), alpha: 0.2, size: 0.05, angle: 0.02 });
    P.layer((g) => { g.fillRect(box.x0, box.y0, box.w, box.h * 0.12); }, P2.shade(C.plum, 0.1), { lip: 0.6 });            // 牆腳
    P.layer((g) => { g.fillRect(box.x0 + box.w * 0.08, box.y0, box.w * 0.22, box.h * 0.62); }, C.plumD, { lip: 0.8 });     // 門
    P.layer((g) => { g.fillRect(box.x0 + box.w * 0.42, box.y0 + box.h * 0.3, box.w * 0.46, box.h * 0.42); }, P2.shade(C.plum, -0.1), { lip: 0.9 }); // 窗框
    P.layer((g) => { g.fillRect(box.x0 + box.w * 0.45, box.y0 + box.h * 0.33, box.w * 0.4, box.h * 0.36); }, C.window, { lip: 0.5 });             // 窗光
    P.draw((g) => { g.fillStyle = P2.rgba(C.plumD, 0.85); g.fillRect(box.x0 + box.w * 0.645, box.y0 + box.h * 0.33, box.w * 0.018, box.h * 0.36); g.fillRect(box.x0 + box.w * 0.45, box.y0 + box.h * 0.505, box.w * 0.4, box.h * 0.016);
      // 窗裡的剪影：一盞桌燈、一疊紙
      g.fillStyle = P2.rgba('#a0603a', 0.55); g.fillRect(box.x0 + box.w * 0.5, box.y0 + box.h * 0.34, box.w * 0.08, box.h * 0.06); g.fillRect(box.x0 + box.w * 0.73, box.y0 + box.h * 0.34, box.w * 0.07, box.h * 0.09); });
    P.layer((g) => { for (let i = 0; i < 6; i++) { g.fillStyle = i % 2 ? C.cream : C.flame; g.fillRect(box.x0 + box.w * (0.39 + i * 0.085), box.y0 + box.h * 0.74, box.w * 0.085, box.h * 0.1); } }, C.flame, { lip: 0.8 });  // 雨遮
    P.glow((g) => { g.fillRect(box.x0 + box.w * 0.45, box.y0 + box.h * 0.33, box.w * 0.4, box.h * 0.36); g.fillRect(box.x0 + box.w * 0.13, box.y0 + box.h * 0.5, box.w * 0.12, box.h * 0.06); });
    P.layer((g) => { g.fillRect(box.x0 + box.w * 0.13, box.y0 + box.h * 0.5, box.w * 0.12, box.h * 0.06); }, C.window, { lip: 0.3 });              // 門上氣窗
    finish(P, 0.3);
  };
  const gable = (P) => { const { box } = P; P.gradient(P2.shade(C.lilac, -0.05), P2.shade(C.lilac, -0.22)); P.layer((g) => g.fillRect(box.x0 + box.w * 0.35, box.y0 + box.h * 0.35, box.w * 0.3, box.h * 0.22), C.window, { lip: 0.5 }); P.glow((g) => g.fillRect(box.x0 + box.w * 0.35, box.y0 + box.h * 0.35, box.w * 0.3, box.h * 0.22)); finish(P, 0.35); };
  const roof = (P) => { P.gradient(P2.shade(C.plum, 0.12), P2.shade(C.plum, -0.12)); P.marks('scallop', { color: P2.shade(C.plum, -0.4), alpha: 0.6, size: 0.12 }); P.marks('scallop', { color: P2.shade(C.lilac, 0.2), alpha: 0.25, size: 0.12 }); finish(P, 0.3); };
  const node = boxFold({ w, d, wallH, roofH, overhang: 0.3, paper: H.paper, seed: 71, paints: { front, gable, roof }, print: H.cardOpts(x, z) });
  const h = put(null, null, { node, height: wallH + roofH, x, z, yaw: -0.12 });
  glowable(h.group, 1.4, 1, 0.5);
  mark(x, z, 4.6);
  // 屋頂的水塔（插在屋脊上，跟著屋頂摺）
  const tank = makeCard(P2.fromDrawing((g) => { D.rect(g, -0.55, 0.5, 1.1, 1.0, 0.25); D.rect(g, -0.5, 0, 0.12, 0.6); D.rect(g, 0.38, 0, 0.12, 0.6); D.rect(g, -0.55, 0.3, 1.1, 0.1); }, { w: 1.3, h: 1.6, name: 'tank' }),
    { paper: H.paper, seed: 75, thickness: 0.06, edgeWidth: 0.05, folds: ['bottom'], pxPerUnit: 48, back: 'kraft', paint: (P) => { P.gradient('#d8d2e4', '#a49cb8'); P.marks('stripe', { color: '#7f7698', alpha: 0.35, size: 0.12 }); finish(P); } });
  tank.position.set(1.4, -0.3, 0); node.userData.ridge.add(tank);
}
await breathe();
// 窗邊抱吉他的人（坐在凳子上）
{
  const draw = (g, ink) => {
    g.fillStyle = ink('#8a5a3a'); D.rect(g, -0.55, 0, 0.12, 1.1); D.rect(g, 0.35, 0, 0.12, 1.1); D.rect(g, -0.65, 1.0, 1.25, 0.18, 0.05);   // 凳子
    g.fillStyle = ink(C.plumD); D.rect(g, -0.5, 1.12, 1.2, 0.34, 0.12); D.rect(g, 0.38, 0.15, 0.3, 1.2, 0.08);                              // 腿
    g.fillStyle = ink(P2.shade(C.plumD, -0.3)); D.rect(g, 0.32, 0.0, 0.46, 0.18, 0.06);
    g.fillStyle = ink(C.sageL); D.rect(g, -0.5, 1.35, 0.95, 1.25, 0.22);                                                                     // 上衣
    g.fillStyle = ink('#e8c2a8'); D.rect(g, -0.12, 2.5, 0.24, 0.25); D.ell(g, -0.02, 2.98, 0.37, 0.4);
    g.fillStyle = ink('#2a1d33'); D.ell(g, -0.02, 3.18, 0.4, 0.27); D.rect(g, -0.42, 2.7, 0.18, 0.55, 0.08);
    g.fillStyle = ink(C.ink, 'print'); D.ell(g, 0.12, 2.92, 0.035, 0.012); D.ell(g, -0.16, 2.92, 0.035, 0.012);                            // 閉著眼睛在唱
    g.fillStyle = ink('#c9894f'); D.ell(g, 0.05, 1.55, 0.62, 0.5, -0.25); D.ell(g, 0.45, 1.85, 0.42, 0.36, -0.25);                         // 吉他
    g.fillStyle = ink('#3a2418', 'print'); D.ell(g, 0.32, 1.74, 0.12, 0.12);
    g.fillStyle = ink('#6a4024'); D.poly(g, [[0.6, 1.95], [1.55, 2.62], [1.62, 2.52], [0.68, 1.85]]); D.rect(g, 1.48, 2.5, 0.26, 0.18, 0.04);
    g.fillStyle = ink('#e8c2a8'); D.ell(g, 1.2, 2.35, 0.12, 0.11); D.ell(g, 0.1, 1.6, 0.13, 0.12);                                       // 手
  };
  put(...piece(draw, { w: 3.8, h: 3.7, name: 'guitarist' }), { x: 17.2, z: 3.4, scale: 1.05 });
  mark(17.2, 3.4, 1.6);
}
await breathe();
// 腳邊的樂譜紙、小桌、桌燈
{
  const sheetDraw = (g, ink) => { g.fillStyle = ink(C.cream); D.poly(g, [[-0.7, 0], [0.6, 0], [0.75, 1.0], [-0.55, 1.05]]); g.fillStyle = ink(P2.shade(C.cream, -0.06)); D.poly(g, [[-0.3, 0], [0.9, 0.05], [0.95, 0.9], [-0.25, 0.85]]);
    g.fillStyle = ink(C.laneInk, 'print'); for (let i = 0; i < 4; i++) D.rect(g, -0.15, 0.2 + i * 0.16, 0.95, 0.025); D.ell(g, 0.1, 0.36, 0.06, 0.045); D.ell(g, 0.45, 0.52, 0.06, 0.045); D.ell(g, 0.7, 0.28, 0.06, 0.045); };
  put(...piece(sheetDraw, { w: 1.9, h: 1.2, name: 'sheets' }), { x: 15.6, z: 4.6, scale: 0.9 });
  const tableDraw = (g, ink) => { g.fillStyle = ink('#8a5a3a'); D.rect(g, -0.6, 0, 0.12, 1.1); D.rect(g, 0.48, 0, 0.12, 1.1); D.rect(g, -0.75, 1.05, 1.5, 0.16, 0.04);
    g.fillStyle = ink(C.flame); D.poly(g, [[-0.05, 1.2], [0.05, 1.2], [0.1, 1.8], [0.0, 1.85]]); D.poly(g, [[-0.25, 1.75], [0.35, 1.75], [0.18, 2.1], [-0.08, 2.1]]);
    g.fillStyle = ink('#f3e6c8'); D.rect(g, 0.25, 1.21, 0.38, 0.3, 0.03); };
  const tablePts = P2.fromDrawing((g) => tableDraw(g, () => '#000'), { w: 1.7, h: 2.2, name: 'table' });
  const t = put(tablePts, paintParts(tableDraw, (g) => { g.beginPath(); g.ellipse(0.05, 1.7, 0.22, 0.12, 0, 0, 7); g.fill(); }), { x: 19.3, z: 3.9 });
  glowable(t.group, 1.6, 1, 0.9);
  mark(19.3, 3.9, 1.0);
}

await breathe();
// ---- 第二站：錄音室 --------------------------------------------------------------------------------------------
forceStation = 2;
{
  const x = -6.5, z = -9, w = 8, d = 5, wallH = 4.2, roofH = 0.9;
  const front = (P) => {
    const { box } = P;
    P.gradient(P2.shade(C.violet, 0.06), P2.shade(C.violet, -0.14));
    P.marks('panel', { color: P2.shade(C.violet, -0.4), alpha: 0.28, size: 0.22 });
    P.layer((g) => g.fillRect(box.x0 + box.w * 0.08, box.y0 + box.h * 0.22, box.w * 0.56, box.h * 0.52), C.plumD, { lip: 0.9 });
    P.layer((g) => g.fillRect(box.x0 + box.w * 0.1, box.y0 + box.h * 0.25, box.w * 0.52, box.h * 0.46), C.window, { lip: 0.4 });
    P.draw((g) => {   // 窗裡：麥克風、戴耳機唱歌的剪影、譜架
      g.fillStyle = P2.rgba('#5a3050', 0.55);
      const bx = box.x0 + box.w * 0.24, by = box.y0 + box.h * 0.25;
      g.fillRect(bx, by, box.w * 0.012, box.h * 0.26); g.beginPath(); g.ellipse(bx + box.w * 0.006, by + box.h * 0.3, box.w * 0.025, box.h * 0.05, 0, 0, 7); g.fill();
      g.beginPath(); g.ellipse(box.x0 + box.w * 0.37, by + box.h * 0.33, box.w * 0.045, box.h * 0.07, 0, 0, 7); g.fill();
      g.fillRect(box.x0 + box.w * 0.32, by, box.w * 0.1, box.h * 0.26);
      g.fillRect(box.x0 + box.w * 0.5, by, box.w * 0.01, box.h * 0.2); g.fillRect(box.x0 + box.w * 0.47, by + box.h * 0.2, box.w * 0.07, box.h * 0.06);
    });
    P.layer((g) => g.fillRect(box.x0 + box.w * 0.72, box.y0, box.w * 0.2, box.h * 0.62), C.plumD, { lip: 0.8 });       // 門
    P.layer((g) => g.fillRect(box.x0 + box.w * 0.7, box.y0 + box.h * 0.72, box.w * 0.24, box.h * 0.12), C.ink, { lip: 0.5 });   // 錄音中的燈箱
    P.layer((g) => g.fillRect(box.x0 + box.w * 0.72, box.y0 + box.h * 0.74, box.w * 0.2, box.h * 0.08), C.red, { lip: 0.3 });
    P.draw((g) => { g.fillStyle = P2.rgba('#ffe6d0', 0.9); g.beginPath(); g.arc(box.x0 + box.w * 0.82, box.y0 + box.h * 0.78, box.h * 0.025, 0, 7); g.fill(); });
    P.glow((g) => { g.fillRect(box.x0 + box.w * 0.1, box.y0 + box.h * 0.25, box.w * 0.52, box.h * 0.46); g.fillRect(box.x0 + box.w * 0.72, box.y0 + box.h * 0.74, box.w * 0.2, box.h * 0.08); });
    finish(P, 0.3);
  };
  const gable = (P) => { P.gradient(P2.shade(C.violet, -0.08), P2.shade(C.violet, -0.26)); P.marks('panel', { color: P2.shade(C.violet, -0.45), alpha: 0.3, size: 0.2 }); finish(P); };
  const roof = (P) => { P.gradient(P2.shade(C.plumD, 0.15), C.plumD); P.marks('rivet', { color: P2.shade(C.plumD, -0.4), alpha: 0.6, size: 0.12 }); finish(P); };
  const node = boxFold({ w, d, wallH, roofH, overhang: 0.25, paper: H.paper, seed: 91, paints: { front, gable, roof }, print: H.cardOpts(x, z) });
  const h = put(null, null, { node, height: wallH + roofH, x, z, yaw: 0.08 });
  glowable(h.group, 1.4, 2, 0.6);
  mark(x, z, 5.6);
}
await breathe();
// 錄音室門口的小小演奏會：有人吹薩克斯風，有人放唱片，有人坐在凳子上聽
{
  // 吹薩克斯風的人
  const sax = (g, ink) => {
    figureDraw({ shirt: C.apricot, hair: HAIRS[3] })(g, ink);
    g.fillStyle = ink('#e0b04a');
    D.poly(g, [[0.06, 2.74], [0.2, 2.72], [0.44, 2.36], [0.32, 2.3]]);              // 吹嘴與脖子
    D.poly(g, [[0.32, 2.36], [0.47, 2.38], [0.52, 1.26], [0.36, 1.22]]);            // 管身
    D.ell(g, 0.58, 1.2, 0.24, 0.17);                                                 // 底部彎管
    D.poly(g, [[0.62, 1.1], [0.82, 1.16], [0.96, 1.76], [0.72, 1.8]]);              // 往上翻的喇叭口
    D.ell(g, 0.85, 1.82, 0.22, 0.1);
    g.fillStyle = ink('#8a5a2a', 'print'); for (let i = 0; i < 5; i++) D.ell(g, 0.43 - i * 0.008, 2.1 - i * 0.18, 0.045, 0.035);
    g.fillStyle = ink('#3a2418', 'print'); D.ell(g, 0.85, 1.82, 0.13, 0.05);
    g.fillStyle = ink('#e8c2a8'); D.ell(g, 0.34, 2.1, 0.13, 0.12); D.ell(g, 0.5, 1.6, 0.13, 0.12);   // 手按著鍵
  };
  put(...piece(sax, { w: 2.7, h: 3.6, name: 'sax player' }), { x: -3.6, z: -4.3, scale: 1.25 });
  mark(-3.6, -4.3, 1.6);
  // 坐在凳子上聽的人（閉著眼睛，手擱在膝上）
  const listener = ({ shirt, hair, pants = C.plumD }) => (g, ink) => {
    g.fillStyle = ink('#8a5a3a'); D.rect(g, -0.55, 0, 0.12, 1.1); D.rect(g, 0.35, 0, 0.12, 1.1); D.rect(g, -0.65, 1.0, 1.25, 0.18, 0.05);   // 凳子
    g.fillStyle = ink(pants); D.rect(g, -0.5, 1.12, 1.2, 0.34, 0.12); D.rect(g, 0.38, 0.15, 0.3, 1.2, 0.08);                             // 腿
    g.fillStyle = ink(P2.shade(pants, -0.3)); D.rect(g, 0.32, 0.0, 0.46, 0.18, 0.06);
    g.fillStyle = ink(shirt); D.rect(g, -0.5, 1.35, 0.95, 1.25, 0.22);                                                                    // 上衣
    g.fillStyle = ink(P2.shade(shirt, -0.14)); D.poly(g, [[-0.08, 2.42], [0.14, 2.46], [0.64, 1.52], [0.46, 1.44]]);                   // 手臂擱到膝上
    g.fillStyle = ink('#e8c2a8'); D.ell(g, 0.58, 1.46, 0.13, 0.12); D.rect(g, -0.12, 2.5, 0.24, 0.25); D.ell(g, -0.02, 2.98, 0.37, 0.4);
    g.fillStyle = ink(hair); D.ell(g, -0.02, 3.18, 0.4, 0.27); D.rect(g, -0.42, 2.7, 0.18, 0.55, 0.08);
    g.fillStyle = ink(C.ink, 'print'); D.ell(g, 0.12, 2.94, 0.05, 0.012); D.ell(g, -0.16, 2.94, 0.05, 0.012); D.ell(g, -0.02, 2.76, 0.07, 0.018);   // 閉眼、微笑
  };
  put(...piece(listener({ shirt: C.sageL, hair: HAIRS[1] }), { w: 2.0, h: 3.5, name: 'listener' }), { x: -0.9, z: -3.1, scale: 1.2 });
  mark(-0.9, -3.1, 1.3);
  put(...piece(listener({ shirt: '#d99ab0', hair: HAIRS[4] }), { w: 2.0, h: 3.5, name: 'listener 2' }), { x: -7.6, z: -2.7, scale: 1.15 });
  mark(-7.6, -2.7, 1.3);
  // 木箱上的手提唱機，掀開的蓋子朝後
  const player = (g, ink) => {
    g.fillStyle = ink('#8a5a3a'); D.rect(g, -0.85, 0, 1.7, 1.0, 0.06);                                                                   // 木箱
    g.fillStyle = ink('#5a3a22', 'print'); D.rect(g, -0.8, 0.32, 1.6, 0.05); D.rect(g, -0.8, 0.66, 1.6, 0.05);
    g.fillStyle = ink(P2.shade(C.plum, 0.15)); D.poly(g, [[-0.72, 1.35], [0.72, 1.35], [0.62, 2.25], [-0.62, 2.25]]);                   // 蓋子
    g.fillStyle = ink(C.cream); D.rect(g, -0.75, 0.98, 1.5, 0.42, 0.06);                                                                  // 唱機
    g.fillStyle = ink('#241a2e'); D.ell(g, -0.12, 1.46, 0.5, 0.13);                                                                       // 唱片
    g.fillStyle = ink(C.flame, 'print'); D.ell(g, -0.12, 1.46, 0.14, 0.04);
    g.fillStyle = ink('#c9c2d8'); D.poly(g, [[0.5, 1.42], [0.58, 1.42], [0.2, 1.62], [0.15, 1.58]]);                                   // 唱臂
    g.fillStyle = ink(C.flame, 'print'); D.ell(g, 0.5, 1.15, 0.06, 0.06); D.ell(g, 0.32, 1.15, 0.06, 0.06);
  };
  put(...piece(player, { w: 1.9, h: 2.4, name: 'record player' }), { x: -5.7, z: -3.2, scale: 1.15 });
  mark(-5.7, -3.2, 1.1);
  // 麥克風架、兩支喇叭
  const mic = (g, ink) => { g.fillStyle = ink('#3a2e4a'); D.rect(g, -0.06, 0.1, 0.12, 2.6); D.poly(g, [[-0.6, 0], [0.6, 0], [0.08, 0.25], [-0.08, 0.25]]); D.poly(g, [[0, 2.6], [0.7, 3.0], [0.66, 3.1], [-0.04, 2.7]]);
    g.fillStyle = ink('#c9c2d8'); D.ell(g, 0.78, 3.14, 0.16, 0.22, -0.5); };
  put(...piece(mic, { w: 2.1, h: 3.5, name: 'mic' }), { x: -9.2, z: -3.4 });
  mark(-9.2, -3.4, 0.9);
  const spk = (g, ink) => { g.fillStyle = ink('#2e2440'); D.rect(g, -0.6, 0, 1.2, 1.9, 0.08); g.fillStyle = ink('#4a3e62'); D.ell(g, 0, 0.62, 0.42, 0.42); D.ell(g, 0, 1.45, 0.24, 0.24); g.fillStyle = ink(C.apricot, 'print'); D.ell(g, 0, 0.62, 0.12, 0.12); };
  for (const [sx, sz] of [[-12.2, -4.2], [-11.0, -3.4]]) { put(...piece(spk, { w: 1.3, h: 2.0, name: 'speaker' }), { x: sx, z: sz, scale: sx < -12 ? 1.1 : 0.85 }); mark(sx, sz, 0.9); }
}

await breathe();
// ---- 第三站：舞台 -----------------------------------------------------------------------------------------------
forceStation = 3;
let stageDeck = null, stageH = null;
{
  const x = -21, z = -34, w = 14, d = 5, h = 1.3;
  const face = (P) => { const { box } = P; P.gradient(C.plumD, P2.shade(C.plumD, -0.25)); P.marks('stripe', { color: P2.shade(C.plumD, -0.4), alpha: 0.35, size: 0.18 });
    P.layer((g) => g.fillRect(box.x0, box.y1 - box.h * 0.18, box.w, box.h * 0.18), C.flame, { lip: 0.7 }); finish(P); };
  const deck = (P) => { P.gradient('#6a5a52', '#4e4040'); P.marks('brick', { color: '#3a2c2c', alpha: 0.35, size: 0.06 }); finish(P, 0.2); };
  const node = platform({ w, d, h, paper: H.paper, seed: 131, paints: { face, deck, support: face }, print: H.cardOpts(x, z) });
  stageH = put(null, null, { node, height: h, x, z, level: true, yaw: 0 });
  stageDeck = node.userData.deck;
  mark(x, z - d / 2, 8.5);
}
await breathe();
// 舞台背板：紫色布幕、一串小燈泡、一彎月亮
{
  const W = 15, Hh = 6.2;
  const pts = P2.roughen([[-W / 2, 0], [W / 2, 0], [W / 2, Hh * 0.92], [W * 0.25, Hh], [-W * 0.25, Hh], [-W / 2, Hh * 0.92]], P2.rng(3), { amp: 0.04 });
  const bulbs = []; for (let i = 0; i <= 22; i++) { const t = i / 22, bx = -W / 2 + 0.5 + t * (W - 1), by = Hh * 0.8 - Math.sin(t * Math.PI) * 0.7 - Math.abs(Math.sin(t * Math.PI * 4)) * 0.35; bulbs.push([bx, by]); }
  const paint = (P) => {
    const { box } = P;
    P.gradient(P2.shade(C.violet, -0.05), P2.shade(C.plum, -0.2));
    P.layer((g) => { for (let i = 0; i < 9; i++) { const x0 = box.x0 + i * box.w / 9; g.beginPath(); g.moveTo(x0, box.y0); g.quadraticCurveTo(x0 + box.w / 18, box.y0 + box.h * 0.5, x0, box.y1); g.lineTo(x0 + box.w / 9 * 0.45, box.y1); g.quadraticCurveTo(x0 + box.w / 18 * 1.5, box.y0 + box.h * 0.5, x0 + box.w / 9 * 0.45, box.y0); g.fill(); } }, P2.shade(C.violet, 0.12), { lip: 0.7, shadow: 0.8 });   // 布幕的褶
    P.layer((g) => { g.beginPath(); g.arc(3.8, Hh * 0.5, 1.2, 0, 7); g.fill(); }, C.moon, { lip: 0.6 });
    P.layer((g) => { g.beginPath(); g.arc(4.25, Hh * 0.56, 1.05, 0, 7); g.fill(); }, P2.shade(C.violet, -0.02), { lip: 0.4 });
    P.layer((g) => { g.beginPath(); g.ellipse(-4.2, Hh * 0.46, 2.4, 0.22, -0.05, 0, 7); g.fill(); g.beginPath(); g.ellipse(-3.6, Hh * 0.38, 1.9, 0.17, 0.04, 0, 7); g.fill(); }, C.flame, { lip: 0.6 });   // 月升 logo 的兩道光帶
    P.draw((g) => { g.strokeStyle = P2.rgba(C.ink, 0.7); g.lineWidth = 0.04; g.beginPath(); bulbs.forEach(([bx, by], i) => (i ? g.lineTo : g.moveTo).call(g, bx, by + 0.12)); g.stroke(); });
    P.layer((g) => { for (const [bx, by] of bulbs) { g.beginPath(); g.arc(bx, by, 0.15, 0, 7); g.fill(); } }, C.window, { lip: 0.4, shadow: 0.6 });
    P.glow((g) => { for (const [bx, by] of bulbs) { g.beginPath(); g.arc(bx, by, 0.13, 0, 7); g.fill(); } g.globalAlpha = 0.35; g.beginPath(); g.arc(3.8, Hh * 0.5, 1.2, 0, 7); g.fill(); });
    finish(P, 0.35);
  };
  const h = put(pts, paint, { x: -21, z: -39.4, yaw: 0, level: true });
  glowable(h.group, 1.5, 3, 1.4);
}
await breathe();
// 台上的人：主唱、吉他手、鼓手、鍵盤手（站在舞台的台面上）
{
  const base = stageH.order + 0.4;
  const singer = figureDraw({ shirt: C.moon, hair: HAIRS[2], arm: 'up' });
  const singerAll = (g, ink) => { singer(g, ink); g.fillStyle = ink('#3a2e4a'); D.rect(g, -1.05, 0, 1.3, 0.08); D.rect(g, -0.85, 0, 0.08, 2.7); D.poly(g, [[-1.1, 0], [-0.55, 0], [-0.78, 0.16]]); g.fillStyle = ink('#c9c2d8'); D.ell(g, -0.62, 2.95, 0.12, 0.16, -0.5); D.poly(g, [[-0.85, 2.65], [-0.62, 2.85], [-0.66, 2.9], [-0.88, 2.72]]); };
  put(...piece(singerAll, { w: 2.6, h: 3.5, name: 'singer' }), { parent: stageDeck, x: -0.6, z: -1.3, order: base, wx: -21.6, wz: -35.3, station: 3 });
  const gt = figureDraw({ shirt: C.apricot, hair: HAIRS[1] });
  const gtAll = (g, ink) => { gt(g, ink); g.fillStyle = ink('#7a3a3a'); D.ell(g, 0.05, 1.5, 0.55, 0.44, -0.3); D.ell(g, 0.4, 1.78, 0.36, 0.3, -0.3); g.fillStyle = ink('#3a2418'); D.poly(g, [[0.5, 1.9], [1.45, 2.55], [1.5, 2.45], [0.58, 1.8]]); g.fillStyle = ink('#e8c2a8'); D.ell(g, 1.15, 2.32, 0.11, 0.1); };
  put(...piece(gtAll, { w: 3.3, h: 3.5, name: 'guitar player' }), { parent: stageDeck, x: -4.4, z: -1.8, order: base + 0.1, wx: -25.4, wz: -35.8, station: 3 });
  const drum = (g, ink) => {
    figureDraw({ shirt: '#9fb4d8', hair: HAIRS[3] })(g, ink);
    g.fillStyle = ink('#c9c2d8'); D.rect(g, -1.45, 0, 2.9, 0.1); D.ell(g, -1.25, 2.4, 0.55, 0.1); D.rect(g, -1.28, 0, 0.07, 2.4); D.ell(g, 1.3, 2.1, 0.5, 0.09); D.rect(g, 1.27, 0, 0.07, 2.1);
    g.fillStyle = ink(C.flame); D.ell(g, -0.75, 1.55, 0.36, 0.26); D.ell(g, 0.75, 1.55, 0.36, 0.26);
    g.fillStyle = ink(C.cream); D.ell(g, 0, 0.92, 0.92, 0.92);
    g.fillStyle = ink(C.flame); D.ell(g, 0, 0.92, 0.72, 0.72);
    g.fillStyle = ink(C.cream, 'print'); D.ell(g, -0.05, 0.98, 0.3, 0.3); g.fillStyle = ink(C.flame, 'print'); D.ell(g, 0.06, 1.04, 0.26, 0.26);
  };
  put(...piece(drum, { w: 3.9, h: 3.5, name: 'drums' }), { parent: stageDeck, x: 2.2, z: -3.4, order: base - 0.2, wx: -18.8, wz: -37.4, station: 3 });
  const key = (g, ink) => {
    figureDraw({ shirt: '#d99ab0', hair: HAIRS[4] })(g, ink);
    g.fillStyle = ink('#3a2e4a'); D.poly(g, [[-0.9, 0], [-0.78, 0], [0.82, 1.3], [0.7, 1.3]]); D.poly(g, [[0.9, 0], [0.78, 0], [-0.82, 1.3], [-0.7, 1.3]]);
    g.fillStyle = ink('#2a2232'); D.rect(g, -1.1, 1.3, 2.2, 0.3, 0.05); g.fillStyle = ink(C.cream, 'print'); D.rect(g, -1.0, 1.36, 2.0, 0.12);
  };
  put(...piece(key, { w: 2.4, h: 3.5, name: 'keys' }), { parent: stageDeck, x: 4.8, z: -2.0, order: base + 0.05, wx: -16.2, wz: -36, station: 3 });
  // 兩側音箱堆
  const stackPaint = (P) => { P.gradient('#3a2e4a', '#2a2036'); P.marks('panel', { color: '#1a1424', alpha: 0.5, size: 0.3 }); finish(P); };
  const spk = (g, ink) => { g.fillStyle = ink('#2e2440'); D.rect(g, -0.9, 0, 1.8, 3.4, 0.08); g.fillStyle = ink('#4a3e62'); D.ell(g, 0, 0.85, 0.62, 0.62); D.ell(g, 0, 2.25, 0.62, 0.62); g.fillStyle = ink(C.apricot, 'print'); D.ell(g, 0, 0.85, 0.16, 0.16); D.ell(g, 0, 2.25, 0.16, 0.16); D.rect(g, -0.7, 3.0, 1.4, 0.06); };
  for (const sx of [-30, -12]) { put(...piece(spk, { w: 1.9, h: 3.5, name: 'stack' }), { x: sx, z: -33.6, scale: 1.1 }); mark(sx, -33.6, 1.4); }
  void stackPaint;
}
lampAt(-24, 5.5, -30.5, 1.1, 16, 3, 1.2);
lampAt(-17.5, 5.5, -30.5, 1.1, 16, 3, 1.5);

await breathe();
// ---- 第四站：台下的聽眾，每人手上一盞燈 --------------------------------------------------------------------------
forceStation = 4;
const LANTERNS = [];
{
  rnd = P2.rng(404);
  const rows = [[-31.4, 7, 3.0], [-29.6, 6, 3.4], [-27.6, 6, 3.6], [-25.8, 4, 4.2]];
  let n = 0;
  for (const [zr, count, gap] of rows) {
    const width = (count - 1) * gap;
    for (let k = 0; k < count; k++) {
      const x = PLAZA.x - width / 2 + k * gap + between(-0.6, 0.6), z = zr + between(-0.35, 0.35);
      const lan = rnd() < 0.8;
      const dr = figureDraw({ shirt: pick(SHIRTS), pants: pick([C.plumD, '#3a3a52', '#4a3a44']), hair: pick(HAIRS), back: true, arm: lan ? 'up' : 'down', lantern: lan });
      const pts = P2.fromDrawing((g) => dr(g, () => '#000'), { w: 2.2, h: 4.2, name: 'fan' });
      const h = put(pts, paintParts(dr, lan ? lanternGlow : null), { x, z, yaw: between(-0.15, 0.15), scale: between(0.88, 1.02) });
      if (lan) LANTERNS.push(glowable(h.group, 1.6, 4, 0.8 + n * 0.22 + rnd() * 0.15));
      n++;
    }
  }
}
lampAt(-26, 3.2, -27, 0.7, 10, 4, 1.4);
lampAt(-16, 3.2, -27.5, 0.7, 10, 4, 2.4);

await breathe();
// ---- 巷子兩側：成群的街景 ---------------------------------------------------------------------------------------
forceStation = 0;
rnd = P2.rng(202);
// 每一種先印 4–5 個變體，之後蓋章重複用（同一張印刷、不同大小和轉向）
const variants = (n, make) => Array.from({ length: n }, (_, i) => { const [pts, paint] = make(i); return { pts, mat: H.printed(pts, paint) }; });
const stamp = (V, o) => { const v = V[Math.floor(rnd() * V.length)]; return put(v.pts, null, { ...o, materials: v.mat }); };
const crossV = (n, make) => Array.from({ length: n }, (_, i) => { const [pts, paint] = make(i); return { pts, paint }; });

const banyan = crossV(5, (i) => {
  const h = 6.5 + i * 0.5, w = h * 0.9;
  const pts = P2.roughen(P2.fromDrawing((g) => { D.rect(g, -0.28, 0, 0.56, h * 0.42); D.ell(g, 0, h * 0.64, w * 0.5, h * 0.36); D.ell(g, -w * 0.24, h * 0.52, w * 0.3, h * 0.22); D.ell(g, w * 0.26, h * 0.55, w * 0.28, h * 0.22); }, { w: w * 1.1, h: h * 1.02, name: 'banyan' }), P2.rng(30 + i), { amp: 0.05 });
  const leaf = [C.teal, C.sage, '#4f6a6e', '#62806a', '#587a72'][i];
  const paint = (P) => {
    const { box } = P;
    P.gradient(P2.shade(leaf, 0.08), P2.shade(leaf, -0.18));
    P.layer((g) => { g.fillRect(-0.28, 0, 0.56, box.h * 0.45); }, '#6a5048', { lip: 0.7 });
    P.layer((g) => { for (let k = 0; k < 5; k++) { g.fillRect(-0.4 + k * 0.18, box.h * 0.3, 0.05, box.h * 0.16); } }, '#7a5a50', { lip: 0.3, shadow: 0.4 });   // 氣根
    P.layer((g) => { const r = P2.rng(50 + i); for (let k = 0; k < 22; k++) { const x = box.x0 + box.w * (0.15 + r() * 0.7), y = box.y0 + box.h * (0.5 + r() * 0.42); g.beginPath(); g.ellipse(x, y, box.w * 0.07, box.w * 0.045, r() * 3, 0, 7); g.fill(); } }, P2.shade(leaf, 0.22), { lip: 0.8 });
    P.layer((g) => { const r = P2.rng(70 + i); for (let k = 0; k < 9; k++) { const x = box.x0 + box.w * (0.2 + r() * 0.6), y = box.y0 + box.h * (0.68 + r() * 0.26); g.beginPath(); g.ellipse(x, y, box.w * 0.05, box.w * 0.035, r() * 3, 0, 7); g.fill(); } }, P2.mix(leaf, C.moon, 0.45), { lip: 0.6 });   // 月光照到的葉子
    finish(P, 0.4);
  };
  return [pts, paint];
});
await breathe();
const palm = crossV(3, (i) => {
  const h = 8 + i;
  const pts = P2.fromDrawing((g) => { D.rect(g, -0.2, 0, 0.4, h * 0.8); for (let k = 0; k < 7; k++) { const a = Math.PI * (0.08 + k * 0.14); D.poly(g, [[0, h * 0.8], [Math.cos(a) * h * 0.32 - 0.15, h * 0.8 + Math.sin(a) * h * 0.18], [Math.cos(a) * h * 0.34, h * 0.8 + Math.sin(a) * h * 0.18 - 0.4], [0.1, h * 0.78]]); } }, { w: h * 0.75, h: h * 1.02, name: 'palm' });
  const paint = (P) => { P.gradient(C.sage, P2.shade(C.teal, -0.15)); P.layer((g) => g.fillRect(-0.2, 0, 0.4, h * 0.8), '#7a6a5a', { lip: 0.7 }); P.marks('stripe', { color: '#5a4a3a', alpha: 0.4, size: 0.04, region: { ...P.box, x0: -0.2, x1: 0.2, y1: h * 0.8 } }); P.marks('tick', { color: P2.shade(C.sageL, 0.1), alpha: 0.5, size: 0.06, region: { ...P.box, y0: h * 0.78 } }); finish(P); };
  return [pts, paint];
});
await breathe();
const pot = variants(5, (i) => {
  const w = 1.4 + i * 0.2, leaf = [C.sage, C.teal, '#7a9a6a', C.sageL, '#5f7a62'][i], potC = [C.brick, '#c98a6a', C.cream, '#8a7aa8', C.flame][i];
  const dr = (g, ink) => { g.fillStyle = ink(leaf); D.ell(g, 0, 1.05, w * 0.5, 0.75); D.ell(g, -w * 0.28, 1.35, w * 0.25, 0.45); D.ell(g, w * 0.25, 1.4, w * 0.22, 0.5);
    g.fillStyle = ink(P2.shade(leaf, 0.2)); D.ell(g, -0.1, 1.3, w * 0.18, 0.28); D.ell(g, w * 0.2, 1.1, w * 0.12, 0.22);
    g.fillStyle = ink(potC); D.poly(g, [[-w * 0.36, 0.75], [w * 0.36, 0.75], [w * 0.28, 0], [-w * 0.28, 0]]); g.fillStyle = ink(P2.shade(potC, -0.15)); D.rect(g, -w * 0.38, 0.68, w * 0.76, 0.14); };
  return piece(dr, { w: w * 1.1, h: 2.1, name: 'pot' });
});
await breathe();
const bush = variants(5, (i) => {
  const w = 3.2 + i * 0.4, col = [C.teal, C.sage, '#5a7468', '#6a8676', '#4f6a62'][i];
  const pts = P2.roughen(P2.shape.mound(P2.rng(80 + i), { w, h: w * 0.48, lobes: 6, depth: 0.2 }), P2.rng(90 + i));
  const paint = (P) => { P.gradient(P2.shade(col, 0.08), P2.shade(col, -0.18)); P.marks('leaf', { color: P2.shade(col, 0.25), alpha: 0.75, size: 0.16 }); P.marks('dab', { color: i % 2 ? C.moon : '#d99ab0', alpha: 0.7, size: 0.07, density: 0.25 }); finish(P, 0.4); };
  return [pts, paint];
});
await breathe();
const scooter = variants(3, (i) => {
  const body = [C.cream, '#9fb4d8', C.flame][i];
  const dr = (g, ink) => { g.fillStyle = ink('#2a2232'); D.ell(g, -0.95, 0.38, 0.38, 0.38); D.ell(g, 1.0, 0.38, 0.38, 0.38);
    g.fillStyle = ink(body); D.poly(g, [[-1.4, 0.6], [-0.2, 0.55], [0.1, 0.75], [0.75, 0.75], [1.0, 1.6], [0.85, 1.65], [0.6, 0.95], [-0.3, 0.95], [-1.35, 1.15]]);
    g.fillStyle = ink('#3a2e4a'); D.rect(g, -1.3, 1.1, 1.2, 0.2, 0.08); D.rect(g, 0.75, 1.6, 0.5, 0.1); D.poly(g, [[0.92, 0.3], [1.08, 0.3], [0.98, 1.62], [0.86, 1.62]]); D.rect(g, -1.0, 0.45, 2.0, 0.14);
    g.fillStyle = ink(C.moon, 'print'); D.ell(g, 1.05, 1.42, 0.08, 0.06); g.fillStyle = ink('#6a6080', 'print'); D.ell(g, -0.95, 0.38, 0.14, 0.14); D.ell(g, 1.0, 0.38, 0.14, 0.14); };
  return piece(dr, { w: 3.0, h: 1.8, name: 'scooter' });
});
await breathe();
const mailbox = variants(1, () => {
  const dr = (g, ink) => { for (const [mx, col] of [[-0.36, C.green], [0.36, C.red]]) { g.fillStyle = ink(col); D.rect(g, mx - 0.38, 0, 0.76, 1.6, 0.1); D.ell(g, mx, 1.6, 0.38, 0.24); g.fillStyle = ink(P2.shade(col, -0.3)); D.rect(g, mx - 0.25, 1.15, 0.5, 0.08); g.fillStyle = ink(C.cream, 'print'); D.rect(g, mx - 0.2, 0.75, 0.4, 0.18); } };
  return piece(dr, { w: 1.8, h: 1.9, name: 'mailbox' });
});
await breathe();
const bench = variants(2, (i) => {
  const wood = ['#9a6a4a', '#7a5a7a'][i];
  const dr = (g, ink) => { g.fillStyle = ink('#3a2e4a'); D.rect(g, -1.2, 0, 0.12, 0.8); D.rect(g, 1.08, 0, 0.12, 0.8); g.fillStyle = ink(wood); D.rect(g, -1.4, 0.7, 2.8, 0.18, 0.04); D.rect(g, -1.4, 1.05, 2.8, 0.16, 0.04); D.rect(g, -1.4, 1.35, 2.8, 0.16, 0.04); g.fillStyle = ink('#3a2e4a'); D.rect(g, -1.25, 0.8, 0.1, 0.7); D.rect(g, 1.15, 0.8, 0.1, 0.7); };
  return piece(dr, { w: 3.0, h: 1.6, name: 'bench' });
});
await breathe();
const cat = variants(2, (i) => {
  const fur = ['#d98a3e', '#4a4058'][i];
  const dr = (g, ink) => { g.fillStyle = ink(fur); D.ell(g, 0, 0.42, 0.55, 0.38); D.ell(g, 0.45, 0.85, 0.28, 0.26); D.poly(g, [[0.25, 1.0], [0.32, 1.25], [0.42, 1.05]]); D.poly(g, [[0.5, 1.05], [0.62, 1.28], [0.68, 1.02]]); D.poly(g, [[-0.5, 0.35], [-0.95, 0.75], [-0.85, 0.82], [-0.42, 0.5]]); D.rect(g, -0.4, 0, 0.8, 0.3, 0.1);
    g.fillStyle = ink(C.moon, 'print'); D.ell(g, 0.4, 0.88, 0.05, 0.035); D.ell(g, 0.56, 0.88, 0.05, 0.035); };
  return piece(dr, { w: 2.0, h: 1.35, name: 'cat' });
});
await breathe();
const wall = variants(3, (i) => {
  const w = 4 + i;
  const pts = P2.fromDrawing((g) => { D.rect(g, -w / 2, 0, w, 1.1); for (let k = 0; k < Math.floor(w / 0.9); k++) D.rect(g, -w / 2 + k * 0.9 + 0.1, 1.0, 0.6, 0.35); }, { w: w + 0.2, h: 1.5, name: 'wall' });
  const paint = (P) => { P.gradient('#c9a090', '#a47a6a'); P.marks('brick', { color: '#6a4038', alpha: 0.45, size: 0.09 }); P.marks('leaf', { color: C.sage, alpha: 0.6, size: 0.1, density: 0.25, region: { ...P.box, y0: 0.7 } }); finish(P); };
  return [pts, paint];
});
await breathe();
const vending = variants(2, (i) => {
  const col = ['#d65a4a', '#4a7ab0'][i];
  const dr = (g, ink) => { g.fillStyle = ink(col); D.rect(g, -0.65, 0, 1.3, 2.6, 0.06); g.fillStyle = ink(C.window); D.rect(g, -0.5, 1.2, 0.8, 1.2, 0.03); g.fillStyle = ink('#2a2232'); D.rect(g, -0.5, 0.3, 0.8, 0.3); D.rect(g, 0.38, 1.4, 0.15, 0.4);
    g.fillStyle = ink(col, 'print'); for (let r = 0; r < 3; r++) for (let c = 0; c < 4; c++) D.rect(g, -0.45 + c * 0.19, 1.3 + r * 0.38, 0.12, 0.24); };
  const [pts, paint0] = piece(dr, { w: 1.4, h: 2.7, name: 'vending' });
  return [pts, (P) => { paint0(P); P.glow((g) => g.fillRect(-0.5, 1.2, 0.8, 1.2)); }];
});
await breathe();
const signV = variants(3, (i) => {
  const col = [C.flame, C.apricot, '#d99ab0'][i];
  const dr = (g, ink) => { g.fillStyle = ink('#3a2e4a'); D.rect(g, -0.08, 0, 0.16, 2.0); g.fillStyle = ink(col); D.rect(g, -0.42, 1.8, 0.84, 2.4, 0.06); g.fillStyle = ink(C.cream); D.rect(g, -0.3, 1.95, 0.6, 2.1, 0.04);
    g.fillStyle = ink(col, 'print'); for (let k = 0; k < 4; k++) D.rect(g, -0.18, 2.15 + k * 0.48, 0.36, 0.3); };
  const [pts, paint0] = piece(dr, { w: 1.0, h: 4.3, name: 'sign' });
  return [pts, (P) => { paint0(P); P.glow((g) => g.fillRect(-0.3, 1.95, 0.6, 2.1)); }];
});
await breathe();
const lampPost = variants(1, () => {
  const dr = (g, ink) => { g.fillStyle = ink('#2e2440'); D.rect(g, -0.08, 0, 0.16, 4.2); D.rect(g, -0.25, 0, 0.5, 0.2); D.poly(g, [[0, 4.1], [0.9, 4.35], [0.9, 4.45], [0, 4.25]]);
    g.fillStyle = ink(C.window); D.ell(g, 0.9, 4.2, 0.26, 0.16); };
  const [pts, paint0] = piece(dr, { w: 2.5, h: 4.6, name: 'lamp post' });
  return [pts, (P) => { paint0(P); P.glow((g) => { g.beginPath(); g.ellipse(0.9, 4.2, 0.24, 0.15, 0, 0, 7); g.fill(); }); }];
});
await breathe();
await breathe();
// 店屋：遠一點的街廓，二樓有窗、一樓有騎樓的燈
function shophouse(x, z, yaw, i) {
  const w = 4.2 + (i % 3) * 0.8, d = 3.4, wallH = 4.4 + (i % 2) * 1.2, roofH = 0.7;
  const wallC = [C.cream, '#c9b8d8', '#d8c0b0', '#b8c8c8', '#d0b8c8'][i % 5];
  const front = (P) => { const { box } = P; P.gradient(P2.shade(wallC, 0.04), P2.shade(wallC, -0.14)); P.marks('hatch', { color: P2.shade(wallC, -0.35), alpha: 0.15, size: 0.05 });
    P.layer((g) => g.fillRect(box.x0, box.y0, box.w, box.h * 0.36), P2.shade(wallC, -0.28), { lip: 0.6 });
    P.layer((g) => { for (let k = 0; k < 2; k++) g.fillRect(box.x0 + box.w * (0.14 + k * 0.42), box.y0 + box.h * 0.5, box.w * 0.3, box.h * 0.26); }, C.plumD, { lip: 0.8 });
    const lit = (g) => { for (let k = 0; k < 2; k++) if ((i + k) % 3) g.fillRect(box.x0 + box.w * (0.17 + k * 0.42), box.y0 + box.h * 0.53, box.w * 0.24, box.h * 0.2); g.fillRect(box.x0 + box.w * 0.1, box.y0 + box.h * 0.04, box.w * 0.8, box.h * 0.22); };
    P.layer(lit, C.window, { lip: 0.4 }); P.glow(lit);
    P.layer((g) => g.fillRect(box.x0 - 0.1, box.y0 + box.h * 0.34, box.w + 0.2, box.h * 0.05), [C.flame, C.violet, C.sage][i % 3], { lip: 0.6 });
    finish(P, 0.3); };
  const gable = (P) => { P.gradient(P2.shade(wallC, -0.1), P2.shade(wallC, -0.28)); finish(P); };
  const roof = (P) => { P.gradient('#5a4a70', '#40345a'); P.marks('stripe', { color: '#2e2442', alpha: 0.4, size: 0.1 }); finish(P); };
  const node = boxFold({ w, d, wallH, roofH, overhang: 0.2, paper: H.paper, seed: 300 + i * 7, paints: { front, gable, roof }, print: { pxPerUnit: 30, effects: 1 } });
  const h = put(null, null, { node, height: wallH + roofH, x, z, yaw });
  glowable(h.group, 1.2, h.station, 0.3 + rnd() * 1.2);
  mark(x, z, Math.max(w, d) * 0.62);
  return h;
}

await breathe();
// 看得到的範圍：每一站的鏡頭和最後的全景（橫式與這個視窗的比例）
const camFor = (v, fov, aspect) => { const c = new THREE.PerspectiveCamera(fov, aspect, 1, 800); const p = 47 * Math.PI / 180, a = v.az * Math.PI / 180; c.position.set(v.t[0] + Math.sin(a) * Math.cos(p) * v.dist, v.t[1] + Math.sin(p) * v.dist, v.t[2] + Math.cos(a) * Math.cos(p) * v.dist); c.lookAt(...v.t); c.updateMatrixWorld(); return c; };
const VIEWS = [...S.map((s) => s.view), FINAL, COVER];
const cams = [];
for (const v of VIEWS) { cams.push(camFor(v, 26, 16 / 9)); cams.push(camFor({ ...v, dist: v.dist * (H.frame.tall ? 1.35 : 1) }, H.camera.fov, H.frame.aspect)); }
const _v = new THREE.Vector3();
const seen = (x, z, m = 0.1, y = 1) => cams.some((c) => { _v.set(x, y, z).project(c); return Math.abs(_v.x) < 1 + m && _v.y > -1 - m * 2 && _v.y < 1 + m; });
const nearSeen = (x, z, m = 0.1) => cams.slice(0, 8).some((c) => { _v.set(x, 1, z).project(c); return Math.abs(_v.x) < 1 + m && _v.y > -1 - m * 2 && _v.y < 1 + m; });

await breathe();
// 手擺的地標：店屋沿著巷子的外側排，路燈沿著巷子
{
  const rows = [[29, 22, -0.45], [35, 13, -0.4], [7, 12, 0.1], [12, 17, 0.25], [28, -8, -0.25], [-14, -16, 0.35], [6, -16, -0.2], [12, -12, -0.15], [-18, -9, 0.25], [-30, -20, 0.3], [-2, -26, -0.1], [-34, -42, 0.15], [-9, -43, -0.1], [-38, -30, 0.35], [2, 22, 0.1], [40, 2, -0.35], [-26, 2, 0.2], [18, -24, -0.2], [-42, -8, 0.3], [24, 30, -0.2]];
  for (const [i, [x, z, yaw]] of rows.entries()) { await breathe(); if (free(x, z, 2.5) && seen(x, z, 0.05, 3)) shophouse(x, z, yaw, i); }
  for (let i = 10; i < LANE.pts.length - 6; i += 24) {
    const [x, z] = LANE.pts[i], [bx, bz] = LANE.pts[i + 1], tx = bx - x, tz = bz - z, n = Math.hypot(tx, tz), sd = (i / 24) % 2 ? 1 : -1;
    const px = x - tz / n * 2.7 * sd, pz = z + tx / n * 2.7 * sd;
    if (!free(px, pz, -0.4) || !seen(px, pz)) continue;
    const h = stamp(lampPost, { x: px, z: pz, yaw: 0.15 * sd, scale: 1.1 }); glowable(h.group, 1.5, h.station, 0.4);
    mark(px, pz, 0.8);
  }
}
lampAt(16.2, 4.6, 7.5, 1.0, 13, 1, 0.35);   // 小屋前巷口的路燈
lampAt(-3.0, 4.4, -2.0, 0.9, 12, 2, 0.6);   // 錄音室門口
{ const h = stamp(lampPost, { x: 15.6, z: 7.2, yaw: 0.1, scale: 1.1, station: 1 }); glowable(h.group, 1.6, 1, 0.2); mark(15.6, 7.2, 0.8); }
{ const h = stamp(lampPost, { x: -2.6, z: -1.6, yaw: -0.1, scale: 1.05, station: 2 }); glowable(h.group, 1.6, 2, 0.4); mark(-2.6, -1.6, 0.8); }
await breathe();
// 每站門口的小景（2–3 種不同的東西）
for (const [x, z, kinds] of [[24.6, 4.0, ['pot', 'cat', 'pot']], [12.6, 1.5, ['scooter', 'pot']], [-11.8, -1.0, ['bench', 'pot']], [1.4, -9.5, ['vending', 'pot', 'mailbox']], [-31.5, -29.0, ['pot', 'bench']], [-10.5, -30.0, ['vending', 'cat']], [9.5, 5.5, ['mailbox', 'pot']]]) {
  clusterLayout(x, z, { n: kinds.length, size: 3.2, seed: Math.round(x * 13 + z * 7) & 1023 }).forEach((c, i) => {
    if (!free(c.x, c.z, -0.6)) return;
    const k = kinds[i], V = { pot, cat, scooter, bench, vending, mailbox }[k];
    const h = stamp(V, { x: c.x, z: c.z, scale: c.scale * (k === 'pot' ? 1.15 : 1), sway: k === 'pot' ? 0.4 : 0 });
    if (k === 'vending') glowable(h.group, 1.2, h.station, 0.5);
    mark(c.x, c.z, 1.0);
  });
}
await breathe();
// 填滿：慢慢變化的雜訊決定樹（高）、成群的小物（中）、空地（低），只放看得到的地方
{
  const cellSeed = (gx, gz, salt) => (Math.imul(Math.round(gx * 10), 73856093) ^ Math.imul(Math.round(gz * 10), 19349663) ^ Math.imul(salt, 83492791)) >>> 0;
  const ph = [rnd() * 6.28, rnd() * 6.28, rnd() * 6.28];
  const lush = (x, z) => 0.5 + 0.26 * Math.sin(x * 0.11 + ph[0]) * Math.sin(z * 0.13 + ph[1]) + 0.18 * Math.sin(x * 0.19 + z * 0.14 + ph[2]);
  const trees = [];
  const DRESS = ['bush', 'bush', 'pot', 'pot', 'wall', 'scooter', 'bench', 'sign', 'cat', 'mailbox', 'vending'];
  const CAP = { cat: 3, mailbox: 3, vending: 4, sign: 6, bench: 5, scooter: 6 }, used = {};
  for (let gz = -70; gz <= 38; gz += 4.4) for (let gx = -66; gx <= 62; gx += 4.4) {
    await breathe();
    rnd = P2.rng(cellSeed(gx, gz, 19));
    const near = nearSeen(gx, gz, 0.15);
    if (!near && rnd() < 0.35) continue;           // 只在全景裡看得到的地方，放疏一點
    const x = gx + (rnd() - 0.5) * 3, z = gz + (rnd() - 0.5) * 3, l = lush(x, z);
    if (!seen(x, z, 0.08, 2) || l < 0.3) continue;
    if (l > 0.56 && free(x, z, 1.6) && trees.every(([tx, tz]) => Math.hypot(x - tx, z - tz) > 5.2)) {
      trees.push([x, z]);
      const T = rnd() < 0.22 ? palm : banyan, v = T[Math.floor(rnd() * T.length)];
      put(v.pts, v.paint, { x, z, cross: true, sway: 0.6, scale: between(0.9, 1.12), res: near ? 1 : 0.7 });
      mark(x, z, 2.2);
    } else if (free(x, z, 0.8)) {
      const n = 2 + Math.floor(rnd() * 3), kinds = [];
      while (kinds.length < n) { const k = DRESS[Math.floor(rnd() * DRESS.length)]; if (!kinds.includes(k) && (used[k] || 0) < (CAP[k] ?? 1e9)) kinds.push(k); else if (kinds.length && rnd() < 0.3) break; }
      clusterLayout(x, z, { n: kinds.length, size: 3.4, seed: cellSeed(gx, gz, 7) & 1023 }).forEach((c, i) => {
        if (!free(c.x, c.z, -0.3)) return;
        const k = kinds[i]; used[k] = (used[k] || 0) + 1;
        const V = { bush, pot, wall, scooter, bench, sign: signV, cat, mailbox, vending }[k];
        const h = stamp(V, { x: c.x, z: c.z, scale: c.scale * between(0.9, 1.1), sway: k === 'bush' || k === 'pot' ? 0.5 : 0 });
        if (k === 'sign' || k === 'vending') glowable(h.group, 1.2, h.station, 0.4 + rnd());
        mark(c.x, c.z, 1.1);
      });
    }
  }
  // 每一站畫面下緣：壓邊的大棵近景（會被鏡頭糊掉，讓人感覺是微縮模型）
  for (const [x, z, s, st] of [[13.5, 16, 1.5, 1], [27, 13, 1.7, 1], [-14, 6.5, 1.6, 2], [5, 2.5, 1.3, 2]]) {
    if (!free(x, z, -1)) continue;
    const v = banyan[Math.floor(rnd() * banyan.length)];
    put(v.pts, v.paint, { x, z, cross: true, sway: 0.5, scale: s, station: st }); mark(x, z, 2.5);
  }
}

await breathe();
// ---- 飄起來的紙音符（從屋頂、錄音室、舞台背後冒出來，到高處縮掉） ------------------------------------------------------
const NOTE_PTS = P2.fromDrawing((g) => { D.ell(g, -0.15, 0.22, 0.26, 0.19, -0.4); D.rect(g, 0.04, 0.22, 0.09, 0.95); D.poly(g, [[0.08, 1.17], [0.5, 0.86], [0.46, 0.72], [0.1, 0.95]]); }, { w: 1.0, h: 1.3, name: 'note' });
const notes = [];
{
  const cols = [C.moon, C.apricot, C.cream];
  const mats = cols.map((c, i) => makeCard(NOTE_PTS, { paper: H.paper, seed: 500 + i, thickness: 0.04, edgeWidth: 0.04, pxPerUnit: 60, back: 'mirror', paint: (P) => { P.gradient(P2.shade(c, 0.08), P2.shade(c, -0.12)); finish(P, 0.25); } }).material);
  const EMIT = [[21.6, 5.2, -2.8], [-6.5, 5.0, -11], [-21, 6.4, -40]];
  for (let i = 0; i < 18; i++) {
    const m = makeCard(NOTE_PTS, { paper: H.paper, seed: 520 + i, thickness: 0.04, edgeWidth: 0.04, back: 'mirror', materials: mats[i % 3] });
    m.scale.setScalar(0); H.scene.add(m);
    notes.push({ m, src: i % 3, t: -(i * 0.9), life: 7 + (i % 4), sx: (i * 0.37) % 1 - 0.5, emit: EMIT[i % 3] });
  }
}

await breathe();
// ---- 河上的紙水燈：第二站起從上游一盞盞漂下來，流到舞台旁的池子 ------------------------------------------------
const riverAt = (d) => { let acc = 0; const P = RIVER.pts; for (let i = 1; i < P.length; i++) { const L = Math.hypot(P[i][0] - P[i - 1][0], P[i][1] - P[i - 1][1]); if (acc + L >= d) { const t = (d - acc) / L; return [P[i - 1][0] + (P[i][0] - P[i - 1][0]) * t, P[i - 1][1] + (P[i][1] - P[i - 1][1]) * t]; } acc += L; } return P[P.length - 1]; };
const floats = [];
{
  const dr = (col) => (g, ink) => {
    g.fillStyle = ink(P2.shade(col, -0.15)); D.ell(g, -0.42, 0.28, 0.3, 0.2, 0.5); D.ell(g, 0.42, 0.28, 0.3, 0.2, -0.5);
    g.fillStyle = ink(col); D.poly(g, [[-0.5, 0.1], [0.5, 0.1], [0.36, 0], [-0.36, 0]]); D.ell(g, -0.2, 0.42, 0.18, 0.34, 0.25); D.ell(g, 0.2, 0.42, 0.18, 0.34, -0.25); D.ell(g, 0, 0.5, 0.17, 0.4);
    g.fillStyle = ink(C.window); D.ell(g, 0, 0.98, 0.08, 0.13);
  };
  const mats = [C.cream, '#f3b8c8', C.apricot].map((col, i) => { const d = dr(col), pts = P2.fromDrawing((g) => d(g, () => '#000'), { w: 1.4, h: 1.2, name: 'water lantern' });
    return { pts, mat: makeCard(pts, { paper: H.paper, seed: 600 + i, thickness: 0.04, edgeWidth: 0.04, pxPerUnit: 70, back: 'mirror', paint: paintParts(d, (g) => { D.ell(g, 0, 0.98, 0.07, 0.12); D.ell(g, 0, 0.5, 0.12, 0.3); }) }).material }; });
  for (let i = 0; i < 16; i++) {
    const v = mats[i % 3], m = makeCard(v.pts, { paper: H.paper, seed: 620 + i, thickness: 0.04, edgeWidth: 0.04, back: 'mirror', materials: v.mat });
    m.scale.setScalar(0); H.scene.add(m);
    const fl = { m, d: (i / 16) * RIVER_LEN * 0.92 + 4, born: -1, die: -1, g: null, ph: i * 1.7 };
    fl.g = { fns: [], v: 0 }; m.traverse((o) => { if (o.userData.setGlow) fl.g.fns.push(o.userData.setGlow); });
    floats.push(fl);
  }
}
let floatsOn = false;
function setFloats(on) { if (on === floatsOn) return; floatsOn = on; floats.forEach((f, i) => { if (on) { f.born = cam.now + (REDUCED ? 0 : 0.3 + i * 0.12); f.die = -1; } else f.die = cam.now + i * 0.03; }); }
H.onStep((t, dt) => {
  for (const f of floats) {
    if (f.born < 0 || t < f.born) { f.m.scale.setScalar(0); continue; }
    f.d += dt * 0.75;
    let k = 1;
    if (f.d > RIVER_LEN - 3) k = Math.max(0, (RIVER_LEN - f.d) / 3);            // 流進池子，慢慢縮掉
    if (f.d >= RIVER_LEN) { f.d = 0; f.born = t; }                                // 回到上游，從水面冒出來
    const age = t - f.born, pop = age < 0.45 ? Math.sin(Math.min(1, age / 0.45) * Math.PI / 2) * (1 + 0.12 * Math.sin(age / 0.45 * Math.PI)) : 1;
    const out = f.die > 0 ? Math.max(0, 1 - (t - f.die) / 0.4) : 1;
    if (out <= 0) { f.born = -1; f.m.scale.setScalar(0); continue; }
    const [x, z] = riverAt(f.d), [x2, z2] = riverAt(f.d + 0.5);
    f.m.position.set(x + Math.sin(f.d * 0.7 + f.ph) * 0.45, 0.06 + Math.sin(t * 1.6 + f.ph) * 0.04, z);
    f.m.rotation.set(Math.sin(t * 1.3 + f.ph) * 0.05, Math.atan2(cam.camX - x, cam.camZ - z) + Math.sin(t * 0.5 + f.ph) * 0.2, Math.sin(t * 1.1 + f.ph) * 0.06);
    f.m.scale.setScalar(1.05 * pop * k * out);
    const gv = 1.6 * (1 + 0.08 * Math.sin(t * 7 + f.ph * 3)) * Math.min(1, age / 0.6);
    for (const fn of f.g.fns) fn(gv);
    void x2; void z2;
  }
});

// ---- 鏡頭：在站與站之間滑行，中途微微抬高 ---------------------------------------------------------------------
const REDUCED = matchMedia('(prefers-reduced-motion: reduce)').matches;
const cam = { from: { ...COVER, t: [...COVER.t] }, to: { ...COVER, t: [...COVER.t] }, t0: 0, dur: 0.001, now: 0 };
const smooth = (k) => k * k * k * (k * (k * 6 - 15) + 10);
const tallK = () => (H.frame.tall ? 1.38 : H.frame.aspect < 1.3 ? 1.15 : 1);
let shadowDirty = true;
// 收場（按「開始探索」）：鏡頭從俯視抬到微微仰望夜空，霧氣變濃，小鎮沉進和網站首頁同色的夜色（haze #1a1440）
const OUTRO = { t0: -1, dur: 1.2, haze: null };
const _look = new THREE.Vector3();
H.setCameraController((time, dt, { camera, target, lights, fitShadow, setFocus, post }) => {
  cam.now = time;
  const k = Math.min(1, Math.max(0, (time - cam.t0) / cam.dur)), e = smooth(k);
  const A = cam.from, B = cam.to, lerp = (a, b) => a + (b - a) * e;
  const far = Math.hypot(B.t[0] - A.t[0], B.t[2] - A.t[2]);
  const tx = lerp(A.t[0], B.t[0]), ty = lerp(A.t[1], B.t[1]), tz = lerp(A.t[2], B.t[2]) + (H.frame.tall ? 5 : 0);
  const dist = lerp(A.dist, B.dist) * tallK() + Math.sin(Math.PI * e) * Math.min(14, far * 0.3);
  const az = lerp(A.az, B.az) * Math.PI / 180, pitch = (47 + Math.sin(Math.PI * e) * 2.5) * Math.PI / 180;
  const drift = Math.sin(time * 0.31) * 0.25;
  target.set(tx + drift * 0.3, ty, tz);
  camera.position.set(tx + Math.sin(az) * Math.cos(pitch) * dist + drift, ty + Math.sin(pitch) * dist, tz + Math.cos(az) * Math.cos(pitch) * dist);
  camera.lookAt(target); cam.camX = camera.position.x; cam.camZ = camera.position.z;
  setFocus(tx, ty, tz - (H.frame.tall ? 5 : 0));
  if (OUTRO.t0 >= 0) {
    const o = smooth(Math.min(1, (time - OUTRO.t0) / OUTRO.dur));
    if (!OUTRO.haze) OUTRO.haze = { a: post.o.hazeAmount, s: post.o.hazeStart, e: post.o.hazeEnd };
    // 視線的仰角從 -47°（俯視）抬到 +8°，鏡頭同時升高一點；方位不變，像是抬頭看月亮
    const p = (-47 + o * 55) * Math.PI / 180, hx = -Math.sin(az), hz = -Math.cos(az);
    camera.position.y += o * 10;
    _look.set(camera.position.x + hx * Math.cos(p) * 100, camera.position.y + Math.sin(p) * 100, camera.position.z + hz * Math.cos(p) * 100);
    camera.lookAt(_look);
    const h = OUTRO.haze, lerp2 = (a, b) => a + (b - a) * o;
    post.o.hazeAmount = lerp2(h.a, 1); post.o.hazeStart = lerp2(h.s, 0); post.o.hazeEnd = lerp2(h.e, 30); post.apply();
  }
  if (k < 1 || shadowDirty) { fitShadow(lights, target); shadowDirty = k < 1; }
});
function flyTo(v, dur = 2.8) {
  const k = Math.min(1, Math.max(0, (cam.now - cam.t0) / cam.dur)), e = smooth(k);
  const A = cam.from, B = cam.to, lerp = (a, b) => a + (b - a) * e;
  cam.from = { t: [0, 1, 2].map((i) => lerp(A.t[i], B.t[i])), az: lerp(A.az, B.az), dist: lerp(A.dist, B.dist) };
  cam.to = { t: [...v.t], az: v.az, dist: v.dist }; cam.t0 = cam.now; cam.dur = REDUCED ? 0.001 : dur; shadowDirty = true;
}

// ---- 一站一站打開、摺回 --------------------------------------------------------------------------------------
const opened = [false, false, false, false, false];
function openStation(i, delay = 0) {
  if (opened[i]) return; opened[i] = true;
  const hs = STATION[i]; if (!hs.length) return;
  const o0 = Math.min(...hs.map((h) => h.order));
  for (const h of hs) {
    if (REDUCED) { h.reset(1); continue; }
    H.fold(h, true, delay + (h.order - o0) * 0.38 + h.jit * 4);
  }
  for (const g of GLOW) if (g.station === i) { g.on = true; g.t0 = cam.now + (REDUCED ? 0 : delay + g.delay); }
  for (const L of LAMPS) if (L.station === i) { L.on = true; L.t0 = cam.now + (REDUCED ? 0 : delay + L.delay); }
}
function closeStation(i) {
  if (!opened[i]) return; opened[i] = false;
  const hs = STATION[i], o1 = Math.max(...hs.map((h) => h.order));
  for (const h of hs) { if (REDUCED) { h.reset(0); continue; } H.fold(h, false, (o1 - h.order) * 0.2 + h.jit * 2); }
  for (const g of GLOW) if (g.station === i) { g.on = false; g.t0 = cam.now; }
  for (const L of LAMPS) if (L.station === i) { L.on = false; L.t0 = cam.now; }
}
// 燈亮的曲線：0.6 秒衝上去、超過一點、閃一下再穩住；熄燈 0.4 秒
const catchCurve = (k) => (k <= 0 ? 0 : k < 1 ? Math.sin(k * Math.PI / 2) * (1 + 0.25 * Math.sin(k * Math.PI)) : 1 + 0.12 * Math.sin((k - 1) * 22) * Math.exp(-(k - 1) * 5));
let lampsReady = false;
H.onStep((t, dt) => {
  if (!lampsReady && H.lampLights.length) { for (const P of H.lampLights) P.intensity = 0; lampsReady = true; }
  for (const g of GLOW) {
    let v;
    if (g.on) { const k = (t - g.t0) / 0.6; v = g.level * catchCurve(k); if (k > 3) v = g.level * (1 + 0.025 * Math.sin(t * 3.1 + g.delay * 9)); }
    else v = Math.max(0, g.v - dt * g.level / 0.4);
    if (Math.abs(v - g.v) > 1e-4) { g.v = v; for (const f of g.fns) f(v); }
  }
  LAMPS.forEach((L, i) => {
    const P = H.lampLights[i]; if (!P) return;
    const target = L.on ? MOOD.lamp * L.k * catchCurve((t - L.t0) / 0.6) : 0;
    P.intensity = L.on ? target : Math.max(0, P.intensity - dt * MOOD.lamp * L.k / 0.4);
  });
  // 紙音符：只在打開的站飄
  for (const n of notes) {
    const live = opened[[1, 2, 3][n.src]];
    n.t += dt;
    if (n.t < 0 || !live) { n.m.scale.setScalar(0); if (n.t > n.life) n.t = 0; continue; }
    if (n.t > n.life) n.t = 0;
    const u = n.t / n.life, [ex, ey, ez] = n.emit;
    n.m.position.set(ex + n.sx * 3 + Math.sin(n.t * 1.3 + n.sx * 9) * 0.8, ey + u * 9, ez + Math.cos(n.t * 0.9) * 0.4);
    n.m.rotation.set(0, Math.sin(n.t * 0.7 + n.sx) * 0.8, Math.sin(n.t * 1.7) * 0.25);
    const grow = Math.min(1, n.t / 0.5), shrink = u > 0.82 ? 1 - (u - 0.82) / 0.18 : 1;
    n.m.scale.setScalar(0.9 * grow * Math.max(0, shrink));
  }
});

// ---- 音樂：毛氈鋼琴，一站比一站厚 -----------------------------------------------------------------------------
import { FeltPianoPlayer, feltBuffer } from './papercraft/lib/paper-music.js';
const PROG = [{ ch: [50, 57, 62, 66], b: 38 }, { ch: [47, 54, 59, 62], b: 47 }, { ch: [43, 55, 59, 62], b: 43 }, { ch: [45, 57, 61, 64], b: 45 }];
const MEL = [[[0, 69], [1.5, 66], [2, 64], [3, 62]], [[0, 66], [1, 69], [2, 71], [3.5, 69]], [[0, 67], [1, 71], [2, 74], [3, 71]], [[0, 69], [1.5, 67], [2, 66], [3, 64]]];
const MEL2 = [[[0, 74], [1, 73], [2, 71], [3, 69]], [[0, 71], [1.5, 74], [2.5, 76], [3.5, 74]], [[0, 74], [1, 71], [2, 67], [3, 71]], [[0, 73], [1, 69], [2, 64], [3, 67]]];
const layer = (n) => [...PROG, ...PROG].map((p, i) => ({
  beats: 4,
  melody: n >= 3 && i >= 4 ? MEL2[i % 4] : MEL[i % 4],
  chord: n >= 2 ? p.ch : [], chordVel: 0.13,
  bass: n >= 3 ? [[0, p.b - 12 + 12 * (p.b < 44 ? 1 : 0)], [2, p.b]] : [],
}));
const music = new FeltPianoPlayer({ bpm: 70, gain: 0.5, bars: layer(1), seed: 23 });
let audioOn = true, audioStarted = false;
async function startAudio() {
  try {
    H.sound?.unlock();
    const ctx = music.unlock(H.sound?.ctx || null);
    if (!audioStarted) { audioStarted = true; const all = new Set([...PROG.flatMap((p) => [...p.ch, p.b, p.b - 12, p.b + 12]), ...MEL.flat().map((m) => m[1]), ...MEL2.flat().map((m) => m[1])]); for (const m of all) { feltBuffer(ctx, music.cache, m, { seed: 23 }); await new Promise((r) => setTimeout(r, 0)); } music.start(); }
  } catch (e) { console.warn('audio', e); }
}
function setLayer(n) { music.score.bars = layer(n); }
function setAudio(on) { audioOn = on; music.setMuted(!on); H.sound?.setMuted(!on); }
function chime(notes) { if (audioOn) music.chime(notes, { vel: 0.1, step: 0.09 }); }

// ---- 頁面上的導覽 -------------------------------------------------------------------------------------------
const $ = (id) => document.getElementById(id);
const STEPS = [...document.querySelectorAll('[data-step]')];
let step = 0;
function show(n) {
  STEPS.forEach((el) => el.hidden = Number(el.dataset.step) !== n);
  document.querySelectorAll('.dots i').forEach((d, i) => d.classList.toggle('on', i === n - 1));
  $('dots').hidden = n === 0;
  $('prev').hidden = n <= 1; $('next').hidden = n === 0;
  $('next').querySelector('.lbl').textContent = n === 5 ? '開始探索' : '下一步';
  $('next').classList.toggle('final', n === 5);
  $('sheet').dataset.at = n;
}
function go(n) {
  n = Math.max(0, Math.min(5, n));
  const back = n < step; step = n; show(n);
  if (back) { for (let i = 4; i > n; i--) if (i !== 3 || n < 3) closeStation(i); }
  if (n >= 1 && n <= 4) {
    flyTo(S[n - 1].view, n === 1 ? 1.6 : n === 4 ? 2.0 : 2.8);
    openStation(n, n === 1 ? 0.2 : n === 4 ? 0.6 : 1.3);
    if (n === 4) openStation(3, 0);
    setLayer(n);
    if (!back) chime([[74, 78, 81], [71, 74, 78, 83], [69, 74, 78, 81, 86], [74, 78, 81, 86, 90]][n - 1]);
  }
  setFloats(n >= 2);
  if (n === 5) { flyTo(FINAL, 4.2); for (let i = 1; i <= 4; i++) openStation(i, 0.4); setLayer(3); }
}
$('open').addEventListener('click', async () => { await startAudio(); go(1); });
$('next').addEventListener('click', () => { if (step === 5) enterSite(true); else go(step + 1); });
$('prev').addEventListener('click', () => go(step - 1));
$('skip').addEventListener('click', () => enterSite());
$('sound').addEventListener('click', () => { setAudio(!audioOn); $('sound').setAttribute('aria-pressed', String(!audioOn)); $('sound').querySelector('span').textContent = audioOn ? '聲音開' : '聲音關'; if (audioOn && !audioStarted) startAudio(); });
addEventListener('keydown', (e) => {
  if (done || e.metaKey || e.ctrlKey || e.altKey) return;
  if (e.key === 'ArrowRight' || (e.key === 'Enter' && step > 0 && document.activeElement === document.body)) { if (step === 0) $('open').click(); else $('next').click(); }
  else if (e.key === 'ArrowLeft') go(step - 1);
  else if (e.key === 'Escape') enterSite();
});
// 看完或略過：音樂停掉，交給頁面（index.html 的 introDone）決定回首頁還是通知外層的網站。
// 看完（「開始探索」）先走一段收場：文字卡淡出、鏡頭抬向夜空、新月降下來（index.html 的 body.outro），
// 0.9 秒後才交棒，接上網站首頁的淡出；略過、Esc、減少動態效果則馬上交棒，想走的人不用多等
let done = false;
function enterSite(outro = false) {
  if (done) return; done = true;
  if (!outro || REDUCED) { music.stop(); window.introDone?.(); return; }
  document.body.classList.add('outro');
  if (music.ctx && music.chain) music.chain.master.gain.setTargetAtTime(0, music.ctx.currentTime, 0.35);
  OUTRO.t0 = cam.now;
  setTimeout(() => { music.stop(); window.introDone?.(); }, 900);
}

// 最後的音樂延遲一點才淡出，避免中斷翻頁聲
H.start();
show(0);
// 截圖用：?shot=1..5 直接定格在那一站（全部立好、燈亮好）
{
  const SHOT = Number(new URLSearchParams(location.search).get('shot') || 0);
  if (SHOT) {
    const v = SHOT === 5 ? FINAL : S[SHOT - 1].view;
    for (let i = 1; i <= Math.min(4, SHOT === 5 ? 4 : SHOT); i++) { for (const h of STATION[i]) h.reset(1); opened[i] = true; }
    for (const g of GLOW) if (opened[g.station]) { g.on = true; g.t0 = -10; }
    for (const L of LAMPS) if (opened[L.station]) { L.on = true; L.t0 = -10; }
    if (SHOT >= 2) { cam.now = 0; setFloats(true); floats.forEach((f) => f.born = -5); }
    cam.from = { ...v, t: [...v.t] }; cam.to = { ...v, t: [...v.t] }; step = SHOT; show(SHOT);
  }
}
document.body.classList.add('ready');
window.__intro = { go, S, STATION, H };
