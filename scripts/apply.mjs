// 把判讀結果寫回 data/news.json，寫之前先檢查；有錯就全部不寫
// 用法：node scripts/apply.mjs 變更.json（格式見 CLAUDE.md）
import fs from 'node:fs';
import { HEAVY_TOP, topics } from './news.mjs';
import '../calc.js';
const J = f => JSON.parse(fs.readFileSync(f, 'utf8')), N = J('data/news.json'), M = J('data/market.json'), H = J('data/headlines.json').items, C = J(process.argv[2]);
const now = new Date(Date.now() + 8 * 3600e3).toISOString(), today = now.slice(0, 10), bad = [], log = [];
const CAT = new Set(['籌碼', '技術', '台積電', '半導體', '記憶體', 'AI', '產業', '總經', '利率', '美中', '美股', '地緣', '能源']);
const day = /^\d{4}-\d\d-\d\d$/, soon = /今天|今日|今早|今晚|昨晚|昨天|昨日|明天|明日|剛剛/;
const check = (x, who) => {
  const no = m => bad.push(`${who}：${m}`);
  if (!['u', 'd'].includes(x.side)) no('side 要是 u 或 d');
  if (!['N', 'O', 'R'].includes(x.status)) no('status 要是 N、O、R');
  if (!(Number.isInteger(x.impact) && x.impact >= 1 && x.impact <= 5)) no('impact 要是 1 到 5');
  if (!CAT.has(x.cat)) no('沒有這個分類：' + x.cat);
  if (!x.title || [...x.title].length > 30) no('標題要在 30 字以內');
  if (!x.note || [...x.note].length > 40) no('note 要有內容，40 字以內');
  if ([...(x.next || '')].length > 30) no('next 要在 30 字以內');
  for (const k of ['title', 'note', 'next']) { const m = String(x[k] || '').match(soon); if (m) no(`${k} 不能寫「${m[0]}」，請寫日期`); }
  if (!day.test(x.date)) no('date 格式錯');
  if (x.base != null && (!day.test(x.base) || x.base > today)) no('base 要是已經過去的日期');
  if (x.ev != null && !day.test(x.ev)) no('ev 格式錯');
  if (x.base == null && x.ev == null) no('base 和 ev 至少要有一個');
  if (!/^(\d{4,6}[A-Z]?|[A-Z][A-Z0-9.\-]{0,9})$/.test(x.track || '')) no('track 代號錯：' + x.track);
  if (x.url && !/^https:\/\//.test(x.url)) no('連結要是 https');
  if (!x.src) no('沒有來源');
};
const by = new Map(N.items.map(x => [x.id, x]));
for (const c of C.update || []) {
  const x = by.get(c.id); if (!x) { bad.push('找不到 ' + c.id); continue; }
  const { id, h, ...v } = c, was = x.status;
  if (h != null) { const n = H[h]; if (!n) { bad.push(`${id}：沒有第 ${h} 則標題`); continue; } v.src ??= n.s; v.url ??= n.u; }
  for (const k of Object.keys(v)) if (!['title', 'impact', 'status', 'cat', 'note', 'next', 'src', 'url', 'track', 'base', 'ev', 'after', 'date'].includes(k)) bad.push(`${id}：不認得的欄位 ${k}`);
  Object.assign(x, v); x.chk = today;
  if (x.status !== was) { x.hist.at(-1)[0] === today ? (x.hist.at(-1)[1] = x.status) : x.hist.push([today, x.status]); log.push(`${id} ${was}→${x.status} ${x.title}`); }
  check(x, id);
}
for (const id of C.checked || []) by.has(id) ? (by.get(id).chk = today) : bad.push('找不到 ' + id); // 看過但不用改
const top = { u: 0, d: 0 }; for (const x of N.items) top[x.side] = Math.max(top[x.side], +x.id.slice(1), +(N.top?.[x.side] || 0));
const lastTW = M.px.TAIEX.at(-1)[0];
for (const a of C.add || []) {
  const { h, ...v } = a, n = h != null ? H[h] : null;
  if (h != null && !n) { bad.push(`新增「${a.title}」：沒有第 ${h} 則標題`); continue; }
  const x = { id: '', side: v.side, date: v.date || (n?.a0 || n?.at)?.slice(0, 10) || today, title: v.title, impact: v.impact, status: v.status, cat: v.cat, note: v.note, next: v.next || '', src: v.src || n?.s, url: v.url || n?.u || '', track: v.track || 'TAIEX', base: v.base === undefined ? (v.ev ? null : lastTW) : v.base, ...(v.ev ? { ev: v.ev } : {}), ...(v.after ? { after: true } : {}), chk: today, hist: [[today, v.status]] };
  if (top[x.side] === undefined) { bad.push(`新增「${a.title}」：side 錯`); continue; }
  if (N.items.some(y => y.title === x.title)) bad.push(`標題重複：${x.title}`);
  x.id = x.side + String(++top[x.side]).padStart(3, '0'); check(x, `新增「${a.title}」`); N.items.push(x); log.push(`新增 ${x.id} ${x.title}`);
}
for (const id of C.drop || []) { const i = N.items.findIndex(x => x.id === id); i < 0 ? bad.push('找不到 ' + id) : log.push('移除 ' + id + ' ' + N.items.splice(i, 1)[0].title); }
for (const x of N.items) x.p = topics({ t: `${x.title} ${x.note}`, s: x.src, k: 'tw' }); // 主題：網頁用來篩選
// 每邊固定 100 條：超過就汰換已反映、影響最小、最舊的。總經、指標、權值股多留一點，超過 20 天的優先換掉
const old20 = new Date(Date.parse(today) - 20 * 864e5).toISOString().slice(0, 10), keep = x => x.impact + (/[MIW]/.test(x.p) ? 1 : 0) - (x.date < old20 ? 1 : 0);
for (const s of ['u', 'd']) for (;;) {
  const a = N.items.filter(x => x.side === s); if (a.length <= 100) { if (a.length < 100) bad.push(`${s === 'u' ? '利多' : '利空'}只剩 ${a.length} 條，要補到 100 條`); break; }
  const o = a.filter(x => x.status === 'R').sort((x, y) => (x.hist[0][0] === today) - (y.hist[0][0] === today) || keep(x) - keep(y) || x.date.localeCompare(y.date))[0] || a.sort((x, y) => x.impact - y.impact || x.date.localeCompare(y.date))[0];
  N.items.splice(N.items.indexOf(o), 1); log.push(`汰換 ${o.id} ${o.title}`);
}
// 期交所抓不到時，從新聞補外資期貨。報導寫的增減要跟前一個交易日對得起來才收，免得抓到別種算法（把小台、微台折算進去、三大法人合計…）
const f0 = v => Math.abs(v).toLocaleString('en-US') + ' 口', offi = d => (M.oi || []).some(r => r[0] === d);
for (const a of [C.oi || []].flat().sort((x, y) => String(x.d).localeCompare(String(y.d)))) {
  const no = m => bad.push(`外資期貨 ${a.d}：${m}`), days = M.px.TAIEX.map(r => r[0]), p = days[days.indexOf(a.d) - 1];
  if (!days.includes(a.d)) { no('不是交易日，或還沒有收盤價'); continue; }
  if (offi(a.d)) { no('期交所已經有這天的數字，不用補'); continue; }
  if (![a.short, a.chg].every(Number.isInteger) || Math.abs(a.short) < 1000 || Math.abs(a.short) > 4e5) { no('short（淨空單口數）和 chg（淨空單增加幾口，減少寫負的）要是整數'); continue; }
  if (!a.src || !/^https:\/\//.test(a.url || '')) { no('要寫 src 和 https 的 url'); continue; }
  const pre = futOi(N, M, now.slice(0, 16)).oi.find(r => r[0] === p)?.[1];
  if (pre != null && Math.abs(-pre + a.chg - a.short) > 30) { no(`對不上。前一個交易日 ${p} 是淨${pre < 0 ? '空' : '多'} ${f0(pre)}，${a.chg < 0 ? '減' : '增'} ${f0(a.chg)}應該是 ${f0(-pre + a.chg)}，不是 ${f0(a.short)}。多半是別種算法，換一則報導，不要自己改數字`); continue; }
  const set = (d, v) => { N.oi = [...(N.oi || []).filter(r => r[0] !== d), [d, v, a.src, a.url]].sort((x, y) => x[0].localeCompare(y[0])); };
  if (pre == null && p) { set(p, a.chg - a.short); log.push(`外資期貨 ${p} 用報導的增減推回：淨${a.short - a.chg > 0 ? '空' : '多'} ${f0(a.short - a.chg)}`); }
  set(a.d, -a.short); log.push(`外資期貨 ${a.d} 淨${a.short > 0 ? '空' : '多'} ${f0(a.short)}（${a.chg < 0 ? '減' : '增'} ${f0(a.chg)}），來自${a.src}`);
}
// 外資多單：多單減空單要剛好等於那天的淨口數才收
for (const a of [C.long || []].flat()) {
  const no = m => bad.push(`外資多單 ${a.d}：${m}`), net = futOi(N, M, now.slice(0, 16)).oi.find(r => r[0] === a.d)?.[1];
  if (![a.long, a.short].every(v => Number.isInteger(v) && v > 0)) { no('long（多單口數）和 short（空單口數）要是正整數'); continue; }
  if (!a.src || !/^https:\/\//.test(a.url || '')) { no('要寫 src 和 https 的 url'); continue; }
  if (net == null) { no('還沒有這天的淨空單，沒辦法核對'); continue; }
  if (a.long - a.short !== net) { no(`對不上。多單減空單是 ${a.long - a.short}，那天的淨口數是 ${net}。看看日期對不對、是不是大台，不要自己改數字`); continue; }
  N.long = [...(N.long || []).filter(r => r[0] !== a.d), [a.d, a.long, a.src, a.url]].sort((x, y) => x[0].localeCompare(y[0])); log.push(`外資多單 ${a.d} ${f0(a.long)}，來自${a.src}`);
}
N.long = (N.long || []).filter(r => !(M.oi || []).some(x => x[0] === r[0] && x[4] != null)).slice(-70);
N.oi = (N.oi || []).filter(r => !offi(r[0])).slice(-70);
for (const t of C.calDrop || []) { const i = N.cal.findIndex(r => `${r[0]} ${r[2]}` === t); i < 0 ? bad.push('找不到重要日期：' + t) : N.cal.splice(i, 1); }
for (const r of C.cal || []) if (!day.test(r[0]) || !r[2] || (r[1] && !/^\d\d:\d\d$/.test(r[1]))) bad.push('重要日期格式錯：' + JSON.stringify(r)); else if (!N.cal.some(x => x[0] === r[0] && x[2] === r[2])) N.cal.push([r[0], r[1] || '', r[2]]);
N.cal = N.cal.filter(r => r[0] >= today).sort((a, b) => (a[0] + (a[1] || '99')).localeCompare(b[0] + (b[1] || '99')));
if (bad.length) { console.error('沒有寫入，請先修正：\n' + bad.join('\n')); process.exit(1); }
N.items.sort((a, b) => b.side.localeCompare(a.side) || a.id.localeCompare(b.id));
// 使用者要求每次都要有這四類，不夠就在最後列出來，再補一次
const NEED = { M: ['國際和國內總經', 45], I: ['經濟指標', 20], W: ['國內權值股', 45], F: ['會影響台股的國外消息', 80] };
const cover = Object.entries(NEED).map(([k, [n, min]]) => { const c = N.items.filter(x => x.p.includes(k)).length; return `${n} ${c} 條${c < min ? `（不夠，要 ${min} 條以上）` : ''}`; }).join('、');
const none = HEAVY_TOP.filter(n => !N.items.some(x => (x.title + x.note).includes(n)));
fs.writeFileSync('data/news.json', `{"judged":"${now.slice(0, 19)}+08:00","top":${JSON.stringify(top)},"cal":${JSON.stringify(N.cal)},${N.oi.length ? `"oi":${JSON.stringify(N.oi)},` : ''}${N.long.length ? `"long":${JSON.stringify(N.long)},` : ''}"items":[\n` + N.items.map(x => JSON.stringify(x)).join(',\n') + '\n]}\n');
console.log(log.join('\n') || '沒有狀態變動', `\n已寫入：利多 ${N.items.filter(x => x.side === 'u').length} 條、利空 ${N.items.filter(x => x.side === 'd').length} 條\n涵蓋：${cover}${none.length ? `\n還沒有消息的大型權值股：${none.join('、')}（有新聞就補，沒有不用硬找）` : ''}`);
