import type { Metadata } from "next";
import Link from "next/link";
import { ISSUE_URL } from "@/lib/constants";

export const metadata: Metadata = {
  title: "找不到這一頁",
};

/**
 * 找不到頁面：藝人頁 notFound()，以及靜態輸出的 404.html。
 * GitHub Pages 只認根目錄的 404.html，pages workflow 會把這頁複製過去。
 */
export default function NotFound() {
  return (
    <main className="mx-auto w-full max-w-[90rem] px-5 pt-10 pb-16 md:px-10 lg:pt-16">
      <p className="rise kicker text-grad">404</p>
      <h1 className="rise rise-1 mt-1.5 font-serif whitespace-nowrap text-5xl leading-[1.1] font-black tracking-[-0.02em] lg:text-[4.75rem] lg:leading-[1.04] lg:tracking-[-0.03em]">
        {/* 平仄：此曲已遠（仄仄仄仄），他處有聲（平仄仄平）；此曲對他處，已遠對有聲。 */}
        此曲已遠，
        <br />
        他處<span className="text-grad">有聲</span>。
      </h1>
      <p className="rise rise-2 mt-3.5 max-w-xl text-soft">
        這個網址找不到頁面耶。可能是網址打錯了，也可能是音樂人的名字改了寫法，舊的連結就跟著換掉了。換個地方聽聽看吧。
      </p>
      <nav aria-label="接下來去哪" className="rise rise-3 mt-8 flex flex-wrap gap-x-6 gap-y-2 font-bold">
        <Link href="/" className="tap text-apricot hover:underline">
          回首頁 →
        </Link>
        <Link href="/radio" className="tap text-apricot hover:underline">
          找找音樂人 →
        </Link>
        <a href={ISSUE_URL} className="tap text-dim hover:text-paper">
          覺得這裡應該有東西？告訴我們
        </a>
      </nav>
    </main>
  );
}
