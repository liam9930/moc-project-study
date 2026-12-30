# 聽與記錄

聽一組音樂人、記成聽過了、追蹤演出，在「我的」看到自己的歌單並分享。紀錄只存在瀏覽器裡。

## Sub-features

- `listen-play` 「聽聽看」另開 Spotify，播放列顯示正在聽。
- `listen-album` 核對過專輯的音樂人，在同一頁展開播放器。
- `listen-heard` 「聽過了」可以記、可以取消。
- `listen-follow` 追蹤演出。
- `mine-list` 「我的」列出聽過的組數與補助合計。
- `mine-share` 複製分享連結，朋友打開看得到歌單。
- `mine-card` 存成直式圖卡。

## How to get to it (user POV)

- 音樂人頁上方與「近期演出」的按鈕。
- 首頁年度焦點的按鈕、目錄每列的播放鈕、底部播放列。
- 主選單的「我的」。

## Driving it with drive.mjs

Preconditions: 基本狀態，還沒聽過任何一組。`$D goto /mine` 有「這裡還空空的」。

- **進音樂人頁。** `$D goto "/radio?funder=all&year=all"`，`$D click --role link --name 大象體操`，`$D wait --url /artist/`。
- **記錄。** `$D click --role button --name 記成聽過了`，`$D click --role button --name "追蹤 大象體操"`，`$D click --role link --name 聽聽看`。
- **對照儲存的資料。** `$D eval "localStorage.getItem('taxPlaylist.v2')"`。`heard`、`follow` 有同一個 id，`now` 是大象體操。`$D log` 有一筆 `[tab] https://open.spotify.com/search/大象體操`。
- **我的。** `$D click --role link --name 我的`，`$D wait --text 移除`。`$D text main` 有「已經聽了 1 組」。
- **分享。** `$D click --role button --name 分享我的稅金歌單`，`$D wait --text 已複製連結`，`$D eval "navigator.clipboard.readText()"`。網址含 `/moc-project-study/web/mine/?ids=`。用 `$D goto "/mine?ids=<id>"` 打開，有「朋友分享的稅金歌單」。
- **圖卡。** `$D click --role button --name 存成直式圖卡`，`$D wait --text 圖卡好了`。PNG 下載到證據資料夾，打開看名字有沒有畫對。
- **站內播放器。** 找一組有專輯的：到 `data/listen/spotify_map.csv` 挑一個核對過的名字，搜尋後點進去。`$D click --role button --name 打開這一頁的播放器`，`$D eval "document.querySelector('main iframe')?.src"` 是 `open.spotify.com/embed/album/` 開頭。
- **重新整理還在。** `$D goto /mine`，組數不變。
- **證據。** `$D screenshot mine`、`$D errors`。

## Gotchas

- 有專輯的音樂人，「聽聽看」是按鈕；沒有的是連結。
- Spotify 被擋掉，播放器裡是空白的，`log` 會有一筆 `[blocked]`。這是預期的，只能驗網址。
- 「我的」的「按人口換算」不滿一元很正常。
