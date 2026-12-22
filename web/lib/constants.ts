// 全站共用的設定。改這裡，全站一起變。

/** 網站上可以切換的補助單位。key 用在網址（?funder=hakka）。 */
export const FUNDERS = [
  { key: "moc", name: "影視局", full: "文化部影視及流行音樂產業局", subject: "流行音樂" },
  { key: "hakka", name: "客委會", full: "客家委員會", subject: "音樂" },
  { key: "cip", name: "原民會", full: "原住民族委員會", subject: "音樂" },
  { key: "tcnews", name: "臺中市新聞局", full: "臺中市政府新聞局", subject: "流行音樂" },
  { key: "ncaf", name: "國藝會", full: "國家文化藝術基金會", subject: "音樂" },
] as const;

export type FunderKey = (typeof FUNDERS)[number]["key"];
/** 網址與畫面上「全部單位」用的 key */
export const ALL = "all";
export type FunderChoice = FunderKey | typeof ALL;

export const DEFAULT_FUNDER: FunderKey = "moc";

export function funderInfo(key: FunderKey) {
  return FUNDERS.find((f) => f.key === key)!;
}

/** 資料涵蓋的年度（民國）。各單位只取這個範圍。 */
export const FIRST_YEAR = 107;
export const LAST_YEAR = 115;
export const YEAR_COUNT = LAST_YEAR - FIRST_YEAR + 1;


/** 民國年 → 西元年 */
export const toAD = (rocYear: number) => rocYear + 1911;

/**
 * 換算「平均每人出了多少」用的人口：內政部戶籍人口，2024 年底約 2,340 萬人。
 * 稅金不是專款專用，這只是按人口比例換算，讓金額比較好想像。
 */
export const POPULATION = 23_400_000;

/**
 * 「你的那一份」用的全國賦稅收入：財政部公布 2025 年（民國 114 年）全國賦稅收入實徵淨額約 3 兆 7,879 億元（含遞延入帳）。
 * 出處：財政部新聞稿〈全國賦稅收入統計〉115 年 2 月 11 日發布，「修正後 114 年全年實徵淨額為 3 兆 7,879 億元」
 * （https://service.mof.gov.tw/public/Data/statistic/news/11501/11501本文及附表.pdf）；財政部統計處〈114 年稅收徵起情形分析〉同數。
 * 1 月公布的初步統計是 3 兆 7,515 億元，還沒算 115 年 1 月上旬才入帳的稅款，不要用。
 * 你繳的稅 × 該年音樂補助 ÷ 全國稅收，就是你那一份裡流進音樂的錢；輸入平均稅負（稅收 ÷ 人口）時，會等於「平均每人」的數字。
 */
export const TAX_REVENUE = { year: 2025, amount: 3_787_900_000_000 } as const;

export const SITE_NAME = "臺灣稅金歌單";

export const REPO_URL = "https://github.com/liam9930/moc-project-study";
/** 回報錯誤：先選範本（.github/ISSUE_TEMPLATE/）。 */
export const ISSUE_URL = `${REPO_URL}/issues/new/choose`;

/** 直接開某個範本，fields 用範本欄位的 id 預先填好，例如 issueUrl("artist.yml", { artist: "淺堤" })。 */
export function issueUrl(template: string, fields: Record<string, string> = {}): string {
  const q = new URLSearchParams({ template, ...fields });
  return `${REPO_URL}/issues/new?${q}`;
}
