"use client";

/**
 * 稅金之河的唱片球：網站上的音樂人撒成一顆球，水滴流到哪一組，球就轉到那張封面、放大亮起來。
 * 平常可以拖著轉，點封面從原位放大打開（FLIP），關閉時飛回原位。
 *
 * 借自 sumit011〈Spatial Archive — 3D Interactive Gallery〉（CodePen，MIT）：黃金角球面排列、
 * 拖曳慣性、點開放大與飛回。細節見 docs/projects/ui-references/。
 * 用 CSS 3D 而不用 three.js：封面是現成的 DOM（BandArt），一兩百張每幀只改 transform。
 */

import { useEffect, useLayoutEffect, useRef, useState } from "react";
import Link from "next/link";
import { X } from "lucide-react";
import { BandArt } from "@/components/band-art";
import { ListenButton } from "@/components/listen-controls";

export type SphereItem = { id: string; name: string };

/**
 * 卡片原本的設計尺寸。實際排版大小是 --card（量版面後算出來），卡片裡的字、圓角、陰影都照它的比例，
 * 不用 150px 畫好再縮小：每張卡是一塊獨立的圖層，手機上八十張大圖層會吃光顯示記憶體，
 * 瀏覽器就會丟掉旁邊的分流帶和支流，看起來像閃爍。
 */
const CARD = 150;
const GOLD = Math.PI * (3 - Math.sqrt(5));
const TAU = Math.PI * 2;
const clamp = (v: number, a: number, b: number) => Math.max(a, Math.min(b, v));
const easeOut = (k: number) => 1 - Math.pow(1 - k, 3);
const reduced = () => typeof matchMedia === "function" && matchMedia("(prefers-reduced-motion: reduce)").matches;

/** 第 k 張在單位球上的位置（y 朝下為正，跟 CSS 一樣） */
function fib(k: number, m: number) {
  const y = 1 - (2 * (k + 0.5)) / m;
  const r = Math.sqrt(1 - y * y);
  const th = k * GOLD;
  return { x: Math.cos(th) * r, y, z: Math.sin(th) * r };
}

