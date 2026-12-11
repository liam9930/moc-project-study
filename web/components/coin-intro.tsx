"use client";

import { useEffect, useRef, useState } from "react";
import { Howl } from "howler";
import confetti from "canvas-confetti";
import { animate, motion, useReducedMotion } from "motion/react";
import { NtCoin, type Coin } from "@/components/nt-coin";
import { formatPerPerson } from "@/lib/format";
import type { ArtistSummary } from "@/lib/types";
import { perPersonIn } from "@/lib/wall";

type Phase = "idle" | "dropping" | "showcase" | "leaving";

const sleep = (ms: number) => new Promise((r) => setTimeout(r, ms));
const DROP_MS = 650;

/** 金額拆成新臺幣硬幣，面額大的優先：11 元 → 10＋1，19 元 → 10＋5＋1＋1＋1＋1。 */
function toCoins(amount: number): Coin[] {
  const out: Coin[] = [];
  let left = amount;
  for (const d of [50, 10, 5, 1] as const) {
    while (left >= d) {
      out.push(d);
      left -= d;
    }
  }
  return out;
}

/** 投幣開場：點硬幣 → 10 元、1 元依序投進去，數字跳到每年金額 → 輪流展示藝人 → 碎成光點，進歌單牆。 */
export function CoinIntro({
  adYear,
  perYear,
  featured,
  onDone,
}: {
  /** 西元年 */
  adYear: number;
  perYear: number;
  featured: ArtistSummary[];
  onDone: () => void;
}) {
  const reduce = useReducedMotion();
  const coins = toCoins(perYear);
  const [phase, setPhase] = useState<Phase>("idle");
  const [dropped, setDropped] = useState(0);
  const [count, setCount] = useState(0);
  const [spot, setSpot] = useState<number | null>(null);
  const cancelled = useRef(false);
  const sounds = useRef<{ coin: Howl; tick: Howl } | null>(null);
  const slot = useRef<HTMLDivElement>(null);

  useEffect(() => {
    sounds.current = {
      coin: new Howl({ src: ["/sounds/coin.wav"], volume: 0.7 }),
      tick: new Howl({ src: ["/sounds/tick.wav"], volume: 0.35 }),
    };
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && skip();
    window.addEventListener("keydown", onKey);
    return () => {
      cancelled.current = true;
      window.removeEventListener("keydown", onKey);
      sounds.current?.coin.unload();
      sounds.current?.tick.unload();
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps -- 只在掛載時設定一次
  }, []);

  function skip() {
    cancelled.current = true;
    onDone();
  }

  async function play() {
    if (phase !== "idle") return;
    setPhase("dropping");

    // 一枚一枚投：硬幣掉進投幣口 → 叮一聲 → 數字往上加
    let total = 0;
    for (let i = 0; i < coins.length; i++) {
      setDropped(i + 1);
      // 掉落動畫由硬幣元件依 dropped 播放，這裡只等它播完
      await sleep(reduce ? 0 : DROP_MS);
      if (cancelled.current) return;
      sounds.current?.coin.play();
      const from = total;
      total += coins[i];
      let last = from;
      await animate(from, total, {
        duration: reduce ? 0 : coins[i] >= 10 ? 0.9 : 0.35,
        ease: "easeOut",
        onUpdate: (v) => {
          const n = Math.round(v);
          if (n !== last) {
            last = n;
            setCount(n);
            sounds.current?.tick.play();
          }
        },
      });
      if (cancelled.current) return;
      await sleep(reduce ? 0 : 250);
    }

    setPhase("showcase");
    for (let i = 0; i < featured.length; i++) {
      setSpot(i);
      await sleep(reduce ? 1200 : 1600);
      if (cancelled.current) return;
    }

    setPhase("leaving");
    const r = slot.current?.getBoundingClientRect();
    confetti({
      particleCount: 180,
      spread: 110,
      startVelocity: 38,
      origin: r ? { x: (r.left + r.width / 2) / innerWidth, y: r.top / innerHeight } : undefined,
      colors: ["#f1cd74", "#d7dde2", "#ff5d4a", "#fff1c9"],
      shapes: ["circle"],
      scalar: 0.8,
      zIndex: 60,
      disableForReducedMotion: true,
    });
    onDone();
  }

  const lead =
    phase === "idle"
      ? `${adYear} 年，你繳的稅裡大約有 ${perYear} 元給了流行音樂`
      : phase === "dropping"
        ? "這是你每年分攤的金額"
        : "做出了這些音樂……";
  const current = spot !== null ? featured[spot] : null;

  return (
    <motion.div
      role="dialog"
      aria-label="開場"
      className="fixed inset-0 z-50 grid place-items-center bg-[radial-gradient(70%_60%_at_50%_45%,#3a1430,#1f0b18_75%)] text-[#f6e9ef]"
      initial={{ opacity: 1 }}
      exit={{ opacity: 0, transition: { duration: 0.8 } }}
    >
      <button
        type="button"
        onClick={skip}
        className="absolute top-4 right-4 min-h-11 rounded-full border border-white/25 px-5 text-sm text-[#c9a9b9] hover:text-white"
      >
        跳過開場
      </button>

      <div className="grid w-full max-w-xl justify-items-center gap-5 px-6 text-center">
        <p className="text-2xl leading-snug font-bold text-balance sm:text-3xl">{lead}</p>

        {/* 金額 */}
        <div className="grid h-24 content-end" aria-live="polite">
          {phase !== "idle" && (
            <motion.p
              className="leading-none"
              initial={{ opacity: 0, scale: 0.8 }}
              animate={{ opacity: phase === "leaving" ? 0 : 1, scale: 1 }}
            >
              <span className="text-8xl font-black text-[#f1cd74] tabular-nums">{count}</span>
              <span className="ml-1 text-xl">元</span>
            </motion.p>
          )}
        </div>

        {/* 硬幣與投幣口 */}
        <div className="flex flex-col items-center gap-5 pt-4" style={{ perspective: 600 }}>
          <button
            type="button"
            onClick={play}
            disabled={phase !== "idle"}
            aria-label="投下硬幣，開始"
            className="relative z-10 flex items-end gap-4 rounded-full outline-offset-8"
          >
            {coins.map((v, i) => (
              <motion.span
                key={i}
                className="relative block"
                animate={
                  i < dropped
                    ? {
                        // 移到投幣口正上方再掉進去
                        x: [null, slotOffset(coins, i), slotOffset(coins, i)],
                        y: [null, -30, 110],
                        rotateY: [0, 0, 80],
                        scaleY: [1, 1, 0.15],
                        opacity: [1, 1, 0],
                        transition: { duration: DROP_MS / 1000, times: [0, 0.4, 1], ease: ["easeOut", "easeIn"] },
                      }
                    : { y: [0, -8, 0], transition: { duration: 2.6, delay: i * 0.3, repeat: Infinity, ease: "easeInOut" } }
                }
              >
                <NtCoin value={v} />
                {phase === "idle" && (
                  <motion.span
                    aria-hidden
                    className="pointer-events-none absolute inset-0 rounded-full border-2 border-[#f1cd74]"
                    initial={{ scale: 1, opacity: 0.5 }}
                    animate={{ scale: 1.7, opacity: 0 }}
                    transition={{ duration: 2.4, delay: i * 0.8, repeat: Infinity, ease: "easeOut" }}
                  />
                )}
              </motion.span>
            ))}
          </button>
          <div
            ref={slot}
            className={`h-3.5 w-40 rounded-full bg-[#0d0409] transition-shadow duration-200 ${
              dropped === 0
                ? "shadow-[inset_0_3px_6px_#000]"
                : "shadow-[inset_0_3px_6px_#000,0_0_26px_6px_rgba(255,93,74,.7)]"
            }`}
          />
        </div>

        <p className={`text-[15px] text-[#c9a9b9] transition-opacity ${phase === "idle" ? "" : "opacity-0"}`}>
          點一下硬幣，看看你的錢做出了什麼（會有聲音）
        </p>

        <div className="grid min-h-24 content-center gap-1" aria-live="polite">
          {current && (
            <motion.div key={current.id} initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }}>
              <div className="text-3xl font-black sm:text-4xl">{current.name}</div>
              <div className="mt-1 text-[#c9a9b9]">
                {adYear} 年，每個人為他們出了{" "}
                <b className="text-lg text-[#ff5d4a] tabular-nums">{formatPerPerson(perPersonIn(current, adYear - 1911))}</b> 元
              </div>
            </motion.div>
          )}
        </div>
      </div>
    </motion.div>
  );
}

/** 第 i 枚硬幣要往左右移多少，才會對準置中的投幣口。 */
function slotOffset(coins: Coin[], i: number): number {
  const GAP = 16;
  const widths = coins.map((v) => NtCoin.size(v));
  const total = widths.reduce((s, w) => s + w, 0) + GAP * (coins.length - 1);
  const left = widths.slice(0, i).reduce((s, w) => s + w + GAP, 0);
  return total / 2 - (left + widths[i] / 2);
}
