// 測試用：看每個新聞來源在 GitHub 環境抓不抓得到
const UA='Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/130 Safari/537.36';
const S=`鉅亨tw https://news.cnyes.com/rss/v1/news/category/tw_stock
鉅亨wd https://news.cnyes.com/rss/v1/news/category/wd_stock
鉅亨頭條 https://news.cnyes.com/rss/v1/news/category/headline
鉅亨api台股 https://api.cnyes.com/media/api/v1/newslist/category/tw_stock?limit=30
鉅亨api國際 https://api.cnyes.com/media/api/v1/newslist/category/wd_stock?limit=30
聯合產經 https://udn.com/rssfeed/news/2/6644?ch=news
聯合股市 https://udn.com/rssfeed/news/2/6645?ch=news
經濟產業 https://money.udn.com/rssfeed/news/1001/5591?ch=money
經濟兩岸 https://money.udn.com/rssfeed/news/1001/5589?ch=money
工商1 https://www.ctee.com.tw/rss_web/livenews/ctee
工商2 https://www.ctee.com.tw/feed
工商3 https://www.ctee.com.tw/rss_web/livenews/stock
中時1 https://www.chinatimes.com/rss/realtimenews-finance.xml
中時2 https://www.chinatimes.com/rss/realtimenews.xml
中天1 https://ctinews.com/rss
中天2 https://ctinews.com/feed
中天3 https://ctinews.com/rss.xml
今周刊1 https://www.businesstoday.com.tw/rss
今周刊2 https://www.businesstoday.com.tw/feed
理財周刊1 https://www.moneyweekly.com.tw/rss
理財周刊2 https://www.moneyweekly.com.tw/feed
科技新報 https://technews.tw/feed/
財經新報 https://finance.technews.tw/feed/
MoneyDJ https://www.moneydj.com/KMDJ/RssCenter.aspx?svc=NR&fno=1&arg=MB010000
ETtoday https://feeds.feedburner.com/ettoday/finance
Newtalk https://newtalk.tw/rss/category/8
數位時代 https://www.bnext.com.tw/rss
壹蘋 https://news.nextapple.com/rss
DIGITIMES https://www.digitimes.com.tw/tech/rss/xml/xmlrss_10_0.xml
FTNN https://www.ftnn.com.tw/feed
中央社國際 https://feeds.feedburner.com/rsscna/intworld
中央社兩岸 https://feeds.feedburner.com/rsscna/mainland
中央社科技 https://feeds.feedburner.com/rsscna/technology
重大訊息上市 https://openapi.twse.com.tw/v1/opendata/t187ap04_L
重大訊息上櫃 https://www.tpex.org.tw/openapi/v1/mopsfin_t187ap04_O
證交所新聞 https://openapi.twse.com.tw/v1/news/newsList
Fed https://www.federalreserve.gov/feeds/press_monetary.xml
英為hk股 https://hk.investing.com/rss/news_25.rss
英為hk全 https://hk.investing.com/rss/news.rss
英為hk經濟 https://hk.investing.com/rss/news_14.rss
英為cn https://cn.investing.com/rss/news_25.rss
紐時中文 https://cn.nytimes.com/rss/zh-hant/
CNBC頭條 https://search.cnbc.com/rs/search/combinedcms/view.xml?partnerId=wrss01&id=100003114
CNBC科技 https://search.cnbc.com/rs/search/combinedcms/view.xml?partnerId=wrss01&id=19854910
CNBC金融 https://search.cnbc.com/rs/search/combinedcms/view.xml?partnerId=wrss01&id=10000664
半島 https://www.aljazeera.com/xml/rss/all.xml
美聯社1 https://apnews.com/hub/financial-markets?output=rss
美聯社2 https://apnews.com/business.rss
StockTitan https://www.stocktitan.net/rss
亞洲時報 https://asiatimes.com/feed/
PBS https://www.pbs.org/newshour/feeds/rss/economy
彭博市場 https://feeds.bloomberg.com/markets/news.rss
彭博科技 https://feeds.bloomberg.com/technology/news.rss
WSJ市場 https://feeds.content.dowjones.io/public/rss/RSSMarketsMain
MarketWatch https://feeds.content.dowjones.io/public/rss/mw_topstories
日經亞洲 https://asia.nikkei.com/rss/feed/nar
川普貼文 https://www.trumpstruth.org/feed`.split('\n').map(l=>l.split(' '));
const cd=s=>s.replace(/<!\[CDATA\[([\s\S]*?)\]\]>/g,'$1').replace(/<[^>]+>/g,'').replace(/\s+/g,' ').trim();
async function one([n,u]){
  try{
    const r=await fetch(u,{headers:{'User-Agent':UA,'Accept':'application/rss+xml,application/xml,text/xml,application/json,*/*','Accept-Language':'zh-TW,zh;q=0.9,en;q=0.7'},signal:AbortSignal.timeout(20000)});
    const t=await r.text(),ty=r.headers.get('content-type')||'';let a=[];
    if(/json/.test(ty)||/^\s*[\[{]/.test(t)){try{const j=JSON.parse(t),L=Array.isArray(j)?j:j.items?.data||j.data||[];a=L.map(x=>JSON.stringify(x).slice(0,330))}catch{}}
    else a=[...t.matchAll(/<(item|entry)[\s>]([\s\S]*?)<\/\1>/g)].map(m=>{const g=k=>cd((m[2].match(new RegExp(`<${k}[^>]*>([\\s\\S]*?)</${k}>`))||[])[1]||'');return `${g('pubDate')||g('published')||g('dc:date')||g('updated')} | ${g('title').slice(0,90)} | ${(g('link')||(m[2].match(/<link[^>]*href="([^"]+)/)||[])[1]||'').slice(0,90)}`});
    console.log(`\n### ${n} HTTP ${r.status} ${ty.slice(0,40)} ${t.length} 則數=${a.length}`);a.slice(0,3).forEach(x=>console.log('  ',x));if(!a.length)console.log('   內容開頭:',t.slice(0,140).replace(/\s+/g,' '));
  }catch(e){console.log(`\n### ${n} 失敗 ${e.name} ${e.message} ${e.cause?.code||''}`)}
}
for(let i=0;i<S.length;i+=6)await Promise.all(S.slice(i,i+6).map(one));
