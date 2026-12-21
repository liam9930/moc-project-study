import type { Metadata } from "next";
import { pageMetadata } from "@/lib/seo";
import { Ledger, type TopArtist } from "@/components/ledger";
import { getArtistList, getOthersByFunderYear, getStats } from "@/lib/data";
import { amountIn } from "@/lib/wall";

export const metadata: Metadata = pageMetadata({ title: "補助總覽", description: "年年有記，曲曲留痕。各單位每年補助了多少音樂、補助了哪些項目、哪些音樂人獲得較多補助。", path: "/ledger" });

/** 每個單位、每一年列幾組拿最多的藝人。 */
const TOP_COUNT = 6;

export default function LedgerPage() {
  const stats = getStats();
  const list = getArtistList();
  const top: Record<string, TopArtist[]> = {};
  for (const f of stats.funders) {
    for (const y of f.years) {
      const scope = { funder: f.key, year: y.year };
      top[`${f.key}-${y.year}`] = list
        .map((a) => ({ id: a.id, name: a.name, amount: amountIn(a, scope) }))
        .filter((a) => a.amount > 0)
        .sort((a, b) => b.amount - a.amount)
        .slice(0, TOP_COUNT);
    }
  }
  return <Ledger funders={stats.funders} top={top} others={getOthersByFunderYear()} />;
}
