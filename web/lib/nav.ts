/** 主選單的順序，也決定換頁時往哪邊滑（app/template.tsx）。 */
export const NAV = [
  { href: "/", name: "首頁" },
  { href: "/radio", name: "藝人" },
  { href: "/river", name: "稅金之河" },
  { href: "/live", name: "現場" },
  { href: "/mine", name: "我的" },
  { href: "/ledger", name: "補助總覽" },
] as const;

export const NAV_FORWARD = "nav-forward";
export const NAV_BACK = "nav-back";

/** 從目前所在的頁籤點到第 to 個：往右是 forward，往左是 back，同一頁不動。 */
export function navDirection(from: number, to: number): string[] | undefined {
  if (from < 0 || from === to) return undefined;
  return [to > from ? NAV_FORWARD : NAV_BACK];
}
