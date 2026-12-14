import type { Metadata } from "next";
import Link from "next/link";
import { Anton, Inter, Noto_Sans_TC, Noto_Serif_TC } from "next/font/google";
import { PlayerBar, SiteHeader, TabBar } from "@/components/site-chrome";
import { ISSUE_URL, LAST_YEAR, REPO_URL, SITE_NAME, toAD } from "@/lib/constants";
import { getArtistList } from "@/lib/data";
import "./globals.css";

// 中文字型沒有中文子集可預載，preload 關掉，由瀏覽器按需下載。
const notoSans = Noto_Sans_TC({ variable: "--font-sans", weight: ["400", "500", "700"], preload: false });
const notoSerif = Noto_Serif_TC({ variable: "--font-noto-serif", weight: ["700", "900"], preload: false });
const anton = Anton({ variable: "--font-anton", weight: "400", subsets: ["latin"] });
const inter = Inter({ variable: "--font-inter", weight: ["500", "600"], subsets: ["latin"] });

export const metadata: Metadata = {
  title: { default: SITE_NAME, template: `%s｜${SITE_NAME}` },
  description: "你繳的稅，補助了這些臺灣樂團。錢已經付了，聽聽看它做出了什麼，喜歡就去現場。",
};

export default function RootLayout({ children }: LayoutProps<"/">) {
  const total = getArtistList().length;
  return (
    <html
      lang="zh-Hant-TW"
      className={`${notoSans.variable} ${notoSerif.variable} ${anton.variable} ${inter.variable} h-full antialiased`}
    >
      <body className="flex min-h-full flex-col pb-40 md:pb-28">
        <SiteHeader issue={`VOL. ${toAD(LAST_YEAR)}　ISSUE ${LAST_YEAR}`} />
        <div className="flex-1">{children}</div>
        <footer className="mx-auto w-full max-w-[90rem] px-5 pt-12 pb-6 text-sm text-dim md:px-10">
          <nav aria-label="頁尾" className="flex flex-wrap gap-x-6 gap-y-2">
            <Link href="/about" className="hover:text-paper">
              算法與資料來源
            </Link>
            <a href={ISSUE_URL} className="hover:text-paper">
              回報錯誤
            </a>
            <a href={REPO_URL} className="hover:text-paper">
              原始碼
            </a>
          </nav>
          <p className="mt-3 text-xs">
            金額來自各單位的補助公告。每人金額按人口比例換算，稅金不是專款專用。樂團圖片是依名字自動產生的示意圖。
          </p>
        </footer>
        <TabBar />
        <PlayerBar total={total} />
      </body>
    </html>
  );
}
