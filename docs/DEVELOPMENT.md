# 開發說明

給想修改或貢獻程式碼的人。使用方式見 [README](../README.md)，發布見 [RELEASING.md](RELEASING.md)。

## 建置與測試

```bash
npm install
```

```bash
npm test
```

```bash
npm run dist
```

`npm run dist` 會產生 `publish/io.github.ivanagyro.joplin-plugin-pangu.jpl`，在 Joplin 的「設定 → 外掛 → 齒輪 → 從檔案安裝」選這個檔案即可安裝。

每次 push 或 PR，GitHub Actions（`.github/workflows/build.yml`）都會跑測試並建置 `.jpl`。想測試某個 commit：到 repo 的 **Actions** 分頁，進入該次的「Build」，在 **Artifacts** 下載 `joplin-plugin-pangu-<版本>-<commit>`（zip，解壓縮後就是 `.jpl`）。

外掛骨架來自 [generator-joplin](https://github.com/laurent22/joplin/tree/dev/packages/generator-joplin)，說明見 [GENERATOR_DOC.md](../GENERATOR_DOC.md)。

## 程式結構

- `src/index.ts`：設定、指令、工具列按鈕、確認視窗
- `src/contentScripts/markdownIt.ts`：預覽區處理（CSS 或 pangu.js）
- `src/contentScripts/codeMirror.ts`：讓外掛讀寫 Markdown 編輯器內容（單一 transaction，可 Ctrl+Z），以及編輯器的自動間距
- `src/lib/editorAutospace.ts`：依 Markdown 語法樹計算編輯器的自動間距
- `src/lib/markdownSpacing.ts`：認得 Markdown 語法的寫入邏輯
- `src/lib/tokenSpacing.ts`：處理 markdown-it token 的預覽邏輯（含 `replace` 模擬）
- `src/lib/eastAsianSpacing.ts`、`eastAsianSpacingData.ts`：UTR #59 字元分類（和 Chromium 相同）
- `src/lib/spacingCore.ts`：共用的 pangu 與語法邊界處理
- `src/lib/textDiff.ts`：計算最小差異，讓游標位置不變
- `test/oracle.ts`、`test/remarkOracle.test.ts`：以 remark 為基準驗證剖析器

## `text-autospace` 的設計

### 為什麼設定值是 `replace` 而不是 `normal replace`

CSS Text 4 的語法是 `normal | <autospace> | auto`，`<autospace>` 是 `ideograph-alpha || ideograph-numeric || punctuation` 和 `insert | replace` 的組合，規範寫明「只寫 `insert` 或 `replace` 時，就當作搭配 `normal`」。所以 `replace` 本身就是「normal 的規則 + replace」，`normal replace` 反而是不合法的值。

### Chromium 在哪裡加間距（UTR #59）

Chromium 依 Unicode [UTR #59 East Asian Spacing](https://www.unicode.org/reports/tr59/) 把字元分成四類，只在 **W 與 N 相鄰**時加入約 1/8 字寬（`0.125ic`）的間距：

| 類別 | 字元 | 例子 |
| --- | --- | --- |
| W（寬） | 漢字、假名、注音、韓文等 | `格` `か` `한` |
| N（窄） | 各種文字的字母、數字 | `a` `7` `α` `я` |
| C（條件） | **區塊語言是中文時算 N，否則算 O** | `\` `@` `%` `&` `!` `#` `,` `.` `:` `;` `?` |
| O（其他） | 不加間距 | `$` `[` `(` `，` `。` |

「區塊語言」指**區塊元素（段落、`cm-line` 等）的 `lang`**；只在 inline 的 `<span>` 設定 `lang` 沒有效果，有沒有 `<span>` 也不影響結果。`eastAsianSpacingData.ts` 的字元表曾在 Chromium 158 上逐字比對（892 個字元，分別放在漢字前後、有和沒有 `lang="zh-TW"`），沒有不符的地方。

### 預覽區與編輯器的 `lang` 為什麼會不同

Joplin 把介面語言寫在主視窗的 `<html lang="zh-TW">`，Markdown 編輯器（CodeMirror）在主視窗裡，所以是中文區塊；預覽區是另一個 iframe，沒有 `lang`，不是中文區塊。於是 `價格\\[$100` 的 `\`（C 類）在編輯器中算 N、有間距，在預覽區算 O、沒有間距。

設定「text-autospace 使用的語言（lang）」（`autospaceLang`）預設跟隨 Joplin 介面語言：外掛在預覽的每個區塊加上同樣的 `lang`，兩邊就一致。編輯器的間距由外掛計算，也用這個設定。

兩邊顯示的「文字」本來就不同：編輯器顯示原始碼（`價格\\[$100`，游標不在該處時 Joplin 隱藏第一個反斜線），預覽區顯示渲染結果（`價格\[$100`）。外掛把跳脫用的反斜線當成標記，所以「格」後面的間距兩邊相同。

### `replace` 的模擬

Chromium 目前只實作 `normal` 和 `no-autospace`，`CSS.supports('text-autospace', 'replace')` 回傳 `false`。所以：

1. 渲染時，移除 Chromium 會加間距的位置（W 與 N 之間，C 類依區塊語言判斷）原有的半形空白（U+0020）。可以跨過粗體、連結、行內程式碼等標記，但不跨過換行、HTML、圖片和數學式。
2. 輸出 `text-autospace: normal`，由瀏覽器加入較窄的間距。

例如在中文區塊中，`價格 \\[$100`、`中文 @abc` 的空白會被換成自動間距；`價格 $100`（`$` 是 O）和 `100 %`（兩邊都是 N）瀏覽器不會加間距，所以空白保留。在 Chromium 實測，模擬結果和手動刪掉空白後再用 `normal` 的寬度完全相同。

### 編輯器為什麼自己計算間距

Joplin 用 CodeMirror 的 replace decoration 隱藏 Markdown 標記（`**`、跳脫用的 `\`、`](網址)` 等），CodeMirror 會在被隱藏的標記旁插入 `<img class="cm-widgetBuffer">`。`<img>` 是 atomic inline，Chromium 不會跨過它加間距；標記顯示時，相鄰字元是 `*`（O 類），也不會加。所以 `我**123**哈哈` 在兩種狀態下都沒有間距。

`editorAutospace.ts` 改用 Joplin 編輯器本身的 Markdown 語法樹，把標記當作透明，看標記兩側實際相鄰的字元，再用同一張 UTR #59 表判斷。間距放在標記外側（`我␣**123**␣哈哈`，用 CodeMirror mark decoration 加 margin），所以標記顯示或隱藏時位置不變。程式碼區塊、HTML、圖片、數學式是邊界，不加間距。瀏覽器自己的 `text-autospace` 在編輯器內用 `!important` 關閉，避免和使用者自己的 CSS 重複加間距。實測隱藏標記後的間距和直接寫 `我123哈哈` 時瀏覽器加的間距逐像素相同。

只做 `normal`、不模擬 `replace` 的理由：編輯時要看得到每個空白；`replace` 的模擬要把空白藏起來，游標會停在看不見的字元上，刪除、選取都會難以預測。

## 手機版

`src/manifest.json` 的 `platforms` 必須寫 `["desktop", "mobile"]`；沒寫的話 Joplin 預設只支援桌面版（`getDefaultPlatforms.ts` 只有寫死的少數外掛 ID 例外），手機版會顯示「不相容」。

以 Joplin 原始碼確認過的行動版支援狀況：

- 編輯器工具列按鈕（`ToolbarButtonLocation.EditorToolbar`）：支援，會接在內建按鈕後面。圖示 `fas fa-…` 可用。
- `menuItems`：API 文件標示只有桌面版；行動版沒有選單列，`create()` 不會出錯，但不會顯示。
- `showToast`、`showMessageBox`：支援；行動版的 `showMessageBox` 只有訊息文字，按 OK 回傳 0。

markdown-it 和 CodeMirror 內容腳本理論上可用，但尚未在實機驗證。

## 用 remark 驗證剖析器

`test/remarkOracle.test.ts` 用 [unified](https://unifiedjs.com/) + `remark-parse`（搭配 `remark-gfm`、`remark-math`、`remark-frontmatter`）把處理前後的 Markdown 都解析成 MDAST，檢查：

1. **結構不變**：處理前後的 MDAST 節點結構相同。程式碼、行內程式碼、數學、網址、HTML 等內容必須一字不差，文字節點只能有空白差異。
2. **空白完整**：中文與英文字母、數字相鄰時，中間一定有空白，包括跨過粗體、連結，以及緊鄰行內程式碼、數學式的地方。
3. **冪等**：處理兩次的結果和處理一次相同。

案例包含約 40 個手寫案例和 3000 份隨機產生的文件（混合中英文、粗體、斜體、刪除線、連結、圖片、行內程式碼、數學、網址、HTML、跳脫字元、標題、清單、引用、表格）。可用環境變數增加數量或換 seed：

```bash
ORACLE_DOCS=20000 ORACLE_SEED=7 npm test
```

已知且刻意保留的差異只有一種：網址緊接在未閉合的 `[` 後面時（例如 `[http://e*測*`），GFM 不當作網址，但本外掛仍把像網址的文字整段保護起來、不修改。

### 寫入邏輯的保守策略

pangu 本身不認得 Markdown，例如會把 `**粗體**` 改成 `** 粗體**`。所以 `markdownSpacing.ts` 自己剖析 Markdown（區塊結構與 CommonMark 的強調配對規則），只把純文字交給 pangu。有時加入空白會改變強調配對（例如 `中*m**。*`），所以每一行處理完都會重新剖析、確認語法結構沒變；有變就依序改用較保守的方式：不跨語法標記加空白 → 只處理純文字內部 → 這一行不修改。
