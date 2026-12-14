import type { Metadata } from "next";
import { Suspense } from "react";
import { Mine } from "@/components/mine";
import { getArtistLite, getUpcomingShows } from "@/lib/data";

export const metadata: Metadata = {
  title: "我的",
  description: "你聽過哪些受補助的臺灣藝人、它們拿了多少，分享你的稅金歌單。",
};

export default function MinePage() {
  return (
    <Suspense fallback={<p className="p-10 text-dim">載入中……</p>}>
      <Mine list={getArtistLite()} shows={getUpcomingShows()} />
    </Suspense>
  );
}
