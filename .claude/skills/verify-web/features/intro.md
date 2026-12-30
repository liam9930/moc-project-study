# 開場導覽

第一次打開首頁會先看到一本夜晚的立體書，看完或略過才露出首頁。

## Sub-features

- `intro-first` 第一次來會播，看過就不再播。
- `intro-skip` 按「略過」或 Esc 離開。
- `intro-replay` 用 `/?intro` 重看。
- `intro-reduced` 設了減少動態就不播。

## How to get to it (user POV)

- 第一次打開首頁。
- 頁尾的「重看開場」。
- 直接開 `/?intro`。

## Driving it with drive.mjs

Preconditions: 基本狀態。看過的話先 `$D forget`。需要連得到 jsDelivr。

- **第一次來。** `$D goto /`，`$D eval "document.documentElement.dataset.intro"` 是 `"1"`。`$D wait --role button --name 翻開這本書 --timeout 15000`。
- **略過。** `$D click --role button --name 略過 --nth 2`，等 2 秒。`$D eval "[document.documentElement.dataset.intro??null,localStorage.getItem('taxPlaylist.introSeen'),document.querySelectorAll('iframe').length]"` 是 `[null,"1",0]`。
- **不再播。** `$D goto /`，`$D eval "document.documentElement.dataset.intro??null"` 是 `null`，直接看到首頁。
- **重看與 Esc。** `$D goto "/?intro"`，書出現後 `$D press Escape`，等 2 秒。導覽消失，網址不再有 `?intro`。
- **減少動態。** `$D forget`，`$D view --motion reduce`，`$D goto /`，不播。結束後 `$D view --motion normal`。
- **證據。** 略過前後各 `$D screenshot intro --now`、`$D screenshot home`，再 `$D errors`。

## Gotchas

- 「略過」有兩顆：第 1 顆是導覽畫出來前墊在底下的，第 2 顆在導覽裡。導覽出來後要點第 2 顆，點第 1 顆會報錯說被 iframe 蓋住。
- 只有首頁會播，直接開其他頁不會。
- 收場要 1.8 秒，太早檢查 `data-intro` 會是 `leaving`。
- 立體書翻頁的內容是 3D 畫面，無障礙樹看不到，要看截圖。
