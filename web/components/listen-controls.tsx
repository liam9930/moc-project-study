"use client";

import { useState } from "react";
import { Check, Play } from "lucide-react";
import { cn } from "cn";
import { setOpenAlbum } from "@/lib/player-store";
import { listenLinks } from "@/lib/format";
import { listenActions, useListen, type NowPlaying } from "@/lib/listen-store";

/** 正在聽：幾根上下跳的光條（globals.css 的 .eq），大小跟著字級，顏色跟著文字。 */
export function EqBars({ className }: { className?: string }) {
  return (
    <span aria-hidden className={cn("eq inline-flex h-[0.9em] items-end gap-[2px]", className)}>
      <span />
      <span />
      <span />
      <span />
    </span>
  );
}

/**
 * 「聽聽看」：另開 Spotify 搜尋，同時記成「正在聽」。
 * 有 albumId（藝人頁、核對過專輯的）就不離開網站，改成展開同一頁的 AlbumPlayer。
 * variant：pill 是白色大按鈕，icon 是目錄列尾的圓形播放鈕。
 * 正在聽的那一組，按鈕換成跳動的光條（網站看不到 Spotify 有沒有在播，所以說「正在聽」，不說「播放中」）。
 */
export function ListenButton({
  artist,
  albumId,
  variant = "pill",
  className,
  label = "聽聽看",
}: {
  artist: NowPlaying;
  albumId?: string;
  variant?: "pill" | "icon";
  className?: string;
  label?: string;
}) {
  const { now } = useListen();
  const playing = now?.id === artist.id;
  const href = listenLinks(artist.name)[0].href;
  const onClick = () => listenActions.play(artist);
  if (variant === "icon") {
    return (
      <a
        href={href}
        target="_blank"
        rel="noreferrer"
        onClick={onClick}
        aria-label={playing ? `正在聽 ${artist.name}，再到 Spotify 聽（另開分頁）` : `在 Spotify 聽 ${artist.name}（另開分頁）`}
        className={cn(
          "play-btn relative z-10 grid size-10 shrink-0 place-items-center rounded-full border text-paper",
          playing ? "bg-grad border-transparent" : "border-white/20 bg-white/8",
          className,
        )}
      >
        {playing ? <EqBars className="text-sm" /> : <Play className="size-3.5 translate-x-px fill-current" aria-hidden />}
      </a>
    );
  }
  const pill = cn(
    "press inline-flex min-h-13 items-center justify-center gap-2 rounded-full bg-white px-6 font-bold text-ink hover:shadow-[0_0_32px_rgba(255,217,168,.45)]",
    className,
  );
  const face = (
    <>
      {playing ? <EqBars className="text-base text-flame" /> : <Play className="size-4 fill-current" aria-hidden />}
      {playing ? "正在聽" : label}
    </>
  );
  if (albumId) {
    return (
      <button
        type="button"
        onClick={() => {
          setOpenAlbum(albumId);
          onClick();
        }}
        className={pill}
      >
        {face}
        <span className="sr-only">：{artist.name}，打開這一頁的播放器</span>
      </button>
    );
  }
  return (
    <a href={href} target="_blank" rel="noreferrer" onClick={onClick} className={pill}>
      {face}
      <span className="sr-only">{playing ? `：${artist.name}，再到 Spotify 聽（另開分頁）` : "（在 Spotify 搜尋，另開分頁）"}</span>
    </a>
  );
}

/** 按下「聽過了」時散開的月亮光點。key 換了就重播一次。 */
function Burst() {
  return (
    <span aria-hidden>
      {[0, 60, 120, 180, 240, 300].map((a) => (
        <span key={a} className="burst-dot" style={{ "--a": `${a}deg` } as React.CSSProperties} />
      ))}
    </span>
  );
}

/** 「聽過了」：記在瀏覽器裡，「我的」頁會列出來。 */
export function HeardButton({ id, name, className }: { id: string; name: string; className?: string }) {
  const { heard } = useListen();
  const on = heard.includes(id);
  // 只有自己按下去（變成聽過）才散光點，載入時本來就聽過的不散
  const [pulse, setPulse] = useState(0);
  return (
    <button
      type="button"
      aria-pressed={on}
      aria-label={on ? `已聽過 ${name}，再按一次取消` : `把 ${name} 記成聽過了`}
      onClick={() => {
        if (!on) setPulse((p) => p + 1);
        listenActions.toggleHeard(id);
      }}
      className={cn(
        "press relative inline-flex min-h-13 items-center justify-center gap-2 rounded-full border px-6 font-bold text-white transition-colors",
        on ? "bg-grad border-transparent" : "border-white/30 bg-white/10 hover:bg-white/16",
        className,
      )}
    >
      {on && pulse > 0 && <Burst key={pulse} />}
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
        "press inline-flex min-h-13 items-center justify-center gap-2 rounded-full border px-6 font-bold text-white transition-colors",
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
    <span className="inline-flex shrink-0 items-center gap-0.5 text-xs font-bold whitespace-nowrap text-apricot">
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
