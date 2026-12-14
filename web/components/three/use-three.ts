"use client";

// Three.js 場景（目前是極光）共用的底座：
// - three 延後載入（動態 import），只有用到場景的頁面才下載
// - 只在畫面上看得到、分頁在前景時才畫；手機降低解析度
// - 「減少動態」的人：場景不自己動，只在需要時（例如滑鼠互動）重畫一次
// - WebGL 開不起來就回報 failed，元件顯示 CSS 版的替代畫面
import { useEffect, useRef, useState, type RefObject } from "react";
import type * as THREE from "three";

export type SceneContext = {
  THREE: typeof THREE;
  renderer: THREE.WebGLRenderer;
  canvas: HTMLCanvasElement;
  reduced: boolean;
  /** 減少動態時要求重畫一次 */
  invalidate: () => void;
};

export type Scene = {
  /** t：秒，dt：和上一格差幾秒 */
  frame: (t: number, dt: number) => void;
  resize: (width: number, height: number) => void;
  dispose: () => void;
};

export type SceneStatus = "loading" | "ready" | "failed";

export function useThreeScene(container: RefObject<HTMLElement | null>, setup: (ctx: SceneContext) => Scene): SceneStatus {
  const [status, setStatus] = useState<SceneStatus>("loading");
  // setup 用最新的，但不因為它變了就重建場景
  const setupRef = useRef(setup);
  useEffect(() => {
    setupRef.current = setup;
  });

  useEffect(() => {
    const el = container.current;
    if (!el) return;
    let disposed = false;
    let cleanup = () => {};

    import("three")
      .then((T) => {
        if (disposed) return;
        const canvas = document.createElement("canvas");
        canvas.setAttribute("aria-hidden", "true");
        canvas.style.cssText = "position:absolute;inset:0;width:100%;height:100%;display:block";
        let renderer: THREE.WebGLRenderer;
        try {
          renderer = new T.WebGLRenderer({ canvas, alpha: true, antialias: true, powerPreference: "low-power" });
        } catch {
          setStatus("failed");
          return;
        }
        const mobile = window.matchMedia("(pointer: coarse)").matches;
        renderer.setPixelRatio(Math.min(window.devicePixelRatio, mobile ? 1.25 : 1.75));
        el.appendChild(canvas);

        const reduced = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
        let dirty = true;
        const scene = setupRef.current({ THREE: T, renderer, canvas, reduced, invalidate: () => (dirty = true) });

        const resize = () => {
          const w = el.clientWidth;
          const h = el.clientHeight;
          if (!w || !h) return;
          renderer.setSize(w, h, false);
          scene.resize(w, h);
          dirty = true;
        };
        resize();
        const ro = new ResizeObserver(resize);
        ro.observe(el);

        let visible = false;
        const io = new IntersectionObserver(([e]) => {
          visible = e.isIntersecting;
          if (visible) loop();
        });
        io.observe(el);

        let raf = 0;
        let last = performance.now();
        const loop = () => {
          cancelAnimationFrame(raf);
          raf = requestAnimationFrame((now) => {
            if (!visible || document.hidden) return;
            const dt = Math.min(0.05, (now - last) / 1000);
            last = now;
            if (!reduced || dirty) {
              scene.frame(now / 1000, dt);
              dirty = false;
            }
            loop();
          });
        };
        const onVis = () => !document.hidden && loop();
        document.addEventListener("visibilitychange", onVis);
        setStatus("ready");

        cleanup = () => {
          cancelAnimationFrame(raf);
          ro.disconnect();
          io.disconnect();
          document.removeEventListener("visibilitychange", onVis);
          scene.dispose();
          renderer.dispose();
          canvas.remove();
        };
      })
      .catch(() => setStatus("failed"));

    return () => {
      disposed = true;
      cleanup();
    };
  }, [container]);

  return status;
}
