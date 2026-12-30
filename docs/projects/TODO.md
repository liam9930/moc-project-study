# 待辦清單

整理日期：2026-12-15，2026-12-21 更新。依據 [README.md](README.md)、三個專案文件與 [稅金歌單企劃書](01-tax-playlist-proposal.md)，對照 `web/` 與 `data/` 目前的實際狀態。完成一項就打勾，新的決定也記進來。

## 專案 1：臺灣稅金歌單

已完成的頁面：首頁、電台 `/radio`、現場 `/live`（含臺灣現場地圖）、稅金歌單 `/mine`、藝人頁、帳本 `/ledger`、稅金之河 `/river`、`/about`，以及 D 極光雜誌設計與 lint 檢查。

2026-12-15 在分支 `claude/copy-gentle` 完成（PR #65、#66 已合併）：全站文案改寫（四字對句大標、口語內文、「獲得補助」用詞）、大標固定兩行、文化部與影視局的說明、帳本與稅金之河的「其他受補助者」清單、藝人比對確認清單、名稱統一、團員對照。

### 版本控制

- [x] 把 `claude/copy-gentle` 的改動 commit、推上去、發 PR（PR #65、#66 已合併）
- [x] 國藝會音樂團體建藝人頁、演出加入文化部藝文活動資料（PR #67，2026-12-18 合併）
- [x] 稅金之河頁加「跟著一滴稅走」、我的頁加「你的那一份」（PR #69，2026-12-18 合併；設計稿第八輪）
- [x] 清掉已合併的分支（2026-12-18）

### 資料確認（填 confirm 欄）

確認後依序重跑：`build_site_data.py` → `build_artist_aliases.py` → `compare_funders_awards.py` → `build_site_data.py` → `build_band_members.py` → `build_site_data.py`。

- [ ] [data/awards/artist_review.csv](../../data/awards/artist_review.csv)：補助案屬於哪組藝人，75 筆，已確認 62 筆（張璿、陳竹昇、K6 劉家凱、Fann 芳怡、GX、落日飛車（兩筆）、庸俗救星、葉穎、程杰、黃文萱、黃少雍、Robot Swing、淺堤（「十年有成」與 2026-12-22 補上的湯與海音樂 4 筆；臺中市新聞局那筆在 data/funders/artist_review.csv）；2026-12-22 確認案名直接寫了藝人的 38 筆，大象體操、拍謝少年、八三夭、阿爆、小島大歌、溫蒂漫步等 21 組因此有了藝人頁），2026-12-21 用網路搜尋查完原本不確定的 7 筆與不是藝人的 17 筆
  - 「建議採用」全部確認完（2026-12-22，最後 5 筆：Kivi、福祿壽、Elin Lee、林廣財、楊肅浩）；剩下的 13 筆是「不是藝人」
  - 《People：客家人物音樂誌》查不到演唱者，判為大賞門的企劃（不是藝人），日後查到可再改
- [ ] [data/music_awards/band_members.csv](../../data/music_awards/band_members.csv)：團員對照，149 組（建議採用 82、不確定 10、不是團員 57），還沒確認
- [ ] [data/awards/artist_names.csv](../../data/awards/artist_names.csv)：98 條名稱統一規則，**已生效**，看有沒有不同意的（例如《N2：那屋瓦二號》判為不是藝人、YILITH 與鹿比 ∞ 吠陀的寫法）
- [x] 入圍紀錄只認案名文字：`compare_funders_awards.py` 也採用網站已判定的音樂人（影視局用 `artist_map.csv` 高／中信心並套 `artist_names.csv`，其他單位用申請者對別名檔），用音樂人的全部別名比；大支、以莉·高露等 7 位入圍者接上音樂人頁，影視局對到入圍者的補助 431 → 458 筆。順手拆開被別名「Faye」合併的 Faye 飛與飛鴻 FayeHong
- [ ] 陳穎達／陳穎達四重奏：要不要合併成同一組（謝明諺分別掛在兩邊的團員候選）

### 試聽（P0，目前最大缺口）

- [ ] 申請 Spotify client credentials，執行 `scripts/fetch_spotify.py`，產生 `data/listen/spotify_map.csv`（目前是 83 列人工核對的專輯，`note` 是 `manual`）
- [ ] 人工檢查補助金額前 200 名的比對結果（企劃書原訂存成 `data/awards/artist_links.csv`，要決定和 `spotify_map.csv` 是否合併成一份）
- [x] 把對應結果接進 `site/data/*.json`，讓 `web/` 在 build 時讀得到（`artists.json` 的 `spotify`，2026-12-24）
- [x] 音樂人頁加入 Spotify 嵌入播放器，按下才載入，目前 83 張（2026-12-24）
- [ ] 找過但 Spotify 連結還沒確認的：大支、青虫 aoi、黃玠瑋、彭佳慧、乩童秩序樂團、Dizparity、陳華、舞思愛、林廣財、黃瑞豐、吉那罐子樂團、鄭雙雙、蘇明淵、搖滾童謠、葉穎、黃浩庭、張育瑞、張慶琳、古樂樂良春、暴君樂團、范宸菲、海島青年實驗室、异境樂團、Musa、張為智、有感覺樂團、歐巴尚青、娜塢悟吉納、拉卡.巫茂、YAHDDY、B3NCH PART¥¥、呂程程；陳以恆《罐頭塔》找到同名專輯，但發行月份與曲數都和評估表不同（Spotify 2024-11、12 首，評估表 2024-06、14 首）
- [ ] 鄭宜農《水星》（110 年）：Spotify 上找到的是《水逆》（2022-03，11 首），要確認是不是同一張改名
- [ ] 電台、首頁也加入 Spotify 嵌入播放器：優先播受補助的那張作品，沒有作品名才退回熱門歌；沒有 Spotify ID 的維持三個平台的搜尋連結

