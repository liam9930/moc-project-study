// 樂團圖片：還沒有可用的照片授權，先依名字自動配色。
// 同一個名字永遠得到同一張圖：從 8 組夜空色挑一組，月亮位置也跟著名字變。

const SKY: [string, string][] = [
  ["#8a7fc9", "#16224f"],
  ["#ff8a5c", "#3a1446"],
  ["#3fb5c9", "#142a46"],
  ["#ffc46b", "#4a1e2e"],
  ["#e86ab8", "#2a1446"],
  ["#6d4bd8", "#0f0a24"],
  ["#5fd0a8", "#13324a"],
  ["#f07a6a", "#2b1236"],
];

function hash(s: string): number {
  let h = 2166136261;
  for (const c of s) {
    h ^= c.codePointAt(0)!;
    h = Math.imul(h, 16777619) >>> 0;
  }
  return h;
}

/** 名字對應的 CSS background。 */
export function artBackground(name: string): string {
  const h = hash(name);
  const [a, b] = SKY[h % SKY.length];
  const mx = 18 + ((h >>> 4) % 64);
  const my = 14 + ((h >>> 10) % 34);
  return (
    `radial-gradient(circle at ${mx}% ${my}%, #fff4dc 0, #ffd9a8 9%, rgba(255,200,150,.28) 15%, transparent 30%), ` +
    `linear-gradient(165deg, ${a} 0%, ${b} 78%, #07050a 100%)`
  );
}

/** 圖上淡淡壓的字：名字的第一個字，英文轉大寫。 */
export function artGlyph(name: string): string {
  return [...name.trim()][0]?.toUpperCase() ?? "";
}
