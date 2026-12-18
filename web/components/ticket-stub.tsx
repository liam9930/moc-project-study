import Link from "next/link";
import { cn } from "cn";
import { BandArt } from "@/components/band-art";
import { shortCity, showDate, showYears } from "@/lib/format";
import type { Show, UpcomingShow } from "@/lib/types";

/**
 * 演出票根：日期、示意圖、藝人、場地、大家出了多少、買票。
 * 「大家出了」是這組藝人在網站範圍內歷年拿到的補助總額。
 * 給了 onSelect 時，日期變成按鈕（現場頁用來在地圖上標出這一場），點票根空白處也算。
 * hot：滑鼠停在地圖上這一場的地點時，票根跟著亮；onHover 反過來告訴地圖滑鼠停在這張票根上。
 */
export function TicketStub({
  show,
  showArtists = true,
  selected = false,
  hot = false,
  onSelect,
  onHover,
  ref,
  className,
}: {
  show: Show & Pick<UpcomingShow, "artists">;
  showArtists?: boolean;
  selected?: boolean;
  hot?: boolean;
  onSelect?: () => void;
  onHover?: (on: boolean) => void;
  ref?: React.Ref<HTMLDivElement>;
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
      ref={ref}
      onPointerEnter={onHover && ((e) => e.pointerType === "mouse" && onHover(true))}
      onPointerLeave={onHover && (() => onHover(false))}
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
        hot && !selected && "border-lilac/70!",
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

/** 「2023 年獲得補助」：寫年份，不寫金額，金額到藝人頁再看。放不下時只在年份和「獲得補助」之間換行。 */
function FundingLine({ show }: { show: Pick<UpcomingShow, "artists"> }) {
  return (
    <p className="text-xs text-apricot">
      <span className="whitespace-nowrap">{showYears(show.artists)}</span>
      <span className="whitespace-nowrap">獲得補助</span>
    </p>
  );
}
