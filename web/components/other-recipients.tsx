"use client";

import { useMemo, useState } from "react";
import { Button } from "@/components/ui/button";
import { formatAmount, shortProgram } from "@/lib/format";
import { funderInfo } from "@/lib/constants";
import type { OtherGrant } from "@/lib/types";

const PAGE = 20;

/** 沒有對到特定藝人的補助，依申請者合計：錢給了哪些公司、單位或個人。grants 已經篩成目前的範圍（單位、年份）。 */
export function OtherRecipients({ grants }: { grants: OtherGrant[] }) {
  const [shown, setShown] = useState(PAGE);

  const rows = useMemo(() => {
    const by = new Map<string, { applicant: string; amount: number; items: OtherGrant[] }>();
    for (const g of grants) {
      const r = by.get(g.applicant) ?? { applicant: g.applicant, amount: 0, items: [] };
      r.amount += g.amount;
      r.items.push(g);
      by.set(g.applicant, r);
    }
    return [...by.values()].sort((a, b) => b.amount - a.amount);
  }, [grants]);

  if (rows.length === 0) return null;
  const total = rows.reduce((s, r) => s + r.amount, 0);

  return (
    <section className="border-t py-10" aria-labelledby="others-title">
      <h2 id="others-title" className="text-2xl font-black">
        其他受補助者
      </h2>
      <p className="mt-2 text-muted-foreground">
        這些補助沒有對到特定藝人，申請者多半是公司、團體或個人。共 {rows.length} 個申請者，合計 {formatAmount(total)}元。
      </p>
      <ol className="mt-5 divide-y border-y">
        {rows.slice(0, shown).map((r) => (
          <li key={r.applicant}>
            <details className="group">
              <summary className="flex cursor-pointer list-none items-baseline gap-3 py-3 [&::-webkit-details-marker]:hidden">
                <span className="w-4 shrink-0 text-muted-foreground transition-transform group-open:rotate-90">›</span>
                <span className="min-w-0 flex-1 font-medium [overflow-wrap:anywhere]">{r.applicant}</span>
                <span className="hidden shrink-0 text-sm text-muted-foreground sm:inline">
                  {[...new Set(r.items.map((g) => shortProgram(g.program)))].join("、")}
                </span>
                <span className="shrink-0 text-right font-bold whitespace-nowrap tabular-nums">{formatAmount(r.amount)}元</span>
              </summary>
              <ul className="grid gap-2 pb-4 pl-7 text-sm">
                {r.items.map((g, i) => (
                  <li key={i} className="flex gap-3">
                    <span className="shrink-0 text-muted-foreground tabular-nums">{g.year + 1911}</span>
                    <span className="min-w-0 flex-1">
                      {g.caseName}
                      <span className="text-muted-foreground">
                        （{funderInfo(g.funder).name}・{shortProgram(g.program)}）
                      </span>
                    </span>
                    <span className="shrink-0 whitespace-nowrap tabular-nums">{formatAmount(g.amount)}元</span>
                  </li>
                ))}
              </ul>
            </details>
          </li>
        ))}
      </ol>
      {shown < rows.length && (
        <div className="pt-6 text-center">
          <Button variant="outline" size="lg" onClick={() => setShown((s) => s + PAGE)}>
            顯示更多（還有 {rows.length - shown} 個）
          </Button>
        </div>
      )}
    </section>
  );
}
