# 稅金之河

點一滴稅，看它依補助比例流過一個單位，落在一組音樂人身上；往下是歷年補助的河。

## Sub-features

- `river-opening` 開場依序出現：分流帶 → 支流 → 唱片球，中途不閃現。
- `river-drop-funder` 指定單位滴一滴，落在那個單位支持的音樂人。
- `river-drop-random` 「它會流向誰」隨機滴一滴。
- `river-log` 記下滴過幾滴、流到幾組。
- `river-sphere` 唱片球可以拖著轉，點封面打開卡片。
- `river-year` 選年度，數字和河跟著換。

## How to get to it (user POV)

- 主選單的「稅金之河」。
- 直接開 `/river`。

## Driving it with drive.mjs

Preconditions: 基本狀態。

- **開場不閃現。** `$D slow 1500`，再 `$D film /river --name opening --probe .drop-seg`。印出「沒有閃現」。支流和水滴按鈕把 `--probe` 換成 `.drop-stream`、`.drop-late` 各跑一次。結束後 `$D slow 0`。看圖確認先後順序。
- **指定單位。** `$D goto /river`，`$D click --role button --name 客委會 --nth 1`，`$D wait --text 這一滴支持了`。`$D text '[aria-live=polite]'` 有「經過客委會」和一組音樂人的名字。
- **隨機再滴。** `$D click --role button --name 再看一滴 --nth 1`，`$D wait --text "你滴過 2"`。
- **去聽這組。** `$D click --role link --name 聽聽這組`，`$D wait --url /artist/`。標題是剛才那組。
- **換年度。** 回到 `/river`，`$D click --role button --name 2024`，`$D wait --text "2024 年音樂補助"`。
- **證據。** `$D screenshot river-landed`、`$D errors`。

## Gotchas

- 單位按鈕有兩組：上面滴水用的（%）在前，下面看河用的（億）在後。只寫單位名會對到兩個，用 `--nth`。
- 水滴要 1.7 秒才落地，期間按鈕停用。
- 本機的 JS 一下就載完，不加 `slow` 抓不到開場前的閃現。
- 唱片球一直在轉，背面的封面點不到是正常的。先拖一下，或挑正面的。
