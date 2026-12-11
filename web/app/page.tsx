import { Home } from "@/components/home";
import { FEATURED } from "@/lib/constants";
import { getArtistList, getStats } from "@/lib/data";

export default function Page() {
  const list = getArtistList();
  const stats = getStats();
  const featured = FEATURED.map((n) => list.find((a) => a.name === n)).filter((a) => a !== undefined);
  return <Home list={list} stats={stats} featured={featured} />;
}
