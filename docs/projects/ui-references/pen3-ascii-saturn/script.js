// ASCII Saturn - Canvas / Vanilla JS，作者 Umur（couldbeumur）
// https://codepen.io/editor/couldbeumur/pen/01a26665-835c-73e9-ba6f-bf4820e8babb
// 使用者從 CodePen 複製貼上，2026-12-22 存檔。

// Saturn set in type, seen close and filling the window, its rings going round
// and its bands drifting as it turns. Each cell of a grid is a character of
// JetBrains Mono picked for how much light falls on it and set in one of a few
// colours, with a soft glow over it all, as a screen gives off. The grid is
// laid out on the window's shorter side, so the picture is the same at any
// size, only finer. It runs in a sixteen-second loop without a seam, at thirty
// frames a second while it can be seen, and holds still for those who ask for
// less motion.

// --- chance and noise, the same every time for the same numbers

const TAU = Math.PI * 2;
const frac = (v) => v - Math.floor(v);

// a number from 0 to 1 for a whole number, the same every time
const hash = (n) => {
  let t = (n * 0x9e3779b9) >>> 0;
  t = Math.imul(t ^ (t >>> 16), 0x21f0aaad);
  t = Math.imul(t ^ (t >>> 15), 0x735a2d97);
  return ((t ^ (t >>> 15)) >>> 0) / 4294967296;
};
const hash2 = (x, y, seed) => hash((x * 73856093) ^ (y * 19349663) ^ (seed * 83492791));

// smooth noise on a lattice, round on itself every `wrap` lattice steps across
// when given, so a strip of it tiles
function noise(x, y, seed, wrap = 0) {
  const xi = Math.floor(x);
  const yi = Math.floor(y);
  const [xf, yf] = [x - xi, y - yi];
  const u = xf * xf * (3 - 2 * xf);
  const v = yf * yf * (3 - 2 * yf);
  const x0 = wrap ? ((xi % wrap) + wrap) % wrap : xi;
  const x1 = wrap ? (x0 + 1) % wrap : xi + 1;
  const a = hash2(x0, yi, seed);
  const b = hash2(x1, yi, seed);
  const c = hash2(x0, yi + 1, seed);
  const d = hash2(x1, yi + 1, seed);
  return a + (b - a) * u + (c - a) * v + (a - b - c + d) * u * v;
}

// noise in octaves, each twice as fine and half as strong
function fbm(x, y, seed, octaves = 4, wrap = 0) {
  let [sum, amp, f, total] = [0, 0.5, 1, 0];
  for (let o = 0; o < octaves; o++) {
    sum += amp * noise(x * f, y * f, seed + o * 31, wrap ? wrap * f : 0);
    total += amp;
    amp *= 0.5;
    f *= 2;
  }
  return sum / total;
}

// --- the grid of characters

const SPACE = 32;
// set between characters so the face never joins two into one (its
// ligatures make != a sign of its own and == a single bar): a space of no
// width, which keeps them apart in Chromium and WebKit alike
const APART = 0x200b;
// characters by how much light they stand for, darkest first
const SHADES = " .:-=+*#%@";
// rings of ice by their light: fine strokes, never a solid block
const RINGLETS = " .:-=+*#";

// the characters' weight, and how strong a tight glow round them is
const [WEIGHT, BLOOM] = [700, 0.4];

// the face, as the page names it (--font-mono), and a promise it is in
const mono = () => getComputedStyle(document.documentElement).getPropertyValue("--font-mono").trim() || "ui-monospace, Menlo, monospace";
const ready = () => document.fonts.load(`${WEIGHT} 40px ${mono()}`);

// the character for a share b of the light, from a ramp of them
const pick = (ramp, b) => ramp.charCodeAt(Math.max(0, Math.min(ramp.length - 1, Math.floor(b * ramp.length))));
// half a frame's width and half its height, in the scene's units
const extent = (width, height) => [width / Math.min(width, height), height / Math.min(width, height)];
// a direction, a step long
const toward = (x, y, z) => {
  const l = Math.hypot(x, y, z);
  return [x / l, y / l, z / l];
};

