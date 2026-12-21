// 社群預覽圖（opengraph-image）的共用部分：字型與版面。只在 build 時執行。
//
// ImageResponse 只吃 ttf／otf／woff，網站用 next/font 載的中文字型它讀不到；完整的中文字型又有好幾 MB。
// 所以每張圖向 Google Fonts 只要這張圖用到的字（css2 的 text= 參數），存一份在 node_modules/.cache，重 build 不必再抓。
import "server-only";
import { createHash } from "node:crypto";
import { mkdir, readFile, writeFile } from "node:fs/promises";
import path from "node:path";
import { ImageResponse } from "next/og";
import { LAST_YEAR, SITE_NAME, toAD } from "./constants";

export const OG_SIZE = { width: 1200, height: 630 };

type Weight = 500 | 700 | 900;
type Family = "Noto Serif TC" | "Noto Sans TC";
type Font = { name: Family; data: ArrayBuffer; weight: Weight; style: "normal" };

const CACHE_DIR = path.join(process.cwd(), "node_modules", ".cache", "og-fonts");
// 認不出瀏覽器的 User-Agent：Google Fonts 才會回 truetype，而不是 ImageResponse 讀不了的 woff2
// （帶 Firefox 版本號的舊 UA 現在也會拿到 woff2）
const UA = "Mozilla/5.0 (Windows NT 6.1)";

async function fetchFont(family: Family, weight: Weight, text: string): Promise<ArrayBuffer> {
  const css = await fetch(
    `https://fonts.googleapis.com/css2?family=${family.replace(/ /g, "+")}:wght@${weight}&text=${encodeURIComponent(text)}`,
    { headers: { "User-Agent": UA } },
  ).then((r) => {
    if (!r.ok) throw new Error(`Google Fonts ${r.status}`);
    return r.text();
  });
  const url = css.match(/src: url\(([^)]+)\) format\('(?:truetype|opentype)'\)/)?.[1];
  if (!url) throw new Error(`Google Fonts 沒有回傳 truetype：${family} ${weight}`);
  const res = await fetch(url);
  if (!res.ok) throw new Error(`字型檔 ${res.status}`);
  const data = await res.arrayBuffer();
  if (!isCompleteFont(data)) throw new Error(`字型檔不完整：${family} ${weight}（${data.byteLength} bytes）`);
  return data;
}

/**
 * 檢查 truetype／opentype 檔是不是完整的：檔頭對、每個表格都在檔案範圍內。
 * CI 偶爾會拿到被截斷的字型，ImageResponse 讀到一半才報 DataView 越界，整個 build 就停了。
 */
function isCompleteFont(data: ArrayBuffer): boolean {
  if (data.byteLength < 12) return false;
  const view = new DataView(data);
  const tag = view.getUint32(0);
  // 0x00010000＝truetype，OTTO＝opentype（CFF），true＝舊版 Mac truetype
  if (tag !== 0x00010000 && tag !== 0x4f54544f && tag !== 0x74727565) return false;
  const numTables = view.getUint16(4);
  if (numTables === 0 || 12 + numTables * 16 > data.byteLength) return false;
  for (let i = 0; i < numTables; i++) {
    const offset = view.getUint32(12 + i * 16 + 8);
    const length = view.getUint32(12 + i * 16 + 12);
    if (offset + length > data.byteLength) return false;
  }
  return true;
}

/** 只含 text 裡這些字的字型。先找本機快取，沒有才抓，失敗會重試兩次。 */
async function loadFont(family: Family, weight: Weight, text: string): Promise<Font> {
  const chars = [...new Set(text.replace(/\s/g, ""))].sort().join("");
  const key = createHash("sha1").update(`${family}|${weight}|${chars}`).digest("hex");
  const file = path.join(CACHE_DIR, `${key}.ttf`);
  let data: ArrayBuffer | null = null;
  try {
    const buf = await readFile(file);
    data = buf.buffer.slice(buf.byteOffset, buf.byteOffset + buf.byteLength) as ArrayBuffer;
    if (!isCompleteFont(data)) throw new Error("快取的字型檔不完整，重抓");
  } catch {
    for (let i = 0; ; i++) {
      try {
        data = await fetchFont(family, weight, chars);
        break;
      } catch (e) {
        if (i >= 2) throw e;
        await new Promise((r) => setTimeout(r, 1000 * (i + 1)));
      }
    }
    await mkdir(CACHE_DIR, { recursive: true });
    await writeFile(file, Buffer.from(data));
  }
  return { name: family, data, weight, style: "normal" };
}

