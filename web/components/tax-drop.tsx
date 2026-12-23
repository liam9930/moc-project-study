"use client";

import Link from "next/link";
import { useEffect, useMemo, useRef, useState } from "react";
import { BandArt } from "@/components/band-art";
import { DropSphere, type SphereItem } from "@/components/drop-sphere";
import { COLOR } from "@/components/river";
import { formatAmount } from "@/lib/format";
import type { RiverArtist, RiverFunder, RiverYear } from "@/lib/types";

/**
 * 跟著一滴稅走：點一下水滴，它依各單位的補助比例挑一條支流，順著「對得到藝人」的那一段流進藝人池，
 * 最後停在哪一組藝人身上，也依金額比例決定。稅金不是專款專用，這是按比例的示意。
 * 小螢幕畫直向的河（由上往下），大螢幕畫橫向的河（由左往右），兩張圖共用同一個動畫狀態。
 */

/** 河的版面，用「順流方向 u、橫跨方向 v」描述，直向時 u 是 y、橫向時 u 是 x。 */
type Layout = {
  id: string;
  w: number;
  h: number;
  vertical: boolean;
  /** 橫跨方向的範圍 */
  v0: number;
  v1: number;
  /** 來源、單位節點在順流方向的位置（起、迄） */
  src: [number, number];
  node: [number, number];
  gap: number;
  /** 淡掉的尾巴有多長 */
  tail: number;
  /** 藝人池（u, v）、水滴起點（u, v） */
  pool: [number, number];
  start: [number, number];
};
const TALL: Layout = { id: "tall", w: 350, h: 450, vertical: true, v0: 20, v1: 330, src: [46, 52], node: [200, 206], gap: 6, tail: 170, pool: [420, 175], start: [18, 175] };
const WIDE: Layout = { id: "wide", w: 760, h: 470, vertical: false, v0: 35, v1: 435, src: [40, 47], node: [300, 307], gap: 10, tail: 300, pool: [700, 235], start: [22, 235] };

const DURATION = 2600;
const ease = (t: number) => (t < 0.5 ? 4 * t * t * t : 1 - (-2 * t + 2) ** 3 / 2);
const sum = (fs: RiverFunder[], k: "total" | "matched") => fs.reduce((s, f) => s + f[k], 0);

function pick<T>(xs: T[], weight: (x: T) => number): T {
  let r = Math.random() * xs.reduce((s, x) => s + weight(x), 0);
  for (const x of xs) {
    r -= weight(x);
    if (r <= 0) return x;
  }
  return xs[xs.length - 1];
}

type Geo = { s0: number; s1: number; n0: number; n1: number; mid: number; smid: number; core: number };

function geometry(L: Layout, fs: RiverFunder[]): Geo[] {
  const total = sum(fs, "total");
  const span = L.v1 - L.v0;
  const avail = span - L.gap * (fs.length - 1);
  let s = L.v0;
  let n = L.v0;
  return fs.map((f) => {
    const sh = (f.total / total) * span;
    const h = Math.max((f.total / total) * avail, 4);
    const g = { s0: s, s1: s + sh, n0: n, n1: n + h, mid: n + h / 2, smid: s + sh / 2, core: Math.max((f.matched / f.total) * h, 1.6) };
    s += sh;
    n += h + L.gap;
    return g;
  });
}

/** (u, v) → SVG 座標字串 */
const pt = (L: Layout, u: number, v: number) => (L.vertical ? `${v} ${u}` : `${u} ${v}`);

/** 兩條橫跨線段之間的帶子（三次貝茲曲線） */
function ribbon(L: Layout, u0: number, a0: number, b0: number, u1: number, a1: number, b1: number) {
  const um = (u0 + u1) / 2;
  return `M${pt(L, u0, a0)} C${pt(L, um, a0)} ${pt(L, um, a1)} ${pt(L, u1, a1)} L${pt(L, u1, b1)} C${pt(L, um, b1)} ${pt(L, um, b0)} ${pt(L, u0, b0)} Z`;
}

