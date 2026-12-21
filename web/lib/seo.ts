// 社群預覽與搜尋引擎用的設定：網站的完整網址、每頁的 metadata、結構化資料（JSON-LD）。
import type { Metadata } from "next";
import { SITE_NAME } from "./constants";

/**
 * 網站的完整網址（含子路徑，結尾不加斜線）。og:image、sitemap 都要絕對網址。
 * pages workflow 用 configure-pages 的 base_url 傳進來；換成自己的網域時只要改 workflow。
 */
export const SITE_URL = (process.env.SITE_URL ?? "https://liam9930.github.io/moc-project-study/web").replace(/\/$/, "");

/** 某一頁的完整網址。path 用網站內的路徑（"/radio"），輸出時照 trailingSlash 補上斜線。 */
export function absoluteUrl(path: string): string {
  const p = path === "/" ? "/" : `${path.replace(/\/$/, "")}/`;
  return `${SITE_URL}${p}`;
}

/** 全站的介紹文字：首頁的 description，也是沒有自己文字的頁面的預設。 */
export const SITE_DESCRIPTION =
  "涓滴成海，處處弦歌。你有沒有想過，每年繳的稅，有一小份變成了臺灣的歌？來這裡慢慢聽，聽到喜歡的，就去現場見他們。";

const SHARED_OG = { siteName: SITE_NAME, locale: "zh_TW", type: "website" } as const;

/** 全站共用：metadataBase 讓相對網址的圖片變成絕對網址，社群平台才抓得到。 */
export const rootMetadata: Metadata = {
  metadataBase: new URL(`${SITE_URL}/`),
  openGraph: SHARED_OG,
  twitter: { card: "summary_large_image" },
};

/**
 * 一頁的 metadata：title、description，加上 og、twitter 與 canonical。
 * 子頁的 openGraph 會整個蓋掉 layout 的，所以共用的欄位在這裡一起帶上。
 * 預覽圖用這一頁的 og.png（各頁資料夾裡的 og.png/route.tsx 產生）；沒有自己的圖的頁面用 ogPath 指定沿用哪一頁的。
 */
export function pageMetadata({
  title,
  description,
  path,
  ogPath = path,
}: {
  title?: string;
  description: string;
  path: string;
  ogPath?: string;
}): Metadata {
  const ogTitle = title ? `${title}｜${SITE_NAME}` : SITE_NAME;
  const images = [{ url: `${absoluteUrl(ogPath)}og.png`, width: 1200, height: 630, alt: ogTitle }];
  return {
    ...(title ? { title } : {}),
    description,
    alternates: { canonical: absoluteUrl(path) },
    openGraph: { ...SHARED_OG, title: ogTitle, description, url: absoluteUrl(path), images },
    twitter: { card: "summary_large_image", title: ogTitle, description, images },
  };
}

/** 演出開始時間（"YYYY-MM-DD HH:mm"，臺北時間）→ ISO 8601。 */
export function isoStart(start: string): string {
  const [d, t = "00:00"] = start.split(" ");
  return `${d}T${t}:00+08:00`;
}

/** 輸出 JSON-LD 用：把 < 換掉，避免資料裡的字串提早關掉 <script>（Next 的 JSON-LD 指南建議的做法）。 */
export function jsonLd(data: unknown): string {
  return JSON.stringify(data).replace(/</g, "\\u003c");
}

/** 一場演出的 MusicEvent。地點只有場館名稱與縣市（資料裡沒有完整地址）。 */
export function musicEventLd(
  s: { title: string; start: string; url: string; venue: string; city: string },
  performers: { id: string; name: string }[],
) {
  return {
    "@type": "MusicEvent",
    name: s.title,
    startDate: isoStart(s.start),
    url: s.url,
    eventAttendanceMode: "https://schema.org/OfflineEventAttendanceMode",
    location: { "@type": "Place", name: s.venue, address: { "@type": "PostalAddress", addressLocality: s.city, addressCountry: "TW" } },
    performer: performers.map((p) => ({ "@type": "MusicGroup", name: p.name, url: absoluteUrl(`/artist/${p.id}`) })),
  };
}
