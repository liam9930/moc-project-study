"use client";

import { useMemo, useState } from "react";
import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { AuroraScene } from "@/components/three/aurora-scene";
import { BandArt } from "@/components/band-art";
import { FlipCard } from "@/components/flip-card";
import { StatStrip } from "@/components/stat-strip";
import { TicketStub } from "@/components/ticket-stub";
import { TocRow } from "@/components/toc-row";
import { LAST_YEAR, SITE_NAME, toAD } from "@/lib/constants";
import { amountParts, perPerson } from "@/lib/format";
import { listenActions, useListen } from "@/lib/listen-store";
import { drawShareCard } from "@/lib/share-card";
import type { ArtistLite, UpcomingShow } from "@/lib/types";

/**
 * 我的：聽過哪些、這些藝人拿了多少、追蹤的演出、分享。
 * 網址帶 ?ids= 時是別人分享來的歌單，先列那份。
 */
export function Mine({ list, shows }: { list: ArtistLite[]; shows: UpcomingShow[] }) {
  const { heard, follow } = useListen();
  const params = useSearchParams();
  const [copied, setCopied] = useState(false);
  const [card, setCard] = useState<"idle" | "making" | "saved" | "failed">("idle");
  const byId = useMemo(() => new Map(list.map((a) => [a.id, a])), [list]);

  const mine = heard.map((id) => byId.get(id)).filter((a): a is ArtistLite => !!a);
  const shared = (params.get("ids") ?? "")
    .split(",")
    .map((id) => byId.get(id))
    .filter((a): a is ArtistLite => !!a);
  const total = mine.reduce((s, a) => s + a.total, 0);
  const followed = shows.filter((s) => s.artists.some((a) => follow.includes(a.id)));
  const pct = list.length ? (mine.length / list.length) * 100 : 0;

  async function share() {
    // 部署在子路徑（GitHub Pages 的 /web/）時要接上 basePath
    const url = `${location.origin}${process.env.NEXT_PUBLIC_BASE_PATH ?? ""}/mine/?ids=${mine.map((a) => a.id).join(",")}`;
    try {
      if (navigator.share) await navigator.share({ title: `我的${SITE_NAME}`, url });
      else await navigator.clipboard.writeText(url);
      setCopied(true);
    } catch {}
  }

  /** 直式圖卡：能分享檔案的（多半是手機）叫出分享選單，其他的直接下載。 */
  async function saveCard() {
    setCard("making");
    try {
      const home = `${location.host}${process.env.NEXT_PUBLIC_BASE_PATH ?? ""}`;
      const blob = await drawShareCard({ artists: mine, year: toAD(LAST_YEAR), siteName: SITE_NAME, siteUrl: home });
      const file = new File([blob], `${SITE_NAME}-${toAD(LAST_YEAR)}.png`, { type: "image/png" });
      if (navigator.canShare?.({ files: [file] })) {
        await navigator.share({ files: [file], title: `我的${SITE_NAME}` });
      } else {
        const a = document.createElement("a");
        a.href = URL.createObjectURL(blob);
        a.download = file.name;
        a.click();
        setTimeout(() => URL.revokeObjectURL(a.href), 1000);
      }
      setCard("saved");
    } catch (e) {
      // 使用者自己關掉分享選單不算失敗
      setCard(e instanceof DOMException && e.name === "AbortError" ? "idle" : "failed");
    }
  }

  return (
    <div className="mx-auto flex max-w-[90rem] flex-wrap gap-10 px-5 pt-5 md:px-10 md:pt-7">
      <main className="flex min-w-0 flex-[999_1_560px] flex-col gap-6">
        {shared.length > 0 && (
          <section className="paper-card glass relative rounded-[1.75rem] p-5">
            <p className="kicker text-grad">朋友分享的稅金歌單</p>
            <h2 className="mt-1 font-serif text-2xl font-black">朋友聽了這 {shared.length} 組，換你聽聽看？</h2>
            <ol className="mt-2 grid grid-cols-1 gap-x-8 lg:grid-cols-2">
              {shared.map((a) => (
                <li key={a.id}>
                  <TocRow id={a.id} name={a.name} work={a.work} amount={a.total} />
                </li>
              ))}
            </ol>
          </section>
        )}

        <section>
          <p className="rise kicker text-grad">你的 {toAD(LAST_YEAR)} 稅金歌單</p>
          {/* 平仄：心意早到（平仄仄仄），歌慢慢聽（平仄仄平）；心意對歌，到對聽。 */}
          <h1 className="rise rise-1 mt-1.5 font-serif whitespace-nowrap text-[2.75rem] leading-[1.14] font-black tracking-[-0.02em] lg:text-[5rem] lg:leading-[1.04] lg:tracking-[-0.03em]">
            心意早到，
            <br />
            歌<span className="text-grad">慢慢聽</span>。
          </h1>
          <p className="rise rise-2 mt-3 text-soft">
            到今天為止，你已經聽了 <span className="font-display text-3xl text-grad">{mine.length}</span> 組。
          </p>
          <div className="mt-4 h-1.5 rounded-full bg-white/14">
            <div className="bg-grad h-full min-w-2 rounded-full" style={{ width: `${pct}%` }} />
          </div>
          <p className="mt-1.5 flex justify-between text-xs text-dim sm:text-[0.8125rem]">
            <span>
              {mine.length} / {list.length} 組臺灣音樂人
            </span>
            <span>還有 {list.length - mine.length} 組在等你</span>
          </p>
        </section>

        <StatStrip
          stats={[
            { ...amountParts(total), label: "聽過的這些音樂人，歷年補助合計" },
            { value: perPerson(total), unit: "元", label: "按人口換算，你出了約", grad: true },
          ]}
        />

        <section>
          <h2 className="kicker mb-1 text-soft">聽過了</h2>
          {mine.length === 0 ? (
            <p className="py-6 text-dim">
              這裡還空空的。去
              <Link href="/radio" className="mx-1 font-bold text-apricot hover:underline">
                音樂人
              </Link>
              挑一組來聽，聽完按「聽過了」，就會記在這裡。
            </p>
          ) : (
            <ul className="mt-3 grid grid-cols-[repeat(auto-fill,minmax(8rem,1fr))] gap-x-3.5 gap-y-4">
              {mine.map((a) => (
                <FlipCard
                  key={a.id}
                  className="card relative min-w-0"
                  face={<BandArt name={a.name} className="aspect-square w-full rounded-[1.25rem] transition-transform duration-500 group-hover:scale-[1.02]" glyphClass="text-[6.5rem] -right-1.5 -bottom-5" />}
                >
                  <Link href={`/artist/${a.id}`} className="mt-2 block truncate font-serif text-[0.9375rem] font-bold after:absolute after:inset-0 hover:text-apricot">
                    {a.name}
                  </Link>
                  {a.work && <p className="truncate text-xs text-soft">《{a.work}》</p>}
                  <button
                    type="button"
                    onClick={() => listenActions.toggleHeard(a.id)}
                    className="relative z-10 mt-0.5 min-h-8 text-xs text-dim hover:text-paper"
                  >
                    移除<span className="sr-only"> {a.name}</span>
                  </button>
                </FlipCard>
              ))}
            </ul>
          )}
        </section>
      </main>

      <aside className="flex flex-[1_1_360px] flex-col gap-5 lg:max-w-[440px]">
        <h2 className="kicker text-soft">分享預覽</h2>
        <div className="paper-card bg-aurora relative aspect-[4/5] overflow-hidden rounded-[1.75rem] border border-white/14">
          <AuroraScene />
          <div className="absolute inset-x-5.5 top-4.5 flex justify-between border-b border-paper/45 pb-2.5 text-xs font-bold">
            <span className="font-serif text-[0.9375rem] font-black">{SITE_NAME}</span>
            <span className="font-en tracking-[0.14em]">MY {toAD(LAST_YEAR)}</span>
          </div>
          <div className="absolute inset-x-5.5 bottom-5.5">
            <p className="text-[0.8125rem] text-[#e6daf0]">我的 {toAD(LAST_YEAR)} 稅金歌單，至今聽了</p>
            <p className="font-display text-[7.5rem] leading-[0.95]">
              {mine.length}
              <span className="font-serif text-3xl font-black"> 組</span>
            </p>
            <p className="mt-2 truncate border-t border-paper/45 pt-2.5 font-serif font-bold">
              {mine.length ? `${mine.slice(0, 3).map((a) => a.name).join("、")}${mine.length > 3 ? "⋯⋯" : ""}` : "第一組，還在等你挑"}
            </p>
          </div>
        </div>
        <button
          type="button"
          disabled={mine.length === 0}
          onClick={share}
          className="shine press bg-grad min-h-13.5 rounded-full font-bold text-white disabled:opacity-40"
        >
          {copied ? "已複製連結 ✓" : "分享我的稅金歌單"}
        </button>
        <button
          type="button"
          disabled={mine.length === 0 || card === "making"}
          onClick={saveCard}
          className="press glass -mt-2 min-h-12 rounded-full font-bold text-paper disabled:opacity-40"
        >
          {card === "making" ? "圖卡畫好中⋯⋯" : card === "saved" ? "圖卡好了 ✓" : card === "failed" ? "沒畫成功，再試一次？" : "存成直式圖卡"}
        </button>
        <p className="text-xs text-dim" aria-live="polite">
          放心，紀錄只存在你自己的瀏覽器，不用登入。分享出去的連結和圖卡，只會帶著音樂人名單。
        </p>

        <section>
          <h2 className="kicker text-soft">追蹤的現場</h2>
          {followed.length === 0 ? (
            <p className="mt-2 text-sm text-dim">在音樂人頁按「追蹤演出」，他們有新場次就會出現在這裡。</p>
          ) : (
            followed.map((s) => <TicketStub key={s.url} show={s} className="mt-2.5" />)
          )}
        </section>
      </aside>
    </div>
  );
}