// A still field of stars far off, one cell in so many, each twinkling at a
// pace of its own (a whole number of times a loop); the rarest set bright.
const twinkle = (i, p) => 0.5 + 0.5 * Math.sin(TAU * (p * (1 + (i % 3)) + hash(i * 7 + 1)));
function star(g, i, p, dim, bright, at = i) {
  const chance = hash(at * 31 + 7);
  if (chance >= 0.014) return;
  const big = chance < 0.004;
  const b = twinkle(at, p) * (big ? 1 : 0.6);
  g.char[i] = b > 0.72 ? 42 : b > 0.38 ? 43 : 46;
  g.tone[i] = big ? bright : dim;
}

// A scene laid out on a frame: its grid worked out once (cells across and
// down, a cell's size and where the first one starts in the frame's pixels,
// the frame's middle; the middle of each column and row in the scene's own
// units, 0 at the frame's middle and 1 half its shorter side away), then each
// moment the scene fills in each cell's character and colour and they are set
// in type, a row of each colour at a time, and the glow laid over: the frame
// shrunk small and stretched back over itself, which blurs it, once wide and
// once close round the characters.
function typeset(width, height, scene) {
  const family = mono();
  const probe = document.createElement("canvas").getContext("2d");
  probe.font = `${WEIGHT} 100px ${family}`;
  const advance = probe.measureText("M").width / 100 || 0.6;
  const short = Math.min(width, height);
  const cw = short / scene.across;
  const size = cw / advance;
  const ch = size * 1.08;
  const cols = Math.floor(width / cw);
  const rows = Math.floor(height / ch);
  const [left, top, unit] = [(width - cols * cw) / 2, (height - rows * ch) / 2, short / 2];
  const g = {
    cols,
    rows,
    cw,
    ch,
    left,
    top,
    cx: width / 2,
    cy: height / 2,
    unit,
    x: Float32Array.from({ length: cols }, (_, c) => (left + (c + 0.5) * cw - width / 2) / unit),
    y: Float32Array.from({ length: rows }, (_, r) => (top + (r + 0.5) * ch - height / 2) / unit),
    char: new Uint16Array(cols * rows),
    tone: new Uint8Array(cols * rows),
  };
  const font = `${WEIGHT} ${size.toFixed(2)}px ${family}`;
  // a row's characters, each followed by a space of no width
  const line = Array.from({ length: cols * 2 }, (_, i) => (i % 2 ? APART : SPACE));

  const sheet = (k) => {
    const c = document.createElement("canvas");
    c.width = Math.max(1, Math.round(width / k));
    c.height = Math.max(1, Math.round(height / k));
    return [c, c.getContext("2d")];
  };
  const [half, halfCtx] = sheet(4);
  const [haze, hazeCtx] = sheet(14);

  let fills = [];
  let filled = null;
  return (ctx, p) => {
    ctx.fillStyle = scene.ground;
    ctx.fillRect(0, 0, width, height);
    g.char.fill(SPACE);
    g.tone.fill(0);
    scene.shade(g, p);

    if (filled !== ctx) [fills, filled] = [scene.tones(ctx, width, height), ctx];
    ctx.font = font;
    ctx.textBaseline = "top";
    for (let t = 0; t < fills.length; t++) {
      ctx.fillStyle = fills[t];
      for (let r = 0; r < rows; r++) {
        let any = false;
        for (let c = 0; c < cols; c++) {
          const i = r * cols + c;
          const code = g.tone[i] === t ? g.char[i] : SPACE;
          if (code !== SPACE) any = true;
          line[c * 2] = code;
        }
        if (any) ctx.fillText(String.fromCharCode(...line), left, top + r * ch);
      }
    }

    for (const each of [halfCtx, hazeCtx, ctx]) {
      each.imageSmoothingEnabled = true;
      each.imageSmoothingQuality = "high";
    }
    halfCtx.drawImage(ctx.canvas, 0, 0, half.width, half.height);
    hazeCtx.drawImage(half, 0, 0, haze.width, haze.height);
    ctx.save();
    ctx.globalCompositeOperation = "lighter";
    ctx.globalAlpha = scene.glow;
    ctx.drawImage(haze, 0, 0, width, height);
    ctx.globalAlpha = BLOOM;
    ctx.drawImage(half, 0, 0, width, height);
    ctx.restore();
  };
}

// --- Saturn

// the loop's length, in seconds
const SECONDS = 16;

