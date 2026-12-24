"use client";

import { useEffect, useRef } from "react";
import { ExternalLink, Play, X } from "lucide-react";
import { BandArt } from "@/components/band-art";
import { listenActions, type NowPlaying } from "@/lib/listen-store";
import { setOpenAlbum, useOpenAlbum } from "@/lib/player-store";
import type { Album } from "@/lib/types";

/**
 * 受補助專輯的試聽：按下才載入 Spotify 官方嵌入播放器，沒按之前不會連到 Spotify。
 * iframe 的 allow 照官方範例，拿掉 encrypted-media 會只剩片段；寬度不能小於 280px。
 */
export function AlbumPlayer({ artist, album }: { artist: NowPlaying; album: Album }) {
  const open = useOpenAlbum() === album.id;
  const box = useRef<HTMLElement>(null);
  const wasOpen = useRef(open);

  // 展開時捲到播放器，並把焦點移過來（按下去的按鈕可能在頁首，或已經被播放器換掉）
  useEffect(() => {
    if (open && !wasOpen.current) {
      const calm = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
      box.current?.focus({ preventScroll: true });
      box.current?.scrollIntoView({ behavior: calm ? "auto" : "smooth", block: "center" });
    }
    wasOpen.current = open;
  }, [open]);

  return (
    <section ref={box} tabIndex={-1} aria-label={`試聽《${album.name}》`} className="outline-none">
      <h2 className="kicker mb-2 text-soft">試聽這張專輯</h2>
      {open ? (
        <iframe
          title={`Spotify 播放器：${artist.name}《${album.name}》`}
          src={`https://open.spotify.com/embed/album/${album.id}`}
          width="100%"
          height="352"
          allow="autoplay; clipboard-write; encrypted-media; fullscreen; picture-in-picture"
          allowFullScreen
          className="block rounded-xl border-0 bg-white/5"
        />
      ) : (
        <div className="flex flex-wrap items-center gap-4 rounded-[1.25rem] border border-white/12 bg-white/5 p-4">
          <BandArt name={artist.name} className="size-16 shrink-0 rounded-2xl" />
          <div className="min-w-0 flex-1 basis-40">
            <p className="font-serif text-xl font-bold [overflow-wrap:anywhere]">《{album.name}》</p>
            <p className="text-xs text-dim">{album.year} 年獲得補助的作品</p>
          </div>
          <button
            type="button"
            onClick={() => {
              setOpenAlbum(album.id);
              listenActions.play(artist);
            }}
            className="press inline-flex min-h-11 items-center justify-center gap-2 rounded-full bg-white px-5 font-bold text-ink max-sm:w-full"
          >
            <Play className="size-4 fill-current" aria-hidden />
            打開播放器
          </button>
        </div>
      )}
      <div className="mt-2 flex flex-wrap items-center justify-between gap-x-4 text-xs text-dim">
        <p>{open ? "由 Spotify 提供。沒有登入 Spotify 時，可能只能聽到片段。" : "按下後才會連到 Spotify，載入官方播放器。"}</p>
        <div className="flex gap-4">
          <a
            href={`https://open.spotify.com/album/${album.id}`}
            target="_blank"
            rel="noreferrer"
            className="inline-flex min-h-11 items-center gap-1 font-bold hover:text-paper"
          >
            到 Spotify 聽
            <ExternalLink className="size-3" aria-hidden />
            <span className="sr-only">（另開分頁）</span>
          </a>
          {open && (
            <button type="button" onClick={() => setOpenAlbum(null)} className="inline-flex min-h-11 items-center gap-1 font-bold hover:text-paper">
              <X className="size-3" aria-hidden />
              收起播放器
            </button>
          )}
        </div>
      </div>
    </section>
  );
}