export function DropSphere({
  items,
  land,
  hold = false,
  delay = 0,
  className,
}: {
  items: SphereItem[];
  /** 水滴落在誰身上；n 每滴一次加一，同一組被滴到兩次也會再轉一次 */
  land: { id: string; n: number } | null;
  /** 先藏著不展開（外面的開場還沒輪到球）；放開後過 delay 毫秒才從中心長出來 */
  hold?: boolean;
  delay?: number;
  className?: string;
}) {
  const stage = useRef<HTMLDivElement>(null);
  const cover = useRef<HTMLDivElement>(null);
  const info = useRef<HTMLDivElement>(null);
  const scrim = useRef<HTMLDivElement>(null);
  const closeBtn = useRef<HTMLButtonElement>(null);
  const nodes = useRef(new Map<string, HTMLButtonElement>());
  const [open, setOpen] = useState<string | null>(null);

  // 動畫迴圈讀的狀態放 ref，不觸發重新渲染
  const live = useRef({
    items,
    rot: { yaw: 0, pitch: -0.18, vy: 0, vp: 0 },
    /** 轉向某一張：起點、終點與開始時間 */
    spin: null as null | { y0: number; p0: number; y1: number; p1: number; t0: number },
    landed: null as string | null,
    open: null as string | null,
    down: false,
    dragged: false,
    srcRect: null as DOMRect | null,
    closing: false,
    /** 開始展開的時間；Infinity＝還藏著 */
    born: Infinity,
  });

  useLayoutEffect(() => {
    live.current.items = items;
  }, [items]);

  // 放開了才開始展開（減少動態效果時不等）
  useEffect(() => {
    live.current.born = hold ? Infinity : performance.now() + (reduced() ? 0 : delay);
  }, [hold, delay]);

  // 水滴落地：算出讓那張轉到正前方的角度，多繞一圈半再停下
  useEffect(() => {
    const L = live.current;
    if (!land) return;
    const k = L.items.findIndex((it) => it.id === land.id);
    if (k < 0) return;
    const p = fib(k, L.items.length);
    const yawTo = Math.atan2(-p.x, p.z);
    const pitchTo = clamp(Math.atan2(p.y, Math.hypot(p.x, p.z)), -1.45, 1.45);
    const { yaw, pitch } = L.rot;
    const turns = reduced() ? 0 : TAU * 1.5;
    const y1 = yawTo + TAU * Math.ceil((yaw + turns - yawTo) / TAU);
    L.landed = land.id;
    L.rot.vy = L.rot.vp = 0;
    if (reduced()) {
      L.rot.yaw = y1;
      L.rot.pitch = pitchTo;
      L.spin = null;
    } else L.spin = { y0: yaw, p0: pitch, y1, p1: pitchTo, t0: performance.now() };
  }, [land]);

  useEffect(() => {
    const el = stage.current;
    if (!el) return;
    const L = live.current;
    let raf = 0;
    let last = 0;
    let cardPx = 0;

    const tick = (now: number) => {
      raf = requestAnimationFrame(tick);
      const dt = last ? Math.min(0.05, (now - last) / 1000) : 0;
      last = now;
      const still = reduced();
      const W = el.clientWidth, H = el.clientHeight;
      const r = L.rot;
      if (L.spin) {
        const k = clamp((now - L.spin.t0) / 1600, 0, 1);
        const e = easeOut(k);
        r.yaw = L.spin.y0 + (L.spin.y1 - L.spin.y0) * e;
        r.pitch = L.spin.p0 + (L.spin.p1 - L.spin.p0) * e;
        if (k >= 1) L.spin = null;
      } else if (!L.down && L.open == null) {
        // 拖完放手每幀 ×0.935；停在落點那張時不自己轉，其他時候慢慢轉
        r.yaw += r.vy + (still || L.landed ? 0 : dt * 0.09);
        r.pitch = clamp(r.pitch + r.vp, -1.45, 1.45);
        const f = Math.pow(0.935, dt * 60);
        r.vy *= f;
        r.vp *= f;
      }

      const M = Math.max(1, L.items.length);
      // 小螢幕：最背面的卡本來就幾乎看不見，直接收掉，少占圖層
      const small = W < 720;
      const R = Math.min(W, H) * (small ? 0.42 : 0.44);
      const size = clamp((R * Math.sqrt((4 * Math.PI) / M) * 0.72) / CARD, 0.3, 0.62);
      const px = Math.round(size * CARD);
      if (px !== cardPx) {
        cardPx = px;
        el.style.setProperty("--card", `${px}px`);
      }
      const cy = Math.cos(r.yaw), sy = Math.sin(r.yaw), cp = Math.cos(r.pitch), sp = Math.sin(r.pitch);
      // 一開始從中心長出來；還藏著（born＝Infinity）就是 0。卡片邊長邊淡入，才不會先在中心疊成一團
      const grow = L.born === Infinity ? 0 : still ? 1 : easeOut(clamp((now - L.born) / 1100, 0, 1));
      const fade = clamp(grow * 2.5, 0, 1);
      L.items.forEach((it, k) => {
        const node = nodes.current.get(it.id);
        if (!node) return;
        const p = fib(k, M);
        const x1 = p.x * cy + p.z * sy;
        const z1 = -p.x * sy + p.z * cy;
        const y2 = p.y * cp - z1 * sp;
        const z2 = p.y * sp + z1 * cp;
        const front = (z2 + 1) / 2;
        const hit = L.landed === it.id && !L.spin;
        // 從四成半徑長出來，不從一個點：一百多張卡擠在中心會互相穿插，瀏覽器每幀要把它們切碎再排前後
        // （preserve-3d 的深度排序），合成器一幀要畫 50–60ms，正好卡在支流流到球心的時候。
        // 實測起點 0 → 畫格間隔最長 64ms；0.4 → 沒有超過 25ms 的
        const rr = R * (0.4 + 0.6 * grow);
        // 朝外的角度打個折，背面的卡才不會翻成鏡像
        const ry = (Math.atan2(x1, Math.abs(z2)) * 0.55 * 180) / Math.PI;
        const rx = (Math.asin(clamp(y2, -1, 1)) * 0.55 * 180) / Math.PI;
        const s = hit ? 1.9 : 1;
        const o = fade * (L.open === it.id ? 0 : hit ? 1 : (small ? clamp((front - 0.25) / 0.15, 0, 1) : 1) * (0.1 + 0.9 * front ** 3) * (L.landed && !L.spin ? 0.55 : 1));
        node.style.transform = `translate3d(${(x1 * rr).toFixed(1)}px,${(y2 * rr).toFixed(1)}px,${(z2 * rr + (hit ? 80 : 0)).toFixed(1)}px) rotateY(${ry.toFixed(2)}deg) rotateX(${rx.toFixed(2)}deg) scale(${s.toFixed(3)})`;
        node.style.opacity = o.toFixed(3);
        node.style.visibility = o < 0.01 ? "hidden" : "visible";
        node.style.pointerEvents = o < 0.3 ? "none" : "auto";
        if (hit) node.dataset.hit = "";
        else delete node.dataset.hit;
      });
    };

    // 拖曳轉球；移動超過 5px 才算拖，放手那下不當成點封面
    let sx = 0, sy0 = 0, lx = 0, ly = 0, mouse = false;
    const down = (e: PointerEvent) => {
      if (e.button !== 0) return;
      L.down = true;
      L.dragged = false;
      mouse = e.pointerType === "mouse";
      sx = lx = e.clientX;
      sy0 = ly = e.clientY;
    };
    const move = (e: PointerEvent) => {
      if (!L.down) return;
      const dx = e.clientX - lx, dy = e.clientY - ly;
      lx = e.clientX;
      ly = e.clientY;
      if (!L.dragged && Math.hypot(e.clientX - sx, e.clientY - sy0) > 5) {
        L.dragged = true;
        L.spin = null;
        L.landed = null;
        el.style.cursor = "grabbing";
      }
      if (!L.dragged) return;
      L.rot.vy = dx * 0.005;
      L.rot.yaw += L.rot.vy;
      // 觸控時直向留給捲動頁面，只有滑鼠能上下轉
      if (mouse) {
        L.rot.vp = clamp(-dy * 0.004, -0.05, 0.05);
        L.rot.pitch = clamp(L.rot.pitch + L.rot.vp, -1.45, 1.45);
      }
    };
    const up = () => {
      if (!L.down) return;
      L.down = false;
      el.style.cursor = "";
      setTimeout(() => (L.dragged = false), 0);
    };
    el.addEventListener("pointerdown", down);
    addEventListener("pointermove", move);
    addEventListener("pointerup", up);
    addEventListener("pointercancel", up);

    // 看不到就停
    let seen = true;
    const run = () => {
      const go = seen && !document.hidden;
      if (go && !raf) {
        last = 0;
        raf = requestAnimationFrame(tick);
      } else if (!go && raf) {
        cancelAnimationFrame(raf);
        raf = 0;
      }
    };
    const io = new IntersectionObserver(([e]) => {
      seen = !!e?.isIntersecting;
      run();
    });
    io.observe(el);
    document.addEventListener("visibilitychange", run);
    run();
    return () => {
      cancelAnimationFrame(raf);
      io.disconnect();
      document.removeEventListener("visibilitychange", run);
      el.removeEventListener("pointerdown", down);
      removeEventListener("pointermove", move);
      removeEventListener("pointerup", up);
      removeEventListener("pointercancel", up);
    };
  }, []);

  const flip = (from: DOMRect, to: DOMRect) =>
    `translate(${to.left - from.left}px,${to.top - from.top}px) scale(${to.width / from.width},${to.height / from.height})`;

  function openCard(id: string) {
    const L = live.current;
    if (L.dragged) return;
    const node = nodes.current.get(id);
    L.srcRect = node ? node.getBoundingClientRect() : null;
    L.open = id;
    setOpen(id);
  }

  // 打開：封面從它在球上的位置放大到中央
  useLayoutEffect(() => {
    if (open == null || !cover.current) return;
    const L = live.current;
    const to = cover.current.getBoundingClientRect();
    if (L.srcRect && !reduced()) {
      cover.current.animate([{ transform: flip(to, L.srcRect), borderRadius: "10px" }, { transform: "none" }], {
        duration: 560,
        easing: "cubic-bezier(0.22, 1, 0.36, 1)",
      });
      info.current?.animate([{ opacity: 0, transform: "translateY(12px)" }, { opacity: 1, transform: "none" }], {
        duration: 360,
        delay: 220,
        easing: "ease-out",
        fill: "backwards",
      });
      scrim.current?.animate([{ opacity: 0 }, { opacity: 1 }], { duration: 300 });
    }
    L.srcRect = null;
    closeBtn.current?.focus({ preventScroll: true });
  }, [open]);

  // 關閉：重新量那張卡現在的位置，飛回去，最後一段淡出交給 3D 卡
  function close() {
    const L = live.current;
    const id = L.open;
    if (id == null || L.closing) return;
    const done = () => {
      L.closing = false;
      L.open = null;
      setOpen(null);
      nodes.current.get(id)?.focus({ preventScroll: true });
    };
    const node = nodes.current.get(id);
    if (reduced() || !cover.current || !node) return done();
    L.closing = true;
    const from = cover.current.getBoundingClientRect();
    // 卡片開著時是透明的，量得到位置
    const to = node.getBoundingClientRect();
    info.current?.animate([{ opacity: 1 }, { opacity: 0 }], { duration: 180, fill: "forwards" });
    scrim.current?.animate([{ opacity: 1 }, { opacity: 0 }], { duration: 420, fill: "forwards" });
    const a = cover.current.animate(
      [
        { transform: "none", opacity: 1 },
        { transform: flip(from, to), opacity: 1, offset: 0.72 },
        { transform: flip(from, to), opacity: 0 },
      ],
      { duration: 460, easing: "cubic-bezier(0.64, 0, 0.78, 0)", fill: "forwards" },
    );
    a.onfinish = done;
  }

  const sel = open != null ? items.find((it) => it.id === open) : undefined;

  return (
    <>
      <div
        ref={stage}
        role="region"
        aria-label="網站上的音樂人排成一顆球：拖曳轉動，點封面打開"
        className={`relative cursor-grab touch-pan-y overflow-hidden select-none ${className ?? ""}`}
        style={{ perspective: 1100, "--card": `${CARD * 0.35}px` } as React.CSSProperties}
      >
        <div className="absolute inset-0 transform-3d">
          {items.map((it) => (
            <button
              key={it.id}
              type="button"
              ref={(n) => {
                if (n) nodes.current.set(it.id, n);
                else nodes.current.delete(it.id);
              }}
              onClick={() => openCard(it.id)}
              aria-label={it.name}
              className="absolute top-1/2 left-1/2 overflow-hidden rounded-[calc(var(--card)*0.067)] text-left opacity-0 shadow-[0_calc(var(--card)*0.03)_calc(var(--card)*0.08)_rgba(0,0,0,.45)] md:shadow-[0_calc(var(--card)*0.067)_calc(var(--card)*0.2)_rgba(0,0,0,.45)] backface-hidden focus-visible:outline-2 focus-visible:outline-apricot data-hit:shadow-[0_0_0_calc(var(--card)*0.02)_#ffd9a8,0_0_calc(var(--card)*0.32)_rgba(255,217,168,.55)]"
              style={{ width: "var(--card)", height: "var(--card)", margin: "calc(var(--card) / -2) 0 0 calc(var(--card) / -2)" }}
            >
              <BandArt name={it.name} className="absolute inset-0" glyphClass="hidden" />
              <span className="absolute inset-0 flex items-end bg-linear-to-t from-black/60 via-black/10 to-transparent p-[calc(var(--card)*0.08)]">
                <span className="line-clamp-3 font-serif text-[length:calc(var(--card)*0.2133)] leading-[1.08] font-black text-white [text-shadow:0_calc(var(--card)*0.013)_calc(var(--card)*0.067)_rgba(0,0,0,.6)]">{it.name}</span>
              </span>
            </button>
          ))}
        </div>
      </div>

      {sel && (
        <div
          role="dialog"
          aria-modal="true"
          aria-label={sel.name}
          onKeyDown={(e) => e.key === "Escape" && close()}
          className="fixed inset-0 z-50 flex items-center justify-center p-5"
        >
          <div ref={scrim} aria-hidden onClick={close} className="absolute inset-0 bg-night/75 backdrop-blur-md" />
          <div className="relative grid max-h-full w-full max-w-[52rem] grid-cols-1 items-center gap-7 overflow-auto sm:grid-cols-2">
            <div ref={cover} className="relative mx-auto aspect-square w-full max-w-[20rem] origin-top-left overflow-hidden rounded-2xl shadow-[0_30px_80px_rgba(0,0,0,.55)] sm:max-w-none">
              <BandArt name={sel.name} className="absolute inset-0" glyphClass="text-[10rem] right-4 top-1" />
            </div>
            <div ref={info} className="flex flex-col gap-3.5">
              <h2 className="font-serif text-4xl leading-tight font-black">{sel.name}</h2>
              <p className="text-paper">這組音樂人也有你的一份支持。</p>
              <div className="flex flex-wrap gap-2.5">
                <ListenButton artist={{ id: sel.id, name: sel.name, work: null }} />
                <Link href={`/artist/${sel.id}`} className="inline-flex min-h-13 items-center rounded-full border border-white/25 px-5 font-bold hover:bg-white/10">
                  看音樂人頁
                </Link>
              </div>
              <button
                ref={closeBtn}
                type="button"
                onClick={close}
                className="inline-flex min-h-11 items-center gap-1.5 self-start rounded-full border border-white/20 px-4 font-bold hover:bg-white/10"
              >
                <X className="size-4" aria-hidden />
                關閉
              </button>
            </div>
          </div>
        </div>
      )}
    </>
  );
}
