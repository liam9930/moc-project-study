import { PAGE_OG, pageOgImage } from "@/lib/og";

// 這一頁的社群預覽圖，輸出成 /ledger/og.png（有副檔名，GitHub Pages 才會當成圖片送出）
export const dynamic = "force-static";

export function GET() {
  return pageOgImage(PAGE_OG["/ledger"]);
}
