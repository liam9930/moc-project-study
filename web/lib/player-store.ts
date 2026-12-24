// 目前展開播放器的 Spotify 專輯。頁首的「聽聽看」和專輯播放器共用：在頁首按下去，下面的播放器就展開。
// 只存在記憶體；重新整理後要再按一次，沒按之前不會連到 Spotify。
import { useSyncExternalStore } from "react";

let open: string | null = null;
const listeners = new Set<() => void>();

function subscribe(l: () => void) {
  listeners.add(l);
  return () => listeners.delete(l);
}

export function setOpenAlbum(id: string | null) {
  if (id === open) return;
  open = id;
  listeners.forEach((l) => l());
}

export function useOpenAlbum(): string | null {
  return useSyncExternalStore(
    subscribe,
    () => open,
    () => null,
  );
}