### 其他 P0

- [x] build 前資料檢查：`scripts/check_site_data.py`，各單位各年的筆數與金額對帳、藝人與網址 id 不重複，不通過 pages workflow 就停下（2026-12-21）
- [x] 錯誤回報：issue 範本（藝人資料、演出或場館、網站），藝人頁直接開藝人範本並帶入名稱（2026-12-21）
- [x] 404 頁：`web/app/not-found.tsx`，部署時複製到 Pages 根目錄（2026-12-21）
- [ ] 同步更新規格文件：[README.md](README.md) 的「目前進度」、[01-tax-playlist-flow.md](01-tax-playlist-flow.md) 還停在功能初版，沒寫到改版（電台、稅金歌單、現場地圖、稅金之河）
- [ ] 網址不帶 GitHub 帳號名稱：改用 Cloudflare Pages 發布，之後在 Cloudflare 買網域（2026-12-22 決定）
  - 發布流程：Cloudflare Pages 連 repo，或在 GitHub Actions 用 wrangler 上傳；build 前一樣要跑 `build_site_data.py`、`check_site_data.py`；爬蟲 bot 的 commit 要能觸發重新發布（現在靠 `pages.yml` 的 `workflow_run`）
  - 新站放網域根目錄（`BASE_PATH` 留空），舊版 `site/` 決定要不要保留；`SITE_URL` 改成新網域，og:image、sitemap、canonical 跟著變
  - 404：Cloudflare Pages 會直接用根目錄的 `404.html`
  - 要改的寫死網址：`web/lib/seo.ts` 的預設 `SITE_URL`、`.github/ISSUE_TEMPLATE/config.yml`、`web/README.md`、`CLAUDE.md` 與規格文件裡的 GitHub Pages 說明
  - 舊網址 `liam9930.github.io/moc-project-study/web/` 導到新網域（GitHub Pages 不能設伺服器轉址，要留一個轉址頁），已分享出去的連結才不會失效
  - 「回報錯誤」仍開到 `github.com/liam9930/moc-project-study` 的 issue（`web/lib/constants.ts` 的 `REPO_URL`）：要不要改成組織帳號或表單
  - 上線後到 Google Search Console 提交的是新網域的 sitemap

### 開發流程上還沒做的階段

- [ ] 階段 3 試用：找三到五個人試用，留下試用紀錄
- [ ] 階段 4 依試用結果調整功能
- [ ] 階段 8 細節優化：手機版、效能、無障礙、文案、錯誤狀態，訂一份上線檢查清單
- [ ] 階段 9 上線：說明頁與資料出處定稿

### P1（上線後的優化）

- [x] 分享圖卡：稅金歌單產生 1080×1920 直式圖（「存成直式圖卡」）；各頁與每位音樂人的社群預覽圖（`og.png`）（2026-12-21）
- [x] SEO：`sitemap.xml`、每頁的 title／description／canonical、音樂人頁 `MusicGroup`、演出 `MusicEvent` 結構化資料（2026-12-21）
- [ ] 上線後到 Google Search Console 提交 sitemap（網站在子路徑時 robots.txt 不會生效）
- [ ] 流量統計：Cloudflare Web Analytics 看瀏覽量、訪客、熱門頁面、來源（搬到 Cloudflare Pages 時在後台開啟，不用改程式）
- [ ] 事件統計：Umami Cloud 免費方案記 `play_click`、`ticket_click`、`share_click` 等（Cloudflare 記不到自訂事件）；沒有每週 email 報表，自己上後台看，或之後用 Umami API 產生
- [ ] 電台的滑動手勢與鍵盤快捷鍵
- [ ] 現場頁：加入行事曆（.ics）
- [ ] 精選設定檔：首頁推薦與主題電台（例如金曲季「今年入圍台」）用 JSON 手動指定
- [ ] 擴充演出來源：更多場館的 KKTIX 帳號、Accupass、拓元、OPENTIX、中南部場館
- [ ] 作品名稱補齊：效益評估表只對得上一部分，有些名稱的空格被吃掉
- [ ] 中文字型改成只收網站用到的字（考慮中，2026-12-30）
  - 問題：第一次切到音樂人、稅金之河、現場會停頓約 0.5 秒。新頁有沒載過的字，要補下載 Google 的分段字型（各 6–13 個檔、0.3–0.7 MB），React 換頁轉場會凍住舊畫面等字型（上限 0.5 秒）。第二次切就有快取，不會停頓
  - 現況：Google 依常用度切包，每包約 60 KB，出現一個字就要下載整包；首頁就要 57 個檔、2.5 MB
  - 做法：用本機 Chrome 走過全站，記下五個字重（黑體 400／500／700、宋體 700／900）各用到哪些字，請 Google Fonts 用 `text=` 精準切檔，放進 `web/public/fonts/` 自己提供；Google 原本的字型留在後面當後備
  - 預估：八個主要頁面的字切出來 279 KB；加上全部藝人頁推估約 0.8 MB，載一次就涵蓋全站，換頁不再停頓
  - 已實驗：沒收錄的新字（例如每天更新的演出名稱）只會多抓一包後備，畫出來仍是思源字型。只是遇到缺字時，換頁可能偶爾還是會停頓
  - 要一起改：`app/layout.tsx` 的 `TC_FONT_CSS`、開場導覽 `public/intro/index.html`（兩邊共用快取）；新增很多藝人後要重跑收字的腳本

