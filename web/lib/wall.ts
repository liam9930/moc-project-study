// 歌單牆的篩選與排序。純函式，不碰畫面。
import Fuse from "fuse.js";
import { LAST_YEAR, POPULATION, toAD } from "./constants";
import type { ArtistSummary } from "./types";

export type SortKey = "default" | "amount" | "random";

export type WallQuery = {
  q: string;
  /** 民國年；null 表示九年合計 */
  year: number | null;
  program: string | null;
  nominated: boolean;
  sort: SortKey;
};

export const SORT_LABELS: Record<SortKey, string> = {
  default: "有作品的優先",
  amount: "金額",
  random: "隨機",
};

/** 網址上的年份用西元（?year=2026），沒寫就是最新一年，?year=all 是九年合計。 */
export function parseQuery(p: URLSearchParams): WallQuery {
  const sort = p.get("sort") as SortKey | null;
  const y = p.get("year");
  const ad = Number(y);
  return {
    q: p.get("q") ?? "",
    year: y === "all" ? null : Number.isInteger(ad) && ad > 1911 ? ad - 1911 : LAST_YEAR,
    program: p.get("program"),
    nominated: p.get("nom") === "1",
    sort: sort && sort in SORT_LABELS ? sort : "default",
  };
}

export function toSearch(q: WallQuery): string {
  const p = new URLSearchParams();
  if (q.year === null) p.set("year", "all");
  else if (q.year !== LAST_YEAR) p.set("year", String(toAD(q.year)));
  if (q.q) p.set("q", q.q);
  if (q.program) p.set("program", q.program);
  if (q.nominated) p.set("nom", "1");
  if (q.sort !== "default") p.set("sort", q.sort);
  const s = p.toString();
  return s ? `?${s}` : "";
}

/** 藝人在這一年（或九年合計）拿到的補助。 */
export function amountIn(a: ArtistSummary, year: number | null): number {
  return year === null ? a.total : (a.byYear[year] ?? 0);
}

export function perPersonIn(a: ArtistSummary, year: number | null): number {
  return amountIn(a, year) / POPULATION;
}

/** 這一年的代表作品；沒有就用最新的。 */
export function workIn(a: ArtistSummary, year: number | null): string | null {
  return (year !== null && a.workByYear[year]) || a.work;
}

export function makeSearcher(list: ArtistSummary[]) {
  const fuse = new Fuse(list, { keys: ["name", "work"], threshold: 0.35, ignoreLocation: true });
  return (q: string) => new Set(fuse.search(q).map((r) => r.item.id));
}

/** seed 固定時結果固定，讓「隨機」排序在同一次瀏覽中不會一直跳。 */
export function shuffle<T>(arr: T[], seed: number): T[] {
  const a = [...arr];
  let s = seed || 1;
  for (let i = a.length - 1; i > 0; i--) {
    s = (s * 16807) % 2147483647;
    const j = s % (i + 1);
    [a[i], a[j]] = [a[j], a[i]];
  }
  return a;
}

export function applyQuery(
  list: ArtistSummary[],
  q: WallQuery,
  search: (q: string) => Set<string>,
  seed: number,
): ArtistSummary[] {
  const hits = q.q.trim() ? search(q.q.trim()) : null;
  const out = list.filter(
    (a) =>
      amountIn(a, q.year) > 0 &&
      (!hits || hits.has(a.id)) &&
      (!q.program || a.programs.includes(q.program)) &&
      (!q.nominated || a.nominated),
  );
  const amt = (a: ArtistSummary) => amountIn(a, q.year);
  switch (q.sort) {
    case "amount":
      return out.sort((a, b) => amt(b) - amt(a));
    case "random":
      return shuffle(out, seed);
    default:
      return out.sort((a, b) => Number(!!workIn(b, q.year)) - Number(!!workIn(a, q.year)) || amt(b) - amt(a));
  }
}
