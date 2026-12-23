"use client";

import Link from "next/link";
import { useEffect, useId, useRef, useState } from "react";
import { cn } from "cn";
import { BandArt } from "@/components/band-art";
import { OtherRecipients } from "@/components/other-recipients";
import { StatStrip } from "@/components/stat-strip";
import { Swap, swapTransition } from "@/components/swap";
import { amountParts, formatAmount } from "@/lib/format";
import type { RiverArtist, RiverFunder, RiverYear } from "@/lib/types";

/** 各單位的顏色，和帳本、設計稿一致。 */
export const COLOR: Record<string, string> = {
  影視局: "#c08bff",
  客委會: "#ff8a5c",
  國藝會: "#3fb5c9",
  文化部本部: "#ffc46b",
  地方政府與其他: "#5fd0a8",
  原民會: "#e86ab8",
};
const RAINBOW = Object.values(COLOR);

const sum = (fs: RiverFunder[], k: "total" | "matched") => fs.reduce((s, f) => s + f[k], 0);

/** 單位卡片上的補充說明：大家常以為補助音樂的是「文化部」，這裡說清楚它和影視局的關係。 */
const NOTE: Record<string, string> = {
  影視局:
    "很多人以為補助音樂的是「文化部」，其實影視局就是文化部的一部分，全名「文化部影視及流行音樂產業局」，專門管影視和流行音樂。專輯、MV、巡演、行銷這類補助，大多是它發的。",
  文化部本部:
    "這裡是影視局以外的文化部各司。藝術發展司補助表演藝術團隊，文化交流司補助出國演出，人文及出版司補助語言推廣，影視及流行音樂發展司則有演唱會票券實名制這類計畫，補助對象是主辦單位。獲得補助的多是團隊、基金會和演出公司，不是網站上的流行音樂藝人，所以和這裡的音樂人名單幾乎對應不上。補助一樣給了音樂，只是方式不一樣。",
  國藝會:
    "國家文化藝術基金會補助的多是古典、傳統音樂和爵士：管弦樂團、合唱團、國樂團的演出、創作和出國交流。名稱看得出是演出團體的，網站上都有音樂人頁；個人創作者和協會、公司列在「其他申請者」。",
};

/** 兩條垂直線段之間的帶子（三次貝茲曲線）。 */
function rib(x0: number, a0: number, b0: number, x1: number, a1: number, b1: number) {
  const xm = (x0 + x1) / 2;
  return `M${x0} ${a0} C${xm} ${a0} ${xm} ${a1} ${x1} ${a1} L${x1} ${b1} C${xm} ${b1} ${xm} ${b0} ${x0} ${b0} Z`;
}
/** 帶子裡的一道水紋：從左端的 y0 彎到右端的 y1，和帶子同一條曲線。 */
function lane(x0: number, y0: number, x1: number, y1: number) {
  const xm = (x0 + x1) / 2;
  return `M${x0} ${y0} C${xm} ${y0} ${xm} ${y1} ${x1} ${y1}`;
}
/** 在一條帶子裡平均排 n 道水紋（左端 a0–b0、右端 a1–b1）。 */
function lanes(out: Lane[], n: number, x0: number, a0: number, b0: number, x1: number, a1: number, b1: number, c: string, o: number, w: number) {
  for (let j = 0; j < n; j++) {
    const t = (j + 0.5) / n;
    out.push({ d: lane(x0, a0 + (b0 - a0) * t, x1, a1 + (b1 - a1) * t), c, o, w, k: out.length });
  }
}
/** 帶子越寬，水紋越多，最多 max 道；太細的就不畫。 */
const laneCount = (h: number, per: number, max: number) => (h < 3 ? 0 : Math.max(1, Math.min(max, Math.floor(h / per))));

/** 標籤之間至少隔 gap，太擠就往下推。 */
function spread<T extends { mid: number }>(items: T[], gap: number): T[] {
  let last = -Infinity;
  for (const it of items) {
    it.mid = Math.max(it.mid, last + gap);
    last = it.mid;
  }
  return items;
}

