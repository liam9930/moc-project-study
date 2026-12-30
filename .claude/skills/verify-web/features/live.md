# 現場

列出受補助音樂人的近期演出，可以依城市篩選，和臺灣地圖連動。

## Sub-features

- `live-list` 依月份列出還沒開始的場次。
- `live-city` 選城市，列表和地圖一起篩。
- `live-map` 點票根的日期，地圖標出那一場。
- `live-ticket` 「買票」開售票頁，名字連到音樂人頁。

## How to get to it (user POV)

- 主選單的「現場」。
- 直接開 `/live`。

## Driving it with drive.mjs

Preconditions: 基本狀態。`$D goto /live` 後先看有哪些城市：`$D eval "[...document.querySelectorAll('[aria-label=篩選城市] button')].map(b=>b.innerText)"`。

- **篩城市。** `$D click --role button --name 高雄`，等 1 秒。`$D text 'main ol'` 的「買票」次數等於按鈕上的數字，地點都在高雄。
- **回到全部。** `$D click --role button --name 全部`，場次數恢復。
- **地圖連動。** `$D snapshot | grep 在地圖上看` 挑後面的一場，用它的完整名字 `$D click --role button --name "<名字>"`。再看 `snapshot`，那顆變成 `[pressed]`，地圖下方的票卡也換成同一場。
- **買票。** `$D click --role link --name 買票 --nth 1`，`$D log` 有一筆 `[tab]` 是售票頁網址。
- **證據。** 篩選前後各 `$D screenshot`，再 `$D errors`。

## Gotchas

- 場次是建置時的資料，打開後會再拿掉已經開始的，所以數字會比 `site/data` 少。
- 某個城市可能剛好沒有場次，按鈕就不會出現。先看有哪些再選。
- 地圖下方的票卡和列表是同一場時，「買票」會有兩個，計數時只看 `main ol`。
