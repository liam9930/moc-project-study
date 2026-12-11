import { Home } from "@/components/home";
import { FEATURED_COUNT, LAST_YEAR } from "@/lib/constants";
import { getArtistList, getOtherGrants, getStats } from "@/lib/data";

export default function Page() {
  const list = getArtistList();
  const stats = getStats();
  // 開場展示最新一年補助金額最高的幾位
  const featured = [...list]
    .filter((a) => a.byYear[LAST_YEAR])
    .sort((a, b) => b.byYear[LAST_YEAR] - a.byYear[LAST_YEAR])
    .slice(0, FEATURED_COUNT);
  return <Home list={list} others={getOtherGrants()} stats={stats} featured={featured} />;
}
