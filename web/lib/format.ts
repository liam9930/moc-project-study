// 數字與文字的格式。server 和 client 都會用到。

/** 每人分攤：小於 0.01 元時多顯示一位，避免全部變成 0.00。 */
export function formatPerPerson(v: number): string {
  if (v >= 0.01) return v.toFixed(2);
  return v.toFixed(3);
}

/** 金額：一萬以上用「萬」，一億以上用「億」。 */
export function formatAmount(v: number): string {
  if (v >= 1e8) return `${(v / 1e8).toFixed(1)} 億`;
  if (v >= 1e4) return `${(v / 1e4).toLocaleString("zh-TW", { maximumFractionDigits: 1 })} 萬`;
  return v.toLocaleString("zh-TW");
}

export function formatYears(years: number[]): string {
  if (years.length === 0) return "";
  const a = years[0];
  const b = years[years.length - 1];
  return a === b ? `${a} 年` : `${a}–${b} 年`;
}

/** 補助類型去掉「製作發行-」前綴與「（季報表）」等來源註記，讓標籤短一點。 */
export function shortProgram(p: string): string {
  return p.replace(/^製作發行-/, "").replace(/（(季報表|補助明細表)）$/, "");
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
