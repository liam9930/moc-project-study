"use client";

import { useEffect, useLayoutEffect, useRef } from "react";
import { cn } from "cn";

// 整頁共用一個觀察器：同一次進畫面的卡片照畫面上的順序排好，一張接一張晚 80ms 翻開。
// 120ms 內接著進來的算同一批，接著往後排
let io: IntersectionObserver | null = null;
let lastIn = 0;
let seq = 0;
function observer() {
  io ??= new IntersectionObserver(
    (entries) => {
      const now = performance.now();
      if (now - lastIn > 120) seq = 0;
      lastIn = now;
      entries
        .filter((e) => e.isIntersecting)
        .map((e) => e.target as HTMLElement)
        .sort((a, b) => (a.compareDocumentPosition(b) & Node.DOCUMENT_POSITION_FOLLOWING ? -1 : 1))
        .forEach((el) => {
          el.style.setProperty("--flip-delay", `${Math.min(seq++, 10) * 80}ms`);
          el.dataset.flip = "in";
          io?.unobserve(el);
        });
    },
    { rootMargin: "0px 0px -8% 0px" },
  );
  return io;
}

/**
 * 翻牌：卡片先背面朝上（極光夜空與月亮），捲進畫面時翻成正面，文字隨後淡入。
 * face 是正面的圖，children 是圖下面的文字。
 * 沒有 JS、或「減少動態」的人直接看到正面。
 */
export function FlipCard({ face, children, className }: { face: React.ReactNode; children: React.ReactNode; className?: string }) {
  const ref = useRef<HTMLLIElement>(null);

  // 畫面出現前就翻到背面，免得先閃一下正面
  useLayoutEffect(() => {
    const el = ref.current;
    if (!el || matchMedia("(prefers-reduced-motion: reduce)").matches || typeof IntersectionObserver === "undefined") return;
    el.dataset.flip = "wait";
  }, []);

  useEffect(() => {
    const el = ref.current;
    if (!el || el.dataset.flip !== "wait") return;
    const o = observer();
    o.observe(el);
    return () => o.unobserve(el);
  }, []);

  return (
    <li ref={ref} className={cn("flip-card", className)}>
      <div className="flip-inner">
        <div className="flip-face">{face}</div>
        <div aria-hidden className="flip-back" />
      </div>
      <div className="flip-text">{children}</div>
    </li>
  );
}
