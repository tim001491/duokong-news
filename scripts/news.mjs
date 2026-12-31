// 新聞來源、篩選、去重複、翻譯檢查（GitHub 定時更新和網頁即時抓都用這一支）
// 只存標題、來源、時間和連結，不存內文
import { scoreGroup } from './score.mjs';

// [顯示名稱, 類別, 網址, 選項]　類別：tw 中文媒體、en 英文外媒、tr 川普貼文、of 官方公告
// min：分數門檻，越高越嚴（一般新聞混雜的來源要嚴一點）；tz：來源沒寫時區時用的時區
const GN = q => `https://news.google.com/rss/search?q=${encodeURIComponent(q)}&hl=zh-TW&gl=TW&ceid=TW:zh-Hant`;
export const FEEDS = [
  ['中央社', 'tw', 'https://feeds.feedburner.com/rsscna/finance'],
  ['中央社', 'tw', 'https://feeds.feedburner.com/rsscna/intworld', { min: 4 }],
  ['中央社', 'tw', 'https://feeds.feedburner.com/rsscna/mainland', { min: 4 }],
  ['經濟日報', 'tw', 'https://money.udn.com/rssfeed/news/1001/10846?ch=money', { min: 3 }], // 要聞，國內外總經多
  ['經濟日報', 'tw', 'https://money.udn.com/rssfeed/news/1001/12017?ch=money', { min: 4 }], // 金融
  ['經濟日報', 'tw', 'https://money.udn.com/rssfeed/news/1001/5590?ch=money'],
  ['經濟日報', 'tw', 'https://money.udn.com/rssfeed/news/1001/5588?ch=money'],
  ['經濟日報', 'tw', 'https://money.udn.com/rssfeed/news/1001/5591?ch=money'],
  ['經濟日報', 'tw', 'https://money.udn.com/rssfeed/news/1001/5589?ch=money', { min: 4 }],
  ['鉅亨網', 'tw', 'https://news.cnyes.com/rss/v1/news/category/tw_stock'],
  ['鉅亨網', 'tw', 'https://news.cnyes.com/rss/v1/news/category/wd_stock', { min: 3 }],
  ['鉅亨網', 'tw', 'https://news.cnyes.com/rss/v1/news/category/headline', { min: 4 }],
  ['鉅亨網', 'tw', 'https://news.cnyes.com/rss/v1/news/category/future', { min: 3 }],
  ['工商時報', 'tw', 'https://www.ctee.com.tw/rss_web/livenews/ctee', { min: 3, tz: '+08:00' }],
  ['工商時報', 'tw', 'https://www.ctee.com.tw/rss_web/livenews/policy', { min: 3, tz: '+08:00' }], // 政策、國內總經
  ['工商時報', 'tw', 'https://www.ctee.com.tw/rss_web/livenews/industry', { min: 3, tz: '+08:00' }],
  ['工商時報', 'tw', 'https://www.ctee.com.tw/rss_web/livenews/finance', { min: 4, tz: '+08:00' }],
  ['工商時報', 'tw', 'https://www.ctee.com.tw/rss_web/livenews/stock', { tz: '+08:00' }],
  ['自由財經', 'tw', 'https://news.ltn.com.tw/rss/business.xml'],
  ['MoneyDJ', 'tw', 'https://www.moneydj.com/KMDJ/RssCenter.aspx?svc=NR&fno=1&arg=MB010000'],
  ['MoneyDJ', 'tw', 'https://www.moneydj.com/KMDJ/RssCenter.aspx?svc=NR&fno=1&arg=MB020000', { min: 3 }], // 國際股市、美債
  ['MoneyDJ', 'tw', 'https://www.moneydj.com/KMDJ/RssCenter.aspx?svc=NR&fno=1&arg=MB080000'], // 油價
  ['科技新報', 'tw', 'https://technews.tw/feed/', { min: 3 }],
  ['科技新報', 'tw', 'https://finance.technews.tw/feed/', { min: 3 }],
  ['DIGITIMES', 'tw', 'https://www.digitimes.com.tw/tech/rss/xml/xmlrss_10_0.xml', { min: 3 }],
  ['ETtoday', 'tw', 'https://feeds.feedburner.com/ettoday/finance', { min: 3 }],
  ['英為財情', 'tw', 'https://hk.investing.com/rss/news_25.rss', { min: 3, tz: 'Z' }],
  ['英為財情', 'tw', 'https://hk.investing.com/rss/news_14.rss', { tz: 'Z' }],
  ['英為財情', 'tw', 'https://hk.investing.com/rss/news_95.rss', { tz: 'Z' }], // 經濟指標
  ['紐時中文網', 'tw', 'https://cn.nytimes.com/rss/zh-hant/', { min: 3 }],
  ['Yahoo股市', 'tw', 'https://tw.stock.yahoo.com/rss?category=tw-market'],
  ['Yahoo股市', 'tw', 'https://tw.stock.yahoo.com/rss?category=intl-markets'],
  ['CNBC', 'en', 'https://search.cnbc.com/rs/search/combinedcms/view.xml?partnerId=wrss01&id=100003114'],
  ['CNBC', 'en', 'https://search.cnbc.com/rs/search/combinedcms/view.xml?partnerId=wrss01&id=19854910'],
  ['CNBC', 'en', 'https://search.cnbc.com/rs/search/combinedcms/view.xml?partnerId=wrss01&id=20910258'], // 經濟
  ['彭博', 'en', 'https://feeds.bloomberg.com/markets/news.rss'],
  ['彭博', 'en', 'https://feeds.bloomberg.com/economics/news.rss'],
  ['彭博', 'en', 'https://feeds.bloomberg.com/technology/news.rss'],
  ['華爾街日報', 'en', 'https://feeds.content.dowjones.io/public/rss/RSSMarketsMain'],
  ['華爾街日報', 'en', 'https://feeds.content.dowjones.io/public/rss/socialeconomyfeed'],
  ['半島電視台', 'en', 'https://www.aljazeera.com/xml/rss/all.xml', { min: 5 }],
  ['StockTitan', 'en', 'https://www.stocktitan.net/rss', { ticker: 1 }],
  ['聯準會', 'of', 'https://www.federalreserve.gov/feeds/press_monetary.xml', { min: 0 }],
  ['川普貼文', 'tr', 'https://www.trumpstruth.org/feed'],
  // 用關鍵字搜尋補足總經、指標和權值股，只收 PUB 裡的媒體
  ['Google新聞', 'tw', GN('(CPI OR PCE OR PPI OR 非農 OR 初領失業金 OR ISM OR PMI OR 零售銷售 OR GDP) when:1d'), { gn: 1, min: 3 }],
  ['Google新聞', 'tw', GN('(主計總處 OR 國發會 OR 景氣燈號 OR 外銷訂單 OR 海關出口 OR 中經院 OR 台灣央行) when:2d'), { gn: 1, min: 2 }],
  ['Google新聞', 'tw', GN('(聯發科 OR 鴻海 OR 台達電 OR 廣達 OR 日月光投控 OR 聯電 OR 緯穎 OR 智邦) when:1d'), { gn: 1, min: 2 }],
  ['Google新聞', 'tw', GN('(富邦金 OR 國泰金 OR 中信金 OR 兆豐金 OR 玉山金 OR 中華電 OR 台塑化 OR 長榮 OR 中鋼 OR 統一) when:1d'), { gn: 1, min: 2 }],
];
const PUB = /^(中央社|經濟日報|聯合新聞網|UDN|udn|工商時報|鉅亨網|Anue|MoneyDJ|自由財經|自由時報|中時新聞網|旺得富|Yahoo|奇摩|ETtoday|科技新報|財經新報|DIGITIMES|非凡|風傳媒|今周刊|商業周刊|天下|財訊|TVBS|三立|東森|民視|公視|中央廣播|路透|Reuters|彭博|台視|中廣|NOWnews|鏡週刊|理財周刊|華爾街日報|紐約時報|BBC|德國之聲)/;

