import type { Metadata } from "next";
import { jsonLd, musicEventLd, pageMetadata } from "@/lib/seo";
import { LiveList } from "@/components/live-list";
import { StatStrip } from "@/components/stat-strip";
import { getMapVenues, getUpcomingShows } from "@/lib/data";
import { shortCity } from "@/lib/format";

export const metadata: Metadata = pageMetadata({ title: "現場", description: "曲終耳畔，再會臺前。獲得補助的臺灣音樂人，近期在哪裡演出。", path: "/live" });

export default function LivePage() {
  const shows = getUpcomingShows();
  const bands = new Set(shows.flatMap((s) => s.artists.map((a) => a.id)));
  const cities = new Set(shows.map((s) => shortCity(s.city)));

  // 搜尋引擎用：近期演出各是一個 MusicEvent
  const eventsLd = { "@context": "https://schema.org", "@graph": shows.map((s) => musicEventLd(s, s.artists)) };

  return (
    <main className="mx-auto max-w-[90rem] px-5 pt-5 md:px-10 md:pt-7">
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: jsonLd(eventsLd) }} />
      <LiveList
        shows={shows}
        venues={getMapVenues()}
        header={
          <>
            <section>
              <p className="rise kicker text-grad">現場特輯・近期演出</p>
              <h1 className="rise rise-1 mt-1.5 font-serif whitespace-nowrap text-5xl leading-[1.12] font-black tracking-[-0.02em] lg:text-[5rem] lg:leading-[1.04] lg:tracking-[-0.03em]">
                {/* 平仄：曲終耳畔（仄平仄仄），再會臺前（仄仄平平）；耳畔對臺前。 */}
                曲終耳畔，<br />
                再會<span className="text-grad">臺前</span>。
              </h1>
            </section>
            <StatStrip
              stats={[
                { value: shows.length, unit: "場", label: "近期演出" },
                { value: bands.size, unit: "組", label: "組音樂人" },
                { value: cities.size, unit: "城", label: [...cities].join("・") },
              ]}
            />
          </>
        }
        footer={
          <p className="text-xs text-dim">
            這裡收的是獲得補助的音樂人的售票演出，來自 KKTIX、iNDIEVOX，和文化部藝文活動資料（國家音樂廳、衛武營這類場館，票多在 OPENTIX），每天更新。票卡上的「某年獲得補助」是這組音樂人獲得補助的年份，補助不是給這場演出的；金額在音樂人頁。場館座標來自文化部藝文活動資料、臺北市門牌資料與
            OpenStreetMap（© OpenStreetMap contributors），臺灣輪廓取自 Natural Earth。
          </p>
        }
      />
    </main>
  );
}
