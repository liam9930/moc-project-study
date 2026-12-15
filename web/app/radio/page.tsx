import type { Metadata } from "next";
import { Suspense } from "react";
import { Radio } from "@/components/radio";
import { getArtistList, getStats } from "@/lib/data";

export const metadata: Metadata = {
  title: "名冊",
  description: "翻開名冊，側耳傾聽。全部受補助的臺灣藝人，可依補助類型、單位、年份與金曲／金音入圍篩選。",
};

export default function RadioPage() {
  return (
    <Suspense fallback={<p className="p-10 text-dim">名冊翻開中，等一下下……</p>}>
      <Radio list={getArtistList()} stats={getStats()} />
    </Suspense>
  );
}
