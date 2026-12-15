// 搜尋框的文字：刊頭右上角的搜尋和「藝人」頁的搜尋框共用同一份，打在哪一邊，另一邊都會跟著變。
// 只存在記憶體，不寫進 localStorage；網址上的 ?q= 仍是「藝人」頁篩選的依據。
import { useSyncExternalStore } from "react";

let text = "";
const listeners = new Set<() => void>();

function subscribe(l: () => void) {
  listeners.add(l);
  return () => listeners.delete(l);
}

export function setSearchText(v: string) {
  if (v === text) return;
  text = v;
  listeners.forEach((l) => l());
}

export function useSearchText(): string {
  return useSyncExternalStore(
    subscribe,
    () => text,
    () => "",
  );
}
