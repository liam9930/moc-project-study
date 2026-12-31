import type { Metadata } from "next";
import { SITE_DESCRIPTION, pageMetadata } from "@/lib/seo";
import Link from "next/link";
import { AuroraScene } from "@/components/three/aurora-scene";
import { IntroOverlay } from "@/components/intro-overlay";
import { HeardButton, HeardCount, ListenButton } from "@/components/listen-controls";
import { StatStrip } from "@/components/stat-strip";
import { TicketStub } from "@/components/ticket-stub";
import { TocRow } from "@/components/toc-row";
import { DEFAULT_FUNDER, LAST_YEAR, funderInfo, toAD } from "@/lib/constants";
import { getArtist, getArtistList, getStats, getUpcomingShows } from "@/lib/data";
import { amountParts, formatAmount, perPerson, shortProgram } from "@/lib/format";
import type { UpcomingShow } from "@/lib/types";
import { INTRO_SHOW_SCRIPT } from "@/lib/intro";
import { amountIn, cellsIn, workIn } from "@/lib/wall";

export const metadata: Metadata = pageMetadata({ description: SITE_DESCRIPTION, path: "/" });

/** 目錄列幾組（封面故事之外）。 */
const TOC_COUNT = 12;

export default function HomePage() {
  const list = getArtistList();
  const stats = getStats();
  const shows = getUpcomingShows();
  const funder = funderInfo(DEFAULT_FUNDER);
  const latest = stats.funders.find((f) => f.key === DEFAULT_FUNDER)!.years.at(-1)!;
  const scope = { funder: DEFAULT_FUNDER, year: LAST_YEAR } as const;

  // 本期：最新一年影視局補助、有作品名稱的，依金額排。
  // 頁面上不寫「金額最高」，避免公開用金額替音樂人排名。
  const picks = list
    .filter((a) => amountIn(a, scope) > 0 && workIn(a, scope))
    .sort((a, b) => amountIn(b, scope) - amountIn(a, scope));
  const cover = picks[0];
  const toc = picks.slice(1, TOC_COUNT + 1);
  const coverAmount = amountIn(cover, scope);
  const coverWork = workIn(cover, scope)!;
  const coverProgram = cellsIn(cover, scope)[0]?.programs[0];
  // 補助常是給整套計畫（行銷、巡演、品牌經營），不只一張作品，所以寫出公告上的案名
  const coverCases = getArtist(cover.id)!.grants.filter((g) => g.funder === funder.name && g.year === LAST_YEAR).map((g) => g.caseName);
  const coverShow = shows.find((s) => s.artists.some((a) => a.id === cover.id));
  // 每組藝人最近的一場
  const showSoon = new Map<string, UpcomingShow>();
  for (const s of shows) for (const a of s.artists) if (!showSoon.has(a.id)) showSoon.set(a.id, s);

  return (
    // 小螢幕的順序：標題與數字 → 封面故事（01）→ 目錄（02 起）；大螢幕封面故事在右欄
    <main className="mx-auto grid max-w-[90rem] grid-cols-1 gap-x-10 gap-y-6 px-5 pt-5 md:px-10 md:pt-7 lg:grid-cols-[minmax(0,1fr)_minmax(0,460px)] lg:grid-rows-[auto_1fr]">
      {/* 開場導覽：第一次來先看夜晚立體書。腳本要在首頁內容之前跑，才不會先閃一下首頁 */}
      <script dangerouslySetInnerHTML={{ __html: INTRO_SHOW_SCRIPT }} />
      <IntroOverlay />
      <div className="flex min-w-0 flex-col gap-6 lg:col-start-1">
        <section>
          <p className="rise kicker text-grad">本期特輯・稅與歌</p>
          {/* 平仄：涓滴成海（平平平仄），處處弦歌（仄仄平平）；一句說一點一滴聚起來，一句說各地都有歌。 */}
          <h1 className="rise rise-1 mt-1.5 font-serif whitespace-nowrap text-[3.25rem] leading-[1.08] font-black tracking-[-0.02em] sm:text-7xl lg:text-[5.75rem] lg:leading-[1.02] lg:tracking-[-0.03em]">
            涓滴成海，
            <br />
            處處<span className="text-grad">弦歌</span>。
          </h1>
          <p className="rise rise-2 mt-4 max-w-xl text-soft">
            {toAD(LAST_YEAR)} 年，{funder.full}投入 {formatAmount(latest.total)}元補助{funder.subject}。你有沒有想過，這裡面也有你繳的一小份？戴上耳機，聽聽這些年長出了哪些歌。
          </p>
        </section>

        <StatStrip
          className="rise rise-3"
          stats={[
            { ...amountParts(latest.total), label: `${toAD(LAST_YEAR)} 年${funder.name}補助` },
            { value: latest.artistCount, label: "組今年獲得補助" },
            { value: list.length, label: "組歷年獲得補助" },
            { value: <HeardCount />, unit: "組", label: "你已聽過", grad: true },
          ]}
        />
      </div>

      <section className="min-w-0 lg:col-start-1">
        <div className="mb-1 flex items-baseline justify-between">
          <h2 className="kicker text-soft">本期目錄</h2>
          <Link href="/radio" className="tap text-[0.8125rem] font-bold text-apricot hover:underline">
            全部 {list.length} 組
          </Link>
        </div>
        {/* 1024–1279px 時封面故事占掉右欄，左欄放不下兩欄目錄（名字會被擠到看不見），xl 才分兩欄 */}
        <div className="grid grid-cols-1 gap-x-8 xl:grid-cols-2">
          {toc.map((a, i) => {
            const s = showSoon.get(a.id);
            const cell = cellsIn(a, scope)[0];
            return (
              <TocRow
                key={a.id}
                morph
                no={String(i + 2).padStart(2, "0")}
                id={a.id}
                name={a.name}
                work={workIn(a, scope)}
                note={s ? `${s.start.slice(5, 10).replace("-", "/")} ${s.venue}` : a.won ? "金曲／金音得獎" : a.nominated ? "金曲／金音入圍" : cell ? shortProgram(cell.programs[0]) : undefined}
                amount={amountIn(a, scope)}
              />
            );
          })}
        </div>
      </section>

      {/* 年度焦點（設計稿上的封面故事）：本年度補助最多、有作品名稱的一組 */}
      <aside className="paper-card bg-aurora relative row-start-2 flex flex-col overflow-hidden rounded-[2rem] border border-white/12 lg:col-start-2 lg:row-span-2 lg:row-start-1 lg:min-h-[42rem]">
        <AuroraScene />
        <div className="relative flex justify-between border-b border-paper/40 px-5.5 py-4 text-xs font-bold tracking-[0.16em]">
          <span>{toAD(LAST_YEAR)} 年度焦點</span>
          <span className="font-en">01 / {picks.length}</span>
        </div>
        <div className="relative h-64 px-5.5">
          <p aria-hidden className="outline-text absolute top-8 left-4 font-display text-[9rem] leading-none">
            01
          </p>
          <p className="relative pt-3.5 text-xs font-bold tracking-[0.2em]">
            {cover.name}・{toAD(LAST_YEAR)}
          </p>
          <h2 className="absolute right-5.5 bottom-0 left-5.5 text-right font-serif text-5xl leading-tight font-black [overflow-wrap:anywhere] [text-shadow:0_4px_30px_rgba(7,5,10,.5)] sm:text-6xl">
            {coverWork}
          </h2>
        </div>
        <div className="relative mx-5.5 mt-4">
          <StatStrip
            size="md"
            stats={[
              { ...amountParts(coverAmount), label: `${toAD(LAST_YEAR)} 年獲得的補助` },
              { value: perPerson(coverAmount), unit: "元", label: "你出了約" },
            ]}
          />
          <p className="mt-2 text-xs text-soft">
            本期焦點：{toAD(LAST_YEAR)} 年獲得{funder.name}補助的音樂人{cover.won ? "，也曾在金曲／金音得獎" : cover.nominated ? "，也曾入圍金曲／金音" : ""}。
            {coverProgram && <>補助項目：{shortProgram(coverProgram)}{coverCases.length > 0 && `，用於「${coverCases.join("」「")}」`}。</>}
          </p>
        </div>
        <div className="relative flex flex-wrap gap-2.5 px-5.5 pt-5">
          <ListenButton artist={{ id: cover.id, name: cover.name, work: coverWork }} label="聽聽你支持的作品" className="flex-1 whitespace-nowrap" />
          <HeardButton id={cover.id} name={cover.name} className="flex-1" />
        </div>
        <p className="relative px-5.5 pt-3 pb-5.5 text-sm">
          <Link href={`/artist/${cover.id}`} className="tap font-bold text-apricot hover:underline">
            認識 {cover.name}：作品、演出與補助 →
          </Link>
        </p>
        {coverShow && (
          <div className="relative mt-auto p-5.5">
            <TicketStub show={coverShow} showArtists={false} />
          </div>
        )}
      </aside>
    </main>
  );
}
