// build 時讀 repo 的 site/data/*.json（由 scripts/build_site_data.py 產生），
// 整理成網站要用的形狀。只在 server（build）執行，不會送到瀏覽器。
import "server-only";
import { createHash } from "node:crypto";
import { readFileSync } from "node:fs";
import path from "node:path";
import { FIRST_YEAR, FUNDERS, LAST_YEAR, toAD, type FunderKey } from "./constants";
import type {
  ArtistDetail,
  ArtistLite,
  ArtistSummary,
  Cell,
  FunderStat,
  GrantRow,
  MapPoint,
  MapVenue,
  Nomination,
  OtherFunding,
  OtherGrant,
  OtherList,
  OtherRecipient,
  RiverArtist,
  RiverFunder,
  RiverYear,
  Show,
  SiteStats,
  UpcomingShow,
  YearStat,
} from "./types";

const DATA_DIR = path.join(process.cwd(), "..", "site", "data");

type RawGrant = {
  year: number | null;
  funder: string;
  program: string;
  applicant: string;
  case: string;
  amount: number;
  work: string;
  announcement: string;
  publishDate: string;
};
type RawArtist = { name: string; spotify?: { album: string; name: string; grants: number[] }; grants: number[]; shows: Show[]; nominees?: number[]; memberNoms?: (Nomination & { member: string })[] };
type RawNominee = { name: string; noms: Nomination[] };

function readJson<T>(name: string): T {
  return JSON.parse(readFileSync(path.join(DATA_DIR, name), "utf8")) as T;
}

/** 藝人網址用的固定 id：名稱的雜湊，名稱不變 id 就不變。 */
export function artistId(name: string): string {
  return createHash("sha1").update(name).digest("hex").slice(0, 10);
}

const KEY_BY_NAME = new Map<string, FunderKey>(FUNDERS.map((f) => [f.full, f.key]));
const SHORT_BY_NAME = new Map<string, string>(FUNDERS.map((f) => [f.full, f.name]));

/** 這筆補助在網站的範圍內嗎：是可切換的單位，而且在年度範圍內。 */
function scopeKey(g: RawGrant): FunderKey | null {
  const k = KEY_BY_NAME.get(g.funder);
  return k && g.year !== null && g.year >= FIRST_YEAR && g.year <= LAST_YEAR ? k : null;
}

type Detail = Omit<ArtistDetail, "similar">;
type Built = { stats: SiteStats; list: ArtistSummary[]; others: OtherGrant[]; details: Map<string, Detail> };

let cache: Built | null = null;

