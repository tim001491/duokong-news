// 自動抓行情、新聞標題和經濟指標，存成 data/market.json、data/headlines.json、data/macro.json
// 由 GitHub Actions 定時執行（.github/workflows/update.yml），不需要密碼或金鑰
// MODE=full 全部抓；MODE=news 只抓新聞；MODE=auto 該出來的行情還沒抓到才抓行情（定時執行用這個）
// 判讀結果在 data/news.json，這支程式只讀不改
import fs from 'node:fs';
import { collect, stamp } from './news.mjs';
import { LABEL, READ, SRC, addDay, isTW } from './market.mjs';
import { macro } from './macro.mjs';

const F = { market: 'data/market.json', head: 'data/headlines.json', news: 'data/news.json', macro: 'data/macro.json' };
const UA = 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/130 Safari/537.36';
const read = (f, d) => { try { return JSON.parse(fs.readFileSync(f, 'utf8')); } catch { return d; } };
const sleep = ms => new Promise(r => setTimeout(r, ms));
const twNow = () => new Date(Date.now() + 8 * 3600e3);
const today = twNow().toISOString().slice(0, 10);
const err = [];

async function get(url, { body, big5, json, us, gap = 0 } = {}) { // 失敗會再試兩次
  let last = '';
  for (let t = 0; t < 3; t++) {
    try {
      const r = await fetch(url, {
        method: body ? 'POST' : 'GET', body, signal: AbortSignal.timeout(us ? 8000 : 30000),
        headers: { 'User-Agent': UA, Accept: '*/*', 'Accept-Language': 'zh-TW,zh;q=0.9,en;q=0.8', ...(body ? { 'Content-Type': 'application/x-www-form-urlencoded' } : {}), ...(us ? { Origin: 'https://www.nasdaq.com', Referer: 'https://www.nasdaq.com/' } : {}) }
      });
      if (r.ok) {
        const b = await r.arrayBuffer(), s = new TextDecoder(big5 ? 'big5' : 'utf-8').decode(b);
        if (gap) await sleep(gap);
        return json ? JSON.parse(s) : s;
      }
      last = 'HTTP ' + r.status;
    } catch (e) { last = e.name === 'TimeoutError' ? '逾時' : e.message; }
    await sleep(3000 * (t + 1));
  }
  throw new Error(last);
}
const pull = (k, a, gap) => get(SRC[k](a)[0], { ...SRC[k](a)[1], gap });
const step = async (name, fn) => { try { await fn(); } catch (e) { err.push(`${name}：${e.message}`); console.log('✗', name, e.message); } };

// ---------- 讀舊資料 ----------
const old = read(F.market, {});
const news = read(F.news, { items: [] }).items;
const px = Object.fromEntries(Object.entries(old.px || {}).map(([k, a]) => [k, Object.fromEntries(a)]));
const names = old.names || {}, mkt = old.mkt || {};
const tbl = k => Object.fromEntries((old[k] || []).map(r => [r[0], r]));
const inst = tbl('inst'), oi = tbl('oi'), margin = tbl('margin'), turn = tbl('turn'), twd = tbl('twd');
let tmf = old.tmf || {};
const put = (s, d, v) => { (px[s] ||= {})[d] = v; };

// ---------- 要追蹤哪些標的 ----------
const track = [...new Set([...news.map(x => x.track).filter(Boolean), 'TAIEX', 'TPEX', '2330', 'SOX', 'IXIC', 'SPX', 'NVDA', 'MU', 'TSM', 'US10Y', 'BRENT', 'GOLD'])];
const stocks = track.filter(isTW), foreign = track.filter(s => !isTW(s) && s !== 'TAIEX' && s !== 'TPEX');
const need = {}; // 每個標的最早要從哪一天開始有價格
for (const x of news) if (x.track && x.base && (!need[x.track] || x.base < need[x.track])) need[x.track] = x.base;
const first = Object.entries(need).filter(([s]) => isTW(s) || s === 'TAIEX' || s === 'TPEX').map(([, d]) => d).sort()[0] || addDay(today, -30);

