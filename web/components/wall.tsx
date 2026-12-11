"use client";

import { useEffect, useMemo, useState } from "react";
import { usePathname, useRouter, useSearchParams } from "next/navigation";
import { motion } from "motion/react";
import { ArtistCard } from "@/components/artist-card";
import { MixDialog } from "@/components/mix-dialog";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { formatAmount, formatPerPerson, shortProgram } from "@/lib/format";
import type { ArtistSummary, SiteStats } from "@/lib/types";
import { applyQuery, makeSearcher, parseQuery, SORT_LABELS, toSearch, type SortKey, type WallQuery } from "@/lib/wall";

const PAGE = 48;

export function Wall({
  list,
  stats,
  reveal,
  onReplay,
}: {
  list: ArtistSummary[];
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
  const years = useMemo(() => [...new Set(list.flatMap((a) => a.years))].sort((a, b) => b - a), [list]);
  const programs = useMemo(() => {
    const c = new Map<string, number>();
    list.forEach((a) => a.programs.forEach((p) => c.set(p, (c.get(p) ?? 0) + 1)));
    return [...c.entries()].sort((a, b) => b[1] - a[1]).map(([p]) => p);
  }, [list]);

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

  const filtered = query.q || query.year || query.program || query.nominated;
  const perYear = Math.round(stats.perPersonPerYear);
  const selectCls = "h-11 rounded-lg border bg-background px-3 text-base sm:h-9 sm:text-sm";

  return (
    <main className="mx-auto max-w-6xl px-4 sm:px-6">
      <header className="flex flex-wrap items-end justify-between gap-4 pt-10 pb-6 sm:pt-14">
        <div className="max-w-2xl">
          <h1 className="text-3xl leading-tight font-black text-balance sm:text-5xl">
            你每年出的 {perYear} 元，做出了這些音樂
          </h1>
          <p className="mt-3 text-muted-foreground">
            影視局 {stats.firstYear}–{stats.lastYear} 年的流行音樂補助共 {formatAmount(stats.total)}元，
            平均每人每年約 {perYear} 元。卡片上是每位藝人這幾年拿到的補助，換算成每人分攤的金額。
          </p>
        </div>
        <div className="flex flex-wrap gap-2">
          <MixDialog list={list} budget={perYear} />
          <Button variant="outline" size="lg" onClick={onReplay}>
            重播開場
          </Button>
        </div>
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
          aria-label="年份"
          className={selectCls}
          value={query.year ?? ""}
          onChange={(e) => update({ year: e.target.value ? Number(e.target.value) : null })}
        >
          <option value="">全部年份</option>
          {years.map((y) => (
            <option key={y} value={y}>
              {y} 年
            </option>
          ))}
        </select>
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
        {results.length} 位藝人，每人合計分攤 {formatPerPerson(results.reduce((s, a) => s + a.perPerson, 0))} 元
        {filtered && (
          <Button variant="link" size="sm" onClick={() => (setText(""), update({ q: "", year: null, program: null, nominated: false }))}>
            清除篩選
          </Button>
        )}
      </p>

      {results.length === 0 ? (
        <p className="py-16 text-center text-muted-foreground">沒有符合的藝人，試試清除篩選。</p>
      ) : (
        <ul key={reveal} className="grid grid-cols-[repeat(auto-fill,minmax(min(220px,100%),1fr))] gap-3">
          {results.slice(0, shown).map((a, i) => (
            <motion.li
              key={a.id}
              initial={{ opacity: 0, y: 14, scale: 0.96 }}
              animate={{ opacity: 1, y: 0, scale: 1 }}
              transition={{ delay: i < PAGE ? i * 0.025 : 0, type: "spring", bounce: 0.35 }}
            >
              <ArtistCard a={a} />
            </motion.li>
          ))}
        </ul>
      )}

      {shown < results.length && (
        <div className="py-8 text-center">
          <Button variant="outline" size="lg" onClick={() => setShown((s) => s + PAGE)}>
            顯示更多（還有 {results.length - shown} 位）
          </Button>
        </div>
      )}
    </main>
  );
}
