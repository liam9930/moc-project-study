"use client";

import { Suspense, useEffect, useState } from "react";
import { AnimatePresence, MotionConfig } from "motion/react";
import { CoinIntro } from "@/components/coin-intro";
import { Wall } from "@/components/wall";
import type { ArtistSummary, OtherGrant, SiteStats } from "@/lib/types";

const SEEN_KEY = "taxPlaylist.introSeen";

type IntroState = "checking" | "show" | "done";

export function Home({
  list,
  others,
  stats,
  featured,
}: {
  list: ArtistSummary[];
  others: OtherGrant[];
  stats: SiteStats;
  featured: ArtistSummary[];
}) {
  // 開場用影視局最新一年
  const moc = stats.funders.find((f) => f.key === "moc")!;
  const latest = moc.years[moc.years.length - 1];
  const [intro, setIntro] = useState<IntroState>("checking");
  // 每次開場結束就換一個值，讓卡片重新播一次進場動畫
  const [reveal, setReveal] = useState(0);

  useEffect(() => {
    let seen = false;
    try {
      seen = localStorage.getItem(SEEN_KEY) === "1";
    } catch {}
    // eslint-disable-next-line react-hooks/set-state-in-effect -- localStorage 只能在掛載後讀
    setIntro(seen ? "done" : "show");
  }, []);

  function finishIntro() {
    try {
      localStorage.setItem(SEEN_KEY, "1");
    } catch {}
    setIntro("done");
    setReveal((r) => r + 1);
  }

  return (
    <MotionConfig reducedMotion="user">
      {/* 還沒讀到 localStorage 前先蓋住，避免第一次來的人先看到歌單牆再跳出開場 */}
      {intro === "checking" && <div className="fixed inset-0 z-40 bg-[#1f0b18]" aria-hidden />}
      <AnimatePresence>
        {intro === "show" && (
          <CoinIntro
            year={latest.year}
            total={latest.total}
            featured={featured}
            onDone={finishIntro}
          />
        )}
      </AnimatePresence>
      <Suspense fallback={<p className="p-10 text-muted-foreground">載入歌單中……</p>}>
        <Wall list={list} others={others} stats={stats} reveal={reveal} onReplay={() => setIntro("show")} />
      </Suspense>
    </MotionConfig>
  );
}