// ---------- 這次要不要抓行情 ----------
// 各種資料大約幾點出來（台灣時間）、星期幾、怎樣算已經抓到
const lastDay = o => Object.keys(o || {}).sort().at(-1) || '';
const SLOT = [
  ['06:10', [2, 3, 4, 5, 6], d => lastDay(px.SPX) >= addDay(d, -1)], // 美股收盤、微台夜盤
  ['14:30', [1, 2, 3, 4, 5], d => lastDay(px.TAIEX) >= d],           // 台股收盤
  ['15:20', [1, 2, 3, 4, 5], d => lastDay(oi) >= d && lastDay(inst) >= d], // 外資期貨、三大法人
  ['21:20', [1, 2, 3, 4, 5], d => lastDay(margin) >= d],             // 融資
];
function wantMarket(now, last) {
  for (let n = 0; n < 6; n++) {
    const d = addDay(new Date(now + 8 * 3600e3).toISOString().slice(0, 10), -n), w = new Date(d + 'T00:00:00Z').getUTCDay();
    for (const [t, days, got] of [...SLOT].reverse()) {
      const at = Date.parse(`${d}T${t}:00+08:00`);
      if (!days.includes(w) || at > now) continue;
      if (last < at) return `${d} ${t} 的資料出來後還沒抓過`;
      if (!got(d) && now - last > 40 * 6e4 && now - at < 4 * 36e5) return `${d} ${t} 的資料上次還沒出來，再試一次`;
      return '';
    }
  }
  return '太久沒抓';
}
const MODE = process.env.MODE || 'full', why = MODE === 'auto' ? wantMarket(Date.now(), Date.parse(old.updated || 0) || 0) : MODE === 'full' ? '指定全部抓' : '';
const FULL = !!why;
console.log(FULL ? `抓行情和新聞（${why}）` : '只抓新聞');