/** 帶子中線上的一點，回傳 SVG 座標 */
function along(L: Layout, u0: number, v0: number, u1: number, v1: number, t: number): [number, number] {
  const um = (u0 + u1) / 2;
  const s = 1 - t;
  const u = s * s * s * u0 + 3 * s * s * t * um + 3 * s * t * t * um + t * t * t * u1;
  const v = (s * s * s + 3 * s * s * t) * v0 + (3 * s * t * t + t * t * t) * v1;
  return L.vertical ? [v, u] : [u, v];
}

/** 水滴在第 t（0–1）時的位置：落進來源 → 流到單位 → 順著核心流進藝人池 */
function dropAt(L: Layout, g: Geo, t: number): [number, number] {
  const srcMid = (L.src[0] + L.src[1]) / 2;
  if (t < 0.16) {
    const k = ease(t / 0.16);
    const u = L.start[0] + (srcMid - L.start[0]) * k;
    const v = L.start[1] + (g.smid - L.start[1]) * k;
    return L.vertical ? [v, u] : [u, v];
  }
  if (t < 0.55) return along(L, L.src[1], g.smid, L.node[0] + 3, g.mid, ease((t - 0.16) / 0.39));
  return along(L, L.node[1], g.mid, L.pool[0], L.pool[1], ease((t - 0.55) / 0.45));
}

type Hit = { artist: RiverArtist; fi: number };
type Phase = "idle" | "fall" | "land";

