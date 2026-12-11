# 發布流程

給有發布權限（可以 push 到 `main`、管理 npm 套件）的維護者。

## 發布新版本

1. 更新版本號，`package.json`、`package-lock.json` 和 `src/manifest.json` 要一致（CI 會檢查 package.json 與 manifest）。`npm run updateVersion` 會把 package.json 和 manifest 的最後一碼加 1（`0.1.0` → `0.1.1`）；其他情況請手動修改。
2. 合併到 `main`。

push 到 `main` 時，如果 `package.json` 的版本號還沒發布到 npm，CI（`.github/workflows/build.yml`）會：

1. 跑測試、建置 `.jpl`；
2. 發布到 npm；
3. 建立 tag `v<版本>` 和附有 `.jpl` 的 GitHub Release。

版本號沒變的 push 不會發布任何東西。npm 發布成功後，Joplin 官方外掛庫（`joplin/plugins`）每 30 分鐘左右會收錄，之後 joplinapp.org/plugins 網站每 6 小時重建一次才會出現，所以從發布到網站出現可能要半天。

外掛 ID（`io.github.ivanagyro.joplin-plugin-pangu`）發布後不能修改。manifest 裡的圖示（`assets/`）和 README 會從 GitHub 預設分支讀取，所以要合併到 `main` 後才會顯示在外掛網站上。

## npm Trusted Publishing

CI 使用 npm 的 Trusted Publishing：GitHub Actions 用 OIDC 向 npm 證明身分，不需要 token 或 secret，npm 也會自動附上 provenance。

設定方式：npmjs.com 的套件頁 **Settings → Trusted Publisher** 選 GitHub Actions，填入 `IvanaGyro`、`joplin-plugin-pangu`、workflow `build.yml`（環境名稱留空）。新建立的設定要在 **2 天內**成功發布一次，否則會失效，要刪掉重建；所以最好在要發布新版本前再設定。

設定完成並成功發布一次之後：刪除 GitHub 的 `NPM_TOKEN` secret、撤銷那個 npm token，並在套件設定把 Publishing access 改成「Require two-factor authentication and disallow tokens」。

### SHA-256 repo 與 provenance

這個 repo 的 commit ID 是 SHA-256（64 碼）。in-toto 規範、Sigstore、npm CLI 都接受，但 npm registry 伺服器端是否接受尚未實測。如果發布因為 provenance 失敗，CI 會改用 `--provenance=false` 重新發布，並在執行紀錄留下警告。

SHA-256 repo 也讓 `actions/checkout` 無法使用（找不到 remote ref），所以 workflow 用 `git init --object-format=sha256` 手動 fetch。如果之後 `actions/checkout` 支援，可以改回去。

### 疑難排解

- 外掛在 Joplin 外掛庫出現前，npm 可能還顯示 `0.0.0-stage`（用 token 發布時 npm 先建立的占位版本），過幾分鐘才會顯示真正的版本。CI 因此把「GitHub Release 已存在」也視為已發布，避免重複發布失敗。
- 手機版顯示不相容：檢查 manifest 的 `platforms`，見 [DEVELOPMENT.md](DEVELOPMENT.md#手機版)。
