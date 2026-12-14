import type { NextConfig } from "next";

// 部署到 GitHub Pages 時網站不在網域根目錄（例如 /moc-project-study/web），
// 由 workflow 用環境變數 BASE_PATH 傳進來；本機開發不設就是根目錄。
const basePath = process.env.BASE_PATH ?? "";

const nextConfig: NextConfig = {
  basePath,
  // 每頁輸出成「資料夾/index.html」，GitHub Pages 才能用 /artist/xxx/ 這種網址直接開
  trailingSlash: true,
  // public/ 底下的檔案（音效）Next 不會自動加 basePath，讓元件自己接上
  env: { NEXT_PUBLIC_BASE_PATH: basePath },
  // 靜態輸出：build 時把所有頁面產生成 HTML（out/），不需要伺服器。
  // cacheComponents、partialPrefetching 目前不支援靜態輸出，所以不開。
  output: "export",
  turbopack: {
    rules: {
      "*.css": {
        loaders: ["@tailwindcss/turbopack"],
        as: "*.css",
      },
    },
  },
};

export default nextConfig;
