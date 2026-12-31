const UA = 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/130 Safari/537.36';
const H = { 'User-Agent': UA, Accept: 'application/json, text/plain, */*', 'Accept-Language': 'en-US,en;q=0.9', Origin: 'https://www.nasdaq.com', Referer: 'https://www.nasdaq.com/' };
const one = async (u, h = H) => { const t = Date.now(); try { const r = await fetch(u, { headers: h, signal: AbortSignal.timeout(12000) }), j = await r.json(); return `${r.status} ${Date.now() - t}ms ${j.data ? j.data.rows.length + '列' : '查無'} 快取${r.headers.get('x-cache') || r.headers.get('age') || r.headers.get('cf-cache-status') || '-'} ${r.headers.get('cache-control') || ''}`; } catch (e) { return '✗ ' + e.message; } };
const B = 'https://api.nasdaq.com/api/calendar/economicevents?date=';
for (const d of ['2027-01-01', '2027-01-22', '2026-12-31', '2027-01-05']) {
  console.log('Y', d, '一般', await one(B + d)); console.log('Y', d, '加亂數', await one(B + d + '&_=' + Date.now())); console.log('Y', d, '再一次', await one(B + d + '&r=' + Math.random()));
}
await new Promise(r => setTimeout(r, 20000));
for (let i = 0; i < 6; i++) { console.log('Y 隔20秒 2027-01-01', await one(B + '2027-01-01&z=' + Math.random())); await new Promise(r => setTimeout(r, 3000)); }
