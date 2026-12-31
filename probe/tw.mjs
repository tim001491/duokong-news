// 台灣官方統計：哪些網頁或資料抓得到
import zlib from 'node:zlib';
const UA = 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/130 Safari/537.36';
const zip = (n, o) => { const b = zlib.gzipSync(JSON.stringify(o)).toString('base64'); for (let i = 0; i < b.length; i += 6000) console.log(`Z|${n}|${b.slice(i, i + 6000)}`); };
const U = {
  stat: 'https://www.stat.gov.tw/', statpt: 'https://www.stat.gov.tw/Point.aspx?sid=t.2&n=3581&sms=11480', dgbas: 'https://www.dgbas.gov.tw/',
  moea: 'https://www.moea.gov.tw/MNS/dos/home/Home.aspx', moea2: 'https://www.moea.gov.tw/Mns/dos/content/Content.aspx?menu_id=6830', moeaExp: 'https://www.moea.gov.tw/MNS/populace/news/NewsList.aspx?kind=1&menu_id=40',
  mof: 'https://www.mof.gov.tw/', mofst: 'https://service.mof.gov.tw/public/Data/statistic/trade/news/11511/', 
  cbc: 'https://www.cbc.gov.tw/tw/mp-1.html', cbcRate: 'https://www.cbc.gov.tw/tw/lp-640-1.html', cbcrss: 'https://www.cbc.gov.tw/tw/rss-302-1.xml',
  ndc: 'https://www.ndc.gov.tw/', ndcidx: 'https://index.ndc.gov.tw/n/zh_tw', ndcapi: 'https://index.ndc.gov.tw/n/json/data/eco/indicators',
  gov6099: 'https://data.gov.tw/api/v2/rest/dataset/6099', govsearch: 'https://data.gov.tw/api/front/dataset/list?q=%E5%A4%96%E9%8A%B7%E8%A8%82%E5%96%AE',
  ey: 'https://www.ey.gov.tw/', cier: 'https://www.cier.edu.tw/', cierrss: 'https://www.cier.edu.tw/feed/',
  fx: 'https://calendar-api.fxstreet.com/en/api/v1/eventDates/2026-12-15T00:00:00Z/2026-12-31T00:00:00Z?&volatilities=NONE&volatilities=LOW&volatilities=MEDIUM&volatilities=HIGH&countries=TW',
  cny1: 'https://api.cnyes.com/media/api/v1/newslist/category/tw_macro?limit=30', cny2: 'https://api.cnyes.com/media/api/v1/newslist/category/wd_macro?limit=30',
  dgcpi: 'https://nstatdb.dgbas.gov.tw/dgbasAll/webMain.aspx?sdmx/a030101015/1...M.&startTime=2025-10&endTime=2026-12',
  dglist: 'https://nstatdb.dgbas.gov.tw/dgbasall/webMain.aspx?k=dgmain',
};
const out = {};
await Promise.all(Object.entries(U).map(async ([k, u]) => { const t = Date.now(); try { const r = await fetch(u, { redirect: 'follow', headers: { 'User-Agent': UA, Accept: '*/*', 'Accept-Language': 'zh-TW,zh;q=0.9', ...(k === 'fx' ? { Origin: 'https://www.fxstreet.com', Referer: 'https://www.fxstreet.com/' } : {}) }, signal: AbortSignal.timeout(20000) }); const b = await r.text(); out[k] = b.slice(0, 400000); console.log('T', k, r.status, Date.now() - t + 'ms', b.length, r.url.slice(0, 120)); } catch (e) { console.log('T', k, '✗', e.message); } }));
for (const k in out) out[k] = out[k].replace(/<script[\s\S]*?<\/script>|<style[\s\S]*?<\/style>/gi, '').slice(0, 260000);
zip('tw', out);
