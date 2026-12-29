// 判讀前先跑這支：把行情、要重看的消息、新標題整理成一份精簡清單
// 用法：node scripts/brief.mjs
import fs from 'node:fs';
import '../calc.js';
const J = f => JSON.parse(fs.readFileSync(f, 'utf8')), N = J('data/news.json'), M = J('data/market.json'), H = J('data/headlines.json');
const now = new Date(Date.now() + 8 * 3600e3).toISOString(), today = now.slice(0, 10);
const { items, px, md } = trackNews(N, M, today), sg = v => (v > 0 ? '+' : '') + v;
const p = (...a) => console.log(...a);
p(`# 現在 ${now.slice(0, 16)}（台灣）｜上次判讀 ${N.judged.slice(0, 16)}｜行情更新 ${M.updated.slice(0, 16)}`, M.err?.length ? '｜沒抓到：' + M.err.join('；') : '');
p('\n# 行情（日期 收盤 漲跌%）');
for (const s of ['TAIEX', 'TPEX', '2330', 'SOX', 'IXIC', 'SPX', 'NVDA', 'MU', 'TSM', 'US10Y', 'WTI']) {
  const a = px[s] || []; p(M.names[s] || s, a.slice(-3).map((r, i, z) => { const q = a[a.length - z.length + i - 1]; return `${md(r[0])} ${r[1]}${q ? ` ${sg(((r[1] / q[1] - 1) * 100).toFixed(2))}%` : ''}`; }).join('｜'));
}
p('成交億', M.turn.slice(-3).map(r => `${md(r[0])} ${r[1]}`).join('｜'));
p('微台 [交易日,合約,開,高,低,收,漲跌] 日盤', JSON.stringify(M.tmf.day), '夜盤', JSON.stringify(M.tmf.night));
p('現貨億 [日,外資,投信,自營,合計]', JSON.stringify(M.inst.slice(-4)));
p('台指期淨未平倉 [日,外資,投信,自營]', JSON.stringify(M.oi.slice(-4)));
p('融資億', JSON.stringify(M.margin.slice(-3)));
const row = x => `${x.id}|${x.impact}|${x.status}|${md(x.date)}|${x.title}|${x.nm}${x.pc != null ? sg(x.pc) + '%' : ' ' + (x.wait || '')}`;
const F = items.filter(x => x.flag);
p(`\n# 要重看（${F.length}條，一定要處理）`);
for (const x of F) p(`${row(x)}｜${x.flag}｜現在寫：${x.note}｜接著看：${x.next}`);
for (const [k, n] of [['N', '還沒反映'], ['O', '持續中']]) { p(`\n# ${n}（編號|影響|狀態|日期|標題|消息後漲跌|接著看）`); for (const x of items.filter(x => x.status === k && !x.flag)) p(row(x) + '|' + x.next); }
p('\n# 已反映（新增消息時，會從這裡最舊、影響最小的開始汰換）');
p(items.filter(x => x.status === 'R').map(x => `${x.id}|${x.impact}|${md(x.date)}|${x.title}`).join('\n'));
const fresh = H.items.map((x, i) => [i, x]).filter(([, x]) => x.at > N.judged);
p(`\n# 上次判讀後的新標題（${fresh.length}則；新增消息時用 "h": 編號 帶入來源和連結）`);
for (const [i, x] of fresh) p(`${i}|${x.at.slice(5, 16).replace('T', ' ')}|${x.s}|${x.t}`);
const T = (s, k) => items.filter(x => x.side === s && (!k || x.status === k)).reduce((a, x) => a + x.impact, 0);
p(`\n# 目前分數 利多${T('u')} 利空${T('d')} 相減${T('u') - T('d')}｜還沒反映 ${T('u', 'N')} 比 ${T('d', 'N')}｜重要日期 ${N.cal.filter(r => r[0] >= today).slice(0, 6).map(r => md(r[0]) + r[2]).join('、')}`);
