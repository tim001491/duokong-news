import zlib from 'node:zlib';
import { macro } from '../scripts/macro.mjs';
const UA = 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/130 Safari/537.36';
const get = async (u, { json, us } = {}) => { const r = await fetch(u, { headers: { 'User-Agent': UA, Accept: '*/*', 'Accept-Language': 'zh-TW,zh;q=0.9,en;q=0.8', ...(us ? { Origin: 'https://www.nasdaq.com', Referer: 'https://www.nasdaq.com/' } : {}) }, signal: AbortSignal.timeout(30000) }); if (!r.ok) throw new Error('HTTP ' + r.status); return json ? r.json() : r.text(); };
let t = Date.now(); const a = await macro({ get, log: console.log }); console.log('R 第一次', Date.now() - t + 'ms', a.now.length, a.next.length, JSON.stringify(a.err));
t = Date.now(); const b = await macro({ get, old: a, log: console.log }); console.log('R 第二次', Date.now() - t + 'ms', b.now.length, b.next.length, JSON.stringify(b.err), JSON.stringify(b.now) === JSON.stringify(a.now), JSON.stringify(b.next) === JSON.stringify(a.next));
t = Date.now(); const c = await macro({ get, old: a, back: 0, ahead: 1, tw: false, log: console.log }); console.log('R 當場抓', Date.now() - t + 'ms', c.now.length, c.next.length, JSON.stringify(c.err), JSON.stringify(c.next) === JSON.stringify(a.next));
const z = zlib.gzipSync(JSON.stringify(a)).toString('base64'); for (let i = 0; i < z.length; i += 6000) console.log(`Z|mac|${z.slice(i, i + 6000)}`);
