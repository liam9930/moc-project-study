# 開場導覽樣張：夜晚立體書

範山式的分步驟開場導覽：夜晚的紙做立體書，一條印著五線譜的小巷和一條河，從寫歌的小屋、錄音室走到舞台，每按一次「下一步」，下一站就從紙上立起來。概念是「補助標案 → 你繳的稅也撐著音樂圈 → 這些歌你聽過嗎 → 循著名單去聽」，畫面不用錢幣，主角是音樂人。

## 看樣張

ES module 不能直接用 `file://` 開，要在這個資料夾起一個本機伺服器：

```
cd prototypes/intro-paper
python3 -m http.server 8765
```

再開 <http://localhost:8765/>。第一次打開會先出現 loading 畫面（場景在瀏覽器裡印紙、摺紙，要幾秒），按「翻開這本書」之後才有聲音。three.js 從 jsDelivr 載入、字型從 Google Fonts 載入，需要網路。

網址參數：`?shot=N` 直接停在第 N 站（截圖用）。

## 檔案

- `index.html`：版面、文案、loading 畫面、導覽面板。
- `scene.js`：場景本體（色票、小巷、河與水燈、四個站、鏡頭、配樂、導覽步驟）。
- `harness.js`、`papercraft/lib/`：[papercraft](https://github.com/xikhar/papercraft) 的 3D 模板與程式庫（MIT，授權見 `papercraft/LICENSE`）。`harness.js` 改了兩處：import 路徑改成相對路徑 `./papercraft/lib/…`，以及加了 `H.sound = sound;` 一行，讓頁面按鈕能解鎖、靜音紙張音效。其他保持原樣。
