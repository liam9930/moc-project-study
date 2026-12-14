import Link from "next/link";
import { BandArt } from "@/components/band-art";
import { HeardTick, ListenButton } from "@/components/listen-controls";
import { formatAmount } from "@/lib/format";

/**
 * 目錄的一列：編號、示意圖、樂團、作品與註記、金額、聽。
 * 整列點下去到藝人頁；「聽」按鈕在上層，另開 Spotify。
 */
export function TocRow({
  no,
  id,
  name,
  work,
  note,
  amount,
}: {
  no?: string;
  id: string;
  name: string;
  work: string | null;
  note?: string;
  amount?: number;
}) {
  const sub = [work ? `《${work}》` : null, note].filter(Boolean).join("・");
  return (
    <div className="relative flex min-h-17 items-center gap-3 border-b border-paper/16 py-2">
      {no && <span className="w-8 shrink-0 font-display text-2xl text-grad tabular-nums sm:w-10 sm:text-[1.75rem]">{no}</span>}
      <BandArt name={name} className="size-11 rounded-xl sm:size-12 sm:rounded-2xl" />
      <div className="min-w-0 flex-1 leading-snug">
        <Link
          href={`/artist/${id}`}
          className="block truncate font-serif text-[1.0625rem] font-bold after:absolute after:inset-0 hover:text-apricot sm:text-lg"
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
