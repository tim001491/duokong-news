// 統計資訊網：各指標頁面和速報
import zlib from 'node:zlib';
const UA = 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/130 Safari/537.36';
const zip = (n, o) => { const b = zlib.gzipSync(JSON.stringify(o)).toString('base64'); for (let i = 0; i < b.length; i += 6000) console.log(`Z|${n}|${b.slice(i, i + 6000)}`); };
const get = async u => { const t = Date.now(), r = await fetch(u, { headers: { 'User-Agent': UA, 'Accept-Language': 'zh-TW,zh;q=0.9' }, signal: AbortSignal.timeout(25000) }); const b = await r.text(); console.log('T', r.status, Date.now() - t + 'ms', b.length, u); return b; };
const out = {};
const P = { 1: 3580, 2: 3581, 3: 3582, 5: 3585, 6: 3584, 7: 3586, 8: 3587, 10: 3589, 11: 3590 };
await Promise.all(Object.entries(P).map(async ([k, n]) => { try { const b = await get(`https://www.stat.gov.tw/Point.aspx?sid=t.${k}&n=${n}&sms=11480`); const m = b.match(/id="ContentPlaceHolder1_hidChartData" value="([^"]*)"/), o = m ? JSON.parse(m[1].replace(/&quot;/g, '"').replace(/&amp;/g, '&')) : []; out[k] = { chart: o.map(x => ({ ...x, data: x.data.slice(0, 16) })), hid: [...b.matchAll(/<input type="hidden" name="[^"]*" id="([^"]*)" value="([^"]*)"/g)].filter(x => !/VIEWSTATE|EVENT|hidChartData/.test(x[1])).map(x => [x[1], x[2].slice(0, 1500)]), n: b.length }; } catch (e) { console.log('✗', k, e.message); } }));
for (const [k, u] of [['quick', 'https://www.stat.gov.tw/cp.aspx?n=3851'], ['when', 'https://www.stat.gov.tw/News_NoticeCalendar.aspx?n=3717&Dept=4527'], ['news', 'https://www.stat.gov.tw/News.aspx?n=3703&sms=10980']]) try { out[k] = (await get(u)).replace(/<script[\s\S]*?<\/script>|<style[\s\S]*?<\/style>/gi, '').slice(0, 200000); } catch (e) { console.log('✗', k, e.message); }
zip('tw2', out);
