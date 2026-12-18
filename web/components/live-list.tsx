"use client";

import { cn } from "cn";
import { useEffect, useMemo, useRef, useState } from "react";
import { Chip } from "@/components/chip";
import { Swap, swapTransition } from "@/components/swap";
import { LiveMap } from "@/components/live-map";
import { TicketStub } from "@/components/ticket-stub";
import { shortCity, showDate } from "@/lib/format";
import type { MapVenue, UpcomingShow } from "@/lib/types";

const ALL = "全部";

/** 台北時間的現在，格式同演出的 start。 */
function nowTaipei() {
  return new Intl.DateTimeFormat("sv-SE", {
    timeZone: "Asia/Taipei",
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
    hour: "2-digit",
    minute: "2-digit",
    hour12: false,
  })
    .format(new Date())
    .slice(0, 16);
}

/** 小於 lg 的螢幕：地圖在列表上方，選了一場要把地圖捲回畫面。 */
function scrollMapIntoView(el: HTMLElement | null) {
  if (!el || window.matchMedia("(min-width: 64rem)").matches) return;
  const r = el.getBoundingClientRect();
  if (r.top >= 0 && r.bottom <= window.innerHeight) return;
  const reduce = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
  el.scrollIntoView({ behavior: reduce ? "auto" : "smooth", block: "nearest" });
}

/**
 * 現場頁的主體：左邊是依月份排的票根，右邊是臺灣現場地圖，兩邊連動。
 * 城市篩選同時作用在列表與地圖；點票根的日期（或地圖上的亮點）會在地圖上標出那一場。
 * 清單是 build 當下的；掛載後再把這段時間已經過去的場次拿掉。
 * 小螢幕的順序：標題 → 地圖 → 篩選 → 列表。
 */
export function LiveList({ shows, venues, header, footer }: { shows: UpcomingShow[]; venues: MapVenue[]; header: React.ReactNode; footer?: React.ReactNode }) {
  const [city, setCity] = useState(ALL);
  const [picked, setPicked] = useState<string | null>(null);
  const [now, setNow] = useState<string | null>(null);
  const mapRef = useRef<HTMLDivElement>(null);
  // eslint-disable-next-line react-hooks/set-state-in-effect -- 現在時間只能在瀏覽器裡取，避免和 build 時的 HTML 對不上
  useEffect(() => setNow(nowTaipei()), []);

  const upcoming = useMemo(() => (now ? shows.filter((s) => s.start >= now) : shows), [shows, now]);
  const cities = useMemo(() => {
    const c = new Map<string, number>();
    upcoming.forEach((s) => c.set(shortCity(s.city), (c.get(shortCity(s.city)) ?? 0) + 1));
    return [...c.entries()].sort((a, b) => b[1] - a[1]);
  }, [upcoming]);
  const list = city === ALL ? upcoming : upcoming.filter((s) => shortCity(s.city) === city);
  // 選的那場不在篩選結果裡（或已經過了）就改標第一場
  const selected = list.find((s) => s.url === picked) ?? list[0] ?? null;

  const pickCity = (c: string) =>
    swapTransition(() => {
      setCity(c);
      setPicked(null);
    });
  const pickShow = (s: UpcomingShow, fromList: boolean) => {
    setPicked(s.url);
    if (city !== ALL && shortCity(s.city) !== city) setCity(ALL);
    if (fromList) scrollMapIntoView(mapRef.current);
  };

  return (
    <div className="grid grid-cols-1 gap-5 lg:grid-cols-[minmax(0,1fr)_minmax(0,32rem)] lg:grid-rows-[auto_auto_1fr] lg:gap-x-10 xl:grid-cols-[minmax(0,1fr)_minmax(0,35rem)]">
      <div className="flex flex-col gap-5 lg:col-start-1">{header}</div>

      <div ref={mapRef} className="scroll-mt-4 lg:sticky lg:top-20 lg:col-start-2 lg:row-span-3 lg:row-start-1 lg:self-start">
        <LiveMap
          venues={venues}
          shows={upcoming}
          city={city === ALL ? null : city}
          selected={selected}
          onSelect={(s) => pickShow(s, false)}
          now={now}
          // 大螢幕：一進頁面就看得到整個臺灣。上面扣掉刊頭與留白、下面扣掉播放列
          className="-mx-2.5 md:mx-0 lg:h-[min(54rem,calc(100svh-12.5rem))]"
        />
      </div>

      <div role="group" aria-label="篩選城市" className="-mx-5 flex gap-2 overflow-x-auto px-5 md:mx-0 md:flex-wrap md:px-0 lg:col-start-1">
        <Chip on={city === ALL} onClick={() => pickCity(ALL)}>
          全部 <span className="font-display font-normal opacity-80">{upcoming.length}</span>
        </Chip>
        {cities.map(([c, n]) => (
          <Chip key={c} on={city === c} onClick={() => pickCity(c)}>
            {c} <span className="font-display font-normal opacity-80">{n}</span>
          </Chip>
        ))}
      </div>

      <div className="flex flex-col gap-5 lg:col-start-1">
        <Swap name="live-list" k={city}>
        {list.length === 0 ? (
          <p className="py-16 text-center text-dim">最近好像沒有他們的場次，過幾天再來晃晃。</p>
        ) : (
          <ol className="grid grid-cols-1 gap-x-3.5 xl:grid-cols-2" aria-live="polite">
            {list.map((s, i) => {
              const month = showDate(s.start).month;
              const newMonth = i === 0 || showDate(list[i - 1].start).month !== month;
              return (
                <li key={s.url} className="contents">
                  {newMonth && (
                    <h2 className={cn("col-span-full border-b border-paper/20 pb-1.5 font-display text-lg tracking-[0.04em] text-soft sm:text-xl", i > 0 && "mt-5")}>
                      {month}
                    </h2>
                  )}
                  <TicketStub show={s} selected={s.url === selected?.url} onSelect={() => pickShow(s, true)} className="mt-3" />
                </li>
              );
            })}
          </ol>
        )}
        </Swap>
        {footer}
      </div>
    </div>
  );
}
