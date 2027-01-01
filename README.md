# 多空消息追蹤表

台股利多、利空消息各 100 條，追蹤每條「已反映、持續中、還沒反映」。漲跌顏色照台灣習慣：紅漲、綠跌。

## 哪些會自動更新

| 內容 | 怎麼更新 | 什麼時候 |
|---|---|---|
| 最新新聞 | 下面列的來源 | 打開網頁時當場抓（10 分鐘內抓過就直接用） |
| 經濟指標（國外） | Nasdaq 經濟日曆，有市場預期 | GitHub 更新時；Claude 每次評分前也會先更新一次 |
| 經濟指標（台灣） | 主計總處統計資訊網、中央銀行、中經院 | GitHub 定時；一個月才變一次 |
| 最新新聞的利多、利空分數 | Claude 定時評，中間由模型和程式先評，見下面 | 抓到新聞就有，之後換成比較準的 |
| 大盤、櫃買、個股收盤、三大法人 | 證交所、櫃買中心盤後資料 | 打開網頁時，已經公布但手上沒有的，當場補上（5 分鐘內抓過就直接用） |
| 微台、外資期貨未平倉 | 期交所盤後資料 | 同上 |
| 美股、費半、美債、原油 | Yahoo Finance 收盤 | 同上 |
| 融資 | 證交所盤後資料 | GitHub 定時（網頁上沒有顯示，判讀時才用） |
| 每條消息「消息後漲跌」和「要重看」 | 網頁用上面的價格自己算 | 價格一更新就變 |
| 狀態、影響力、新增或汰換消息 | Claude 判讀，規則在 `CLAUDE.md` | 每個交易日大約 16:40（定時工作），也可以隨時請 Claude 重看 |

放著超過 10 分鐘再回來看，網頁會自己重抓。都是收盤後公布的資料，不是盤中即時報價。

大約幾點有：收盤 14:00 到 14:30，外資期貨和三大法人 15:00 到 15:30，美股和微台夜盤清晨 05:15 左右。

**GitHub 的定時不準，只當備援。** 2026 年 11 到 12 月，同一個帳號另一個專案的定時工作，51 次有 40 次晚了 4 小時以上。所以每 30 分鐘排一次，每次執行由程式自己看：新聞一定抓，行情只在該出來的還沒抓到時才抓。它的用處是把資料存下來，網頁當場抓只補最近一天。

想手動更新：在 GitHub 打開這個專案，按 Actions，選「自動更新行情和新聞標題」，再按 Run workflow。

## 最新新聞的來源

- 中文：中央社、經濟日報、鉅亨網、工商時報、自由財經、MoneyDJ、科技新報、DIGITIMES、ETtoday、英為財情、紐時中文網、Yahoo股市
- 英文：CNBC、彭博、華爾街日報、半島電視台、StockTitan（美股公司新聞稿，只留大公司）
- 官方：聯準會、公開資訊觀測站（只留追蹤中的和大型公司，例行公告不列）
- 川普貼文：來自第三方存檔網站 trumpstruth.org，不是官方來源
- Google 新聞：用關鍵字搜尋補足總經、經濟指標和權值股，只收有名的媒體（名單在 `news.mjs` 的 `PUB`）

程式會做三件事：去掉跟市場無關的、把講同一件事的收成一組、把英文標題用免費的 MyMemory 機器翻譯成中文。翻譯後公司名、數字對不上的不採用，直接放英文原文。機器翻譯還是可能有錯，以原文為準。只保留 72 小時內的新聞。

每則會標主題，網頁上可以篩選：總經（M）、經濟指標（I）、國內權值股（W）、國外（F）。最多存 340 組：最新的 240 組都留，更早的只留總經、指標和權值股，這幾類才不會很快被擠掉。判斷主題用的字在 `news.mjs` 的 `MACRO`、`INDEX`、`HEAVY`、`ABROAD`。

沒有放進來的：中時、中天、美聯社擋掉自動抓取；今周刊、理財周刊、壹蘋、FTNN、數位時代沒有提供可用的 RSS；方格子是個人部落格的二手整理。

## 經濟指標

`scripts/macro.mjs` 抓，存在 `data/macro.json`：`now` 是每個指標最近一次的數字，`next` 是接下來要公布的。

- Nasdaq 日曆標的日期比美東時間晚一天，程式會換算成台灣時間。它沒寫哪個數字是年增、哪個是月增，程式用大小判斷（年增通常大很多），差不多大時就不列
- 它偶爾會亂回「查無資料」，程式會多要幾次；真的沒拿到的那天沿用上次的
- 台灣的指標官方沒有提供市場預期，只跟上次比
- 網頁不能當場抓：Netlify 的主機連不上 Nasdaq（2026/12/31 試過會一直等到逾時），GitHub 的可以

