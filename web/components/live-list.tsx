"use client";

import { useEffect, useMemo, useState } from "react";
import { Chip } from "@/components/chip";
import { TicketStub } from "@/components/ticket-stub";
import { shortCity, showDate } from "@/lib/format";
import type { UpcomingShow } from "@/lib/types";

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

/**
 * 近期演出依月份排成票根，可以依城市篩。
 * 清單是 build 當下的；掛載後再把這段時間已經過去的場次拿掉。
 */
export function LiveList({ shows }: { shows: UpcomingShow[] }) {
  const [city, setCity] = useState(ALL);
  const [now, setNow] = useState<string | null>(null);
  // eslint-disable-next-line react-hooks/set-state-in-effect -- 現在時間只能在瀏覽器裡取，避免和 build 時的 HTML 對不上
  useEffect(() => setNow(nowTaipei()), []);

  const upcoming = useMemo(() => (now ? shows.filter((s) => s.start >= now) : shows), [shows, now]);
  const cities = useMemo(() => {
    const c = new Map<string, number>();
    upcoming.forEach((s) => c.set(shortCity(s.city), (c.get(shortCity(s.city)) ?? 0) + 1));
    return [...c.entries()].sort((a, b) => b[1] - a[1]);
  }, [upcoming]);
  const list = city === ALL ? upcoming : upcoming.filter((s) => shortCity(s.city) === city);

  return (
    <>
      <div role="group" aria-label="篩選城市" className="-mx-5 flex gap-2 overflow-x-auto px-5 md:mx-0 md:flex-wrap md:px-0">
        <Chip on={city === ALL} onClick={() => setCity(ALL)}>
          全部 <span className="font-display font-normal opacity-80">{upcoming.length}</span>
        </Chip>
        {cities.map(([c, n]) => (
          <Chip key={c} on={city === c} onClick={() => setCity(c)}>
            {c} <span className="font-display font-normal opacity-80">{n}</span>
          </Chip>
        ))}
      </div>

      {list.length === 0 ? (
        <p className="py-16 text-center text-dim">目前沒有抓到受補助樂團的近期演出。</p>
      ) : (
        <ol className="grid grid-cols-1 gap-x-3.5 lg:grid-cols-2" aria-live="polite">
          {list.map((s, i) => {
            const month = showDate(s.start).month;
            const newMonth = i === 0 || showDate(list[i - 1].start).month !== month;
            return (
              <li key={s.url} className="contents">
                {newMonth && (
                  <h2 className="col-span-full mt-5 border-b border-paper/20 pb-1.5 font-display text-lg tracking-[0.04em] text-soft sm:text-xl">
                    {month}
                  </h2>
                )}
                <TicketStub show={s} className="mt-3" />
              </li>
            );
          })}
        </ol>
      )}
    </>
  );
}
