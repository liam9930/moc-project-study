"use client";

import Link from "next/link";
import { useEffect, useMemo, useRef, useState, useSyncExternalStore, type CSSProperties } from "react";
import { BandArt } from "@/components/band-art";
import { DropSphere, type SphereItem } from "@/components/drop-sphere";
import { COLOR } from "@/components/river";
import { formatAmount } from "@/lib/format";
import type { RiverArtist, RiverFunder, RiverYear } from "@/lib/types";

/**
 * 一滴入河，一曲成歌：點一下水滴，它依各單位的補助比例落進分流帶的一段，再掉進音樂人的唱片球，
 * 球轉到哪一組，也依金額比例決定。稅金不是專款專用，這是按比例的示意。
 * 完整的河在同一頁下方（歷年全貌），這裡的河縮成一條分流帶，讓唱片球在第一屏就看得到。
 */

const DURATION = 1700;
/** 開場時唱片球等多久才展開（毫秒）：第一批支流流到球心的時候，和 globals.css 的 .drop-stream 對齊。 */
const GROW_DELAY = 850;
const easeInOut = (t: number) => (t < 0.5 ? 4 * t * t * t : 1 - (-2 * t + 2) ** 3 / 2);
const easeIn = (t: number) => t * t * t;
const sum = (fs: RiverFunder[], k: "total" | "matched") => fs.reduce((s, f) => s + f[k], 0);

function pick<T>(xs: T[], weight: (x: T) => number): T {
  let r = Math.random() * xs.reduce((s, x) => s + weight(x), 0);
  for (const x of xs) {
    r -= weight(x);
    if (r <= 0) return x;
  }
  return xs[xs.length - 1];
}