### 待確認的事

文案與畫面：

- [x] 首頁年度焦點的標籤：維持「年度焦點」；依當年補助金額排序，但頁面不寫「金額最高」
- [x] 首頁大標：改為「涓滴成海，處處弦歌」
- [x] 年度焦點的連結文字：改為「認識 X：作品、演出與補助 →」
- [ ] 帳本頁與說明頁的語氣：維持口語（「喔」「先說好」），或收回半正式（讀者偏記者、研究者）
- [ ] 藝人頁的入圍年份顯示民國年（114），其他頁多用西元，要不要統一
- [x] 「你的那一份」的全國賦稅收入（`lib/constants.ts` 的 `TAX_REVENUE`，2025 年 3 兆 7,879 億元）：對照財政部 115 年 2 月 11 日新聞稿〈全國賦稅收入統計〉的修正數，一致（2026-12-22）

方向：

- [x] OPENTIX：改用文化部藝文活動開放資料（售票連結多是 OPENTIX），國藝會的音樂團體建了藝人頁。原本的說明：國藝會 6,540 筆補助中 4,099 筆是演出類，受補助的樂團多在國家音樂廳、衛武營、臺中歌劇院演出，票在 OPENTIX 賣；現有演出資料（KKTIX、iNDIEVOX）只對到 1 位國藝會受補助者
- [ ] 稅金之河頁面約 528 KB（「其他受補助者」清單占大半），要不要改成點了單位才載入

- [x] 流量統計工具：Cloudflare Web Analytics＋Umami Cloud（免費、不用 cookie、不用跳同意視窗）；不用 GA4（要 cookie 同意）；Plausible 有每週報表、Search Console 整合，但要付費，之後需要再考慮（2026-12-22）
- [ ] 「平均每人出了」的分母：目前用全國人口（`lib/constants.ts`，約 2,340 萬），要不要改成納稅人或補上各年人口
- [ ] 電台與藝人頁是否只放影視局（企劃書建議只放影視局）
- [ ] 藝人照片：Spotify 照片授權確認前，維持依名字自動配色
- [x] 幕後音樂人：製作人、編曲人、混音師也建藝人頁，和歌手、樂團一樣（2026-12-21）

## 專案 2：有補助嗎？（尚未開始）

- [ ] 題庫：從 `nominees_funding.csv` 產生 `quiz.json`，加「可出題」欄位與人工檢查清單（只出金曲 29 屆、金音對應年度以後；避開短名字與 `AMBIGUOUS`）
- [ ] 遊戲雛型 `/quiz`：一局 10 題、作答、揭曉、結算，「有」和「資料中沒找到」接近各半
- [ ] 主題局（語言局、樂團局、新人局）與結局的資料故事
- [ ] 分享圖卡
- [ ] 決定影視司票券實名制補助要分開標示還是排除

## 專案 3：縣市音樂帳本（尚未開始）

- [ ] 機關 → 縣市對照表（約 44.8 億掛在中央機關，要另外對所在縣市，對不到列為「中央」）
- [ ] 標案分類（活動／製作／設備／教育／其他），清掉設備、樂器採購
- [ ] 產生 `data/tenders/tenders_by_county.csv`，檢查各縣市總額、每人平均、限制性招標比例是否合理
- [ ] 補資料：各縣市人口（內政部戶政司）、縣市界線 TopoJSON
- [ ] 案名比對受補助藝人（`artist_aliases.json`）
- [ ] 地圖＋縣市頁雛型 `/county`
- [ ] 主題卡片：跨年請誰唱、音樂節排行、直接指定

## 資料與維護

- [x] 遠端分支 `claude/tenders-1796899489`（2026-12-10，標案資料）：main 已有較新的 `crawl_tenders.py` 與 `tenders.csv`，2026-12-18 刪除
- [ ] 舊版 `site/`：新站完成後決定要不要取代
