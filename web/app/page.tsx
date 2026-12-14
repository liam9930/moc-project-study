import { Home } from "@/components/home";
import { FEATURED_COUNT, LAST_YEAR } from "@/lib/constants";
import { getArtistList, getOtherGrants, getStats } from "@/lib/data";
import { amountIn } from "@/lib/wall";

export default function Page() {
  const list = getArtistList();
  const stats = getStats();
  // 開場展示最新一年補助金額最高的幾位
  const scope = { funder: "moc", year: LAST_YEAR } as const;
  const featured = [...list]
    .filter((a) => amountIn(a, scope) > 0)
    .sort((a, b) => amountIn(b, scope) - amountIn(a, scope))
    .slice(0, FEATURED_COUNT);
  return <Home list={list} others={getOtherGrants()} stats={stats} featured={featured} />;
}
