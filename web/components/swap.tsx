import { addTransitionType, startTransition, ViewTransition } from "react";

/**
 * 換篩選、換年度時的過場：舊內容很快淡出，新內容稍慢淡入、往上浮一點（globals.css 的 .swap）。
 * k 換了才會動，而且更新要用 swapTransition 包起來（router 導覽則傳 transitionTypes: [SWAP]），一般的 setState 不會觸發。
 * name 在同一頁要唯一。瀏覽器不支援 View Transitions 時就是直接換掉，不影響功能。
 */
export function Swap({ name, k, children }: { name: string; k: string; children: React.ReactNode }) {
  return (
    <ViewTransition key={k} name={name} share="swap" default="none">
      {children}
    </ViewTransition>
  );
}

/** transition 的類型：帶這個類型時整頁不淡入淡出，只動 <Swap> 包住的那一塊。 */
export const SWAP = "swap";

/** 把篩選的狀態更新包成帶 SWAP 類型的 transition。 */
export function swapTransition(update: () => void) {
  startTransition(() => {
    addTransitionType(SWAP);
    update();
  });
}
