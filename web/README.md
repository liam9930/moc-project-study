# 稅金歌單（web）

專案 1「稅金歌單」的網站，Next.js（App Router）靜態輸出。規格與流程見 `../docs/projects/`。

## 指令

套件管理用 pnpm。在 `web/` 目錄下：

```
pnpm install
pnpm dev        # 開發，http://localhost:3000
pnpm build      # 產生靜態網站到 out/
pnpm lint
node scripts/make-sounds.mjs   # 重新合成開場音效（public/sounds/），只有改音色時才需要
```

## 部署

合併進 main 後由 `../.github/workflows/pages.yml` 自動 build 並發布到 GitHub Pages 的 `/web/` 底下（https://liam9930.github.io/moc-project-study/web/），舊版 `site/` 仍在根目錄。子路徑由環境變數 `BASE_PATH` 傳給 `next.config.ts`；本機要模擬可以 `BASE_PATH=/moc-project-study/web pnpm build`。

## 資料

build 時讀 `../site/data/*.json`（由 `../scripts/build_site_data.py` 產生），不需要另外準備。要更新資料就先重跑那支腳本，再 build。

## 結構

- `lib/`：資料與邏輯。`data.ts` 讀資料並整理每年、每位藝人的金額（只在 build 時執行），`wall.ts` 是歌單牆的年份、篩選與排序，`constants.ts` 是年度範圍等常數。設計改版時這一層不動。
- `components/`、`app/`：畫面。設計稿出來後重做這一層。
- `components/ui/`：shadcn/ui 產生的元件，用 `pnpm dlx shadcn@latest add <name>` 新增。

## 套件

Tailwind CSS v4（`@tailwindcss/turbopack`）、shadcn/ui（Base UI）、Motion、Howler.js、canvas-confetti、Fuse.js。
