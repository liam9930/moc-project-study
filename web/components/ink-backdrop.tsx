"use client";

import { useEffect, useRef } from "react";

/**
 * 夜空底下若隱若現的墨紋：慢慢漂移的 Voronoi 墨線、交叉排線和紙顆粒。
 * 參考 propagande-studio/Codrops-Ink-Shader（MIT）的著色器流程，原作是 Three.js WebGPU + TSL，
 * 這裡精簡成一支 WebGL 片段著色器（省掉模糊前處理與漸層貼圖），所有瀏覽器都跑得動，也不用載 three。
 * 墨色只取淡紫，整體透明度壓得很低（globals.css 的 .ink-backdrop）。
 * 墨紋固定在視窗裡，捲動時不跟著走。「減少動態」的人只畫一張靜止的；開場導覽蓋著時、分頁在背景時不畫。
 */

const VERT = `
attribute vec2 aPos;
void main() { gl_Position = vec4(aPos, 0.0, 1.0); }
`;

const FRAG = `
precision highp float;
uniform vec2 uView;     // 視窗大小（CSS px）
uniform float uDpr;
uniform float uTime;

// 3D simplex noise（Ashima Arts / Stefan Gustavson，MIT）
vec3 mod289(vec3 x) { return x - floor(x * (1.0 / 289.0)) * 289.0; }
vec4 mod289(vec4 x) { return x - floor(x * (1.0 / 289.0)) * 289.0; }
vec4 permute(vec4 x) { return mod289(((x * 34.0) + 10.0) * x); }
vec4 taylorInvSqrt(vec4 r) { return 1.79284291400159 - 0.85373472095314 * r; }
float snoise(vec3 v) {
  const vec2 C = vec2(1.0 / 6.0, 1.0 / 3.0);
  const vec4 D = vec4(0.0, 0.5, 1.0, 2.0);
  vec3 i = floor(v + dot(v, C.yyy));
  vec3 x0 = v - i + dot(i, C.xxx);
  vec3 g = step(x0.yzx, x0.xyz);
  vec3 l = 1.0 - g;
  vec3 i1 = min(g.xyz, l.zxy);
  vec3 i2 = max(g.xyz, l.zxy);
  vec3 x1 = x0 - i1 + C.xxx;
  vec3 x2 = x0 - i2 + C.yyy;
  vec3 x3 = x0 - D.yyy;
  i = mod289(i);
  vec4 p = permute(permute(permute(i.z + vec4(0.0, i1.z, i2.z, 1.0)) + i.y + vec4(0.0, i1.y, i2.y, 1.0)) + i.x + vec4(0.0, i1.x, i2.x, 1.0));
  float n_ = 0.142857142857;
  vec3 ns = n_ * D.wyz - D.xzx;
  vec4 j = p - 49.0 * floor(p * ns.z * ns.z);
  vec4 x_ = floor(j * ns.z);
  vec4 y_ = floor(j - 7.0 * x_);
  vec4 x = x_ * ns.x + ns.yyyy;
  vec4 y = y_ * ns.x + ns.yyyy;
  vec4 h = 1.0 - abs(x) - abs(y);
  vec4 b0 = vec4(x.xy, y.xy);
  vec4 b1 = vec4(x.zw, y.zw);
  vec4 s0 = floor(b0) * 2.0 + 1.0;
  vec4 s1 = floor(b1) * 2.0 + 1.0;
  vec4 sh = -step(h, vec4(0.0));
  vec4 a0 = b0.xzyw + s0.xzyw * sh.xxyy;
  vec4 a1 = b1.xzyw + s1.xzyw * sh.zzww;
  vec3 p0 = vec3(a0.xy, h.x);
  vec3 p1 = vec3(a0.zw, h.y);
  vec3 p2 = vec3(a1.xy, h.z);
  vec3 p3 = vec3(a1.zw, h.w);
  vec4 norm = taylorInvSqrt(vec4(dot(p0, p0), dot(p1, p1), dot(p2, p2), dot(p3, p3)));
  p0 *= norm.x; p1 *= norm.y; p2 *= norm.z; p3 *= norm.w;
  vec4 m = max(0.5 - vec4(dot(x0, x0), dot(x1, x1), dot(x2, x2), dot(x3, x3)), 0.0);
  m = m * m;
  return 105.0 * dot(m * m, vec4(dot(p0, x0), dot(p1, x1), dot(p2, x2), dot(p3, x3)));
}

float hash(vec2 p) { return fract(sin(dot(p, vec2(12.9898, 78.233))) * 43758.5453); }
float hash2(vec2 p) { return fract(sin(dot(p, vec2(39.3468, 11.1353))) * 24634.6345); }
float ease5(float x) { return x < 0.5 ? 16.0 * pow(x, 5.0) : 1.0 - pow(-2.0 * x + 2.0, 5.0) * 0.5; }

const float PI = 3.14159265;
const float PERIOD = 3.6;   // 種子每 3.6 個視窗高重複一次，長頁面也鋪得滿
const float STROKE = 8.0;   // 排線間距（CSS px）

vec2 seed(int i) {
  float t = uTime;
  if (i == 0) return vec2(1.2, 0.4);
  if (i == 1) return vec2(0.6, 1.3);
  if (i == 2) return vec2(0.1, -0.1);
  if (i == 3) return vec2(0.8 + 0.3 * sin(t * 0.2), 0.25 + 0.05 * sin(t * 0.1));
  if (i == 4) return vec2(0.7 + 0.3 * sin(t * 0.2), 1.9 + 0.1 * sin(t * 0.05));
  if (i == 5) return vec2(-0.05, 3.2);
  return vec2(1.2, 3.4);
}

void main() {
  // y 朝下的 CSS 座標。不加捲動距離：墨紋固定在視窗裡，捲動時只有內容在動
  vec2 css = vec2(gl_FragCoord.x, uView.y * uDpr - gl_FragCoord.y) / uDpr;
  vec2 st = css / uView;

  // Voronoi 墨線：最近兩顆種子的距離差，被低頻雜訊扭曲
  vec2 warp = vec2(snoise(vec3(st * 2.0, uTime * 0.1)), snoise(vec3(st * 2.0 + 17.0, uTime * 0.1)));
  vec2 w = st + warp * 0.15;
  w.y = mod(w.y, PERIOD);
  float f1 = 100.0;
  float f2 = 100.0;
  for (int k = -1; k <= 1; k++) {
    for (int i = 0; i < 7; i++) {
      float d = distance(w, seed(i) + vec2(0.0, float(k) * PERIOD));
      if (d < f1) { f2 = f1; f1 = d; } else if (d < f2) { f2 = d; }
    }
  }
  float line = smoothstep(0.0, 0.35, f2 - f1);
  float level = smoothstep(0.19, 0.8, line * 0.7 + 0.1);

  // 兩張低頻遮罩：墨塊、顆粒區
  float nInk = snoise(vec3(st * 1.8, uTime * 0.06));
  float nGrain = snoise(vec3(st * 0.8 + vec2(253.0, -290.0), uTime * 0.1));
  float inkMask = clamp((nInk + 0.6) / 2.6, 0.0, 1.0);
  float grainMask = ease5(mix(0.2, 1.0, clamp((nGrain + 0.6) / 1.0, 0.0, 1.0)));

  // 交叉排線：一組斜線、一組隨 x 彎曲的線
  float a = ease5(sin(mod(css.x + css.y * 0.1, STROKE) / STROKE * PI));
  float curveBase = (st.y - 0.9) * length(uView) * 0.5;
  float b = ease5(sin(mod(curveBase * (st.x + 1.2), STROKE) / STROKE * PI));
  float strokes = a * b;

  // 逐像素的紙顆粒
  vec2 px = floor(gl_FragCoord.xy);
  float h = hash(px);
  float strokeNoise = strokes * hash2(px) * 0.5;

  float inkDepth = clamp(level + inkMask * 1.1, 0.0, 0.85) - h * 0.5;
  float ink = clamp((smoothstep(strokeNoise, strokeNoise + 0.4, inkDepth) + h * 0.32) / 1.32, 0.0, 1.0);
  float lifted = mix(0.1, 1.0, clamp(level + mix(0.32, 0.0, grainMask), 0.0, 1.0));
  float vn = lifted * mix(0.8, 1.8, h);
  float grain = clamp((smoothstep(0.12, 1.0, vn) + h * 0.2) / 1.2, 0.0, 1.0);
  float value = clamp(mix(ink, grain, clamp(vn, 0.0, 1.0)), 0.0, 1.0);

  // 原作 0 是白、1 是黑；夜空上反過來，只把「白」的部分畫成淡紫光
  float light = 1.0 - smoothstep(0.05, 0.8, value);
  vec3 col = mix(vec3(0.56, 0.47, 0.91), vec3(0.85, 0.84, 1.0), light);
  gl_FragColor = vec4(col * light, light);
}
`;

