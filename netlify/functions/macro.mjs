// 打開網頁時補抓剛公布的經濟指標：/api/macro
// 以 GitHub 上最近一次的結果為底，只抓前後三天的日曆。台灣的指標一個月才變一次，由 GitHub 定時抓。結果保留 5 分鐘
import { macro } from '../../scripts/macro.mjs';

const RAW = 'https://raw.githubusercontent.com/tim001491/duokong-news/main/data/macro.json';
const UA = 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/130 Safari/537.36';
const get = async (url, { json, us, ms = 5000 } = {}) => {
  const r = await fetch(url, { signal: AbortSignal.timeout(ms), headers: { 'User-Agent': UA, Accept: 'application/json, text/plain, */*', 'Accept-Language': 'en-US,en;q=0.9', ...(us ? { Origin: 'https://www.nasdaq.com', Referer: 'https://www.nasdaq.com/' } : {}) } });
  if (!r.ok) throw new Error('HTTP ' + r.status);
  return json ? r.json() : r.text();
};

export default async req => {
  const t0 = Date.now(), old = await get(RAW, { json: 1, ms: 2500 }).catch(() => get(new URL('/data/macro.json', req.url), { json: 1, ms: 1000 })).catch(() => null);
  const r = old?.now?.length ? await macro({ get, old, back: 0, ahead: 1, tw: false, log: console.log }) : null, bad = !r || r.err.length > 0;
  // 自我檢查 /api/macro?v=check：只回摘要
  const check = new URL(req.url).searchParams.get('v') === 'check';
  const out = check ? { updated: r?.updated, base: old?.updated, ms: Date.now() - t0, err: r?.err, n: r?.now.length, latest: r?.now.slice(0, 6).map(x => `${x.t.slice(5, 16)} ${x.c}${x.n} ${x.a}`), next: r?.next.slice(0, 4).map(x => `${x.t.slice(5, 16)} ${x.c}${x.n}`) } : bad ? { same: 1, err: r?.err || ['沒有資料'] } : { ...r, live: 1, ms: Date.now() - t0 };
  return new Response(JSON.stringify(out), { headers: {
    'Content-Type': 'application/json; charset=utf-8', 'Cache-Control': 'public, max-age=0, must-revalidate',
    'Netlify-CDN-Cache-Control': `public, durable, max-age=${bad ? 60 : 300}`, 'Netlify-Vary': 'query=v',
  } });
};
export const config = { path: '/api/macro' };
