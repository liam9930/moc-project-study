# 找音樂人

從全部獲得補助的音樂人裡，用搜尋和篩選找到想聽的。條件都在網址上，可以分享。

## Sub-features

- `radio-default` 沒帶條件就是全部單位、歷年合計。
- `radio-search-header` 從任何一頁的刊頭搜尋。
- `radio-search-page` 在音樂人頁邊打邊篩，兩個搜尋框同步。
- `radio-filter` 依單位、年份、補助類型、入圍篩選。
- `radio-empty` 找不到人時的提示與清除篩選。
- `radio-random` 「幫我挑一組」。
- `radio-share` 直接開帶條件的網址，結果相同。

## How to get to it (user POV)

- 主選單的「音樂人」。
- 刊頭的搜尋框，按 Enter 或「搜尋」。
- 播放列的「幫我挑一組」，首頁的「全部 N 組」。
- 直接開 `/radio?funder=ncaf&year=2024` 這種網址。

## Driving it with drive.mjs

Preconditions: 基本狀態。

- **預設。** `$D goto /radio`。`$D snapshot` 裡「全部單位」是 `[pressed]`，年份是「歷年合計」。
- **刊頭搜尋。** `$D goto /river`，`$D fill 大象體操`，`$D press Enter`，`$D wait --url q=大象體操`，`$D wait --text "1 組"`。`$D text 'main ol'` 只有大象體操。
- **清空。** `$D fill "" --nth 2`，`$D wait --text 再看更多`。兩個搜尋框都空了，組數變回全部。
- **換單位與年份。** `$D goto /radio`，`$D click --role button --name 國藝會`，`$D wait --url funder=ncaf`，`$D select "2024 年" --name 年份`，`$D wait --url year=2024`。`$D text 'main p[aria-live]'` 的組數和金額兩次都有變，網址同時留著 `ncaf` 和 `2024`。
- **找不到。** `$D fill 沒有這個人喔喔 --nth 2`，`$D wait --text 找不到人`。`$D click --role button --name 清除篩選`，`$D wait --gone 找不到人`。
- **隨機。** `$D click --role button --name 幫我挑一組`，`$D wait --url sort=random`。再按一次，`seed` 會變。
- **證據。** `$D screenshot radio`、`$D errors`。

## Gotchas

- 音樂人頁有兩個同名的搜尋框：刊頭是第 1 個，頁面裡是第 2 個。
- 搜尋是模糊比對，`zzzz` 也會有結果。測找不到人要用長一點的中文。
- 開始搜尋會自動改成全部單位、所有年份，清空後才還原，這是設計。
- 已知問題（2026-12-30）：刊頭搜尋、清空之後，1 秒內接著選單位再選年份，單位會跳回「全部單位」。每一步隔 1 秒就正常。修好後刪掉這條，把連續操作加進上面的步驟。