const FPS = 30;

function compile(gl: WebGLRenderingContext, type: number, src: string) {
  const s = gl.createShader(type);
  if (!s) return null;
  gl.shaderSource(s, src);
  gl.compileShader(s);
  if (!gl.getShaderParameter(s, gl.COMPILE_STATUS)) {
    console.warn("ink-backdrop:", gl.getShaderInfoLog(s));
    return null;
  }
  return s;
}

export function InkBackdrop() {
  const ref = useRef<HTMLCanvasElement>(null);
  useEffect(() => {
    const canvas = ref.current;
    if (!canvas) return;
    const gl = canvas.getContext("webgl", { alpha: true, premultipliedAlpha: true, antialias: false, depth: false });
    if (!gl) return;
    const vs = compile(gl, gl.VERTEX_SHADER, VERT);
    const fs = compile(gl, gl.FRAGMENT_SHADER, FRAG);
    if (!vs || !fs) return;
    const prog = gl.createProgram()!;
    gl.attachShader(prog, vs);
    gl.attachShader(prog, fs);
    gl.linkProgram(prog);
    if (!gl.getProgramParameter(prog, gl.LINK_STATUS)) return;
    gl.useProgram(prog);

    const buf = gl.createBuffer();
    gl.bindBuffer(gl.ARRAY_BUFFER, buf);
    gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 3, -1, -1, 3]), gl.STATIC_DRAW);
    const loc = gl.getAttribLocation(prog, "aPos");
    gl.enableVertexAttribArray(loc);
    gl.vertexAttribPointer(loc, 2, gl.FLOAT, false, 0, 0);
    const uView = gl.getUniformLocation(prog, "uView");
    const uDpr = gl.getUniformLocation(prog, "uDpr");
    const uTime = gl.getUniformLocation(prog, "uTime");

    // 顆粒要細才像紙，但高解析螢幕全解析太貴：最多 1.5 倍
    const dpr = Math.min(window.devicePixelRatio || 1, 1.5);
    const resize = () => {
      const w = window.innerWidth;
      const h = window.innerHeight;
      canvas.width = Math.round(w * dpr);
      canvas.height = Math.round(h * dpr);
      gl.viewport(0, 0, canvas.width, canvas.height);
      gl.uniform2f(uView, w, h);
      gl.uniform1f(uDpr, canvas.width / w);
    };
    resize();

    // 每次開頁從不同的時間點開始，墨紋不會每頁都一樣
    const t0 = performance.now() - Math.random() * 60_000;
    const draw = () => {
      gl.uniform1f(uTime, (performance.now() - t0) / 1000);
      gl.drawArrays(gl.TRIANGLES, 0, 3);
    };

    const reduced = matchMedia("(prefers-reduced-motion: reduce)").matches;
    let raf = 0;
    let last = 0;
    const loop = (now: number) => {
      raf = requestAnimationFrame(loop);
      if (now - last < 1000 / FPS) return;
      last = now;
      if (document.documentElement.hasAttribute("data-intro")) return;
      draw();
    };
    draw();
    canvas.dataset.ready = "";
    const onResize = () => {
      resize();
      draw();
    };
    window.addEventListener("resize", onResize);
    // 減少動態：只畫一張靜止的，不跑動畫
    if (!reduced) raf = requestAnimationFrame(loop);

    return () => {
      cancelAnimationFrame(raf);
      window.removeEventListener("resize", onResize);
      // 不呼叫 loseContext：同一張 canvas 之後拿到的會是失效的 context（開發模式的 Strict Mode 會把 effect 跑兩次）
      gl.deleteBuffer(buf);
      gl.deleteProgram(prog);
      gl.deleteShader(vs);
      gl.deleteShader(fs);
    };
  }, []);
  return <canvas ref={ref} aria-hidden className="ink-backdrop" />;
}
