"use client";

import { Check, Play } from "lucide-react";
import { cn } from "cn";
import { listenLinks } from "@/lib/format";
import { listenActions, useListen, type NowPlaying } from "@/lib/listen-store";

/**
 * 「聽聽看」：還沒有站內播放器，另開 Spotify 搜尋，同時記成「正在聽」。
 * variant：pill 是白色大按鈕，icon 是目錄列尾的圓形播放鈕。
 */
export function ListenButton({
  artist,
  variant = "pill",
  className,
  label = "聽聽看",
}: {
  artist: NowPlaying;
  variant?: "pill" | "icon";
  className?: string;
  label?: string;
}) {
  const href = listenLinks(artist.name)[0].href;
  const onClick = () => listenActions.play(artist);
  if (variant === "icon") {
    return (
      <a
        href={href}
        target="_blank"
        rel="noreferrer"
        onClick={onClick}
        aria-label={`在 Spotify 聽 ${artist.name}（另開分頁）`}
        className={cn(
          "relative z-10 grid size-10 shrink-0 place-items-center rounded-full border border-white/20 bg-white/8 text-paper transition-colors hover:bg-white/16",
          className,
        )}
      >
        <Play className="size-3.5 translate-x-px fill-current" aria-hidden />
      </a>
    );
  }
  return (
    <a
      href={href}
      target="_blank"
      rel="noreferrer"
      onClick={onClick}
      className={cn(
        "inline-flex min-h-13 items-center justify-center gap-2 rounded-full bg-white px-6 font-bold text-ink transition-opacity hover:opacity-90",
        className,
      )}
    >
      <Play className="size-4 fill-current" aria-hidden />
      {label}
      <span className="sr-only">（在 Spotify 搜尋，另開分頁）</span>
    </a>
  );
}

/** 「聽過了」：記在瀏覽器裡，「我的」頁會列出來。 */
export function HeardButton({ id, name, className }: { id: string; name: string; className?: string }) {
  const { heard } = useListen();
  const on = heard.includes(id);
  return (
    <button
      type="button"
      aria-pressed={on}
      aria-label={on ? `已聽過 ${name}，再按一次取消` : `把 ${name} 記成聽過了`}
      onClick={() => listenActions.toggleHeard(id)}
      className={cn(
        "inline-flex min-h-13 items-center justify-center gap-2 rounded-full border px-6 font-bold text-white transition-colors",
        on ? "bg-grad border-transparent" : "border-white/30 bg-white/10 hover:bg-white/16",
        className,
      )}
    >
      {on && <Check className="size-4" aria-hidden />}
      {on ? "已聽過" : "聽過了"}
    </button>
  );
}

/** 「追蹤演出」：「我的」頁會列出這組的近期演出。 */
export function FollowButton({ id, name, className }: { id: string; name: string; className?: string }) {
  const { follow } = useListen();
  const on = follow.includes(id);
  return (
    <button
      type="button"
      aria-pressed={on}
      aria-label={on ? `已追蹤 ${name} 的演出，再按一次取消` : `追蹤 ${name} 的演出`}
      onClick={() => listenActions.toggleFollow(id)}
      className={cn(
        "inline-flex min-h-13 items-center justify-center gap-2 rounded-full border px-6 font-bold text-white transition-colors",
        on ? "bg-grad border-transparent" : "border-white/30 bg-white/10 hover:bg-white/16",
        className,
      )}
    >
      {on && <Check className="size-4" aria-hidden />}
      {on ? "已追蹤演出" : "追蹤演出"}
    </button>
  );
}

/** 目錄列上的小勾：聽過的才出現。 */
export function HeardTick({ id }: { id: string }) {
  const { heard } = useListen();
  if (!heard.includes(id)) return null;
  return (
    <span className="inline-flex items-center gap-0.5 text-xs font-bold text-apricot">
      <Check className="size-3" aria-hidden />
      聽過
    </span>
  );
}

/** 你聽過幾組。 */
export function HeardCount() {
  const { heard } = useListen();
  return <>{heard.length}</>;
}
