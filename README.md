# moc-project-study

文化部流行音樂補助資料，以及全台現場演出的資料收集。目標是回答兩個問題：

- 補助的錢去了哪裡、產生了什麼？
- 音樂實際在哪裡發生？

## 爬蟲

| 檔案 | 做什麼 | 輸出 |
| --- | --- | --- |
| `crawl-awards.mjs` | 抓文化部獎補助資訊網的「獲獎補助名單」公告（預設影視局流行音樂產業組，`--unit 49`） | `data/announcements.json`、`data/awards.csv` |
| `download-attachments.mjs` | 下載公告附件，例如效益評估表（`--only 效益評估`） | `data/attachments/` |
| `crawl-shows.mjs` | 抓各場館與主辦單位的演出（KKTIX、iNDIEVOX），用地址對回 `venues.json` 的場館，每次執行累積 | `data/shows.json`、`data/shows.csv` |

都是 Node 18 以上、不需安裝套件：

```
node crawl-awards.mjs
node download-attachments.mjs --only 效益評估
node crawl-shows.mjs            # 加 --debug 另存 iNDIEVOX 原始頁面
```

`crawl-shows.mjs` 由 `.github/workflows/crawl-shows.yml` 每天臺北時間 03:17 自動執行，有新資料才 commit。

## 設定

- `venues.json`：場館名單。`kktix` / `indievox` 是場館自己的售票頁；`address` 與 `aliases` 用來把主辦單位的演出對回場館。
- `organizers.json`：KKTIX 主辦單位子網域。`seeds` 手動加入，`discovered` 由爬蟲自動加入。

## 已整理的資料（`data/awards/`）

| 檔案 | 內容 |
| --- | --- |
| `awards.csv` | 107–115 年影視局流行音樂補助名單，1,697 筆 |
| `artist_map.csv`、`artist_summary.csv` | 申請者對應到藝人，以及每位藝人的補助總額 |
| `eval_table.csv` | 從效益評估表 PDF 解析出的欄位 |
| `festival_grants.csv` | 行銷推廣補助中的國內音樂祭與舉辦縣市 |

`scripts/` 是產生這些檔案的 Python 腳本。

## 注意

- 獎補助資訊網的資料以網站公告為準；網站本身有欄位錯置（107–108 年）與重複列（110 年錄製升級），`build_artists.py` 會標記。
- 演出資料只涵蓋有使用 KKTIX 或 iNDIEVOX 的場次，現場票、社群公告的演出抓不到。