export function TaxDrop({ year }: { year: RiverYear }) {
  // 只收有藝人頁的藝人，水滴落地後才有地方聽；有 pool（前 20 組）就從 pool 挑，球上才夠多張
  const fs = year.funders.map((f) => ({ ...f, top: (f.pool ?? f.top).filter((a) => a.id) })).filter((f) => f.top.length > 0);
  // 唱片球：各單位候選的聯集，同一組只放一張
  const sphere = useMemo<SphereItem[]>(() => {
    const seen = new Map<string, SphereItem>();
    for (const f of fs) for (const a of f.top) if (a.id && !seen.has(a.id)) seen.set(a.id, { id: a.id, name: a.name });
    return [...seen.values()];
    // eslint-disable-next-line react-hooks/exhaustive-deps -- year 不變，fs 每次重算但內容一樣
  }, [year]);
  const total = sum(fs, "total");
  const matched = sum(fs, "matched");
  const [phase, setPhase] = useState<Phase>("idle");
  const [t, setT] = useState(0);
  const [fi, setFi] = useState(-1);
  const [hit, setHit] = useState<Hit | null>(null);
  const [log, setLog] = useState<Hit[]>([]);
  const [land, setLand] = useState<{ id: string; n: number } | null>(null);
  const raf = useRef(0);
  useEffect(() => () => cancelAnimationFrame(raf.current), []);

  function go(i: number) {
    if (phase === "fall") return;
    const next = { artist: pick(fs[i].top, (a) => a.amount), fi: i };
    const land = () => {
      setPhase("land");
      setT(1);
      setHit(next);
      setLog((l) => [...l, next]);
      setLand((p) => ({ id: next.artist.id!, n: (p?.n ?? 0) + 1 }));
    };
    setFi(i);
    setHit(null);
    if (matchMedia("(prefers-reduced-motion: reduce)").matches) return land();
    setPhase("fall");
    setT(0);
    // 起點時間取第一個畫格的時間戳
    let t0 = -1;
    const tick = (now: number) => {
      if (t0 < 0) t0 = now;
      const k = Math.min(1, (now - t0) / DURATION);
      if (k < 1) {
        setT(k);
        raf.current = requestAnimationFrame(tick);
      } else land();
    };
    raf.current = requestAnimationFrame(tick);
  }
  const dropRandom = () => go(fs.indexOf(pick(fs, (f) => f.total)));
  const busy = phase === "fall";
  const pct = (f: RiverFunder) => (f.total / total) * 100;
  const pctText = (f: RiverFunder) => pct(f).toFixed(pct(f) < 10 ? 1 : 0);
  const heard = new Set(log.map((l) => l.artist.name)).size;

  const river = (L: Layout, className: string) => (
    <div className={className}>
      <div className="relative">
        <RiverSvg L={L} fs={fs} fi={fi} phase={phase} t={t} pctText={pctText} />
        {phase === "idle" && (
          <button
            type="button"
            aria-label="它會流向誰"
            onClick={dropRandom}
            className="drop-bob absolute size-16 -translate-x-1/2 -translate-y-1/2 cursor-pointer rounded-full"
            style={L.vertical ? { left: `${(L.start[1] / L.w) * 100}%`, top: `${(L.start[0] / L.h) * 100}%` } : { left: `${(L.start[0] / L.w) * 100}%`, top: `${(L.start[1] / L.h) * 100}%` }}
          />
        )}
      </div>
      {L.vertical && <p className="mt-1 px-2 text-[0.6875rem] text-dim">淡掉的部分：流向團體、活動與還沒對到音樂人的申請者</p>}
    </div>
  );

  return (
    <section aria-labelledby="tax-drop-title" className="grid gap-5 lg:grid-cols-[minmax(0,27rem)_minmax(0,1fr)] lg:items-start lg:gap-x-12">
      <div className="flex min-w-0 flex-col gap-4">
        <div>
          <p className="rise kicker text-grad">稅金之河・跟著一滴稅走</p>
          {/* 平仄：一滴入河（仄仄仄平），一曲成歌（仄仄平平）；滴對曲，河對歌。 */}
          <h1 id="tax-drop-title" className="rise rise-1 mt-1.5 font-serif text-5xl leading-[1.1] font-black tracking-[-0.02em] lg:text-[4.75rem] lg:leading-[1.04] lg:tracking-[-0.03em]">
            一滴入河，
            <br />
            一曲<span className="text-grad">成歌</span>。
          </h1>
          <p className="rise rise-2 mt-3 max-w-xl text-soft">點一下水滴，看它順著歷年的補助比例流下去，流進音樂人的唱片球，停在哪一組身上。也可以直接點一個單位，讓它走那一條；球也可以拖著轉，點封面聽聽看。</p>
        </div>

        {river(TALL, "-mx-2 rounded-[1.75rem] border border-white/12 bg-[radial-gradient(80%_50%_at_50%_0%,#2a1736_0%,#120a17_75%)] px-3 pt-2.5 pb-3 lg:hidden")}
        {/* 河的盡頭：網站上的音樂人排成一顆球，水滴流到誰，球就轉到那張 */}
        <DropSphere items={sphere} land={land} className="-mx-5 h-[24rem] lg:hidden" />

        <div role="group" aria-label="選一個單位，讓水滴走那一條" className="flex flex-wrap gap-1.5">
          {fs.map((f, i) => (
            <button
              key={f.name}
              type="button"
              disabled={busy}
              aria-pressed={i === fi}
              onClick={() => go(i)}
              className="press inline-flex min-h-11 items-center gap-1.5 rounded-full border px-3.5 text-[0.8125rem] font-bold whitespace-nowrap disabled:cursor-wait lg:text-sm"
              style={i === fi ? { borderColor: COLOR[f.name], background: "rgb(255 255 255 / 12%)" } : { borderColor: "rgb(255 255 255 / 20%)", background: "rgb(255 255 255 / 5%)" }}
            >
              <span aria-hidden className="size-2.5 rounded-full" style={{ background: COLOR[f.name] }} />
              {f.name}
              <span className="font-display font-normal text-soft">{pctText(f)}%</span>
            </button>
          ))}
        </div>

        <button
          type="button"
          onClick={dropRandom}
          disabled={busy}
          className="press shine bg-grad min-h-13 rounded-full px-8 text-base font-bold disabled:cursor-wait disabled:opacity-60 lg:self-start lg:min-w-64"
        >
          {busy ? "流動中⋯⋯" : phase === "idle" ? "它會流向誰" : "再看一滴"}
        </button>

        <div aria-live="polite">
          {phase === "land" && hit && <HitCard hit={hit} f={fs[hit.fi]} onAgain={dropRandom} />}
        </div>

        {log.length > 0 && (
          <section aria-label="你滴過的">
            <p className="text-[0.8125rem] font-bold">
              你滴過 <span className="font-display text-lg font-normal text-grad">{log.length}</span> 滴，流到 <span className="font-display text-lg font-normal text-grad">{heard}</span> 組音樂人
            </p>
            <ul className="mt-2 flex flex-wrap gap-1.5">
              {[...log].reverse().slice(0, 16).map((l, i) => (
                <li key={i} className="inline-flex items-center gap-1.5 rounded-full bg-white/6 px-2.5 py-1 text-[0.8125rem]">
                  <span aria-hidden className="size-2 rounded-full" style={{ background: COLOR[fs[l.fi].name] }} />
                  <Link href={`/artist/${l.artist.id}`} className="hover:text-apricot">
                    {l.artist.name}
                  </Link>
                </li>
              ))}
            </ul>
          </section>
        )}

        <p className="text-xs text-dim">
          示意：稅金統籌運用，不是專款專用。水滴依 {year.from}–{year.to} 各單位音樂補助的比例分流；橘色核心只算對得到網站音樂人的補助，合計約 {((matched / total) * 100).toFixed(0)}%，水滴會順著這一段流到音樂人身上，落在哪一組也依金額比例決定。
        </p>
      </div>

      <div className="hidden min-w-0 flex-col gap-2 lg:flex">
        {river(WIDE, "rounded-[2rem] border border-white/12 bg-[radial-gradient(70%_70%_at_0%_50%,#2a1736_0%,#120a17_75%)] px-5 pt-4 pb-3")}
        <DropSphere items={sphere} land={land} className="h-[32rem]" />
      </div>
    </section>
  );
}

