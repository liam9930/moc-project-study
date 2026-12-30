# 補助總覽

看每個單位每年補助多少、補助了哪些項目、支持了哪些音樂人。

## Sub-features

- `ledger-funder` 換單位，長條圖和明細跟著換，年份回到最新一年。
- `ledger-year` 點長條看那一年。
- `ledger-table` 展開表格，數字和長條圖一致。
- `ledger-mobile` 手機版不跑版。

## How to get to it (user POV)

- 主選單的「補助總覽」。
- 音樂人頁的「想看明細？看補助總覽」，稅金之河下方的「逐年明細」。

## Driving it with drive.mjs

Preconditions: 基本狀態，`$D goto /ledger`。

- **換單位。** `$D click --role button --name 國藝會`，等 1 秒。`$D text 'main p[aria-live]'` 開頭是「國藝會」和最新一年。
- **換年份。** `$D click --role button --name "2024 年"`，等 1 秒。同一處變成「國藝會・2024 年」，金額和按鈕名稱裡的一樣。
- **對表格。** `$D click --role DisclosureTriangle --name 看表格`，`$D text table`。2024 那列的金額和上一步相同。
- **明細。** `$D text aside` 的標題有「2024 國藝會」。
- **手機。** `$D view mobile`，`$D goto /ledger`，`$D screenshot ledger-mobile`，`$D eval "document.documentElement.scrollWidth<=innerWidth"` 是 `true`。結束後 `$D view desktop`。
- **證據。** `$D screenshot ledger`、`$D errors`。

## Gotchas

- 長條會慢慢長高，數字會跳動，太早讀會讀到一半的值。
- 金額是四捨五入後的「億」「萬」，和原始資料對帳是 `scripts/check_site_data.py` 的工作，不在這裡做。
