import type { MetadataRoute } from "next";
import { getArtistIds } from "@/lib/data";
import { absoluteUrl } from "@/lib/seo";

// 靜態輸出（output: export）要明確標成 build 時產生
export const dynamic = "force-static";

/** 各頁與每位音樂人的頁面。build 時產生，資料每天更新，所以都標 daily。 */
export default function sitemap(): MetadataRoute.Sitemap {
  const now = new Date();
  const pages: [string, number][] = [
    ["/", 1],
    ["/radio", 0.9],
    ["/live", 0.8],
    ["/river", 0.7],
    ["/ledger", 0.6],
    ["/mine", 0.5],
    ["/about", 0.4],
  ];
  return [
    ...pages.map(([path, priority]) => ({ url: absoluteUrl(path), lastModified: now, changeFrequency: "daily" as const, priority })),
    ...getArtistIds().map((id) => ({ url: absoluteUrl(`/artist/${id}`), lastModified: now, changeFrequency: "weekly" as const, priority: 0.6 })),
  ];
}
