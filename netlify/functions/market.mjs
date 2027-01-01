// 打開網頁時補抓行情：/api/market
// 先讀 GitHub 上最近一次的行情，再看現在幾點，把已經公布、手上還沒有的補上。結果由 Netlify 保留 5 分鐘
// Netlify 一次最多給 10 秒；櫃買中心比較慢（約 4 到 6 秒），沒回應就先跳過
import { isTW, quick, shut } from '../../scripts/market.mjs';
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

// 自我檢查 /api/market?v=check：把手上的台灣資料退回前一個交易日，重抓一次，看和原本的一不一樣
async function check(old) {
  const t0 = Date.now(), d = old.px.TAIEX.at(-1)[0], tw = Object.keys(old.px).filter(s => isTW(s) || s === 'TAIEX' || s === 'TPEX'), cut = structuredClone(old), rows = ['turn', 'inst', 'oi'];
  for (const s of tw) cut.px[s] = cut.px[s].filter(r => r[0] < d);
  for (const k of rows) cut[k] = cut[k].filter(r => r[0] < d);
  cut.tmf = {};
  const { M, n, err } = await quick({ get, old: cut, log: console.log }), off = shut(old).length ? ['oi', '微台'] : [], at = (a, x) => JSON.stringify(a?.find(r => r[0] === x));
  const pair = [...tw.map(s => [s, at(old.px[s], d), at(M?.px[s], d)]), ...rows.map(k => [k, at(old[k], d), at(M?.[k], d)]), ['微台', JSON.stringify(old.tmf), JSON.stringify(M?.tmf)]].filter(x => x[1] && !off.includes(x[0]));
  return { check: d, ms: Date.now() - t0, need: n, err, ...(off.length ? { skip: '期交所擋連線，沒有試外資期貨和微台' } : {}), same: pair.filter(x => x[1] === x[2]).length, diff: pair.filter(x => x[1] !== x[2]).slice(0, 6) };
}

export default async req => {
  const t0 = Date.now(), old = await get(RAW, { json: 1, ms: 2000 }).catch(() => get(new URL('/data/market.json', req.url), { json: 1, ms: 500 }));
  if (new URL(req.url).searchParams.get('v') === 'check') return new Response(JSON.stringify(await check(old), null, 1), { headers: { 'Content-Type': 'application/json; charset=utf-8', 'Cache-Control': 'no-store', 'Netlify-CDN-Cache-Control': 'public, max-age=30', 'Netlify-Vary': 'query=v' } });
  const { M, n, err } = await quick({ get, old, log: console.log });
  return new Response(JSON.stringify(M ? { ...M, updated: stamp(new Date()), err: [...shut(old), ...err.map(e => e + '：當場抓沒有回應')], live: 1, ms: Date.now() - t0 } : { same: 1, updated: old.updated, need: n, err, ms: Date.now() - t0 }), {
    headers: {
      'Content-Type': 'application/json; charset=utf-8',
      'Cache-Control': 'public, max-age=0, must-revalidate',
      'Netlify-CDN-Cache-Control': `public, durable, max-age=${err.length ? 60 : 300}`, 'Netlify-Vary': 'query=v',
    },
  });
};
export const config = { path: '/api/market' };