if (FULL) {
// ---------- 證交所、櫃買中心：每月指數 ----------
const monthsFrom = d => { const a = []; for (let m = d.slice(0, 7); m <= today.slice(0, 7); m = addDay(m + '-28', 5).slice(0, 7)) a.push(m); return a; };
const months = monthsFrom(first), far = addDay(today, -98), monthsIdx = monthsFrom(far < first ? far : first); // 大盤要算 3 個月平均，多抓一點
const wantMonth = (s, m) => m === today.slice(0, 7) || (m === addDay(today, -7).slice(0, 7)) || !Object.keys(px[s] || {}).some(d => d.startsWith(m));
const noTurn = m => Object.keys(px.TAIEX || {}).some(d => d.startsWith(m) && d >= addDay(today, -97) && !turn[d]); // 成交金額也要夠算 3 個月平均
await step('加權指數', async () => { for (const m of monthsIdx.filter(m => wantMonth('TAIEX', m) || noTurn(m))) for (const [d, c, t] of READ.twIndex(await pull('twIndex', m, 3500))) { put('TAIEX', d, c); turn[d] = [d, t]; } });
await step('櫃買指數', async () => { for (const m of months.filter(m => wantMonth('TPEX', m))) for (const [d, c] of READ.otcIndex(await pull('otcIndex', m, 2500))) put('TPEX', d, c); });

// ---------- 個股收盤：每個交易日抓一次全市場，只留追蹤的 ----------
const days = Object.keys(px.TAIEX || {}).filter(d => d >= first).sort();
const lack = (d, m) => stocks.some(s => (!mkt[s] || mkt[s] === m) && d >= (need[s] || addDay(today, -10)) && px[s]?.[d] === undefined);
const table = async (m, d) => m === 'twse' ? READ.twAll(await pull('twAll', d, 3500)) : READ.otcAll(await pull('otcAll', d, 2500), d);
for (const d of days) {
  const got = {};
  for (const m of ['twse', 'tpex']) if (lack(d, m)) await step(`${m === 'twse' ? '上市' : '上櫃'}收盤 ${d}`, async () => { got[m] = await table(m, d); });
  for (const s of stocks) for (const m of ['twse', 'tpex']) {
    const hit = got[m]?.get(s);
    if (hit) { mkt[s] = m; names[s] = hit[0].replace(/[*]$/, ''); put(s, d, hit[1]); }
    else if (got[m] && mkt[s] === m && px[s]?.[d] === undefined) put(s, d, null); // 那天沒交易
  }
  if (got.twse || got.tpex) console.log('個股', d, stocks.filter(s => px[s]?.[d]).length, '/', stocks.length);
}

// ---------- 三大法人、融資 ----------
const recent = Object.keys(px.TAIEX || {}).sort().slice(-8);
await step('三大法人', async () => { for (const d of recent.filter(d => !inst[d])) { const r = READ.inst(await pull('inst', d, 3500), d); if (r) inst[d] = r; } });
await step('融資餘額', async () => {
  for (const d of recent.slice(-4).filter(d => !margin[d])) {
    const r = READ.margin(await pull('margin', d, 3500), d); if (!r) continue;
    margin[d] = [d, r[0]];
    const p = days[days.indexOf(d) - 1]; if (p) margin[p] = [p, r[1]]; // 前一日以次日公布的數字為準
  }
});

// ---------- 中央銀行：台幣匯率 ----------
// 網頁要算 3 個月平均：存的天數不夠時，一次補回前 95 天。每天的頁面也有前一日的最後數字，所以從最早的一天往後抓，用次日公布的為準
if (FULL && Object.keys(margin).length < 50) await step('融資餘額（補前三個月）', async () => {
  const first = Object.keys(margin).sort()[0]; if (!first) return;
  let p = ''; const add = {}; // 全部抓齊才存，中途斷掉下次會重來
  for (let d = addDay(Object.keys(margin).sort().at(-1), -95); d <= first; d = addDay(d, 1)) {
    if (new Date(d + 'T00:00:00Z').getUTCDay() % 6 === 0) continue;
    const r = READ.margin(await pull('margin', d, 3500), d); if (!r) continue; // 休市日沒有資料
    if (p) add[p] = [p, r[1]];
    if (d < first) add[d] = [d, r[0]];
    p = d;
  }
  Object.assign(margin, add);
});
await step('台幣匯率', async () => { const r = READ.twd(await pull('twd')); if (!r.length) throw new Error('看不懂網頁'); for (const x of r) twd[x[0]] = x; });

// ---------- 期交所：三大法人台指期未平倉、微台 ----------
// 2027-01-01 起期交所擋掉國外的連線（HTTP 403）。這裡照樣每次試，通了就恢復；抓不到的那幾天，由 Claude 判讀時從新聞補（見 CLAUDE.md）
await step('外資期貨未平倉', async () => {
  // 結束日還沒有資料時，期交所會回一頁錯誤訊息，所以依序往前一個交易日試
  for (const e of new Set([today, ...days.slice(-3).reverse()])) { const r = READ.oi(await pull('oi', e, 1500)); if (r) {
    for (const x of r) oi[x[0]] = x;
    // 網頁要算 3 個月平均：期交所通了以後，從手上最早的一天往前補到 95 天前，一次約 25 天
    for (let k = 0; k < 6; k++) { const f = Object.keys(oi).sort()[0], p = Object.keys(px.TAIEX).filter(d => d < f && d >= addDay(today, -95)).sort().at(-1); if (!p) break; const q = READ.oi(await pull('oi', p, 1500)); if (!q) break; for (const x of q) oi[x[0]] = x; }
    return;
  } console.log('期交所', e, '還沒有資料'); }
  throw new Error('期交所沒有回傳資料');
});
await step('微台', async () => {
  // 夜盤記在下一個交易日底下，週末、連假時日期會往後跳，所以先往後幾天查，查不到再退回今天
  for (const n of [4, 3, 2, 1, 0, -1]) { const r = READ.tmf(await pull('tmf', addDay(today, n), 1200)); if (r) { tmf = r; return; } }
  throw new Error('沒有資料');
});

// ---------- 國外指數與個股（Yahoo Finance 收盤） ----------
for (const s of foreign) await step(LABEL[s] || s, async () => { const q = READ.yahoo(await pull('yahoo', s, 400)); for (const [d, c] of q.rows) put(s, d, c); names[s] = LABEL[s] || q.name || s; });
}
names.TAIEX = '大盤'; names.TPEX = '櫃買';

