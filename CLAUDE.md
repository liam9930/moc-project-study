# CLAUDE.md

This file provides guidance to Claude Code (claude.ai/code) when working with code in this repository.

## 專案概要

政府用稅金補助音樂的資料（起點是文化部影視局流行音樂補助，另有國藝會、文化部影視司、客委會、原民會、臺中市新聞局、高雄市文化局、臺北市文化局、臺南市文化局、花蓮縣文化局，放在 `data/funders/`），音樂相關的政府標案（`data/tenders/`，和補助分開、不算進補助總額），加上全臺現場演出資料的收集。要回答兩個問題：補助的錢去了哪裡、產生了什麼？音樂實際在哪裡發生？README、程式註解、commit 訊息都用繁體中文（臺，不用台），新寫的內容照這個慣例。網站文案要讓受補助的音樂人也願意推廣：說「獲得補助」不說「拿補助」、讀者是「支持者」不是債主，細則見 `docs/projects/README.md` 的「共通原則」。

## 指令

Node 腳本需要 Node 18 以上，不用安裝套件（沒有 package.json、沒有測試、沒有 lint）。要在 repo 根目錄執行，因為路徑都是相對路徑（`venues.json`、`data/...`）。

```
node crawl-shows.mjs                 # 抓演出，累積到 data/shows.json；--debug 另存 iNDIEVOX 原始 HTML，--delay <ms>
node scripts/geocode.mjs             # 補場館座標（只查缺的或還沒到「門牌」精度的）；--force 全部重查
node crawl-awards.mjs                # 抓補助公告（--unit 49 = 流行音樂產業組，--delay <ms>）
node download-attachments.mjs --only 效益評估
python3 scripts/build_artist_aliases.py   # artist_map.csv → data/awards/artist_aliases.json
python3 scripts/fetch_music_awards.py     # 金曲獎、金音創作獎入圍名單（中文維基百科）→ data/music_awards/nominees.csv
python3 scripts/compare_music_awards.py   # 受補助藝人 × 金曲／金音入圍 → data/music_awards/summary.md 等
python3 scripts/build_band_members.py      # 受補助樂團的團員候選 → data/music_awards/band_members.csv（confirm 填 Y）；已確認的團員獎項 → member_awards.json，要在 build_site_data.py 之後跑，再重跑一次 build_site_data.py 才會進網站
python3 scripts/check_site_data.py        # 檢查 build_site_data.py 的輸出：金額和原始資料對帳、藝人與網址 id 不重複；不通過就非零結束，pages workflow 會停下不發布
python3 scripts/compare_funders_awards.py # 金曲／金音入圍者 × 各補助單位（影視局、文化部其他司處、國藝會、客委會、原民會、八個地方政府單位）→ funders_summary.md 等
```

網站新版在 `web/`（Next.js 靜態輸出，專案提案與開發流程見 `docs/projects/`）。只有 `web/` 裝套件，用 pnpm（在 `web/` 裡 `pnpm install`、`pnpm build`），它在 build 時讀 `site/data/*.json`；上面的資料腳本仍然不裝套件。`.github/workflows/pages.yml` 會把舊版 `site/` 發布在 GitHub Pages 根目錄、`web/` 的輸出放在 `/web/` 底下一起發布（用環境變數 `BASE_PATH` 設子路徑），所以 `public/` 檔案的路徑要接上 `process.env.NEXT_PUBLIC_BASE_PATH`；og:image、sitemap 的絕對網址用環境變數 `SITE_URL`（`web/lib/seo.ts`）。社群預覽圖是各頁資料夾裡的 `og.png/route.tsx`（不用 `opengraph-image`，因為輸出的檔案沒有副檔名，GitHub Pages 不會當成圖片），build 時向 Google Fonts 只抓用到的字（需要網路，快取在 `web/node_modules/.cache/og-fonts`）。`web/` 的 Next.js 版本有不少新改動，寫程式前先讀 `web/node_modules/next/dist/docs/` 對應的文件。

`scripts/build_artists.py`、`fest.py`、`parse2.py` 用寫死的相對路徑讀 `awards.csv` 或 `zip/eval_unique/*.pdf`，是一次性的整理腳本，要在放那些檔案的目錄執行（`build_artists.py` 可以傳 CSV 路徑當參數）。`parse2.py` 需要 `pdfplumber`。

## 架構與資料流

兩條獨立的管線，在「受補助藝人」交會：

