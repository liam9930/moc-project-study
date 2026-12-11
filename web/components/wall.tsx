"use client";

import { useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { usePathname, useRouter, useSearchParams } from "next/navigation";
import { motion } from "motion/react";
import { ArtistCard } from "@/components/artist-card";
import { MoneySplit } from "@/components/money-split";
import { OtherRecipients } from "@/components/other-recipients";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { formatAmount, shortProgram } from "@/lib/format";
import type { ArtistSummary, OtherGrant, SiteStats } from "@/lib/types";
import { amountIn, applyQuery, makeSearcher, parseQuery, SORT_LABELS, toSearch, type SortKey, type WallQuery } from "@/lib/wall";

const PAGE = 48;

export function Wall({
  list,
  others,
  stats,
  reveal,
  onReplay,
}: {
  list: ArtistSummary[];
  others: OtherGrant[];
  stats: SiteStats;
  reveal: number;
  onReplay: () => void;
}) {
  const params = useSearchParams();
  const router = useRouter();
  const pathname = usePathname();
  const query = useMemo(() => parseQuery(params), [params]);
  const [text, setText] = useState(query.q);
  const [seed, setSeed] = useState(() => Math.floor(Math.random() * 1e9));
  const [shown, setShown] = useState(PAGE);

  const search = useMemo(() => makeSearcher(list), [list]);
  const programs = useMemo(() => {
    const c = new Map<string, number>();
    list.forEach((a) => a.programs.forEach((p) => c.set(p, (c.get(p) ?? 0) + 1)));
    return [...c.entries()].sort((a, b) => b[1] - a[1]).map(([p]) => p);
  }, [list]);

  // 這一年（或九年合計）的錢怎麼分
  const split = useMemo(() => {
    const ys = query.year === null ? stats.years : stats.years.filter((y) => y.year === query.year);
    const other = new Map<string, number>();
    ys.forEach((y) => y.other.forEach((o) => other.set(o.program, (other.get(o.program) ?? 0) + o.amount)));
    return {
      total: ys.reduce((s, y) => s + y.total, 0),
      matched: ys.reduce((s, y) => s + y.matched, 0),
      grantCount:
        others.filter((g) => query.year === null || g.year === query.year).length +
        list.reduce((s, a) => s + (query.year === null ? a.grantCount : (a.grantsByYear[query.year] ?? 0)), 0),
      artistCount: list.filter((a) => (query.year === null ? true : a.byYear[query.year])).length,
      other: [...other.entries()].sort((a, b) => b[1] - a[1]).map(([program, amount]) => ({ program, amount })),
    };
  }, [query.year, stats.years, list, others]);

  const results = useMemo(() => applyQuery(list, query, search, seed), [list, query, search, seed]);

  function update(patch: Partial<WallQuery>) {
    router.replace(`${pathname}${toSearch({ ...query, ...patch })}`, { scroll: false });
    setShown(PAGE);
  }

  // 搜尋框輸入停 250ms 才更新網址
  useEffect(() => {
    if (text === query.q) return;
    const t = setTimeout(() => update({ q: text }), 250);
    return () => clearTimeout(t);
    // eslint-disable-next-line react-hooks/exhaustive-deps -- 只跟著輸入變
  }, [text]);

  const filtered = query.q || query.program || query.nominated;
  const yearLabel = query.year === null ? `${stats.firstYear + 1911}–${stats.lastYear + 1911} 年` : `${query.year + 1911} 年`;
  const selectCls = "h-11 rounded-lg border bg-background px-3 text-base sm:h-9 sm:text-sm";

  return (
    <main className="mx-auto max-w-6xl px-4 sm:px-6">
      <nav aria-label="年份" className="-mx-4 flex gap-1 overflow-x-auto px-4 pt-6 sm:mx-0 sm:px-0">
        {[...stats.years].reverse().map((y) => (
          <Button
            key={y.year}
            size="sm"
            variant={query.year === y.year ? "default" : "ghost"}
            aria-pressed={query.year === y.year}
            onClick={() => update({ year: y.year })}
            className="shrink-0 tabular-nums"
          >
            {y.ad}
          </Button>
        ))}
        <Button
          size="sm"
          variant={query.year === null ? "default" : "ghost"}
          aria-pressed={query.year === null}
          onClick={() => update({ year: null })}
          className="shrink-0"
        >
          九年合計
        </Button>
      </nav>

      <header className="grid gap-4 pt-8 pb-6 sm:pt-10">
        <div className="flex flex-wrap items-end justify-between gap-4">
          <h1 className="max-w-3xl text-3xl leading-tight font-black text-balance sm:text-5xl">
            {yearLabel}，影視局花了 {formatAmount(split.total)}元補助流行音樂
          </h1>
          <Button variant="outline" size="lg" onClick={onReplay}>
            重播開場
          </Button>
        </div>
        <p className="max-w-2xl text-muted-foreground">
          {query.year === null ? "這九年" : "這一年"}共 {split.grantCount} 筆補助。下面先列出對得到藝人的部分，其餘的在最下方「其他受補助者」。
          <Link href="/about" className="underline">資料從哪裡來？</Link>
        </p>
        <MoneySplit total={split.total} matched={split.matched} artistCount={split.artistCount} other={split.other} />
      </header>

      <section aria-label="篩選" className="flex flex-wrap items-center gap-2 border-y py-4">
        <Input
          type="search"
          value={text}
          onChange={(e) => setText(e.target.value)}
          placeholder="搜尋藝人或作品"
          aria-label="搜尋藝人或作品"
          className="h-11 w-full text-base sm:h-9 sm:w-56 sm:text-sm"
        />
        <select
          aria-label="補助類型"
          className={selectCls}
          value={query.program ?? ""}
          onChange={(e) => update({ program: e.target.value || null })}
        >
          <option value="">全部類型</option>
          {programs.map((p) => (
            <option key={p} value={p}>
              {shortProgram(p)}
            </option>
          ))}
        </select>
        <label className="flex min-h-11 items-center gap-2 px-1 text-sm sm:min-h-9">
          <input
            type="checkbox"
            className="size-4"
            checked={query.nominated}
            onChange={(e) => update({ nominated: e.target.checked })}
          />
          只看入圍金曲／金音
        </label>
        <div className="flex flex-wrap items-center gap-1 sm:ml-auto" role="group" aria-label="排序">
          {(Object.keys(SORT_LABELS) as SortKey[]).map((k) => (
            <Button
              key={k}
              size="sm"
              variant={query.sort === k ? "default" : "ghost"}
              aria-pressed={query.sort === k}
              onClick={() => {
                if (k === "random") setSeed(Math.floor(Math.random() * 1e9));
                update({ sort: k });
              }}
            >
              {SORT_LABELS[k]}
            </Button>
          ))}
        </div>
      </section>

      <p className="py-4 text-sm text-muted-foreground" aria-live="polite">
        {results.length} 組藝人，合計 {formatAmount(results.reduce((s, a) => s + amountIn(a, query.year), 0))}元
        {filtered && (
          <Button variant="link" size="sm" onClick={() => (setText(""), update({ q: "", program: null, nominated: false }))}>
            清除篩選
          </Button>
        )}
      </p>

      {results.length === 0 ? (
        <p className="py-16 text-center text-muted-foreground">沒有符合的藝人，試試清除篩選或換一個年份。</p>
      ) : (
        <ul id="artist-wall" key={`${reveal}-${query.year}`} className="grid grid-cols-[repeat(auto-fill,minmax(min(220px,100%),1fr))] gap-3">
          {results.slice(0, shown).map((a, i) => (
            <motion.li
              key={a.id}
              initial={{ opacity: 0, y: 14, scale: 0.96 }}
              animate={{ opacity: 1, y: 0, scale: 1 }}
              transition={{ delay: i < PAGE ? i * 0.025 : 0, type: "spring", bounce: 0.35 }}
            >
              <ArtistCard a={a} year={query.year} />
            </motion.li>
          ))}
        </ul>
      )}

      {shown < results.length && (
        <div className="py-8 text-center">
          <Button variant="outline" size="lg" onClick={() => setShown((s) => s + PAGE)}>
            顯示更多（還有 {results.length - shown} 組）
          </Button>
        </div>
      )}

      <OtherRecipients grants={others} year={query.year} />
    </main>
  );
}
