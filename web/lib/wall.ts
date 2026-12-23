// 歌單牆的篩選與排序。純函式，不碰畫面。
import Fuse from "fuse.js";
import { ALL, DEFAULT_FUNDER, FUNDERS, LAST_YEAR, toAD, type FunderChoice } from "./constants";
import { shortProgram } from "./format";
import type { ArtistSummary, Cell, FunderStat, OtherGrant } from "./types";

export type SortKey = "default" | "amount" | "random";
/** /radio 的排列：唱片球、唱片架、目錄。null＝沒指定（預設唱片球，減少動態時改目錄）。 */
export type ViewKey = "sphere" | "shelf" | "index";
export const VIEW_KEYS: ViewKey[] = ["sphere", "shelf", "index"];

/** 看的範圍：哪個單位（或全部）、哪一年（null 是九年合計）。 */
export type Scope = { funder: FunderChoice; year: number | null };

export type WallQuery = Scope & {
  q: string;
  program: string | null;
  nominated: boolean;
  sort: SortKey;
  /** 隨機排序的種子，寫在網址上：伺服器和瀏覽器洗出同一個順序，同一個連結也是同一個順序 */
  seed: number;
  view: ViewKey | null;
};

/** 新的隨機種子（按「幫我挑一組」、選「隨機」排序時）。 */
export const newSeed = () => Math.floor(Math.random() * 1e6) + 1;

export const SORT_LABELS: Record<SortKey, string> = {
  default: "有作品的優先",
  amount: "金額",
  random: "隨機",
};

const FUNDER_KEYS = new Set<string>([...FUNDERS.map((f) => f.key), ALL]);

/** 網址：?funder=hakka（沒寫是影視局，all 是全部），?year=2026（沒寫是最新一年，all 是九年合計）。 */
export function parseQuery(p: URLSearchParams): WallQuery {
  const sort = p.get("sort") as SortKey | null;
  const f = p.get("funder");
  const y = p.get("year");
  const ad = Number(y);
  const seed = Number(p.get("seed"));
  return {
    funder: f && FUNDER_KEYS.has(f) ? (f as FunderChoice) : DEFAULT_FUNDER,
    year: y === "all" ? null : Number.isInteger(ad) && ad > 1911 ? ad - 1911 : LAST_YEAR,
    q: p.get("q") ?? "",
    program: p.get("program"),
    nominated: p.get("nom") === "1",
    sort: sort && sort in SORT_LABELS ? sort : "default",
    seed: Number.isInteger(seed) && seed > 0 ? seed : 1,
    view: VIEW_KEYS.includes(p.get("view") as ViewKey) ? (p.get("view") as ViewKey) : null,
  };
}

export function toSearch(q: WallQuery): string {
  const p = new URLSearchParams();
  if (q.funder !== DEFAULT_FUNDER) p.set("funder", q.funder);
  if (q.year === null) p.set("year", "all");
  else if (q.year !== LAST_YEAR) p.set("year", String(toAD(q.year)));
  if (q.q) p.set("q", q.q);
  if (q.program) p.set("program", q.program);
  if (q.nominated) p.set("nom", "1");
  if (q.sort !== "default") p.set("sort", q.sort);
  if (q.sort === "random") p.set("seed", String(q.seed));
  if (q.view) p.set("view", q.view);
  const s = p.toString();
  return s ? `?${s}` : "";
}

/**
 * 國藝會的補助類型是「常態／音樂／演出 委託創作」這種組合（四十幾種），拆開歸成幾大類，篩選才不會一長串。
 * 規則依序比對，第一個符合的就是它的類；都不符合歸「其他」。
 */
const NCAF_GROUPS: [RegExp, string][] = [
  [/演藝團隊.*獎助/, "演藝團隊獎助"],
  [/國際|兩岸/, "國際交流"],
  [/^(委託)?創作$/, "創作"],
  [/^演出$/, "演出"],
  [/^出版$/, "出版"],
  [/^(研習進修|研討會)$/, "研習進修"],
  [/場所|空間/, "場地與空間"],
];
export const OTHER_GROUP = "其他";

