import type { Metadata } from "next";
import { Suspense } from "react";
import { Mine } from "@/components/mine";
import { getArtistLite, getUpcomingShows } from "@/lib/data";

export const metadata: Metadata = {
  title: "我的",
  description: "錢早已付，歌慢慢聽。記下你聽過的受補助臺灣藝人，分享你的稅金歌單。",
};

export default function MinePage() {
  return (
    <Suspense fallback={<p className="p-10 text-dim">找一下你聽過的……</p>}>
      <Mine list={getArtistLite()} shows={getUpcomingShows()} />
    </Suspense>
  );
}
