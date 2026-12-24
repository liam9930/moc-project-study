# 臺灣稅金歌單（web）

專案 1「稅金歌單」的網站，Next.js（App Router）靜態輸出。規格與流程見 `../docs/projects/`，視覺是設計稿的「D 極光雜誌」。

## 指令

套件管理用 pnpm。在 `web/` 目錄下：

```
pnpm install
pnpm dev        # 開發，http://localhost:3000
pnpm build      # 產生靜態網站到 out/
pnpm lint
```

## 部署

合併進 main 後由 `../.github/workflows/pages.yml` 自動 build 並發布到 GitHub Pages 的 `/web/` 底下（https://liam9930.github.io/moc-project-study/web/），舊版 `site/` 仍在根目錄。子路徑由環境變數 `BASE_PATH` 傳給 `next.config.ts`；本機要模擬可以 `BASE_PATH=/moc-project-study/web pnpm build`。

## 資料

build 時讀 `../site/data/*.json`（由 `../scripts/build_site_data.py` 產生），不需要另外準備。要更新資料就先重跑那支腳本，再 build。

## 結構

- `lib/`：資料與邏輯。`data.ts` 讀資料並整理每年、每位藝人的金額與近期演出（只在 build 時執行），`wall.ts` 是電台的篩選與排序，`constants.ts` 是年度範圍、人口等常數，`art.ts` 依名字產生樂團的示意圖配色，`listen-store.ts` 是「聽過了」「追蹤演出」「正在聽」（只存在瀏覽器的 localStorage）。
- `app/`：頁面。`/` 首頁（本期目錄與封面故事）、`/radio` 電台（全部樂團，依補助類型分台）、`/live` 現場、`/mine` 我的、`/ledger` 帳本、`/artist/[id]` 藝人頁、`/about` 算法與資料來源。
- `components/`：畫面元件。`site-chrome.tsx` 是刊頭、手機底部選單、播放列；`toc-row.tsx`、`ticket-stub.tsx`、`stat-strip.tsx` 是目錄列、票根、數字列。
- `components/ui/`：shadcn/ui 產生的元件，用 `pnpm dlx shadcn@latest add <name>` 新增。

在 `data/listen/spotify_map.csv` 核對過專輯的音樂人，音樂人頁有 Spotify 官方嵌入播放器（`components/album-player.tsx`），按下才載入；其他的「聽聽看」另開 Spotify 搜尋。兩種都會記成「正在聽」。樂團圖片沒有照片授權，先用自動配色的示意圖。

## 套件

Tailwind CSS v4（`@tailwindcss/turbopack`）、shadcn/ui（Base UI）、Fuse.js、lucide-react。字型用 `next/font/google` 自架：思源宋體、思源黑體、Anton、Inter。
