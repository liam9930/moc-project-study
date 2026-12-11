// 換算用的常數。改這裡，全站的數字一起變。

/** 全國人口（約數）。正式版改用內政部戶政司的年底人口。 */
export const POPULATION = 23_300_000;

/** 只算這個單位的補助。 */
export const FUNDER = "文化部影視及流行音樂產業局";
export const FUNDER_SHORT = "影視局";

/** 資料涵蓋的年度（民國）。 */
export const FIRST_YEAR = 107;
export const LAST_YEAR = 115;
export const YEAR_COUNT = LAST_YEAR - FIRST_YEAR + 1;

/** 開場輪流展示幾位藝人：取最新年度補助金額最高的前幾位。 */
export const FEATURED_COUNT = 3;

/** 民國年 → 西元年 */
export const toAD = (rocYear: number) => rocYear + 1911;

export const REPO_URL = "https://github.com/liam9930/moc-project-study";
export const ISSUE_URL = `${REPO_URL}/issues/new`;
