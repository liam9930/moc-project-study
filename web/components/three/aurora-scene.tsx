"use client";

// 會流動的極光與月亮（Three.js shader）。背景色仍由外層的 CSS 負責，這裡只畫透明底上的月亮和光帶，
// 所以 WebGL 還沒載入或開不起來時，顯示原本的 CSS 版 <Aurora/>，畫面不會空掉。
// 視差：月亮在最遠，跟滑鼠反方向移；三道光帶由遠到近，越前面的跟滑鼠移得越多。
// 捲動時月亮慢慢升起、光帶稍微往下沉，拉開遠近。「減少動態」的人只看到靜止的一格。
import { useRef } from "react";
import { cn } from "cn";
import { Aurora } from "@/components/aurora";
import { useThreeScene, type SceneContext } from "./use-three";

export type MoonSpot = {
  /** 月亮中心離左（或右）邊幾 px */
  x: number;
  side: "left" | "right";
  /** 月亮中心離上緣幾 px */
  y: number;
  /** 半徑 px */
  r: number;
};

const VERT = /* glsl */ `
varying vec2 vUv;
void main() { vUv = uv; gl_Position = vec4(position.xy, 0.0, 1.0); }
`;

const FRAG = /* glsl */ `
precision highp float;
varying vec2 vUv;
uniform float uTime;
uniform vec2 uRes;      // px
uniform vec3 uMoon;     // 中心 x, y（px，左上為原點）與半徑
uniform float uRibbon;  // 光帶中心離上緣幾 px
uniform vec2 uMouse;    // -1..1

vec3 C1 = vec3(1.0, 0.541, 0.361);   // #ff8a5c
vec3 C2 = vec3(0.753, 0.545, 1.0);   // #c08bff
vec3 C3 = vec3(0.914, 0.839, 1.0);   // #e9d6ff

float wave(float x, float t, float k) {
  return sin(x * 2.6 + t * 0.35 + k) * 0.55
       + sin(x * 5.3 - t * 0.52 + k * 1.7) * 0.25
       + sin(x * 9.1 + t * 0.8 + k * 2.3) * 0.08;
}

// depth：越大越靠近看的人，跟滑鼠移得越多
vec3 ribbon(vec2 p, float y0, float amp, float k, vec3 col, float width, float t, float depth) {
  float x = p.x / uRes.x * 3.14159 + uMouse.x * 0.32 * depth;
  float yc = y0 + wave(x, t, k) * amp + uMouse.y * 11.0 * depth;
  float d = p.y - yc;
  // 細亮的線 + 往上漸淡的光幕（極光的簾子）
  float line = exp(-abs(d) / width) * 0.9;
  float curtain = d < 0.0 ? exp(d / (amp * 1.4)) * 0.22 : 0.0;
  float flicker = 0.75 + 0.25 * sin(p.x * 0.045 + t * 1.3 + k * 4.0) * sin(p.x * 0.013 - t * 0.6);
  return col * (line + curtain * flicker);
}

void main() {
  vec2 p = vec2(vUv.x, 1.0 - vUv.y) * uRes;   // px，左上為原點
  float t = uTime;
  vec3 c = vec3(0.0);

  float amp = min(uRes.x, 520.0) * 0.09;
  c += ribbon(p, uRibbon,        amp,        0.0, C1, 1.6, t,        1.4);
  c += ribbon(p, uRibbon + 18.0, amp * 1.05, 0.9, C2, 1.3, t * 0.92, 1.0) * 0.85;
  c += ribbon(p, uRibbon + 36.0, amp * 1.1,  1.8, C3, 0.9, t * 0.85, 0.6) * 0.55;

  // 月亮：圓盤 + 光暈
  vec2 m = uMoon.xy + uMouse * vec2(-12.0, -8.0);
  float d = length(p - m);
  float r = uMoon.z;
  vec2 q = (p - (m - r * 0.2)) / r;
  vec3 disc = mix(vec3(1.0, 0.973, 0.902), mix(vec3(1.0, 0.851, 0.659), vec3(0.961, 0.659, 0.478), smoothstep(0.6, 1.2, length(q))), smoothstep(0.0, 0.6, length(q)));
  float inside = smoothstep(r + 0.8, r - 0.8, d);
  float glow = exp(-(max(d - r, 0.0)) / (r * 0.55)) * 0.55 * (0.92 + 0.08 * sin(t * 0.9));
  c = mix(c + vec3(1.0, 0.84, 0.67) * glow, disc, inside);

  float a = clamp(max(c.r, max(c.g, c.b)), 0.0, 1.0);
  gl_FragColor = vec4(c / max(a, 1e-3), a);
}
`;

