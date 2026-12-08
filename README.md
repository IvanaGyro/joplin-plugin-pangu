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

為什麼是 `replace` 而不是 `normal replace`？CSS Text 4 的語法是 `normal | <autospace> | auto`，`<autospace>` 是 `ideograph-alpha || ideograph-numeric || punctuation` 和 `insert | replace` 的組合，而且規範寫明「只寫 `insert` 或 `replace` 時，就當作搭配 `normal`」。所以 `replace` 本身就是「normal 的規則 + replace」，`normal replace` 反而是不合法的值。

### Markdown 編輯器

設定「Markdown 編輯器也顯示 text-autospace: normal 的間距」（預設開啟）會讓 Markdown 編輯器也有自動間距，語言和預覽區相同（見下方）。只改變顯示，不會修改筆記。

這個間距**由外掛計算**，沒有直接使用瀏覽器的 `text-autospace`，因為在 Joplin 的編輯器中它有兩個問題：

1. Joplin 會隱藏 Markdown 標記（`**`、跳脫用的 `\`、`](網址)` 等），做法是 CodeMirror 的 replace decoration，而 CodeMirror 會在被隱藏的標記旁插入 `<img class="cm-widgetBuffer">`。`<img>` 是 atomic inline，Chromium 不會跨過它加間距，所以 `我**123**哈哈` 隱藏標記後顯示成沒有間距的「我123哈哈」，`價格\\[$100` 的「格」和 `\` 之間也沒有間距。
2. 標記顯示時，相鄰的字元是「我」和 `*`，而 `*` 不屬於 UTR #59 的 N 類，所以也不會加間距。

外掛改用 Joplin 編輯器本身的 Markdown 語法樹：把標記當作透明，看標記兩側實際會相鄰的字元，再用和 Chromium 相同的 UTR #59 規則判斷要不要加間距。間距放在標記外側（`我␣**123**␣哈哈`），寬度和 Chromium 相同（1/8 個漢字寬，`0.125ic`）。標記顯示或隱藏時間距位置不變，游標移進該行時文字不會跳動。瀏覽器自己的 `text-autospace` 在編輯器中會關掉，避免重複。程式碼區塊、HTML、圖片、數學式不加間距，和預覽區一致。在 Chromium 中實測，隱藏標記後的間距和直接寫 `我123哈哈` 時瀏覽器加的間距逐像素相同。

編輯器**只使用 `normal`，不模擬 `replace`**：

- 編輯時要看得到每個空白。用 `normal` 時，`中文 abc`（真的有空白，一個空白的寬度）和 `中文abc`（只有約 1/8 字寬的自動間距）看起來不同，能分辨筆記裡到底有沒有空白；如果也用 `replace`，兩者會看起來一模一樣。
- `replace` 的模擬要把空白藏起來，游標會停在看不見的字元上，刪除、選取都會變得難以預測。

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

設定「text-autospace 使用的語言（lang）」預設為「跟隨 Joplin 介面語言」：外掛會在預覽的每個區塊加上和編輯器相同的 `lang`，兩邊的間距規則就一致了。編輯器的間距由外掛計算（見上方），也使用這個設定，所以選其他語言或「不指定」時，兩邊仍然一致。實測 `價格\\[$100` 中「格」到 `\` 的距離：編輯器 45px，預覽區修正前 40px，修正後 45px。也可以指定其他語言，或選「不指定」。

注意：兩邊的「文字」本來就不同。編輯器顯示原始碼 `價格\\[$100`（跳脫用的兩個反斜線，游標不在該處時 Joplin 會隱藏第一個），預覽區顯示渲染結果 `價格\[$100`。外掛把跳脫用的反斜線當成標記，所以「格」後面的間距在兩邊相同。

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
2. 在頁面下方的 **Artifacts** 下載 `joplin-plugin-pangu-<版本>-<commit>`，這是一個 zip 檔，解壓縮後就是 `.jpl`。
3. 在 Joplin 的「設定 → 外掛 → 齒輪 → 從檔案安裝」選這個 `.jpl` 檔。

## 發布

發布是自動的：push 到 `main` 時，如果 `package.json` 的版本號還沒發布到 npm，CI 會：

1. 跑測試、建置 `.jpl`；
2. 發布到 npm，Joplin 官方外掛庫每 30 分鐘會自動收錄（條件：`package.json` 的名稱以 `joplin-plugin-` 開頭、keywords 包含 `joplin-plugin`、`publish/` 裡有 `.jpl` 和 `.json`，這些都已經設定好）；
3. 建立 tag `v<版本>` 和附有 `.jpl` 的 GitHub Release。

版本號沒變的 push 不會發布任何東西。

### npm 驗證

CI 支援兩種方式，npm 會先試 Trusted Publishing，失敗才用 token：

- **Trusted Publishing（長期使用）**：GitHub Actions 用 OIDC 向 npm 證明身分，不需要任何 secret。但要在 npm 上「已經存在的套件」的設定頁才能設定，所以第一次發布不能用。
- **`NPM_TOKEN`（只用在第一次發布）**：所以 token 可以設很短的期限。

第一次發布的步驟：

1. 在 npmjs.com 建立 Granular Access Token：權限 Read and write、範圍 All packages（套件還不存在）、期限選最短的（例如 1 天或 7 天）。若帳號有開兩步驟驗證，要勾選可略過 2FA。
2. 在 GitHub repo 的 **Settings → Secrets and variables → Actions** 新增 repository secret `NPM_TOKEN`。
3. 合併到 `main`，CI 會發布第一版。
4. 到 npmjs.com 的套件 **Settings → Trusted Publisher** 選 GitHub Actions，填入 `IvanaGyro`、`joplin-plugin-pangu`、workflow `build.yml`（環境名稱留空）。設定後 2 天內要成功發布一次，否則設定會失效，要刪掉重建。
5. 刪除 GitHub 的 `NPM_TOKEN` secret，並在 npmjs.com 撤銷那個 token。也可以在套件設定把 Publishing access 改成「Require two-factor authentication and disallow tokens」，之後只能從這個 workflow 發布。

### 發布新版本

1. 更新版本號，`package.json` 和 `src/manifest.json` 要一致（CI 會檢查）。`npm run updateVersion` 會把兩個檔案的最後一碼加 1（`0.1.0` → `0.1.1`）；其他情況請手動修改兩個檔案。
2. 合併到 `main`。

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
- `src/contentScripts/codeMirror.ts`：讓外掛讀寫 Markdown 編輯器內容（單一 transaction，可 Ctrl+Z），以及編輯器的自動間距
- `src/lib/editorAutospace.ts`：依 Markdown 語法樹計算編輯器的自動間距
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

- **CSS `text-autospace`** (default): the browser inserts a narrow (1/8 em) gap. Choose `normal`, or `replace`, which removes existing spaces where the gap is inserted. Chromium does not implement `replace` yet, so the plugin emulates it, using the same UTR #59 character classes as Chromium. (`replace` on its own means "the normal rules + replace" in CSS Text 4; `normal replace` is not a valid value.) The viewer's blocks get the same `lang` as the Markdown editor (Joplin's UI language) so both show the same spacing.
- **Markdown editor**: the `text-autospace: normal` gaps are shown there too (can be turned off), computed by the plugin from the editor's Markdown syntax tree, because Chromium's own text-autospace stops at the marks Joplin hides (CodeMirror puts `<img>` buffers next to them) and does not look through visible marks (`我**123**`). The gap goes outside of the marks, with Chromium's width. Only `normal`: in the editor every real space stays visible, so `中文 abc` and `中文abc` can be told apart.
- **pangu.js**: spaces are inserted into the displayed text.

**Write into the note.** The editor toolbar button (or *Tools → 盤古之白：替目前筆記加入空白*, `Ctrl+Alt+P`; the UI is in Traditional Chinese) adds the spaces to the note after a confirmation dialog. In the Markdown editor the change is a single edit, so Joplin's own undo (`Ctrl+Z`) reverts it. The Markdown syntax is respected: code, URLs, link destinations, math, HTML and front matter are never touched, and spaces go outside of emphasis and links (`中文**bold**` → `中文 **bold**`). The parser is validated against remark (unified + remark-parse, remark-gfm, remark-math) on hand-written cases and thousands of random documents.

Build: `npm install`, `npm test`, `npm run dist` (creates `publish/*.jpl`). CI builds a downloadable `.jpl` for every push. Pushing a new version (package.json + manifest) to `main` publishes it to npm and creates a GitHub release; this uses npm Trusted Publishing (OIDC), with a short-lived `NPM_TOKEN` secret only for the very first publish.