1. **補助**：`crawl-awards.mjs` → `data/awards.csv`（原始，`data/raw/` 是 HTML 快取，不進版控）→ `scripts/build_artists.py` 推出申請案對應哪位藝人（`artist_map.csv`，含 confidence：high/medium/low/none，並修正網站 107–108 年欄位錯置）→ `build_artist_aliases.py` 只取 high/medium 產生比對別名。誤判的短名字加進該腳本的 `AMBIGUOUS` 再重跑。比對漏掉或信心太低的，在 `data/awards/artist_review.csv` 人工確認：`confirm` 填 Y 的列，`build_site_data.py`、`build_artist_aliases.py`、`compare_funders_awards.py`（接上金曲／金音入圍紀錄）會採用 `suggested` 當藝人（用公告 id＋申請者＋案名對回，重跑 `build_artists.py` 不會洗掉）。其他補助單位只用申請者名稱比對藝人，申請者是公司、藝人寫在案名裡的（臺中市新聞局），在 `data/funders/artist_review.csv` 人工確認（funder 填 `data/funders/` 底下的資料夾名，confirm 填 Y），同樣三支腳本都會採用。確認之後要重跑 `compare_funders_awards.py` 再跑 `build_site_data.py`，入圍紀錄才會連到藝人頁。同一組藝人的不同寫法、案名殘字，在 `data/awards/artist_names.csv` 統一（variant → canonical，canonical 留空＝不算藝人）；兩支腳本都會套用，舊寫法保留為別名。國藝會的申請者名稱看得出是演出團體的（樂團、合唱團、樂集……，規則在 `scripts/ncaf_groups.py`，兩支腳本共用）也當成藝人；人工修正寫在 `data/funders/ncaf/groups.csv`（include 填 N 排除、Y 強制收，name 可合併寫法）。這些團體只用完整團名比對演出，也不會因為合作案接上別人的金曲入圍紀錄。
2. **演出**：`crawl-shows.mjs` 的四個來源，依序：
   - `venues.json` 中場館自己的 KKTIX（`<slug>.kktix.cc/events.json`）與 iNDIEVOX 頁面：全部收。
   - KKTIX 全站最新活動：只留地點對得上場館的，並把它的主辦單位子網域自動加進 `organizers.json` 的 `discovered`。
   - `organizers.json` 的 `seeds` + `discovered` 帳號：同樣只留對得上場館的。
   - 文化部藝文活動開放資料的音樂類（cloud.culture.tw，國家音樂廳、衛武營等，票多在 OPENTIX）：只留標題或演出單位對得上受補助藝人的，一個場次一筆。資料附場館座標，不在 `venues.json` 的場館另存 `data/culture_venues.json`。`--only culture` 只跑這一段。

   對回場館靠 `makeMatcher`：先比 `aliases`（長的優先），再比 `address` 子字串。所以加新場館時，`aliases` 與 `address` 決定主辦單位的演出能不能被歸進來。

**累積式資料**：`data/shows.json` 以演出網址為 key，每次執行合併並更新 `firstSeen`/`lastSeen`，不會刪舊資料（iNDIEVOX 只列近期場次，靠每天跑才累積得到）。`shows.csv` 與 `funded_artists_shows.csv` 每次都從 `shows.json` 整份重寫；`fundedArtists` 每次也重新標記，所以改別名檔後重跑爬蟲就會更新舊資料。`funded_artists_shows.csv` 以「場館＋開演時間」去重，因為 KKTIX 常把同一場拆成多個票區活動。

**地理編碼**（`scripts/geocode.mjs`）：同時寫回 `venues.json` 與 `data/regular_venues.json`（並重產 `regular_venues.csv`）。臺北市地址比對民政局門牌資料（TWD97 → WGS84），其他用 Nominatim。`geoSource: "manual"` 的不會被覆蓋，手動修正座標時要設這個值。`venues.json` 的格式是一行一個場館，腳本會用這個格式重寫，手動編輯時維持一致。

`data/regular_venues.json` 是人工整理的常態演出場所（不賣票、爬蟲抓不到），和 `shows.json` 分開；有售票的也要加進 `venues.json` 才會被比對。

## 自動排程

`.github/workflows/crawl-shows.yml` 每天臺北 03:17 跑 `geocode.mjs`（失敗不擋）再跑 `crawl-shows.mjs`，有變動就以 `data: 演出資料與場館座標 YYYY-MM-DD` commit 回 main。因此 `data/shows.*`、`feeds_report.csv`、`funded_artists_shows.csv`、`organizers.json`、`venues.json`、`regular_venues.*` 會被 bot 更新：手動改這些檔前先 `git pull`，避免衝突。新增需要 bot commit 的輸出檔時，要一併加進 workflow 的 `git add` 清單。

## 注意

- 對外請求刻意放慢（預設 1500ms 間隔），對公家網站與 KKTIX 保持客氣，不要拿掉。
- `organizers.json` 的 `seeds` 有些是猜的；帳號是否存在、抓到幾筆、留下幾筆看 `data/feeds_report.csv`。
- 演出資料只涵蓋 KKTIX 與 iNDIEVOX；Nominatim 的結果需標示 © OpenStreetMap contributors。
