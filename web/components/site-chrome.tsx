"use client";

import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { useEffect, useState } from "react";
import { Search, X } from "lucide-react";
import { cn } from "cn";
import { MoonMark } from "@/components/moon-mark";
import { EqBars, HeardCount } from "@/components/listen-controls";
import { SITE_NAME } from "@/lib/constants";
import { listenActions, useListen } from "@/lib/listen-store";
import { setSearchText, useSearchText } from "@/lib/search-store";
import { listenLinks } from "@/lib/format";
import { NAV, navDirection } from "@/lib/nav";

function useActive() {
  const path = usePathname();
  return (href: string) => (href === "/" ? path === "/" : path === href || path.startsWith(`${href}/`));
}

/**
 * 往下捲就縮小刊頭。進出用不同的門檻（捲過 64px 才縮、回到 16px 內才放大），
 * 停在門檻附近時才不會一直抖。
 */
function useShrunk() {
  const [shrunk, setShrunk] = useState(false);
  useEffect(() => {
    const check = () => setShrunk((was) => (was ? window.scrollY > 16 : window.scrollY > 64));
    check();
    window.addEventListener("scroll", check, { passive: true });
    return () => window.removeEventListener("scroll", check);
  }, []);
  return shrunk;
}

/** 主選單連結帶上換頁方向：點右邊的頁籤，頁面往左滑走。 */
function useNavTypes() {
  const active = useActive();
  const here = NAV.findIndex((n) => active(n.href));
  return (i: number) => navDirection(here, i);
}

/** 刊頭：大螢幕有選單與搜尋，手機只有名字與期號（選單在底部）。 */
export function SiteHeader({ issue }: { issue: string }) {
  const active = useActive();
  const navTypes = useNavTypes();
  const shrunk = useShrunk();
  const router = useRouter();
  const onRadio = usePathname() === "/radio";
  // 和「藝人」頁的搜尋框共用文字：在藝人頁打字會直接篩選，兩邊同步
  const text = useSearchText();
  function submit(e: React.FormEvent) {
    e.preventDefault();
    // 已經在藝人頁就不用跳頁（打字時已經篩好了）；從其他頁搜尋，預設找全部單位、所有年份
    if (!onRadio) router.push(`/radio?funder=all&year=all&q=${encodeURIComponent(text.trim())}`);
  }
  return (
    // 刊頭黏在頂端。縮小時上下留白變少，少掉的高度補成 margin，下面的內容才不會跟著跳
    <header
      data-shrunk={shrunk || undefined}
      className="site-head group sticky top-0 z-30 border-b border-paper/35 data-shrunk:mb-3 data-shrunk:border-paper/15 data-shrunk:bg-[rgb(22_16_58/82%)] data-shrunk:backdrop-blur-md md:data-shrunk:mb-4"
    >
      <div className="site-head-bar mx-auto flex max-w-[90rem] flex-wrap items-center gap-x-8 gap-y-3 px-5 py-3 group-data-shrunk:py-1.5 md:px-10 md:py-3.5 md:group-data-shrunk:py-1.5">
        <Link href="/" className="site-head-name flex items-center gap-2.5 font-serif text-xl font-black group-data-shrunk:text-lg md:gap-3 md:text-[1.75rem] md:group-data-shrunk:text-[1.375rem]">
          <MoonMark id="mark-head" className="site-head-mark size-7 group-data-shrunk:size-6 md:size-10 md:group-data-shrunk:size-8" />
          {SITE_NAME}
        </Link>
        <nav aria-label="主選單" className="hidden flex-wrap gap-1 md:flex">
          {NAV.map((n, i) => (
            <Link
              key={n.href}
              href={n.href}
              transitionTypes={navTypes(i)}
              aria-current={active(n.href) ? "page" : undefined}
              className={cn("nav-link flex min-h-11 items-center px-3 font-bold transition-colors", active(n.href) ? "text-paper" : "text-dim hover:text-paper")}
            >
              {n.name}
            </Link>
          ))}
        </nav>
        {/* 期號與搜尋一起靠右。中等寬度放不下期號，先收起來（手機和 1280px 以上才顯示）；搜尋框可以縮窄，刊頭才維持一行 */}
        <div className="ml-auto flex min-w-0 flex-1 items-center justify-end gap-8 md:max-lg:hidden">
          <p className="shrink-0 font-en text-[0.6875rem] font-semibold tracking-[0.14em] whitespace-nowrap text-soft md:text-xs lg:max-xl:hidden">
            {/* 最窄的手機（375px 以下）放不下整串，只留卷號，否則會壓到網站名稱 */}
            {issue.split("　")[0]}
            <span className="max-[374px]:hidden">　{issue.split("　").slice(1).join("　")}</span>
          </p>
          <form onSubmit={submit} role="search" className="hidden w-72 min-w-40 items-center gap-2 rounded-full border border-white/14 bg-white/5 py-1 pr-1 pl-3.5 lg:flex">
            <Search className="size-4 text-dim" aria-hidden />
            <input
              type="search"
              name="q"
              value={text}
              onChange={(e) => setSearchText(e.target.value)}
              aria-label="搜尋音樂人或作品"
              placeholder="搜尋音樂人、作品"
              className="min-w-0 flex-1 bg-transparent text-sm outline-none placeholder:text-dim"
            />
            <button type="submit" className="shine press bg-grad min-h-10 rounded-full px-4 text-[0.8125rem] font-bold text-white">
              搜尋
            </button>
          </form>
        </div>
      </div>
    </header>
  );
}