type Ribbon = { d: string; c: string; o: number };
/** 水紋：k 決定流速，幾道之間快慢錯開，看起來才像水。 */
type Lane = { d: string; c: string; o: number; w: number; k: number };
type Node = { x: number; y: number; w: number; h: number; c: string };

/**
 * 稅金之河：選一個年度，看那一年的音樂補助從各單位流向誰。
 * 單一年度共用同一把尺（最多的一年撐滿），粗細可以跨年比；「全部」「2017 以前」是多年合計，另外撐滿。
 * 大螢幕畫完整的四欄（大家的稅 → 單位 → 對得到藝人／其他 → 藝人），小螢幕簡化成三欄加清單。
 */
export function River({ years, heading }: { years: RiverYear[]; heading: React.ReactNode }) {
  const [key, setYearKey] = useState("all");
  const [pick, setPickName] = useState("影視局");
  // 換年度、換單位都包成 transition，<Swap> 才會淡入淡出
  const setKey = (k: string) => swapTransition(() => setYearKey(k));
  const setPick = (name: string) => swapTransition(() => setPickName(name));
  const y = years.find((x) => x.key === key) ?? years[0];
  const fs = y.funders;
  const cur = fs.find((f) => f.name === pick) ?? fs[0];
  const total = sum(fs, "total");
  const matched = sum(fs, "matched");
  const yMax = Math.max(...years.filter((x) => !x.span).map((x) => sum(x.funders, "total")));
  const scale = (px: number) => px / (y.span ? total : yMax);
  const title = y.span ? `${y.from}–${y.to}` : `${y.label} 年`;
  const rest = Math.max(0, matched - y.bands.reduce((s, b) => s + b.amount, 0));
  const summary = `${title}：${formatAmount(total)}元音樂補助，其中 ${formatAmount(matched)}元已對應到 ${y.artists} 組音樂人`;

  return (
    <div className="flex flex-col gap-5">
      {/* 小螢幕：標題 → 年度 → 數字；大螢幕：標題與數字並排，年度在下面整排 */}
      <div className="grid gap-5 lg:grid-cols-[minmax(0,1fr)_minmax(0,38rem)] lg:items-end lg:gap-x-10">
        <div className="order-1">{heading}</div>
        <StatStrip
          className="order-3 lg:order-2"
          stats={[
            { ...amountParts(total), label: y.key === "all" ? `${y.from}–${y.to} 音樂補助` : `${title}音樂補助` },
            { ...amountParts(matched), label: "已對應到音樂人", grad: true },
            { value: y.artists, unit: "組", label: "組音樂人" },
            { value: fs.length, unit: "個", label: "補助單位" },
          ]}
        />
        <div className="order-2 min-w-0 lg:order-3 lg:col-span-full">
          <YearPicker years={years} value={y.key} onChange={setKey} yMax={yMax} />
        </div>
      </div>

      <Swap name="river-big" k={y.key}>
        <BigRiver y={y} cur={cur} onPick={setPick} scale={scale(400)} title={title} summary={summary} rest={rest} />
      </Swap>

      <Swap name="river-mini" k={y.key}>
      <section aria-label={`${title}的稅金之河`} className="paper-card relative -mx-2.5 rounded-[1.75rem] border border-white/12 bg-[radial-gradient(80%_60%_at_15%_0%,#2e2672_0%,#15103a_70%)] px-3 pt-3.5 pb-2.5 lg:hidden">
        <div className="flex justify-between text-[0.6875rem] text-dim">
          <span>
            {title} <b className="text-paper">{formatAmount(total)}</b>
          </span>
          <span>單位</span>
          <span>
            音樂人 <b className="text-grad">{formatAmount(matched)}</b>／其他
          </span>
        </div>
        <MiniRiver fs={fs} cur={cur} k={scale(150)} matched={matched} total={total} summary={summary} />
      </section>
      </Swap>

      <div role="group" aria-label="補助單位" className="-mx-5 flex gap-1.5 overflow-x-auto px-5 lg:hidden">
        {fs.map((f) => (
          <button
            key={f.name}
            type="button"
            aria-pressed={f === cur}
            onClick={() => setPick(f.name)}
            className="press inline-flex min-h-11 shrink-0 items-baseline gap-1.5 self-center rounded-full border px-3.5 py-2.5 text-[0.8125rem] font-bold whitespace-nowrap"
            style={f === cur ? { background: COLOR[f.name], borderColor: COLOR[f.name], color: "#120a17" } : { borderColor: "rgb(255 255 255 / 20%)", background: "rgb(255 255 255 / 6%)" }}
          >
            {f.name}
            <span className="font-display font-normal">{formatAmount(f.total)}</span>
          </button>
        ))}
      </div>

      <div className="grid gap-6 lg:grid-cols-[minmax(0,1fr)_26rem] lg:items-start">
        <Swap name="river-card" k={`${y.key}-${cur.name}`}>
        <div className="flex min-w-0 flex-col gap-6">
          <FunderCard f={cur} title={title} />
          <OtherRecipients
            key={`${y.key}-${cur.name}`}
            data={cur.others}
            title={`${cur.name}・${title}・其他申請者`}
            className="paper-card glass relative rounded-[1.75rem] px-5 pt-4.5 pb-4"
          />
        </div>
        </Swap>
        <Swap name="river-bands" k={y.key}>
        <section aria-label="獲得最多補助的音樂人" className="flex flex-col gap-2 lg:hidden">
          <h2 className="text-[0.8125rem] font-bold">{title}，各單位合計獲得最多補助的音樂人</h2>
          {y.bands.map((b) => (
            <ArtistLink key={b.name} a={b} className="grid grid-cols-[minmax(0,1fr)_auto] items-center gap-x-3 gap-y-1">
              <b className="font-serif">{b.name}</b>
              <span className="font-display text-apricot">{formatAmount(b.amount)}</span>
              <span className="col-span-full block h-1.5 rounded-full bg-[linear-gradient(90deg,#c08bff,#ff8a5c)]" style={{ width: `${(b.amount / y.bands[0].amount) * 100}%` }} />
            </ArtistLink>
          ))}
        </section>
        </Swap>
        <section aria-labelledby="river-howto" className="flex flex-col gap-2.5 rounded-[1.75rem] border border-white/14 p-5 text-sm text-soft">
          <h2 id="river-howto" className="text-xs font-bold tracking-[0.16em] text-dim">
            怎麼讀這張圖
          </h2>
          <p>
            河越寬，錢越多。每個年度用同一把尺量（最多的那年撐滿），所以年跟年的粗細可以直接比；「全部」和「{years.at(-1)?.label}」是好幾年加起來，另外撐滿。右邊那段已對應到音樂人的補助太細了，所以放大給你看，倍數寫在標籤上。
          </p>
          <p>
            「已對應到音樂人」是找得到是哪組音樂人的補助；唱片公司、活動、個人，還有還沒比對的案子，都先放在「其他」。國藝會補助的樂團、合唱團、樂集已經對應到音樂人；文化部本部、地方政府的申請者多是團隊、基金會和公司，還在慢慢比對，所以現在幾乎都在「其他」。順帶一提，影視局也是文化部的一部分，這裡的「文化部本部」是指它以外的各司。稅金不是專款專用，這張圖是按比例畫的示意。
          </p>
          <p className="flex flex-wrap gap-x-4 font-bold text-apricot">
            <Link href="/ledger" className="tap hover:underline">
              逐年明細：補助總覽 →
            </Link>
            <Link href="/radio" className="tap hover:underline">
              全部音樂人 →
            </Link>
          </p>
        </section>
      </div>

      {/* 給螢幕閱讀器：河流的數字 */}
      <table className="sr-only">
        <caption>{title}各單位的音樂補助</caption>
        <thead>
          <tr>
            <th scope="col">單位</th>
            <th scope="col">合計</th>
            <th scope="col">已對應到音樂人</th>
          </tr>
        </thead>
        <tbody>
          {fs.map((f) => (
            <tr key={f.name}>
              <th scope="row">{f.name}</th>
              <td>{formatAmount(f.total)}元</td>
              <td>{formatAmount(f.matched)}元</td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

/** 年度鈕：每顆裡一根小柱子，灰色是那年總額、橘色是對得到藝人的部分，整排就是一張迷你長條圖。 */
function YearPicker({ years, value, onChange, yMax }: { years: RiverYear[]; value: string; onChange: (k: string) => void; yMax: number }) {
  return (
    <div role="group" aria-label="年度" className="-mx-5 flex items-stretch gap-1.5 overflow-x-auto px-5 pb-1 md:mx-0 md:px-0">
      {years.map((x) => {
        const t = sum(x.funders, "total");
        const m = sum(x.funders, "matched");
        const on = x.key === value;
        return (
          <button
            key={x.key}
            type="button"
            aria-pressed={on}
            onClick={() => onChange(x.key)}
            className={cn(
              "press flex min-h-21 min-w-15 shrink-0 flex-col items-center justify-end gap-1.5 rounded-2xl border px-2 pt-2 pb-2.5 md:min-h-24 md:flex-1",
              on ? "bg-grad border-transparent" : "border-white/14 bg-white/5 hover:border-white/30",
            )}
          >
            {!x.span && (
              <span aria-hidden className="relative block w-3.5 rounded-t-[3px] bg-paper/45 md:w-4.5" style={{ height: `${(t / yMax) * 46}px` }}>
                <span className="absolute inset-x-0 bottom-0 bg-apricot" style={{ height: `${(m / yMax) * 46}px` }} />
              </span>
            )}
            <span className="font-display text-sm leading-none whitespace-nowrap md:text-[1.0625rem]">{x.label}</span>
            <span className="hidden text-[0.6875rem] whitespace-nowrap text-soft md:block">{formatAmount(t)}</span>
          </button>
        );
      })}
    </div>
  );
}

const XA = 0;
const XB = 300;
const XC = 620;
const XD = 990;
const W = 10;

/** 大河流的幾何：帶子、節點、光點、標籤位置。K＝每元幾個 px。 */
function layoutBig(y: RiverYear, cur: RiverFunder, K: number, rest: number) {
  const fs = y.funders;
  const total = sum(fs, "total");
  const matched = sum(fs, "matched");
  const ribbons: Ribbon[] = [];
  const nodes: Node[] = [];
  const flow: Lane[] = [];
  const otherY = 40 + matched * K + 60;
  let ya = 60;
  let yb = 35;
  let yc1 = 40;
  let yc2 = otherY;
  nodes.push({ x: XA, y: 60, w: W, h: total * K, c: "url(#river-grad)" });
  nodes.push({ x: XC, y: 40, w: W, h: Math.max(matched * K, 1.5), c: "url(#river-grad)" });
  nodes.push({ x: XC, y: otherY, w: W, h: (total - matched) * K, c: "rgb(243 236 247 / 35%)" });
  const labels: { f: RiverFunder; mid: number }[] = [];
  for (const f of fs) {
    const h = f.total * K;
    const hm = f.matched * K;
    const on = f === cur;
    const c = COLOR[f.name];
    ribbons.push({ d: rib(XA + W, ya, ya + h, XB, yb, yb + h), c, o: on ? 0.55 : 0.18 });
    if (hm > 0.3) ribbons.push({ d: rib(XB + W, yb, yb + hm, XC, yc1, yc1 + hm), c, o: on ? 0.8 : 0.25 });
    ribbons.push({ d: rib(XB + W, yb + hm, yb + h, XC, yc2, yc2 + h - hm), c, o: on ? 0.4 : 0.12 });
    // 選中的單位水紋多又亮，其他單位只留一道淡的，河還是在流
    const lc = on ? "#fff4dc" : c;
    lanes(flow, on ? laneCount(h, 14, 4) : Math.min(1, laneCount(h, 14, 1)), XA + W, ya, ya + h, XB, yb, yb + h, lc, on ? 0.75 : 0.45, on ? 1.6 : 1.1);
    lanes(flow, on ? laneCount(hm, 12, 3) : Math.min(1, laneCount(hm, 12, 1)), XB + W, yb, yb + hm, XC, yc1, yc1 + hm, lc, on ? 0.8 : 0.45, on ? 1.5 : 1);
    if (on) lanes(flow, laneCount(h - hm, 16, 3), XB + W, yb + hm, yb + h, XC, yc2, yc2 + h - hm, lc, 0.4, 1.2);
    nodes.push({ x: XB, y: yb, w: W, h: Math.max(h, 1.5), c });
    labels.push({ f, mid: yb + h / 2 });
    ya += h;
    yb += h + 10;
    yc1 += hm;
    yc2 += h - hm;
  }
  spread(labels, 32);

  // 右邊：對得到藝人的那段放大到大約 340px 高
  const Z = matched > 0 ? Math.min(60, 340 / (matched * K)) : 1;
  let ys = 40;
  let yd = 30;
  const bands: { a: RiverArtist | null; name: string; amount: number; mid: number }[] = [];
  for (const b of y.bands) {
    const hs = b.amount * K;
    const hd = hs * Z;
    ribbons.push({ d: rib(XC + W, ys, ys + hs, XD, yd, yd + hd), c: "#ffb28a", o: 0.6 });
    nodes.push({ x: XD, y: yd, w: W, h: hd, c: "#ffd9a8" });
    lanes(flow, 1, XC + W, ys, ys + hs, XD, yd, yd + hd, "#fff4dc", 0.6, 1.2);
    bands.push({ a: b, name: b.name, amount: b.amount, mid: yd + hd / 2 });
    ys += hs;
    yd += hd + 16;
  }
  if (rest > 0) {
    const hs = rest * K;
    const hd = hs * Z;
    const n = 20;
    for (let k = 0; k < n; k++) {
      ribbons.push({
        d: rib(XC + W, ys + (hs * k) / n, ys + (hs * (k + 1)) / n, XD, yd + (hd * k) / n, yd + (hd * (k + 1)) / n - 1),
        c: RAINBOW[k % RAINBOW.length],
        o: 0.35,
      });
    }
    nodes.push({ x: XD, y: yd, w: W, h: hd, c: "rgb(243 236 247 / 50%)" });
    bands.push({ a: null, name: `其他 ${y.artists - y.bands.length} 組`, amount: rest, mid: yd + hd / 2 });
  }
  spread(bands, 24);
  return { fs, total, matched, ribbons, nodes, flow, otherY, labels, Z, bands };
}

function BigRiver({
  y,
  cur,
  onPick,
  scale: K,
  title,
  summary,
  rest,
}: {
  y: RiverYear;
  cur: RiverFunder;
  onPick: (name: string) => void;
  scale: number;
  title: string;
  summary: string;
  rest: number;
}) {
  const { total, matched, ribbons, nodes, flow, otherY, labels, Z, bands } = layoutBig(y, cur, K, rest);
  const clip = useId();
  const box = useRef<HTMLDivElement>(null);
  const flowing = useOnScreen(box);

  return (
    <section aria-label={`${title}的稅金之河`} className="paper-card relative hidden h-[39.5rem] rounded-[2rem] border border-white/12 bg-[radial-gradient(60%_70%_at_15%_0%,#2e2672_0%,#15103a_60%,#0e0a24_100%)] lg:block">
      <p className="absolute top-4.5 left-6.5 text-xs font-bold tracking-[0.16em] text-apricot">{title}</p>
      <div ref={box} data-flow={flowing ? "on" : "off"} className="absolute top-7.5 right-56 left-40 h-[33.75rem]">
        <svg role="img" aria-label={summary} viewBox="0 0 1000 540" preserveAspectRatio="none" className="absolute inset-0 size-full overflow-visible">
          <defs>
            <linearGradient id="river-grad" x1="0" x2="1">
              <stop offset="0" stopColor="#c08bff" />
              <stop offset="1" stopColor="#ff8a5c" />
            </linearGradient>
            <RevealClip id={clip} />
          </defs>
          <g clipPath={`url(#${clip})`}>
            {ribbons.map((r, i) => (
              <path key={i} d={r.d} fill={r.c} opacity={r.o} className="transition-opacity duration-500" />
            ))}
            <Flow lanes={flow} />
            {nodes.map((n, i) => (
              <rect key={i} x={n.x} y={n.y} width={n.w} height={n.h} rx={2} fill={n.c} />
            ))}
          </g>
        </svg>

        <div className="absolute top-15 -left-37 w-33 text-right">
          <p className="text-xs font-bold tracking-[0.16em] text-apricot">大家的稅</p>
          <p className="font-display text-[2.125rem] leading-tight">{formatAmount(total)}</p>
          <p className="text-xs text-dim">{title}</p>
        </div>

        {labels.map(({ f, mid }) => (
          <button
            key={f.name}
            type="button"
            aria-pressed={f === cur}
            onClick={() => onPick(f.name)}
            className="absolute left-[31.5%] flex min-h-7.5 -translate-y-1/2 items-baseline gap-1.5 rounded-full border bg-[rgb(18_10_23/85%)] px-2.5 py-0.5 text-xs font-bold whitespace-nowrap hover:border-white/50"
            style={{ top: mid, borderColor: f === cur ? COLOR[f.name] : "rgb(255 255 255 / 20%)" }}
          >
            {f.name}
            <span className="font-display text-[0.9375rem] font-normal" style={{ color: COLOR[f.name] }}>
              {formatAmount(f.total)}
            </span>
          </button>
        ))}

        {/* 兩個節點旁的小標籤：只寫名稱與金額，說明放在河流下方，避免和單位標籤撞在一起 */}
        <p className="absolute right-[calc(38%+0.375rem)] -translate-y-1/2 rounded-full bg-[rgb(18_10_23/85%)] px-2.5 py-0.5 text-xs font-bold whitespace-nowrap" style={{ top: 40 + (matched * K) / 2 }}>
          已對應到音樂人 <span className="font-display text-grad text-[0.9375rem] font-normal">{formatAmount(matched)}</span>
        </p>
        <p className="absolute right-[calc(38%+0.375rem)] rounded-full bg-[rgb(18_10_23/85%)] px-2.5 py-0.5 text-xs font-bold whitespace-nowrap" style={{ top: otherY + 4 }}>
          其他申請者 <span className="font-display text-[0.9375rem] font-normal text-soft">{formatAmount(total - matched)}</span>
        </p>

        {bands.map((b, i) => (
          <ArtistLink
            key={b.name}
            a={b.a}
            className="river-arrive absolute left-[calc(100%+0.875rem)] flex -translate-y-1/2 items-baseline gap-2 text-sm font-bold whitespace-nowrap"
            style={{ top: b.mid, animationDelay: `${700 + i * 45}ms` }}
          >
            <span className="font-serif">{b.name}</span>
            <span className={cn("font-display font-normal", b.a ? "text-apricot" : "text-soft")}>{formatAmount(b.amount)}</span>
          </ArtistLink>
        ))}
      </div>
      <p className="absolute right-6 bottom-4 left-6 text-xs text-dim">
        <b className="text-soft">已對應到音樂人的 {formatAmount(matched)}</b>流進 {y.artists} 組音樂人，右邊放大 {Z < 10 ? Z.toFixed(1) : Math.round(Z)} 倍，才看得清楚一組一組。
        <b className="text-soft">其他申請者 {formatAmount(total - matched)}</b>：唱片公司、活動、演出，或是還沒對應到音樂人的案子。
      </p>
    </section>
  );
}

function MiniRiver({ fs, cur, k, matched, total, summary }: { fs: RiverFunder[]; cur: RiverFunder; k: number; matched: number; total: number; summary: string }) {
  const ribbons: Ribbon[] = [];
  const nodes: Node[] = [];
  const flow: Lane[] = [];
  const clip = useId();
  const box = useRef<SVGSVGElement>(null);
  const flowing = useOnScreen(box);
  let ya = 10;
  let yb = 4;
  let yc1 = 6;
  let yc2 = 6 + matched * k + 14;
  nodes.push({ x: 0, y: 10, w: 5, h: total * k, c: "url(#river-mini-grad)" });
  nodes.push({ x: 455, y: 6, w: 5, h: Math.max(matched * k, 1), c: "url(#river-mini-grad)" });
  nodes.push({ x: 455, y: yc2, w: 5, h: (total - matched) * k, c: "rgb(243 236 247 / 35%)" });
  for (const f of fs) {
    const h = f.total * k;
    const hm = f.matched * k;
    const on = f === cur;
    const c = COLOR[f.name];
    ribbons.push({ d: rib(5, ya, ya + h, 200, yb, yb + h), c, o: on ? 0.6 : 0.2 });
    if (hm > 0.2) ribbons.push({ d: rib(205, yb, yb + hm, 455, yc1, yc1 + hm), c: "#ffb28a", o: on ? 0.95 : 0.45 });
    ribbons.push({ d: rib(205, yb + hm, yb + h, 455, yc2, yc2 + h - hm), c, o: on ? 0.35 : 0.1 });
    const lc = on ? "#fff4dc" : c;
    lanes(flow, on ? laneCount(h, 9, 3) : Math.min(1, laneCount(h, 9, 1)), 5, ya, ya + h, 200, yb, yb + h, lc, on ? 0.75 : 0.45, on ? 1.2 : 0.9);
    lanes(flow, on ? laneCount(hm, 7, 2) : Math.min(1, laneCount(hm, 7, 1)), 205, yb, yb + hm, 455, yc1, yc1 + hm, lc, on ? 0.8 : 0.45, on ? 1.1 : 0.8);
    nodes.push({ x: 200, y: yb, w: 5, h, c });
    ya += h;
    yb += h + 3;
    yc1 += hm;
    yc2 += h - hm;
  }
  return (
    <svg ref={box} data-flow={flowing ? "on" : "off"} role="img" aria-label={summary} viewBox="0 0 460 170" preserveAspectRatio="none" className="mt-1.5 block h-[14.375rem] w-full">
      <defs>
        <linearGradient id="river-mini-grad" x1="0" x2="1">
          <stop offset="0" stopColor="#c08bff" />
          <stop offset="1" stopColor="#ff8a5c" />
        </linearGradient>
        <RevealClip id={clip} />
      </defs>
      <g clipPath={`url(#${clip})`}>
        {ribbons.map((r, i) => (
          <path key={i} d={r.d} fill={r.c} opacity={r.o} className="transition-opacity duration-500" />
        ))}
        <Flow lanes={flow} short />
        {nodes.map((n, i) => (
          <rect key={i} x={n.x} y={n.y} width={n.w} height={n.h} rx={1.5} fill={n.c} />
        ))}
      </g>
    </svg>
  );
}

/** 換年度時河從左邊流到右邊：裁切框從零拉到全寬（年度一換，<Swap> 會重新掛上，動畫重跑）。 */
function RevealClip({ id }: { id: string }) {
  return (
    <clipPath id={id}>
      <rect className="river-reveal" x={-40} y={-40} width={1100} height={2000} />
    </clipPath>
  );
}

/** 水紋：一段一段的短線沿著帶子往右走，每道起點、快慢都錯開。short 是手機的小河，線段短一點。 */
function Flow({ lanes: ls, short }: { lanes: Lane[]; short?: boolean }) {
  return (
    <g aria-hidden fill="none" strokeLinecap="round" className={cn("river-flow", short && "river-flow-short")}>
      {ls.map((l) => (
        <path key={l.k} d={l.d} stroke={l.c} strokeOpacity={l.o} strokeWidth={l.w} style={{ animationDuration: `${0.9 + ((l.k * 7) % 5) * 0.12}s`, animationDelay: `-${((l.k * 0.37) % 1).toFixed(2)}s` }} />
      ))}
    </g>
  );
}

/** 河流不在畫面上時停下水紋，省電。 */
function useOnScreen(ref: React.RefObject<Element | null>) {
  const [on, setOn] = useState(false);
  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    const io = new IntersectionObserver(([e]) => setOn(e.isIntersecting));
    io.observe(el);
    return () => io.disconnect();
  }, [ref]);
  return on;
}

function FunderCard({ f, title }: { f: RiverFunder; title: string }) {
  const ratio = f.total ? f.matched / f.total : 0;
  const max = f.top[0]?.amount ?? 1;
  return (
    <section aria-labelledby="river-funder" className="paper-card glass relative flex flex-col gap-3 rounded-[1.75rem] p-5">
      <h2 id="river-funder" className="text-xs font-bold tracking-[0.16em]" style={{ color: COLOR[f.name] }}>
        ● {f.name}・{title}
      </h2>
      <p className="flex flex-wrap items-baseline gap-x-5 gap-y-1">
        <span>
          <span className="font-display text-[2.5rem] leading-none">{formatAmount(f.total)}</span> <span className="text-[0.8125rem] text-dim">合計</span>
        </span>
        <span>
          <span className="font-display text-grad text-[1.75rem]">{formatAmount(f.matched)}</span>{" "}
          <span className="text-[0.8125rem] text-dim">已對應到音樂人（{(ratio * 100).toFixed(ratio < 0.01 ? 2 : 1)}%）</span>
        </span>
      </p>
      {NOTE[f.name] && <p className="text-[0.8125rem] leading-relaxed text-soft">{NOTE[f.name]}</p>}
      {f.top.length === 0 ? (
        <p className="text-[0.8125rem] text-dim">這段期間，這個單位的補助還沒對應到網站上的音樂人。</p>
      ) : (
        <ol className="grid gap-2">
          {f.top.map((a) => (
            <li key={a.name}>
              <ArtistLink a={a} className="grid min-h-11 grid-cols-[2.25rem_minmax(0,1fr)_auto] items-center gap-3">
                <BandArt name={a.name} className="size-9 rounded-[0.625rem]" />
                <span className="min-w-0">
                  <b className="block truncate font-serif">{a.name}</b>
                  <span className="mt-1 block h-1.5 rounded-full bg-[linear-gradient(90deg,#c08bff,#ff8a5c)]" style={{ width: `${(a.amount / max) * 100}%` }} />
                </span>
                <span className="font-display">{formatAmount(a.amount)}</span>
              </ArtistLink>
            </li>
          ))}
        </ol>
      )}
      {f.top.length > 0 && ratio < 0.05 && (
        <p className="text-xs text-dim">這個單位多半補助個人、團體或活動，還沒對應到音樂人，所以這裡只有零星幾組。</p>
      )}
    </section>
  );
}

/** 有藝人頁就連過去，沒有就是一般文字（例如「其他 N 組」連到藝人頁）。 */
function ArtistLink({ a, className, style, children }: { a: RiverArtist | null; className?: string; style?: React.CSSProperties; children: React.ReactNode }) {
  if (a?.id) {
    return (
      <Link href={`/artist/${a.id}`} className={cn("hover:text-apricot", className)} style={style}>
        {children}
      </Link>
    );
  }
  if (!a) {
    return (
      <Link href="/radio" className={cn("hover:text-apricot", className)} style={style}>
        {children}
      </Link>
    );
  }
  return (
    <span className={className} style={style}>
      {children}
    </span>
  );
}
