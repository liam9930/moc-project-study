"use client";

import { cn } from "cn";
import { useEffect, useMemo, useRef, useState } from "react";
import { Chip } from "@/components/chip";
import { SwapItem, swapTransition } from "@/components/swap";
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

const reduceMotion = () => window.matchMedia("(prefers-reduced-motion: reduce)").matches;

/**
 * 大螢幕：在地圖上點了一個地點，把列表裡那一場捲進畫面（看不到才捲），再亮一下讓人找得到。
 * 小螢幕的地圖下方已經有那一場的票卡，不必捲走。
 */
function bringIntoView(el: HTMLElement | null) {
  if (!el || !window.matchMedia("(min-width: 64rem)").matches) return;
  const r = el.getBoundingClientRect();
  // 上面扣掉刊頭，下面扣掉播放列
  if (r.top < 80 || r.bottom > window.innerHeight - 96) el.scrollIntoView({ behavior: reduceMotion() ? "auto" : "smooth", block: "center" });
  if (reduceMotion()) return;
  el.animate(
    [{ boxShadow: "0 0 0 0 rgb(255 138 92 / 0%)" }, { boxShadow: "0 0 0 6px rgb(255 138 92 / 40%)", offset: 0.3 }, { boxShadow: "0 0 0 14px rgb(255 138 92 / 0%)" }],
    { duration: 900, delay: 250, easing: "ease-out" },
  );
}

/**
 * 現場頁的主體：左邊是依月份排的票根，右邊是臺灣現場地圖，兩邊連動。
 * 城市篩選同時作用在列表與地圖；點票根的日期（或地圖上的亮點）會在地圖上標出那一場。
 * 滑鼠停在票根上，地圖上那個地點跟著放大；停在地圖的地點上，列表裡那幾場跟著亮；點地圖的地點，列表捲到那一場。
 * 清單是 build 當下的；掛載後再把這段時間已經過去的場次拿掉。
 * 小螢幕的順序：標題 → 地圖 → 篩選 → 列表。
 */
export function LiveList({ shows, venues, header, footer }: { shows: UpcomingShow[]; venues: MapVenue[]; header: React.ReactNode; footer?: React.ReactNode }) {
  const [city, setCity] = useState(ALL);
  const [picked, setPicked] = useState<string | null>(null);
  const [now, setNow] = useState<string | null>(null);
  /** 滑鼠停著的演出（停在票根上是一場，停在地圖的地點上是那個地點的全部場次） */
  const [hot, setHot] = useState<string[]>([]);
  /** 從地圖點的那一場，等列表更新完再捲過去；n 讓連點同一場也會再亮一次 */
  const [focus, setFocus] = useState<{ url: string; n: number } | null>(null);
  const mapRef = useRef<HTMLDivElement>(null);
  const stubs = useRef(new Map<string, HTMLDivElement>());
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
    // 從地圖點的：等列表更新好再捲過去，所以和換城市放在同一次更新裡
    const bump = () => !fromList && setFocus((f) => ({ url: s.url, n: (f?.n ?? 0) + 1 }));
    // 點了篩選以外城市的地點：先回到全部，列表照樣重排
    if (city !== ALL && shortCity(s.city) !== city)
      swapTransition(() => {
        setCity(ALL);
        bump();
      });
    else bump();
    if (fromList) scrollMapIntoView(mapRef.current);
  };
  useEffect(() => {
    if (focus) bringIntoView(stubs.current.get(focus.url) ?? null);
  }, [focus]);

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
          hot={hot}
          onHover={setHot}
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
        {/* 換城市時每張票根各自動：留下的滑到新位置，其他的淡出淡入 */}
        {list.length === 0 ? (
          <SwapItem>
            <p className="py-16 text-center text-dim">最近好像沒有他們的場次，過幾天再來晃晃。</p>
          </SwapItem>
        ) : (
          <ol className="grid grid-cols-1 gap-x-3.5 xl:grid-cols-2" aria-live="polite">
            {list.map((s, i) => {
              const month = showDate(s.start).month;
              const newMonth = i === 0 || showDate(list[i - 1].start).month !== month;
              return (
                <li key={s.url} className="contents">
                  {newMonth && (
                    <SwapItem>
                      <h2 className={cn("col-span-full border-b border-paper/20 pb-1.5 font-display text-lg tracking-[0.04em] text-soft sm:text-xl", i > 0 && "mt-5")}>
                        {month}
                      </h2>
                    </SwapItem>
                  )}
                  <SwapItem>
                    <TicketStub
                      ref={(el) => {
                        if (el) stubs.current.set(s.url, el);
                        else stubs.current.delete(s.url);
                      }}
                      show={s}
                      selected={s.url === selected?.url}
                      hot={hot.includes(s.url)}
                      onSelect={() => pickShow(s, true)}
                      onHover={(on) => setHot(on ? [s.url] : [])}
                      className="mt-3"
                    />
                  </SwapItem>
                </li>
              );
            })}
          </ol>
        )}
        {footer}
      </div>
    </div>
  );
}
