import { ViewTransition } from "react";
import { NAV_BACK, NAV_FORWARD } from "@/lib/nav";

// 換頁過場：template 每次換頁都會重新掛上，所以 enter／exit 會觸發。
// 只有主選單帶方向（往右的頁籤＝nav-forward，往左＝nav-back）才滑動；
// 其他連結、瀏覽器上一頁維持原樣，藝人小圖放大的過場不受影響。
const SLIDE = { [NAV_FORWARD]: NAV_FORWARD, [NAV_BACK]: NAV_BACK, default: "none" };

export default function Template({ children }: { children: React.ReactNode }) {
  return (
    <ViewTransition enter={SLIDE} exit={SLIDE} default="none">
      <div>{children}</div>
    </ViewTransition>
  );
}
