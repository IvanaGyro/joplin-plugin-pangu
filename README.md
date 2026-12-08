# Joplin Plugin：盤古之白 Pangu Spacing

[English](#english)

在中文與英文、數字之間加上空白（盤古之白）。提供兩個功能：

1. **預覽區顯示（不改筆記）**：在 Markdown 轉 HTML 的過程中處理，只影響預覽區。
2. **一鍵寫入筆記**：按下按鈕後把空白實際寫進筆記，有確認視窗，並可以用 Joplin 原生的 Ctrl+Z 復原。

## 功能一：預覽區顯示

設定 → 「盤古之白 Pangu」→「預覽區顯示方式」：

| 選項 | 說明 |
| --- | --- |
| 關閉 | 不處理。 |
| CSS text-autospace（預設） | 在預覽的每個區塊加上 `text-autospace: <值>`，由瀏覽器排版時自動留出間距，不插入任何字元。 |
| pangu.js | 用 [pangu](https://github.com/vinta/pangu.js) 在顯示的文字中插入空白。 |

「text-autospace 的值」可以選擇：

| 值 | 效果 |
| --- | --- |
| `normal` | 瀏覽器在中文與英文、數字之間自動加入約 1/8 字寬的間距；原本已經有半形空白的地方維持原樣 |
| `replace` | 把中文與英文、數字之間原有的半形空白換成同樣的自動間距，不會出現「空白加間距」的過寬距離 |

### Chromium 在哪裡加間距（UTR #59）

Chromium 依 Unicode [UTR #59 East Asian Spacing](https://www.unicode.org/reports/tr59/) 把字元分成四類，只在 **W 與 N 相鄰**時加入約 1/8 字寬的間距：

| 類別 | 字元 | 例子 |
| --- | --- | --- |
| W（寬） | 漢字、假名、注音、韓文等 | `格` `か` `한` |
| N（窄） | 各種文字的字母、數字 | `a` `7` `α` `я` |
| C（條件） | **區塊語言是中文時算 N，否則算 O** | `\` `@` `%` `&` `!` `#` `,` `.` `:` `;` `?` |
| O（其他） | 不加間距 | `$` `[` `(` `，` `。` |

「區塊語言」指的是**區塊元素（段落、`cm-line` 等）的 `lang`**；只在 inline 的 `<span>` 上設定 `lang` 沒有效果。有沒有 `<span>` 也不影響結果，`價格<span>\\</span>` 和純文字 `價格\\` 會得到同樣的間距。外掛內建的字元表在 Chromium 158 上逐字比對過：892 個字元，分別放在漢字的前後、有和沒有 `lang="zh-TW"`，結果 0 處不符。

### 為什麼編輯器和預覽區的間距不一樣？要怎麼讓兩邊一致？

Joplin 把介面語言寫在主視窗的 `<html lang="zh-TW">` 上，Markdown 編輯器（CodeMirror）就在主視窗裡，所以是中文區塊。預覽區是另一個 iframe，沒有 `lang`，所以不是中文區塊。結果 `價格\\[$100` 在編輯器裡 `\` 前面有間距（C → N），預覽區卻沒有（C → O）。

設定「預覽區的語言（lang）」預設為「跟隨 Joplin 介面語言」：外掛會在預覽的每個區塊加上和編輯器相同的 `lang`，兩邊的間距規則就一致了。實測 `價格\\[$100` 中「格」到 `\` 的距離：編輯器 45px，預覽區修正前 40px，修正後 45px。也可以指定其他語言，或選「不指定」。

注意：兩邊的「文字」本來就不同。編輯器顯示原始碼 `價格\\[$100`（跳脫用的兩個反斜線），預覽區顯示渲染結果 `價格\[$100`。所以只能讓間距規則一致，沒辦法讓兩邊逐字相同。

### `replace` 的模擬

Chromium 目前只實作了 `text-autospace` 的 `normal` 和 `no-autospace`。`replace`、`insert`、`ideograph-alpha` 等值都還沒有支援，`CSS.supports('text-autospace', 'replace')` 會回傳 `false`。所以 `replace` 由外掛模擬：

1. 渲染時，移除 Chromium 會加間距的位置（W 與 N 之間，用上面同一張表，C 類依區塊語言判斷）原有的半形空白（U+0020）。可以跨過粗體、連結、行內程式碼等標記，但不會跨過換行、HTML、圖片和數學式。
2. 輸出 `text-autospace: normal`，由瀏覽器加入較窄的間距。

例如在中文區塊中，`價格 \\[$100`、`中文 @abc` 的空白會被換成自動間距；`價格 $100`（`$` 是 O）和 `100 %`（兩邊都是 N）瀏覽器不會加間距，所以空白會保留。我們在 Chromium 實測過，模擬的結果和手動刪掉空白後再用 `normal` 的寬度完全相同。

注意：

- `text-autospace` 需要 Chromium 140 以上，舊版 Joplin 沒有效果，這時請改用「pangu.js」。
- 程式碼區塊不會加上 `text-autospace`。
- Rich Text（所見即所得）編輯器不會套用預覽處理，因為它顯示的內容會被存回筆記。
- Joplin 會快取渲染結果，改設定後要等筆記重新渲染才會生效：編輯一下筆記，或重新啟動 Joplin。

## 功能二：一鍵寫入筆記

- 編輯器工具列按鈕：「盤古之白：替目前筆記加入空白」
- 選單「工具 → 盤古之白：替目前筆記加入空白」，快捷鍵 `Ctrl+Alt+P`（macOS：`Cmd+Option+P`），可以在「設定 → 鍵盤快捷鍵」修改

流程：

1. 按下按鈕後計算結果。如果筆記已經不需要修改，就只顯示提示。
2. 顯示**確認視窗**，列出會修改幾處。按「確定」才會寫入。可以在設定中關閉確認視窗，但不在 Markdown 編輯器中時一律會詢問。
3. 寫入並復原：
   - **Markdown 編輯器**：透過編輯器以**單一步驟**修改，游標位置不變。要復原就用 Joplin 原生的 `Ctrl+Z` / `Cmd+Z`（`Ctrl+Y` 重做），一次就能整個撤銷。
   - **其他情況**（Rich Text 編輯器等）：透過 Joplin Data API 寫入，**無法用 Ctrl+Z 復原**，只能從「筆記歷史」找回舊內容。確認視窗會先提醒，建議切換到 Markdown 編輯器再執行。

### 哪些內容不會被修改

pangu 本身並不認得 Markdown 語法，例如它會把 `**粗體**` 改成 `** 粗體**`，讓粗體失效。所以本外掛自己剖析 Markdown（區塊結構與 CommonMark 的強調配對規則），只把純文字交給 pangu，空白會加在語法標記外側：

| 原文 | 結果 |
| --- | --- |
| `中文**bold**中文` | `中文 **bold** 中文` |
| `看[link](http://a.com)說明` | `看 [link](http://a.com) 說明` |
| `` 用`code`寫 `` | `` 用 `code` 寫 ``（可在設定中關閉） |
| `看https://example.com/中文網址` | `看 https://example.com/中文網址` |
| `中文__bold__中文` | 不變（CommonMark 中，夾在文字中間的 `_` 不是強調；加了空白反而會變成粗體） |

完全不會修改的內容：front matter、圍欄與縮排程式碼區塊（包含清單裡的）、`$$` 數學區塊、行內數學、行內程式碼、網址、連結與圖片位址、參考連結定義、HTML 區塊（依 CommonMark 的七種 HTML block 規則判斷）與 HTML 標籤、跳脫字元、表格分隔線 `|`、沒有配對成功的 `*` `_` `~`。

保守策略：有時候加入空白會改變 CommonMark 的強調配對，例如 `中*m**。*`，在 `*` 前加空白後，它就不能再當結尾符號。每一行處理完後都會重新剖析，確認語法結構沒有改變；有改變時會依序改用較保守的方式：不跨語法標記加空白 → 只處理純文字內部 → 這一行不修改。

### 用 remark 驗證剖析器

`test/remarkOracle.test.ts` 用 [unified](https://unifiedjs.com/) + `remark-parse`，搭配 `remark-gfm`、`remark-math`、`remark-frontmatter`，把處理前後的 Markdown 都解析成 MDAST，然後檢查三件事：

1. **結構不變**：處理前後的 MDAST 節點結構完全相同。程式碼、行內程式碼、數學、網址、HTML 等內容必須一字不差，文字節點只能有空白上的差異。
2. **空白完整**：中文與英文字母、數字相鄰時，中間一定要有空白，包括跨過粗體、連結，以及緊鄰行內程式碼、數學式的地方。
3. **冪等**：處理兩次的結果和處理一次相同。

測試案例包含約 40 個手寫案例，以及 3000 份隨機產生的文件。隨機文件混合了中英文、粗體、斜體、刪除線、連結、圖片、行內程式碼、數學、網址、HTML、跳脫字元、標題、清單、引用和表格。可以用環境變數增加數量或改用其他 seed：

```bash
ORACLE_DOCS=20000 ORACLE_SEED=7 npm test
```

開發過程中，這套測試找出並修正了：`_` 的單字內規則、CommonMark 的 rule of 3 與分段使用 delimiter、連結不可包含連結、HTML 區塊、清單內的縮排程式碼、GFM 網址的範圍、pangu 在未配對的 `*` 旁插入空白而產生清單等問題。目前以 10 個 seed、共 10 萬份隨機文件測試，只剩一種已知、刻意保留的差異：網址緊接在未閉合的 `[` 後面時（例如 `[http://e*測*`），GFM 不會把它當成網址，但本外掛仍然把像網址的文字整段保護起來，不做修改。

## 下載測試版

每次 push 或 PR，GitHub Actions（`.github/workflows/build.yml`）都會跑測試並建置 `.jpl`：

1. 到 repo 的 **Actions** 分頁，點進該次的「Build」執行紀錄。
2. 在頁面下方的 **Artifacts** 下載 `joplin-plugin-pangu-<commit>`，這是一個 zip 檔，解壓縮後就是 `.jpl`。
3. 在 Joplin 的「設定 → 外掛 → 齒輪 → 從檔案安裝」選這個 `.jpl` 檔。

## 發布

把外掛發布到 npm，Joplin 官方外掛庫每 30 分鐘會自動收錄（條件：`package.json` 的名稱以 `joplin-plugin-` 開頭、keywords 包含 `joplin-plugin`、`publish/` 裡有 `.jpl` 和 `.json`，這些都已經設定好）。

1. 更新版本號（會同時修改 `package.json` 和 `src/manifest.json`）：

   ```bash
   npm run updateVersion
   ```

2. Commit 後打上相同版本號的 tag（例如 `v1.0.1`），推送到 GitHub。CI 會確認 tag 和版本號一致，並建立附有 `.jpl` 的 GitHub Release：

   ```bash
   git tag v1.0.1
   ```

   ```bash
   git push origin main v1.0.1
   ```

3. 發布到 npm（`prepare` 腳本會自動重新建置 `publish/`）：

   ```bash
   npm publish
   ```

外掛 ID（`io.github.ivanagyro.joplin-plugin-pangu`）發布後不能修改。manifest 裡的圖示（`assets/`）會從 GitHub 的預設分支讀取，所以要合併到 `main` 後才會顯示在外掛網站上。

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

- `src/index.ts`：設定、指令、工具列按鈕、確認視窗
- `src/contentScripts/markdownIt.ts`：預覽區處理（CSS 或 pangu.js）
- `src/contentScripts/codeMirror.ts`：讓外掛讀寫 Markdown 編輯器內容（單一 transaction，可 Ctrl+Z）
- `src/lib/markdownSpacing.ts`：認得 Markdown 語法的寫入邏輯
- `src/lib/tokenSpacing.ts`：處理 markdown-it token 的預覽邏輯（含 `replace` 模擬）
- `src/lib/eastAsianSpacing.ts`、`eastAsianSpacingData.ts`：UTR #59 字元分類（和 Chromium 相同）
- `src/lib/spacingCore.ts`：共用的 pangu 與語法邊界處理
- `src/lib/textDiff.ts`：計算最小差異，讓游標位置不變
- `test/oracle.ts`、`test/remarkOracle.test.ts`：以 remark 為基準驗證剖析器

外掛骨架使用 [generator-joplin](https://github.com/laurent22/joplin/tree/dev/packages/generator-joplin)，說明見 `GENERATOR_DOC.md`。

---

## English

Adds spaces between CJK (Chinese, Japanese, Korean) and Latin letters / digits, a.k.a. "pangu spacing".

**Viewer (does not modify notes).** Settings → Pangu Spacing → *Viewer display*:

- **CSS `text-autospace`** (default): the browser inserts a narrow (1/8 em) gap. Choose `normal`, or `replace`, which removes existing spaces where the gap is inserted. Chromium does not implement `replace` yet, so the plugin emulates it, using the same UTR #59 character classes as Chromium. The viewer's blocks get the same `lang` as the Markdown editor (Joplin's UI language) so both show the same spacing.
- **pangu.js**: spaces are inserted into the displayed text.

**Write into the note.** The editor toolbar button (or *Tools → 盤古之白：替目前筆記加入空白*, `Ctrl+Alt+P`; the UI is in Traditional Chinese) adds the spaces to the note after a confirmation dialog. In the Markdown editor the change is a single edit, so Joplin's own undo (`Ctrl+Z`) reverts it. The Markdown syntax is respected: code, URLs, link destinations, math, HTML and front matter are never touched, and spaces go outside of emphasis and links (`中文**bold**` → `中文 **bold**`). The parser is validated against remark (unified + remark-parse, remark-gfm, remark-math) on hand-written cases and thousands of random documents.

Build: `npm install`, `npm test`, `npm run dist` (creates `publish/*.jpl`). CI builds a downloadable `.jpl` for every push.
