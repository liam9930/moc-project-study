import { ViewTransition } from "react";
import { MORPH } from "@/lib/nav";
import type { Metadata } from "next";
import { cn } from "cn";
import Link from "next/link";
import { notFound } from "next/navigation";
import { AlbumPlayer } from "@/components/album-player";
import { BandArt } from "@/components/band-art";
import { FollowButton, HeardButton, ListenButton } from "@/components/listen-controls";
import { StatStrip } from "@/components/stat-strip";
import { TicketStub } from "@/components/ticket-stub";
import { issueUrl, toAD } from "@/lib/constants";
import { artBackground, artGlyph } from "@/lib/art";
import { buildTime, getArtist, getArtistIds } from "@/lib/data";
import { absoluteUrl, jsonLd, musicEventLd, pageMetadata } from "@/lib/seo";
import type { Show } from "@/lib/types";
import { amountParts, formatAmount, formatYears, listenLinks, perPerson, shortProgram } from "@/lib/format";

export const dynamicParams = false;

export function generateStaticParams() {
  return getArtistIds().map((id) => ({ id }));
}

export async function generateMetadata({ params }: PageProps<"/artist/[id]">): Promise<Metadata> {
  const { id } = await params;
  const a = getArtist(id);
  return a
    ? pageMetadata({ title: a.name, description: `${a.name}的作品、演出，和這些年獲得的音樂補助。來聽聽你支持的作品。`, path: `/artist/${id}` })
    : {};
}

/** 搜尋引擎用的結構化資料：音樂人、得過的獎，和近期演出。 */
function artistLd(a: NonNullable<ReturnType<typeof getArtist>>, upcoming: Show[]) {
  const url = absoluteUrl(`/artist/${a.id}`);
  // 只列這組自己得的獎；團員個人以這個團的作品得的獎不算進來
  const awards = [...new Set(a.nominations.filter((n) => n.winner && !n.member).map((n) => `${n.year + 1911} 年${n.award}${n.category}`))];
  return {
    "@context": "https://schema.org",
    "@type": "MusicGroup",
    name: a.name,
    url,
    image: `${url}og.png`,
    ...(awards.length ? { award: awards } : {}),
    ...(upcoming.length
      ? {
          event: upcoming.map((s) => musicEventLd(s, [a])),
        }
      : {}),
  };
}

/**
 * 名字的字級：主視覺的高度是固定的，名字太長會往上長出去被裁掉（「← 全部音樂人」也會被擠出去），
 * 所以依字數分三級。884 位裡 12 字以上的約一百位，最長的五十字。
 */
function nameClass(name: string): string {
  const n = [...name].length;
  if (n <= 12) return "text-5xl md:text-[5.75rem]";
  if (n <= 24) return "text-[2.25rem] md:text-[4rem]";
  return "text-[1.75rem] md:text-5xl";
}

function Kicker({ children }: { children: React.ReactNode }) {
  return <h2 className="kicker mb-1 text-soft">{children}</h2>;
}