## 最新新聞怎麼評分

每則 -5 到 5 分，正的利多、負的利空、0 是中性或看不出來。網頁上方把最新 100 則的利多分數減利空分數，差距 8 分以內算「多空差不多」。固定看 100 則，總分才不會因為新聞多寡忽高忽低。分數有三種，前面的優先：

1. **Claude 評分**：Claude 的定時工作（週一到週五四次，在使用者的 Claude 帳號裡，用的是方案的用量）執行 `scripts/claude-score.mjs`，先請 GitHub 抓最新新聞，再照 `CLAUDE.md` 的尺逐則判讀，存在每則的 `c`。
2. **模型評分**：GitHub 每次更新完新聞，`score.yml` 會在 GitHub 的機器上跑開源語言模型 qwen3.5:9b，看標題打分數，存在 `data/headlines.json` 每則的 `a`。不用錢，也不用金鑰。
3. **粗估**（網頁上不顯示，標「未評」，也不算進總分；使用者 2027-01-01 要求。只給判讀追蹤表時當線索）：剛出來、Claude 和模型都還沒評的，用 `scripts/score.mjs` 當場算。它是用一萬多則 2026 年的舊標題訓練出來的，權重在 `scripts/weights.mjs`。

拿 Claude 逐則判過、訓練時沒看過的標題來考：

| | 方向對 | 方向反 | 給 0 | 影響力 3 分以上的大消息 |
|---|---|---|---|---|
| 模型評分 | 78% | 2% | 20% | 對 95%，反 0% |
| 粗估 | 68% | 4% | 28% | 對 85%，反 2% |

考題是 984 則：今年各月份的舊新聞，加上 2026/12/30 當天的。中性的新聞有三到四成會被多給分，多半是 1 分。100 則加起來的總分，跟 Claude 逐則判的平均差 8 到 9 分。粗估的弱點是寫法花俏的突發大事，常常給 0，要等模型評過才準。只看標題，沒看內文，所以只能當參考，跟追蹤表的分數分開算。

GitHub 的定時很晚才跑時，剛出來的新聞會一直標「未評」。等 Claude 下次評分、按網頁上的按鈕，或手動執行「自動更新行情和新聞標題」，大約 5 分鐘後就會換掉。

重新訓練的方法和材料在 `auto-update-test` 分支的 `train/`。

### 網頁上的「請 Claude 現在評分」按鈕

按了之後，`netlify/functions/score.mjs` 會叫醒定時工作「網站按鈕評分」，做的事跟定時的一樣，也用方案的用量。網站要分享給別人用，所以不用密碼，改成限制次數：全部的人合起來，隔 30 分鐘才能再叫一次，一天最多 8 次（改 `GAP` 和 `MAX`）。還在評的時候別人按，會看到同一個進度。次數記在 Netlify Blobs。

Netlify 的環境變數要有 `SCORE_TOKEN`，不能寫進這個專案：在 claude.ai/code/routines 那個工作的編輯畫面加 API 觸發，按產生權杖，只會顯示一次。設好要重新部署一次才生效。沒設定時，按鈕會給定時工作的連結。

等的時候會顯示進度：抓新聞 → 評分（共幾則）→ 換上。走到哪一步是向 `api.github.com` 問新聞檔最新的版本得知的；Claude 是整批一起評、一次存回，所以沒有逐則的進度，百分比是照平常花的時間估的。

## 追蹤表怎麼判讀

Claude 的定時工作（週一到週五 7:50 和 16:40，在使用者的 Claude 帳號裡，用的是方案的用量）執行 `scripts/judge.mjs`：先請 GitHub 抓最新資料，沒開盤的日子就結束；有開盤就列出行情、指標、200 條消息和新標題，照 `CLAUDE.md` 重看一遍，檢查過格式再存回 GitHub。早上那次（`start --am`）看昨晚美股和夜盤，趕在開盤前；下午那次排在 16:40，是因為外資期貨、三大法人和台灣的官方指標都已經公布。

## 網頁的樣子：3D 天平和字型

上面那台天平是真的在秤：一顆球是追蹤表的一條消息，球的體積照影響力，紅球（利多）放左邊、綠球（利空）放右邊，傾斜多少只看兩邊的分數。點球看是哪條消息，左右滑可以轉，按「還沒反映、持續中、已反映」換著秤。球掉完、秤停了就不再畫，不會一直耗電。手機不支援 3D、開了省流量或載不到時，改放紅綠長條圖，其他都一樣。