export function AuroraScene({
  className,
  moon = { x: 92, side: "right", y: 124, r: 44 },
  ribbon = 250,
  fallbackMoonClass,
}: {
  className?: string;
  moon?: MoonSpot;
  ribbon?: number;
  /** WebGL 不能用時，CSS 版月亮的位置 */
  fallbackMoonClass?: string;
}) {
  const ref = useRef<HTMLDivElement>(null);

  const status = useThreeScene(ref, ({ THREE, renderer, canvas, reduced, invalidate }: SceneContext) => {
    const scene = new THREE.Scene();
    const camera = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1);
    const uniforms = {
      uTime: { value: 0 },
      uRes: { value: new THREE.Vector2(1, 1) },
      uMoon: { value: new THREE.Vector3(0, 0, moon.r) },
      uRibbon: { value: ribbon },
      uMouse: { value: new THREE.Vector2(0, 0) },
    };
    const material = new THREE.ShaderMaterial({ vertexShader: VERT, fragmentShader: FRAG, uniforms, transparent: true, depthTest: false });
    const geometry = new THREE.PlaneGeometry(2, 2);
    scene.add(new THREE.Mesh(geometry, material));

    let width = 1;
    // 滑鼠：目標值與緩動中的值
    const target = new THREE.Vector2();
    const onMove = (e: PointerEvent) => {
      const b = canvas.getBoundingClientRect();
      target.set(Math.max(-1, Math.min(1, ((e.clientX - b.left) / b.width) * 2 - 1)), Math.max(-1, Math.min(1, ((e.clientY - b.top) / b.height) * 2 - 1)));
      if (reduced) {
        uniforms.uMouse.value.copy(target);
        invalidate();
      }
    };
    // 捲動：容器從畫面底部進來到離開上緣，月亮升起 0 → 40px
    let rise = 0;
    const onScroll = () => {
      const b = canvas.getBoundingClientRect();
      const p = 1 - (b.top + b.height) / (window.innerHeight + b.height);
      rise = Math.max(0, Math.min(1, p)) * 40;
      if (reduced) invalidate();
    };
    const placeMoon = () => {
      const x = moon.side === "left" ? moon.x : width - moon.x;
      uniforms.uMoon.value.set(x, moon.y + 20 - rise, moon.r);
      // 月亮升起時光帶往下沉一點，遠近拉開
      uniforms.uRibbon.value = ribbon + rise * 0.35;
    };
    window.addEventListener("pointermove", onMove, { passive: true });
    window.addEventListener("scroll", onScroll, { passive: true });
    onScroll();

    return {
      frame(t, dt) {
        uniforms.uTime.value = reduced ? 8 : t;
        if (!reduced) uniforms.uMouse.value.lerp(target, Math.min(1, dt * 2.5));
        placeMoon();
        renderer.render(scene, camera);
      },
      resize(w, h) {
        width = w;
        uniforms.uRes.value.set(w, h);
      },
      dispose() {
        window.removeEventListener("pointermove", onMove);
        window.removeEventListener("scroll", onScroll);
        geometry.dispose();
        material.dispose();
      },
    };
  });

  return (
    <div aria-hidden className={cn("pointer-events-none absolute inset-0 overflow-hidden", className)}>
      {status !== "ready" && <Aurora moonClass={fallbackMoonClass} />}
      <div ref={ref} className="absolute inset-0" />
    </div>
  );
}
