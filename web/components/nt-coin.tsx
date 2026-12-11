import { useId } from "react";

// 新臺幣硬幣的示意插圖（50、10、5、1 元）。
// 刻意不畫肖像與真幣的細部圖案，只保留顏色、大小比例（28 : 26 : 22 : 20mm）、齒邊與面額，
// 讓人一看就知道是哪個硬幣，但不會被當成真幣的圖像。

export type Coin = 50 | 10 | 5 | 1;

const STYLE = {
  50: { size: 120, light: "#fff3c4", mid: "#e2b955", dark: "#94701f", ink: "#5e440c", reeded: true },
  5: { size: 94, light: "#f7f9fa", mid: "#c3cad0", dark: "#7b848c", ink: "#4d555c", reeded: true },
  10: { size: 112, light: "#f7f9fa", mid: "#c3cad0", dark: "#7b848c", ink: "#4d555c", reeded: true },
  1: { size: 86, light: "#fff0bf", mid: "#d9ad52", dark: "#8f6a22", ink: "#6b4c12", reeded: false },
} as const;

export function NtCoin({ value, scale = 1 }: { value: Coin; scale?: number }) {
  const s = STYLE[value];
  const px = s.size * scale;
  const id = useId();
  return (
    <svg width={px} height={px} viewBox="0 0 100 100" aria-label={`新臺幣 ${value} 元硬幣`} role="img">
      <defs>
        <radialGradient id={`${id}-face`} cx="35%" cy="30%" r="75%">
          <stop offset="0" stopColor={s.light} />
          <stop offset="0.45" stopColor={s.mid} />
          <stop offset="1" stopColor={s.dark} />
        </radialGradient>
      </defs>
      <circle cx="50" cy="50" r="49" fill={s.dark} />
      {/* 齒邊 */}
      {s.reeded && <circle cx="50" cy="50" r="47.5" fill="none" stroke={s.light} strokeWidth="3" strokeDasharray="1.2 1.2" opacity="0.7" />}
      <circle cx="50" cy="50" r="45" fill={`url(#${id}-face)`} />
      <circle cx="50" cy="50" r="38" fill="none" stroke={s.ink} strokeWidth="1.2" opacity="0.35" />
      <text
        x="50"
        y={value >= 10 ? 56 : 58}
        textAnchor="middle"
        fontSize={value >= 10 ? 34 : 40}
        fontWeight="900"
        fill={s.ink}
        style={{ fontFamily: "var(--font-sans), sans-serif" }}
      >
        {value}
      </text>
      <text x="50" y="75" textAnchor="middle" fontSize="12" fontWeight="700" fill={s.ink} style={{ fontFamily: "var(--font-sans), sans-serif" }}>
        元
      </text>
    </svg>
  );
}

NtCoin.size = (value: Coin) => STYLE[value].size;