function RiverSvg({ L, fs, fi, phase, t, pctText }: { L: Layout; fs: RiverFunder[]; fi: number; phase: Phase; t: number; pctText: (f: RiverFunder) => string }) {
  const geo = geometry(L, fs);
  const id = (s: string) => `drop-${L.id}-${s}`;
  const tailEnd = L.node[1] + L.tail;
  const busy = phase === "fall";
  // 標籤（只有橫向）錯開，避免小單位擠在一起
  let last = -1e9;
  const labelV = geo.map((g) => (last = Math.max(g.mid, last + 20)));
  const drop: [number, number] = busy ? dropAt(L, geo[fi], t) : L.vertical ? [L.start[1], L.start[0]] : [L.start[0], L.start[1]];
  const trail = busy ? [0.025, 0.05, 0.075, 0.1].map((d, k) => ({ p: dropAt(L, geo[fi], Math.max(0, t - d)), r: 5 - k, o: 0.5 - k * 0.11 })) : [];
  const poolO = phase === "land" ? 1 : busy && t > 0.8 ? (t - 0.8) * 5 : 0.45;
  const [px, py] = L.vertical ? [L.pool[1], L.pool[0]] : [L.pool[0], L.pool[1]];
  const mask = L.vertical ? { x: 0, y: L.node[1], width: L.w, height: L.tail } : { x: L.node[1], y: 0, width: L.tail, height: L.h };

  return (
    <svg role="img" aria-label="稅金依各補助單位歷年比例分流，橘色的核心是對得到網站音樂人的部分，匯進音樂人池" viewBox={`0 0 ${L.w} ${L.h}`} className="block h-auto w-full">
      <defs>
        <linearGradient id={id("src")} x1="0" x2={L.vertical ? 1 : 0} y1="0" y2={L.vertical ? 0 : 1}>
          <stop offset="0" stopColor="#c08bff" />
          <stop offset="1" stopColor="#ff8a5c" />
        </linearGradient>
        <linearGradient id={id("fade")} x1="0" x2={L.vertical ? 0 : 1} y1="0" y2={L.vertical ? 1 : 0}>
          <stop offset="0" stopColor="#fff" stopOpacity="0.9" />
          <stop offset="1" stopColor="#fff" stopOpacity="0" />
        </linearGradient>
        <mask id={id("mask")} maskUnits="userSpaceOnUse" {...mask}>
          <rect {...mask} fill={`url(#${id("fade")})`} />
        </mask>
        <radialGradient id={id("pool")}>
          <stop offset="0" stopColor="#ffd9a8" stopOpacity="0.9" />
          <stop offset="1" stopColor="#ff8a5c" stopOpacity="0" />
        </radialGradient>
      </defs>

      {L.vertical ? (
        <>
          <text x={L.v0} y="22" fill="#b7a9c2" fontSize="11">
            你繳的稅
          </text>
          <rect x={L.v0} y={L.src[0]} width={L.v1 - L.v0} height={L.src[1] - L.src[0]} rx="3" fill={`url(#${id("src")})`} />
        </>
      ) : (
        <>
          <text x={L.src[0]} y={L.v0 - 14} fill="#b7a9c2" fontSize="12">
            你繳的稅
          </text>
          <rect x={L.src[0]} y={L.v0} width={L.src[1] - L.src[0]} height={L.v1 - L.v0} rx="3" fill={`url(#${id("src")})`} />
        </>
      )}

      {fs.map((f, i) => {
        const g = geo[i];
        const on = i === fi;
        const dim = fi >= 0 && !on;
        return (
          <path key={f.name} d={ribbon(L, L.src[1], g.s0, g.s1, L.node[0], g.n0, g.n1)} fill={COLOR[f.name]} opacity={on ? 0.7 : dim ? 0.18 : 0.4} className="transition-opacity duration-500" />
        );
      })}
      <g mask={`url(#${id("mask")})`}>
        {fs.map((f, i) => {
          const g = geo[i];
          const d = `M${pt(L, L.node[1], g.n0)} L${pt(L, tailEnd, g.n0)} L${pt(L, tailEnd, g.n1)} L${pt(L, L.node[1], g.n1)} Z`;
          return <path key={f.name} d={d} fill={COLOR[f.name]} opacity={i === fi ? 0.5 : fi >= 0 ? 0.12 : 0.25} className="transition-opacity duration-500" />;
        })}
      </g>
      {fs.map((f, i) => {
        const g = geo[i];
        const [c, w] = [L.pool[1], g.core / 2];
        return (
          <path key={f.name} d={ribbon(L, L.node[1], g.mid - w, g.mid + w, L.pool[0], c - w, c + w)} fill="#ffb28a" opacity={i === fi ? 1 : fi >= 0 ? 0.3 : 0.7} className="transition-opacity duration-500" />
        );
      })}
      {fs.map((f, i) => {
        const g = geo[i];
        return L.vertical ? (
          <rect key={f.name} x={g.n0} y={L.node[0]} width={g.n1 - g.n0} height={L.node[1] - L.node[0]} rx="2" fill={COLOR[f.name]} />
        ) : (
          <rect key={f.name} x={L.node[0]} y={g.n0} width={L.node[1] - L.node[0]} height={g.n1 - g.n0} rx="2" fill={COLOR[f.name]} />
        );
      })}
      {!L.vertical &&
        fs.map((f, i) => (
          <text key={f.name} x={L.node[0] - 10} y={labelV[i]} textAnchor="end" dominantBaseline="middle" fontSize="13" fontWeight="700" fill={fi >= 0 && i !== fi ? "rgb(243 236 247 / 45%)" : "#f3ecf7"}>
            {f.name} {pctText(f)}%
          </text>
        ))}

      {L.vertical ? (
        <>
          <ellipse cx={px} cy={py + 8} rx="70" ry="16" fill={`url(#${id("pool")})`} opacity={poolO} />
          <text x={px} y={L.h - 4} textAnchor="middle" fill="#ffd9a8" fontSize="11">
            網站上的音樂人
          </text>
        </>
      ) : (
        <>
          <text x="470" y={L.h - 10} fill="#b7a9c2" fontSize="12">
            淡掉的部分：流向團體、活動與還沒對到音樂人的申請者
          </text>
          <ellipse cx={px + 12} cy={py} rx="26" ry="96" fill={`url(#${id("pool")})`} opacity={poolO} />
          <text x={px} y={py + 120} textAnchor="middle" fill="#ffd9a8" fontSize="12">
            網站上的音樂人
          </text>
        </>
      )}

      {trail.map((d, k) => (
        <circle key={k} cx={d.p[0]} cy={d.p[1]} r={d.r} fill="#ffd9a8" opacity={d.o} />
      ))}
      {phase !== "land" && (
        <>
          <circle cx={drop[0]} cy={drop[1]} r="14" fill="#ffd9a8" opacity="0.22" />
          <circle cx={drop[0]} cy={drop[1]} r="7.5" fill="#fff4dc" />
        </>
      )}
    </svg>
  );
}