// ---------- 篩選：每個關鍵字加分，分數夠才留 ----------
const ZH = [
  [3, /川普.{0,14}(台灣|中國|習近平|晶片|關稅|聯準會|Fed|升息|降息|利率|輝達|股市|貿易|反制)/],
  [4, /台股|台指期?|加權指數|櫃買|費半|費城半導體|國安基金|國家隊|三大法人|外資.{0,8}(買|賣|空單|期貨|目標價|回補|提款)|台積|晶片(法案|管制|出口|禁令)|出口管制|稀土|荷莫茲|荷姆茲|霍爾木茲|死亡交叉/],
  [3, /美股|那斯達克|那指|道瓊|標普|S&P ?500|輝達|NVIDIA|Nvidia|黃仁勳|美光|長鑫|海力士|聯發科|鴻海|聯準會|FOMC|\bFed\b|升息|降息|殖利率|美債|記憶體|DRAM|NAND|HBM|CoWoS|先進封裝|先進製程|半導體|晶圓|矽光子|CPO|載板|投信|作帳|封關|盤前|盤後|台海|中國商務部|反制/i],
  [3, /CPI|PPI|PCE|PMI|\bISM\b|GDP|JOLTS|非農|失業(率|金|救濟)|初領|零售銷售|消費者(信心|物價)|外銷訂單|景氣(燈號|對策|領先)|領先指標|經濟成長率|主計|國發會|中經院|(歐洲|日本|英國|台灣)央行|日銀|人行|衰退|會議(紀錄|紀要)|權值股/],
  [2, /晶片|伺服器|OpenAI|Anthropic|甲骨文|博通|超微|英特爾|三星|艾司摩爾|資料中心|數據中心|TPU|GPU|ASIC|廣達|緯創|緯穎|台達電|日月光|聯電|散熱|PCB|被動元件|光通訊|光模組|重電|關稅|通膨|貿易(逆|順)差|CPI|PPI|PCE|非農|就業報告|油價|原油|黃金|金價|新台幣|台幣|日圓|央行|外銷|出口|景氣|財報|財測|法說|漲停|跌停|公債|期貨|比特幣|知情人士/i],
  [1, /AI|人工智慧|Google|Alphabet|谷歌|微軟|Meta|亞馬遜|蘋果|特斯拉|馬斯克|SpaceX|中國|美中|日股|韓股|港股|陸股|歐股|ETF|制裁|管制|華為|走私|起訴|太陽能|營收|EPS|獲利|川普|古巴|伊朗|投資|股市|股價/i],
  [-4, /^(俄羅斯|西班牙|葡萄牙|巴西|阿根廷|智利|秘魯|哥倫比亞|奈及利亞|尼日利亞|土耳其|南非|埃及|肯亞|波蘭|捷克|匈牙利|羅馬尼亞|瑞典|挪威|丹麥|芬蘭|以色列|沙烏地|巴基斯坦|孟加拉|斯里蘭卡|哈薩克|烏克蘭|紐西蘭|新西蘭)/], // 跟台股關係小的國家
  [-9, /鉅亨速報|盤中速報|Factset|特報》|抓去關|處置|禁閉|注意股|韭菜|好禮|受益人|用保險|保險打造|推0\d{4}[A-Z]?|房價|房市|房貸|預售屋|樂透|保單|壽險|旅遊|星座|穿搭|戀愛|求職|徵才|校園|技職|獎學金|講座|抽獎|周年慶|週年慶|優惠|信用卡|贊助|公益|捐血|美食|餐廳|咖啡|飯店|健康|疫苗|減肥|寵物|球員|球賽|演唱會|電影|遊戲|選舉|縣長|市長|大樓|社區|食譜|家中|A股申購|內部人|行政總裁出售|首席.{1,4}官出售|展覽|頒獎|得獎|獲獎|表揚|校友|基金會|法拍|尾牙|年終(開獎|獎金|\d+個月)|大紅包|福袋|婚外情|爭產|房產|豪宅|抹布|求婚|結婚|離婚|月球|太空站/],
];
const EN = [
  [4, /\b(Taiwan|TSMC|Nvidia|semiconductors?|chip ?makers?|chips?|Micron|CXMT|SK Hynix|export controls?|rare earths?|Hormuz|FOMC|Fed(eral Reserve)?|rate (hikes?|cuts?|rises?|increases?)|interest rates?)\b/i],
  [3, /\b(Treasur(y|ies)|yields?|inflation|Nasdaq|S&P 500|Wall Street|stock futures|Markets Wrap|OpenAI|Anthropic|Oracle|CoreWeave|AMD|Intel|Broadcom|ASML|Samsung|data cent(er|re)s?|tariffs?|payrolls?|jobs report|Jensen Huang|Warsh)\b/i],
  [2, /\b(AI|artificial intelligence|China|Beijing|Xi|oil|crude|equities|stocks?|bonds?|recession|Google|Alphabet|Microsoft|Meta|Musk|SpaceX|Trump|Iran|Cuba|gold|dollar|bitcoin)\b/i],
  [3, /\b(CPI|PPI|PCE|PMI|ISM|GDP|jobless claims|unemployment|retail sales|consumer (confidence|sentiment|prices?)|factory orders|durable goods|trade (deficit|surplus)|central bank|BOJ|ECB|PBOC)\b/i],
  [-4, /^(Nigeria|Brazil|Argentina|Chile|Peru|Colombia|Turkey|South Africa|Egypt|Kenya|Poland|Czech|Hungary|Romania|Sweden|Norway|Denmark|Israel|Saudi|Pakistan|Bangladesh|Sri Lanka|Kazakhstan|Ukraine|New Zealand|Spanish|Spain|Portugal|Chicago['’]s)/],
  [-9, /^Opinion|our (next|latest) moves?|Investing Club|our \w+ investment case|how \w+ \w+ is trading|positioning our portfolio|worth watching this week/i],
  [-6, /\b(recipe|watch(es)?|divorce|retire(e|es|ment)|401\(?k|siblings?|brother|sister|estate|wedding|football|league|soccer|cricket|movie|album|travel|hotel|restaurant|dating|Premier League|my (late|wife|husband|dad|mom|father|mother)|here'?s what to know about your)\b/i],
];
// 川普貼文只留跟市場有關的
const TRUMP = /\b(China|Taiwan|chips?|semiconductors?|Nvidia|export controls?|tariffs?|trade (deal|war|truce)|Fed|Federal Reserve|Warsh|Powell|interest (rates?|expense)|inflation|stock market|economy|oil|Iran|Hormuz|rare earths?|data centers?|A\.?I\.?|dollar|crypto|Xi)\b/;
const TICK = new Set('NVDA MU TSM AMD INTC AVGO ORCL MSFT GOOGL GOOG META AMZN AAPL TSLA ASML SMCI DELL MRVL QCOM ARM CRWV NBIS IREN NET SNDK WDC STX LRCX AMAT KLAC UMC ASX'.split(' '));
export const score = (t, en, names) => (en ? EN : ZH).reduce((a, [p, r]) => a + (r.test(t) ? p : 0), 0) + (names?.test(t) || (!en && HEAVY.test(t)) ? 2 : 0);
export function keep(t, kind, o = {}, names) {
  if (kind === 'of') return true;
  if (kind === 'tr') return !/^(RT |Image post|Video post|Quote post|Repost)/i.test(t) && t.length > 40 && !/:$/.test(t) && TRUMP.test(t);
  if (o.ticker) { const m = t.match(/\|\s*([A-Z.]{1,6}) Stock News/); return !!m && TICK.has(m[1]); }
  return score(t, kind === 'en', names) >= (o.min ?? (kind === 'en' ? 4 : 2));
}
// Google 新聞上的媒體名稱長短不一，統一一下
const PN = [[/^UDN|^udn|^聯合新聞網/, '聯合新聞網'], [/^鏡週刊/, '鏡週刊'], [/^NOWnews/, 'NOWnews'], [/^Yahoo|^奇摩/, 'Yahoo新聞'], [/^ETtoday/, 'ETtoday'], [/^(Anue|鉅亨)/, '鉅亨網'], [/^旺得富/, '旺得富'], [/^TVBS/, 'TVBS'], [/^三立/, '三立新聞'], [/^自由(時報|財經)/, '自由財經'], [/^(財經|科技)新報/, '科技新報'], [/^MoneyDJ/, 'MoneyDJ'], [/^中時/, '中時新聞網'], [/^非凡/, '非凡新聞'], [/^東森/, '東森新聞'], [/^商業周刊/, '商業周刊']];
const pub = s => PN.find(([r]) => r.test(s))?.[1] || s.replace(/\s+/g, '').slice(0, 10);

// 主題：M 國際和國內總經、I 經濟指標、W 國內權值股、F 會影響台股的國外消息。網頁用來篩選，也確保 M、I、W 不會被一般新聞擠掉
// 權值股：加權指數成分股裡權重在前面的公司，每年要重看一次
const HEAVY = /台積電?|TSMC|聯發科|MediaTek|鴻海|Foxconn|Hon Hai|台達電|廣達|日月光|聯電|緯創|緯穎|智邦|奇鋐|雙鴻|台光電|欣興|國巨|華碩|光寶科|研華|大立光|世芯|川湖|致茂|南亞科|華邦電|群聯|旺宏|瑞昱|聯詠|和碩|英業達|仁寶|技嘉|微星|貿聯|華城|(富邦|國泰|中信|兆豐|玉山|元大|第一|華南|合庫|永豐|台新新光|台新|新光|凱基|開發)金(?!融|屬|鐘|曲|馬|鷹)|上海商銀|金控(?!法)|中華電(?!動|池|影|商)|台灣大(哥大|(?=[（(]|\d|前|營收|獲利|EPS|法說|攜|結盟|推|投資|聯手|宣布))|遠傳(?!統)|台塑|(?<!東)南亞(?!科|地區|國家|各國|海嘯|大陸|裔|語|市場)|(?<![平舞後前一])台化|中鋼|統一(超|企業|集團|實|（1216|\(1216)|長榮(?!大學|中學)|陽明海運|萬海|貨櫃三雄|權值股/;
// 權重最大的 20 檔左右，追蹤表最好都有
export const HEAVY_TOP = '台積電 聯發科 鴻海 台達電 廣達 日月光 聯電 緯創 緯穎 智邦 奇鋐 台光電 國巨 南亞科 華碩 富邦金 國泰金 中信金 兆豐金 玉山金 中華電 台塑 中鋼 統一 長榮'.split(' ');
const INDEX = /CPI|PPI|\bPCE\b|PMI|\bISM\b|GDP|JOLTS|\bADP\b|M1B|非農|就業(報告|數據|人數|市場)|失業(率|金|救濟)|初領|零售(銷售|業)|消費者(信心|物價)|物價(指數|年增|月增|漲)|生產者物價|工業生產|耐久財|工廠訂單|職缺|(新屋|成屋)(銷售|開工)|貿易(逆差|順差|收支|赤字)|外銷訂單|出口.{0,8}(年增|年減|月增|月減|億美元|連\d+|創|增\d|減\d|成長)|景氣(燈號|對策|領先|同時|信號)|領先指標|經濟成長(率|\d)|短觀|(製造業|服務業|物價)指數|通膨(率|數據|年增|升|降|放緩|降溫|升溫)|褐皮書|利率(決議|決策)|(Fed|聯準會|政策|貨幣政策|央行).{0,4}(會議)?(紀錄|紀要)|點陣圖|jobless|payrolls?|unemployment|inflation (data|report|rate|gauge|rose|rises?|fell|falls?|eases?|cools?|slows?|accelerat\w+|holds?)|retail sales|consumer (confidence|sentiment|prices?)|producer prices?|factory (orders|activity)|durable goods|trade (deficit|surplus|gap)|home (sales|prices)|industrial (production|output)|(Fed|FOMC|policy|meeting) minutes/i;
const MACRO = /聯準會|聯儲|歐洲央行|日銀|人行|央行|升息|降息|(?<![毛營獲淨純益暴])利率|殖利率|美債|公債|通膨|通縮|衰退|鷹派|鴿派|偏鷹|偏鴿|華許|總經(?!理)|總體經濟|經濟(成長|展望|前景|數據|復甦|放緩|衰退|硬著陸|軟著陸|形勢|基本面)|中經院|台經院|主計總?處|國發會|\bIMF\b|世界銀行|OECD|(?<![億萬兆元\d])美元(?!計價)|日圓|日元|人民幣(?!計價)|(?<![億萬兆])新?台幣|匯率|油價|原油|\bFed\b|FOMC|\bECB\b|\bBOJ\b|Treasur|\byields?\b|rate (hikes?|cuts?)|(interest|mortgage) rates?|\beconom(y|ic)\b|recession|Warsh|\boil\b|crude|central bank/i;
const ABROAD = /美股|那斯達克|那指|道瓊|標普|費半|費城|ADR|輝達|英偉達|NVIDIA|黃仁勳|美光|博通|超微|英特爾|高通|OpenAI|Anthropic|甲骨文|微軟|Google|Alphabet|谷歌|\bMeta\b|亞馬遜|蘋果|特斯拉|馬斯克|SpaceX|CoreWeave|艾司摩爾|ASML|川普|白宮|美國|美中|中美|美伊|美日|美歐|中國|大陸|北京|習近平|華為|長鑫|中芯|三星|海力士|南韓|韓國|韓股|日本|日股|日經|日圓|日銀|歐洲|歐股|歐盟|德國|伊朗|以色列|古巴|俄羅斯|俄烏|荷[莫姆]茲|霍爾木茲|中東|OPEC|出口管制|稀土|關稅|華爾街|高盛|大摩|摩根|小摩|花旗|美銀|聯準會|聯儲|\bFed\b|亞股|國際油價|美債/i;
export function topics(x) {
  // 看代表那則；其他則要有三分之一以上也提到才算，免得大盤收盤稿裡有一則提到台積電，整組就變成權值股
  const s = y => (y.z || '') + ' ' + y.t, m = (x.m || []).slice(0, 12), hit = r => r.test(s(x)) || (m.length > 1 && m.filter(y => r.test(s(y))).length * 3 >= m.length);
  const num = hit(INDEX) && !/侵台|攻台|開戰|台海|專案獎|PMI.{0,2}(Taiwan|台灣)標竿/.test(s(x));
  return (hit(MACRO) || num ? 'M' : '') + (num ? 'I' : '') + (hit(HEAVY) ? 'W' : '') + (x.k === 'en' || x.k === 'tr' || x.s === '聯準會' || hit(ABROAD) ? 'F' : '');
}
export const clean = (t, o = {}) => (o.ticker ? t.replace(/\s*\|\s*[A-Z.]{1,6} Stock News.*$/, '') : t).replace(/\s*[｜|]\s*(鉅亨網|Anue鉅亨|科技新報|TechNews).*$/, '').trim();

// ---------- 去重複：標題用字夠像，就算同一件事 ----------
const SYN = [[/NVIDIA|英偉達/gi, '輝達'], [/聯儲局|美聯儲|\bFed\b/gi, '聯準會'], [/TSMC/gi, '台積電'], [/台積(?!電)/g, '台積電'], [/特朗普/g, '川普'], [/荷姆茲|霍爾木茲/g, '荷莫茲'], [/那指|納指|納斯達克/g, '那斯達克'], [/標普500|S&P ?500/gi, '標普'], [/長鑫存儲|CXMT/gi, '長鑫'], [/費城半導體(指數)?/g, '費半'], [/谷歌|Alphabet/gi, 'google'], [/晶片股|半導體股/g, '晶片股'], [/美國國防部|五角大廈/g, '國防部'], [/目標價/g, '目標價']];
const STOP = /[〈【《（(].{1,8}[〉】》）)]|快訊[／/]|獨家[／/]|影[／/]|早安[，,]?|最新|驚傳|曝光|全說了|一次看|揭|曝|原因|關鍵|喊|專家|分析師|法人/g;
export function grams(t) {
  let s = t; for (const [r, w] of SYN) s = s.replace(r, w);
  s = s.replace(STOP, ' ').toLowerCase();
  const g = new Set();
  for (const w of s.match(/[a-z][a-z0-9]{1,}|\d+(?:\.\d+)?/g) || []) if (!/^(20\d\d|\d)$/.test(w)) g.add(w);
  for (const run of s.match(/[\u4e00-\u9fff]+/g) || []) for (let i = 0; i < run.length - 1; i++) g.add(run.slice(i, i + 2));
  return g;
}
const RANK = ['川普貼文', '聯準會', '公開資訊觀測站', '中央社', '經濟日報', '鉅亨網', '工商時報', '自由財經', 'MoneyDJ', '科技新報', 'DIGITIMES', '彭博', 'CNBC', '華爾街日報', '英為財情', '紐時中文網', 'ETtoday', 'StockTitan', '半島電視台', 'Yahoo股市'];
const rank = s => { const i = RANK.indexOf(s); return i < 0 ? 99 : i; };
// 大盤行情稿：同一天同一時段的併成一組，不用字面去比
const WRAP = [
  ['美股收盤', 270, 570, /美股.{0,14}(收|盤後|指數|齊[跌漲]|重挫|大[跌漲]|賣壓|落空)|費半|費城半導體|死亡交叉|台指期?(夜盤|下跌|上漲)|(那指|那斯達克|標普|道瓊).{0,10}(收|[跌漲挫彈])|台積電?ADR|Wall Street|Death Cross|Stocks (Close|Fall|Slip|Rise|Drop|Climb|End|Gain)/i],
  ['美股盤中', 1290, 1710, /美股.{0,10}(開盤|早盤|盤前|盤中|指數|期貨|漲跌)|台指期?夜盤|(費半|那指|道瓊).{0,8}[跌漲挫彈]|Stocks? (futures|open)/i],
  ['台股收盤', 805, 1290, /台股.{0,16}(收|[漲跌飆噴挫崩]|重返|站回|站上|失守|反彈|回神|沸騰)|加權指數|外資.{0,8}(買超|賣超|連\d+[買賣]|加碼|掃)|三大法人|櫃買/],
  ['台股盤中', 530, 805, /台股.{0,16}(開|[漲跌飆噴挫崩]|盤中|早盤|重返|站回|站上|失守|反彈)|加權指數|櫃買/],
];
export function wrapKey(t, at) {
  const d = new Date(Date.parse(at) + 8 * 36e5), m = d.getUTCHours() * 60 + d.getUTCMinutes();
  for (const [n, a, b, r] of WRAP) for (const k of [m, m + 1440]) if (k >= a && k < b && r.test(t)) return n + new Date(d - (k - m) * 6e4).toISOString().slice(0, 10);
  return '';
}
// 輸入一般新聞，回傳群組；每組第一則是代表，其他放在 m
export function group(items, T = 0.36, hours = 30) {
  const a = items.map(x => ({ x, g: grams(x.z || x.t), ms: Date.parse(x.at), w: x.k === 'tw' || x.k === 'en' ? wrapKey(x.t, x.at) : '' })).sort((p, q) => p.ms - q.ms), df = new Map();
  for (const { g } of a) for (const w of g) df.set(w, (df.get(w) || 0) + 1);
  const idf = w => Math.log(1 + a.length / df.get(w));
  for (const o of a) o.n = Math.sqrt([...o.g].reduce((s, w) => s + idf(w) ** 2, 0)) || 1;
  const sim = (p, q) => { let s = 0, c = 0; const [m, l] = p.g.size < q.g.size ? [p, q] : [q, p]; for (const w of m.g) if (l.g.has(w)) { s += idf(w) ** 2; c++; } return c < 3 ? 0 : s / (p.n * q.n); };
  const G = [];
  for (const o of a) {
    let best = o.w ? G.find(c => c.w === o.w) : null, top = best ? 9 : 0;
    if (!best && !o.w && (o.x.k === 'tw' || o.x.k === 'en')) for (const c of G) {
      if (c.w || c.solo || o.ms - c.last > hours * 36e5) continue;
      const v = c.v.map(q => sim(o, q)).sort((p, q) => q - p), k = (v[0] + (v[1] ?? v[0])) / 2; // 跟組內最像的兩則平均，避免一個拉一個越串越遠
      if (k > top) { top = k; best = c; }
    }
    if (best && top >= T) { best.v.push(o); best.last = Math.max(best.last, o.ms); }
    else G.push({ v: [o], last: o.ms, w: o.w, solo: !(o.x.k === 'tw' || o.x.k === 'en') });
  }
  return G.map(({ v }) => {
    const s = [...v].sort((p, q) => rank(p.x.s) - rank(q.x.s) || q.ms - p.ms), { m: _, a0: __, ...r } = s[0].x;
    const rest = s.slice(1).sort((p, q) => q.ms - p.ms).map(({ x }) => { const { m, a0, ...y } = x; return y; });
    const all = v.map(o => o.x.at).sort();
    return rest.length ? { ...r, at0: r.at, at: all.at(-1), a0: all[0], m: rest } : r;
  }).sort((p, q) => q.at.localeCompare(p.at));
}

// ---------- 翻譯檢查：公司名、數字對不上就不用譯文 ----------
const NAME = { TSMC: '台積電', Nvidia: '輝達', Micron: '美光', CXMT: '長鑫', YMTC: '長江存儲', SMIC: '中芯', 'SK Hynix': '海力士', Samsung: '三星', Broadcom: '博通', Oracle: '甲骨文', Intel: '英特爾', AMD: '超微', ASML: '艾司摩爾', Foxconn: '鴻海', MediaTek: '聯發科', Huawei: '華為', Alibaba: '阿里巴巴', Tencent: '騰訊', Baidu: '百度', Microsoft: '微軟', Apple: '蘋果', Amazon: '亞馬遜', Tesla: '特斯拉', Taiwan: '台灣', China: '中國', Iran: '伊朗', Cuba: '古巴', Japan: '日本', Korea: '韓', Russia: '俄', Fed: '聯準會', 'Federal Reserve': '聯準會', Trump: '川普', Warsh: '' };
export function goodTranslation(en, zh) {
  if (!zh || !/[\u4e00-\u9fff]/.test(zh) || zh.length > en.length * 1.2 + 20) return false;
  const low = zh.toLowerCase().replace(/臺/g, '台');
  for (const [e, c] of Object.entries(NAME)) if (c && new RegExp(`\\b${e}\\b`).test(en) && !low.includes(c) && !low.includes(e.toLowerCase()) && !(c === '中國' && /中/.test(low)) && !(c === '台灣' && /台/.test(low)) && !(c === '日本' && /日/.test(low))) return false;
  if (/長江存儲/.test(zh) && !/YMTC|Yangtze Memory/i.test(en)) return false;
  if (/罷工/.test(zh) && !/union|worker|labor|labour|walkout/i.test(en)) return false; // strike 在這裡多半是空襲
  // 數字連單位一起核對：million＝百萬（或換成億、萬），billion＝十億（或億、兆），trillion＝兆
  const flat = s => s.replace(/(\d),(?=\d{3})/g, '$1'), Z = flat(zh);
  const has = (v, unit) => new RegExp(`(?<![\\d.])${String(+v.toFixed(6)).replace('.', '\\.')}(?:\\.0+)?(?![\\d]|\\.\\d)\\s*(?:${unit})`, 'i').test(Z);
  const F = flat(en);
  for (const m of F.matchAll(/(\d+(?:\.\d+)?)\s*-?\s*(million|billion|trillion|[MBT]\b)?/gi)) {
    const v = +m[1], u = (m[2] || '')[0]?.toLowerCase();
    const ok = u === 'm' ? has(v / 100, '億') || has(v * 100, '萬') || has(v, '百萬|million|M\\b') : u === 'b' ? has(v * 10, '億') || has(v / 1000, '兆') || has(v, '十億|billion|B\\b') : u === 't' ? has(v, '兆|trillion|T\\b') || has(v * 10000, '億') : (Number.isInteger(v) && v < 10 && F[m.index + m[1].length] !== '%') || has(v, '');
    if (!ok) return false;
  }
  return true;
}
export const polish = z => z.replace(/\s*[（(][A-Za-z][A-Za-z0-9 .&'’-]*[）)]/g, '').replace(/臺灣/g, '台灣').replace(/標準普爾/g, '標普').replace(/（CXMT）/g, '').replace(/美國國庫券|國庫券|美國國債|美國公債/g, '美債').replace(/霍爾木茲/g, '荷莫茲').replace(/Nvidia|NVIDIA|英偉達/g, '輝達').replace(/TSMC/g, '台積電').replace(/美聯儲|聯邦儲備委員會|聯邦儲備系統|Fed(?![a-z])/g, '聯準會').replace(/。$/, '').replace(/\s*([，。：；！？])\s*/g, '$1').replace(/([\u4e00-\u9fff]) (?=[\u4e00-\u9fff])/g, '$1').trim();
// 聯準會公告的標題固定，直接用中文
const fedDay = t => { const m = t.match(/(January|February|March|April|May|June|July|August|September|October|November|December)\s+(\d+(?:\s*[-–]\s*\d+)?)/); return m ? `（${'JanFebMarAprMayJunJulAugSepOctNovDec'.indexOf(m[1].slice(0, 3)) / 3 + 1}/${m[2].replace(/\s/g, '')}）` : ''; };
export const fedTitle = t => /Minutes of the Federal Open Market/i.test(t) ? `聯準會公布會議紀錄${fedDay(t)}` : /FOMC statement/i.test(t) ? '聯準會公布利率決議聲明' : /economic projections/i.test(t) ? '聯準會公布經濟預測和利率點陣圖' : /discount rate meetings/i.test(t) ? '聯準會公布貼現率會議紀錄' : '';

// ---------- 公司重大訊息：只看追蹤的股票和大型股，去掉例行公告 ----------
export const BIG = new Set('2330 2317 2454 2308 2382 3231 6669 2303 3711 2408 2344 2337 3037 8046 3189 3017 2383 3661 3443 2357 2376 2379 2345 3008 2327 2301 2412 3045 2881 2882 2891 2886 2603 1303 1301 1519 1513 5347 6488 5483 3105 8299 3324 3081 4979'.split(' '));
const NOTE = /營收|損益|自結|財務報告|法人說明會|投資計畫|合併|收購|股權|澄清|媒體報導|停工|火災|資安|駭客|訴訟|裁罰|庫藏股|現金增資|減資|私募|合資|擴產|建廠|資本支出|董事長|總經理|出口管制|違約|財測|處分/, DULL = /限制員工|使用權資產|背書保證|資金貸與|註銷|變更登記|名稱|廠務工程|公司債|股東常會|股東臨時會|除息|基準日|內部稽核|會計主管|發言人/;
export const keepNotice = (code, subj, tracked) => (BIG.has(code) || tracked.has(code)) && NOTE.test(subj) && !DULL.test(subj);


// ---------- 抓新聞、整理成一組一組 ----------
export const stamp = d => new Date(d.getTime() + 8 * 3600e3).toISOString().slice(0, 19) + '+08:00';
const ent = s => s.replace(/<!\[CDATA\[([\s\S]*?)\]\]>/g, '$1').replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/&quot;/g, '"').replace(/&apos;/g, "'").replace(/&#x([0-9a-f]+);/gi, (_, n) => String.fromCodePoint(parseInt(n, 16))).replace(/&#(\d+);/g, (_, n) => String.fromCodePoint(+n)).replace(/&nbsp;/g, ' ').replace(/&amp;/g, '&').replace(/<[^>]+>/g, '').replace(/\s+/g, ' ').trim();
const tag = (s, t) => { const m = s.match(new RegExp(`<${t}[^>]*>([\\s\\S]*?)</${t}>`)); return m ? ent(ent(m[1])) : ''; };
const when = (s, tz = '') => { s = s.replace(/^(\w{3}),(\d)/, '$1, $2'); if (/^\d{4}-\d\d-\d\d[T ]\d\d:\d\d:\d\d$/.test(s)) s = s.replace(' ', 'T') + (tz || '+08:00'); return new Date(s); };
// 去掉網址裡的追蹤碼（有的來源每次都給不同的，會害同一篇被當成新的）
const tidy = u => { const [a, h] = u.split('#'), [b, q = ''] = a.split('?'), k = q.split('&').filter(x => x && !/^(utm_\w+|fbclid|gclid)=/i.test(x)); return b + (k.length ? '?' + k.join('&') : '') + (h !== undefined ? '#' + h : ''); };
const NOTICE = '公開資訊觀測站';
export const SOURCES = [...new Set([...FEEDS.map(f => f[0]), NOTICE])];
const NOTICES = [['https://openapi.twse.com.tw/v1/opendata/t187ap04_L', '公司代號', '公司名稱', '發言日期', '發言時間', '主旨 '], ['https://www.tpex.org.tw/openapi/v1/mopsfin_t187ap04_O', 'SecuritiesCompanyCode', 'CompanyName', '發言日期', '發言時間', '主旨']];

// get(url, {json, gap, ms})：由呼叫的一方提供，各自決定逾時和重試
// old：上次的結果（可以是 promise）；names：股票簡稱，標題提到就加分；tracked：追蹤中的股票代號
// batch：同時抓幾個來源；until：翻譯做到什麼時候為止；jobs：同時翻譯幾則；fast：略過特別慢的
export async function collect({ get, old, names, tracked, batch = 6, maxTr = 45, maxChars = 4600, until = Infinity, jobs = 1, fast = false, log = () => {} }) {
  const notices = fast ? NOTICES.slice(0, 1) : NOTICES; // 櫃買中心那份常要 9 秒，當場抓時略過，由 GitHub 定時補
  const todo = [...FEEDS.map(f => f[2]), ...notices.map(n => n[0])], raw = {}, why = {};
  await Promise.all(Array.from({ length: batch }, async () => { for (let u; (u = todo.shift());) try { raw[u] = await get(u, { json: notices.some(n => n[0] === u) }); } catch (e) { why[u] = e.message; } }));
  const prev = await old || {}, cut = Date.now() - 72 * 36e5, seen = new Map(), same = new Set(), err = new Set(), stat = {};
  const add = x => { const k = x.s + '|' + x.t; if (seen.has(x.u) || same.has(k)) return false; seen.set(x.u, x); same.add(k); return true; };
  names ||= prev.nm || []; tracked ||= prev.tk || [];
  for (const { m = [], a0, at0, n, v, e, j, p, ...x } of prev.items || []) for (const y of [{ ...x, at: at0 || x.at }, ...m]) if (y.k && Date.parse(y.at) > cut) add({ ...y, u: tidy(y.u) });
  const had = seen.size, NM = names.length ? new RegExp(names.map(n => n.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')).join('|')) : null, trk = new Set(tracked);
  for (const [src, kind, url, o = {}] of FEEDS) {
    const c = stat[src] ||= [0, 0]; let n = 0;
    for (const m of (raw[url] || '').matchAll(/<(item|entry)[\s>]([\s\S]*?)<\/\1>/g)) {
      let t = tag(m[2], 'title'); const u = tidy(tag(m[2], 'link') || (m[2].match(/<link[^>]*href="([^"]+)/) || [])[1] || ''), d = when(tag(m[2], 'pubDate') || tag(m[2], 'dc:date') || tag(m[2], 'updated'), o.tz);
      if (!t || !/^https?:\/\//.test(u) || isNaN(d)) continue;
      let from = src; if (o.gn) { const i = t.lastIndexOf(' - '); from = tag(m[2], 'source') || t.slice(i + 3); if (i < 8 || !PUB.test(from)) continue; from = pub(from); t = t.slice(0, i).replace(/(\s*[|｜]\s*[^|｜]{1,10}){1,3}$/, '').replace(/\s*[-–]\s*[\u4e00-\u9fff]{2,6}$/, '').trim(); }
      n++; c[0]++;
      if (d > Date.now() + 36e5 || +d < cut || seen.has(u) || !keep(t, kind, o, NM)) continue;
      t = clean(t, o);
      const x = { t, s: from.slice(0, 12), u, at: stamp(d), k: kind };
      if (kind === 'tr') x.t = t.length > 230 ? t.slice(0, 230).replace(/\s+\S*$/, '') + '…' : t;
      if (src === '聯準會') { const z = fedTitle(t); if (z) x.z = z; }
      if (add(x)) c[1]++;
    }
    if (!n) { err.add(src); log(`✗ 新聞 ${src} ${url.slice(0, 60)} ${why[url] || '沒有讀到新聞'}`); }
  }
  // 公司重大訊息：證交所、櫃買中心每天公布的前一日清單
  for (const [url, c, n, d, t, j] of notices) {
    if (!Array.isArray(raw[url])) { err.add(NOTICE); log(`✗ 重大訊息 ${why[url] || '格式不對'}`); continue; }
    for (const r of raw[url]) {
      const cjk = s => String(s ?? '').replace(/[ \t\r\n]+/g, ' ').replace(/([\u4e00-\u9fff，。、：；（）]) (?=[\u4e00-\u9fff，。、：；（）])/g, '$1').trim(), subj = cjk(r[j] ?? r['主旨'] ?? r['主旨 ']), m = String(r[d]).match(/^(\d{3})(\d\d)(\d\d)$/), h = String(r[t]).padStart(6, '0');
      if (!m || !keepNotice(r[c], subj, trk)) continue;
      const at = `${+m[1] + 1911}-${m[2]}-${m[3]}T${h.slice(0, 2)}:${h.slice(2, 4)}:${h.slice(4)}+08:00`, u = `https://mops.twse.com.tw/mops/#/web/t05st01?co=${r[c]}&t=${m[2]}${m[3]}${h}`;
      if (Date.parse(at) > cut) add({ t: `${r[n].trim()}（${r[c]}）${subj.replace(/^(公告)?本公司|^公告/, '').slice(0, 60)}`, s: NOTICE, u, at, k: 'of', d: cjk(String(r['說明'] ?? '').replace(/\r?\n(?=\d+\.)/g, '¶').replace(/\r?\n/g, '')).replace(/¶/g, '\n').slice(0, 900) });
    }
  }
  // 英文標題機器翻譯；公司名或數字對不上就不用，保留英文
  const q = [...seen.values()].filter(x => (x.k === 'en' || x.k === 'tr' || x.s === '聯準會') && !x.z && !x.nz).sort((a, b) => b.at.localeCompare(a.at)).slice(0, maxTr);
  let chars = 0, ok = 0, bad = 0, stop = false;
  await Promise.all(Array.from({ length: jobs }, async () => {
    for (let x; !stop && Date.now() < until && (x = q.shift());) {
      if ((chars += x.t.length) > maxChars) { stop = true; break; }
      try {
        const j = await get(`https://api.mymemory.translated.net/get?q=${encodeURIComponent(x.t)}&langpair=en|zh-TW`, { json: 1, gap: 300, ms: 2500 });
        if (j.quotaFinished || +j.responseStatus !== 200) { log('翻譯額度用完，先放英文'); stop = true; break; }
        const z = polish(j.responseData?.translatedText || '');
        if (goodTranslation(x.t, z)) { x.z = z; ok++; } else { x.nz = 1; bad++; log(`不採用譯文：${x.t.slice(0, 80)} → ${z.slice(0, 60)}`); }
      } catch (e) { log('翻譯失敗 ' + e.message); stop = true; }
    }
  }));
  // 最多留 340 組：最新的 240 組都留；更早的只留總經、指標和權值股，這幾類才不會一下就被擠掉
  const items = group([...seen.values()], 0.26).map(x => ({ ...x, p: topics(x) })).filter((x, i) => i < 240 || /[MIW]/.test(x.p)).slice(0, 340)
    .map(x => ({ ...x, ...(x.m?.length > 40 ? { n: x.m.length, m: x.m.slice(0, 40) } : {}), ...scoreGroup(x) }));
  log('新聞 ' + Object.entries(stat).map(([k, v]) => `${k}${v[1]}/${v[0]}`).join('、') + `｜譯文採用${ok}、不採用${bad}｜新標題${seen.size - had}則，去重複後共${items.length}組${err.size ? '，沒連上：' + [...err].join('、') : ''}`);
  return { updated: stamp(new Date()), cAt: prev.cAt, src: SOURCES, err: [...err], nm: names, tk: [...tracked], items }; // cAt：Claude 上次評分的時間
}
