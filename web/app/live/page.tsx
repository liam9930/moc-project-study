import type { Metadata } from "next";
import Link from "next/link";
import { AuroraScene } from "@/components/three/aurora-scene";
import { ListenButton } from "@/components/listen-controls";
import { LiveList } from "@/components/live-list";
import { StatStrip } from "@/components/stat-strip";
import { getUpcomingShows } from "@/lib/data";
import { amountParts, perPerson, shortCity, showDate } from "@/lib/format";

export const metadata: Metadata = {
  title: "現場",
  description: "受補助的臺灣藝人近期在哪裡演出。聽了喜歡，就去現場。",
};

export default function LivePage() {
  const shows = getUpcomingShows();
  const next = shows[0];
  const bands = new Set(shows.flatMap((s) => s.artists.map((a) => a.id)));
  const cities = new Set(shows.map((s) => shortCity(s.city)));
  const nextTotal = next ? next.artists.reduce((s, a) => s + a.total, 0) : 0;
  const d = next ? showDate(next.start) : null;

  return (
    <div className="mx-auto flex max-w-[90rem] flex-wrap gap-10 px-5 pt-5 md:px-10 md:pt-7">
      <main className="flex min-w-0 flex-[999_1_560px] flex-col gap-5">
        <section>
          <p className="rise kicker text-grad">現場特輯・近期演出</p>
          <h1 className="rise rise-1 mt-1.5 font-serif text-5xl leading-[1.12] font-black tracking-[-0.02em] lg:text-[5rem] lg:leading-[1.04] lg:tracking-[-0.03em]">
            聽了喜歡，<br className="lg:hidden" />
            就去<span className="text-grad">現場</span>。
          </h1>
        </section>
        <StatStrip
          stats={[
            { value: shows.length, unit: "場", label: "近期演出" },
            { value: bands.size, unit: "組", label: "受補助藝人" },
            { value: cities.size, unit: "城", label: [...cities].join("・") },
          ]}
        />
        <LiveList shows={shows} />
        <p className="text-xs text-dim">
          只收 KKTIX、iNDIEVOX 上受補助藝人的售票演出，每天更新。「大家出了」是這組藝人歷年拿到的補助總額。
        </p>
      </main>

      {next && d && (
        <aside className="relative flex min-h-[40rem] flex-[1_1_360px] flex-col overflow-hidden rounded-[2rem] border border-white/12 lg:max-w-[440px]"
          style={{ background: "linear-gradient(180deg, #ff8a5c 0%, #8b3a6a 26%, #3a1446 50%, #0c0812 78%)" }}
        >
          <AuroraScene moon={{ x: 80, side: "left", y: 112, r: 40 }} fallbackMoonClass="left-10 right-auto top-18 size-20" />
          <div className="relative flex justify-between border-b border-paper/40 px-5.5 py-4 text-xs font-bold tracking-[0.16em]">
            <span>最近一場</span>
            <span className="font-en">{d.weekday}</span>
          </div>
          <p aria-hidden className="outline-text relative mt-36 ml-4 font-display text-[8rem] leading-[0.9] [-webkit-text-stroke-color:rgba(255,255,255,.6)]">
            {d.md}
          </p>
          <div className="relative px-5.5 pt-3.5">
            <p className="text-[0.8125rem] text-[#e6daf0]">
              {d.weekday} {d.time}・{next.venue}・{shortCity(next.city)}
            </p>
            <h2 className="mt-1 font-serif text-4xl leading-tight font-black">
              {next.artists.map((a, i) => (
                <span key={a.id}>
                  {i > 0 && " × "}
                  <Link href={`/artist/${a.id}`} className="hover:text-apricot">
                    {a.name}
                  </Link>
                </span>
              ))}
            </h2>
            <p className="mt-0.5 text-[0.8125rem] text-soft">{next.title}</p>
          </div>
          <div className="relative mx-5.5 mt-4">
            <StatStrip
              size="md"
              stats={[
                { ...amountParts(nextTotal), label: "大家出了", grad: true },
                { value: perPerson(nextTotal), unit: "元", label: "平均每人出了", grad: true },
              ]}
            />
          </div>
          <div className="relative mt-auto flex gap-2.5 p-5.5">
            <ListenButton artist={{ id: next.artists[0].id, name: next.artists[0].name, work: null }} label="先聽一首" className="flex-1" />
            <a href={next.url} target="_blank" rel="noreferrer" className="shine press bg-grad inline-flex min-h-13 flex-1 items-center justify-center rounded-full font-bold text-white">
              買票<span className="sr-only">（另開售票頁）</span>
            </a>
          </div>
        </aside>
      )}
    </div>
  );
}
