import type { Metadata } from "next";
import { pageMetadata } from "@/lib/seo";
import { Suspense } from "react";
import { Mine } from "@/components/mine";
import { YourShare } from "@/components/your-share";
import { TAX_REVENUE } from "@/lib/constants";
import { getArtistLite, getRiver, getUpcomingShows } from "@/lib/data";

export const metadata: Metadata = pageMetadata({ title: "我的", description: "心意早到，歌慢慢聽。記下你聽過的臺灣音樂人，分享你的稅金歌單。", path: "/mine" });

export default function MinePage() {
  // 「你的那一份」用和全國稅收同一年的補助
  const year = getRiver().find((y) => y.key === String(TAX_REVENUE.year));
  return (
    <>
      <Suspense fallback={<p className="p-10 text-dim">找一下你聽過的……</p>}>
        <Mine list={getArtistLite()} shows={getUpcomingShows()} />
      </Suspense>
      {year && (
        <div className="mx-auto mt-14 max-w-[90rem] px-5 md:px-10 lg:mt-20">
          <div className="border-t border-paper/16 pt-10 lg:pt-14">
            <YourShare year={year} />
          </div>
        </div>
      )}
    </>
  );
}