/** 一張圖要用的字型：serif 給大標與名字，sans 給其他字。 */
export async function ogFonts({ serif, sans }: { serif: string; sans: string }): Promise<Font[]> {
  return Promise.all([loadFont("Noto Serif TC", 900, serif), loadFont("Noto Sans TC", 500, sans)]);
}

/** 刊頭右邊的期號，和網站一樣。 */
export const OG_ISSUE = `VOL. ${toAD(LAST_YEAR)}`;
/** 每張圖都會出現的字（刊頭、頁尾），算字型時一起帶上。 */
export const OG_CHROME = { serif: SITE_NAME, sans: `${OG_ISSUE} 來聽聽你支持的作品 →` };

const SERIF = "Noto Serif TC";
const SANS = "Noto Sans TC";

/** Logo「月升」，和 components/moon-mark.tsx 同一張圖。 */
function MoonMark({ size }: { size: number }) {
  return (
    <svg width={size} height={size} viewBox="0 0 120 120">
      <defs>
        <linearGradient id="sky" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor="#8a7fc9" />
          <stop offset=".45" stopColor="#3c4f9a" />
          <stop offset="1" stopColor="#16224f" />
        </linearGradient>
        <radialGradient id="moon" cx=".4" cy=".4" r=".6">
          <stop offset="0" stopColor="#fff8e6" />
          <stop offset=".6" stopColor="#ffd9a8" />
          <stop offset="1" stopColor="#f5a87a" />
        </radialGradient>
        <clipPath id="clip">
          <circle cx="60" cy="60" r="58" />
        </clipPath>
      </defs>
      <circle cx="60" cy="60" r="58" fill="url(#sky)" />
      <g clipPath="url(#clip)">
        <circle cx="72" cy="42" r="19" fill="url(#moon)" />
        <path d="M-4 84 C 26 56, 52 104, 82 76 S 112 58, 124 66" fill="none" stroke="#ff8a5c" strokeWidth="6" strokeLinecap="round" />
        <path d="M-4 98 C 28 72, 54 116, 84 90 S 112 74, 124 82" fill="none" stroke="#c08bff" strokeWidth="5" strokeLinecap="round" />
      </g>
    </svg>
  );
}

/** 背景的極光光帶（components/aurora.tsx 的三條線）。 */
function Bands() {
  return (
    <svg width="1200" height="260" viewBox="0 0 460 200" preserveAspectRatio="none" style={{ position: "absolute", left: 0, bottom: -10 }}>
      <path d="M-10 120 C 70 30, 150 190, 240 100 S 380 20, 470 90" fill="none" stroke="#ff8a5c" strokeWidth="2.5" opacity=".75" />
      <path d="M-10 138 C 80 50, 160 200, 250 116 S 380 40, 470 110" fill="none" stroke="#c08bff" strokeWidth="2" opacity=".7" />
      <path d="M-10 156 C 90 70, 170 210, 260 134 S 380 60, 470 132" fill="none" stroke="#e9d6ff" strokeWidth="1.2" opacity=".45" />
    </svg>
  );
}

/** 每張圖的外框：深紫黑底、左上光暈、光帶、刊頭與頁尾。 */
export function OgFrame({ children, cta = true }: { children: React.ReactNode; cta?: boolean }) {
  return (
    <div
      style={{
        width: "100%",
        height: "100%",
        display: "flex",
        flexDirection: "column",
        position: "relative",
        background: "radial-gradient(circle at 12% 0%, #4a2a7a 0%, #1d1030 38%, #07050a 75%)",
        color: "#f3ecf7",
        fontFamily: SANS,
        padding: "48px 64px",
      }}
    >
      <Bands />
      <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", borderBottom: "2px solid rgba(243,236,247,.35)", paddingBottom: 20 }}>
        <div style={{ display: "flex", alignItems: "center", gap: 16 }}>
          <MoonMark size={56} />
          <span style={{ fontFamily: SERIF, fontWeight: 900, fontSize: 36 }}>{SITE_NAME}</span>
        </div>
        <span style={{ fontSize: 22, letterSpacing: 4, color: "#d4c7de" }}>{OG_ISSUE}</span>
      </div>
      <div style={{ display: "flex", flex: 1, position: "relative" }}>{children}</div>
      {cta && (
        <div style={{ display: "flex", justifyContent: "flex-end", fontSize: 26, color: "#ffb28a", fontWeight: 500 }}>來聽聽你支持的作品 →</div>
      )}
    </div>
  );
}

