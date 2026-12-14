import Link from "next/link";
import { Badge } from "@/components/ui/badge";
import { ALL, funderInfo, toAD } from "@/lib/constants";
import { formatAmount, formatYears, listenLinks } from "@/lib/format";
import type { ArtistSummary } from "@/lib/types";
import { amountIn, workIn, type Scope } from "@/lib/wall";

/**
 * 歌單牆與藝人頁「相似的藝人」共用的卡片。整張可點進藝人頁，「聽」另開外部連結。
 * 大字是這個範圍（單位、年份）拿到的金額，小字是網站上各單位歷年總共拿了多少。
 */
export function ArtistCard({ a, scope = { funder: ALL, year: null } }: { a: ArtistSummary; scope?: Scope }) {
  const spotify = listenLinks(a.name)[0];
  const work = workIn(a, scope);
  const label = [scope.funder === ALL ? null : funderInfo(scope.funder).name, scope.year === null ? null : `${toAD(scope.year)} 年`]
    .filter(Boolean)
    .join("・");
  return (
    <div className="relative flex h-full flex-col gap-1.5 rounded-xl border bg-card p-4 transition-colors hover:border-foreground/30">
      <h2 className="pr-12 text-lg leading-snug font-bold [overflow-wrap:anywhere]">
        <Link href={`/artist/${a.id}`} className="after:absolute after:inset-0 after:rounded-xl">
          {a.name}
        </Link>
      </h2>
      <p className="text-2xl font-black whitespace-nowrap tabular-nums">
        {formatAmount(amountIn(a, scope))}
        <span className="ml-0.5 text-sm font-bold">元</span>
        {label && <span className="ml-1.5 text-sm font-bold text-muted-foreground">{label}</span>}
      </p>
      {work && <p className="truncate text-sm">《{work}》</p>}
      <p className="mt-auto text-xs whitespace-nowrap text-muted-foreground">
        歷年共 {formatAmount(a.total)}元・{formatYears(a.years.map(toAD))}
      </p>
      {a.nominated && (
        <div>
          <Badge variant={a.won ? "default" : "secondary"}>{a.won ? "金曲／金音得獎" : "金曲／金音入圍"}</Badge>
        </div>
      )}
      <a
        href={spotify.href}
        target="_blank"
        rel="noreferrer"
        aria-label={`在 Spotify 搜尋 ${a.name}`}
        className="absolute top-3 right-3 z-10 grid size-10 place-items-center rounded-full border text-xs text-muted-foreground hover:bg-muted hover:text-foreground"
      >
        聽
      </a>
    </div>
  );
}
