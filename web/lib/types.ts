// 前端（client）會拿到的資料形狀。只放列表需要的欄位，明細留在藝人頁 build 時產生。

export type ArtistSummary = {
  id: string;
  name: string;
  /** 影視局補助總額（元） */
  total: number;
  /** 每人分攤（元）＝ total ÷ 人口 */
  perPerson: number;
  /** 有拿到補助的年度（民國），由小到大 */
  years: number[];
  /** 補助計畫類型（去重） */
  programs: string[];
  /** 最新一筆有作品名稱的補助的作品 */
  work: string | null;
  /** 入圍過金曲或金音 */
  nominated: boolean;
  /** 得過金曲或金音 */
  won: boolean;
  /** 各年度（民國）拿到的補助金額 */
  byYear: Record<number, number>;
  /** 各年度最新一筆有作品名稱的補助的作品 */
  workByYear: Record<number, string>;
  /** 補助筆數 */
  grantCount: number;
  /** 各年度的補助筆數 */
  grantsByYear: Record<number, number>;
};

/** 某一年的補助概況。 */
export type YearStat = {
  /** 民國年 */
  year: number;
  /** 西元年 */
  ad: number;
  total: number;
  /** 每人分攤（元） */
  perPerson: number;
  /** 對得到藝人的部分（元） */
  matched: number;
  /** 對得到藝人的部分，每人分攤（元） */
  matchedPerPerson: number;
  artistCount: number;
  /** 對不到藝人的部分，依補助類型，金額（元）由大到小 */
  other: { program: string; amount: number }[];
};

/** 沒有對到特定藝人的補助，歌單牆下方「其他受補助者」用。 */
export type OtherGrant = {
  year: number;
  applicant: string;
  program: string;
  caseName: string;
  amount: number;
};

export type SiteStats = {
  /** 影視局補助總額（元） */
  total: number;
  /** 每人每年分攤（元） */
  perPersonPerYear: number;
  /** 每人九年合計分攤（元） */
  perPersonAll: number;
  artistCount: number;
  firstYear: number;
  lastYear: number;
  /** 九年合計中，對得到藝人的部分（元） */
  matchedAll: number;
  /** 九年合計中，對得到藝人的部分，每人分攤（元） */
  matchedPerPersonAll: number;
  years: YearStat[];
};

export type GrantRow = {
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
