# 開場導覽：夜晚立體書

範山式的分步驟開場導覽：夜晚的紙做立體書，一條印著五線譜的小巷和一條河，從寫歌的小屋、錄音室門口的小演奏會走到舞台，每按一次「下一步」，下一站就從紙上立起來。概念是「補助標案 → 你繳的稅也撐著音樂圈 → 這些歌你聽過嗎 → 循著名單去聽」，畫面不用錢幣，主角是音樂人。

## 怎麼接進網站

這個資料夾是一頁獨立的 HTML，不經過 Next.js 打包，build 時原樣複製到輸出的 `/intro/`。

- 首頁的 `components/intro-overlay.tsx` 在第一次來訪時用全螢幕 iframe 蓋上這一頁；看完、按「略過」或 Esc，這一頁 `postMessage({ type: 'intro-done' })` 通知外層淡出，並在 localStorage 記下看過了。
- 設了「減少動態效果」的人不會自動跳出來。
- 頁尾的「重看開場」連到 `/?intro`，看過的人也能再看一次。
- 直接打開 `/intro/index.html` 也能看，看完會回首頁。

three.js 從 jsDelivr 載入（版本和 `web/package.json` 的 three 一致：0.187.0），字型從 Google Fonts 載入。

## 單獨開來調整

```
cd web/public/intro
python3 -m http.server 8765
```

再開 <http://localhost:8765/>。網址參數 `?shot=N` 直接停在第 N 站（截圖用）。

## 檔案

- `index.html`：版面、文案、loading 畫面、導覽面板，以及看完後怎麼離開（`introDone`）。
- `scene.js`：場景本體（色票、小巷、河與水燈、四個站、鏡頭、配樂、導覽步驟）。
- `harness.js`、`papercraft/lib/`：[papercraft](https://github.com/xikhar/papercraft) 的 3D 模板與程式庫（MIT，授權見 `papercraft/LICENSE`）。`harness.js` 改了兩處：import 路徑改成相對路徑 `./papercraft/lib/…`，以及加了 `H.sound = sound;` 一行，讓頁面按鈕能解鎖、靜音紙張音效。其他保持原樣。