function HitCard({ hit, f, onAgain }: { hit: Hit; f: RiverFunder; onAgain: () => void }) {
  const p = (f.matched / f.total) * 100;
  const note =
    p >= 5
      ? `${f.name}的音樂補助裡，約 ${p.toFixed(0)}% 對得到網站上的音樂人；其餘支持了活動、團體與其他申請者。`
      : `${f.name}的音樂補助多半給了團體、活動和個人創作者，只有約 ${p.toFixed(p < 1 ? 2 : 1)}% 對得到網站上的音樂人，所以這一滴比較少見。`;
  return (
    <section className="drop-land flex flex-col gap-3.5 rounded-[1.75rem] border border-white/14 bg-white/5 p-5 lg:px-6">
      <div className="grid grid-cols-[5.75rem_minmax(0,1fr)] items-center gap-4 lg:grid-cols-[7rem_minmax(0,1fr)] lg:gap-5">
        <div className="relative aspect-square">
          <span aria-hidden className="drop-ring absolute inset-0 rounded-[1.375rem] border-2 border-moon" />
          <BandArt name={hit.artist.name} className="size-full rounded-[1.375rem]" glyphClass="text-[3.25rem] right-1.5 -bottom-1 lg:text-[4rem]" />
        </div>
        <div className="min-w-0">
          <p className="text-xs font-bold tracking-[0.16em]" style={{ color: COLOR[f.name] }}>
            ● 經過{f.name}
          </p>
          <p className="text-[0.8125rem] text-soft">這一滴支持了</p>
          <p className="font-serif text-[1.625rem] leading-tight font-black [overflow-wrap:anywhere] lg:text-[2.125rem]">{hit.artist.name}</p>
          <p className="mt-0.5 text-[0.8125rem] text-soft">
            {f.name}歷年支持 <b className="font-display text-lg font-normal whitespace-nowrap text-grad">{formatAmount(hit.artist.amount)}元</b>
          </p>
        </div>
      </div>
      <p className="text-[0.8125rem] text-dim">{note}</p>
      <div className="grid grid-cols-2 gap-2 lg:flex">
        <Link href={`/artist/${hit.artist.id}`} className="press grid min-h-12 place-items-center rounded-full bg-paper px-7 font-bold text-ink">
          聽聽這組
        </Link>
        <button type="button" onClick={onAgain} className="press min-h-12 rounded-full border border-white/30 bg-white/6 px-7 font-bold">
          再看一滴
        </button>
      </div>
    </section>
  );
}
