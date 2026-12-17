# GitHub 網站部署

遊戲介面由 GitHub Pages 發佈，單人模式、學科、術科、活動提案與長照小教室都在 dist。
多人合作由獨立 Cloudflare Worker 與 D1 提供，網頁透過設定好的 API 位址連線。

## 啟用網站

1. 在 GitHub 儲存庫 Settings → Pages 啟用 GitHub Actions。
2. 若帳號使用免費方案，依 GitHub 的提示將儲存庫公開。
3. 執行 Publish GitHub Pages 工作流程。
4. 發佈成功後，網址為 https://hxw960301.github.io/care-day-simulator/ 。

## 啟用多人合作

1. 在自己的 Cloudflare 帳號建立 D1，名稱為 care-day-simulator-rooms。
2. 在 GitHub 儲存庫的 Actions variables 設定 CLOUDFLARE_D1_DATABASE_ID。
3. 在 Actions secrets 設定 CLOUDFLARE_ACCOUNT_ID 與具有該帳號 Workers 編輯及 D1 編輯權限的 CLOUDFLARE_API_TOKEN。
4. 執行 Publish multiplayer service，它會先套用資料表，再發佈 Worker。
5. 將 Worker 的 https://服務網址/api/team 存入 GitHub Actions variable TEAM_API_URL。
6. 重新執行 Publish GitHub Pages，然後用兩個裝置測試建立房間與邀請碼加入。

憑證請填入 GitHub Secrets，程式檔案只保存公開的服務位址與設定。
