import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { ArtistCard } from "@/components/artist-card";
import { Badge } from "@/components/ui/badge";
import { ISSUE_URL } from "@/lib/constants";
import { getArtist, getArtistIds } from "@/lib/data";
import { formatAmount, formatYears, listenLinks, shortProgram } from "@/lib/format";

export const dynamicParams = false;

export function generateStaticParams() {
  return getArtistIds().map((id) => ({ id }));
}

export async function generateMetadata({ params }: PageProps<"/artist/[id]">): Promise<Metadata> {
  const a = getArtist((await params).id);
  return a ? { title: a.name, description: `${a.name}歷年拿到的流行音樂補助共 ${formatAmount(a.total)}元。` } : {};
}

function Section({ title, children }: { title: string; children: React.ReactNode }) {
  return (
    <section className="border-t py-8">
      <h2 className="mb-4 text-xl font-bold">{title}</h2>
      {children}
    </section>
  );
}

export default async function ArtistPage({ params }: PageProps<"/artist/[id]">) {
  const a = getArtist((await params).id);
  if (!a) notFound();

  return (
    <main className="mx-auto max-w-4xl px-4 sm:px-6">
      <p className="pt-8">
        <Link href="/" className="text-sm text-muted-foreground hover:text-foreground">
          ← 回歌單牆
        </Link>
      </p>

      <header className="py-8">
        <h1 className="text-4xl leading-tight font-black [overflow-wrap:anywhere] sm:text-5xl">{a.name}</h1>
        <p className="mt-3 text-lg">
          歷年補助共 <b className="text-2xl tabular-nums">{formatAmount(a.total)}元</b>
        </p>
        <p className="mt-1 text-muted-foreground">
          {a.grants.length} 筆・{formatYears(a.years.map((y) => y + 1911))}・
          {[...new Set(a.grants.map((g) => g.funder))]
            .map((f) => `${f} ${formatAmount(a.grants.filter((g) => g.funder === f).reduce((s, g) => s + g.amount, 0))}元`)
            .join("、")}
        </p>
        <div className="mt-5 flex flex-wrap gap-2">
          {listenLinks(a.name).map((l) => (
            <a
              key={l.label}
              href={l.href}
              target="_blank"
              rel="noreferrer"
              className="inline-flex min-h-11 items-center rounded-full border px-4 text-sm hover:bg-muted"
            >
              在 {l.label} 搜尋 ↗
            </a>
          ))}
        </div>
      </header>

      <Section title="補助時間軸">
        <ol className="grid gap-3">
          {a.grants.map((g, i) => (
            <li key={i} className="grid grid-cols-[3.5rem_minmax(0,1fr)_auto] gap-x-3 gap-y-1 rounded-lg border p-3">
              <span className="font-bold tabular-nums">{g.year + 1911}</span>
              <div>
                <p className="font-medium">
                  {g.funder}・{shortProgram(g.program)}
                </p>
                {g.work && <p className="text-sm">作品：《{g.work}》</p>}
                <p className="text-sm text-muted-foreground">案名：{g.caseName}</p>
                {g.applicant !== a.name && <p className="text-sm text-muted-foreground">申請者：{g.applicant}</p>}
                <p className="text-xs text-muted-foreground">
                  出處：{g.announcement}（{g.publishDate}）
                </p>
              </div>
              <span className="text-right font-bold whitespace-nowrap tabular-nums">{formatAmount(g.amount)}元</span>
            </li>
          ))}
        </ol>
      </Section>

      {a.nominations.length > 0 && (
        <Section title="金曲／金音紀錄">
          <ul className="grid gap-2">
            {a.nominations.map((n, i) => (
              <li key={i} className="flex flex-wrap items-baseline gap-x-2">
                <span className="tabular-nums">{n.year}</span>
                <span>
                  {n.award}・{n.category}
                </span>
                {n.work && <span className="text-muted-foreground">{n.work}</span>}
                <Badge variant={n.winner ? "default" : "secondary"}>{n.winner ? "得獎" : "入圍"}</Badge>
              </li>
            ))}
          </ul>
        </Section>
      )}

      {a.otherFunding.length > 0 && (
        <Section title="其他單位的補助">
          <ul className="grid gap-1">
            {a.otherFunding.map((o) => (
              <li key={o.funder} className="flex justify-between gap-4">
                <span>{o.funder}</span>
                <span className="whitespace-nowrap tabular-nums">
                  {formatAmount(o.amount)}元・{o.count} 筆
                </span>
              </li>
            ))}
          </ul>
          <p className="mt-3 text-sm text-muted-foreground">這些單位還沒放進網站的單位切換，不算進上面的總額。</p>
        </Section>
      )}

      {a.shows.length > 0 && (
        <Section title="演出紀錄">
          <ul className="grid gap-2">
            {a.shows.slice(0, 20).map((s) => (
              <li key={s.url}>
                <a href={s.url} target="_blank" rel="noreferrer" className="hover:underline">
                  <span className="tabular-nums">{s.start.slice(0, 10)}</span>　{s.venue}（{s.city}）・{s.title} ↗
                </a>
              </li>
            ))}
          </ul>
          <p className="mt-3 text-sm text-muted-foreground">只涵蓋 KKTIX 與 iNDIEVOX 上的售票演出。</p>
        </Section>
      )}

      {a.similar.length > 0 && (
        <Section title="相似的藝人">
          <ul className="grid grid-cols-[repeat(auto-fill,minmax(min(200px,100%),1fr))] gap-3">
            {a.similar.map((s) => (
              <li key={s.id}>
                <ArtistCard a={s} />
              </li>
            ))}
          </ul>
        </Section>
      )}

      <p className="border-t py-6 text-sm text-muted-foreground">
        資料有誤？<a href={ISSUE_URL} className="underline">回報錯誤</a>
      </p>
    </main>
  );
}
