// 首頁的開場導覽（public/intro/）：看過沒有存在這個瀏覽器的 localStorage。

/** 看過開場導覽了。 */
export const INTRO_KEY = "taxPlaylist.introSeen";

const BASE = process.env.NEXT_PUBLIC_BASE_PATH ?? "";

/** 導覽頁本身（獨立的 HTML，build 時原樣複製）。 */
export const INTRO_SRC = `${BASE}/intro/index.html`;

/** 頁尾的「重看開場」：整頁重新載入首頁並帶 ?intro。 */
export const INTRO_REPLAY_HREF = `${BASE}/?intro`;

/**
 * 決定這次要不要放：網址有 ?intro 一定放；否則沒看過、也沒設「減少動態效果」才放。
 * 首頁 HTML 一解析到就先跑，放的話在 <html> 標上 data-intro，CSS 馬上蓋上同色的夜空，不會先閃一下首頁。
 */
export const INTRO_SHOW_SCRIPT = `(function(){try{var q=new URLSearchParams(location.search).has("intro");var s=localStorage.getItem("${INTRO_KEY}");var r=matchMedia("(prefers-reduced-motion: reduce)").matches;if(q||(!s&&!r))document.documentElement.dataset.intro="1";}catch(e){}})();`;
