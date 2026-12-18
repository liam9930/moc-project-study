"use client";

import Link from "next/link";
import { useState } from "react";
import { COLOR } from "@/components/river";
import { POPULATION, TAX_REVENUE } from "@/lib/constants";
import { formatAmount } from "@/lib/format";
import type { RiverArtist, RiverYear } from "@/lib/types";

/**
 * 你的那一份：輸入一年大約繳多少稅，按比例換算其中有多少流進音樂補助，再拆給各單位。
 * 下面的月亮由一點一點的人組成：選一筆補助，看要多少位跟你繳一樣多的人才撐得起，橘色那一點是你。
 * 稅金不是專款專用，這只是按比例換算（見 TAX_REVENUE）。
 */

// 滑桿 0–100 用對數對應到 5,000–500,000 元，小金額才不會擠在一起
const MIN = 5_000;
const MAX = 500_000;
const toTax = (p: number) => Math.round((MIN * (MAX / MIN) ** (p / 100)) / 1000) * 1000;
const toP = (tax: number) => Math.round((Math.log(tax / MIN) / Math.log(MAX / MIN)) * 100);
const AVERAGE = Math.round(TAX_REVENUE.amount / POPULATION / 1000) * 1000;
const PRESETS = [
  { tax: 10_000, label: "1 萬" },
  { tax: 30_000, label: "3 萬" },
  { tax: 50_000, label: "5 萬" },
  { tax: AVERAGE, label: `平均 ${(AVERAGE / 1e4).toFixed(1)} 萬` },
  { tax: 300_000, label: "30 萬" },
];

const fmt = (n: number) => n.toLocaleString("zh-TW");
/** 小金額留兩位小數，大金額取整數 */
const money = (v: number) => (v >= 100 ? fmt(Math.round(v)) : v >= 10 ? v.toFixed(1) : v.toFixed(2));
function people(n: number): [string, string] {
  if (n >= 1e8) return [(n / 1e8).toFixed(1), "億人"];
  if (n >= 1e4) return [fmt(+(n / 1e4).toFixed(n >= 1e6 ? 0 : 1)), "萬人"];
  return [fmt(Math.ceil(n)), "人"];
}

/** 小數取三位：cos／sin 在伺服器和瀏覽器算出的末幾位可能不同，不取整數的話 hydration 會對不上。 */
const r3 = (v: number) => Math.round(v * 1000) / 1000;

/** 向日葵排列：n 個點排成一個圓，座標與大小都是月亮寬度的百分比。 */
function sunflower(n: number) {
  const R = 44;
  const s = r3(Math.max(1.3, Math.min(7.5, (R * 1.55) / Math.sqrt(n))));
  return Array.from({ length: n }, (_, i) => {
    const r = R * 0.93 * Math.sqrt((i + 0.5) / n);
    const a = i * 2.39996;
    return { x: r3(50 + r * Math.cos(a) - s / 2), y: r3(50 + r * Math.sin(a) - s / 2), s };
  });
}

/** 可以選的補助：該年拿最多的幾組，再加一組金額小的，讓人數有大有小。只收有藝人頁的。 */
function grantChoices(year: RiverYear): RiverArtist[] {
  const big = year.bands.filter((b) => b.id).slice(0, 4);
  const small = year.funders
    .flatMap((f) => f.top)
    .filter((a) => a.id && !big.some((b) => b.name === a.name))
    .sort((a, b) => a.amount - b.amount)[0];
  return small ? [...big, small] : big;
}

