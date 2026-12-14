// 前端（client）會拿到的資料形狀。只放列表需要的欄位，明細留在藝人頁 build 時產生。
import type { FunderKey } from "./constants";

/** 某位藝人在某個單位、某一年拿到的補助合計。 */
export type Cell = {
  funder: FunderKey;
  /** 民國年 */
  year: number;
  amount: number;
  count: number;
  programs: string[];
  /** 這一格裡有作品名稱的補助的作品 */
  work: string | null;
};

export type ArtistSummary = {
  id: string;
  name: string;
  /** 網站上各單位補助的總額（元） */
  total: number;
  /** 有拿到補助的年度（民國），由小到大 */
  years: number[];
  /** 最新一筆有作品名稱的補助的作品 */
  work: string | null;
  /** 入圍過金曲或金音 */
  nominated: boolean;
  /** 得過金曲或金音 */
  won: boolean;
  /** 依單位、年度拆開的金額 */
  cells: Cell[];
};

/** 某單位某一年的補助概況。 */
export type YearStat = {
  /** 民國年 */
  year: number;
  /** 西元年 */
  ad: number;
  total: number;
  grantCount: number;
  /** 對得到藝人的部分（元） */
  matched: number;
  artistCount: number;
  /** 對不到藝人的部分，依補助類型，金額（元）由大到小 */
  other: { program: string; amount: number }[];
  /** 全部補助依補助類型，金額（元）由大到小 */
  programs: { program: string; amount: number }[];
};

export type FunderStat = {
  key: FunderKey;
  name: string;
  full: string;
  subject: string;
  total: number;
  matched: number;
  artistCount: number;
  years: YearStat[];
};

/** 沒有對到特定藝人的補助，歌單牆下方「其他受補助者」用。 */
export type OtherGrant = {
  funder: FunderKey;
  year: number;
  applicant: string;
  program: string;
  caseName: string;
  amount: number;
};

export type SiteStats = {
  firstYear: number;
  lastYear: number;
  funders: FunderStat[];
};

export type GrantRow = {
  funder: string;
  year: number;
  program: string;
  amount: number;
  applicant: string;
  caseName: string;
  work: string;
  announcement: string;
  publishDate: string;
};

export type Nomination = {
  award: string;
  year: number;
  winner: boolean;
  category: string;
  work: string;
};

export type Show = {
  start: string;
  city: string;
  venue: string;
  title: string;
  url: string;
};

export type OtherFunding = { funder: string; amount: number; count: number };

export type ArtistDetail = ArtistSummary & {
  grants: GrantRow[];
  nominations: Nomination[];
  shows: Show[];
  otherFunding: OtherFunding[];
  similar: ArtistSummary[];
};

/** 地圖上的位置：已經投影到現場地圖 SVG（viewBox 0 0 340 640）的座標。 */
export type MapPoint = { x: number; y: number };

/** 售票場館（venues.json 有座標的），現場地圖的底圖用。 */
export type MapVenue = MapPoint & { name: string; city: string };

/** 近期演出：同一場（同一個網址）的受補助藝人合在一起。 */
export type UpcomingShow = Show & {
  artists: { id: string; name: string; total: number }[];
  /** 場館在地圖上的位置；場館還沒有座標就沒有 */
  at: MapPoint | null;
};

/** 「我的」頁用的精簡藝人資料。 */
export type ArtistLite = { id: string; name: string; work: string | null; total: number };
