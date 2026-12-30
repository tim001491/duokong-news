import h from '../netlify/functions/news.mjs';
import fs from 'node:fs';
for (const n of [1, 2]) {
  const c0 = process.cpuUsage(), t = Date.now(), r = await h(new Request('https://example.netlify.app/api/news')), j = await r.json(), c = process.cpuUsage(c0);
  console.log(`第${n}次 HTTP ${r.status} 花 ${Date.now() - t}ms（回報 ${j.ms}ms）CPU ${Math.round((c.user + c.system) / 1000)}ms 組數 ${j.items.length} 大小 ${Math.round(JSON.stringify(j).length / 1024)}KB 沒連上 ${j.err}`, r.headers.get('netlify-cdn-cache-control'));
  if (n === 1) fs.writeFileSync('data/live.json', JSON.stringify(j));
}
