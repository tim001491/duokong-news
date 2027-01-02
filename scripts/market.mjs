// 行情：各資料來源的網址、怎麼讀，以及「缺什麼補什麼」的快速抓法
// GitHub 定時更新（update.mjs）和網頁即時抓（netlify/functions/market.mjs）都用這一支
export const num = s => { const v = parseFloat(String(s ?? '').replace(/[,%$\s]/g, '')); return Number.isFinite(v) ? v : null; };
export const r2 = v => Math.round(v * 100) / 100;
export const addDay = (s, n) => new Date(Date.parse(s + 'T00:00:00Z') + n * 864e5).toISOString().slice(0, 10);
export const roc = s => { const m = String(s).trim().match(/^(\d{2,3})\/(\d{1,2})\/(\d{1,2})$/); return m ? `${+m[1] + 1911}-${m[2].padStart(2, '0')}-${m[3].padStart(2, '0')}` : null; };
const flat = s => s.replaceAll('-', ''), slash = d => d.replaceAll('-', '/');
export const isTW = s => /^\d{4,6}[A-Z]?$/.test(s);

export const LABEL = { TAIEX: '大盤', TPEX: '櫃買', SOX: '費半', IXIC: '那斯達克', SPX: '標普500', DJI: '道瓊', NVDA: '輝達', MU: '美光', TSM: '台積電ADR', GOOGL: 'Alphabet', ASML: '艾司摩爾', INTC: '英特爾', AMD: '超微', ORCL: '甲骨文', AVGO: '博通', MSFT: '微軟', AAPL: '蘋果', META: 'Meta', AMZN: '亞馬遜', TSLA: '特斯拉', NET: 'Cloudflare', BUG: '資安ETF', IONQ: 'IonQ', BTC: '比特幣', KOSPI: '韓股', NIKKEI: '日股', STOXX: '歐股600', US10Y: '美國10年債', WTI: '西德州原油', BRENT: '布蘭特原油', GOLD: '黃金' };
const YH = { SOX: '^SOX', IXIC: '^IXIC', SPX: '^GSPC', DJI: '^DJI', BTC: 'BTC-USD', KOSPI: '^KS11', NIKKEI: '^N225', STOXX: '^STOXX', US10Y: '^TNX', WTI: 'CL=F', GOLD: 'GC=F' };

// ---------- 網址：[網址, 額外選項] ----------
// 布蘭特原油每個月換一次合約，BZ=F 換月那天會拿不同月份的價格來比，漲跌會錯（2026-12-31 實際漲 7.1%，卻算成 3.8%），所以整段都抓同一個月份的合約。
// 現在看的是再過兩個月交割的那一份，最後交易日是每月最後一個營業日；12 月提早一天。日期看紐約，下午 5 點收盤後才換日
export const brent = (now = Date.now()) => {
  const d = new Date(now - 22.25 * 36e5), y = d.getUTCFullYear(), m = d.getUTCMonth(), e = new Date(Date.UTC(y, 11, 31)); while (e.getUTCDay() % 6 === 0) e.setUTCDate(e.getUTCDate() - 1);
  const k = y * 12 + m + (m === 11 && d.getUTCDate() >= e.getUTCDate() ? 3 : 2); return `BZ${'FGHJKMNQUVXZ'[k % 12]}${String(Math.floor(k / 12)).slice(2)}.NYM`;
};
export const SRC = {
  twIndex: m => [`https://www.twse.com.tw/rwd/zh/afterTrading/FMTQIK?date=${flat(m)}01&response=json`, { json: 1 }],
  otcIndex: m => [`https://www.tpex.org.tw/www/zh-tw/indexInfo/inx?date=${m.replace('-', '%2F')}%2F01&id=&response=json`, { json: 1, ms: 6500 }],
  twAll: d => [`https://www.twse.com.tw/rwd/zh/afterTrading/MI_INDEX?date=${flat(d)}&type=ALLBUT0999&response=json`, { json: 1 }],
  twLast: () => ['https://www.twse.com.tw/rwd/zh/afterTrading/STOCK_DAY_ALL?response=csv', {}], // 只有最近一天，但小很多
  otcAll: d => [`https://www.tpex.org.tw/www/zh-tw/afterTrading/otc?date=${d.replaceAll('-', '%2F')}&type=EW&id=&response=json`, { json: 1, ms: 6500 }],
  inst: d => [`https://www.twse.com.tw/rwd/zh/fund/BFI82U?type=day&dayDate=${flat(d)}&response=json`, { json: 1 }],
  margin: d => [`https://www.twse.com.tw/rwd/zh/marginTrading/MI_MARGN?date=${flat(d)}&selectType=MS&response=json`, { json: 1 }],
  oi: d => ['https://www.taifex.com.tw/cht/3/futContractsDateDown', { big5: 1, body: `queryStartDate=${slash(addDay(d, -25))}&queryEndDate=${slash(d)}&commodityId=TXF` }],
  tmf: d => ['https://www.taifex.com.tw/cht/3/futDataDown', { big5: 1, body: `down_type=1&commodity_id=TMF&commodity_id2=&queryStartDate=${slash(addDay(d, -12))}&queryEndDate=${slash(d)}` }],
  twd: () => ['https://www.cbc.gov.tw/tw/lp-645-1.html', { ms: 5000 }], // 中央銀行：新臺幣對美元銀行間收盤匯率，平日下午 4 到 5 點公布
  otcY: s => [`https://query1.finance.yahoo.com/v8/finance/chart/${s}.TWO?range=5d&interval=1d`, { json: 1 }],
  yahoo: s => [`https://query1.finance.yahoo.com/v8/finance/chart/${encodeURIComponent(s === 'BRENT' ? brent() : YH[s] || s)}?range=3mo&interval=1d`, { json: 1 }],
};