/** 補助類型在篩選上屬於哪幾類。國藝會的組合類型可以同時屬於好幾類；其他單位就是類型本身（去掉前綴與表名）。 */
export function programGroups(p: string): string[] {
  const m = p.match(/^(常態|專案|國際文化交流)／(.+)$/);
  if (!m) return [shortProgram(p)];
  // 常態：「音樂／演出 委託創作」用空白分開；專案與國際文化交流整串算一項
  const parts = m[1] === "常態" ? m[2].replace(/^音樂／/, "").split(/\s+/) : [m[2]];
  const out = parts.map((t) => NCAF_GROUPS.find(([re]) => re.test(t))?.[1] ?? OTHER_GROUP);
  return [...new Set(out)];
}

/** 這格補助符不符合篩選的類型。也接受完整的類型名稱，舊的分享連結才不會失效。 */
export function matchesProgram(programs: string[], want: string): boolean {
  return programs.some((p) => p === want || programGroups(p).includes(want));
}

const inScope = (s: Scope) => (c: { funder: string; year: number }) =>
  (s.funder === ALL || c.funder === s.funder) && (s.year === null || c.year === s.year);

/** 藝人在這個範圍裡的補助格子。 */
export function cellsIn(a: ArtistSummary, s: Scope): Cell[] {
  return a.cells.filter(inScope(s));
}

export function amountIn(a: ArtistSummary, s: Scope): number {
  return cellsIn(a, s).reduce((sum, c) => sum + c.amount, 0);
}

/** 這個範圍裡的代表作品；沒有就用最新的。 */
export function workIn(a: ArtistSummary, s: Scope): string | null {
  const cs = cellsIn(a, s).sort((x, y) => y.year - x.year);
  return cs.find((c) => c.work)?.work ?? a.work;
}

export function othersIn(grants: OtherGrant[], s: Scope): OtherGrant[] {
  return grants.filter(inScope(s));
}

/** 這個範圍的錢怎麼分：總額、對得到藝人的、其他依類型。 */
export function splitIn(funders: FunderStat[], list: ArtistSummary[], s: Scope) {
  const ys = funders
    .filter((f) => s.funder === ALL || f.key === s.funder)
    .flatMap((f) => f.years.filter((y) => s.year === null || y.year === s.year));
  const other = new Map<string, number>();
  ys.forEach((y) => y.other.forEach((o) => other.set(o.program, (other.get(o.program) ?? 0) + o.amount)));
  return {
    total: ys.reduce((sum, y) => sum + y.total, 0),
    matched: ys.reduce((sum, y) => sum + y.matched, 0),
    grantCount: ys.reduce((sum, y) => sum + y.grantCount, 0),
    artistCount: list.filter((a) => cellsIn(a, s).length > 0).length,
    other: [...other.entries()].sort((a, b) => b[1] - a[1]).map(([program, amount]) => ({ program, amount })),
  };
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
): ArtistSummary[] {
  const hits = q.q.trim() ? search(q.q.trim()) : null;
  const out = list.filter((a) => {
    const cs = cellsIn(a, q);
    return (
      cs.length > 0 &&
      (!hits || hits.has(a.id)) &&
      (!q.program || cs.some((c) => matchesProgram(c.programs, q.program!))) &&
      (!q.nominated || a.nominated)
    );
  });
  const amt = (a: ArtistSummary) => amountIn(a, q);
  switch (q.sort) {
    case "amount":
      return out.sort((a, b) => amt(b) - amt(a));
    case "random":
      return shuffle(out, q.seed);
    default:
      return out.sort((a, b) => Number(!!workIn(b, q)) - Number(!!workIn(a, q)) || amt(b) - amt(a));
  }
}
