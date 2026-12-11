import type { NextConfig } from "next";

const nextConfig: NextConfig = {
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
