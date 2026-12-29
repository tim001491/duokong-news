// 測試用：看每個資料來源在 GitHub 環境抓不抓得到
const UA='Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/130 Safari/537.36';
const S=[
['twse_index','https://www.twse.com.tw/rwd/zh/TAIEX/MI_5MINS_HIST?date=20261201&response=json'],
['twse_all','https://www.twse.com.tw/rwd/zh/afterTrading/MI_INDEX?date=20261229&type=ALLBUT0999&response=json'],
['twse_inst','https://www.twse.com.tw/rwd/zh/fund/BFI82U?type=day&dayDate=20261229&response=json'],
['twse_margin','https://www.twse.com.tw/rwd/zh/marginTrading/MI_MARGN?date=20261229&selectType=MS&response=json'],
['tpex_otc','https://www.tpex.org.tw/www/zh-tw/afterTrading/otc?date=2026%2F12%2F29&type=EW&id=&response=json'],
['tpex_inx','https://www.tpex.org.tw/www/zh-tw/indexInfo/inx?date=2026%2F12%2F29&id=&response=json'],
['taifex_inst','https://www.taifex.com.tw/cht/3/futContractsDateDown','queryStartDate=2026/12/21&queryEndDate=2026/12/29&commodityId=TXF'],
['taifex_tmf','https://www.taifex.com.tw/cht/3/futDataDown','down_type=1&commodity_id=TMF&commodity_id2=&queryStartDate=2026/12/28&queryEndDate=2026/12/30'],
['yahoo_sox','https://query1.finance.yahoo.com/v8/finance/chart/%5ESOX?range=1mo&interval=1d'],
['fred','https://fred.stlouisfed.org/graph/fredgraph.csv?id=DGS10,NASDAQCOM,SP500,DCOILWTICO&cosd=2026-12-15'],
['nasdaq_sox','https://api.nasdaq.com/api/quote/SOX/historical?assetclass=index&fromdate=2026-12-15&limit=30&todate=2026-12-30'],
['nasdaq_mu','https://api.nasdaq.com/api/quote/MU/historical?assetclass=stocks&fromdate=2026-12-15&limit=30&todate=2026-12-30'],
['rss_cna','https://feeds.feedburner.com/rsscna/finance'],
['rss_ltn','https://news.ltn.com.tw/rss/business.xml'],
['rss_udn','https://money.udn.com/rssfeed/news/1001/5590?ch=money'],
['rss_yahoo','https://tw.stock.yahoo.com/rss?category=tw-market'],
['rss_cnbc','https://search.cnbc.com/rs/search/combinedcms/view.xml?partnerId=wrss01&id=20910258'],
];
const sleep=ms=>new Promise(r=>setTimeout(r,ms));
for(const[n,u,b]of S){
  try{
    const r=await fetch(u,{method:b?'POST':'GET',body:b,headers:{'User-Agent':UA,'Accept':'*/*','Accept-Language':'zh-TW,zh;q=0.9,en;q=0.8',...(b?{'Content-Type':'application/x-www-form-urlencoded'}:{})},signal:AbortSignal.timeout(30000)});
    const buf=Buffer.from(await r.arrayBuffer());let t=buf.toString('utf8');
    if(n.startsWith('taifex'))t=new TextDecoder('big5').decode(buf);
    console.log(`\n##### ${n} HTTP ${r.status} ${r.headers.get('content-type')} ${buf.length} bytes`);
    console.log(t.slice(0,n==='twse_all'?1800:1100));
    if(n==='twse_all'){try{const j=JSON.parse(t);console.log('TABLES',(j.tables||[]).map(x=>`${x.title}|${(x.fields||[]).join(',')}|${(x.data||[]).length}`).join('\n'));const m=j.tables.at(-1);console.log('2330',JSON.stringify(m.data.find(r=>r[0]==='2330')))}catch(e){console.log('parse',e.message)}}
    if(n==='tpex_otc'){try{const j=JSON.parse(t);const m=j.tables?.[0];console.log('OTC',m?.title,m?.date,JSON.stringify(m?.fields),JSON.stringify(m?.data?.find(r=>r[0]==='6488')))}catch(e){console.log('parse',e.message)}}
  }catch(e){console.log(`\n##### ${n} FAIL ${e.message} ${e.cause?.code||''}`)}
  await sleep(3500);
}
