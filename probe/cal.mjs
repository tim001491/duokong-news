// 經濟日曆：抓一整個月，看欄位、日期和國家
import zlib from 'node:zlib';
import { collect, FEEDS } from '../scripts/news.mjs';
const UA = 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/130 Safari/537.36';
const H = { 'User-Agent': UA, Accept: 'application/json, text/plain, */*', Origin: 'https://www.nasdaq.com', Referer: 'https://www.nasdaq.com/', 'Accept-Language': 'en-US,en;q=0.9' };
const out = {}, zip = (n, o) => { const b = zlib.gzipSync(JSON.stringify(o)).toString('base64'); for (let i = 0; i < b.length; i += 6000) console.log(`Z|${n}|${b.slice(i, i + 6000)}`); };
const days = []; for (let d = Date.parse('2026-12-01'); d <= Date.parse('2027-01-20'); d += 864e5) days.push(new Date(d).toISOString().slice(0, 10));
const todo = [...days];
await Promise.all(Array.from({ length: 5 }, async () => { for (let d; (d = todo.shift());) { const t = Date.now(); try { const r = await fetch(`https://api.nasdaq.com/api/calendar/economicevents?date=${d}`, { headers: H, signal: AbortSignal.timeout(15000) }); const j = await r.json(); out[d] = (j.data?.rows || []).map(x => { const { description, ...y } = x; return y; }); console.log('C', d, r.status, Date.now() - t + 'ms', out[d].length); } catch (e) { console.log('C', d, '✗', e.message); } } }));
zip('cal', out);
const get = async (u, { json, ms = 15000, gap = 0 } = {}) => { if (gap) await new Promise(r => setTimeout(r, gap)); const r = await fetch(u, { headers: { 'User-Agent': UA, Accept: '*/*', 'Accept-Language': 'zh-TW,zh;q=0.9,en;q=0.8' }, signal: AbortSignal.timeout(ms) }); if (!r.ok) throw new Error('HTTP ' + r.status); return json ? r.json() : r.text(); };
const old = await get('https://raw.githubusercontent.com/tim001491/duokong-news/main/data/headlines.json', { json: 1 });
const t0 = Date.now(), r = await collect({ get, old, batch: 40, maxTr: 0, log: console.log });
console.log('collect', Date.now() - t0 + 'ms', r.items.length, '組', JSON.stringify(r).length, '字');
zip('news', r);
