# Joplin Plugin：盤古之白 Pangu Spacing

在中文與英文、數字之間加上空白（盤古之白）。提供兩個功能：

1. **預覽區顯示（不改筆記）**：在 Markdown 轉 HTML 的過程中處理，只影響預覽區。
2. **一鍵寫入筆記**：按下按鈕後把空白實際寫進筆記，有確認視窗，並可以復原上一步。

## 功能一：預覽區顯示

設定 → 「盤古之白 Pangu」→「預覽區顯示方式」：

| 選項 | 說明 |
| --- | --- |
| 關閉 | 不處理。 |
| CSS text-autospace（預設） | 在預覽的每個區塊加上 `text-autospace: <值>`，由瀏覽器排版時自動留出間距，不插入任何字元。 |
| pangu.js | 用 [pangu](https://github.com/vinta/pangu.js) 在顯示的文字中插入空白。 |

「text-autospace 的值」可以選擇：

- `normal`
- `replace`：把原本手動輸入的半形空白換成自動間距，空白不會變成兩倍寬
- `insert`、`ideograph-alpha`、`ideograph-numeric`、`ideograph-alpha ideograph-numeric punctuation`、`ideograph-alpha ideograph-numeric punctuation replace`、`auto`、`no-autospace`
- 自訂：在「自訂 text-autospace 的值」輸入關鍵字組合，例如 `ideograph-alpha replace`（只接受合法的關鍵字）

注意：

- `text-autospace` 要瀏覽器核心支援（Chromium 140 以上），各關鍵字的支援程度也不一樣。Joplin 內建的 Electron 版本太舊，或不支援某個值（例如 `replace`）時，瀏覽器會直接忽略這個值。沒有效果的話，請改用「pangu.js」。
- 程式碼區塊不會加上 `text-autospace`。
- Rich Text（所見即所得）編輯器不會套用預覽處理，因為它顯示的內容會被存回筆記。
- Joplin 會快取渲染結果，改設定後要等筆記重新渲染才會生效：編輯一下筆記，或重新啟動 Joplin。

## 功能二：一鍵寫入筆記

- 編輯器工具列按鈕：「盤古之白：替目前筆記加入空白」、「盤古之白：復原上一步」
- 選單「工具 → 盤古之白」，快捷鍵：
  - 套用：`Ctrl+Alt+P`（macOS：`Cmd+Option+P`）
  - 復原：`Ctrl+Alt+Shift+P`（macOS：`Cmd+Option+Shift+P`）
  - 可以在「設定 → 鍵盤快捷鍵」修改

流程：

1. 按下按鈕後計算結果。如果筆記已經不需要修改，就只顯示提示。
2. 顯示**確認視窗**，列出會修改幾處。按「確定」才會寫入（可在設定中關閉確認視窗）。
3. 寫入：
   - 使用 Markdown 編輯器時，透過編輯器以**單一步驟**修改，游標位置不變，可以直接按 `Ctrl+Z` / `Cmd+Z` 撤銷（`Ctrl+Y` 重做）。
   - 其他情況（Rich Text 編輯器等）則透過 Joplin Data API 寫入筆記。
4. **復原上一步**：按「盤古之白：復原上一步」可回到套用前的內容，每則筆記都可以連續復原多次。如果套用後又修改過筆記，會先詢問，因為復原會捨棄之後的修改。復原紀錄只存在記憶體中，重新啟動 Joplin 後就沒有了，這時可以改用 Joplin 的「筆記歷史」。

### 哪些內容不會被修改

pangu 本身並不認得 Markdown 語法，例如它會把 `**粗體**` 改成 `** 粗體**`。所以本外掛會先剖析 Markdown，只把純文字交給 pangu，空白會加在語法標記外側：

| 原文 | 結果 |
| --- | --- |
| `中文**bold**中文` | `中文 **bold** 中文` |
| `看[link](http://a.com)說明` | `看 [link](http://a.com) 說明` |
| `` 用`code`寫 `` | `` 用 `code` 寫 ``（可在設定中關閉） |
| `看https://example.com/中文網址` | `看 https://example.com/中文網址` |

完全不會修改的內容：front matter、圍欄與縮排程式碼區塊、`$$` 數學區塊、行內數學 `$…$`、行內程式碼、網址、連結與圖片位址、參考連結定義、HTML 標籤與 `<pre>`／`<script>`／`<style>`／HTML 註解區塊、跳脫字元、表格分隔線 `|`。

## 開發

```bash
npm install
```

```bash
npm test
```

```bash
npm run dist
```

`npm run dist` 會產生 `publish/io.github.ivanagyro.joplin-plugin-pangu.jpl`。在 Joplin 的「設定 → 外掛 → 齒輪 → 從檔案安裝」選這個檔案即可安裝。

程式結構：

- `src/index.ts`：設定、指令、工具列按鈕、確認視窗、復原紀錄
- `src/contentScripts/markdownIt.ts`：預覽區處理（CSS 或 pangu.js）
- `src/contentScripts/codeMirror.ts`：讓外掛讀寫 Markdown 編輯器內容（單一 transaction，可 Ctrl+Z）
- `src/lib/markdownSpacing.ts`：認得 Markdown 語法的寫入邏輯
- `src/lib/tokenSpacing.ts`：處理 markdown-it token 的預覽邏輯
- `src/lib/spacingCore.ts`：共用的 pangu 與語法邊界處理
- `src/lib/textDiff.ts`：計算最小差異，讓游標位置不變

外掛骨架使用 [generator-joplin](https://github.com/laurent22/joplin/tree/dev/packages/generator-joplin)，說明見 `GENERATOR_DOC.md`。
