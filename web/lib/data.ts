// build 時讀 repo 的 site/data/*.json（由 scripts/build_site_data.py 產生），
// 整理成網站要用的形狀。只在 server（build）執行，不會送到瀏覽器。
import "server-only";
import { createHash } from "node:crypto";
import { readFileSync } from "node:fs";
import path from "node:path";
import { FIRST_YEAR, FUNDER, LAST_YEAR, POPULATION, toAD, YEAR_COUNT } from "./constants";
import type {
  ArtistDetail,
  ArtistSummary,
  GrantRow,
  Nomination,
  OtherFunding,
  Show,
  OtherGrant,
  SiteStats,
  YearStat,
} from "./types";

const DATA_DIR = path.join(process.cwd(), "..", "site", "data");

type RawGrant = {
  year: number;
  funder: string;
  program: string;
  applicant: string;
  case: string;
  amount: number;
  work: string;
  announcement: string;
  publishDate: string;
};
type RawArtist = { name: string; grants: number[]; shows: Show[]; nominees?: number[] };
type RawNominee = { name: string; noms: Nomination[] };

function readJson<T>(name: string): T {
  return JSON.parse(readFileSync(path.join(DATA_DIR, name), "utf8")) as T;
}

/** 藝人網址用的固定 id：名稱的雜湊，名稱不變 id 就不變。 */
export function artistId(name: string): string {
  return createHash("sha1").update(name).digest("hex").slice(0, 10);
}

type Built = {
  stats: SiteStats;
  list: ArtistSummary[];
  others: OtherGrant[];
  details: Map<string, Omit<ArtistDetail, "similar">>;
};

let cache: Built | null = null;

function build(): Built {
  if (cache) return cache;
  const grants = readJson<RawGrant[]>("grants.json");
  const artists = readJson<RawArtist[]>("artists.json");
  const nominees = readJson<{ nominees: RawNominee[] }>("awards.json").nominees;

  const isMoc = (g: RawGrant) => g.funder === FUNDER;
  const mocTotal = grants.filter(isMoc).reduce((s, g) => s + g.amount, 0);

  const details = new Map<string, Omit<ArtistDetail, "similar">>();
  // 有對到藝人的補助（grants.json 的索引），用來算「對不到藝人」的部分
  const matched = new Set<number>();
  for (const a of artists) {
    a.grants.forEach((i) => isMoc(grants[i]) && matched.add(i));
    const own = a.grants.map((i) => grants[i]);
    const moc = own.filter(isMoc).sort((x, y) => y.year - x.year || y.amount - x.amount);
    if (moc.length === 0) continue;

    const total = moc.reduce((s, g) => s + g.amount, 0);
    const noms = (a.nominees ?? [])
      .flatMap((i) => nominees[i]?.noms ?? [])
      .sort((x, y) => y.year - x.year);

    const other = new Map<string, OtherFunding>();
    for (const g of own.filter((g) => !isMoc(g))) {
      const o = other.get(g.funder) ?? { funder: g.funder, amount: 0, count: 0 };
      o.amount += g.amount;
      o.count += 1;
      other.set(g.funder, o);
    }

    const byYear: Record<number, number> = {};
    const workByYear: Record<number, string> = {};
    const grantsByYear: Record<number, number> = {};
    for (const g of moc) {
      grantsByYear[g.year] = (grantsByYear[g.year] ?? 0) + 1;
      byYear[g.year] = (byYear[g.year] ?? 0) + g.amount;
      if (g.work && !workByYear[g.year]) workByYear[g.year] = g.work;
    }

    const id = artistId(a.name);
    details.set(id, {
      id,
      name: a.name,
      total,
      perPerson: total / POPULATION,
      years: [...new Set(moc.map((g) => g.year))].sort((x, y) => x - y),
      programs: [...new Set(moc.map((g) => g.program))],
      work: moc.find((g) => g.work)?.work || null,
      nominated: noms.length > 0,
      won: noms.some((n) => n.winner),
      byYear,
      workByYear,
      grantCount: moc.length,
      grantsByYear,
      grants: moc.map(
        (g): GrantRow => ({
          year: g.year,
          program: g.program,
          amount: g.amount,
          applicant: g.applicant,
          caseName: g.case,
          work: g.work,
          announcement: g.announcement,
          publishDate: g.publishDate,
        }),
      ),
      nominations: noms,
      shows: [...a.shows].sort((x, y) => y.start.localeCompare(x.start)),
      otherFunding: [...other.values()].sort((x, y) => y.amount - x.amount),
    });
  }

  const list: ArtistSummary[] = [...details.values()].map(toSummary);

  const years: YearStat[] = [];
  for (let y = FIRST_YEAR; y <= LAST_YEAR; y++) {
    let total = 0;
    let matchedTotal = 0;
    const other = new Map<string, number>();
    grants.forEach((g, i) => {
      if (!isMoc(g) || g.year !== y) return;
      total += g.amount;
      if (matched.has(i)) matchedTotal += g.amount;
      else other.set(g.program, (other.get(g.program) ?? 0) + g.amount);
    });
    years.push({
      year: y,
      ad: toAD(y),
      total,
      perPerson: total / POPULATION,
      matched: matchedTotal,
      matchedPerPerson: matchedTotal / POPULATION,
      artistCount: list.filter((a) => a.byYear[y]).length,
      other: [...other.entries()]
        .sort((a, b) => b[1] - a[1])
        .map(([program, amount]) => ({ program, amount })),
    });
  }
  const matchedAll = [...matched].reduce((s, i) => s + grants[i].amount, 0);
  const others: OtherGrant[] = grants
    .filter((g, i) => isMoc(g) && !matched.has(i))
    .map((g) => ({ year: g.year, applicant: g.applicant, program: g.program, caseName: g.case, amount: g.amount }));

  cache = {
    stats: {
      total: mocTotal,
      perPersonPerYear: mocTotal / YEAR_COUNT / POPULATION,
      perPersonAll: mocTotal / POPULATION,
      artistCount: list.length,
      firstYear: FIRST_YEAR,
      lastYear: LAST_YEAR,
      matchedAll,
      matchedPerPersonAll: matchedAll / POPULATION,
      years,
    },
    list,
    others,
    details,
  };
  return cache;
}

function toSummary(d: Omit<ArtistDetail, "similar">): ArtistSummary {
  const { id, name, total, perPerson, years, programs, work, nominated, won, byYear, workByYear, grantCount, grantsByYear } = d;
  return { id, name, total, perPerson, years, programs, work, nominated, won, byYear, workByYear, grantCount, grantsByYear };
}

export function getStats(): SiteStats {
  return build().stats;
}

export function getArtistList(): ArtistSummary[] {
  return build().list;
}

export function getOtherGrants(): OtherGrant[] {
  return build().others;
}

export function getArtistIds(): string[] {
  return [...build().details.keys()];
}

/** 相似的藝人：主要補助類型相同、年度有重疊，金額最接近的 4 位。 */
function similarTo(d: Omit<ArtistDetail, "similar">, list: ArtistSummary[]): ArtistSummary[] {
  const main = d.grants[0]?.program;
  const years = new Set(d.years);
  return list
    .filter((o) => o.id !== d.id && o.programs.includes(main) && o.years.some((y) => years.has(y)))
    .sort((x, y) => Math.abs(x.total - d.total) - Math.abs(y.total - d.total))
    .slice(0, 4);
}

export function getArtist(id: string): ArtistDetail | null {
  const { details, list } = build();
  const d = details.get(id);
  return d ? { ...d, similar: similarTo(d, list) } : null;
}
