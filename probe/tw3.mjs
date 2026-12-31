import zlib from 'node:zlib';
const UA = 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/130 Safari/537.36';
const zip = (n, o) => { const b = zlib.gzipSync(JSON.stringify(o)).toString('base64'); for (let i = 0; i < b.length; i += 6000) console.log(`Z|${n}|${b.slice(i, i + 6000)}`); };
const out = {};
for (const [k, u] of [['a', 'https://www.stat.gov.tw/News_NoticeCalendar.aspx?n=3717&Dept=4527'], ['b', 'https://www.stat.gov.tw/News_NoticeCalendar.aspx?n=3717'], ['c', 'https://www.stat.gov.tw/News_NoticeCalendar.aspx?n=3718']]) try { const r = await fetch(u, { headers: { 'User-Agent': UA, 'Accept-Language': 'zh-TW,zh;q=0.9' }, signal: AbortSignal.timeout(25000) }), b = await r.text(); console.log('T', r.status, b.length, u); out[k] = b; } catch (e) { console.log('✗', k, e.message); }
zip('tw3', out);
