---
name: verify-web
description: 像使用者一樣操作「臺灣稅金歌單」網站（web/ 的 Next.js 靜態輸出），用真的 Chrome 證明改動有效。改了 web/ 的頁面、元件、樣式、動畫，或 site/data 的資料之後要驗證時使用；也用來重現畫面問題，例如閃現、按了沒反應、篩選不對、手機版跑版。
---

# 驗證臺灣稅金歌單網站

`scripts/drive.mjs` 會建置網站、開伺服器，再用專用的無頭 Chrome 操作。不裝套件，需要 Node 22 以上、Chrome（或 Edge，也可用 `CHROME_PATH` 指定）、pnpm，以及裝好的 `web/node_modules`。

以下指令都在 repo 根目錄執行：

```bash
D=.claude/skills/verify-web/scripts/drive.mjs
$D help        # 全部指令
```

## Launch

```bash
$D launch      # 印出「開好了 http://127.0.0.1:<port>/moc-project-study/web/」就能用
```

- 建置的是正式版，子路徑和 GitHub Pages 相同，漏接 `basePath` 會直接變成 404。
- 原始碼或 `site/data` 有變才重新建置（約半分鐘），沒變就沿用，一兩秒開好。建置時要能連到 Google Fonts。
- 建置在系統暫存區的副本進行，不碰 `web/.next`、`web/out`，也不影響使用者正開著的 `pnpm dev`（port 3000）。不要去操作那一個。
- 改了程式要 `stop` 再 `launch`，不會自動更新。
- 要同時開好幾個，每個指令都加 `--run <名稱>`。port、瀏覽器紀錄、證據各自獨立。

## Doctor

```bash
$D doctor      # 四項都是 ✓ 才繼續，否則以非零結束
```

唯讀檢查背景程序、網站、瀏覽器，以及跑的是不是目前的原始碼。結果怪怪的就先跑這個。

## Drive

先看 [features/README.md](features/README.md)，照對應的功能檔操作。

```bash
$D goto /river
$D snapshot                                   # 無障礙樹，用來找 role 和 name
$D click --role button --name 客委會 --nth 1
$D wait --text 這一滴支持了
```

- `--name` 先找完全相同的，沒有才找包含的。對到多個會列出來，用 `--nth` 指定。
- 點擊是真的滑鼠事件。元素被蓋住、停用、找不到都會報錯，這些可能就是要找的問題，不要用 `eval` 繞過去點。
- `eval` 只用來讀狀態。
- 等結果用 `wait`，不要只靠 `sleep`。
- 每個指令失敗都以非零結束。

檢查線上才會發生的閃現：

```bash
$D slow 1500                                                       # 每個 .js 晚 1.5 秒到
$D film /river --name opening --probe .drop-seg          # 出現後又消失就失敗
$D slow 0
```

`film` 錄到 React 接手後 2.5 秒為止，把畫面存成一張張圖，檔名是換頁後的毫秒數；`opacity.json` 是每個畫格的實際透明度。本機很快，不加 `slow` 看不出這類問題。

手機版用 `view mobile`，減少動態用 `view --motion reduce`，變回第一次來的人用 `forget`。

## Evidence

證據在 `.claude/skills/verify-web/evidence/<run>/`，不進版控，`stop` 之後還在。

一份證明要有：

1. 操作前後的狀態，不能只有最後一張圖。用 `snapshot <檔名>`、`screenshot <檔名>`。
2. 畫面以外的結果：網址、`localStorage`、下載的檔案、剪貼簿。
3. `$D errors` 通過，表示沒有例外、`console.error`、載入失敗的檔案。
4. `$D log` 列出的另開分頁、下載、被擋掉的外站。

限制：

- 外站除了開場導覽需要的 jsDelivr 與 Google Fonts，其餘全部擋掉。另開的分頁只記網址就關掉。所以能證明「會開哪個網址」，不能證明 Spotify、售票頁的內容。
- 系統分享選單（Web Share）關掉了，測到的是複製連結與下載圖卡。手機上叫出分享選單的那條路要用真機測。
- `select` 直接改值再送出 change，不是真的打開下拉選單。
- 用的是 Chrome。Safari 的問題這裡看不到。

## Cleanup

```bash
$D stop        # 有用 --run 的每個都要關
```

只關自己開的程序，並刪掉那個 run 的瀏覽器資料。證據與最近一次的建置會留著。不要用程式名稱去關 Chrome 或 node，使用者自己也開著。