/** 手機底部選單。 */
export function TabBar() {
  const active = useActive();
  const navTypes = useNavTypes();
  return (
    <nav
      aria-label="主選單"
      className="vt-bar fixed [view-transition-name:tab-bar] inset-x-3 bottom-3.5 z-40 grid grid-cols-[1fr_1fr_1.45fr_1fr_1fr_1.45fr] rounded-full border border-white/12 bg-[#231b52]/90 p-1 backdrop-blur-md md:hidden"
    >
      {NAV.map((n, i) => (
        <Link
          key={n.href}
          href={n.href}
          transitionTypes={navTypes(i)}
          aria-current={active(n.href) ? "page" : undefined}
          className={cn(
            "press grid min-h-13 place-items-center rounded-full whitespace-nowrap transition-colors",
            n.name.length > 2 ? "text-xs" : "text-sm",
            active(n.href) ? "bg-grad font-bold text-white" : "font-medium text-dim",
          )}
        >
          {n.name}
        </Link>
      ))}
    </nav>
  );
}

/**
 * 播放列：還沒有站內播放器，這裡記著「正在聽」的是誰，提供去各平台聽、記成聽過了。
 * 大螢幕固定在底部；手機在選單上方，只有正在聽時才出現。
 */
export function PlayerBar({ total }: { total: number }) {
  const { now, heard } = useListen();
  const isHeard = now ? heard.includes(now.id) : false;
  return (
    <>
      <div className="vt-bar fixed [view-transition-name:player-bar] inset-x-5 bottom-5 z-40 hidden items-center gap-6 rounded-full border border-white/10 bg-[#231b52]/90 py-2.5 pr-6 pl-3 backdrop-blur-md md:flex">
        {now ? (
          <>
            <Link href={`/artist/${now.id}`} className="flex min-w-0 flex-1 items-center gap-3">
              <MoonMark id="mark-player" className="size-11 shrink-0" />
              <span className="min-w-0 leading-snug">
                <b className="block truncate font-serif">{now.name}</b>
                <span className="flex items-center gap-2 text-[0.8125rem] text-dim">
                  <EqBars className="shrink-0 text-apricot" />
                  <span className="truncate">{now.work ? `正在聽《${now.work}》` : "正在聽"}</span>
                </span>
              </span>
            </Link>
            <span className="flex items-center gap-2">
              {listenLinks(now.name).map((l) => (
                <a
                  key={l.label}
                  href={l.href}
                  target="_blank"
                  rel="noreferrer"
                  className="inline-flex min-h-10 items-center rounded-full border border-white/16 px-3.5 text-[0.8125rem] font-bold hover:bg-white/10"
                >
                  {l.label}
                  <span className="sr-only">（另開分頁）</span>
                </a>
              ))}
              <button
                type="button"
                aria-pressed={isHeard}
                onClick={() => listenActions.toggleHeard(now.id)}
                className={cn(
                  "inline-flex min-h-10 items-center rounded-full border px-4 text-[0.8125rem] font-bold",
                  isHeard ? "bg-grad border-transparent" : "border-white/30 bg-white/10 hover:bg-white/16",
                )}
              >
                {isHeard ? "已聽過 ✓" : "聽過了"}
              </button>
            </span>
          </>
        ) : (
          <p className="flex flex-1 items-center gap-3 text-sm text-dim">
            <MoonMark id="mark-player" className="size-11 shrink-0" />
            耳機還空著耶，要不要隨便聽一組？
            <ShuffleLink />
          </p>
        )}
        <p className="shrink-0 text-[0.8125rem] text-dim">
          已聽 <b className="font-display text-lg text-white">
            <HeardCount />
          </b>{" "}
          / {total} 組
        </p>
      </div>

      {now && (
        <div className="vt-bar fixed [view-transition-name:player-bar-m] inset-x-3 bottom-[5.25rem] z-40 flex items-center gap-2 rounded-full border border-white/12 bg-[#2a2262]/95 py-1.5 pr-1.5 pl-4 backdrop-blur-md md:hidden">
          <Link href={`/artist/${now.id}`} className="min-w-0 flex-1 truncate text-sm">
            <EqBars className="mr-2 align-[-0.1em] text-apricot" />
            <span className="text-dim">正在聽　</span>
            <b className="font-serif">{now.name}</b>
          </Link>
          <button
            type="button"
            aria-pressed={isHeard}
            onClick={() => listenActions.toggleHeard(now.id)}
            className={cn(
              "inline-flex min-h-10 shrink-0 items-center rounded-full border px-3.5 text-[0.8125rem] font-bold",
              isHeard ? "bg-grad border-transparent" : "border-white/30 bg-white/10",
            )}
          >
            {isHeard ? "已聽過 ✓" : "聽過了"}
          </button>
          <button
            type="button"
            aria-label="收起正在聽"
            onClick={listenActions.stop}
            className="grid size-10 shrink-0 place-items-center rounded-full text-dim"
          >
            <X className="size-4" aria-hidden />
          </button>
        </div>
      )}
    </>
  );
}

/**
 * 播放列的「幫我挑一組」：點下去才產生隨機種子（lib/wall 的 seed），每次挑到的都不一樣；
 * 種子不能在畫面上先決定，否則伺服器和瀏覽器產生的連結會對不上。用新分頁開的就是固定的種子 1。
 */
function ShuffleLink() {
  const router = useRouter();
  return (
    <Link
      href="/radio?sort=random"
      onClick={(e) => {
        if (e.button !== 0 || e.metaKey || e.ctrlKey || e.shiftKey || e.altKey) return;
        e.preventDefault();
        router.push(`/radio?sort=random&seed=${Math.floor(Math.random() * 1e6) + 1}`);
      }}
      className="font-bold text-apricot hover:underline"
    >
      幫我挑一組
    </Link>
  );
}
