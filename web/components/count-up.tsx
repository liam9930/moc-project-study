"use client";

import { useEffect, useLayoutEffect, useRef } from "react";

const useIsoLayoutEffect = typeof window === "undefined" ? useEffect : useLayoutEffect;

/**
 * 數字第一次捲進畫面時從 0 數上去。HTML 裡一開始就是最終的數字（沒有 JS 也看得到），
 * 掛載後才改成 0 再數；「減少動態」的人不數。小數位數、千分位照原本的字串。
 */
export function CountUp({ value }: { value: string }) {
  const ref = useRef<HTMLSpanElement>(null);

  useIsoLayoutEffect(() => {
    const el = ref.current;
    const target = Number(value.replace(/,/g, ""));
    if (!el || !Number.isFinite(target) || target === 0) return;
    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;

    const decimals = value.includes(".") ? value.split(".")[1].length : 0;
    const comma = value.includes(",");
    const fmt = (v: number) =>
      comma ? v.toLocaleString("zh-TW", { minimumFractionDigits: decimals, maximumFractionDigits: decimals }) : v.toFixed(decimals);

    el.textContent = fmt(0);
    let raf = 0;
    const io = new IntersectionObserver(
      ([e]) => {
        if (!e.isIntersecting) return;
        io.disconnect();
        const start = performance.now();
        const dur = 1100;
        const tick = (now: number) => {
          const t = Math.min(1, (now - start) / dur);
          const eased = 1 - Math.pow(1 - t, 4);
          el.textContent = t < 1 ? fmt(target * eased) : value;
          if (t < 1) raf = requestAnimationFrame(tick);
        };
        raf = requestAnimationFrame(tick);
      },
      { threshold: 0.4 },
    );
    io.observe(el);
    return () => {
      io.disconnect();
      cancelAnimationFrame(raf);
      el.textContent = value;
    };
  }, [value]);

  return <span ref={ref}>{value}</span>;
}
