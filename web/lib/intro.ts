// 首頁的開場導覽（public/intro/）：看過沒有存在這個瀏覽器的 localStorage。

/** 看過開場導覽了。 */
export const INTRO_KEY = "taxPlaylist.introSeen";

const BASE = process.env.NEXT_PUBLIC_BASE_PATH ?? "";

/** 導覽頁本身（獨立的 HTML，build 時原樣複製）。 */
export const INTRO_SRC = `${BASE}/intro/index.html`;

/** 頁尾的「重看開場」：整頁重新載入首頁並帶 ?intro。 */
export const INTRO_REPLAY_HREF = `${BASE}/?intro`;

/**
 * 首頁 HTML 一解析到就先跑的腳本，整個開場導覽都由它負責，不等網站的 JS 下載、React 接手：
 * 沒有快取（第一次來、無痕模式）時，等 React 再放 iframe 要多等好幾秒，loading 畫面才出得來；
 * 收尾也在這裡，React 還沒接手前按「略過」才不會沒人接。
 *
 * 1. 決定這次要不要放：網址有 ?intro 一定放；否則沒看過、也沒設「減少動態效果」才放。
 *    瀏覽器開不了 WebGL 2（立體書用的 three.js 需要）就不放，直接看首頁。
 * 2. 放的話在 <html> 標上 data-intro，CSS 馬上蓋上同色的夜空（components/intro-overlay.tsx），不會先閃一下首頁。
 * 3. iframe 直接放進 <body>：React 19 hydrate 時會略過 <body> 裡多出來的節點。
 *    導覽頁畫出來之前 iframe 不接滑鼠，點得到夜空上的「略過」；導覽通知 intro-ready 才換它自己的按鈕。
 * 4. 收場：導覽看完或略過會通知 intro-done；夜空上的「略過」、Esc 也一樣。記下看過、拿掉網址的 ?intro，
 *    data-intro 改成 leaving 開始收場（時間軸見 globals.css），立體書淡完就拿掉 iframe（還在下載的也一起停掉），
 *    首頁標題浮完才拿掉 data-intro。
 *    導覽中途載入失敗（例如 three.js 下載不到）會通知 intro-failed，一樣收場，但不記成看過，下次再試。
 */
export const INTRO_SHOW_SCRIPT = `(function(){try{
var root=document.documentElement;
var q=new URLSearchParams(location.search).has("intro");
var seen=localStorage.getItem(${JSON.stringify(INTRO_KEY)});
var reduce=matchMedia("(prefers-reduced-motion: reduce)").matches;
if(!q&&(seen||reduce))return;
if(!hasWebGL()){if(q)dropQuery();return;}
root.dataset.intro="1";
var f=document.createElement("iframe");
f.src=${JSON.stringify(INTRO_SRC)};f.title="開場導覽";f.className="intro-frame";f.allow="autoplay";
f.addEventListener("load",function(){f.focus();},{once:true});
document.body.appendChild(f);
var ended=false;
function finish(failed){
if(ended)return;ended=true;
removeEventListener("message",onMessage);document.removeEventListener("click",onClick);removeEventListener("keydown",onKey);
if(!failed)try{localStorage.setItem(${JSON.stringify(INTRO_KEY)},"1");}catch(x){}
if(q)dropQuery();
root.dataset.intro="leaving";
setTimeout(function(){f.remove();},650);
setTimeout(function(){delete root.dataset.intro;},1800);
}
function onMessage(e){
if(e.origin!==location.origin||e.source!==f.contentWindow||!e.data)return;
if(e.data.type==="intro-ready")f.classList.add("ready");
else if(e.data.type==="intro-done")finish();
else if(e.data.type==="intro-failed")finish(true);
}
function onClick(e){if(e.target.closest&&e.target.closest(".intro-skip"))finish();}
function onKey(e){if(e.key==="Escape")finish();}
addEventListener("message",onMessage);
document.addEventListener("click",onClick);
addEventListener("keydown",onKey);
function hasWebGL(){
var gl=document.createElement("canvas").getContext("webgl2");
if(!gl)return false;
var x=gl.getExtension("WEBGL_lose_context");if(x)x.loseContext();
return true;
}
function dropQuery(){
var u=new URL(location.href);u.searchParams.delete("intro");history.replaceState(history.state,"",u);
}
}catch(e){}})();`;
