import type { Metadata } from "next";
import { SITE_DESCRIPTION, absoluteUrl, jsonLd, rootMetadata } from "@/lib/seo";
import Link from "next/link";
import { Anton, Inter } from "next/font/google";
import { AuroraGlow } from "@/components/aurora-glow";
import { InkBackdrop } from "@/components/ink-backdrop";
import { PlayerBar, SiteHeader, TabBar } from "@/components/site-chrome";
import { ISSUE_URL, LAST_YEAR, REPO_URL, SITE_NAME, toAD } from "@/lib/constants";
import { getArtistList } from "@/lib/data";
import { INTRO_REPLAY_HREF } from "@/lib/intro";
import "./globals.css";

// 中文字型（思源黑體、宋體）不走 next/font：它會把幾百段 unicode-range 的 @font-face 寫進網站的 CSS，
// 壓縮後近 200KB 又會擋住畫面，沒有快取時（第一次來、無痕模式）要等好幾秒才畫得出東西。
// 改由腳本插入 Google Fonts 的樣式表，不擋畫面：先用系統字，字型到了再換上。
// 網址和開場導覽（public/intro/index.html）用的一模一樣，兩邊共用快取。字型名稱寫在 globals.css 的 :root。
const TC_FONT_CSS =
  "https://fonts.googleapis.com/css2?family=Noto+Sans+TC:wght@400;500;700&family=Noto+Serif+TC:wght@700;900&display=swap";
const TC_FONT_SCRIPT = `(function(){var l=document.createElement("link");l.rel="stylesheet";l.href=${JSON.stringify(TC_FONT_CSS)};document.head.appendChild(l);})();`;
const anton = Anton({ variable: "--font-anton", weight: "400", subsets: ["latin"] });
const inter = Inter({ variable: "--font-inter", weight: ["500", "600"], subsets: ["latin"] });

export const metadata: Metadata = {
  ...rootMetadata,
  title: { default: SITE_NAME, template: `%s｜${SITE_NAME}` },
  description: SITE_DESCRIPTION,
};

/** 全站的結構化資料：告訴搜尋引擎這是什麼網站。 */
const WEBSITE_LD = {
  "@context": "https://schema.org",
  "@type": "WebSite",
  name: SITE_NAME,
  url: absoluteUrl("/"),
  inLanguage: "zh-Hant-TW",
  description: SITE_DESCRIPTION,
};

export default function RootLayout({ children }: LayoutProps<"/">) {
  const total = getArtistList().length;
  return (
    // suppressHydrationWarning：首頁的開場導覽在 React 接手前就在 <html> 標上 data-intro（lib/intro.ts），
    // 是刻意的；只略過 <html> 這一層的屬性比對，裡面照常檢查
    <html
      lang="zh-Hant-TW"
      className={`${anton.variable} ${inter.variable} h-full antialiased`}
      suppressHydrationWarning
    >
      <head>
        <link rel="preconnect" href="https://fonts.googleapis.com" />
        <link rel="preconnect" href="https://fonts.gstatic.com" crossOrigin="" />
        <script dangerouslySetInnerHTML={{ __html: TC_FONT_SCRIPT }} />
        <noscript dangerouslySetInnerHTML={{ __html: `<link rel="stylesheet" href="${TC_FONT_CSS}">` }} />
      </head>
      <body className="paper relative flex min-h-full flex-col pb-40 md:pb-28">
        <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: jsonLd(WEBSITE_LD) }} />
        <AuroraGlow />
        <InkBackdrop />
        {/* 夜空的紙紋，和開場立體書同一個材質（globals.css 的 .paper-grain） */}
        <div aria-hidden className="paper-grain" />
        <SiteHeader issue={`VOL. ${toAD(LAST_YEAR)}　ISSUE ${LAST_YEAR}`} />
        <div className="flex-1">{children}</div>
        <footer className="mx-auto w-full max-w-[90rem] px-5 pt-12 pb-6 text-sm text-dim md:px-10">
          <nav aria-label="頁尾" className="flex flex-wrap gap-x-6 gap-y-2">
            <Link href="/about" className="tap hover:text-paper">
              資料來源與排序
            </Link>
            <a href={ISSUE_URL} className="tap hover:text-paper">
              回報錯誤
            </a>
            <a href={REPO_URL} className="tap hover:text-paper">
              原始碼
            </a>
            {/* 整頁重新載入：首頁上的開場導覽才會重新判斷要不要放 */}
            <a href={INTRO_REPLAY_HREF} className="tap hover:text-paper">
              重看開場
            </a>
          </nav>
          <p className="mt-3 text-xs">
            金額都出自各單位的補助公告。先說好，稅金不是專款專用，每人金額只是按人口比例換算，讓大數字變得好想像一點。音樂人圖片是照名字自動畫的，不是本人照片喔。
          </p>
        </footer>
        <TabBar />
        <PlayerBar total={total} />
      </body>
    </html>
  );
}
