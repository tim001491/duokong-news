// 測試用：把候選來源的標題全部列出來，並測試 GitHub Models 能不能翻譯
const UA='Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/130 Safari/537.36';
const S=`中央社 https://feeds.feedburner.com/rsscna/finance
中央社國 https://feeds.feedburner.com/rsscna/intworld
中央社兩 https://feeds.feedburner.com/rsscna/mainland
中央社科 https://feeds.feedburner.com/rsscna/technology
自由財經 https://news.ltn.com.tw/rss/business.xml
經濟日報0 https://money.udn.com/rssfeed/news/1001/5590?ch=money
經濟日報8 https://money.udn.com/rssfeed/news/1001/5588?ch=money
經濟日報1 https://money.udn.com/rssfeed/news/1001/5591?ch=money
經濟日報9 https://money.udn.com/rssfeed/news/1001/5589?ch=money
鉅亨台 https://news.cnyes.com/rss/v1/news/category/tw_stock
鉅亨國 https://news.cnyes.com/rss/v1/news/category/wd_stock
工商 https://www.ctee.com.tw/rss_web/livenews/ctee
工商股 https://www.ctee.com.tw/rss_web/livenews/stock
科技新報 https://technews.tw/feed/
財經新報 https://finance.technews.tw/feed/
MoneyDJ https://www.moneydj.com/KMDJ/RssCenter.aspx?svc=NR&fno=1&arg=MB010000
ETtoday https://feeds.feedburner.com/ettoday/finance
DIGITIMES https://www.digitimes.com.tw/tech/rss/xml/xmlrss_10_0.xml
Yahoo台 https://tw.stock.yahoo.com/rss?category=tw-market
Yahoo國 https://tw.stock.yahoo.com/rss?category=intl-markets
英為股 https://hk.investing.com/rss/news_25.rss
英為經 https://hk.investing.com/rss/news_14.rss
英為商品 https://hk.investing.com/rss/news_11.rss
紐時中文 https://cn.nytimes.com/rss/zh-hant/
CNBC頭 https://search.cnbc.com/rs/search/combinedcms/view.xml?partnerId=wrss01&id=100003114
CNBC科 https://search.cnbc.com/rs/search/combinedcms/view.xml?partnerId=wrss01&id=19854910
CNBC金 https://search.cnbc.com/rs/search/combinedcms/view.xml?partnerId=wrss01&id=10000664
彭博市 https://feeds.bloomberg.com/markets/news.rss
彭博科 https://feeds.bloomberg.com/technology/news.rss
WSJ https://feeds.content.dowjones.io/public/rss/RSSMarketsMain
半島 https://www.aljazeera.com/xml/rss/all.xml
StockTitan https://www.stocktitan.net/rss
川普 https://www.trumpstruth.org/feed`.split('\n').map(l=>l.split(' '));
const cd=s=>s.replace(/<!\[CDATA\[([\s\S]*?)\]\]>/g,'$1').replace(/<[^>]+>/g,'').replace(/\s+/g,' ').trim();
const get=async u=>{const r=await fetch(u,{headers:{'User-Agent':UA,'Accept':'*/*','Accept-Language':'zh-TW,zh;q=0.9,en;q=0.7'},signal:AbortSignal.timeout(20000)});return r.text()};
await Promise.all(S.map(async([n,u])=>{try{const t=await get(u);for(const m of t.matchAll(/<(item|entry)[\s>]([\s\S]*?)<\/\1>/g)){const g=k=>cd((m[2].match(new RegExp(`<${k}[^>]*>([\\s\\S]*?)</${k}>`))||[])[1]||'');console.log('@@'+JSON.stringify([n,g('pubDate'),g('title').slice(0,220),g('link').slice(0,140),n==='川普'?g('description').slice(0,260):'']))}}catch(e){console.log('失敗',n,e.message)}}));
for(const[n,u]of[['市','https://openapi.twse.com.tw/v1/opendata/t187ap04_L'],['櫃','https://www.tpex.org.tw/openapi/v1/mopsfin_t187ap04_O']]){const j=JSON.parse(await get(u));for(const x of j)console.log('##'+JSON.stringify([n,x['發言日期'],x['發言時間'],x['公司代號']||x.SecuritiesCompanyCode,x['公司名稱']||x.CompanyName,(x['主旨 ']||x['主旨']||'').replace(/\s+/g,'').slice(0,120),x['符合條款']]))}
// GitHub Models
const H={Authorization:'Bearer '+process.env.GITHUB_TOKEN,'Content-Type':'application/json',Accept:'application/json'};
try{const r=await fetch('https://models.github.ai/catalog/models',{headers:H,signal:AbortSignal.timeout(20000)});const t=await r.text();console.log('MODELS HTTP',r.status,t.length);try{console.log(JSON.parse(t).map(m=>`${m.id}(${m.rate_limit_tier||''})`).join(' '))}catch{console.log(t.slice(0,300))}}catch(e){console.log('MODELS 失敗',e.message)}
for(const model of['openai/gpt-4o-mini','openai/gpt-4.1-mini','openai/gpt-4.1'])try{const t0=Date.now();const r=await fetch('https://models.github.ai/inference/chat/completions',{method:'POST',headers:H,signal:AbortSignal.timeout(60000),body:JSON.stringify({model,temperature:0,messages:[{role:'system',content:'把英文財經新聞標題翻成繁體中文（台灣用語）。只回 JSON 陣列，順序相同，不要加任何說明。'},{role:'user',content:JSON.stringify(['Asian Equities Poised to Drop, Treasuries Decline: Markets Wrap','Google says attacker stole code of Gemini AI models in cyber breach','House Democrats call Musk, Amodei, Altman, Zuckerberg to testify in February','The Federal Reserve is the most dangerous enemy of the U.S., Trump says, calling for lower rates'])}]})});console.log('CHAT',model,r.status,Date.now()-t0+'ms',(await r.text()).slice(0,900))}catch(e){console.log('CHAT',model,'失敗',e.message)}
