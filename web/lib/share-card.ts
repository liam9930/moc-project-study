// 稅金歌單的分享圖卡：1080×1920 直式，給限時動態、聊天室用。在瀏覽器裡用 canvas 畫，因為歌單只存在讀者自己的瀏覽器。
// 版面延續「我的」頁的分享預覽：極光夜空、月亮與光帶、聽了幾組，加上前幾組的名字與作品。不放金額，主角是音樂。
import { artColors, artGlyph, artMoon } from "./art";

const W = 1080;
const H = 1920;

type CardArtist = { name: string; work: string | null };

/** 字型名稱放在 CSS 變數裡（例如 --font-noto-serif，見 globals.css 與 next/font），canvas 要用真正的名稱。 */
function family(variable: string, fallback: string): string {
  const v = getComputedStyle(document.documentElement).getPropertyValue(variable).trim();
  return v || fallback;
}

/** 字太長就截斷加「⋯」。 */
function fit(ctx: CanvasRenderingContext2D, text: string, max: number): string {
  if (ctx.measureText(text).width <= max) return text;
  const chars = [...text];
  while (chars.length && ctx.measureText(chars.join("") + "⋯").width > max) chars.pop();
  return chars.join("") + "⋯";
}

/** 依名字配色的小圖（和 components/band-art.tsx 一樣：夜空漸層、月亮、名字首字）。 */
function drawArt(ctx: CanvasRenderingContext2D, name: string, x: number, y: number, size: number, serif: string) {
  const [light, dark] = artColors(name);
  const moon = artMoon(name);
  ctx.save();
  ctx.beginPath();
  ctx.roundRect(x, y, size, size, size * 0.24);
  ctx.clip();
  const sky = ctx.createLinearGradient(x, y, x + size * 0.3, y + size);
  sky.addColorStop(0, light);
  sky.addColorStop(0.78, dark);
  sky.addColorStop(1, "#0e0a24");
  ctx.fillStyle = sky;
  ctx.fillRect(x, y, size, size);
  const mx = x + (moon.x / 100) * size;
  const my = y + (moon.y / 100) * size;
  const glow = ctx.createRadialGradient(mx, my, 0, mx, my, size * 0.3);
  glow.addColorStop(0, "#fff4dc");
  glow.addColorStop(0.45, "#ffd9a8");
  glow.addColorStop(1, "rgba(255,200,150,0)");
  ctx.fillStyle = glow;
  ctx.fillRect(x, y, size, size);
  ctx.fillStyle = "rgba(255,255,255,.25)";
  ctx.font = `900 ${size * 0.8}px ${serif}`;
  ctx.textAlign = "right";
  ctx.textBaseline = "alphabetic";
  ctx.fillText(artGlyph(name), x + size * 1.02, y + size * 1.08);
  ctx.restore();
}

