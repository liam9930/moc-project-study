import type { MetadataRoute } from "next";
import { SITE_URL } from "@/lib/seo";

// 靜態輸出（output: export）要明確標成 build 時產生
export const dynamic = "force-static";

/**
 * 搜尋引擎只看網域根目錄的 robots.txt。現在網站在 GitHub Pages 的子路徑，這份不會生效，
 * sitemap 要到 Google Search Console 手動提交；換成自己的網域後就會用到這份。
 */
export default function robots(): MetadataRoute.Robots {
  return { rules: { userAgent: "*", allow: "/" }, sitemap: `${SITE_URL}/sitemap.xml` };
}