// ---------- 新聞（來源、篩選、去重複、翻譯都在 news.mjs；只存標題、來源、連結） ----------
const nm = [...new Set([...stocks.map(s => (names[s] || '').replace(/-.*$/, '')), '台達電', '緯創', '日月光', '奇鋐', '世芯', '技嘉', '智邦', '群創', '友達'])].filter(n => n.length > 1 && n !== '美時');
const { items, ...head } = await collect({ get, old: read(F.head, {}), names: nm, tracked: stocks, log: console.log });

// ---------- 經濟指標 ----------
let eco = null; try { eco = await macro({ get, old: read(F.macro, {}), log: console.log }); } catch (e) { console.log('✗ 經濟指標', e.message); }

// ---------- 存檔 ----------
const tail = (o, n = 90) => Object.entries(o).filter(([, v]) => v !== undefined).sort((a, b) => a[0].localeCompare(b[0])).slice(-n);
const rows = (o, n = 30) => Object.values(o).sort((a, b) => a[0].localeCompare(b[0])).slice(-n);
const out = { px: Object.fromEntries(track.filter(s => px[s]).map(s => [s, tail(px[s])])), names: Object.fromEntries(track.map(s => [s, names[s] || LABEL[s] || s])), mkt, turn: rows(turn, 70), inst: rows(inst), oi: rows(oi, 70), margin: rows(margin, 70), twd: rows(twd), tmf };
const line = (o, pre) => '{' + pre + Object.entries(o).map(([k, v]) => `\n${JSON.stringify(k)}:` + (k === 'px' ? '{' + Object.entries(v).map(([s, a]) => `\n${JSON.stringify(s)}:${JSON.stringify(a)}`).join(',') + '}' : JSON.stringify(v))).join(',') + '\n}\n';
fs.mkdirSync('data', { recursive: true });
if (FULL && Object.keys(out.px).length) fs.writeFileSync(F.market, line({ err, ...out }, `"updated":"${stamp(new Date())}",`));
if (items.length) fs.writeFileSync(F.head, JSON.stringify(head).slice(0, -1) + ',"items":[\n' + items.map(x => JSON.stringify(x)).join(',\n') + '\n]}\n');
if (eco?.now.length) { const { now, next, ...h } = eco, L = a => a.map(x => JSON.stringify(x)).join(',\n'); fs.writeFileSync(F.macro, JSON.stringify(h).slice(0, -1) + `,"now":[\n${L(now)}\n],"next":[\n${L(next)}\n]}\n`); }
const lastOf = s => Object.entries(px[s] || {}).filter(([, v]) => v).sort((a, b) => a[0].localeCompare(b[0])).at(-1);
if (FULL) console.log('\n大盤', lastOf('TAIEX'), '台積電', lastOf('2330'), '費半', lastOf('SOX'), '\n法人', rows(inst).at(-1), '期貨', rows(oi).at(-1), '融資', rows(margin).at(-1), '台幣', rows(twd).at(-1), '\n微台', JSON.stringify(tmf), err.length ? '\n沒抓到：' + err.join('；') : '\n全部抓到');
if (FULL) for (const s of track) { const b = need[s]; if (b && px[s] && px[s][b] === undefined) console.log('缺基準日價格', s, b); if (!px[s]) console.log('完全沒有價格', s); }
if (!px.TAIEX) process.exit(1);
