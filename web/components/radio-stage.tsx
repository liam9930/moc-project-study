"use client";

/**
 * /radio 的唱片球與唱片架：同一批封面在兩種排列之間飛過去，目錄模式時縮成旁邊的小唱片架。
 *
 * 借自兩個 CodePen 作品（MIT），細節見 docs/projects/ui-references/：
 * - 唱片球、拖曳慣性、三排列錯開飛行、點開 FLIP 放大：sumit011〈Spatial Archive — 3D Interactive Gallery〉
 * - 斜向疊卡、無限循環、滑過抽出、目錄同步：sumit011〈Card Stack Portfolio〉
 *
 * 用 CSS 3D 而不用 three.js：封面是現成的 DOM（BandArt），一兩百張每幀只改 transform。
 * 每張卡的位置每幀由 target() 算，換排列或篩選時記下當下位置，錯開延遲補間過去。
 */

import { useCallback, useEffect, useLayoutEffect, useRef, useState } from "react";
import Link from "next/link";
import { X } from "lucide-react";
import { BandArt } from "@/components/band-art";
import { ListenButton } from "@/components/listen-controls";
import type { ViewKey } from "@/lib/wall";

export type StageItem = { id: string; name: string; work: string | null };

type Pose = { x: number; y: number; z: number; ry: number; rx: number; s: number; o: number };

const CARD = 150;
const GOLD = Math.PI * (3 - Math.sqrt(5));
const clamp = (v: number, a: number, b: number) => Math.max(a, Math.min(b, v));
const easeOut = (k: number) => 1 - Math.pow(1 - k, 5);
/** 循環的距離：從 a 到 b 走最短的那一邊，結果在 [-m/2, m/2) */
const wrapRel = (d: number, m: number) => ((((d + m / 2) % m) + m) % m) - m / 2;
const reduced = () => typeof matchMedia === "function" && matchMedia("(prefers-reduced-motion: reduce)").matches;

