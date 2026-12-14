import type { Metadata } from "next";
import { Ledger, type TopArtist } from "@/components/ledger";
import { getArtistList, getStats } from "@/lib/data";
import { amountIn } from "@/lib/wall";

export const metadata: Metadata = {
  title: "帳本",
  description: "各單位每年花了多少錢補助音樂、依補助項目怎麼分、拿最多的是哪些藝人。",
};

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
  return <Ledger funders={stats.funders} top={top} />;
}