export function YourShare({ year }: { year: RiverYear }) {
  const [tax, setTax] = useState(50_000);
  const [g, setG] = useState(0);
  const music = year.funders.reduce((s, f) => s + f.total, 0);
  const ratio = music / TAX_REVENUE.amount;
  const share = tax * ratio;
  const grants = grantChoices(year);
  const grant = grants[Math.min(g, grants.length - 1)];
  const need = grant ? grant.amount / share : 0;
  // 每一點代表幾個人：挑最小的單位，讓點數不超過 300
  const unit = [1, 10, 100, 1000, 1e4, 1e5, 1e6, 1e7].find((u) => Math.ceil(need / u) <= 300) ?? 1e8;
  const dots = sunflower(Math.max(1, Math.ceil(need / unit)));
  const [pv, pu] = people(need);
  const max = Math.max(...year.funders.map((f) => f.total));
  const pill = (on: boolean) => (on ? { borderColor: "#ff8a5c", background: "rgb(255 138 92 / 18%)" } : { borderColor: "rgb(255 255 255 / 20%)", background: "rgb(255 255 255 / 5%)" });

  return (
    <section aria-labelledby="your-share-title" className="flex flex-col gap-6 lg:gap-8">
      <div className="flex flex-wrap gap-6 lg:gap-x-12">
        <div className="flex min-w-0 flex-[1_1_26rem] flex-col gap-5">
          <div>
            <p className="kicker text-grad">你的那一份</p>
            {/* 平仄：點滴雖微（仄仄平平），千人合唱（平平仄仄）；一個人的點滴對上千人的合唱。 */}
            <h2 id="your-share-title" className="mt-1.5 font-serif text-[2.625rem] leading-[1.12] font-black tracking-[-0.02em] lg:text-6xl">
              點滴雖微，
              <br />
              千人合唱。
            </h2>
          </div>
          <div className="flex flex-col gap-2 rounded-[1.75rem] border border-white/14 bg-white/5 px-5 py-4.5 lg:px-6">
            <label htmlFor="your-tax" className="text-[0.8125rem] font-bold text-soft lg:text-sm">
              你一年大約繳多少稅？（所得稅加上買東西的營業稅，抓個大概就好）
            </label>
            <p>
              <span className="text-soft">NT$ </span>
              <span className="font-display text-[2.75rem] leading-tight lg:text-[3.5rem]">{fmt(tax)}</span>
            </p>
            <input
              id="your-tax"
              type="range"
              min={0}
              max={100}
              step={1}
              value={toP(tax)}
              onChange={(e) => setTax(toTax(+e.target.value))}
              aria-valuetext={`${fmt(tax)} 元`}
              className="h-11 w-full cursor-pointer accent-flame"
            />
            <div role="group" aria-label="常見金額" className="flex flex-wrap gap-1.5">
              {PRESETS.map((q) => (
                <button key={q.label} type="button" aria-pressed={q.tax === tax} onClick={() => setTax(q.tax)} className="press min-h-11 rounded-full border px-3.5 text-[0.8125rem] font-bold whitespace-nowrap lg:text-sm" style={pill(q.tax === tax)}>
                  {q.label}
                </button>
              ))}
            </div>
          </div>
        </div>

        <div className="flex min-w-0 flex-[999_1_32rem] flex-col justify-end gap-5">
          <div aria-live="polite" className="rule-y py-3.5 lg:py-4.5">
            <p className="text-[0.8125rem] text-soft lg:text-[0.9375rem]">{TAX_REVENUE.year} 年，你繳的稅裡大約有</p>
            <p className="leading-none">
              <span className="font-display text-[4.75rem] text-grad lg:text-[8.25rem]">{money(share)}</span>
              <span className="text-lg font-bold lg:text-2xl"> 元</span>
            </p>
            <p className="mt-1 lg:text-lg">
              支持了臺灣的音樂，平均每天 <b className="font-display text-lg font-normal lg:text-[1.375rem]">{(share / 365).toFixed(share / 365 < 0.1 ? 3 : 2)}</b> 元。
            </p>
          </div>
          <div>
            <p className="text-[0.8125rem] font-bold lg:text-sm">這 {money(share)} 元，依比例分給了</p>
            <ul className="mt-2.5 grid gap-x-8 gap-y-2.5 lg:grid-cols-2">
              {year.funders.map((f) => (
                <li key={f.name} className="grid grid-cols-[6.5rem_minmax(0,1fr)_4.5rem] items-center gap-2.5 text-[0.8125rem] lg:text-sm">
                  <span className="whitespace-nowrap">{f.name}</span>
                  <span className="h-2.5 rounded-r-[5px] bg-white/6">
                    <span className="block h-full rounded-r-[5px] transition-[width] duration-500" style={{ width: `${(f.total / max) * 100}%`, background: COLOR[f.name] }} />
                  </span>
                  <span className="text-right font-display text-[0.9375rem]">{money((share * f.total) / music)} 元</span>
                </li>
              ))}
            </ul>
          </div>
        </div>
      </div>

      {grant && (
        <div className="-mx-2 flex flex-wrap items-center gap-6 rounded-[1.75rem] border border-white/12 bg-[radial-gradient(80%_50%_at_50%_0%,#2a1736_0%,#120a17_75%)] px-4 pt-4.5 pb-5 sm:mx-0 lg:gap-x-14 lg:rounded-[2.25rem] lg:bg-[radial-gradient(60%_90%_at_20%_50%,#2a1736_0%,#120a17_75%)] lg:px-12 lg:py-9">
          <div
            role="img"
            aria-label={`大約要 ${pv} ${pu}，每人出 ${money(share)} 元，才湊得到${grant.name}的 ${formatAmount(grant.amount)}元`}
            className="relative mx-auto aspect-square w-full max-w-[19rem] shrink-0 rounded-full bg-[radial-gradient(circle_at_38%_34%,#3a2450_0%,#1c1028_60%,#120a17_100%)] shadow-[0_0_60px_rgb(192_139_255/18%),inset_-18px_-22px_40px_rgb(0_0_0/40%)] lg:mx-0 lg:max-w-[23.75rem]"
          >
            {dots.slice(1).map((d, i) => (
              <span key={i} className="share-dot absolute rounded-full bg-moon" style={{ left: `${d.x}%`, top: `${d.y}%`, width: `${d.s}%`, height: `${d.s}%`, opacity: r3(0.55 + (0.45 * ((i * 37) % 10)) / 10) }} />
            ))}
            <span className="share-dot share-me absolute rounded-full bg-flame" style={{ left: `${dots[0].x}%`, top: `${dots[0].y}%`, width: `${dots[0].s}%`, height: `${dots[0].s}%` }} />
          </div>
          <div className="flex min-w-0 flex-[1_1_22rem] flex-col gap-3 text-center lg:gap-3.5 lg:text-left">
            <p className="font-serif text-xl leading-snug font-black lg:text-[2rem]">要多少位跟你一樣的人，才撐得起一筆補助？</p>
            <div role="group" aria-label={`選一筆 ${year.label} 年的補助`} className="flex flex-wrap justify-center gap-1.5 lg:justify-start">
              {grants.map((a, i) => (
                <button key={a.name} type="button" aria-pressed={a === grant} onClick={() => setG(i)} className="press inline-flex min-h-11 items-baseline gap-1.5 rounded-full border px-3.5 text-[0.8125rem] font-bold whitespace-nowrap lg:text-sm" style={pill(a === grant)}>
                  {a.name}
                  <span className="font-display font-normal text-soft">{formatAmount(a.amount)}</span>
                </button>
              ))}
            </div>
            <p className="leading-tight">
              <span className="font-display text-[2.5rem] text-grad lg:text-[5.25rem]">{pv}</span> <span className="font-bold lg:text-[1.375rem]">{pu}</span>
            </p>
            <p className="lg:text-[1.0625rem]">
              一起撐起 {year.label} 年支持{grant.name}的 {formatAmount(grant.amount)}元。
            </p>
            <p className="text-xs text-dim lg:text-[0.8125rem]">
              每一點＝{fmt(unit)} 位跟你繳一樣多的人，橘色那一點是你。{need > POPULATION ? "比全臺人口還多，還好大家繳的稅不一樣多。" : ""}
            </p>
            <Link href={`/artist/${grant.id}`} className="press shine bg-grad grid min-h-13 place-items-center rounded-full px-9 font-bold lg:self-start">
              聽聽{grant.name}
            </Link>
          </div>
        </div>
      )}

      <p className="max-w-4xl text-xs text-dim lg:text-[0.8125rem]">
        示意：稅金統籌運用，不是專款專用，這裡只按比例換算。{TAX_REVENUE.year} 年全國賦稅收入實徵淨額約 {(TAX_REVENUE.amount / 1e12).toFixed(2)} 兆元（財政部），{year.funders.length} 個單位的音樂補助合計約 {formatAmount(music)}元，比例約萬分之 {(ratio * 1e4).toFixed(2)}。用平均值（全國稅收 ÷ {fmt(POPULATION / 1e4)} 萬人，每人約 {(AVERAGE / 1e4).toFixed(1)} 萬元）換算，就是網站上「平均每人」的數字。
      </p>
    </section>
  );
}
