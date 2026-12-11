"use client";

import { useEffect, useRef, useState } from "react";
import { Howl } from "howler";
import confetti from "canvas-confetti";
import { animate, motion, useReducedMotion } from "motion/react";
import { NtCoin, type Coin } from "@/components/nt-coin";
import { formatAmount } from "@/lib/format";
import type { ArtistSummary } from "@/lib/types";
import { amountIn } from "@/lib/wall";

type Phase = "idle" | "dropping" | "showcase" | "leaving";

const sleep = (ms: number) => new Promise((r) => setTimeout(r, ms));
const DROP_MS = 650;
/** 硬幣只是「投錢進去」的動作，不代表金額。 */
const COINS: Coin[] = [50, 10, 5, 1];
const COIN_SCALE = 0.72;

/** 投幣開場：點硬幣 → 硬幣依序投進去，數字跳到當年補助總額 → 展示拿最多的幾組藝人 → 光點爆開，進歌單牆。 */
export function CoinIntro({
  year,
  total,
  featured,
  onDone,
}: {
  /** 民國年 */
  year: number;
  /** 當年補助總額（元） */
  total: number;
  featured: ArtistSummary[];
  onDone: () => void;
}) {
  const reduce = useReducedMotion();
  const ad = year + 1911;
  const [phase, setPhase] = useState<Phase>("idle");
  const [dropped, setDropped] = useState(0);
  const [count, setCount] = useState(0);
  const [spot, setSpot] = useState<number | null>(null);
  const cancelled = useRef(false);
  const sounds = useRef<{ coin: Howl; tick: Howl } | null>(null);
  const slot = useRef<HTMLDivElement>(null);

  useEffect(() => {
    // 開發模式下 React 會掛載 → 卸載 → 再掛載一次，卸載時設成 true，這裡要改回來
    cancelled.current = false;
    sounds.current = {
      coin: new Howl({ src: [`${process.env.NEXT_PUBLIC_BASE_PATH}/sounds/coin.wav`], volume: 0.6 }),
      tick: new Howl({ src: [`${process.env.NEXT_PUBLIC_BASE_PATH}/sounds/tick.wav`], volume: 0.3 }),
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

    // 硬幣一枚接一枚投進去，每枚叮一聲
    for (let i = 0; i < COINS.length; i++) {
      setDropped(i + 1);
      await sleep(reduce ? 0 : 260);
      sounds.current?.coin.play();
      if (cancelled.current) return;
    }
    await sleep(reduce ? 0 : DROP_MS - 260);

    // 數字一路跳到當年總額，跳的時候喀喀響
    let lastTick = 0;
    await animate(0, total, {
      duration: reduce ? 0 : 2.2,
      ease: [0.2, 0.6, 0.3, 1],
      onUpdate: (v) => {
        setCount(Math.round(v));
        const now = performance.now();
        if (now - lastTick > 70) {
          lastTick = now;
          sounds.current?.tick.play();
        }
      },
    });
    if (cancelled.current) return;
    await sleep(reduce ? 0 : 900);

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
      ? `${ad} 年，影視局花了多少錢補助流行音樂？`
      : phase === "dropping"
        ? `${ad} 年，影視局補助流行音樂`
        : "拿最多的是……";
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

      <div className="grid w-full max-w-2xl justify-items-center gap-5 px-6 text-center">
        <p className="text-2xl leading-snug font-bold text-balance sm:text-3xl">{lead}</p>

        {/* 金額：完整位數，跳動時比較有份量 */}
        <div className="grid h-24 content-end" aria-live="polite">
          {phase !== "idle" && (
            <motion.p
              className="leading-none whitespace-nowrap"
              initial={{ opacity: 0, scale: 0.8 }}
              animate={{ opacity: phase === "leaving" ? 0 : 1, scale: 1 }}
            >
              <span className="text-[clamp(2.5rem,11vw,5.5rem)] font-black text-[#f1cd74] tabular-nums" data-testid="total">
                {count.toLocaleString("zh-TW")}
              </span>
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
            className="relative z-10 flex items-end gap-3 rounded-full outline-offset-8"
          >
            {COINS.map((v, i) => (
              <motion.span
                key={i}
                className="relative block"
                animate={
                  i < dropped
                    ? {
                        x: [null, slotOffset(i), slotOffset(i)],
                        y: [null, -30, 110],
                        rotateY: [0, 0, 80],
                        scaleY: [1, 1, 0.15],
                        opacity: [1, 1, 0],
                        transition: { duration: DROP_MS / 1000, times: [0, 0.4, 1], ease: ["easeOut", "easeIn"] },
                      }
                    : { y: [0, -8, 0], transition: { duration: 2.6, delay: i * 0.3, repeat: Infinity, ease: "easeInOut" } }
                }
              >
                <NtCoin value={v} scale={COIN_SCALE} />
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
          點一下硬幣看答案（會有聲音）
        </p>

        <div className="grid min-h-24 content-center gap-1" aria-live="polite">
          {current && (
            <motion.div key={current.id} initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }}>
              <div className="text-3xl font-black sm:text-4xl">{current.name}</div>
              <div className="mt-1 text-[#c9a9b9]">
                {ad} 年拿到{" "}
                <b className="text-lg text-[#ff5d4a] tabular-nums">{formatAmount(amountIn(current, year))}元</b>
              </div>
            </motion.div>
          )}
        </div>
      </div>
    </motion.div>
  );
}

/** 第 i 枚硬幣要往左右移多少，才會對準置中的投幣口。 */
function slotOffset(i: number): number {
  const GAP = 12;
  const widths = COINS.map((v) => NtCoin.size(v) * COIN_SCALE);
  const total = widths.reduce((s, w) => s + w, 0) + GAP * (COINS.length - 1);
  const left = widths.slice(0, i).reduce((s, w) => s + w + GAP, 0);
  return total / 2 - (left + widths[i] / 2);
}
