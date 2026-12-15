import Link from "next/link";
import { cn } from "cn";
import { BandArt } from "@/components/band-art";
import { formatAmount, shortCity, showDate, showFunding } from "@/lib/format";
import type { Show, UpcomingShow } from "@/lib/types";

/**
 * 演出票根：日期、示意圖、藝人、場地、大家出了多少、買票。
 * 「大家出了」是這組藝人在網站範圍內歷年拿到的補助總額。
 * 給了 onSelect 時，日期變成按鈕（現場頁用來在地圖上標出這一場），點票根空白處也算。
 */
export function TicketStub({
  show,
  showArtists = true,
  selected = false,
  onSelect,
  className,
}: {
  show: Show & Pick<UpcomingShow, "artists">;
  showArtists?: boolean;
  selected?: boolean;
  onSelect?: () => void;
  className?: string;
}) {
  const d = showDate(show.start);
  const lead = show.artists[0];
  const date = (
    <>
      <span className="block font-display text-[1.625rem] tabular-nums sm:text-3xl">{d.md}</span>
      <span className="mt-1 block text-[0.6875rem] font-bold text-soft">
        {d.weekday} {d.time}
      </span>
    </>
  );
  const perf = "ticket-perf border-r-[1.5px] border-dashed border-paper/45 pr-2.5 text-center leading-none";
  return (
    <div
      onClick={
        onSelect &&
        ((e) => {
          if (!(e.target as HTMLElement).closest("a, button")) onSelect();
        })
      }
      className={cn(
        "ticket card reveal glass grid grid-cols-[4rem_minmax(0,1fr)_auto] items-center gap-3 rounded-[1.25rem] p-3 sm:gap-3.5",
        showArtists && "sm:grid-cols-[4.5rem_auto_minmax(0,1fr)_auto]",
        onSelect && "cursor-pointer",
        selected && "border-peach! bg-peach/12!",
        className,
      )}
    >
      {onSelect ? (
        <button
          type="button"
          onClick={onSelect}
          aria-pressed={selected}
          aria-label={`在地圖上看 ${d.md} ${show.venue}`}
          className={cn(perf, "min-h-12 rounded-l-xl", selected && "border-apricot")}
        >
          {date}
        </button>
      ) : (
        <p className={perf}>{date}</p>
      )}
      {showArtists && lead && <BandArt name={lead.name} className="hidden size-13 rounded-2xl sm:block" />}
      <div className="min-w-0 leading-snug">
        {showArtists ? (
          <p className="truncate font-serif text-base font-bold">
            {show.artists.map((a, i) => (
              <span key={a.id}>
                {i > 0 && " × "}
                <Link href={`/artist/${a.id}`} className="hover:text-apricot">
                  {a.name}
                </Link>
              </span>
            ))}
          </p>
        ) : (
          <p className="truncate font-serif text-base font-bold">
            {show.venue}・{shortCity(show.city)}
          </p>
        )}
        <p className="truncate text-xs text-dim">{showArtists ? `${show.venue}・${shortCity(show.city)}` : show.title}</p>
        {showArtists && lead && <FundingLine show={show} />}
      </div>
      <a
        href={show.url}
        target="_blank"
        rel="noreferrer"
        className="ticket-buy shine bg-grad inline-flex min-h-11 items-center rounded-full px-4 text-sm font-bold text-white"
      >
        買票<span className="sr-only">：{show.title}（另開售票頁）</span>
      </a>
    </div>
  );
}

/** 「2019–2026 年獲得大家 200 萬元補助」：寫出年份與「大家」，才不會被看成這場演出的收入。 */
function FundingLine({ show }: { show: Pick<UpcomingShow, "artists"> }) {
  const f = showFunding(show.artists);
  return (
    <p className="text-xs text-apricot">
      {f.years}獲得大家 <span className="whitespace-nowrap">{formatAmount(f.total)}元</span>補助
    </p>
  );
}
