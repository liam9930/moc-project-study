// 藝人圖片：還沒有可用的照片授權，先依名字自動配色。
// 同一個名字永遠得到同一張圖：從 8 組夜空色挑一組，月亮位置也跟著名字變。

// 暗的那一端都落在開場的藍紫夜色裡，亮的那一端各自不同，接在頁面上才不會一塊酒紅一塊黑。
const SKY: [string, string][] = [
  ["#8a80d0", "#1f1a5a"],
  ["#ff8a5c", "#34195e"],
  ["#3fb5c9", "#172a5c"],
  ["#ffc46b", "#3a2160"],
  ["#e86ab8", "#2c1760"],
  ["#7d68d8", "#15103f"],
  ["#5fd0a8", "#15305a"],
  ["#f07a6a", "#311a5c"],
];

function hash(s: string): number {
  let h = 2166136261;
  for (const c of s) {
    h ^= c.codePointAt(0)!;
    h = Math.imul(h, 16777619) >>> 0;
  }
  return h;
}

/** 名字對應的夜空色（兩色，由亮到暗）。 */
export function artColors(name: string): [string, string] {
  return SKY[hash(name) % SKY.length];
}

/** 月亮的位置（百分比），同一個名字永遠一樣。 */
export function artMoon(name: string): { x: number; y: number } {
  const h = hash(name);
  return { x: 18 + ((h >>> 4) % 64), y: 14 + ((h >>> 10) % 34) };
}

/** 只有夜空的漸層，月亮另外畫（才能單獨動）。 */
export function artSky(name: string): string {
  const [a, b] = artColors(name);
  return `linear-gradient(165deg, ${a} 0%, ${b} 78%, #0e0a24 100%)`;
}

/** 名字對應的 CSS background（夜空＋月亮），給不需要動的大圖用。 */
export function artBackground(name: string): string {
  const { x, y } = artMoon(name);
  return (
    `radial-gradient(circle at ${x}% ${y}%, #fff4dc 0, #ffd9a8 9%, rgba(255,200,150,.28) 15%, transparent 30%), ` + artSky(name)
  );
}

/** 圖上淡淡壓的字：名字的第一個字，英文轉大寫。 */
export function artGlyph(name: string): string {
  return [...name.trim()][0]?.toUpperCase() ?? "";
}
