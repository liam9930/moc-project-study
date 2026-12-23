"use client";

import { useEffect, useRef } from "react";
import { INTRO_KEY, INTRO_SRC } from "@/lib/intro";

/**
 * 首頁的開場導覽（public/intro/，夜晚立體書）。第一次來的人先看到它，看完或略過就淡出，露出底下的首頁。
 * 導覽是一頁獨立的 HTML，用全螢幕 iframe 蓋上去：three.js 場景和網站互不干擾，關掉時整個拿掉，不留在背景跑。
 * 要不要放由首頁先跑的 INTRO_SHOW_SCRIPT 決定（在 <html> 標上 data-intro），這裡只負責放 iframe、收尾。
 */
export function IntroOverlay() {
  const ref = useRef<HTMLDivElement>(null);
  useEffect(() => {
    const box = ref.current;
    const root = document.documentElement;
    if (!box || root.dataset.intro !== "1") return;
    const frame = document.createElement("iframe");
    frame.src = INTRO_SRC;
    frame.title = "開場導覽";
    frame.className = "intro-frame";
    frame.allow = "autoplay";
    frame.addEventListener("load", () => frame.focus(), { once: true });
    box.appendChild(frame);
    let timer = 0;
    const onMessage = (e: MessageEvent) => {
      if (e.origin !== location.origin || e.source !== frame.contentWindow || e.data?.type !== "intro-done") return;
      try {
        localStorage.setItem(INTRO_KEY, "1");
      } catch {}
      const url = new URL(location.href);
      if (url.searchParams.has("intro")) {
        url.searchParams.delete("intro");
        history.replaceState(history.state, "", url);
      }
      box.classList.add("intro-leaving");
      timer = window.setTimeout(() => {
        frame.remove();
        box.classList.remove("intro-leaving");
        delete root.dataset.intro;
      }, 900);
    };
    window.addEventListener("message", onMessage);
    return () => {
      window.removeEventListener("message", onMessage);
      window.clearTimeout(timer);
      frame.remove();
    };
  }, []);
  return <div ref={ref} className="intro-cover" />;
}
