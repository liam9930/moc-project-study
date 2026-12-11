import type { Metadata } from "next";
import Link from "next/link";
import { Noto_Sans_TC } from "next/font/google";
import { ISSUE_URL, REPO_URL } from "@/lib/constants";
import "./globals.css";

const notoSans = Noto_Sans_TC({
  variable: "--font-sans",
  weight: ["400", "700", "900"],
  preload: false,
});

export const metadata: Metadata = {
  title: { default: "稅金歌單", template: "%s｜稅金歌單" },
  description: "你繳的稅裡，有一小部分變成了流行音樂補助。看看這些錢做出了哪些音樂。",
};

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html lang="zh-Hant-TW" className={`${notoSans.variable} h-full antialiased`}>
      <body className="flex min-h-full flex-col">
        <div className="flex-1">{children}</div>
        <footer className="mx-auto w-full max-w-6xl px-4 py-10 text-sm text-muted-foreground sm:px-6">
          <nav className="flex flex-wrap gap-x-6 gap-y-2">
            <Link href="/" className="hover:text-foreground">
              歌單牆
            </Link>
            <Link href="/about" className="hover:text-foreground">
              算法與資料來源
            </Link>
            <a href={ISSUE_URL} className="hover:text-foreground">
              回報錯誤
            </a>
            <a href={REPO_URL} className="hover:text-foreground">
              原始碼
            </a>
          </nav>
          <p className="mt-3">功能初版：畫面尚未設計，數字以文件中的算法為準。</p>
        </footer>
      </body>
    </html>
  );
}
