"use client";

import { useState } from "react";
import { formatAmount, shortProgram } from "@/lib/format";
import type { OtherList } from "@/lib/types";

/** 一開始列幾位，按「再看更多」才全部展開。 */
const FIRST = 8;

/**
 * 其他申請者：沒有對應到藝人的補助，依申請者合計。
 * 點一位申請者展開案名，讓每一筆錢的去向都看得到。帳本和稅金之河共用。
 */
export function OtherRecipients({ data, title, className }: { data: OtherList; title: string; className?: string }) {
  const [all, setAll] = useState(false);
  const shown = all ? data.list : data.list.slice(0, FIRST);
  if (data.list.length === 0) return null;
  return (
    <section className={className}>
      <h2 className="kicker text-soft">{title}</h2>
      <p className="mt-1 text-xs text-dim">這些補助的申請者不在網站的音樂人名單裡，或還沒對應到，多半是音樂節、廠牌、經紀公司、培訓課程或出國計畫。點一下可以看案名。</p>
      <ul className="mt-2">
        {shown.map((r) => (
          <li key={r.applicant} className="border-b border-paper/14 last:border-0">
            <details className="group">
              <summary className="grid min-h-12 cursor-pointer list-none grid-cols-[minmax(0,1fr)_auto] items-center gap-3 py-1.5 [&::-webkit-details-marker]:hidden">
                <span className="min-w-0">
                  <b className="block truncate text-[0.9375rem]">{r.applicant}</b>
                  <span className="block truncate text-xs text-dim">
                    {r.programs.map(shortProgram).join("・")}・{r.count} 筆
                  </span>
                </span>
                <span className="font-display tabular-nums">
                  {formatAmount(r.amount)}
                  <span aria-hidden className="ml-1.5 inline-block text-xs text-dim transition-transform group-open:rotate-90">
                    ›
                  </span>
                </span>
              </summary>
              <ul className="mb-2.5 ml-3 border-l border-white/14 pl-3 text-[0.8125rem] text-soft">
                {r.cases.map((c, i) => (
                  <li key={i} className="flex justify-between gap-3 py-0.5">
                    <span className="min-w-0">{c.name || "（沒有案名）"}</span>
                    <span className="shrink-0 tabular-nums text-dim">{formatAmount(c.amount)}</span>
                  </li>
                ))}
                {r.count > r.cases.length && <li className="py-0.5 text-dim">還有 {r.count - r.cases.length} 筆</li>}
              </ul>
            </details>
          </li>
        ))}
      </ul>
      {!all && data.list.length > FIRST && (
        <button type="button" onClick={() => setAll(true)} className="tap mt-2 text-[0.8125rem] font-bold text-apricot hover:underline">
          再看更多（還有 {data.list.length - FIRST} 位）
        </button>
      )}
      {(all || data.list.length <= FIRST) && data.restApplicants > 0 && (
        <p className="mt-2 text-xs text-dim">
          其餘 {data.restApplicants} 位申請者合計 {formatAmount(data.restAmount)}元。
        </p>
      )}
    </section>
  );
}