- 原始碼是 `scripts/scale3d.js`，網頁用的是打包好的 `scale.js`（約 140 KB，網頁先出來才去載），不要直接改。改完原始碼要重新打包：

  ```
  npm i --no-save three@0.186.1 esbuild
  npx esbuild scripts/scale3d.js --bundle --minify --format=esm --legal-comments=inline --outfile=scale.js
  ```

- 標題、數字、按鈕用圓體 Chiron GoRound TC（SIL OFL 授權，見 `fonts/OFL.txt`）。整套字型有 50 MB，所以 `fonts/round.woff2` 只留 `fonts/chars.txt` 裡的字，約 50 KB。**標題或按鈕用到新的字，要加進 `chars.txt` 再重做字型檔**，不然那個字會變成別的字型：

  ```
  pip install fonttools brotli
  # 從 Google Fonts 的 GitHub 下載 ofl/chirongoroundtc/ChironGoRoundTC[wght].ttf
  fonttools varLib.instancer "ChironGoRoundTC[wght].ttf" wght=800 -o round800.ttf
  pyftsubset round800.ttf --text-file=fonts/chars.txt --output-file=fonts/round.woff2 --flavor=woff2 --layout-features=kern,tnum,ccmp,locl --no-hinting --desubroutinize
  ```

- 其他文字用 Google Fonts 的 Noto Sans TC
- 顏色：深藍是骨架，紅只給利多、綠只給利空，其他地方不用。都在 `style.css` 最上面

## 網頁讀資料的順序

1. 網站上的 `data/`，最快出現
2. GitHub 上最新的 `data/`，有比較新就換上去。所以這個專案要維持公開，定時更新也不用重新部署（提交訊息都有 `[skip netlify]`，省 Netlify 額度）
3. `/api/news` 和 `/api/market`，由 Netlify 當場去抓。沒接 Netlify 或抓不到時，就用第 2 步的

檢查當場抓正不正常：打開 `/api/market?v=check`（重抓最近一個交易日，和存好的比對，`diff` 是空的就對）和 `/api/news?v=check`（`err` 是沒連上的來源）。

Netlify 一次最多給 10 秒。櫃買中心常要 4 到 9 秒，所以上櫃收盤同時向 Yahoo 查一份備用；上櫃公司的重大訊息太慢，只由 GitHub 定時抓。

## 檔案

- `index.html`：網頁的內容；`style.css`：顏色、字型和排版；`app.js`：網頁的程式；`calc.js`：算消息後漲跌和要不要重看
- `scale.js`：3D 天平（打包好的，原始碼是 `scripts/scale3d.js`）；`fonts/`：圓體字型，見上面「3D 天平和字型」
- `data/news.json`：200 條消息和重要日期（判讀結果）。網頁上半部的「重要日期」會自動再加上 `data/macro.json` 裡排定的重要指標，同一天已經寫過的不重複（對照表是 `app.js` 的 `DK`）
- `data/market.json`、`data/headlines.json`、`data/macro.json`：自動抓的行情、新聞標題和經濟指標
- `scripts/news.mjs`：新聞來源、篩選、分組、主題、翻譯檢查；`scripts/macro.mjs`：經濟指標
- `scripts/score.mjs`、`scripts/weights.mjs`：新聞分數；`scripts/claude-score.mjs`：Claude 定時評分；`scripts/ai-score.mjs`、`.github/workflows/score.yml`：用模型評分
- `scripts/market.mjs`：行情的網址、讀法、缺什麼補什麼
- `netlify/functions/`：打開網頁時當場抓新聞、行情，`score.mjs` 是評分按鈕；`netlify.toml`：Netlify 設定和安全設定
- `scripts/update.mjs`：抓行情、新聞和經濟指標（`MODE=auto` 自己判斷要不要抓行情）；`.github/workflows/update.yml`：定時執行
- `scripts/judge.mjs`：判讀追蹤表用的，抓最新資料、列清單、存回 GitHub；裡面會用到 `scripts/brief.mjs`（整理清單）和 `scripts/apply.mjs`（檢查格式、寫入）

網頁設了 `noindex`，不會出現在 Google 搜尋，但知道網址的人都看得到。內容不是投資建議。

`netlify.toml` 裡的安全設定（Content-Security-Policy）只讓網頁執行自己的程式檔。Netlify 免費版加在右下角的標誌也因此不會出現，這是使用者要求的。以後要加流量統計、廣告這類外面的服務，要先在那裡加上它的網址；網頁的程式也要寫在 `app.js`，直接寫進 `index.html` 不會執行。
