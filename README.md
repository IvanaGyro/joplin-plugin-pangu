# Joplin Plugin：盤古之白 Pangu Spacing

[English](#english)

在中文與英文、數字之間加上空白（盤古之白）。提供兩個功能：

1. **顯示時加間距（不改筆記）**：預覽區和 Markdown 編輯器都可以。
2. **一鍵寫入筆記**：按下按鈕後把空白實際寫進筆記，有確認視窗，並可以用 Joplin 原生的 `Ctrl+Z` 復原。

## 安裝

在 Joplin 的「設定 → 外掛」搜尋「Pangu」安裝。支援桌面版和手機版（見最後的[手機版](#手機版)）。

## 功能一：顯示時加間距

設定 →「盤古之白 Pangu」→「預覽區顯示方式」：

| 選項 | 說明 |
| --- | --- |
| 關閉 | 不處理。 |
| CSS text-autospace（預設） | 由瀏覽器排版時自動在中文與英文、數字之間留出間距，不插入任何字元。 |
| pangu.js | 用 [pangu](https://github.com/vinta/pangu.js) 在顯示的文字中插入空白。 |

選擇 CSS text-autospace 時，「text-autospace 的值」可以選：

| 值 | 效果 |
| --- | --- |
| `normal` | 在中文與英文、數字之間加入約 1/8 字寬的間距；原本已經有半形空白的地方維持原樣。 |
| `replace` | 把中文與英文、數字之間原有的半形空白換成同樣的自動間距，不會出現「空白加間距」的過寬距離。 |

注意：

- `text-autospace` 需要 Chromium 140 以上，舊版 Joplin 沒有效果，請改用「pangu.js」。
- 程式碼區塊不會加間距。
- Rich Text（所見即所得）編輯器不會套用，因為它顯示的內容會被存回筆記。
- Joplin 會快取渲染結果，改設定後要等筆記重新渲染才會生效：編輯一下筆記，或重新啟動 Joplin。

### Markdown 編輯器

「Markdown 編輯器也顯示 text-autospace: normal 的間距」（預設開啟）會讓編輯器也有同樣的間距，只改變顯示，不會修改筆記。編輯器**只使用 `normal`**，這樣 `中文 abc`（真的有空白）和 `中文abc`（只有自動間距）看起來不同，你可以分辨筆記裡到底有沒有空白。

### 讓編輯器和預覽區一致

「text-autospace 使用的語言（lang）」預設「跟隨 Joplin 介面語言」，預覽區和編輯器會用相同的規則，標點符號附近的間距也一致。一般不需要更動；如果你想強調或停用某個語言的規則，可以改成其他語言或「不指定」。

## 功能二：一鍵寫入筆記

- 編輯器工具列按鈕：「盤古之白：替目前筆記加入空白」
- 桌面版：選單「工具 → 盤古之白：替目前筆記加入空白」，快捷鍵 `Ctrl+Alt+P`（macOS：`Cmd+Option+P`），可以在「設定 → 鍵盤快捷鍵」修改

流程：

1. 按下按鈕後計算結果。如果筆記已經不需要修改，就只顯示提示。
2. 顯示**確認視窗**，列出會修改幾處，按「確定」才會寫入。可以在設定中關閉確認視窗，但不在 Markdown 編輯器中時一律會詢問。
3. 寫入並復原：
   - **Markdown 編輯器**：以**單一步驟**修改，游標位置不變。要復原就用 Joplin 原生的 `Ctrl+Z` / `Cmd+Z`，一次就能整個撤銷。
   - **其他情況**（Rich Text 編輯器等）：**無法用 Ctrl+Z 復原**，只能從「筆記歷史」找回舊內容。確認視窗會先提醒，建議切換到 Markdown 編輯器再執行。

### 哪些內容不會被修改

外掛認得 Markdown 語法，空白只會加在語法標記外側，不會破壞格式：

| 原文 | 結果 |
| --- | --- |
| `中文**bold**中文` | `中文 **bold** 中文` |
| `看[link](http://a.com)說明` | `看 [link](http://a.com) 說明` |
| `` 用`code`寫 `` | `` 用 `code` 寫 ``（可在設定中關閉） |
| `看https://example.com/中文網址` | `看 https://example.com/中文網址` |
| `中文__bold__中文` | 不變（CommonMark 中，夾在文字中間的 `_` 不是強調；加了空白反而會變成粗體） |

完全不會修改的內容：front matter、程式碼區塊、數學式（區塊與行內）、行內程式碼、網址、連結與圖片位址、參考連結定義、HTML、跳脫字元、表格分隔線 `|`、沒有配對成功的 `*` `_` `~`。

有時候加入空白會改變 Markdown 的強調配對，這時外掛會改用較保守的方式，最後仍無法保證時就不修改那一行，不會破壞你的格式。

## 手機版

- 工具列按鈕可用：「盤古之白：替目前筆記加入空白」會出現在編輯器工具列的最後面，可能要往右滑才看得到，也可以在工具列編輯畫面調整位置。
- 手機版沒有選單列和鍵盤快捷鍵，所以沒有「工具」選單項目和 `Ctrl+Alt+P`。
- 手機版的外掛支援還比較新，間距顯示和一鍵寫入在手機上的行為尚未充分測試，遇到問題歡迎到 [Issues](https://github.com/IvanaGyro/joplin-plugin-pangu/issues) 回報。

## 其他文件

- 開發、設計原理與測試：[docs/DEVELOPMENT.md](docs/DEVELOPMENT.md)
- 發布流程（維護者）：[docs/RELEASING.md](docs/RELEASING.md)

---

## English

Adds spaces between CJK (Chinese, Japanese, Korean) and Latin letters / digits, a.k.a. "pangu spacing".

**Install:** Joplin → Settings → Plugins → search "Pangu". Desktop and mobile.

**Display only (does not modify notes).** Settings → Pangu Spacing → *Viewer display*:

- **CSS `text-autospace`** (default): the browser inserts a narrow (1/8 em) gap. Choose `normal`, or `replace`, which also removes existing spaces where the gap is inserted (Chromium does not implement `replace` yet, so the plugin emulates it). Requires Chromium 140+.
- **Markdown editor**: the same `text-autospace: normal` gaps are shown there too (can be turned off), so the editor and the viewer look alike. Only `normal`, so every real space stays visible.
- **pangu.js**: spaces are inserted into the displayed text.

**Write into the note.** The editor toolbar button (or *Tools → 盤古之白：替目前筆記加入空白*, `Ctrl+Alt+P` on desktop; the UI is in Traditional Chinese) adds the spaces to the note after a confirmation dialog. In the Markdown editor the change is a single edit, so Joplin's own undo (`Ctrl+Z`) reverts it. Markdown syntax is respected: code, URLs, link destinations, math, HTML and front matter are never touched, and spaces go outside of emphasis and links (`中文**bold**` → `中文 **bold**`).

**Mobile:** the toolbar button works (it is at the end of the editor toolbar). There is no menu bar or keyboard shortcut on mobile. Mobile support has had little testing; please report problems in Issues.

For development and release notes see [docs/DEVELOPMENT.md](docs/DEVELOPMENT.md) and [docs/RELEASING.md](docs/RELEASING.md).
