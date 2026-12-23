import type { Metadata } from "next";
import { pageMetadata } from "@/lib/seo";
import { Suspense } from "react";
import { Mine } from "@/components/mine";
import { getArtistLite, getUpcomingShows } from "@/lib/data";

export const metadata: Metadata = pageMetadata({ title: "我的", description: "心意早到，歌慢慢聽。記下你聽過的臺灣音樂人，分享你的稅金歌單。", path: "/mine" });

export default function MinePage() {
  return (
    <Suspense fallback={<p className="p-10 text-dim">找一下你聽過的……</p>}>
      <Mine list={getArtistLite()} shows={getUpcomingShows()} />
    </Suspense>
  );
}
