// 歌單牆的篩選、排序與「用 N 元組歌單」。純函式，不碰畫面。
import Fuse from "fuse.js";
import type { ArtistSummary } from "./types";

export type SortKey = "default" | "perPerson" | "latest" | "random";

export type WallQuery = {
  q: string;
  year: number | null;
  program: string | null;
  nominated: boolean;
  sort: SortKey;
};

export const SORT_LABELS: Record<SortKey, string> = {
  default: "有作品的優先",
  perPerson: "每人金額",
  latest: "最新",
  random: "隨機",
};

export function parseQuery(p: URLSearchParams): WallQuery {
  const sort = p.get("sort") as SortKey | null;
  const year = Number(p.get("year"));
  return {
    q: p.get("q") ?? "",
    year: Number.isInteger(year) && year > 0 ? year : null,
    program: p.get("program"),
    nominated: p.get("nom") === "1",
    sort: sort && sort in SORT_LABELS ? sort : "default",
  };
}

export function toSearch(q: WallQuery): string {
  const p = new URLSearchParams();
  if (q.q) p.set("q", q.q);
  if (q.year) p.set("year", String(q.year));
  if (q.program) p.set("program", q.program);
  if (q.nominated) p.set("nom", "1");
  if (q.sort !== "default") p.set("sort", q.sort);
  const s = p.toString();
  return s ? `?${s}` : "";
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
      (!hits || hits.has(a.id)) &&
      (!q.year || a.years.includes(q.year)) &&
      (!q.program || a.programs.includes(q.program)) &&
      (!q.nominated || a.nominated),
  );
  switch (q.sort) {
    case "perPerson":
      return out.sort((a, b) => b.total - a.total);
    case "latest":
      return out.sort((a, b) => b.years[b.years.length - 1] - a.years[a.years.length - 1] || b.total - a.total);
    case "random":
      return shuffle(out, seed);
    default:
      return out.sort((a, b) => Number(!!b.work) - Number(!!a.work) || b.total - a.total);
  }
}

/** 隨機挑藝人，每人分攤金額加總不超過 budget 元。 */
export function makeMix(list: ArtistSummary[], budget: number, seed: number): ArtistSummary[] {
  const picked: ArtistSummary[] = [];
  let sum = 0;
  for (const a of shuffle(list, seed)) {
    if (sum + a.perPerson <= budget) {
      picked.push(a);
      sum += a.perPerson;
    }
  }
  return picked.sort((a, b) => b.total - a.total);
}
