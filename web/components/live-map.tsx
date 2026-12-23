"use client";

import Link from "next/link";
import { cn } from "cn";
import { ListenButton } from "@/components/listen-controls";
import { shortCity, showDate, showYears } from "@/lib/format";
import type { MapVenue, UpcomingShow } from "@/lib/types";

/**
 * 臺灣本島輪廓，和 lib/data.ts 的 project() 同一套座標（viewBox 0 0 340 640）。
 * 取自 Natural Earth 1:10m 國界（公有領域），投影後以 Douglas–Peucker 簡化（容許 1 單位），
 * 再拿掉折返的尖角（高雄港、旗津這類這個比例尺畫不出來的細節）。
 */
const TAIWAN =
  "M320 81 L307 98 L304 112 L306 126 L305 136 L308 140 L316 144 L310 146 L312 153 L312 156 L308 159 L310 165 L300 174 L300 180 L296 192 L299 196 L287 209 L286 213 L281 217 L277 229 L271 238 L275 249 L272 255 L260 307 L257 313 L248 370 L239 386 L238 406 L234 412 L229 417 L221 439 L214 450 L203 460 L203 468 L201 472 L195 478 L185 485 L177 494 L171 507 L164 517 L159 536 L153 550 L152 602 L150 610 L145 614 L143 625 L134 619 L129 618 L129 622 L127 624 L125 623 L123 621 L124 615 L120 608 L120 598 L122 592 L110 559 L102 545 L93 539 L92 536 L76 525 L71 525 L62 518 L63 517 L62 513 L60 508 L48 496 L47 493 L49 488 L49 484 L41 469 L42 461 L37 453 L35 440 L31 436 L34 433 L36 430 L35 426 L31 426 L29 431 L27 431 L26 423 L23 422 L19 426 L17 424 L18 418 L24 416 L25 415 L18 412 L18 411 L23 411 L18 405 L18 402 L22 399 L21 395 L26 380 L29 379 L26 377 L27 375 L33 374 L32 372 L28 373 L28 371 L30 367 L35 367 L30 355 L31 352 L30 351 L34 344 L29 344 L29 338 L31 335 L32 317 L36 306 L38 294 L44 285 L48 282 L50 274 L56 268 L66 245 L71 241 L72 237 L76 235 L77 225 L89 210 L92 199 L98 189 L100 183 L114 165 L123 143 L127 141 L136 132 L144 132 L143 129 L147 124 L149 119 L151 118 L157 105 L156 101 L160 93 L164 89 L166 83 L173 72 L182 63 L193 59 L207 52 L226 48 L234 44 L240 44 L242 48 L245 47 L237 39 L243 29 L254 22 L260 20 L267 21 L270 23 L278 37 L284 36 L283 40 L287 44 L320 53 L319 60 L323 68 L330 68 L337 72Z";
const W = 340;
const H = 640;
/** 這個距離（地圖單位）以內的場館併成一個點 */
const NEAR = 12;
const pct = (v: number, of: number) => `${(v / of) * 100}%`;

/**
 * 地圖上的一個亮點：靠得很近的場館合在一起（臺北流行音樂中心裡的 SUB LIVE 與 Legacy TERA、
 * 高雄的衛武營與駁二一帶），點才不會疊成一團。
 */
type Spot = { key: string; venues: string[]; city: string; x: number; y: number; shows: UpcomingShow[]; n: number };

/**
 * 臺灣現場地圖：灰點是收錄的售票場館，亮點是有受補助藝人近期演出的場館，兩週內的是橘色。
 * 地圖只是輔助，所有操作在旁邊的演出列表都做得到；所以亮點只接滑鼠／觸控，不進 Tab 順序。
 */
