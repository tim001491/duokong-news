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
const FO = futOi(N, M, now.slice(0, 16)), fo = FO.oi.at(-1);
p('台指期淨未平倉 [日,外資,投信,自營]', JSON.stringify(FO.oi.slice(-4)), Object.keys(FO.by).length ? `（${Object.keys(FO.by).map(md).join('、')} 是從新聞補的）` : '');
p('融資億', JSON.stringify(M.margin.slice(-3)));
if (M.twd?.length) p('台幣（1美元換多少，中央銀行收盤）', M.twd.slice(-3).map(r => `${md(r[0])} ${r[1]}`).join('｜'));
const noTmf = (M.err || []).some(e => e.startsWith('微台'));
const tdays = px.TAIEX.map(r => r[0]), noLong = noTmf && now.slice(11, 16) >= '14:00' && (FO.long.at(-1)?.[0] || '') < tdays.at(-2); // 外資多單的來源下一個交易日 16:10 才更新
if (FO.gap.length || noTmf) {
  p('\n# 要從新聞補（期交所抓不到；做法見 CLAUDE.md「期交所抓不到的時候」）');
  if (FO.gap.length) p(`外資期貨缺：${FO.gap.join('、')}。目前最新是 ${md(fo[0])} 淨${fo[1] < 0 ? '空' : '多'} ${Math.abs(fo[1]).toLocaleString('en-US')} 口。搜尋「外資 台指期 淨空單 ${md(FO.gap[0])}」，找寫明增減幾口、到幾口的報導，寫進變更檔的 oi`);
  if (noLong) p(`外資多單缺 ${tdays.at(-2)}：打開 https://breadthdaily.com/tw/futures/ ，看「三大法人台指期部位」表的台指期（大台）外資及陸資，多單、空單寫進變更檔的 long`);
  if (noTmf) p('微台：上面那行微台是舊的。夜盤、日盤收盤從新聞找，更新追蹤表「微台夜盤」那條，來源和連結寫那則新聞；要是微台自己的價格');
}
// 經濟指標：最近公布的實際數字，和接下來 10 天要公布的
let E = { now: [], next: [] }; try { E = J('data/macro.json'); } catch {}
const ago = new Date(Date.now() - 12 * 864e5).toISOString().slice(0, 10), til = new Date(Date.now() + 10 * 864e5).toISOString().slice(0, 10), dd = x => ({ 1: '高於預期', 0: '符合預期', '-1': '低於預期' })[x.d] || ({ 1: '比上次高', 0: '和上次一樣', '-1': '比上次低' })[x.q] || '';
p(`\n# 經濟指標（${(E.updated || '').slice(0, 16)} 更新）最近公布：時間|國家 指標|實際|預期|上次|比較`);
for (const x of E.now.filter(x => x.t >= ago)) p(`${x.t.slice(5, 16).replace('T', ' ')}|${x.c} ${x.n}${x.m || ''}|${x.a}|${x.f || '-'}|${x.p || '-'}|${dd(x)}${x.x ? `｜${x.x.n}${x.x.a}（預期${x.x.f || '-'}、上次${x.x.p || '-'}）` : ''}`);
p('接下來：' + E.next.filter(x => x.t.slice(0, 10) <= til && x.w > 2).map(x => `${x.t.slice(5, 16).replace('T', ' ')} ${x.c}${x.n}${x.f ? `（預期${x.f}）` : ''}${x.late ? '（等數字）' : ''}`).join('、'));
const row = x => `${x.id}|${x.impact}|${x.status}|${md(x.date)}|${x.title}|${x.nm}${x.pc != null ? sg(x.pc) + '%' : ' ' + (x.wait || '')}`;
const F = items.filter(x => x.flag);
p(`\n# 要重看（${F.length}條，一定要處理）`);
for (const x of F) p(`${row(x)}｜${x.flag}｜現在寫：${x.note}｜接著看：${x.next}`);
const S = items.filter(x => x.soon && !x.flag);
p(`\n# 快要反過來（${S.length}條，走反超過門檻一半；內容只是講某天漲跌、已經跌回去或漲回來的，直接 drop）`);
for (const x of S) p(`${row(x)}｜現在寫：${x.note}`);
for (const [k, n] of [['N', '還沒反映'], ['O', '持續中']]) { p(`\n# ${n}（編號|影響|狀態|日期|標題|消息後漲跌|接著看）`); for (const x of items.filter(x => x.status === k && !x.flag)) p(row(x) + '|' + x.next); }
p('\n# 已反映（新增消息時，會從這裡最舊、影響最小的開始汰換）');
p(items.filter(x => x.status === 'R').map(x => `${x.id}|${x.impact}|${md(x.date)}|${x.title}`).join('\n'));
// 新標題：同一件事只列一則，分成使用者要的四類，每類先列重要的（分數大、多家報導、官方和川普）
const outs = x => new Set([x.s, ...(x.m || []).map(y => y.s)]).size, fresh = H.items.map((x, i) => [i, x]).filter(([, x]) => (x.a0 || x.at) > N.judged), used = new Set();
const key = x => 3 * Math.abs(x.v || 0) + 2 * Math.min(outs(x), 5) + (x.k === 'tr' || x.s === '聯準會' ? 5 : 0);
p(`\n# 上次判讀後的新標題（共${fresh.length}件事，挑重要的列；新增消息時用 "h": 編號 帶入來源和連結；英文是機器翻譯，會錯，拿不準要查；最後的正負數字是自動評的分數，只當線索）`);
for (const [k, n, max] of [['I', '經濟指標', 20], ['M', '國際和國內總經', 20], ['W', '國內權值股', 35], ['F', '國外消息', 30], ['', '其他', 15]]) {
  const L = fresh.filter(([i, x]) => !used.has(i) && (!k || (x.p || '').includes(k))).sort(([, a], [, b]) => key(b) - key(a) || b.at.localeCompare(a.at)).slice(0, max);
  if (L.length) p(`## ${n}`);
  for (const [i, x] of L) { used.add(i); p(`${i}|${(x.a0 || x.at).slice(5, 16).replace('T', ' ')}|${x.s}${outs(x) > 1 ? `等${outs(x)}家` : ''}|${x.z ? `${x.z}（${x.t.slice(0, 90)}）` : x.t}${x.v ? '|' + sg(x.v) : ''}`); }
}
const T = (s, k) => items.filter(x => x.side === s && (!k || x.status === k)).reduce((a, x) => a + x.impact, 0);
p(`\n# 目前分數 利多${T('u')} 利空${T('d')} 相減${T('u') - T('d')}｜還沒反映 ${T('u', 'N')} 比 ${T('d', 'N')}`);
p('# 重要日期（已經寫的，指標日期會自動帶入）\n' + N.cal.filter(r => r[0] >= today).map(r => `${r[0]} ${r[1] ? r[1] + ' ' : ''}${r[2]}`).join('、'));
