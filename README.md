# Joplin Plugin：盤古之白 Pangu Spacing

[English](#english)

在中文與英文、數字之間加上空白（盤古之白）。

- **顯示時加間距**：預覽區和 Markdown 編輯器都可以，不改筆記。
- **一鍵寫入筆記**：有確認視窗，可用 Joplin 原生的 `Ctrl+Z` 復原。

## 安裝

- 在 Joplin 的「設定 → 外掛」搜尋「Pangu」。
- 或到 [Releases](https://github.com/IvanaGyro/joplin-plugin-pangu/releases) 下載 `.jpl`，在「設定 → 外掛 → 齒輪 → 從檔案安裝」選擇它。

## 顯示時加間距

設定 →「盤古之白 Pangu」→「預覽區顯示方式」：

| 選項 | 說明 |
| --- | --- |
| 關閉 | 不處理。 |
| CSS text-autospace（預設） | 由瀏覽器在中文與英文、數字之間留出約 1/8 字寬的間距，不插入字元。 |
| pangu.js | 用 [pangu](https://github.com/vinta/pangu.js) 在顯示的文字中插入空白。 |

選 CSS text-autospace 時可再選值：

| 值 | 效果 |
| --- | --- |
| `normal` | 加入自動間距；原本已有的半形空白維持原樣。 |
| `replace` | 把中英之間原有的半形空白換成自動間距，不會出現「空白加間距」的過寬距離。 |

- 需要 Chromium 140 以上；舊版 Joplin 請改用 pangu.js。
- 程式碼區塊不加間距；Rich Text 編輯器不套用。
- 改設定後，筆記要重新渲染才會生效（編輯一下筆記或重新啟動 Joplin）。

**Markdown 編輯器**：「Markdown 編輯器也顯示 text-autospace: normal 的間距」（預設開啟）讓編輯器顯示同樣的間距。編輯器只用 `normal`，這樣真的有空白（`中文 abc`）和只有自動間距（`中文abc`）看起來不同。

**語言**：「text-autospace 使用的語言」預設跟隨 Joplin 介面語言，讓預覽區和編輯器的間距一致，一般不需更動。

## 一鍵寫入筆記

- 編輯器工具列按鈕「盤古之白：替目前筆記加入空白」
- 桌面版：「工具」選單同名項目，快捷鍵 `Ctrl+Alt+P`（macOS：`Cmd+Option+P`）

按下後會先顯示確認視窗，列出修改處數。

- **Markdown 編輯器**：以單一步驟修改，游標位置不變，`Ctrl+Z` 一次即可復原。
- **其他編輯器**（如 Rich Text）：無法用 `Ctrl+Z` 復原，只能從「筆記歷史」找回。

外掛認得 Markdown 語法，空白加在標記外側：

| 原文 | 結果 |
| --- | --- |
| `中文**bold**中文` | `中文 **bold** 中文` |
| `看[link](http://a.com)說明` | `看 [link](http://a.com) 說明` |
| `` 用`code`寫 `` | `` 用 `code` 寫 ``（可在設定中關閉） |
| `中文__bold__中文` | 不變（`_` 在字中間不是強調，加空白會改變語意） |

不會修改：front matter、程式碼、數學式、網址、連結與圖片位址、HTML、跳脫字元、表格分隔線。

## 手機版

只有編輯器工具列按鈕（在最後面，可能要往右滑）；手機版沒有選單列和快捷鍵。

## 貢獻

見 [CONTRIBUTING.md](CONTRIBUTING.md)。

---

## English

Adds spaces between CJK and Latin letters / digits ("pangu spacing").

- **Display only**: in the viewer and the Markdown editor, without changing the note.
- **Write into the note**: with a confirmation dialog; undo with Joplin's own `Ctrl+Z`.

### Install

- In Joplin: Settings → Plugins → search "Pangu".
- Or download the `.jpl` from [Releases](https://github.com/IvanaGyro/joplin-plugin-pangu/releases) and use Settings → Plugins → gear icon → Install from file.

### Display

Settings → Pangu Spacing → *Viewer display*:

- **CSS `text-autospace`** (default): the browser adds a 1/8 em gap, no characters inserted. Choose `normal`, or `replace`, which also turns existing spaces into the gap (Chromium lacks `replace`, so the plugin emulates it). Needs Chromium 140+.
- **pangu.js**: inserts spaces into the displayed text.
- The **Markdown editor** shows the same `normal` gaps (can be turned off). Only `normal`, so real spaces stay distinguishable.

### Write into the note

Use the editor toolbar button, or on desktop *Tools → 盤古之白：替目前筆記加入空白* (`Ctrl+Alt+P`). In the Markdown editor it is one edit, so `Ctrl+Z` undoes it; other editors can't undo. Code, URLs, link destinations, math, HTML and front matter are never touched, and spaces go outside emphasis and links (`中文**bold**` → `中文 **bold**`).

### Mobile

Only the editor toolbar button is available (at the end of the toolbar); there is no menu bar or shortcut.

### Contributing

See [CONTRIBUTING.md](CONTRIBUTING.md).