export function LiveMap({
  venues,
  shows,
  city,
  selected,
  onSelect,
  hot = [],
  onHover,
  now,
  className,
}: {
  venues: MapVenue[];
  /** 還沒過的演出（不受城市篩選影響） */
  shows: UpcomingShow[];
  /** 目前篩選的城市（短名），null 是全部 */
  city: string | null;
  selected: UpcomingShow | null;
  onSelect: (s: UpcomingShow) => void;
  /** 滑鼠停著的演出（列表那邊停在票根上時），對應的地點放大 */
  hot?: string[];
  /** 滑鼠停在地點上（那個地點的全部場次）或離開（空陣列） */
  onHover?: (urls: string[]) => void;
  /** 臺北時間的現在，算「兩週內」用；還沒掛載時是 null */
  now: string | null;
  className?: string;
}) {
  // 先把場館的位置分群：同城市、距離 NEAR 以內的連成一群（一個點），位置取平均；再把每場演出放進它場館的那一群
  const places = new Map<string, { x: number; y: number; city: string }>();
  for (const s of shows) if (s.at) places.set(`${s.at.x},${s.at.y}`, { ...s.at, city: shortCity(s.city) });
  const keys = [...places.keys()];
  const root = new Map(keys.map((k) => [k, k]));
  const find = (k: string): string => (root.get(k) === k ? k : find(root.get(k)!));
  for (const a of keys)
    for (const b of keys) {
      const p = places.get(a)!;
      const q = places.get(b)!;
      if (a < b && p.city === q.city && Math.hypot(p.x - q.x, p.y - q.y) <= NEAR) root.set(find(a), find(b));
    }
  const spots = new Map<string, Spot>();
  for (const k of keys) {
    const r = find(k);
    const p = places.get(k)!;
    const sp = spots.get(r) ?? { key: r, venues: [], city: p.city, x: 0, y: 0, shows: [], n: 0 };
    sp.x = (sp.x * sp.n + p.x) / (sp.n + 1);
    sp.y = (sp.y * sp.n + p.y) / (sp.n + 1);
    sp.n += 1;
    spots.set(r, sp);
  }
  for (const s of shows) {
    if (!s.at) continue;
    const sp = spots.get(find(`${s.at.x},${s.at.y}`))!;
    sp.shows.push(s);
    if (!sp.venues.includes(s.venue)) sp.venues.push(s.venue);
  }
  const soon = now ? addDays(now, 14) : null;

  // 每個城市一個標籤，放在該城市場館的中心旁邊
  const cities = new Map<string, { n: number; x: number; y: number; k: number }>();
  for (const sp of spots.values()) {
    const c = cities.get(sp.city) ?? { n: 0, x: 0, y: 0, k: 0 };
    c.n += sp.shows.length;
    c.x += sp.x;
    c.y += sp.y;
    c.k += 1;
    cities.set(sp.city, c);
  }
  const labels = [...cities.entries()].map(([name, c]) => ({ name, n: c.n, x: c.x / c.k, y: c.y / c.k }));
  const summary = labels.length ? `地圖：${labels.map((l) => `${l.name} ${l.n} 場`).join("、")}` : "地圖：目前沒有演出";
  const missing = shows.filter((s) => !s.at).length;

  return (
    <section
      aria-label="臺灣現場地圖"
      className={cn(
        "paper-card relative flex flex-col overflow-hidden rounded-[2rem] border border-white/12",
        "bg-[radial-gradient(80%_55%_at_70%_12%,#2e2672_0%,#15103a_60%,#0e0a24_100%)]",
        className,
      )}
    >
      <div className="mx-5 mt-4 flex flex-wrap items-baseline justify-between gap-x-4 gap-y-1 border-b border-paper/30 pb-3 text-xs">
        <h2 className="font-bold tracking-[0.16em]">臺灣現場地圖</h2>
        <p className="text-dim">
          <span className="text-peach">●</span> 兩週內　<span className="text-lilac">●</span> 之後　<span className="opacity-60">●</span> 收錄的場館
        </p>
      </div>

      {/* 地圖本體：固定比例的盒子，裡面的標籤都用百分比對齊 SVG 座標 */}
      <div className="relative mx-auto my-4 aspect-[340/640] h-[25rem] lg:my-6 lg:h-auto lg:min-h-0 lg:flex-1">
        <svg viewBox={`0 0 ${W} ${H}`} role="img" aria-label={summary} className="absolute inset-0 size-full overflow-visible">
          <path d={TAIWAN} fill="rgb(138 127 201 / 12%)" stroke="rgb(233 214 255 / 45%)" strokeWidth={1.5} strokeLinejoin="round" vectorEffect="non-scaling-stroke" />
          {venues.map((v) => (
            <circle key={v.name} cx={v.x} cy={v.y} r={2.2} fill="#aaa5d4" opacity={0.55} />
          ))}
          {[...spots.values()].map((sp) => {
            const on = !!selected && sp.shows.includes(selected);
            const dim = city !== null && sp.city !== city;
            const lit = !dim && sp.shows.some((s) => hot.includes(s.url));
            const color = on ? "#ffd9a8" : soon && sp.shows[0].start < soon ? "#ff8a5c" : "#c08bff";
            return (
              <g
                key={sp.key}
                opacity={dim ? 0.2 : 1}
                onClick={() => onSelect(sp.shows[0])}
                onPointerEnter={onHover && ((e) => e.pointerType === "mouse" && onHover(sp.shows.map((s) => s.url)))}
                onPointerLeave={onHover && (() => onHover([]))}
                className="cursor-pointer"
              >
                <title>{`${sp.venues.join("、")}：${sp.shows.length} 場`}</title>
                {!dim && <circle className="map-ping" cx={sp.x} cy={sp.y} r={4} fill="none" stroke={color} strokeWidth={1.5} />}
                {/* 列表那邊停在這裡的票根上：點放大、外面多一圈 */}
                <g className="map-hot" data-lit={lit || undefined} style={{ transformOrigin: `${sp.x}px ${sp.y}px` }}>
                  <circle cx={sp.x} cy={sp.y} r={10} fill="none" stroke={color} strokeWidth={1} className="map-hot-ring" />
                  <circle cx={sp.x} cy={sp.y} r={on ? 6 : 4} fill={color} style={{ filter: `drop-shadow(0 0 5px ${color})` }} />
                </g>
                {/* 點起來比較容易的透明大圈 */}
                <circle cx={sp.x} cy={sp.y} r={12} fill="transparent" />
              </g>
            );
          })}
        </svg>

        {labels.map((l) => (
          <p
            key={l.name}
            aria-hidden
            className={cn(
              "pointer-events-none absolute -translate-y-1/2 text-xs whitespace-nowrap text-soft transition-opacity sm:text-[0.8125rem]",
              city !== null && l.name !== city && "opacity-30",
            )}
            style={l.x > W / 2 ? { left: `calc(${pct(l.x, W)} + 1rem)`, top: pct(l.y - 14, H) } : { right: `calc(${pct(W - l.x, W)} + 1rem)`, top: pct(l.y, H) }}
          >
            {l.name} <span className="font-display">{l.n}</span> 場
          </p>
        ))}
      </div>

      {/* 選中的場次放在地圖下方，不浮在地圖上，才不會擋住其他地點 */}
      {selected && <ShowCard show={selected} compact className="mx-2.5 mb-2.5 shrink-0" />}

      {missing > 0 && (
        <p className="mx-5 mb-4 shrink-0 text-xs text-dim">還有 {missing} 場的場館還沒標上地圖，先放在列表裡。</p>
      )}
    </section>
  );
}