const MOTION = "(prefers-reduced-motion: reduce)";
const subscribeMotion = (cb: () => void) => {
  const mq = matchMedia(MOTION);
  mq.addEventListener("change", cb);
  return () => mq.removeEventListener("change", cb);
};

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
  const bar = useRef<HTMLDivElement>(null);
  const ball = useRef<HTMLDivElement>(null);
  // 量版面：分流帶的位置、唱片球的中心與半徑（支流、水滴、漣漪都照這個畫；render 裡不能讀 ref）
  const wrap = useRef<HTMLDivElement>(null);
  const [geo, setGeo] = useState({ w: 0, barY: 0, barB: 0, ballY: 0, R: 0 });
  // 開場：分流帶、支流、唱片球原本各自冒出來（支流要等量完版面、球要等封面掛上），看起來零零落落。
  // 改成先全部藏著（wait），量好版面、支流也畫進去之後一起開演（play）：
  // 分流帶展開 → 支流一條條流向球心 → 水到了，唱片球才從中心展開（時間軸見 globals.css 的 .drop-seg）
  const [show, setShow] = useState<"wait" | "play">("wait");
  const measure = () => {
    const b = bar.current, s = ball.current, w = wrap.current;
    if (!b || !s || !w) return;
    const bw = s.offsetWidth, bh = s.offsetHeight;
    setGeo({
      w: w.offsetWidth,
      barY: b.offsetTop + b.offsetHeight / 2,
      barB: b.offsetTop + b.offsetHeight,
      ballY: s.offsetTop + bh / 2,
      R: Math.min(bw, bh) * (bw < 720 ? 0.42 : 0.44),
    });
  };
  useEffect(() => {
    measure();
    const ro = new ResizeObserver(measure);
    if (wrap.current) ro.observe(wrap.current);
    // 等支流以藏著的樣子畫上去一次（兩個畫格），再一起開演，動畫才會從頭播
    let r2 = 0;
    const r1 = requestAnimationFrame(() => (r2 = requestAnimationFrame(() => setShow("play"))));
    return () => {
      ro.disconnect();
      cancelAnimationFrame(raf.current);
      cancelAnimationFrame(r1);
      cancelAnimationFrame(r2);
    };
  }, []);
  const still = useSyncExternalStore(subscribeMotion, () => matchMedia(MOTION).matches, () => false);

  function go(i: number) {
    if (phase === "fall") return;
    const next = { artist: pick(fs[i].top, (a) => a.amount), fi: i };
    const done = () => {
      setPhase("land");
      setT(1);
      setHit(next);
      setLog((l) => [...l, next]);
      setLand((p) => ({ id: next.artist.id!, n: (p?.n ?? 0) + 1 }));
    };
    setFi(i);
    setHit(null);
    measure();
    if (matchMedia("(prefers-reduced-motion: reduce)").matches) return done();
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
      } else done();
    };
    raf.current = requestAnimationFrame(tick);
  }
  const dropRandom = () => go(fs.indexOf(pick(fs, (f) => f.total)));
  const busy = phase === "fall";
  const pct = (f: RiverFunder) => (f.total / total) * 100;
  const pctText = (f: RiverFunder) => pct(f).toFixed(pct(f) < 10 ? 1 : 0);
  const heard = new Set(log.map((l) => l.artist.name)).size;

  // 每一段的中心（占分流帶寬度的百分比）
  const centers = fs.reduce<number[]>((acc, f, i) => [...acc, (i ? acc[i - 1] + pct(fs[i - 1]) / 2 : 0) + pct(f) / 2], []);

  // 支流：每一段的中心彎彎地流進唱片球，粗細照已對應到音樂人的金額
  const maxMatched = Math.max(...fs.map((f) => f.matched), 1);
  const streams = fs.map((f, i) => {
    const x0 = (centers[i] / 100) * geo.w;
    const y0 = geo.barB;
    const x1 = geo.w / 2 + ((centers[i] - 50) / 50) * geo.R * 0.35;
    const y1 = geo.ballY;
    const c0 = y0 + (y1 - y0) * 0.55, c1 = y1 - (y1 - y0) * 0.55;
    return {
      f,
      d: `M${x0} ${y0} C${x0} ${c0} ${x1} ${c1} ${x1} ${y1}`,
      at: (k: number) => {
        const u = 1 - k;
        return { x: u * u * u * x0 + 3 * u * u * k * x0 + 3 * u * k * k * x1 + k * k * k * x1, y: u * u * u * y0 + 3 * u * u * k * c0 + 3 * u * k * k * c1 + k * k * k * y1 };
      },
      width: 2 + 14 * Math.sqrt(f.matched / maxMatched),
    };
  });

  // 水滴：從上方落到那一段 → 停一下 → 順著那條支流流進唱片球
  const dropPos = (): { x: number; y: number; s: number } | null => {
    if (phase !== "fall" || fi < 0 || !geo.w) return null;
    const x = (centers[fi] / 100) * geo.w;
    if (t < 0.25) {
      const k = easeInOut(t / 0.25);
      return { x: geo.w / 2 + (x - geo.w / 2) * k, y: 24 + (geo.barY - 24) * k, s: 1 };
    }
    if (t < 0.36) return { x, y: geo.barY, s: 1.25 };
    const p = streams[fi].at(easeIn((t - 0.36) / 0.64) * 0.6 + ((t - 0.36) / 0.64) * 0.4);
    return { ...p, s: 1 - 0.55 * ((t - 0.36) / 0.64) };
  };
  const drop = dropPos();

  return (
    <section aria-labelledby="tax-drop-title" className="grid gap-5 lg:grid-cols-[minmax(0,27rem)_minmax(0,1fr)] lg:gap-x-12">
      <div className="min-w-0 lg:col-start-1 lg:row-start-1">
        <p className="rise kicker text-grad">稅金之河・跟著一滴稅走</p>
        {/* 平仄：一滴入河（仄仄仄平），一曲成歌（仄仄平平）；滴對曲，河對歌。 */}
        <h1 id="tax-drop-title" className="rise rise-1 mt-1.5 font-serif text-5xl leading-[1.1] font-black tracking-[-0.02em] lg:text-[4.75rem] lg:leading-[1.04] lg:tracking-[-0.03em]">
          一滴入河，
          <br />
          一曲<span className="text-grad">成歌</span>。
        </h1>
        <p className="rise rise-2 mt-3 max-w-xl text-soft">點一下水滴，看它照歷年的補助比例落進一個單位，再掉進音樂人的唱片球，停在哪一組身上。也可以直接點一個單位；球可以拖著轉，點封面聽聽看。</p>
      </div>

      {/* 分流帶＋唱片球：小螢幕接在標題下面，大螢幕在右欄占滿兩列 */}
      <div ref={wrap} data-show={show} className="relative min-w-0 lg:col-start-2 lg:row-span-2 lg:row-start-1">
        <div className="flex h-12 items-center justify-between text-xs text-dim">
          <span>你繳的稅，照歷年比例分流</span>
          <span className="hidden sm:inline">亮的一段：已對應到網站音樂人</span>
        </div>
        <div
          ref={bar}
          role="img"
          aria-label={`各單位音樂補助比例：${fs.map((f) => `${f.name} ${pctText(f)}%`).join("、")}`}
          className="mt-2 flex h-7 gap-1"
        >
          {fs.map((f, i) => (
            <div
              key={f.name}
              title={`${f.name} ${pctText(f)}%`}
              className="drop-seg relative overflow-hidden rounded-full transition-opacity duration-500"
              style={{ flex: f.total, background: COLOR[f.name], opacity: fi >= 0 && i !== fi ? 0.28 : 0.9, "--i": i } as CSSProperties}
            >
              <span aria-hidden className="river-sheen absolute inset-0" />
              <span
                aria-hidden
                className="absolute inset-y-2 left-1/2 -translate-x-1/2 rounded-full bg-[#fff4dc]/85"
                style={{ width: `${Math.max((f.matched / f.total) * 100, 6)}%` }}
              />
            </div>
          ))}
        </div>
        {/* 支流與水面畫在球的後面：支流流進球裡、漣漪從球底下漾開 */}
        {geo.w > 0 && (
          <>
            <svg aria-hidden className="pointer-events-none absolute top-0 left-0 overflow-visible" width={geo.w} height={geo.ballY}>
              {streams.map((st, i) => (
                <path
                  key={st.f.name}
                  d={st.d}
                  pathLength={1}
                  fill="none"
                  stroke={COLOR[st.f.name]}
                  strokeWidth={st.width}
                  strokeLinecap="round"
                  opacity={fi < 0 ? 0.3 : i === fi ? 0.65 : 0.1}
                  className="drop-stream transition-opacity duration-500"
                  style={{ "--i": i } as CSSProperties}
                />
              ))}
              {/* 水面上流動的光：支流流到了才出現（river-flow 自己有動畫，淡入放在外面這層） */}
              <g className="drop-late">
              <g className="river-flow" fill="none" strokeLinecap="round" stroke="#fff4dc">
                {streams.map((st, i) => (
                  <path
                    key={st.f.name}
                    d={st.d}
                    strokeWidth={Math.max(1.2, st.width * 0.35)}
                    opacity={fi < 0 ? 0.35 : i === fi ? 0.8 : 0.08}
                    style={{ animationDuration: `${1.6 + i * 0.25}s` }}
                    className="transition-opacity duration-500"
                  />
                ))}
              </g>
              </g>
            </svg>
            <div
              aria-hidden
              className="drop-late pointer-events-none absolute -translate-x-1/2 -translate-y-1/2"
              style={{ left: geo.w / 2, top: geo.ballY + geo.R * 0.95, width: geo.R * 2.8, height: geo.R * 0.6 }}
            >
              <span className="absolute inset-[18%] rounded-[50%] bg-[radial-gradient(closest-side,rgb(255_217_168/16%),transparent)]" />
              <span className="river-ripple-idle absolute inset-0 rounded-[50%] border border-[#ffd9a8]/45 opacity-25" />
              {land && !still &&
                [0, 0.35, 0.7].map((d) => (
                  <span
                    key={`${land.n}-${d}`}
                    className="river-ripple absolute inset-0 rounded-[50%] border-2 border-[#ffd9a8]/70"
                    style={{ animationDelay: `${d}s` }}
                  />
                ))}
            </div>
          </>
        )}
        <div ref={ball} className="relative mt-3">
          <DropSphere items={sphere} land={land} hold={show === "wait"} delay={GROW_DELAY} className="-mx-5 h-[24rem] md:mx-0 lg:h-[clamp(22rem,calc(100svh-15rem),36rem)]" />
        </div>

        {phase === "idle" && (
          // 外層只管開場的淡入，按鈕本身有上下浮動的動畫；外層不定位，按鈕仍以整塊為準
          <div className="drop-late">
          <button
            type="button"
            aria-label="它會流向誰"
            onClick={dropRandom}
            className="drop-bob absolute top-0 left-1/2 grid size-12 -translate-x-1/2 place-items-center rounded-full"
          >
            <span aria-hidden className="size-4 rounded-full bg-[#fff4dc] shadow-[0_0_0_10px_rgba(255,217,168,.18)]" />
          </button>
          </div>
        )}
        {drop && (
          <span
            aria-hidden
            className="pointer-events-none absolute z-10 size-4 -translate-x-1/2 -translate-y-1/2 rounded-full bg-[#fff4dc] shadow-[0_0_0_10px_rgba(255,217,168,.2),0_0_24px_rgba(255,217,168,.7)]"
            style={{ left: drop.x, top: drop.y, scale: String(drop.s) }}
          />
        )}
      </div>

      <div className="flex min-w-0 flex-col gap-4 lg:col-start-1 lg:row-start-2">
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
          示意：稅金統籌運用，不是專款專用。水滴依 {year.from}–{year.to} 各單位音樂補助的比例分流；每一段亮的部分只算對得到網站音樂人的補助，合計約 {((matched / total) * 100).toFixed(0)}%。球上是各單位獲得補助較多、有音樂人頁的音樂人，落在哪一組也依金額比例決定。
        </p>
      </div>
    </section>
  );
}

function HitCard({ hit, f, onAgain }: { hit: Hit; f: RiverFunder; onAgain: () => void }) {
  const p = (f.matched / f.total) * 100;
  const note =
    p >= 5
      ? `${f.name}的音樂補助裡，約 ${p.toFixed(0)}% 對得到網站上的音樂人；其餘支持了活動、團體與其他申請者。`
      : `${f.name}的音樂補助多半給了團體、活動和個人創作者，只有約 ${p.toFixed(p < 1 ? 2 : 1)}% 對得到網站上的音樂人，所以這一滴比較少見。`;
  return (
    <section className="paper-card drop-land relative flex flex-col gap-3.5 rounded-[1.75rem] border border-white/14 bg-white/5 p-5 lg:px-6">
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
