/**
 * 首頁的開場導覽（public/intro/，夜晚立體書）。第一次來的人先看到它，看完或略過就淡出，露出底下的首頁。
 * 導覽是一頁獨立的 HTML，用全螢幕 iframe 蓋上去：three.js 場景和網站互不干擾，關掉時整個拿掉，不留在背景跑。
 * 要不要放、放 iframe、收尾都由首頁先跑的 INTRO_SHOW_SCRIPT（lib/intro.ts）處理，不等 React，
 * 這裡只放 iframe 載好之前墊在底下的夜空（<html data-intro> 時才顯示，見 globals.css），
 * 和夜空上的「略過」：導覽頁還沒畫出來時也能略過，按下去由那段腳本接（不用等 React）。
 * 位置、樣式和導覽裡的「略過」對齊，導覽畫出來後被它蓋住，看起來是同一顆。
 */
export function IntroOverlay() {
  return (
    <div className="intro-cover">
      <button type="button" className="intro-skip">
        略過
      </button>
    </div>
  );
}