function build(): Built {
  if (cache) return cache;
  const grants = readJson<RawGrant[]>("grants.json");
  const artists = readJson<RawArtist[]>("artists.json");
  const nominees = readJson<{ nominees: RawNominee[] }>("awards.json").nominees;

  // 有對到藝人的補助（grants.json 的索引），用來算「對不到藝人」的部分
  const matched = new Set<number>();
  const details = new Map<string, Detail>();

  for (const a of artists) {
    const own = a.grants.map((i) => ({ i, g: grants[i], k: scopeKey(grants[i]) }));
    const scoped = own
      .filter((x) => x.k)
      .sort((x, y) => (y.g.year ?? 0) - (x.g.year ?? 0) || y.g.amount - x.g.amount);
    if (scoped.length === 0) continue;
    scoped.forEach((x) => matched.add(x.i));

    const cells = new Map<string, Cell>();
    for (const { g, k } of scoped) {
      const key = `${k}-${g.year}`;
      const c = cells.get(key) ?? { funder: k!, year: g.year!, amount: 0, count: 0, programs: [], work: null };
      c.amount += g.amount;
      c.count += 1;
      if (!c.programs.includes(g.program)) c.programs.push(g.program);
      if (!c.work && g.work) c.work = g.work;
      cells.set(key, c);
    }

    // 藝人自己的入圍，加上團員以這個樂團的作品得的個人獎
    const noms = [...(a.nominees ?? []).flatMap((i) => nominees[i]?.noms ?? []), ...(a.memberNoms ?? [])].sort((x, y) => y.year - x.year);

    // 網站範圍以外的單位（國藝會、文化部其他司處、地方文化局……）
    const other = new Map<string, OtherFunding>();
    for (const { g } of own.filter((x) => !x.k && !KEY_BY_NAME.has(x.g.funder))) {
      const o = other.get(g.funder) ?? { funder: g.funder, amount: 0, count: 0 };
      o.amount += g.amount;
      o.count += 1;
      other.set(g.funder, o);
    }

    const id = artistId(a.name);
    // 撞號會讓兩位藝人共用一頁；scripts/check_site_data.py 部署前也查過，這裡是 build 的最後一道
    const dup = details.get(id);
    if (dup) throw new Error(`音樂人網址 id ${id} 重複：「${dup.name}」與「${a.name}」`);
    details.set(id, {
      id,
      name: a.name,
      total: scoped.reduce((s, x) => s + x.g.amount, 0),
      years: [...new Set(scoped.map((x) => x.g.year!))].sort((x, y) => x - y),
      work: scoped.find((x) => x.g.work)?.g.work || null,
      nominated: noms.length > 0,
      won: noms.some((n) => n.winner),
      cells: [...cells.values()],
      album: a.spotify ? { id: a.spotify.album, name: a.spotify.name, year: toAD(grants[a.spotify.grants[0]].year!) } : null,
      grants: scoped.map(
        ({ g }): GrantRow => ({
          funder: SHORT_BY_NAME.get(g.funder) ?? g.funder,
          year: g.year!,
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

  const others: OtherGrant[] = [];
  const funders: FunderStat[] = FUNDERS.map((f) => {
    const years: YearStat[] = [];
    for (let y = FIRST_YEAR; y <= LAST_YEAR; y++) {
      let total = 0;
      let matchedTotal = 0;
      let grantCount = 0;
      const other = new Map<string, number>();
      const programs = new Map<string, number>();
      grants.forEach((g, i) => {
        if (scopeKey(g) !== f.key || g.year !== y) return;
        total += g.amount;
        grantCount += 1;
        programs.set(g.program, (programs.get(g.program) ?? 0) + g.amount);
        if (matched.has(i)) {
          matchedTotal += g.amount;
        } else {
          other.set(g.program, (other.get(g.program) ?? 0) + g.amount);
          others.push({ funder: f.key, year: y, applicant: g.applicant, program: g.program, caseName: g.case, amount: g.amount });
        }
      });
      years.push({
        year: y,
        ad: toAD(y),
        total,
        grantCount,
        matched: matchedTotal,
        artistCount: list.filter((a) => a.cells.some((c) => c.funder === f.key && c.year === y)).length,
        other: [...other.entries()].sort((a, b) => b[1] - a[1]).map(([program, amount]) => ({ program, amount })),
        programs: [...programs.entries()].sort((a, b) => b[1] - a[1]).map(([program, amount]) => ({ program, amount })),
      });
    }
    return {
      key: f.key,
      name: f.name,
      full: f.full,
      subject: f.subject,
      total: years.reduce((s, y) => s + y.total, 0),
      matched: years.reduce((s, y) => s + y.matched, 0),
      artistCount: list.filter((a) => a.cells.some((c) => c.funder === f.key)).length,
      years,
    };
  });

  cache = { stats: { firstYear: FIRST_YEAR, lastYear: LAST_YEAR, funders }, list, others, details };
  return cache;
}

function toSummary(d: Detail): ArtistSummary {
  const { id, name, total, years, work, nominated, won, cells } = d;
  return { id, name, total, years, work, nominated, won, cells };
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

/** 「其他受補助者」預設最多列幾位申請者、每位最多列幾個案名（控制頁面大小）。 */
const OTHER_APPLICANTS = 40;
const OTHER_CASES = 6;

/** 沒對到藝人的補助，依申請者合計，金額大的在前。 */
export function groupOthers(
  rows: { applicant: string; program: string; caseName: string; amount: number }[],
  maxApplicants = OTHER_APPLICANTS,
  maxCases = OTHER_CASES,
): OtherList {
  const by = new Map<string, { amount: number; count: number; programs: Set<string>; cases: { name: string; amount: number }[] }>();
  for (const r of rows) {
    const key = r.applicant || "（未列申請者）";
    const e = by.get(key) ?? { amount: 0, count: 0, programs: new Set<string>(), cases: [] };
    e.amount += r.amount;
    e.count += 1;
    e.programs.add(r.program);
    e.cases.push({ name: r.caseName, amount: r.amount });
    by.set(key, e);
  }
  const all = [...by.entries()].sort((a, b) => b[1].amount - a[1].amount);
  const list: OtherRecipient[] = all.slice(0, maxApplicants).map(([applicant, e]) => ({
    applicant,
    amount: e.amount,
    count: e.count,
    programs: [...e.programs],
    cases: e.cases.sort((a, b) => b.amount - a.amount).slice(0, maxCases),
  }));
  const rest = all.slice(maxApplicants);
  return { list, restApplicants: rest.length, restAmount: rest.reduce((s, [, e]) => s + e.amount, 0) };
}

/** 帳本用：每個單位、每一年的「其他受補助者」，key 是 `${funder}-${year}`。 */
export function getOthersByFunderYear(): Record<string, OtherList> {
  const groups = new Map<string, OtherGrant[]>();
  for (const g of getOtherGrants()) {
    const k = `${g.funder}-${g.year}`;
    const list = groups.get(k);
    if (list) list.push(g);
    else groups.set(k, [g]);
  }
  return Object.fromEntries([...groups].map(([k, rows]) => [k, groupOthers(rows)]));
}

export function getArtistIds(): string[] {
  return [...build().details.keys()];
}

/** 相似的藝人：主要補助類型相同、年度有重疊，金額最接近的 4 位。 */
function similarTo(d: Detail, list: ArtistSummary[]): ArtistSummary[] {
  const main = d.grants[0]?.program;
  const years = new Set(d.years);
  return list
    .filter((o) => o.id !== d.id && o.cells.some((c) => c.programs.includes(main) && years.has(c.year)))
    .sort((x, y) => Math.abs(x.total - d.total) - Math.abs(y.total - d.total))
    .slice(0, 4);
}

export function getArtist(id: string): ArtistDetail | null {
  const { details, list } = build();
  const d = details.get(id);
  return d ? { ...d, similar: similarTo(d, list) } : null;
}

export function getArtistLite(): ArtistLite[] {
  return build().list.map(({ id, name, work, total }) => ({ id, name, work, total }));
}

/** build 當下的臺北時間，格式和演出的 start 相同（YYYY-MM-DD HH:mm），可以直接比字串。 */
export function buildTime(): string {
  return new Intl.DateTimeFormat("sv-SE", {
    timeZone: "Asia/Taipei",
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
    hour: "2-digit",
    minute: "2-digit",
    hour12: false,
  })
    .format(new Date())
    .slice(0, 16);
}

/**
 * build 之後的演出，依時間排序。同一場（同一個網址）掛在好幾位藝人底下時合成一筆；
 * 名稱互相包含的（同一組藝人的兩種寫法，例如「體熊專科」和「體熊專科。Major in Body Bear」）只留短的。
 */
/**
 * 經緯度投影到現場地圖的座標（viewBox 0 0 340 640，和 live-map 的臺灣輪廓同一套）。
 * 臺灣範圍小，用等距圓柱投影、經度乘 cos(緯度) ≈ 0.91 就夠了。
 */
function project(lat: number, lng: number): MapPoint {
  const k = 180;
  return { x: Math.round((lng - 119.95) * 0.91 * k * 10) / 10, y: Math.round((25.4 - lat) * k * 10) / 10 };
}

let venueCache: MapVenue[] | null = null;
/** 有座標的售票場館（site/data/venues.json，由 build_site_data.py 從 venues.json 產生）。 */
export function getMapVenues(): MapVenue[] {
  venueCache ??= readJson<{ name: string; city: string; lat: number; lng: number }[]>("venues.json").map((v) => ({
    name: v.name,
    city: v.city,
    ...project(v.lat, v.lng),
  }));
  return venueCache;
}

export function getUpcomingShows(): UpcomingShow[] {
  const now = buildTime();
  const at = new Map(getMapVenues().map((v) => [v.name, { x: v.x, y: v.y }]));
  const byUrl = new Map<string, UpcomingShow>();
  for (const d of build().details.values()) {
    for (const s of d.shows) {
      if (s.start < now) continue;
      const u = byUrl.get(s.url) ?? { ...s, artists: [], at: at.get(s.venue) ?? null };
      u.artists.push({ id: d.id, name: d.name, total: d.total, years: d.years });
      byUrl.set(s.url, u);
    }
  }
  return [...byUrl.values()]
    .map((u) => {
      const sorted = [...u.artists].sort((a, b) => a.name.length - b.name.length);
      const kept = sorted.filter((a, i) => !sorted.slice(0, i).some((b) => a.name.includes(b.name)));
      return { ...u, artists: kept.sort((a, b) => b.total - a.total) };
    })
    .sort((a, b) => a.start.localeCompare(b.start));
}

// ---- 稅金之河 ----

/** 稅金之河的單位分組：四個中央單位各自一條，文化部其他司處合成「文化部本部」（影視局也隸屬文化部，但流行音樂補助主要由它發，所以單獨一條），其餘（地方政府、傳藝中心）合成一條。 */
export const RIVER_FUNDERS = ["影視局", "客委會", "國藝會", "文化部本部", "地方政府與其他", "原民會"] as const;
const RIVER_GROUP: Record<string, (typeof RIVER_FUNDERS)[number]> = {
  文化部影視及流行音樂產業局: "影視局",
  客家委員會: "客委會",
  國家文化藝術基金會: "國藝會",
  原住民族委員會: "原民會",
};
const riverGroup = (funder: string) => RIVER_GROUP[funder] ?? (funder.startsWith("文化部") ? "文化部本部" : "地方政府與其他");

/** 2018 年起逐年列，之前的資料少（只有國藝會、客委會與少數地方政府），合成一段。 */
const RIVER_FIRST_YEAR = 2018;

/**
 * 稅金之河各年度的資料：grants.json 全部單位、全部年度（排除網站上重複列出的案子）。
 * 和網站其他頁不同，這裡不限 FUNDERS 與 FIRST_YEAR–LAST_YEAR 的範圍，要呈現補助的全貌。
 */
let riverCache: RiverYear[] | null = null;

export function getRiver(): RiverYear[] {
  // 稅金之河與我的頁都用到；grants.json 很大，只解析一次
  return (riverCache ??= buildRiver());
}

function buildRiver(): RiverYear[] {
  type G = { adYear: number | null; funder: string; artist: string; amount: number; flags: string; applicant: string; program: string; case: string };
  const grants = readJson<G[]>("grants.json").filter((g) => g.adYear && !g.flags.includes("網站重複列"));
  const pages = new Set(getArtistIds());
  const link = (name: string): RiverArtist["id"] => (pages.has(artistId(name)) ? artistId(name) : null);
  const top = (m: Map<string, number>, n: number): RiverArtist[] =>
    [...m.entries()]
      .sort((a, b) => b[1] - a[1])
      .slice(0, n)
      .map(([name, amount]) => ({ name, id: link(name), amount }));

  const groups = new Map<string, G[]>();
  const add = (k: string, g: G) => {
    const list = groups.get(k);
    if (list) list.push(g);
    else groups.set(k, [g]);
  };
  for (const g of grants) {
    add("all", g);
    add(g.adYear! >= RIVER_FIRST_YEAR ? String(g.adYear) : "pre", g);
  }
  const years = [...groups.keys()].filter((k) => k !== "all" && k !== "pre").sort((a, b) => b.localeCompare(a));
  const keys = ["all", ...years, ...(groups.has("pre") ? ["pre"] : [])];

  return keys.map((key) => {
    const rows = groups.get(key)!;
    const funders: RiverFunder[] = RIVER_FUNDERS.map((name) => {
      const own = rows.filter((g) => riverGroup(g.funder) === name);
      const byArtist = new Map<string, number>();
      for (const g of own) if (g.artist) byArtist.set(g.artist, (byArtist.get(g.artist) ?? 0) + g.amount);
      return {
        name,
        total: own.reduce((s, g) => s + g.amount, 0),
        matched: [...byArtist.values()].reduce((s, v) => s + v, 0),
        top: top(byArtist, 5),
        pool: key === "all" ? top(new Map([...byArtist].filter(([n]) => link(n))), 20) : undefined,
        others: groupOthers(own.filter((g) => !g.artist).map((g) => ({ applicant: g.applicant, program: g.program, caseName: g.case, amount: g.amount })), 20, 4),
      };
    }).filter((f) => f.total > 0);
    const byArtist = new Map<string, number>();
    for (const g of rows) if (g.artist) byArtist.set(g.artist, (byArtist.get(g.artist) ?? 0) + g.amount);
    return {
      key,
      label: key === "all" ? "全部" : key === "pre" ? `${RIVER_FIRST_YEAR - 1} 以前` : key,
      span: key === "all" || key === "pre",
      funders,
      bands: top(byArtist, 6),
      artists: byArtist.size,
      from: Math.min(...rows.map((g) => g.adYear!)),
      to: Math.max(...rows.map((g) => g.adYear!)),
    };
  });
}
