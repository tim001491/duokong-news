import { quick, lacking } from './market.mjs';
import market from '../netlify/functions/market.mjs';
import news from '../netlify/functions/news.mjs';
import fs from 'node:fs';
const UA = 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/130 Safari/537.36';
const get = async (url, { json, big5, body, ms = 7000 } = {}) => { const r = await fetch(url, { method: body ? 'POST' : 'GET', body, signal: AbortSignal.timeout(ms), headers: { 'User-Agent': UA, Accept: '*/*', ...(body ? { 'Content-Type': 'application/x-www-form-urlencoded' } : {}) } }); if (!r.ok) throw new Error('HTTP ' + r.status); const s = new TextDecoder(big5 ? 'big5' : 'utf-8').decode(await r.arrayBuffer()); return json ? JSON.parse(s) : s; };
const full = JSON.parse(fs.readFileSync('data/market.json'));
const cut = (d, us, night) => { const c = structuredClone(full); for (const k in c.px) c.px[k] = c.px[k].filter(r => r[0] <= (/^\d|^TAIEX|^TPEX/.test(k) ? d : us)); for (const k of ['inst', 'oi', 'turn']) c[k] = c[k].filter(r => r[0] <= d); c.tmf = { day: [d], night: [night] }; return c; };
const cmp = (M, upto) => { let same = 0; const diff = []; for (const s in full.px) for (const [d, v] of full.px[s].filter(r => r[0] > '2026-12-15' && r[0] <= upto)) { const g = M.px[s]?.find(r => r[0] === d)?.[1]; if (g === v) same++; else diff.push(`${s} ${d} 應${v} 得${g}`); } for (const k of ['turn', 'inst', 'oi']) for (const r of full[k].filter(r => r[0] > '2026-12-15' && r[0] <= upto)) { const g = M[k].find(x => x[0] === r[0]); if (JSON.stringify(g) === JSON.stringify(r)) same++; else diff.push(`${k} ${r} 得${g}`); } if (JSON.stringify(M.tmf) !== JSON.stringify(full.tmf)) diff.push('tmf ' + JSON.stringify(M.tmf)); else same++; return `相同${same} 不同${diff.length} ${diff.filter(x => !/2026-12-29 應\S+ 得undefined/.test(x) || !/16:00/.test(globalThis.NM || '')).slice(0, 20).join('｜')}`; };
for (const [name, old, now] of [['停在前天，今早打開', cut('2026-12-28', '2026-12-28', '2026-12-29'), '2026-12-30T09:20'], ['停在前天，昨天16:00打開', cut('2026-12-28', '2026-12-28', '2026-12-29'), '2026-12-29T16:00'], ['都有', full, '2026-12-30T09:20']]) {
  globalThis.NM = name; const t = Date.now(), r = await quick({ get, old, now: Date.parse(now + ':00+08:00'), log: x => console.log('   ' + x) });
  console.log(`【${name}】${Date.now() - t}ms 缺${r.n}項 沒抓到[${r.err}]`, r.M ? cmp(r.M, '2026-12-29') : '沒有新的');
}
for (const [n, h] of [['行情', market], ['新聞', news]]) { const l = console.log; const t = Date.now(); console.log = () => {}; const r = await h(new Request('https://x.netlify.app/api/x')); console.log = l; const j = await r.json(); console.log(n, r.status, Date.now() - t + 'ms', j.same ? '沒有新的' : 'updated ' + j.updated, '沒連上', j.err, r.headers.get('netlify-cdn-cache-control')); }
