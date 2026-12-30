// 蒐集 2026 年各月份的舊標題，用網站同一套篩選
import fs from 'node:fs';
import { keep, clean } from '../scripts/news.mjs';
const UA = 'Mozilla/5.0 (X11; Linux x86_64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/143.0 Safari/537.36', sleep = ms => new Promise(r => setTimeout(r, ms));
async function get(u, json) { for (let i = 0; ; i++) try { const r = await fetch(u, { headers: { 'User-Agent': UA, 'Accept-Language': 'zh-TW,zh;q=0.9' }, signal: AbortSignal.timeout(15000) }); if (!r.ok) throw new Error('HTTP ' + r.status); return json ? await r.json() : await r.text(); } catch (e) { if (i >= 2) throw e; await sleep(1500 * (i + 1)); } }
const ent = s => s.replace(/<!\[CDATA\[([\s\S]*?)\]\]>/g, '$1').replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/&quot;/g, '"').replace(/&apos;|&#39;/g, "'").replace(/&nbsp;/g, ' ').replace(/&amp;/g, '&').replace(/\s+/g, ' ').trim();
let seed = 7; const rnd = () => (seed = (seed * 1103515245 + 12345) % 2147483648) / 2147483648, shuf = a => { for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(rnd() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; } return a; };
const pool = { cn: new Map(), gz: new Map(), en: new Map() }, stat = {}, bad = {};
const add = (p, t, s, k, o, d) => { const c = stat[s] ||= [0, 0]; c[0]++; t = clean(ent(t)); if (t.length < 8 || !keep(t, k, o, null)) return; c[1]++; const key = t.replace(/[^\u4e00-\u9fffa-z0-9]/gi, ''); if (!pool[p].has(key)) pool[p].set(key, { t, s, k, d }); };
const D0 = Date.parse('2026-02-01T00:00:00+08:00'), D1 = Date.parse('2026-12-27T00:00:00+08:00'), day = 864e5, ds = t => new Date(t + 8 * 36e5).toISOString().slice(0, 10);
const run = async (jobs, n, gap) => { await Promise.all(Array.from({ length: n }, async () => { for (let j; (j = jobs.shift());) { try { await j(); } catch (e) { const k = String(e.message).slice(0, 60); bad[k] = (bad[k] || 0) + 1; } await sleep(gap); } })); };
const A = [];
for (let t = D0; t < D1; t += day) for (const c of ['tw_stock', 'wd_stock']) A.push(async () => { const pg = 1 + Math.floor(rnd() * 2), j = await get(`https://api.cnyes.com/media/api/v1/newslist/category/${c}?startAt=${t / 1e3}&endAt=${(t + day) / 1e3 - 1}&limit=30&page=${pg}`, 1); for (const x of j.items?.data || []) add('cn', x.title, '鉅亨' + c, 'tw', c === 'wd_stock' ? { min: 3 } : {}, ds(t)); });
const G = [], SITES = [['money.udn.com', {}], ['ctee.com.tw', {}], ['cna.com.tw', {}], ['ec.ltn.com.tw', {}], ['moneydj.com', {}], ['technews.tw', { min: 3 }], ['digitimes.com.tw', { min: 3 }], ['finance.ettoday.net', { min: 3 }], ['hk.investing.com', {}], ['cn.nytimes.com', { min: 3 }], ['tw.stock.yahoo.com', {}]], EN = ['cnbc.com', 'bloomberg.com', 'wsj.com'];
const rss = async (site, a, b, hl) => { const x = await get(`https://news.google.com/rss/search?q=${encodeURIComponent(`site:${site} after:${ds(a)} before:${ds(b)}`)}&${hl}`); return [...x.matchAll(/<item>[\s\S]*?<title>([\s\S]*?)<\/title>/g)].map(m => ent(m[1]).replace(/\s+-\s+[^-]{2,40}$/, '')); };
for (const [s, o] of SITES) for (let i = 0; i < 10; i++) { const a = D0 + Math.floor(rnd() * ((D1 - D0) / day - 2)) * day; G.push(async () => { for (const t of await rss(s, a, a + 2 * day, 'hl=zh-TW&gl=TW&ceid=TW:zh-Hant')) add('gz', t, s, 'tw', o, ds(a)); }); }
for (const s of EN) for (let i = 0; i < 12; i++) { const a = D0 + Math.floor(rnd() * ((D1 - D0) / day - 2)) * day; G.push(async () => { for (const t of await rss(s, a, a + 2 * day, 'hl=en-US&gl=US&ceid=US:en')) add('en', t, s, 'en', {}, ds(a)); }); }
await Promise.all([run(A, 6, 150), run(shuf(G), 3, 500)]);
const N = { cn: 3000, gz: 3600, en: 900 }, all = []; for (const k in pool) { const v = shuf([...pool[k].values()]); console.log(k, '共', v.length, '取', Math.min(N[k], v.length)); all.push(...v.slice(0, N[k])); }
shuf(all); fs.writeFileSync('titles.json', JSON.stringify(all)); console.log('全部', all.length, JSON.stringify(stat), JSON.stringify(bad));
all.slice(0, 700).forEach((x, i) => console.log(`T|${i}|${x.t}`));
