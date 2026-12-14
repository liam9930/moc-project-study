// 「聽過了」「追蹤演出」「正在聽」：只存在這個瀏覽器的 localStorage，不用登入。
// 用 useSyncExternalStore 讀，server 和第一次 hydration 都拿空的狀態，不會對不上。
import { useSyncExternalStore } from "react";

export type NowPlaying = { id: string; name: string; work: string | null };

type State = {
  /** 聽過的藝人 id，最新的在前面 */
  heard: string[];
  /** 追蹤演出的藝人 id */
  follow: string[];
  now: NowPlaying | null;
};

const KEY = "taxPlaylist.v2";
const EMPTY: State = { heard: [], follow: [], now: null };

let state: State = EMPTY;
let loaded = false;
const listeners = new Set<() => void>();

function read(): State {
  try {
    const raw = localStorage.getItem(KEY);
    if (!raw) return EMPTY;
    const v = JSON.parse(raw) as Partial<State>;
    return {
      heard: Array.isArray(v.heard) ? v.heard.filter((x) => typeof x === "string") : [],
      follow: Array.isArray(v.follow) ? v.follow.filter((x) => typeof x === "string") : [],
      now: v.now && typeof v.now.id === "string" ? v.now : null,
    };
  } catch {
    return EMPTY;
  }
}

function emit() {
  listeners.forEach((l) => l());
}

function subscribe(listener: () => void) {
  listeners.add(listener);
  // 其他分頁改了也跟著更新
  const onStorage = (e: StorageEvent) => {
    if (e.key !== KEY) return;
    state = read();
    emit();
  };
  window.addEventListener("storage", onStorage);
  return () => {
    listeners.delete(listener);
    window.removeEventListener("storage", onStorage);
  };
}

function getSnapshot(): State {
  if (!loaded) {
    loaded = true;
    state = read();
  }
  return state;
}

const getServerSnapshot = () => EMPTY;

function update(patch: Partial<State>) {
  state = { ...getSnapshot(), ...patch };
  try {
    localStorage.setItem(KEY, JSON.stringify(state));
  } catch {}
  emit();
}

const toggle = (list: string[], id: string) => (list.includes(id) ? list.filter((x) => x !== id) : [id, ...list]);

export const listenActions = {
  toggleHeard: (id: string) => update({ heard: toggle(getSnapshot().heard, id) }),
  markHeard: (id: string) => {
    const { heard } = getSnapshot();
    if (!heard.includes(id)) update({ heard: [id, ...heard] });
  },
  toggleFollow: (id: string) => update({ follow: toggle(getSnapshot().follow, id) }),
  play: (now: NowPlaying) => update({ now }),
  stop: () => update({ now: null }),
};

export function useListen(): State {
  return useSyncExternalStore(subscribe, getSnapshot, getServerSnapshot);
}
