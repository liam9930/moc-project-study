"use client";

import { useState } from "react";
import Link from "next/link";
import { cn } from "cn";
import { Chip } from "@/components/chip";
import { OtherRecipients } from "@/components/other-recipients";
import { StatStrip } from "@/components/stat-strip";
import { Swap, swapTransition } from "@/components/swap";
import type { FunderKey } from "@/lib/constants";
import { amountParts, formatAmount, shortProgram } from "@/lib/format";
import type { FunderStat, OtherList } from "@/lib/types";

export type TopArtist = { id: string; name: string; amount: number };

/** 依補助類型的長條最多列幾項，其餘併成「其他」。 */
const PROGRAM_ROWS = 7;

/**
 * 帳本：每個單位每年花了多少（長條圖），選一年看錢怎麼分、拿最多的藝人。
 * 所有單位共用同一個刻度，小單位的長條就是比較短。
 */
export function Ledger({ funders, top, others }: { funders: FunderStat[]; top: Record<string, TopArtist[]>; others: Record<string, OtherList> }) {
  const [fk, setFk] = useState<FunderKey>(funders[0].key);
  const f = funders.find((x) => x.key === fk)!;
  const [yi, setYi] = useState(f.years.length - 1);
  const y = f.years[yi];

  // 刻度：所有單位裡最大的一年，往上取到整億
  const max = Math.ceil(Math.max(...funders.flatMap((x) => x.years.map((v) => v.total))) / 1e8) * 1e8;
  const ticks = Array.from({ length: max / 1e8 }, (_, i) => max / 1e8 - i);

  const progs = y.programs.slice(0, PROGRAM_ROWS);
  const rest = y.programs.slice(PROGRAM_ROWS).reduce((s, p) => s + p.amount, 0);
  const rows = rest > 0 ? [...progs, { program: `其他 ${y.programs.length - PROGRAM_ROWS} 項`, amount: rest }] : progs;
  const pmax = rows[0]?.amount ?? 1;
  const tops = top[`${fk}-${y.year}`] ?? [];

  return (
    <div className="mx-auto flex max-w-[90rem] flex-wrap gap-10 px-5 pt-5 md:px-10 md:pt-7">
      <main className="flex min-w-0 flex-[999_1_560px] flex-col gap-5">
        <section>
          <p className="rise kicker text-grad">補助總覽・逐年細看</p>
          <h1 className="rise rise-1 mt-1.5 font-serif whitespace-nowrap text-5xl leading-[1.12] font-black tracking-[-0.02em] lg:text-[5rem] lg:leading-[1.04] lg:tracking-[-0.03em]">
            {/* 平仄：年年有記（平平仄仄），曲曲留痕（仄仄平平）；疊字對疊字，有記對留痕。 */}
            年年有記，<br />
            去處<span className="text-grad">分明</span>。
          </h1>
        </section>

        <div className="flex flex-wrap items-center justify-between gap-3.5">
          <div role="group" aria-label="補助單位" className="flex flex-wrap gap-2">
            {funders.map((x) => (
              <Chip
                key={x.key}
                on={x.key === fk}
                onClick={() =>
                  swapTransition(() => {
                    setFk(x.key);
                    setYi(x.years.length - 1);
                  })
                }
              >
                {x.name}
              </Chip>
            ))}
          </div>
          <p aria-live="polite">
            <span className="text-[0.8125rem] text-dim">
              {f.name}・{y.ad} 年
            </span>
            <span className="font-display text-[2.5rem] text-grad">{y.total ? `${formatAmount(y.total)}` : "沒有資料"}</span>
          </p>
        </div>

        {/* 長條圖：一個數列（這個單位各年度），選中的一年用暖色並標金額 */}
        <figure>
          <div className="relative h-64 lg:h-[21rem]">
            <div aria-hidden className="absolute inset-x-0 top-0 bottom-6 flex flex-col justify-between">
              {ticks.map((t) => (
                <div key={t} className="border-t border-dashed border-paper/14">
                  <span className="font-en text-[0.625rem] text-dim">{t} 億</span>
                </div>
              ))}
              <div className="border-t border-paper/40" />
            </div>
            <div className="absolute inset-y-0 right-0 left-9 grid gap-0.5" style={{ gridTemplateColumns: `repeat(${f.years.length}, minmax(0, 1fr))` }}>
              {f.years.map((v, i) => (
                <button
                  key={v.year}
                  type="button"
                  aria-pressed={i === yi}
                  aria-label={`${v.ad} 年 ${v.total ? `${formatAmount(v.total)}元` : "沒有資料"}`}
                  onClick={() => swapTransition(() => setYi(i))}
                  className="group relative flex h-full flex-col items-center justify-end pb-6"
                >
                  <span
                    className={cn("bar-grow relative block w-[62%] rounded-t-[4px] transition-[height,background-color] duration-500 ease-out", i === yi ? "" : "bg-bar group-hover:bg-moonlight")}
                    style={{
                      animationDelay: `${i * 60}ms`,
                      height: `${(v.total / max) * 100}%`,
                      minHeight: v.total ? 2 : 0,
                      background: i === yi ? "linear-gradient(180deg, #ffcf8a, #ff7a45)" : undefined,
                    }}
                  >
                    {i === yi && v.total > 0 && (
                      <span className="absolute bottom-full left-1/2 mb-1 -translate-x-1/2 font-display text-sm whitespace-nowrap">{formatAmount(v.total)}</span>
                    )}
                  </span>
                  <span className={cn("absolute bottom-0.5 font-en text-[0.6875rem]", i === yi ? "text-paper" : "text-dim")}>{String(v.ad).slice(2)}</span>
                </button>
              ))}
            </div>
          </div>
          <figcaption className="mt-2 text-xs text-dim">
            {f.full}各年度的{f.subject}補助（新臺幣）。點一根長條，看看那一年。每個單位用同一把尺，所以可以直接比。
          </figcaption>
        </figure>

        <details className="text-sm">
          <summary className="cursor-pointer text-soft">看表格</summary>
          <table className="mt-2 w-full max-w-md text-sm tabular-nums">
            <thead>
              <tr className="border-b border-paper/20 text-left text-dim">
                <th className="py-1.5 font-normal">年份</th>
                <th className="py-1.5 text-right font-normal">補助總額</th>
                <th className="py-1.5 text-right font-normal">筆數</th>
              </tr>
            </thead>
            <tbody>
              {f.years.map((v) => (
                <tr key={v.year} className="border-b border-paper/10">
                  <td className="py-1.5">{v.ad}</td>
                  <td className="py-1.5 text-right">{v.total ? `${formatAmount(v.total)}元` : "沒有資料"}</td>
                  <td className="py-1.5 text-right">{v.grantCount || ""}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </details>

        <p className="text-xs text-dim">
          金額是新臺幣，都出自各單位的補助公告。政府採購音樂活動的標案另外整理，沒算在這裡。每人金額只是按人口比例換算，稅金不是專款專用。
          <Link href="/about" className="ml-1 font-bold text-apricot hover:underline">
            資料來源與排序
          </Link>
        </p>
      </main>

      <Swap name="ledger-detail" k={`${fk}-${y.year}`}>
      <aside className="flex flex-[1_1_380px] flex-col gap-6 lg:max-w-[460px]">
        {y.total > 0 ? (
          <>
            <StatStrip
              size="md"
              stats={[
                { ...amountParts(y.matched), label: "已對應到音樂人" },
                { ...amountParts(y.total - y.matched), label: "其他申請者" },
                { value: y.grantCount, unit: "筆", label: "補助案" },
              ]}
            />
            <section className="paper-card glass relative rounded-[1.75rem] px-5 py-4.5">
              <h2 className="kicker mb-2 text-soft">
                {y.ad} {f.name}・補助了哪些項目
              </h2>
              <ul>
                {rows.map((p) => (
                  <li key={p.program} className="grid min-h-8.5 grid-cols-[7.5rem_minmax(0,1fr)_4.5rem] items-center gap-2.5 sm:grid-cols-[8rem_minmax(0,1fr)_4.5rem]">
                    <span className="truncate text-[0.8125rem]">{shortProgram(p.program)}</span>
                    <span className="h-2.5 rounded-r-[4px] bg-white/6">
                      <span className="block h-full rounded-r-[4px] bg-bar transition-[width] duration-700 ease-out" style={{ width: `${(p.amount / pmax) * 100}%` }} />
                    </span>
                    <span className="text-right font-display text-sm tabular-nums">{formatAmount(p.amount)}</span>
                  </li>
                ))}
              </ul>
            </section>
            <section className="paper-card glass relative rounded-[1.75rem] px-5 pt-4.5 pb-3">
              <h2 className="kicker text-soft">
                {y.ad} {f.name}・獲得最多補助的音樂人
              </h2>
              {tops.length === 0 ? (
                <p className="py-3 text-sm text-dim">這一年的補助，還沒對應到網站上的音樂人。</p>
              ) : (
                <ol>
                  {tops.map((a, i) => (
                    <li key={a.id} className="grid min-h-12.5 grid-cols-[2.25rem_minmax(0,1fr)_auto] items-center gap-2.5 border-b border-paper/14 last:border-0">
                      <span className="font-display text-[1.375rem] text-grad">{String(i + 1).padStart(2, "0")}</span>
                      <Link href={`/artist/${a.id}`} className="truncate font-serif text-[0.9375rem] font-bold hover:text-apricot">
                        {a.name}
                      </Link>
                      <span className="font-display tabular-nums">{formatAmount(a.amount)}</span>
                    </li>
                  ))}
                </ol>
              )}
              <p className="py-2 text-xs text-dim">這裡只列找得到音樂人的補助；公司、工作室申請的案子，列在下面的「其他申請者」。</p>
            </section>
            {others[`${fk}-${y.year}`] && (
              <OtherRecipients
                key={`${fk}-${y.year}`}
                data={others[`${fk}-${y.year}`]}
                title={`${y.ad} ${f.name}・其他申請者`}
                className="paper-card glass relative rounded-[1.75rem] px-5 pt-4.5 pb-4"
              />
            )}
          </>
        ) : (
          <p className="text-dim">{f.name} {y.ad} 年還沒有資料喔。</p>
        )}
      </aside>
      </Swap>
    </div>
  );
}