/** 兩行大標：上句白字，下句漸層（和網站大標一樣，第二句帶色）。 */
export function OgHeadline({ lines, size = 112 }: { lines: [string, string]; size?: number }) {
  return (
    <div style={{ display: "flex", flexDirection: "column", fontFamily: SERIF, fontWeight: 900, fontSize: size, lineHeight: 1.08, letterSpacing: -2 }}>
      <span>{lines[0]}</span>
      <span style={{ backgroundImage: "linear-gradient(90deg, #c08bff, #ff8a5c)", backgroundClip: "text", color: "transparent" }}>{lines[1]}</span>
    </div>
  );
}

export const OG_FAMILY = { serif: SERIF, sans: SANS };

/** 一般頁面的預覽圖：大標兩行、一句副標。 */
export async function pageOgImage({ kicker, lines, sub }: { kicker: string; lines: [string, string]; sub: string }) {
  const fonts = await ogFonts({ serif: OG_CHROME.serif + lines.join(""), sans: OG_CHROME.sans + kicker + sub });
  return new ImageResponse(
    (
      <OgFrame>
        <div style={{ display: "flex", flexDirection: "column", justifyContent: "center", gap: 22, maxWidth: 1040 }}>
          <span style={{ fontSize: 26, letterSpacing: 6, color: "#e0b8ff", fontWeight: 500 }}>{kicker}</span>
          <OgHeadline lines={lines} />
          <span style={{ fontSize: 30, lineHeight: 1.5, color: "#d4c7de" }}>{sub}</span>
        </div>
      </OgFrame>
    ),
    { ...OG_SIZE, fonts },
  );
}

/** 各頁預覽圖的文字。大標沿用各頁的四字對句，副標取自各頁的 description。key 是網站內的路徑。 */
export const PAGE_OG = {
  "/": { kicker: "本期封面", lines: ["涓滴成海，", "處處弦歌。"], sub: "每年繳的稅，有一小份變成了臺灣的歌。來這裡慢慢聽，聽到喜歡的，就去現場見他們。" },
  "/radio": { kicker: "全部音樂人", lines: ["隨意點播，", "側耳傾聽。"], sub: "獲得補助的臺灣音樂人，可依補助類型、單位、年份與金曲／金音入圍篩選。" },
  "/river": { kicker: "稅金之河", lines: ["源自萬戶，", "流向千家。"], sub: "歷年的音樂補助，從各單位流進錄音室、排練室和舞臺。挑一個年度，看看水往哪裡跑。" },
  "/live": { kicker: "現場", lines: ["曲終耳畔，", "再會臺前。"], sub: "獲得補助的臺灣音樂人，近期在哪裡演出。聽到喜歡的，就去現場見他們。" },
  "/mine": { kicker: "我的稅金歌單", lines: ["心意早到，", "歌慢慢聽。"], sub: "記下你聽過的臺灣音樂人，分享你的稅金歌單。" },
  "/ledger": { kicker: "補助總覽", lines: ["年年有記，", "曲曲留痕。"], sub: "各單位每年補助了多少音樂、補助了哪些項目，每一筆都有出處。" },
} satisfies Record<string, { kicker: string; lines: [string, string]; sub: string }>;

export type OgPage = keyof typeof PAGE_OG;

/** 預覽圖的替代文字：「臺灣稅金歌單：涓滴成海，處處弦歌。」 */
export function pageOgAlt(page: OgPage): string {
  const o = PAGE_OG[page];
  return `${o.kicker}：${o.lines.join("")}`;
}