export function RadioStage({
  items,
  view,
  seekId,
  label,
  className,
}: {
  items: StageItem[];
  view: ViewKey;
  /** 目錄模式：滑過哪一列，唱片架就轉到那張 */
  seekId?: string | null;
  /** 點開時標在名字上方，例如「影視局・2026」 */
  label: string;
  className?: string;
}) {
  const stage = useRef<HTMLDivElement>(null);
  const pill = useRef<HTMLDivElement>(null);
  const cover = useRef<HTMLDivElement>(null);
  const info = useRef<HTMLDivElement>(null);
  const scrim = useRef<HTMLDivElement>(null);
  const closeBtn = useRef<HTMLButtonElement>(null);
  const nodes = useRef(new Map<string, HTMLButtonElement>());
  const [hover, setHover] = useState<string | null>(null);
  const [open, setOpen] = useState<string | null>(null);

  // 動畫迴圈讀的狀態都放 ref，不觸發重新渲染
  const live = useRef({
    view,
    items,
    hover: null as string | null,
    open: null as string | null,
    rank: new Map<string, number>(),
    pose: new Map<string, Pose>(),
    from: new Map<string, Pose>(),
    delay: new Map<string, number>(),
    t0: 0,
    persp: 1100,
    perspFrom: 1100,
    sphere: { yaw: 0, pitch: -0.18, vy: 0, vp: 0 },
    shelf: { cur: 0, vel: 0 },
    seek: null as number | null,
    down: false,
    dragged: false,
    srcRect: null as DOMRect | null,
    closing: false,
  });

  /** 換排列或篩選：記下每張卡現在的位置，錯開延遲飛到新位置 */
  const retarget = useCallback(() => {
    const L = live.current;
    L.from = new Map([...L.pose].map(([k, p]) => [k, { ...p }]));
    L.t0 = performance.now();
    L.perspFrom = L.persp;
    const n = Math.max(1, L.items.length);
    L.delay = new Map(L.items.map((it, i) => [it.id, reduced() ? 0 : (i / n) * 260 + ((i * 37) % 11) * 8]));
  }, []);

  useLayoutEffect(() => {
    const L = live.current;
    const changed = L.items !== items;
    L.items = items;
    L.rank = new Map(items.map((it, i) => [it.id, i]));
    if (changed) {
      L.shelf.cur = 0;
      L.seek = null;
    }
    if (changed || L.view !== view) {
      L.view = view;
      retarget();
    }
  }, [items, view, retarget]);

  useEffect(() => {
    const L = live.current;
    L.seek = seekId != null ? (L.rank.get(seekId) ?? null) : null;
  }, [seekId]);

  useEffect(() => {
    live.current.hover = hover;
  }, [hover]);

  useEffect(() => {
    const el = stage.current;
    if (!el) return;
    const L = live.current;

    const target = (id: string, k: number, W: number, H: number): Pose => {
      const M = Math.max(1, L.items.length);
      const phone = W < 720;
      const hovered = L.hover === id;
      if (L.view === "sphere") {
        // 黃金角把封面均勻撒在球面；朝外的角度打個折，背面的卡才不會翻成鏡像
        const R = Math.min(W, H) * (phone ? 0.4 : 0.38) * clamp(Math.sqrt(M / 140), 0.6, 1);
        const yy = 1 - (2 * (k + 0.5)) / M;
        const rr = Math.sqrt(1 - yy * yy);
        const th = k * GOLD;
        const x = Math.cos(th) * rr, z = Math.sin(th) * rr;
        const { yaw, pitch } = L.sphere;
        const x1 = x * Math.cos(yaw) + z * Math.sin(yaw);
        const z1 = -x * Math.sin(yaw) + z * Math.cos(yaw);
        const y2 = yy * Math.cos(pitch) - z1 * Math.sin(pitch);
        const z2 = yy * Math.sin(pitch) + z1 * Math.cos(pitch);
        const front = (z2 + 1) / 2;
        const size = clamp((R * Math.sqrt((4 * Math.PI) / M) * 0.7) / CARD, 0.3, 0.62);
        return {
          x: x1 * R,
          y: y2 * R,
          z: z2 * R,
          ry: (Math.atan2(x1, Math.abs(z2)) * 0.55 * 180) / Math.PI,
          rx: (Math.asin(clamp(y2, -1, 1)) * 0.55 * 180) / Math.PI,
          s: size * (hovered ? 1.14 : 1),
          o: 0.1 + 0.9 * front ** 3,
        };
      }
      // 唱片架：斜疊一排，無限循環，兩端淡出；滑過的那張往右抽出，名字才看得到
      const index = L.view === "index";
      const rel = wrapRel(k - L.shelf.cur, M);
      const gap = phone ? 40 : index ? 30 : 62;
      const span = index ? 4 : phone ? 6 : 10;
      const s = index ? 0.78 : phone ? 0.92 : 1.1;
      // 抽出來的：滑過的那張；沒有滑過時（手機）是停在中間的那張；目錄模式是滑過的那一列
      const centered = L.hover == null && Math.round(wrapRel(L.shelf.cur, M) + M) % M === k;
      const out = hovered || (index ? L.seek === k : centered) ? 1 : 0;
      return {
        x: (index ? -W * 0.12 : -W * 0.04) + rel * gap + out * CARD * s * 0.62,
        y: rel * 2,
        z: -rel * (index ? 30 : 44) + out * 24,
        ry: -38,
        rx: 0,
        s,
        o: clamp((span + 2 - Math.abs(rel)) / 3, 0, 1),
      };
    };

    let raf = 0;
    let last = 0;
    const tick = (now: number) => {
      raf = requestAnimationFrame(tick);
      const dt = last ? Math.min(0.05, (now - last) / 1000) : 0;
      last = now;
      const still = reduced();
      const W = el.clientWidth, H = el.clientHeight;
      const paused = L.open != null;
      const M = Math.max(1, L.items.length);

      // 唱片球：拖曳累加，放手後每幀 ×0.935，平常自己慢慢轉
      const sp = L.sphere;
      if (!L.down && !paused) {
        sp.yaw += sp.vy + (still ? 0 : dt * 0.09);
        sp.pitch = clamp(sp.pitch + sp.vp, -1.1, 1.1);
        const f = Math.pow(0.935, dt * 60);
        sp.vy *= f;
        sp.vp *= f;
      }
      // 唱片架：慣性，停下來吸到最近一張；目錄滑過某列時轉到那張
      const sh = L.shelf;
      if (!L.down && !paused) {
        if (L.seek != null) {
          sh.cur += wrapRel(L.seek - sh.cur, M) * (still ? 1 : Math.min(1, dt * 7));
          sh.vel = 0;
        } else {
          sh.cur += sh.vel;
          sh.vel *= Math.pow(0.9, dt * 60);
          if (Math.abs(sh.vel) < 0.01) sh.cur += (Math.round(sh.cur) - sh.cur) * (still ? 1 : Math.min(1, dt * 8));
        }
      }
      // 唱片球用一般透視，唱片架拉遠一點，接近原作的望遠壓縮
      const pTo = L.view === "sphere" ? 1100 : 2600;
      const gk = still ? 1 : clamp((now - L.t0) / 900, 0, 1);
      L.persp = L.perspFrom + (pTo - L.perspFrom) * easeOut(gk);
      el.style.perspective = `${L.persp.toFixed(0)}px`;

      L.items.forEach((it, k) => {
        const node = nodes.current.get(it.id);
        if (!node) return;
        const t = target(it.id, k, W, H);
        // 新出現的卡從下方升上來
        const f = L.from.get(it.id) ?? { ...t, y: t.y + H * 0.5, o: 0 };
        const p = still ? 1 : easeOut(clamp((now - L.t0 - (L.delay.get(it.id) ?? 0)) / 760, 0, 1));
        const c: Pose = p >= 1 ? t : {
          x: f.x + (t.x - f.x) * p,
          y: f.y + (t.y - f.y) * p,
          z: f.z + (t.z - f.z) * p,
          ry: f.ry + (t.ry - f.ry) * p,
          rx: f.rx + (t.rx - f.rx) * p,
          s: f.s + (t.s - f.s) * p,
          o: f.o + (t.o - f.o) * p,
        };
        L.pose.set(it.id, c);
        const o = L.open === it.id ? 0 : c.o;
        node.style.transform = `translate3d(${c.x.toFixed(1)}px,${c.y.toFixed(1)}px,${c.z.toFixed(1)}px) rotateY(${c.ry.toFixed(2)}deg) rotateX(${c.rx.toFixed(2)}deg) scale(${c.s.toFixed(3)})`;
        node.style.opacity = o.toFixed(3);
        node.style.visibility = o < 0.01 ? "hidden" : "visible";
        node.style.pointerEvents = o < 0.35 ? "none" : "auto";
      });
    };

    // 拖曳：唱片球轉、唱片架翻；移動超過 5px 才算拖，放手那下不當成點封面
    let sx = 0, sy = 0, lx = 0, ly = 0, mouse = false;
    const down = (e: PointerEvent) => {
      if (e.button !== 0 || L.view === "index") return;
      L.down = true;
      L.dragged = false;
      L.seek = null;
      mouse = e.pointerType === "mouse";
      sx = lx = e.clientX;
      sy = ly = e.clientY;
    };
    const move = (e: PointerEvent) => {
      if (pill.current) pill.current.style.transform = `translate(${e.clientX + 16}px,${e.clientY + 18}px)`;
      if (!L.down) return;
      const dx = e.clientX - lx, dy = e.clientY - ly;
      lx = e.clientX;
      ly = e.clientY;
      if (!L.dragged && Math.hypot(e.clientX - sx, e.clientY - sy) > 5) {
        L.dragged = true;
        el.style.cursor = "grabbing";
        setHover(null);
      }
      if (!L.dragged) return;
      if (L.view === "sphere") {
        L.sphere.vy = dx * 0.005;
        L.sphere.yaw += L.sphere.vy;
        // 觸控時直向留給捲動頁面，只有滑鼠能上下轉
        if (mouse) {
          L.sphere.vp = clamp(-dy * 0.004, -0.05, 0.05);
          L.sphere.pitch = clamp(L.sphere.pitch + L.sphere.vp, -1.1, 1.1);
        }
      } else {
        L.shelf.vel = -dx / (el.clientWidth < 720 ? 40 : 62);
        L.shelf.cur += L.shelf.vel;
      }
    };
    const up = () => {
      if (!L.down) return;
      L.down = false;
      el.style.cursor = "";
      setTimeout(() => (L.dragged = false), 0);
    };
    const wheel = (e: WheelEvent) => {
      if (L.view !== "shelf" || L.open != null) return;
      e.preventDefault();
      L.seek = null;
      L.shelf.vel = clamp(L.shelf.vel + (e.deltaY + e.deltaX) * 0.0025, -1.2, 1.2);
    };
    el.addEventListener("pointerdown", down);
    addEventListener("pointermove", move);
    addEventListener("pointerup", up);
    addEventListener("pointercancel", up);
    el.addEventListener("wheel", wheel, { passive: false });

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
      el.removeEventListener("wheel", wheel);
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
    setHover(null);
    setOpen(id);
  }

  // 打開：封面從它在球上或架上的位置放大到中央（FLIP）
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
    const visible = (L.pose.get(id)?.o ?? 0) > 0.3;
    if (reduced() || !cover.current || !node || !visible) return done();
    L.closing = true;
    const from = cover.current.getBoundingClientRect();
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

  function next() {
    const L = live.current;
    const k = L.rank.get(L.open ?? "") ?? -1;
    const it = items[(k + 1) % items.length];
    if (!it) return;
    L.open = it.id;
    L.seek = (k + 1) % items.length;
    setOpen(it.id);
  }

  const sel = open != null ? items.find((it) => it.id === open) : undefined;
  const hovered = hover != null ? items.find((it) => it.id === hover) : undefined;

  return (
    <>
      <div
        ref={stage}
        data-view={view}
        className={`group/stage relative cursor-grab touch-pan-y overflow-hidden select-none ${className ?? ""}`}
        style={{ perspective: 1100 }}
        aria-label={view === "sphere" ? "唱片球：拖曳轉動，點封面打開" : "唱片架：滾輪或左右拖曳翻動，點封面打開"}
        role="region"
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
              onPointerEnter={(e) => e.pointerType === "mouse" && !live.current.dragged && setHover(it.id)}
              onPointerLeave={() => setHover((h) => (h === it.id ? null : h))}
              onFocus={() => {
                const L = live.current;
                if (L.view !== "sphere") L.seek = L.rank.get(it.id) ?? null;
              }}
              aria-label={`${it.name}${it.work ? `，作品《${it.work}》` : ""}`}
              className="absolute top-1/2 left-1/2 overflow-hidden rounded-[10px] text-left opacity-0 shadow-[0_10px_30px_rgba(0,0,0,.45)] backface-hidden focus-visible:outline-2 focus-visible:outline-apricot"
              style={{ width: CARD, height: CARD, margin: `${-CARD / 2}px 0 0 ${-CARD / 2}px` }}
            >
              <BandArt name={it.name} className="absolute inset-0" glyphClass="text-[4rem] right-2 top-0.5 group-data-[view=sphere]/stage:hidden" />
              {/* 唱片球：卡片縮得小，只放大字的名字；唱片架：名字＋作品 */}
              <span className="absolute inset-0 hidden items-end bg-linear-to-t from-black/60 via-black/10 to-transparent p-3 group-data-[view=sphere]/stage:flex">
                <span className="line-clamp-3 font-serif text-[2rem] leading-[1.08] font-black text-white [text-shadow:0_2px_10px_rgba(0,0,0,.6)]">
                  {it.name}
                </span>
              </span>
              <span className="absolute inset-x-2.5 bottom-2 flex flex-col gap-0.5 group-data-[view=sphere]/stage:hidden">
                <span className="line-clamp-2 text-[1.0625rem] leading-tight font-bold text-white [text-shadow:0_1px_6px_rgba(0,0,0,.55)]">{it.name}</span>
                {it.work && <span className="truncate text-xs font-medium text-white/85">《{it.work}》</span>}
              </span>
            </button>
          ))}
        </div>
      </div>

      <div
        ref={pill}
        aria-hidden
        className="pointer-events-none fixed top-0 left-0 z-40 rounded-full bg-paper/95 px-3 py-1.5 text-[0.8125rem] font-bold whitespace-nowrap text-ink transition-opacity"
        style={{ opacity: hovered ? 1 : 0 }}
      >
        {hovered && (
          <>
            {hovered.name}
            {hovered.work && <span className="font-medium">・《{hovered.work}》</span>}
          </>
        )}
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
          <div className="relative grid max-h-full w-full max-w-[55rem] grid-cols-1 items-center gap-7 overflow-auto sm:grid-cols-2">
            <div ref={cover} className="relative mx-auto aspect-square w-full max-w-[22rem] origin-top-left overflow-hidden rounded-2xl shadow-[0_30px_80px_rgba(0,0,0,.55)] sm:max-w-none">
              <BandArt name={sel.name} className="absolute inset-0" glyphClass="text-[10rem] right-4 top-1" />
            </div>
            <div ref={info} className="flex flex-col gap-3.5">
              <p className="kicker text-grad">{label}</p>
              <h2 className="font-serif text-4xl leading-tight font-black">{sel.name}</h2>
              {sel.work && <p className="text-lg text-soft">《{sel.work}》</p>}
              <p className="text-paper">這張作品也有你的一份支持。</p>
              <div className="flex flex-wrap gap-2.5">
                <ListenButton artist={{ id: sel.id, name: sel.name, work: sel.work }} />
                <Link
                  href={`/artist/${sel.id}`}
                  className="inline-flex min-h-13 items-center rounded-full border border-white/25 px-5 font-bold hover:bg-white/10"
                >
                  看音樂人頁
                </Link>
              </div>
              <div className="flex flex-wrap gap-2.5">
                <button type="button" onClick={next} className="min-h-11 rounded-full px-4 font-bold text-apricot hover:underline">
                  下一張 →
                </button>
                <button
                  ref={closeBtn}
                  type="button"
                  onClick={close}
                  className="inline-flex min-h-11 items-center gap-1.5 rounded-full border border-white/20 px-4 font-bold hover:bg-white/10"
                >
                  <X className="size-4" aria-hidden />
                  關閉
                </button>
              </div>
            </div>
          </div>
        </div>
      )}
    </>
  );
}
