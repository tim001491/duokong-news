// 臨時檢查用：看 Netlify 的機器連不連得到各資料來源。測完就刪
const UA = 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/130 Safari/537.36';
const L = {
  證交所公告: ['https://openapi.twse.com.tw/v1/opendata/t187ap04_L'],
  櫃買公告: ['https://www.tpex.org.tw/openapi/v1/mopsfin_t187ap04_O'],
  證交所指數: ['https://www.twse.com.tw/rwd/zh/afterTrading/FMTQIK?date=20261201&response=json'],
  證交所法人: ['https://www.twse.com.tw/rwd/zh/fund/BFI82U?type=day&dayDate=20261229&response=json'],
  證交所個股: ['https://www.twse.com.tw/rwd/zh/afterTrading/STOCK_DAY_ALL?response=json'],
  證交所融資: ['https://www.twse.com.tw/rwd/zh/marginTrading/MI_MARGN?date=20261229&selectType=MS&response=json'],
  櫃買指數: ['https://www.tpex.org.tw/www/zh-tw/indexInfo/inx?date=2026%2F12%2F01&id=&response=json'],
  櫃買個股: ['https://www.tpex.org.tw/www/zh-tw/afterTrading/otc?date=2026%2F12%2F29&type=EW&id=&response=json'],
  期交所法人: ['https://www.taifex.com.tw/cht/3/futContractsDateDown', 'queryStartDate=2026/12/15&queryEndDate=2026/12/29&commodityId=TXF'],
  期交所微台: ['https://www.taifex.com.tw/cht/3/futDataDown', 'down_type=1&commodity_id=TMF&commodity_id2=&queryStartDate=2026/12/24&queryEndDate=2026/12/30'],
  雅虎多檔: ['https://query1.finance.yahoo.com/v8/finance/spark?symbols=NVDA,MU,%5ESOX,%5EGSPC,%5ETNX,2330.TW&range=5d&interval=1d'],
  雅虎單檔: ['https://query1.finance.yahoo.com/v8/finance/chart/%5ESOX?range=5d&interval=1d'],
};
export default async () => {
  const out = {};
  await Promise.all(Object.entries(L).map(async ([k, [u, body]]) => {
    const t = Date.now();
    try {
      const r = await fetch(u, { method: body ? 'POST' : 'GET', body, signal: AbortSignal.timeout(8500), headers: { 'User-Agent': UA, Accept: '*/*', 'Accept-Language': 'zh-TW,zh;q=0.9', ...(body ? { 'Content-Type': 'application/x-www-form-urlencoded' } : {}) } });
      const b = await r.arrayBuffer();
      out[k] = `${r.status} ${Date.now() - t}ms ${Math.round(b.byteLength / 1024)}KB ${new TextDecoder(body ? 'big5' : 'utf-8').decode(b).replace(/\s+/g, ' ').slice(0, 110)}`;
    } catch (e) { out[k] = `✗ ${Date.now() - t}ms ${e.name} ${e.cause?.code || e.message}`; }
  }));
  return new Response(JSON.stringify(out, null, 1), { headers: { 'Content-Type': 'application/json; charset=utf-8', 'Cache-Control': 'no-store' } });
};
export const config = { path: '/api/probe' };