// Saturn: a ringed world seen close, filling the frame. Its banded face on the
// left, lit from the right, night on its far side; the rings in a wide sweep in
// front of it and behind, ringlet on ringlet with a dark gap among them, the
// faint inner ring letting the world show through it, darkened; the world's
// shadow laid across them behind it, theirs across its face. The rings' clumps
// go round, the inner ones faster, and the bands drift as it turns.
function saturn(width, height) {
  const [hw, hh] = extent(width, height);
  // colours: stars dim and bright; the bands, cream, gold, tan and brown; the
  // poles; the night side; the rings bright, between and dim
  const [DIM, STAR, CREAM, GOLD, TAN, BROWN, POLE, NIGHT, RING, RING_MID, RING_DIM] = [0, 1, 2, 3, 4, 5, 6, 7, 8, 9, 10];
  const R = 0.92;
  const [px, py] = [-hw * 0.3, -hh * 0.02];
  const sun = toward(0.72, -0.22, 0.66);
  // the axis: upright, tipped toward us so the rings are seen from above,
  // then leaned so they rise to the right
  const [roll, lean] = [-0.3, 0.32];
  const N = [Math.cos(lean) * Math.sin(roll), -Math.cos(lean) * Math.cos(roll), Math.sin(lean)];
  const e1 = [Math.cos(roll), Math.sin(roll), 0];
  const e2 = [N[1] * e1[2] - N[2] * e1[1], N[2] * e1[0] - N[0] * e1[2], N[0] * e1[1] - N[1] * e1[0]];
  const sunOnRings = sun[0] * N[0] + sun[1] * N[1] + sun[2] * N[2];
  // how much of the light the rings stop, this far out: a faint inner ring, a
  // bright one of many ringlets, a dark gap, an outer one with a fine gap in
  // it; the ringlets uneven, wide and narrow, as real ones are
  const density = (rho) => {
    if (rho < 1.24 || rho > 2.3) return 0;
    const uneven = 0.7 * (noise(rho * 14, 0.5, 23) - 0.5) + 0.3 * (noise(rho * 40, 2.5, 29) - 0.5);
    if (rho < 1.52) return 0.24 + 0.14 * uneven;
    if (rho < 1.95) return 0.8 + 0.36 * uneven;
    if (rho < 2.05) return 0.04;
    return Math.abs(rho - 2.2) < 0.014 ? 0.06 : 0.56 + 0.22 * uneven;
  };
  const ringCell = (g, i, ring) => {
    const b = 0.12 + 0.86 * ring * (0.75 + 0.25 * Math.abs(sunOnRings));
    g.char[i] = pick(RINGLETS, b);
    g.tone[i] = b > 0.6 ? RING : b > 0.34 ? RING_MID : RING_DIM;
  };
  return typeset(width, height, {
    across: 100,
    ground: "#04050b",
    glow: 0.5,
    tones: () => ["#4d5578", "#dfe5ff", "#fbeccc", "#efcf94", "#d6ad78", "#a9845f", "#9fb0c9", "#3a3550", "#efe7d8", "#b9ad9a", "#6f665c"],
    shade: (g, p) => {
      for (let r = 0; r < g.rows; r++) {
        const dy = (g.y[r] - py) / R;
        for (let c = 0; c < g.cols; c++) {
          const dx = (g.x[c] - px) / R;
          const i = r * g.cols + c;
          // the rings where this cell's line of sight meets their plane
          const zr = -(dx * N[0] + dy * N[1]) / N[2];
          const rho = Math.hypot(dx, dy, zr);
          let ring = density(rho);
          if (ring > 0) {
            const angle = Math.atan2(dx * e2[0] + dy * e2[1] + zr * e2[2], dx * e1[0] + dy * e1[1] + zr * e1[2]);
            ring *= 0.9 + 0.1 * noise(frac(angle / TAU - p * (rho < 1.95 ? 2 : 1)) * 64, rho * 8, 17, 64);
            // in the world's shadow: the sun's line from here passes through it
            const along = dx * sun[0] + dy * sun[1] + zr * sun[2];
            if (along < 0 && Math.hypot(dx - along * sun[0], dy - along * sun[1], zr - along * sun[2]) < 1) ring *= 0.1;
          }
          const d2 = dx * dx + dy * dy;
          const zp = d2 < 1 ? Math.sqrt(1 - d2) : -Infinity;
          // the rings in front of the world, but for the faint inner one,
          // which lets the world show through it, darkened
          const before = ring > 0.08 && zr > zp;
          if (before && (zp === -Infinity || ring > 0.4)) {
            ringCell(g, i, ring);
            continue;
          }
          if (zp > -Infinity) {
            const lit = dx * sun[0] + dy * sun[1] + zp * sun[2];
            if (lit < 0.02) {
              if (hash(i * 7 + 3) < 0.4) {
                g.char[i] = hash(i) < 0.6 ? 46 : 58;
                g.tone[i] = NIGHT;
              }
              continue;
            }
            // the rings' shadow across the face
            const s = -(dx * N[0] + dy * N[1] + zp * N[2]) / sunOnRings;
            const cast = s > 0 ? density(Math.hypot(dx + s * sun[0], dy + s * sun[1], zp + s * sun[2])) : 0;
            const lat = Math.asin(Math.max(-1, Math.min(1, dx * N[0] + dy * N[1] + zp * N[2])));
            const lon = frac(Math.atan2(dx * e2[0] + dy * e2[1] + zp * e2[2], dx * e1[0] + dy * e1[1] + zp * e1[2]) / TAU + p);
            // bands of uneven width, their edges stirred
            const z = lat * 7.5 + 0.7 * Math.sin(lat * 2.3 + 0.6) + (fbm(lon * 12, lat * 4, 31, 3, 12) - 0.5) * 0.5;
            const b =
              (0.1 + 0.88 * lit ** 0.7 * (0.72 + 0.28 * zp) * (0.88 + 0.12 * Math.sin(z * TAU)) * (1 - 0.72 * cast)) * (before ? 1 - 1.3 * ring : 1);
            const band = ((Math.floor(z) % 4) + 4) % 4;
            g.char[i] = pick(SHADES, b);
            g.tone[i] = Math.abs(lat) > 1.12 ? POLE : [CREAM, GOLD, TAN, BROWN][Math.abs(lat) < 0.18 ? 0 : band];
            continue;
          }
          star(g, i, p, DIM, STAR);
        }
      }
    },
  });
}