function ShowCard({ show, compact = false, className, style }: { show: UpcomingShow; compact?: boolean; className?: string; style?: React.CSSProperties }) {
  const d = showDate(show.start);
  const lead = show.artists[0];
  return (
    <div className={cn("rounded-[1.25rem] border border-white/20 bg-[rgb(30_22_36/95%)] p-3.5 shadow-[0_20px_50px_rgb(0_0_0/50%)]", className)} style={style}>
      <div className={cn(compact && "grid grid-cols-[4.25rem_minmax(0,1fr)] items-center gap-3")}>
        {compact ? (
          <p className="border-r-[1.5px] border-dashed border-paper/45 pr-2.5 text-center leading-none">
            <span className="block font-display text-[1.625rem] tabular-nums">{d.md}</span>
            <span className="mt-1 block text-[0.6875rem] font-bold text-soft">
              {d.weekday} {d.time}
            </span>
          </p>
        ) : (
          <>
            <p className="truncate text-[0.6875rem] font-bold tracking-[0.16em] text-apricot">{show.venue}</p>
            <p className="mt-0.5 font-display text-3xl leading-none tabular-nums">
              {d.md}
              <span className="font-sans text-[0.8125rem] text-soft">
                {" "}
                {d.weekday} {d.time}
              </span>
            </p>
          </>
        )}
        <div className="min-w-0">
          <p className={cn("font-serif leading-snug font-black", compact ? "truncate text-base" : "mt-1.5 text-lg")}>
            {show.artists.map((a, i) => (
              <span key={a.id}>
                {i > 0 && " × "}
                <Link href={`/artist/${a.id}`} className="hover:text-apricot">
                  {a.name}
                </Link>
              </span>
            ))}
          </p>
          <p className={cn("text-xs text-dim", compact && "truncate")}>
            {compact && `${show.venue}・`}<span className="whitespace-nowrap">{showYears(show.artists)}</span>
            <span className="whitespace-nowrap">獲得補助</span>
          </p>
        </div>
      </div>
      <div className="mt-3 flex gap-2">
        <a href={show.url} target="_blank" rel="noreferrer" className="shine press bg-grad inline-flex min-h-11 flex-1 items-center justify-center rounded-full text-sm font-bold text-white">
          買票<span className="sr-only">：{show.title}（另開售票頁）</span>
        </a>
        {lead && <ListenButton artist={{ id: lead.id, name: lead.name, work: null }} label="先聽一首" className="min-h-11 flex-1 px-3 text-sm" />}
      </div>
    </div>
  );
}

/** "YYYY-MM-DD HH:MM" 加幾天，格式不變（只拿來和 start 比大小）。 */
function addDays(t: string, days: number): string {
  const d = new Date(`${t.slice(0, 10)}T00:00:00Z`);
  d.setUTCDate(d.getUTCDate() + days);
  return d.toISOString().slice(0, 10) + t.slice(10);
}
