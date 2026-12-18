import { ViewTransition } from "react";
import { MORPH, TO_ARTIST } from "@/lib/nav";
import Link from "next/link";
import { BandArt } from "@/components/band-art";
import { HeardTick, ListenButton } from "@/components/listen-controls";
import { formatAmount } from "@/lib/format";

/**
 * 目錄的一列：編號、示意圖、藝人、作品與註記、金額、聽。
 * 整列點下去到藝人頁；「聽」按鈕在上層，另開 Spotify。
 * morph：點進藝人頁時小圖放大成頁首的大圖。同一頁同一組只能有一列開這個（名字不能重複）。
 */
export function TocRow({
  no,
  id,
  name,
  work,
  note,
  amount,
  morph = false,
}: {
  no?: string;
  id: string;
  name: string;
  work: string | null;
  note?: string;
  amount?: number;
  morph?: boolean;
}) {
  const sub = [work ? `《${work}》` : null, note].filter(Boolean).join("・");
  const art = <BandArt name={name} className="size-11 rounded-xl sm:size-12 sm:rounded-2xl" />;
  return (
    <div className="card toc-row reveal relative flex min-h-17 items-center gap-3 border-b border-paper/16 py-2">
      {no && <span className="grad-flow w-8 shrink-0 font-display text-2xl tabular-nums sm:w-10 sm:text-[1.75rem]">{no}</span>}
      {morph ? (
        <ViewTransition name={`art-${id}`} share={MORPH} default="none">
          {art}
        </ViewTransition>
      ) : (
        art
      )}
      <div className="min-w-0 flex-1 leading-snug">
        <Link
          href={`/artist/${id}`}
          transitionTypes={morph ? [TO_ARTIST] : undefined}
          className="block truncate font-serif text-[1.0625rem] font-bold transition-colors after:absolute after:inset-0 hover:text-apricot sm:text-lg"
        >
          {name}
        </Link>
        <p className="flex items-center gap-2 text-xs text-dim sm:text-[0.8125rem]">
          {sub && <span className="truncate">{sub}</span>}
          <HeardTick id={id} />
        </p>
      </div>
      {amount !== undefined && (
        <span className="shrink-0 font-display text-base text-apricot tabular-nums sm:text-lg">{formatAmount(amount)}</span>
      )}
      <ListenButton artist={{ id, name, work }} variant="icon" />
    </div>
  );
}
