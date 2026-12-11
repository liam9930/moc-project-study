# moc-project-study

政府用稅金補助音樂的資料，以及全臺現場演出的資料收集。目標是回答兩個問題：

- 補助的錢去了哪裡、產生了什麼？
- 音樂實際在哪裡發生？

## 資料來源

補助（詳見下方「其他補助單位」與 `docs/funding-sources.md`）：

| 補助單位 | 來源 | 取得方式 |
| --- | --- | --- |
| 文化部影視及流行音樂產業局（流行音樂產業組） | [文化部獎補助資訊網](https://grants.moc.gov.tw/Web/)獲補助名單公告、效益評估表 | `crawl-awards.mjs` |
| 文化部影視及流行音樂發展司 | 同上，只留流行音樂、金曲相關公告 | `crawl-awards.mjs --unit 306` |
| 文化部藝術發展司、人文及出版司、文化交流司，國立傳統藝術中心 | 同上，逐案挑音樂（分類加關鍵字） | `crawl-awards.mjs --unit 53/35/37/47`、`scripts/build_moc_units.py` |
| 國家文化藝術基金會 | [補助名單查詢](https://www.ncafroc.org.tw/search_founding_list.html) | `scripts/crawl_tenders.py` | 查政府電子採購網的決標公告，標案名稱含「音樂」「演唱」「樂團」的勞務採購 | `data/tenders/tenders.csv` |
| `crawl-ncaf.mjs` |
| 客家委員會 | [獎補助結果](https://www.hakka.gov.tw/chhakka/app/data/list?id=326)每季補助情形公告（PDF，關鍵字挑音樂） | `scripts/crawl_hakka.py` |
| 原住民族委員會 | [補助團體私人情形報表](https://www.cip.gov.tw/zh-tw/news/data-list/A0B9313839EF53DE/index.html?cumid=A0B9313839EF53DE)（PDF，111 年起，關鍵字挑音樂） | `scripts/crawl_cip.py` |
| `scripts/crawl_tainan.py` | 抓臺南市文化局對民間團體補(捐)助經費明細表（ODS），用關鍵字挑出音樂相關 | `data/funders/tainan-culture/grants.csv`、`report.csv`、`review.csv` |
| `scripts/crawl_hualien.py` | 抓花蓮縣文化局對民間團體補(捐)助經費明細表（PDF），用關鍵字挑出音樂相關 | `data/funders/hualien-culture/grants.csv`、`report.csv`、`review.csv` |
| `scripts/crawl_hsinchu.py` | 抓新竹市文化局民間團體獎補助報表（PDF 季報），用關鍵字挑出音樂相關 | `data/funders/hsinchu-city-culture/grants.csv`、`report.csv`、`review.csv` |
| `scripts/crawl_taichung_culture.py` | 抓臺中市文化局會計室的對民間團體補(捐)助經費明細表（PDF／XLSX 季報），用關鍵字挑出音樂相關 | `data/funders/taichung-culture/grants.csv`、`report.csv`、`review.csv` |
| `scripts/crawl_ntpc_culture.py` | 抓新北市文化局的對民間團體補(捐)助經費明細表（PDF 季報），用關鍵字挑出音樂相關 | `data/funders/ntpc-culture/grants.csv`、`report.csv`、`review.csv` |
| `scripts/crawl_taipei.py` | 抓臺北市文化局藝文補助結果公告（PDF）中的音樂類、傳統音樂類，兩岸／國際文化交流的音樂類型，以及年度演藝團隊的音樂組 | `data/funders/taipei-culture/grants.csv`、`report.csv` |
| 臺中市政府新聞局 | [流行音樂補助歷年核定結果](https://www.news.taichung.gov.tw/14786/14864/1519161/1519171/1519173/1519567/post)（PDF） | 手動整理 |
| 高雄市政府文化局 | [藝文補助公告](https://khcc.kcg.gov.tw/)的表演藝術類補助一覽表（PDF）、大港開唱補助經費 | `scripts/crawl_kaohsiung.py` |
| 臺南市政府文化局 | [支付或接受的補助](https://culture.tainan.gov.tw/form/index?Parser=2,8,66)的對民間團體補(捐)助經費明細表（ODS，108 年起，關鍵字挑音樂） | `scripts/crawl_tainan.py` |
| 花蓮縣文化局 | [政府資訊公開](https://www.hccc.gov.tw/zh-tw/Download/List/40)的對民間團體補(捐)助經費明細表（PDF，107 年起，關鍵字挑音樂） | `scripts/crawl_hualien.py` |
| 新竹市文化局 | [政府公開資訊 > 支付補助](https://culture.hccg.gov.tw/ch/home.jsp?id=236&parentpath=0,5)的民間團體獎補助報表（PDF 季報，106 年第 4 季起，關鍵字挑音樂） | `scripts/crawl_hsinchu.py` |
| 臺中市政府文化局 | [支付或接受補助(捐贈)](https://www.culture.taichung.gov.tw/2078541/Lpsimplelist)的會計室對民間團體補(捐)助經費明細表（季報，105 年起，關鍵字挑音樂） | `scripts/crawl_taichung_culture.py` |
| 新北市政府文化局 | [補助經費](https://www.culture.ntpc.gov.tw/xmdoc/cont?xsmsid=0h298338928991295480)的對民間團體補(捐)助經費明細表（PDF 季報，108 年起，關鍵字挑音樂） | `scripts/crawl_ntpc_culture.py` |
| 臺北市政府文化局 | [最新消息](https://culture.gov.taipei/News.aspx?n=63F36AA6E434AD08&sms=78D644F2755ACCAA)的藝文補助結果公告（PDF，107 年起，音樂類與傳統音樂類）、年度演藝團隊徵選結果 | `scripts/crawl_taipei.py` |

標案（政府採購，和補助分開，不算進補助總額）：[政府電子採購網](https://web.pcc.gov.tw/prkms/tender/common/agent/indexTenderAgent)決標公告，`scripts/crawl_tenders.py`。

獎項：金曲獎（流行音樂作品類）、金音創作獎的入圍與得獎名單，來自中文維基百科（CC BY-SA 4.0，`scripts/fetch_music_awards.py`），用來比對受補助藝人。

演出：KKTIX、iNDIEVOX（`crawl-shows.mjs`）。常態演出場所：臺北市文化局「臺北非常Live!」、台北爵士音樂節公告等（人工整理）。座標：臺北市門牌位置數值資料、OpenStreetMap Nominatim（© OpenStreetMap contributors）。

## 爬蟲

| 檔案 | 做什麼 | 輸出 |
| --- | --- | --- |
| `crawl-awards.mjs` | 抓文化部獎補助資訊網的「獲獎補助名單」公告（預設影視局流行音樂產業組，`--unit 49`）。`--list` 只抓列表、輸出公告標題，用來挑 `--match` | `data/announcements.json`、`data/awards.csv` |
| `download-attachments.mjs` | 下載公告附件，例如效益評估表（`--only 效益評估`） | `data/attachments/` |
| `scripts/crawl_kaohsiung.py` | 抓高雄市文化局表演藝術補助一覽表（PDF）中的音樂類與大港開唱 | `data/funders/kaohsiung-culture/grants.csv`、`report.csv` |
| `scripts/crawl_hakka.py` | 抓客委會每季補助情形公告（PDF），用關鍵字挑出音樂相關 | `data/funders/hakka/grants.csv`、`report.csv`、`review.csv` |
| `scripts/crawl_cip.py` | 抓原民會每季補助民間團體及個人情形季報表（PDF），用關鍵字挑出音樂相關 | `data/funders/cip/grants.csv`、`report.csv` |
| `crawl-ncaf.mjs` | 抓國藝會補助名單，只留音樂相關（常態補助的音樂類，加上專案與國際交流中名稱有音樂關鍵字的） | `data/funders/ncaf/grants.csv`、`report.csv` |
| `crawl-shows.mjs` | 抓各場館與主辦單位的演出（KKTIX、iNDIEVOX），用地址對回 `venues.json` 的場館，標上受補助藝人，每次執行累積 | `data/shows.csv`、`data/funded_artists_shows.csv`、`data/feeds_report.csv` |

都是 Node 18 以上、不需安裝套件：

```
node crawl-awards.mjs
node download-attachments.mjs --only 效益評估
node crawl-shows.mjs            # 加 --debug 另存 iNDIEVOX 原始頁面
```

`crawl-shows.mjs` 由 `.github/workflows/crawl-shows.yml` 每天臺北時間 03:17 自動執行，有新資料才 commit。

## 設定

- `venues.json`：場館名單。`kktix` / `indievox` 是場館自己的售票頁；`address` 與 `aliases` 用來把主辦單位的演出對回場館。
- `organizers.json`：KKTIX 主辦單位子網域。`seeds` 手動加入，`discovered` 由爬蟲自動加入。哪些帳號真的存在、抓到幾筆、留下幾筆，看 `data/feeds_report.csv`。
- `data/awards/artist_aliases.json`：受補助藝人的比對別名，由 `python3 scripts/build_artist_aliases.py` 從 `artist_map.csv` 產生。誤判的名字加到腳本的 `AMBIGUOUS` 再重跑。

## 輸出

| 檔案 | 內容 |
| --- | --- |
| `data/shows.csv` | 每場演出：時間、縣市、場館、標題、`fundedArtists`（受補助藝人）、主辦、網址、第一次與最後一次抓到的日期 |
| `data/funded_artists_shows.csv` | 每位受補助藝人：演出場數、雙北以外場數、各縣市場數、最近一場 |
| `data/feeds_report.csv` | 每個 KKTIX 帳號的抓取結果 |

## 常態演出場所（`data/regular_venues.json`、`.csv`）

臺北的音樂酒吧、音樂餐廳、爵士酒吧多半不賣票，而是固定班表或在 FB/IG 公告，所以售票平台抓不到。這份名單人工整理，和 `shows.json` 的單場售票演出分開：

- 來源：臺北市文化局「2026 臺北非常Live!」入選場館（26 處），加上 2025 台北爵士音樂節「巷弄即興台」的 9 間爵士酒吧。
- `weekly`：有公開固定班表的才填（目前只有 Blue Note、Sappho）。
- `programs`：參與過的政府補助或串聯活動。
- 地址出自官方公告、臺北旅遊網場館介紹與媒體報導；5 間仍待查（`note` 有標）。其中有售票的場館也加進了 `venues.json`，讓爬蟲能把主辦單位賣的場次對回去。
- 座標：`scripts/geocode.mjs` 每天跟著爬蟲跑。臺北市的地址比對[臺北市門牌位置數值資料](https://data.gov.tw/dataset/155472)（民政局，每月更新），從 TWD97 轉成經緯度；其他縣市或對不到的才用 OpenStreetMap Nominatim（需標示 © OpenStreetMap contributors）。`geoPrecision` 標示精度：`門牌`、`鄰近門牌（N號）`、`路段（約略）`。

## 已整理的資料（`data/awards/`）

| 檔案 | 內容 |
| --- | --- |
| `awards.csv` | 107–115 年影視局流行音樂補助名單，1,697 筆 |
| `artist_map.csv`、`artist_summary.csv` | 申請者對應到藝人，以及每位藝人的補助總額。申請者是經紀或唱片公司時，會用其他案子已確認的藝人名去比對案名（`method` 為 `known_artist_in_case`，信心度 medium；新媒體節目、跨界合製與對到多位藝人的另標 `needs_review`） |
| `eval_table.csv` | 從效益評估表 PDF 解析出的欄位 |
| `festival_grants.csv` | 行銷推廣補助中的國內音樂祭與舉辦縣市 |

`scripts/` 是產生這些檔案的 Python 腳本。

## 網站（`site/`）

純靜態網頁，不需建置工具。本機預覽：

```
python3 scripts/build_site_data.py
cd site && python3 -m http.server
```

`.github/workflows/pages.yml` 在 main 有變動、或每日爬蟲跑完後，重新產生資料並發布到 GitHub Pages（需在 repo 的 Settings → Pages 把 Source 設成「GitHub Actions」）。

## 其他補助單位（`data/funders/`）

只收錢來自稅收的單位。調查結果與各單位資料格式見 `docs/funding-sources.md`。`.github/workflows/crawl-funders.yml` 每週跑一次：

- `ncaf/`：國藝會（`crawl-ncaf.mjs`）
- `moc-306/`：文化部影視及流行音樂發展司（`crawl-awards.mjs --unit 306 --out data/funders/moc-306 --match ...`），只留標題有「流行音樂」或「金曲」、不含駐村的公告
- `moc-53/`、`moc-47/`、`moc-35/`、`moc-37/`：文化部藝術發展司、國立傳統藝術中心、人文及出版司、文化交流司（`--match` 見 `.github/workflows/crawl-funders.yml`）。這些單位的公告混有大量非音樂案子，標題先排除駐村、視覺藝術、文學、漫畫等，再由 `scripts/build_moc_units.py` 逐案挑出音樂寫成 `grants.csv`（各公告共幾案、收幾案看 `report.csv`）：
  - 傳藝中心「傳統音樂」類別、族群音樂／原住民族音樂調查推廣專案整類收；「傳統戲劇」類別與戲曲專案不收。
  - 其他看案名與申請者的音樂字眼（沿用客委會的字表，加上傳統樂種、樂器、團名常見字）。戲曲團體或戲曲案（歌仔戲、布袋戲、京崑、亂彈等）要有「音樂會、樂團、演奏」這類明確字眼才收；音樂劇照收。
  - 107–108 年部分公告在網站上申請者與案名欄位填反，依內容對調回來，`note` 有註明。部分傳藝中心公告網站上兩欄都是案名，申請者留空。
- `kaohsiung-culture/`：高雄市政府文化局（`scripts/crawl_kaohsiung.py`，需要 `pdfplumber`）。藝文補助公告裡「表演藝術類獲補助一覽表」PDF 的音樂類段落，加上「2012–2019 大港開唱補助經費列表」。每份 PDF 抽到幾筆看 `report.csv`，目前涵蓋 99–115 年。早期 PDF 的「樂」「年」是 CJK 相容字，字中間也常被對齊排版塞空格，解析時會換回一般的字、拿掉空格。100 年第 1 期（掃描檔）與第 3 期（表格沒有格線）程式讀不了，人工抄錄在 `manual.csv`，爬蟲遇到這兩份 PDF 時改用那裡的資料。101 年以前的 PDF 最後有「音樂類 X 萬元（N 件）」的說明，有印的期別都和抽到的筆數、金額核對過。

  「活化流行音樂創作展演空間試辦計畫」（補助 live house、音樂餐廳每月的樂手演出費）不在藝文補助公告列表裡，文化局網站也搜尋不到。目前找到 104 年第二期、105 年第一期、106 年第二期、108 年兩期與 115 年的審核結果（共 49 筆），人工整理在 `live_venues.csv`；其中 105 年第一期與 108 年第二期是依 `PhotoData/PIC{民國日期}[_N].pdf` 的檔名規則逐日試出來的。審核結果只寫「每月最高補助額度」，金額記為「每月上限 × 月數」，網站上標成「金額為核定上限，實際撥款依核銷」。104 年第一期、105 年第二、三期、106 年第一期、107 年、109 年的名單還沒找到（檔名試過各期可能公告日期的平日，後綴到 `_3`）。
- `hakka/`：客家委員會（`scripts/crawl_hakka.py`，需要 `pdfplumber`）。「獎補助結果」裡每季的「補助情形公告」PDF 是所有補助混在一起，所以用關鍵字（音樂、歌、樂團、合唱、八音、鼓、英文 music 等）挑出音樂相關的案子，網站上標成「關鍵字判定為音樂」；名稱有「工程、規劃設計、裝修、景觀」等字的硬體案不算；地名鶯歌、鼓山，鼓勵、鼓舞，客語「打嘴鼓」（聊天）不算命中關鍵字。看過 `review.csv` 後另外補了客委會專用的字（二胡、笛、弦等樂器，說唱、樂舞、傳唱、教唱、唱遊、民謠，以及童謠的創作、展演、比賽；樂器字只看案名，因為申請者常有人名帶「琴」），排除「琴棋書畫、笛聲響起、有聲書」；這些字不放進共用的 `MUSIC_RE`，所以原民會不受影響。客家戲曲（採茶戲、客家大戲、戲曲研習）收進來，但只靠戲曲字才算音樂的另歸「客家戲曲（季報表）」，本來就有歌謠、八音等字的照原本分。歌謠班、研習、講座、聯誼、宣導這類案子保留，但歸成「社區歌謠研習與聯誼活動（季報表）」類別，網站上可以分開看；其中北管八音研習、詞曲創作研習、人才培訓，以及樂團、合唱團自己辦的研習和講座，另歸「音樂人才培訓與樂團研習（季報表）」（社區的歌謠班、歌唱班就算寫「培訓」也還是社區類，除非教的是八音、北管）；樂團辦的「健行音樂會」「樂齡同樂會」這類演出則回到一般類別。客家流行音樂的專門計畫（專輯製作發行、金曲歌手 MV、介入主流推廣）沒有公開核定名單，但錢都在季報裡；案名寫了計畫名稱的（「金曲歌手MV製作及推廣」「介入主流」）歸到該計畫，其他的專輯、巡演、整體營運案看不出是哪個計畫，留在一般類別。完整名單要向客委會申請政府資訊公開。季報的金額是「含累積金額」，同年度、同對象、同事項只留金額最大的一筆。有些 PDF 用了 CJK 相容字（「金」寫成 U+F90A），解析前先轉回一般字。102 年第 1、2、4 季的中文字是圖片，用 macOS Vision OCR 轉好存在 `manual_102.csv`（2,098 列；案名、對象可能有錯字，金額與日期是 PDF 原本的文字），爬蟲遇到這三季就讀這個檔。100 年第 2 季到 115 年都有資料（100 年第 1 季網站上沒有公告），每季抽到幾筆看 `report.csv`。

  關鍵字一定會漏：`review.csv` 列出沒命中關鍵字、但案名有唱、曲、謠、鼓、聲等字的案子（已排除「調查、觀音、娛樂」這類常見雜訊），照金額排序，用來人工檢查。發現真的是音樂的，就把對應的字補進 `MUSIC_RE`。
- `cip/`：原住民族委員會（`scripts/crawl_cip.py`，沿用 `crawl_hakka.py` 的關鍵字規則）。「補助團體私人情形報表」每季有好幾份 PDF（一般、基金、特別預算），「補助團體私人情形報表」列表只有 111 年以後；更早的報表網站上找不到列表，用搜尋找到的網址寫在 `crawl_cip.py` 的 `OLDER`：108 年全年（含綜合發展基金）、109 年上半年（找不到全年版）、110 年截至第 4 季（公務預算、綜合發展基金、紓困特別預算）。107 年以前沒找到。原民會自己的附屬機關（原住民族文化發展中心）不算補助民間，不收。「推展原住民族音樂產業補助」和它 110 年以前的前身「推展原住民族影視音樂文化創意產業補助」各自歸類，其他的是「補助民間團體及個人（季報表）」；「影視音樂文化創意產業補助」裡的電視節目、影片不算。客委會那邊看 `review.csv` 補的字（樂舞、說唱、傳唱、樂器等）也適用，原住民樂舞是歌舞一體的展演。同一案常在不同季或不同份報表重複出現，同年度、同對象，案名或金額相同的只留一筆。
- `tainan-culture/`：臺南市政府文化局（`scripts/crawl_tainan.py`，不需要額外套件）。「支付或接受的補助」裡的「對民間團體補(捐)助經費明細表」ODS，108 年起，每年上下半年各一份。明細表是當年累計（下半年那份寫「至12月止」），所以每年只用涵蓋到最晚月份的那一份，不把各期加總；用了哪一份、沒用哪一份看 `report.csv`。所有補助混在一起，用關鍵字挑音樂：沿用 `crawl_hakka.py` 的規則，另加北管、南管、箏、擊樂、爵士、重奏等臺南常見的字；歌仔戲、「XX歌劇團」（臺南的都是歌仔戲班）、視覺藝術與影視案子不算。表上單位是千元，寫進 CSV 時換成元。每份都和表上印的「合計」核對，結果寫在 `report.csv`。表演藝術類補助的事項只寫「115年第一期表演藝術類補助-<團體>」，看不出內容，沒命中關鍵字的都列進 `review.csv` 給人工檢查。
- `hualien-culture/`：花蓮縣文化局（`scripts/crawl_hualien.py`，需要 `pdfplumber`）。「政府資訊公開」裡的「對民間團體補(捐)助經費明細表」PDF，107 年起，每年第 2 季、第 4 季各一份。表格格式和臺南相同，每年選一份、關鍵字規則、合計核對都沿用 `crawl_tainan.py`。107 年第 4 季與 108 年的格線是細長的填色矩形，pdfplumber 預設抓不到表格，改用矩形的位置當格線。107 年的表沒有合計列，無法核對；112、114 年與 108 年和表上合計差 1–2 千元，是每筆四捨五入到千元的誤差。「補助資訊」裡另有 114、115 年的表演藝術補助名單 ODS，可以拿來核對，但年份太短，沒有另外抓。
- `hsinchu-city-culture/`：新竹市文化局（`scripts/crawl_hsinchu.py`，需要 `pdfplumber`）。「政府公開資訊 > 支付補助」的「民間團體獎補助報表」PDF 季報，106 年第 4 季起。表格格式和臺南相同，每年選一份、合計核對沿用 `crawl_tainan.py`；關鍵字另加童謠、民謠、古琴，並排除歌仔戲班雅韻歌劇坊。季報是當年累計，每年用涵蓋到最晚月份的那一份（115 年目前到第 3 季）；後一季偶爾會改寫前一季的事項文字、合併或更正金額，所以只用最後一份、不把各季加總。110 年以前的表沒有合計列，無法核對，111 年起都和表上合計相符。音樂案多是「竹風藝文饗宴」每場 1.5–2 萬的戶外演出、傑出演藝團隊（新竹交響管樂團、沂風室內合唱團），以及客家山歌、童謠研習班（歸在社區歌謠研習類）。另撥給財團法人新竹市文化基金會的營運補助（每年約 490 萬–1,395 萬）不算音樂，基金會轉出去的補助不在這份報表裡。
- `taichung-culture/`：臺中市政府文化局（`scripts/crawl_taichung_culture.py`，需要 `pdfplumber`）。
  - **來源**：「支付或接受補助(捐贈)」裡會計室的「對民間團體補(捐)助經費明細表」季報，105 年起。105 年是 XLSX，用標準函式庫解；106 年起是 PDF。101 年第 3 季是網頁不是檔案，沒收。
  - **只用每年最後一季**：季報是當年累計，每年只用最後一季（115 年目前到第 3 季）。網站很慢，所以只下載要用的那一份，其他季記在 `report.csv`。
  - **解析與核對**：表格格式、關鍵字、合計核對沿用 `crawl_tainan.py`。每年都和表上合計相符，108 年差 6.7 萬是每筆四捨五入到千元的誤差。
  - **另外排除的誤判**：古物修復（元保宮大鐘、鼓架修復 145 萬）、龍獅戰鼓團（舞獅）、文史和畫會的「專輯」、插畫、展覽、書法，以及九歌兒童劇團。
  - **結果**：每年約 200–580 萬，多為傑出演藝團隊與表演藝術活動補助，常見的有台灣揚琴樂團、臺灣青年管樂團、台中室內合唱團、大甲愛樂室內樂團、微笑唸歌團。
  - **和新聞局的分工**：臺中的流行音樂補助在新聞局（`taichung-news/`），不在這份表裡。
- `ntpc-culture/`：新北市政府文化局（`scripts/crawl_ntpc_culture.py`，需要 `pdfplumber`）。
  - **來源**：文化局網站「補助經費」頁的「新北市政府對民間團體補(捐)助經費明細表」PDF 季報，108 年起。檔名寫「新北市政府」，內容只有文化局主管的部分，合計列寫成「文化局主管合計」。
  - **只用每年最後一季**：季報是當年累計，每年只下載、只用最後一季（115 年目前到第 3 季）。
  - **解析與核對**：表格格式、關鍵字、合計核對沿用 `crawl_tainan.py`，每年都和表上合計相符。
  - **團名判斷**：音樂案大多是「演藝活動補助計畫」和「傑出演藝團隊」，事項只寫計畫名稱，要靠團名判斷。新北另加的團名字：
    - 樂坊（國樂、吉他）、Camerata、Ensemble、合奏、樂會；
    - 「三重」：原雙簧三重；
    - 「繫樂文教基金會」：擊樂文教基金會的錯字。
  - **排除**：歌子戲（歌仔戲）。
  - **結果**：每年約 150–270 萬。常見的有新北市交響樂團、臺北華新兒童合唱團、台北絲竹樂團、雙子打擊樂團、隨心所欲樂團。
  - **不算音樂的**：表上總額 108–113 年每年約 2,200–3,500 萬，大部分是社區營造等非音樂補助。114 年起跳到 2 億以上，是因為加進了撥給行政法人新北市美術館的營運費（114 年約 2.3 億）。
- `taipei-culture/`：臺北市政府文化局（`scripts/crawl_taipei.py`，需要 `pdfplumber`）。文化局「支付或接受之補助」的季報 104 年以後只剩文創發展科，表演藝術的補助改從「最新消息」裡的補助結果公告抓，107 年起：
  - 常態藝文補助（一年兩期）：PDF 依類別分段，只留「音樂類」「傳統音樂類」（`matchedBy=category`）。標題有時畫在表格的前幾列裡，有時同一頁先接續上一類、再開始下一類，所以每個表格各自看它上方到表頭列之間的文字決定類別。每個類別的序號應該是 1..N 連號，抽到的筆數和序號不合會寫在 `report.csv`；目前每一期都連號。「營運扶植」子表的序號另外從 1 起算，記在 `note`。
  - 「兩岸/國際文化交流」（出國）補助（一年四期）：只留「類型」含「音樂」的（音樂、傳統音樂），交流國家記在 `note`。
  - 年度（傑出）演藝團隊：金額只寫在公告內文（「台北打擊樂團」新臺幣75萬元），組別在附件的歷年獲選名單，只留音樂組。
  - 缺的：108–110 年各只公告了一期常態補助；110 年那期只有「第一次公告」（沒有音樂類），第二次公告沒有找到。109 年演藝團隊沒有公告。109、110 年的疫情專案補助名單沒有分類別，108–110 年的「表演藝術專案補助」沒有音樂類別（多是戲劇、舞蹈、音樂劇），都還沒收。

不能自動抓、手動整理的：

- `taichung-news/`：臺中市政府新聞局流行音樂補助（109 年起）與推廣硬地音樂活動補助（107–109 年）。新聞局網站從 GitHub Actions 連不到，所以從[歷年補助核定結果](https://www.news.taichung.gov.tw/14786/14864/1519161/1519171/1519173/1519567/post)的 PDF 手動整理，有印補助總金額的年度都核對過合計。112 年、108 年兩次與 109 年硬地音樂的 PDF 字型沒有對照表，文字抽不出來，是看 PDF 頁面人工抄錄的（這三份硬地音樂沒有印總額，只能逐筆核對）；108 年兩次公告用 `round` 欄的 1、2 區分。115 年春浪音樂節來函放棄，金額記為 0。

`build_site_data.py` 會把這些併進網站資料；申請者名稱和受補助藝人的別名完全相同時，才算同一位藝人。

## 標案（`data/tenders/`）

政府「買服務」的錢：委託廠商辦演唱會、音樂節、頒獎典禮、宣傳活動等。和補助性質不同，網站上放在獨立的「標案」分頁，不算進補助總額。

- 來源是政府電子採購網的決標公告查詢，107 年起逐年用標案名稱關鍵字（音樂、演唱、樂團）查，只查勞務類；工程類（場館興建、修繕）與財物類（樂器、音響設備）不收，名稱有工程、印製、清潔、維護等字樣的也排除（`NOT_MUSIC_RE`）。
- 欄位：決標公告日期、機關、案號、決標公告序號、標案名稱、招標方式、決標金額、原公告連結。同一案同一序號有更正公告時留最新的；後續擴充、契約變更是另一筆公告，各自列出。
- 得標廠商只在明細頁，但明細頁連看幾筆就會跳出驗證碼（防大量查詢），所以不抓，網站上連到原公告。查詢頁若也出現驗證碼，爬蟲會停下，沒查完的年度沿用舊資料。
- 只靠名稱判斷，學校的音樂比賽、校際交流、社區音樂會等也會收進來；名稱沒有這些字的音樂活動（例如只寫「跨年晚會」）會漏掉。
- `crawl-funders.yml` 每週重查今年與去年；要重抓全部時跑 `python3 scripts/crawl_tenders.py --from 107`。

## 金曲獎、金音創作獎（`data/music_awards/`）

看受補助的藝人和金曲獎、金音創作獎的入圍者、得獎者重疊多少。

```
python3 scripts/fetch_music_awards.py     # 抓名單 → nominees.csv（--refresh 重新下載）
python3 scripts/compare_music_awards.py   # 比對 → funded_matches.csv、funded_artists_awards.csv、summary.md、summary.json
```

- 範圍對齊補助的 107–115 年：金曲獎第 29–37 屆、金音創作獎第 9–17 屆。名單來自中文維基百科各屆頁面的「入圍暨得獎名單」，原始 wikitext 快取在 `data/raw/music_awards/`（不進版控）。得獎看表格裡的黃色圓點標記。
- `nominees.csv`：每一列是一個入圍，欄位為獎項、屆、民國年、組別、獎項名稱、是否得獎、入圍者、入圍作品、其他署名（演唱、演奏者、收錄專輯等）。報名單位與頒獎嘉賓不收。
- 比對只用影視局流行音樂補助裡對得到藝人的案子（`artist_aliases.json`），別名互相包含的條目（「楊肅浩」「家內事 楊肅浩」）會合併成同一人。金曲獎只算演唱類與演奏類；個人獎（作曲、編曲、製作人）只看入圍者本人，出版獎（專輯、歌手、樂團）才看署名欄的演唱者。作品名稱不比對，「feat. 某某」的客串也不算入圍。
- 字串比對會誤判：確認過的誤判別名放在 `compare_music_awards.py` 的 `EXCLUDE`，「別人名字裡剛好含有這個別名」的情況放在 `FALSE_CONTEXT`，加了之後重跑。
- 結果看 `summary.md`。

另一個方向：入圍者拿過哪些單位的補助（影視局、文化部其他司處、國藝會、客委會、原民會，以及臺北、新北、新竹、臺中（新聞局、文化局）、臺南、高雄、花蓮的地方政府）。

```
python3 scripts/compare_funders_awards.py   # → funder_matches.csv、nominees_funding.csv、funders_summary.md、funders_summary.json
```

- 影視局以外的名單只有申請者與案名，沒有藝人對應，所以反過來拿每位入圍者的名字去比申請者與案名；影視局也用同一方法算一次，各單位才能並列（數字和 `summary.md` 不完全相同）。文化部的影視司、藝發司、傳藝中心、人文司、交流司在總表合成一欄，八個地方政府單位（臺中有新聞局、文化局兩個）也合成一欄，逐單位的數字另列。補助年度限 107–115 年。影視司主要是票券實名制，錢給演唱會主辦單位，案名寫了藝人名才算到該藝人。
- 入圍者的名字：金曲個人獎取入圍者；出版獎的入圍者是專輯名時改取演唱者。括號裡只有一個名字的當本名，列了多人的是團員，不拿來比。別名規則沿用 `build_artist_aliases.py`；共同別名或互相包含（至少 3 字）的入圍者合併。
- 誤判（一般英文字、嵌在別的詞裡的短名、同名的人或活動）放在腳本的 `EXCLUDE`、`FALSE_CONTEXT`；申請者本身就是同名的另一人時（高雄的鋼琴家詹佳穎）用 `ROW_VETO` 整列排除。排除的別名只是不比對，入圍者仍算在人數裡。原民會有「某某等15人」的彙總列，看不到個別受補助者，會低估；新北市文化局的個人申請者名字遮了一字（林○光），也比不到。
- 各單位抓進來的補助範圍不同（國藝會含古典、傳統音樂，客委會含社區歌謠班），「補助有多少給了入圍者」的占比要搭配計畫別看。

## 網站資料（`site/data/`）

`python3 scripts/build_site_data.py` 把補助名單、藝人對應、效益評估表與演出合成網站用的 JSON：

- `grants.json`：每筆補助案，附上對到的效益評估（進度、作品名、曲數、發行年月、效益說明）與試聽搜尋連結。評估表用「同年度＋同申請者（或藝人）＋類別相符＋案名最像」配對；早期評估表的金額是單期款，所以金額只當加分。115 年的案子還沒有評估表。
- `tenders.json`：音樂相關標案，網站「標案」分頁用，和 `grants.json` 分開。
- `awards.json`：網站「金曲／金音」分頁用，來自 `data/music_awards/` 的 `summary.json` 與 `funders_summary.json`（比對腳本的產出，改了比對規則要先重跑兩支比對腳本）。每位入圍者對到的補助案用「年度＋金額＋{申請者, 案名}」對回 `grants.json` 的 id（不分欄位順序，因為影視局 107–108 年有欄位錯置；年度容許差一年，因為「赴國外參與國際活動」在 `artist_map.csv` 記的是公告年）。入圍者的補助裡已標了藝人的，就連到該藝人頁，`artists.json` 的 `nominees` 是回指的入圍者索引。
- `artists.json`：每位藝人（和 `artist_summary.csv` 同一套規則，只算 high / medium）的補助總額、案子與演出。
- 試聽連結是 Spotify／StreetVoice／YouTube 的搜尋頁，不是確認過的專輯頁。

## 注意

- 獎補助資訊網的資料以網站公告為準；網站本身有欄位錯置（107–108 年）與重複列（110 年錄製升級），`build_artists.py` 會標記。
- 演出資料只涵蓋有使用 KKTIX 或 iNDIEVOX 的場次，現場票、社群公告的演出抓不到。
