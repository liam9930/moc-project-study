"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import Link from "next/link";
import { usePathname, useRouter, useSearchParams } from "next/navigation";
import { Shuffle } from "lucide-react";
import { Chip } from "@/components/chip";
import { SWAP, SwapItem } from "@/components/swap";
import { TocRow } from "@/components/toc-row";
import { ALL, FUNDERS, funderInfo, type FunderChoice } from "@/lib/constants";
import { formatAmount } from "@/lib/format";
import { setSearchText as setText, useSearchText } from "@/lib/search-store";
import type { ArtistSummary, SiteStats } from "@/lib/types";
import { amountIn, applyQuery, cellsIn, makeSearcher, newSeed, OTHER_GROUP, parseQuery, programGroups, SORT_LABELS, splitIn, toSearch, workIn, type SortKey, type WallQuery } from "@/lib/wall";

const PAGE = 40;
/** 補助類型先列幾個，其餘收在「更多類型」 */
const TYPES_SHOWN = 8;

/**
 * 藝人：全部獲得補助的藝人目錄。先依補助類型分，可以再依單位、年份、入圍、搜尋篩。
 * 篩選條件都在網址上，可以直接分享。
 */
export function Radio({ list, stats }: { list: ArtistSummary[]; stats: SiteStats }) {
  const params = useSearchParams();
  const router = useRouter();
  const pathname = usePathname();
  const query = useMemo(() => parseQuery(params), [params]);
  // 搜尋文字和刊頭的搜尋框共用（lib/search-store），兩邊同步
  const text = useSearchText();
  // 最後一次由這裡寫進網址的 q：網址變回來時不要拿它蓋掉正在打的字
  const pushed = useRef<string | null>(null);
  // 開始搜尋前看的範圍：搜尋時改找全部單位、所有年份，清掉搜尋文字再換回來
  const before = useRef<Pick<WallQuery, "funder" | "year" | "program"> | null>(null);
  // 目前網址上的條件，給延遲執行的搜尋用，才不會拿舊的條件蓋掉剛改的
  const latest = useRef(query);
  const [shown, setShown] = useState(PAGE);

  const search = useMemo(() => makeSearcher(list), [list]);
  const scope = useMemo(() => ({ funder: query.funder, year: query.year }), [query.funder, query.year]);

  // 這個單位有哪些補助類型（國藝會的組合類型歸成幾大類），依藝人數排，「其他」放最後
  const stations = useMemo(() => {
    const c = new Map<string, number>();
    list.forEach((a) => {
      const groups = new Set(cellsIn(a, { funder: scope.funder, year: null }).flatMap((cell) => cell.programs.flatMap(programGroups)));
      groups.forEach((g) => c.set(g, (c.get(g) ?? 0) + 1));
    });
    return [...c.entries()].sort((a, b) => Number(a[0] === OTHER_GROUP) - Number(b[0] === OTHER_GROUP) || b[1] - a[1]).map(([p]) => p);
  }, [list, scope.funder]);
  const [allTypes, setAllTypes] = useState(false);
  // 只多一兩個就全列，不值得收起來；選中的類型就算排在後面，也要看得到
  const collapse = stations.length > TYPES_SHOWN + 2;
  const shownTypes = allTypes || !collapse ? stations : stations.filter((p, i) => i < TYPES_SHOWN || p === query.program);
  const hiddenTypes = stations.length - shownTypes.length;

  // 一組藝人都還沒對應到的單位怎麼選都是空的，先不列；之後對應到藝人就會自動出現。
  // 網址上已經選了的，還是留著，免得選了卻找不到按鈕
  const funderChips = useMemo(
    () => [
      ...FUNDERS.filter((f) => f.key === query.funder || list.some((a) => a.cells.some((c) => c.funder === f.key))).map((f) => ({ key: f.key as FunderChoice, name: f.name as string })),
      { key: ALL as FunderChoice, name: "全部單位" },
    ],
    [list, query.funder],
  );

  const split = useMemo(() => splitIn(stats.funders, list, scope), [stats.funders, list, scope]);
  const results = useMemo(() => applyQuery(list, query, search), [list, query, search]);

  function update(patch: Partial<WallQuery>) {
    // 先記下新條件，不等網址換好：換頁有動畫，這段時間內再改別的條件才會接著算
    latest.current = { ...latest.current, ...patch };
    router.replace(`${pathname}${toSearch(latest.current)}`, { scroll: false, transitionTypes: [SWAP] });
    setShown(PAGE);
  }

  useEffect(() => {
    latest.current = query;
  }, [query]);

  /** 換搜尋文字時一起換的範圍：開始搜尋就找全部單位、所有年份；清空就回到原本的範圍（中途自己改過範圍就不動）。 */
  function searchPatch(q: string): Partial<WallQuery> {
    const now = latest.current;
    if (q && !now.q) {
      before.current = { funder: now.funder, year: now.year, program: now.program };
      return { q, funder: ALL, year: null, program: null };
    }
    if (!q && now.q) {
      const back = before.current;
      before.current = null;
      if (back && now.funder === ALL && now.year === null && !now.program) return { q, ...back };
    }
    return { q };
  }

  // 網址的 q 從外面改了（刊頭搜尋送出、上一頁、直接開連結），把文字同步回來
  useEffect(() => {
    if (query.q !== pushed.current) setText(query.q);
    pushed.current = null;
  }, [query.q]);

  // 搜尋框輸入停 250ms 才更新網址
  useEffect(() => {
    if (text === query.q) return;
    const t = setTimeout(() => {
      if (text === latest.current.q) return;
      pushed.current = text;
      update(searchPatch(text));
    }, 250);
    return () => clearTimeout(t);
    // eslint-disable-next-line react-hooks/exhaustive-deps -- 只跟著輸入變
  }, [text]);

  const filtered = query.q || query.program || query.nominated;
  const who = query.funder === ALL ? "各單位" : funderInfo(query.funder).name;
  const yearLabel = query.year === null ? `${stats.firstYear + 1911}–${stats.lastYear + 1911} 年` : `${query.year + 1911} 年`;
  const years = Array.from({ length: stats.lastYear - stats.firstYear + 1 }, (_, i) => stats.lastYear - i);
  const selectCls = "min-h-11 rounded-full border border-white/14 bg-white/6 px-4 text-sm font-bold text-paper";

  return (
    <main className="mx-auto max-w-[90rem] px-5 pt-5 md:px-10 md:pt-7">
      <section className="flex flex-wrap items-end justify-between gap-5">
        <div>
          <p className="rise kicker text-grad">全部音樂人・依年份與單位</p>
          <h1 className="rise rise-1 mt-1.5 font-serif whitespace-nowrap text-5xl leading-[1.08] font-black tracking-[-0.02em] lg:text-7xl">
            {/* 平仄：隨意點播（平仄仄仄），側耳傾聽（仄仄平平）；點播對傾聽。 */}
            隨意點播，<br />
            側耳<span className="text-grad">傾聽</span>。
          </h1>
        </div>
        <button
          type="button"
          onClick={() => update({ sort: "random", seed: newSeed() })}
          className="shine press bg-grad inline-flex min-h-13 items-center gap-2 rounded-full px-6 font-bold text-white"
        >
          <Shuffle className="size-4" aria-hidden />
          幫我挑一組
        </button>
      </section>

      <p className="mt-4 max-w-3xl text-soft">
        {split.total > 0
          ? `${yearLabel}，${who}共補助 ${split.grantCount.toLocaleString("zh-TW")} 筆、${formatAmount(split.total)}元，其中 ${split.artistCount} 組音樂人收錄在這裡。`
          : `${yearLabel}還沒有${who}的補助資料喔。`}{" "}
        <Link href="/ledger" className="font-bold text-apricot hover:underline">
          想看明細？看補助總覽
        </Link>
      </p>

      <div className="mt-6 grid gap-3 border-y border-paper/20 py-4">
        <div role="group" aria-label="補助單位" className="-mx-5 flex gap-2 overflow-x-auto px-5 md:mx-0 md:px-0">
          {funderChips.map((f) => (
            <Chip key={f.key} on={query.funder === f.key} onClick={() => update({ funder: f.key, program: null })}>
              {f.name}
            </Chip>
          ))}
          <select
            aria-label="年份"
            className={selectCls}
            value={query.year === null ? "all" : String(query.year)}
            onChange={(e) => update({ year: e.target.value === "all" ? null : Number(e.target.value) })}
          >
            {years.map((y) => (
              <option key={y} value={y}>
                {y + 1911} 年
              </option>
            ))}
            <option value="all">歷年合計</option>
          </select>
        </div>
        <div role="group" aria-label="補助類型" className="-mx-5 flex gap-2 overflow-x-auto px-5 md:mx-0 md:flex-wrap md:px-0">
          <Chip on={!query.program && !query.nominated} onClick={() => update({ program: null, nominated: false })}>
            全部
          </Chip>
          <Chip on={query.nominated} onClick={() => update({ nominated: !query.nominated })}>
            金曲／金音入圍
          </Chip>
          {shownTypes.map((p) => (
            <Chip key={p} on={query.program === p} onClick={() => update({ program: query.program === p ? null : p })}>
              {p}
            </Chip>
          ))}
          {collapse && (hiddenTypes > 0 || allTypes) && (
            <button
              type="button"
              aria-expanded={allTypes}
              onClick={() => setAllTypes((v) => !v)}
              className="min-h-11 shrink-0 rounded-full px-3 text-sm font-bold whitespace-nowrap text-apricot hover:underline"
            >
              {allTypes ? "收起" : `更多類型（${hiddenTypes}）`}
            </button>
          )}
        </div>
        <div className="flex flex-wrap items-center gap-3">
          <input
            type="search"
            value={text}
            onChange={(e) => setText(e.target.value)}
            placeholder="搜尋音樂人或作品"
            aria-label="搜尋音樂人或作品"
            className="min-h-11 w-full rounded-full border border-white/14 bg-white/5 px-4 text-base outline-none placeholder:text-dim sm:w-72 sm:text-sm"
          />
          <label className="flex items-center gap-2 text-sm text-soft">
            排序
            <select
              className={selectCls}
              value={query.sort}
              onChange={(e) => {
                const k = e.target.value as SortKey;
                update(k === "random" ? { sort: k, seed: newSeed() } : { sort: k });
              }}
            >
              {(Object.keys(SORT_LABELS) as SortKey[]).map((k) => (
                <option key={k} value={k}>
                  {SORT_LABELS[k]}
                </option>
              ))}
            </select>
          </label>
        </div>
      </div>

      <p className="py-4 text-sm text-dim" aria-live="polite">
        {results.length} 組，合計 {formatAmount(results.reduce((s, a) => s + amountIn(a, scope), 0))}元
        {filtered && (
          <button
            type="button"
            className="tap ml-3 font-bold text-apricot hover:underline"
            onClick={() => (setText(""), update({ ...searchPatch(""), program: null, nominated: false }))}
          >
            清除篩選
          </button>
        )}
      </p>

      {/* 換單位、年份、類型、排序時每一列各自動：留下的滑到新位置，其他的淡出淡入（router.replace 帶 SWAP 類型） */}
      {results.length === 0 ? (
        <SwapItem>
          <p className="py-16 text-center text-dim">
            {filtered ? "咦，這樣篩好像找不到人。清掉篩選，或換個年份試試看？" : "這個範圍的補助，還沒對應到網站上的音樂人。"}
          </p>
        </SwapItem>
      ) : (
        <ol className="grid grid-cols-1 gap-x-8 lg:grid-cols-2">
          {results.slice(0, shown).map((a, i) => (
            <SwapItem key={a.id}>
              <li>
                <TocRow
                  morph
                  no={String(i + 1).padStart(2, "0")}
                  id={a.id}
                  name={a.name}
                  work={workIn(a, scope)}
                  note={a.won ? "金曲／金音得獎" : a.nominated ? "金曲／金音入圍" : undefined}
                  amount={amountIn(a, scope)}
                />
              </li>
            </SwapItem>
          ))}
        </ol>
      )}

      {shown < results.length && (
        <div className="py-8 text-center">
          <button
            type="button"
            onClick={() => setShown((s) => s + PAGE)}
            className="inline-flex min-h-13 items-center rounded-full border border-white/30 bg-white/10 px-6 font-bold hover:bg-white/16"
          >
            再看更多（還有 {results.length - shown} 組）
          </button>
        </div>
      )}
    </main>
  );
}
