"use client";

import { useEffect, useRef } from "react";

/**
 * 全站頂端的紫色光暈。捲動時比內容慢一點往下（CSS 的捲動動畫，見 globals.css 的 .aurora-glow），
 * 用滑鼠的人移動時光暈會往反方向偏一點點，像隔著一層夜空。
 * 觸控螢幕和「減少動態」的人不跟滑鼠。
 */
export function AuroraGlow() {
  const ref = useRef<HTMLDivElement>(null);
  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    if (!matchMedia("(pointer: fine)").matches || matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    let raf = 0;
    let x = 0;
    let y = 0;
    const onMove = (e: PointerEvent) => {
      x = (e.clientX / window.innerWidth) * 2 - 1;
      y = (e.clientY / window.innerHeight) * 2 - 1;
      if (!raf)
        raf = requestAnimationFrame(() => {
          raf = 0;
          el.style.translate = `${(-x * 28).toFixed(1)}px ${(-y * 18).toFixed(1)}px`;
        });
    };
    window.addEventListener("pointermove", onMove, { passive: true });
    return () => {
      window.removeEventListener("pointermove", onMove);
      cancelAnimationFrame(raf);
    };
  }, []);
  return (
    <div aria-hidden className="pointer-events-none absolute inset-0 -z-10 overflow-hidden">
      <div ref={ref} className="aurora-glow absolute -inset-x-10 -top-6 h-[60rem]" />
    </div>
  );
}