/** 背景：極光夜空、月亮與三道光帶（components/aurora.tsx 的線，放大到圖卡寬度）。 */
function drawSky(ctx: CanvasRenderingContext2D) {
  const bg = ctx.createLinearGradient(0, 0, 0, H);
  bg.addColorStop(0, "#8a7fc9");
  bg.addColorStop(0.18, "#3c4f9a");
  bg.addColorStop(0.36, "#16224f");
  bg.addColorStop(0.56, "#0e0a24");
  bg.addColorStop(1, "#0e0a24");
  ctx.fillStyle = bg;
  ctx.fillRect(0, 0, W, H);

  ctx.save();
  ctx.shadowColor = "rgba(255,214,170,.5)";
  ctx.shadowBlur = 160;
  const moon = ctx.createRadialGradient(770, 300, 0, 800, 330, 130);
  moon.addColorStop(0, "#fff8e6");
  moon.addColorStop(0.6, "#ffd9a8");
  moon.addColorStop(1, "#f5a87a");
  ctx.fillStyle = moon;
  ctx.beginPath();
  ctx.arc(800, 330, 120, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();

  const sx = W / 460;
  const sy = 1.6;
  const top = 380;
  const bands: [string, number, number, number[]][] = [
    ["#ff8a5c", 6, 0.9, [-10, 120, 70, 30, 150, 190, 240, 100, 330, 10, 380, 20, 470, 90]],
    ["#c08bff", 5, 0.8, [-10, 138, 80, 50, 160, 200, 250, 116, 340, 32, 380, 40, 470, 110]],
    ["#e9d6ff", 3, 0.5, [-10, 156, 90, 70, 170, 210, 260, 134, 350, 58, 380, 60, 470, 132]],
  ];
  for (const [color, width, alpha, p] of bands) {
    const X = (i: number) => p[i] * sx;
    const Y = (i: number) => top + p[i] * sy;
    ctx.beginPath();
    ctx.moveTo(X(0), Y(1));
    ctx.bezierCurveTo(X(2), Y(3), X(4), Y(5), X(6), Y(7));
    ctx.bezierCurveTo(X(8), Y(9), X(10), Y(11), X(12), Y(13));
    ctx.strokeStyle = color;
    ctx.globalAlpha = alpha;
    ctx.lineWidth = width;
    ctx.stroke();
    ctx.globalAlpha = 1;
  }
}

/** 畫出圖卡，回傳 PNG。 */
export async function drawShareCard({
  artists,
  year,
  siteName,
  siteUrl,
}: {
  artists: CardArtist[];
  year: number;
  siteName: string;
  /** 圖卡底下顯示的網址（不含 https://） */
  siteUrl: string;
}): Promise<Blob> {
  const serif = family("--font-noto-serif", "serif");
  const sans = family("--font-sans", "sans-serif");
  const display = family("--font-anton", "sans-serif");
  const en = family("--font-inter", "sans-serif");
  const shown = artists.slice(0, 5);
  const rest = artists.length - shown.length;
  const lead = `我的 ${year} 稅金歌單，至今聽了`;
  const more = rest > 0 ? `⋯⋯還有 ${rest} 組` : "";
  const cta = "你也來聽聽 →";

  // canvas 不會自己去下載字型，先把要用到的字載好（字型依字分成好幾個檔）
  await Promise.all([
    document.fonts.load(`900 48px ${serif}`, siteName + "組" + shown.map((a) => a.name + artGlyph(a.name)).join("")),
    document.fonts.load(`500 36px ${sans}`, lead + more + cta + siteUrl + shown.map((a) => (a.work ? `《${a.work}》` : "")).join("")),
    document.fonts.load(`400 300px ${display}`, String(artists.length)),
    document.fonts.load(`600 30px ${en}`, `MY ${year}`),
  ]);

  const canvas = document.createElement("canvas");
  canvas.width = W;
  canvas.height = H;
  const ctx = canvas.getContext("2d")!;
  drawSky(ctx);

  const X = 84;
  const R = W - 84;
  ctx.fillStyle = "#f4f0fc";
  ctx.textBaseline = "alphabetic";

  // 刊頭
  ctx.font = `900 46px ${serif}`;
  ctx.textAlign = "left";
  ctx.fillText(siteName, X, 132);
  ctx.font = `600 30px ${en}`;
  ctx.textAlign = "right";
  ctx.letterSpacing = "4px";
  ctx.fillText(`MY ${year}`, R, 128);
  ctx.letterSpacing = "0px";
  ctx.fillStyle = "rgba(212,208,240,.45)";
  ctx.fillRect(X, 160, R - X, 2);

  // 聽了幾組
  ctx.textAlign = "left";
  ctx.fillStyle = "#e4e0f8";
  ctx.font = `500 38px ${sans}`;
  ctx.fillText(lead, X, 860);
  ctx.fillStyle = "#f4f0fc";
  ctx.font = `400 300px ${display}`;
  const n = String(artists.length);
  ctx.fillText(n, X - 6, 1150);
  const nw = ctx.measureText(n).width;
  ctx.font = `900 84px ${serif}`;
  ctx.fillText(" 組", X + nw, 1146);
  ctx.fillStyle = "rgba(212,208,240,.45)";
  ctx.fillRect(X, 1200, R - X, 2);

  // 前幾組的名字與作品
  let y = 1240;
  const size = 104;
  for (const a of shown) {
    drawArt(ctx, a.name, X, y, size, serif);
    const tx = X + size + 32;
    ctx.fillStyle = "#f4f0fc";
    ctx.font = `900 46px ${serif}`;
    ctx.textAlign = "left";
    ctx.fillText(fit(ctx, a.name, R - tx), tx, y + (a.work ? 50 : 66));
    if (a.work) {
      ctx.fillStyle = "#d4d0f0";
      ctx.font = `500 32px ${sans}`;
      ctx.fillText(fit(ctx, `《${a.work}》`, R - tx), tx, y + 94);
    }
    y += size + 24;
  }
  if (more) {
    ctx.fillStyle = "#d4d0f0";
    ctx.font = `500 32px ${sans}`;
    ctx.fillText(more, X, y + 30);
  }

  // 頁尾
  ctx.fillStyle = "rgba(212,208,240,.45)";
  ctx.fillRect(X, H - 170, R - X, 2);
  ctx.textAlign = "left";
  ctx.fillStyle = "#ffb28a";
  ctx.font = `500 40px ${sans}`;
  ctx.fillText(cta, X, H - 100);
  ctx.fillStyle = "#aaa5d4";
  ctx.font = `500 28px ${sans}`;
  ctx.textAlign = "right";
  ctx.fillText(fit(ctx, siteUrl, R - X - 320), R, H - 102);

  return new Promise((resolve, reject) => canvas.toBlob((b) => (b ? resolve(b) : reject(new Error("圖卡產生失敗"))), "image/png"));
}