// ---------- 怎麼讀 ----------
const csv = s => s.split(/\r?\n/).map(l => l.split(',').map(c => c.trim()));
export const READ = {
  // [日期, 收盤, 成交金額億]
  twIndex: j => (j.data || []).map(r => [roc(r[0]), num(r[4]), Math.round(num(r[2]) / 1e8)]).filter(r => r[0] && r[1]),
  otcIndex: j => (j.tables?.[0]?.data || []).map(r => [String(r[0]).replaceAll('/', '-'), num(r[4])]).filter(r => /^\d{4}-\d\d-\d\d$/.test(r[0]) && r[1]),
  // Map(代號 → [簡稱, 收盤])；日期不對或還沒資料就回傳 null
  twAll: j => { const t = (j.tables || []).find(t => /每日收盤行情/.test(t.title || '')); if (!t?.data?.length) return null; const c = t.fields.indexOf('收盤價'); return new Map(t.data.map(r => [r[0].trim(), [r[1].trim(), num(r[c])]])); },
  otcY: j => READ.yahoo(j),
  otcAll: (j, d) => { const t = j.tables?.[0]; return t?.data?.length && roc(t.date) === d ? new Map(t.data.map(r => [r[0].trim(), [r[1].trim(), num(r[2])]])) : null; },
  // {day, map}；這份只有最近一個交易日，日期寫在每一列
  twLast: s => {
    const rows = s.split(/\r?\n/).map(l => [...l.matchAll(/"([^"]*)"|([^,]+)/g)].map(m => (m[1] ?? m[2]).trim())), c = rows[0]?.indexOf('收盤價'), m = rows[1]?.[0]?.match(/^(\d{3})(\d\d)(\d\d)$/);
    return c > 0 && m ? { day: `${+m[1] + 1911}-${m[2]}-${m[3]}`, map: new Map(rows.slice(1).filter(r => r.length > c && r[0] === rows[1][0]).map(r => [r[1], [r[2], num(r[c])]])) } : null;
  },
  // [日期, 外資, 投信, 自營, 合計]（億元）
  inst: (j, d) => { if (j.stat !== 'OK' || j.date !== flat(d)) return null; const v = k => (j.data || []).filter(r => r[0].startsWith(k)).reduce((a, r) => a + num(r[3]), 0) / 1e8; return [d, r2(v('外資及陸資')), r2(v('投信')), r2(v('自營商')), r2(v('合計'))]; },
  // [當天融資餘額, 前一天融資餘額]（億元）
  margin: (j, d) => { const r = j.stat === 'OK' && j.date === flat(d) && j.tables?.[0]?.data?.find(r => r[0].startsWith('融資金額')); return r ? [r2(num(r[5]) / 1e5), r2(num(r[4]) / 1e5)] : null; },
  // [[日期, 1 美元換多少台幣], …]，最新的在前
  twd: s => [...s.replace(/<[^>]+>/g, ' ').matchAll(/(\d{4})\/(\d\d)\/(\d\d)\s+(\d\d\.\d{2,4})(?!\d)/g)].map(m => [`${m[1]}-${m[2]}-${m[3]}`, +m[4]]),
  // [[日期, 外資, 投信, 自營], …] 台指期淨未平倉；結束日還沒有資料時，期交所會回一頁錯誤訊息，這時回傳 null
  oi: s => {
    const rows = csv(s), c = rows[0].indexOf('多空未平倉口數淨額'), o = {}; if (c < 0) return null;
    for (const r of rows.slice(1)) { if (!/^\d{4}\/\d\d\/\d\d$/.test(r[0]) || r[1] !== '臺股期貨') continue; const d = r[0].replaceAll('/', '-'); (o[d] ||= [d, null, null, null])[r[2].startsWith('外資') ? 1 : r[2] === '投信' ? 2 : 3] = num(r[c]); }
    return Object.values(o);
  },
  // {day, night}，各是 [交易日, 合約, 開, 高, 低, 收, 漲跌]，取最近月
  tmf: s => {
    const rows = csv(s).filter(r => /^\d{4}\/\d\d\/\d\d$/.test(r[0]) && /^\d{6}$/.test(r[2]) && num(r[6])); if (!rows.length) return null;
    const pick = night => { const a = rows.filter(r => (r[17] === '盤後') === night), d = a.map(r => r[0]).sort().at(-1), r = a.filter(r => r[0] === d).sort((x, y) => x[2].localeCompare(y[2]))[0]; return r && [d.replaceAll('/', '-'), r[2], ...[3, 4, 5, 6, 7].map(i => num(r[i]))]; };
    return { day: pick(false), night: pick(true) };
  },
  // {name, rows: [[日期, 收盤], …]}；還在交易的那一天不算
  yahoo: j => {
    const q = j.chart?.result?.[0]; if (!q?.timestamp) throw new Error(j.chart?.error?.description || '沒有資料');
    const m = q.meta, f = new Intl.DateTimeFormat('en-CA', { timeZone: m.exchangeTimezoneName }), end = m.currentTradingPeriod?.regular, now = Date.now() / 1000, day = t => f.format(t * 1000);
    const open = end && now >= end.start && now < end.end ? day(end.start) : '';
    const rows = q.timestamp.map((t, i) => [day(t), q.indicators.quote[0].close[i]]).filter(r => r[1] != null && r[0] !== open);
    // 收盤後幾個小時內，日線偶爾還是空的，這時用那一天最後的成交價補
    const t = m.regularMarketTime && day(m.regularMarketTime);
    if (t && t !== open && m.regularMarketPrice && !(rows.at(-1)?.[0] >= t)) rows.push([t, m.regularMarketPrice]);
    return { name: m.shortName, rows: rows.map(r => [r[0], r2(r[1])]) };
  },
};

// ---------- 網頁即時抓：看現在幾點，把已經公布、手上還沒有的補上 ----------
// get(url, 選項)：由呼叫的一方提供；old：data/market.json 的內容。沒有新的就回傳 null
const weekday = d => new Date(d + 'T00:00:00Z').getUTCDay();
const back = d => { while (weekday(d) % 6 === 0) d = addDay(d, -1); return d; }; // 遇到週末往前找
// 期交所從 2027-01-01 起擋掉國外的連線（HTTP 403）。GitHub 上次還是被擋，打開網頁時就不再去試，留給 GitHub 每天試幾次；通了會自動恢復
export const shut = old => (old.err || []).filter(e => /^(外資期貨|微台).*403/.test(e));
const ahead = d => { while (weekday(d) % 6 === 0) d = addDay(d, 1); return d; }; // 遇到週末往後找
export function lacking(old, now) {
  const T = new Date(now + 8 * 36e5).toISOString(), d = T.slice(0, 10), hm = T.slice(11, 16), px = old.px || {}, all = Object.keys(px), out = [];
  const last = a => (a || []).at(-1)?.[0] || '', has = (a, x) => (a || []).some(r => r[0] === x);
  // 現在應該要有哪一天的：過了公布時間就是今天，還沒到就是前一個平日
  const due = t => back(hm >= t ? d : addDay(d, -1)), c = due('13:45'), f = due('15:00');
  if (!has(px.TAIEX, c)) out.push(['twIndex', c.slice(0, 7)]);
  if (!has(px.TPEX, c)) out.push(['otcIndex', c.slice(0, 7)]);
  const miss = m => all.filter(s => isTW(s) && old.mkt?.[s] === m && !has(px[s], c));
  if (miss('twse').length) out.push(['twLast']);
  if (miss('tpex').length) out.push(['otcAll', c]);
  if (hm >= '14:00' || c < d) for (const s of miss('tpex')) out.push(['otcY', s, c]); // 櫃買中心常常很慢，同時向雅虎查一份備用
  const days = [...new Set([...(px.TAIEX || []).slice(-2).map(r => r[0]), f])].filter(x => x <= f).sort(), noOi = days.filter(x => !has(old.oi, x));
  for (const x of days) if (!has(old.inst, x)) out.push(['inst', x]);
  const open = !shut(old).length;
  if (open) for (const x of new Set([noOi[0], noOi.at(-1)])) if (x) out.push(['oi', x]);
  // 微台夜盤清晨 5 點收，記在下一個交易日底下
  if (open && ((old.tmf?.day?.[0] || '') < due('13:50') || (old.tmf?.night?.[0] || '') < ahead(hm >= '05:05' ? d : addDay(d, -1)))) out.push(['tmf', addDay(d, 4)], ['tmf', d]);
  if (!has(old.twd, due('16:30'))) out.push(['twd']);
  // 國外：美股清晨 5 點收，韓日下午 2 點半，歐洲半夜 12 點半
  const abroad = s => s === 'KOSPI' || s === 'NIKKEI' ? due('14:45') : back(addDay(d, hm >= (s === 'STOXX' ? '01:00' : '05:15') ? -1 : -2));
  for (const s of all) if (!isTW(s) && s !== 'TAIEX' && s !== 'TPEX' && last(px[s]) < abroad(s)) out.push(['yahoo', s]);
  return out;
}
const NAME = { twIndex: '加權指數', otcIndex: '櫃買指數', twLast: '上市收盤', otcAll: '上櫃收盤', inst: '三大法人', oi: '外資期貨', tmf: '微台', twd: '台幣匯率' };
export async function quick({ get, old, now = Date.now(), batch = 12, log = () => {} }) {
  const M = structuredClone(old), todo = lacking(M, now), n = todo.length, err = new Set(), seen = JSON.stringify([M.px, M.turn, M.inst, M.oi, M.tmf, M.twd]); let tmf = ''; const spare = {}, t0 = Date.now();
  const add = (a, row) => { const i = a.findIndex(r => r[0] >= row[0]); if (i < 0) a.push(row); else if (a[i][0] !== row[0]) a.splice(i, 0, row); else if (row[1] != null) a[i] = row; };
  const stocks = (map, d, m) => { for (const s of Object.keys(M.px)) if (isTW(s) && M.mkt[s] === m && map.has(s)) add(M.px[s], [d, map.get(s)[1]]); };
  const put = {
    twIndex: r => r.forEach(([d, c, t]) => { add(M.px.TAIEX ||= [], [d, c]); add(M.turn ||= [], [d, t]); }),
    otcIndex: r => r.forEach(x => add(M.px.TPEX ||= [], x)),
    twLast: r => r && stocks(r.map, r.day, 'twse'),
    otcAll: (r, d) => r && stocks(r, d, 'tpex'),
    otcY: (r, s, d) => { const x = r.rows.find(x => x[0] === d); if (x) spare[s] = x; },
    inst: r => r && add(M.inst ||= [], r),
    oi: r => r?.forEach(x => add(M.oi ||= [], x)),
    twd: r => r.forEach(x => add(M.twd ||= [], x)),
    tmf: (r, d) => { if (r && d > tmf) { tmf = d; M.tmf = r; } }, // 兩個結束日都查，以比較後面的為準
    yahoo: (r, s) => r.rows.slice(-10).forEach(x => add(M.px[s], x)),
  };
  await Promise.all(Array.from({ length: batch }, async () => {
    for (let x; (x = todo.shift());) try {
      const [u, o] = SRC[x[0]](x[1]);
      put[x[0]](READ[x[0]](await get(u, { ...o, ms: Math.min(o.ms || 7000, t0 + 8300 - Date.now()) }), x[1]), x[1], x[2]);
    } catch (e) {
      if (!x.again && Date.now() - t0 < 4000) { x.again = 1; todo.push(x); await new Promise(r => setTimeout(r, 600)); continue; } // 很快就失敗的，多半是連線被切斷，再試一次
      if (x[0] !== 'otcY') err.add(NAME[x[0]] || LABEL[x[1]] || x[1]); log(`✗ ${x.join(' ')} ${e.message}`);
    }
  }));
  for (const [s, x] of Object.entries(spare)) if (!M.px[s].some(r => r[0] === x[0])) { add(M.px[s], x); err.delete('上櫃收盤'); }
  for (const k of Object.keys(M.px)) M.px[k] = M.px[k].slice(-90);
  for (const k of ['turn', 'inst', 'oi', 'twd']) M[k] = (M[k] || []).slice(k === 'oi' || k === 'turn' ? -70 : -30);
  const changed = JSON.stringify([M.px, M.turn, M.inst, M.oi, M.tmf, M.twd]) !== seen;
  log(`要補 ${n} 項${changed ? '，有新的' : '，沒有新的'}${err.size ? '；沒抓到：' + [...err].join('、') : ''}`);
  return { M: changed ? M : null, n, err: [...err] };
}