// --- on the page

// the pace it is drawn at
const FPS = 30;

const stage = document.querySelector(".stage");
const canvas = stage.querySelector("canvas");
const ctx = canvas.getContext("2d", { alpha: false });
const still = matchMedia("(prefers-reduced-motion: reduce)");

let paint = null;
let made = "";
let face = false;
// seconds played
let clock = 0;

// The frame the window's own size and shape, drawn at the screen's own
// density (twice at most), a new painter only when its size in pixels
// changes.
function fit() {
  if (!face) return;
  const dpr = Math.min(2, window.devicePixelRatio || 1);
  const [vw, vh] = [stage.clientWidth, stage.clientHeight];
  if (vw <= 0 || vh <= 0) return;
  const [width, height] = [Math.round(vw * dpr), Math.round(vh * dpr)];
  const key = `${width}x${height}`;
  if (key !== made || !paint) {
    canvas.width = width;
    canvas.height = height;
    paint = saturn(width, height);
    made = key;
  }
  draw();
}
function draw() {
  if (!paint) return;
  ctx.imageSmoothingEnabled = false;
  paint(ctx, frac(clock / SECONDS));
}

// the frames, at the loop's own rate, while it plays and can be seen
let [raf, last, seen] = [0, 0, true];
const tick = (now) => {
  raf = requestAnimationFrame(tick);
  if (last && now - last < 1000 / FPS - 3) return;
  if (last) clock += Math.min(0.1, (now - last) / 1000);
  last = now;
  draw();
};
function update() {
  const live = !!paint && seen && !document.hidden && !still.matches;
  if (live && !raf) {
    last = 0;
    raf = requestAnimationFrame(tick);
  } else if (!live && raf) {
    cancelAnimationFrame(raf);
    raf = 0;
    draw();
  }
}

new IntersectionObserver(([entry]) => {
  seen = !!entry?.isIntersecting;
  update();
}).observe(stage);
new ResizeObserver(fit).observe(stage);
document.addEventListener("visibilitychange", update);
still.addEventListener("change", update);
// a face that comes in late sets the grid afresh, measured in it
document.fonts.addEventListener("loadingdone", () => {
  made = "";
  fit();
});

// once the face is in: the first frame, shown at once, and the loop
Promise.resolve()
  .then(ready)
  .catch(() => {})
  .then(() => {
    face = true;
    fit();
    update();
    canvas.dataset.in = "";
  });
