// 打開網頁時補抓行情：/api/market
// 先讀 GitHub 上最近一次的行情，再看現在幾點，把已經公布、手上還沒有的補上。結果由 Netlify 保留 5 分鐘
// Netlify 一次最多給 10 秒；櫃買中心比較慢（約 4 到 6 秒），沒回應就先跳過
import { quick } from '../../scripts/market.mjs';
import { stamp } from '../../scripts/news.mjs';

const RAW = 'https://raw.githubusercontent.com/tim001491/duokong-news/main/data/market.json';
const UA = 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/130 Safari/537.36';
const get = async (url, { json, big5, body, ms = 7000 } = {}) => {
  const r = await fetch(url, {
    method: body ? 'POST' : 'GET', body, signal: AbortSignal.timeout(ms),
    headers: { 'User-Agent': UA, Accept: '*/*', 'Accept-Language': 'zh-TW,zh;q=0.9,en;q=0.8', ...(body ? { 'Content-Type': 'application/x-www-form-urlencoded' } : {}) },
  });
  if (!r.ok) throw new Error('HTTP ' + r.status);
  const s = new TextDecoder(big5 ? 'big5' : 'utf-8').decode(await r.arrayBuffer());
  return json ? JSON.parse(s) : s;
};

export default async req => {
  const t0 = Date.now(), old = await get(RAW, { json: 1, ms: 2000 }).catch(() => get(new URL('/data/market.json', req.url), { json: 1, ms: 500 }));
  const { M, n, err } = await quick({ get, old, log: console.log });
  return new Response(JSON.stringify(M ? { ...M, updated: stamp(new Date()), err: err.map(e => e + '：當場抓沒有回應'), live: 1, ms: Date.now() - t0 } : { same: 1, updated: old.updated, need: n, err, ms: Date.now() - t0 }), {
    headers: {
      'Content-Type': 'application/json; charset=utf-8',
      'Cache-Control': 'public, max-age=0, must-revalidate',
      'Netlify-CDN-Cache-Control': `public, durable, max-age=${err.length ? 60 : 300}`, 'Netlify-Vary': 'query=v',
    },
  });
};
export const config = { path: '/api/market' };