export default async function ArtistPage({ params }: PageProps<"/artist/[id]">) {
  const a = getArtist((await params).id);
  if (!a) notFound();

  const now = buildTime();
  const upcoming = a.shows.filter((s) => s.start >= now).sort((x, y) => x.start.localeCompare(y.start));
  const pastCount = a.shows.length - upcoming.length;
  const maxGrant = Math.max(...a.grants.map((g) => g.amount));
  const tag = a.won ? "金曲／金音得獎" : a.nominated ? "金曲／金音入圍過" : null;
  const work = a.work;
  const album = a.album;

  return (
    <>
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: jsonLd(artistLd(a, upcoming)) }} />
      <ViewTransition name={`art-${a.id}`} share={MORPH} default="none">
      <section className="paper-card paper-bleed relative mx-0 mt-0 h-[26rem] overflow-hidden md:mx-5 md:mt-5 md:h-[22.5rem] md:rounded-[2rem]" style={{ background: artBackground(a.name) }}>
        <p aria-hidden className="rise rise-2 absolute -right-8 -bottom-20 font-serif text-[18rem] leading-none font-black text-white/14 md:right-10 md:-bottom-28 md:text-[27rem]">
          {artGlyph(a.name)}
        </p>
        <div aria-hidden className="absolute inset-x-0 bottom-0 h-56 bg-linear-to-b from-transparent via-[#231b5c]/50 to-night/88" />
        <div className="absolute inset-x-5 bottom-5 flex flex-wrap items-end justify-between gap-5 md:inset-x-9 md:bottom-7">
          <div className="min-w-0">
            <p className="kicker text-moon">
              <Link href="/radio" className="tap hover:underline underline-offset-4">
                ← 全部音樂人
              </Link>
              {tag && <span>　{tag}</span>}
            </p>
            <h1 className={cn("rise rise-1 mt-1.5 font-serif leading-[1.08] font-black tracking-[-0.02em] [overflow-wrap:anywhere] md:leading-none md:tracking-[-0.03em]", nameClass(a.name))}>
              {a.name}
            </h1>
          </div>
          <div className="flex w-full gap-2.5 md:w-auto">
            <ListenButton artist={{ id: a.id, name: a.name, work: album?.name ?? work }} albumId={album?.id} className="flex-1 md:min-w-36" />
            <HeardButton id={a.id} name={a.name} className="flex-1 md:min-w-36" />
          </div>
        </div>
      </section>
      </ViewTransition>

      <div className="mx-auto flex max-w-[90rem] flex-wrap gap-10 px-5 pt-6 md:px-10">
        <main className="flex min-w-0 flex-[999_1_560px] flex-col gap-7">
          {album && <AlbumPlayer artist={{ id: a.id, name: a.name, work: album.name }} album={album} />}
          <StatStrip
            stats={[
              { ...amountParts(a.total), label: "歷年獲得補助" },
              { value: a.grants.length, unit: "筆", label: formatYears(a.years.map(toAD)) },
              { value: perPerson(a.total), unit: "元", label: "你出了約" },
              { value: upcoming.length, unit: "場", label: "近期演出" },
            ]}
          />

          <section>
            <Kicker>作品與補助紀錄</Kicker>
            <ol>
              {a.grants.map((g, i) => (
                <li key={i} className="reveal border-b border-paper/16 py-3.5">
                  <div className="flex items-baseline gap-3">
                    <span className="font-display text-[1.625rem] text-grad">{toAD(g.year)}</span>
                    <p className="min-w-0 flex-1 font-serif text-[1.0625rem] font-bold [overflow-wrap:anywhere]">
                      {g.work ? `《${g.work}》` : g.caseName}
                    </p>
                  </div>
                  <div className="mt-2 flex items-center gap-3">
                    <div className="h-2 flex-1 rounded-full bg-white/8">
                      <div className="bg-grad h-full min-w-1.5 rounded-full" style={{ width: `${(g.amount / maxGrant) * 100}%` }} />
                    </div>
                    <span className="font-display tabular-nums">NT${g.amount.toLocaleString("zh-TW")}</span>
                  </div>
                  <p className="mt-1 flex flex-wrap justify-between gap-x-4 text-xs text-dim">
                    <span>
                      {g.funder}・{shortProgram(g.program)}
                      {g.applicant !== a.name && `・申請者：${g.applicant}`}
                    </span>
                    <span>你出了約 {perPerson(g.amount)} 元</span>
                  </p>
                  {g.announcement && (
                    <p className="mt-0.5 text-[0.6875rem] text-dim/80">
                      出處：{g.announcement}
                      {g.publishDate && `（${g.publishDate}）`}
                    </p>
                  )}
                </li>
              ))}
            </ol>
          </section>

          {a.nominations.length > 0 && (
            <section>
              <Kicker>金曲／金音紀錄</Kicker>
              <ul>
                {a.nominations.map((n, i) => (
                  <li key={i} className="flex flex-wrap items-baseline gap-x-3 border-b border-paper/12 py-2 text-sm">
                    <span className="font-display text-base">{n.year}</span>
                    <span>
                      {n.member && <span className="text-soft">團員 {n.member}・</span>}
                      {n.award}・{n.category}
                    </span>
                    {n.work && <span className="text-dim">{n.work}</span>}
                    <span className={n.winner ? "font-bold text-apricot" : "text-dim"}>{n.winner ? "得獎" : "入圍"}</span>
                  </li>
                ))}
              </ul>
            </section>
          )}

          {a.otherFunding.length > 0 && (
            <section>
              <Kicker>其他單位的補助</Kicker>
              <ul>
                {a.otherFunding.map((o) => (
                  <li key={o.funder} className="flex justify-between gap-4 border-b border-paper/12 py-2 text-sm">
                    <span>{o.funder}</span>
                    <span className="whitespace-nowrap tabular-nums">
                      {formatAmount(o.amount)}元・{o.count} 筆
                    </span>
                  </li>
                ))}
              </ul>
              <p className="mt-2 text-xs text-dim">這些單位還沒放進網站的單位切換，所以沒算進上面的累計。</p>
            </section>
          )}

          <p className="text-xs text-dim">
            金額都出自各單位的補助公告。哪個案子是哪組音樂人的，是用名字比對推出來的，難免會認錯人。每人金額只是按人口比例換算，稅金不是專款專用。
            發現哪裡怪怪的？
            <a href={issueUrl("artist.yml", { artist: a.name, title: `音樂人資料：${a.name}` })} className="ml-1 font-bold text-apricot hover:underline">
              回報錯誤
            </a>
          </p>
        </main>

        <aside className="flex flex-[1_1_360px] flex-col gap-6 lg:max-w-[440px]">
          <section>
            <Kicker>近期演出</Kicker>
            {upcoming.length === 0 ? (
              <p className="mt-2 text-sm text-dim">
                最近好像沒有售票演出{pastCount > 0 && `（以前有過 ${pastCount} 場）`}。先按追蹤，有新場次就會出現在「我的」。
              </p>
            ) : (
              upcoming.slice(0, 6).map((s) => (
                <TicketStub key={s.url} show={{ ...s, artists: [{ id: a.id, name: a.name, total: a.total, years: a.years }] }} showArtists={false} className="mt-2.5" />
              ))
            )}
            <FollowButton id={a.id} name={a.name} className="mt-3 w-full" />
          </section>

          <section>
            <Kicker>去哪裡聽</Kicker>
            <div className="mt-2 flex flex-wrap gap-2">
              {listenLinks(a.name).map((l) => (
                <a
                  key={l.label}
                  href={l.href}
                  target="_blank"
                  rel="noreferrer"
                  className="inline-flex min-h-11 items-center rounded-full border border-white/16 px-4 text-sm font-bold hover:bg-white/10"
                >
                  {l.label} 搜尋<span className="sr-only">（另開分頁）</span>
                </a>
              ))}
            </div>
            <p className="mt-2 text-xs text-dim">{album ? "想聽更多作品，可以到各平台的搜尋結果找找。" : "我們還沒對上各平台的音樂人頁面，先帶你去搜尋結果找找。"}</p>
          </section>

          {a.similar.length > 0 && (
            <section>
              <Kicker>也是你的稅金支持的</Kicker>
              <ul className="mt-2.5 grid grid-cols-3 gap-3">
                {a.similar.slice(0, 3).map((s) => (
                  <li key={s.id} className="card relative min-w-0">
                    <BandArt name={s.name} className="aspect-square w-full rounded-[1.125rem]" glyphClass="text-[5.5rem] -right-1.5 -bottom-4" />
                    <Link href={`/artist/${s.id}`} className="mt-1.5 block truncate font-serif text-sm font-bold after:absolute after:inset-0 hover:text-apricot">
                      {s.name}
                    </Link>
                    <span className="block truncate text-xs text-soft">{s.work ? `《${s.work}》` : formatYears(s.years.map(toAD))}</span>
                  </li>
                ))}
              </ul>
            </section>
          )}
        </aside>
      </div>
    </>
  );
}
