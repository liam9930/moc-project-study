// 數字與文字的格式。server 和 client 都會用到。
import { POPULATION } from "./constants";

/** 每人分攤：小於 0.01 元時多顯示一位，避免全部變成 0.00。 */
export function formatPerPerson(v: number): string {
  if (v >= 0.01) return v.toFixed(2);
  return v.toFixed(3);
}

/** 這筆錢按人口比例換算，平均每人出了多少元。 */
export function perPerson(amount: number): string {
  return formatPerPerson(amount / POPULATION);
}

/** 金額：一萬以上用「萬」，一億以上用「億」。 */
export function formatAmount(v: number): string {
  if (v >= 1e8) return `${(v / 1e8).toFixed(1)} 億`;
  if (v >= 1e4) return `${(v / 1e4).toLocaleString("zh-TW", { maximumFractionDigits: 1 })} 萬`;
  return v.toLocaleString("zh-TW");
}

/** 金額拆成數字與單位，給大字數字用：2.6 億 → { value: "2.6", unit: "億" }。 */
export function amountParts(v: number): { value: string; unit: string } {
  const [value, unit = ""] = formatAmount(v).split(" ");
  return { value, unit };
}

export function formatYears(years: number[]): string {
  if (years.length === 0) return "";
  const a = years[0];
  const b = years[years.length - 1];
  return a === b ? `${a} 年` : `${a}–${b} 年`;
}

/** 一場演出的受補助藝人獲得補助的年份：「2023 年」「2019–2026 年」，現場頁的票卡用。 */
export function showYears(artists: { years: number[] }[]) {
  return formatYears([...new Set(artists.flatMap((a) => a.years))].sort((a, b) => a - b).map((y) => y + 1911));
}

/** 補助類型去掉「製作發行-」前綴與「（季報表）」等來源註記，讓標籤短一點。 */
export function shortProgram(p: string): string {
  return p.replace(/^製作發行-/, "").replace(/（(季報表|補助明細表)）$/, "");
}

/**
 * 補助紀錄的標題。製作發行、本土語言專輯補助的是作品本身，寫作品名；
 * 行銷、巡演、品牌經紀、演出這些補助的是整套計畫，寫公告上的完整案名，才不會讓人以為錢全用在一張作品。
 */
export function grantTitle(g: { program: string; work: string; caseName: string }): string {
  const forWork = g.program.startsWith("製作發行-") || g.program === "本土語言專輯";
  return g.work && (forWork || !g.caseName) ? `《${g.work}》` : g.caseName;
}

/** 外部試聽：各平台的搜尋頁（還沒有精確的藝人連結）。 */
export function listenLinks(name: string) {
  const q = encodeURIComponent(name);
  return [
    { label: "Spotify", href: `https://open.spotify.com/search/${q}` },
    { label: "StreetVoice", href: `https://streetvoice.com/search/?q=${q}` },
    { label: "YouTube", href: `https://www.youtube.com/results?search_query=${q}` },
  ];
}

const WEEKDAYS = ["週日", "週一", "週二", "週三", "週四", "週五", "週六"];

/** 演出時間（YYYY-MM-DD HH:mm）拆成票根上要的字。不經過時區換算，資料本身就是臺北時間。 */
export function showDate(start: string) {
  const [y, m, d] = start.slice(0, 10).split("-").map(Number);
  return {
    md: `${m}.${String(d).padStart(2, "0")}`,
    weekday: WEEKDAYS[new Date(Date.UTC(y, m - 1, d)).getUTCDay()],
    time: start.slice(11, 16),
    month: `${y} 年 ${m} 月`,
  };
}

/** 城市名去掉「市」「縣」，篩選鈕短一點。 */
export function shortCity(city: string): string {
  return city.replace(/[市縣]$/, "");
}
