import type { Metadata } from "next";
import { Suspense } from "react";
import { Radio } from "@/components/radio";
import { getArtistList, getStats } from "@/lib/data";

export const metadata: Metadata = {
  title: "名冊",
  description: "全部受補助的臺灣藝人，依補助類型分類，可以依單位、年份、金曲／金音入圍篩選。",
};

export default function RadioPage() {
  return (
    <Suspense fallback={<p className="p-10 text-dim">載入名冊中……</p>}>
      <Radio list={getArtistList()} stats={getStats()} />
    </Suspense>
  );
}
