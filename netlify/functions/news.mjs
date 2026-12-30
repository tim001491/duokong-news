// 打開網頁時當場抓新聞：/api/news
// 以 GitHub 上最近一次的結果為底，再加上各來源現在的新標題。結果由 Netlify 保留 10 分鐘，這段時間內不會重複去抓
// Netlify 一次最多給 10 秒，所以每個來源只等 4.5 秒，沒回應的就先跳過，沿用上次的
import { collect } from '../../scripts/news.mjs';

const RAW = 'https://raw.githubusercontent.com/tim001491/duokong-news/main/data/headlines.json';
const UA = 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/130 Safari/537.36';
const get = async (url, { json, ms = 4500 } = {}) => {
  const r = await fetch(url, { signal: AbortSignal.timeout(ms), headers: { 'User-Agent': UA, Accept: '*/*', 'Accept-Language': 'zh-TW,zh;q=0.9,en;q=0.8' } });
  if (!r.ok) throw new Error('HTTP ' + r.status);
  return json ? r.json() : r.text();
};

export default async req => {
  const t0 = Date.now();
  const old = get(RAW, { json: 1, ms: 3000 }).catch(() => get(new URL('/data/headlines.json', req.url), { json: 1, ms: 1500 })).catch(() => ({}));
  const r = await collect({ get, old, batch: 40, maxTr: 10, until: t0 + 6500, jobs: 5, fast: true, log: console.log });
  const half = r.err.length > r.src.length / 2; // 大半沒連上時，結果只留 1 分鐘
  const out = { ...r, live: 1, ms: Date.now() - t0 };
  // 自我檢查 /api/news?v=check：只回摘要
  const show = new URL(req.url).searchParams.get('v') === 'check' ? { updated: out.updated, ms: out.ms, groups: r.items.length, err: r.err, score: r.items.slice(0, 100).reduce((o, x) => { o[x.v > 0 ? 'up' : 'down'] += Math.abs(x.v); o[x.j ? 'claude' : x.e ? 'rough' : 'model']++; return o; }, { up: 0, down: 0, claude: 0, model: 0, rough: 0 }), claudeAt: out.cAt, latest: r.items.slice(0, 3).map(x => `${x.at.slice(11, 16)} ${x.s} ${x.z || x.t}`) } : out;
  return new Response(JSON.stringify(show), {
    status: r.items.length ? 200 : 503,
    headers: {
      'Content-Type': 'application/json; charset=utf-8',
      'Cache-Control': 'public, max-age=0, must-revalidate',
      ...(r.items.length ? { 'Netlify-CDN-Cache-Control': `public, durable, max-age=${half ? 60 : 600}`, 'Netlify-Vary': 'query=v' } : {}),
    },
  });
};
export const config = { path: '/api/news' };
