import type { Metadata } from "next";
import { pageMetadata } from "@/lib/seo";
import { Suspense } from "react";
import { Radio } from "@/components/radio";
import { getArtistList, getStats } from "@/lib/data";

export const metadata: Metadata = pageMetadata({ title: "音樂人", description: "隨意點播，側耳傾聽。獲得補助的臺灣音樂人，可依補助類型、單位、年份與金曲／金音入圍篩選。", path: "/radio" });

export default function RadioPage() {
  return (
    <Suspense fallback={<p className="p-10 text-dim">音樂人名單整理中，等一下下……</p>}>
      <Radio list={getArtistList()} stats={getStats()} />
    </Suspense>
  );
}
