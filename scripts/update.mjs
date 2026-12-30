// 自動抓行情和新聞標題，存成 data/market.json、data/headlines.json
// 由 GitHub Actions 定時執行（.github/workflows/update.yml），不需要密碼或金鑰
// 判讀結果在 data/news.json，這支程式只讀不改
import fs from 'node:fs';
import { FEEDS, keep, clean, group, goodTranslation, polish, fedTitle, keepNotice } from './news.mjs';

const F = { market: 'data/market.json', head: 'data/headlines.json', news: 'data/news.json' };
const UA = 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/130 Safari/537.36';
const read = (f, d) => { try { return JSON.parse(fs.readFileSync(f, 'utf8')); } catch { return d; } };
const sleep = ms => new Promise(r => setTimeout(r, ms));
const num = s => { const v = parseFloat(String(s ?? '').replace(/[,%$\s]/g, '')); return Number.isFinite(v) ? v : null; };
const r2 = v => Math.round(v * 100) / 100;
const twNow = () => new Date(Date.now() + 8 * 3600e3);
const today = twNow().toISOString().slice(0, 10);
const stamp = d => new Date(d.getTime() + 8 * 3600e3).toISOString().slice(0, 19) + '+08:00';
const addDay = (s, n) => new Date(Date.parse(s + 'T00:00:00Z') + n * 864e5).toISOString().slice(0, 10);
const roc = s => { const m = String(s).trim().match(/^(\d{2,3})\/(\d{1,2})\/(\d{1,2})$/); return m ? `${+m[1] + 1911}-${m[2].padStart(2, '0')}-${m[3].padStart(2, '0')}` : null; };
const flat = s => s.replaceAll('-', '');
const err = [];

async function get(url, { body, big5, json, gap = 0 } = {}) {
  let last = '';
  for (let t = 0; t < 3; t++) {
    try {
      const r = await fetch(url, {
        method: body ? 'POST' : 'GET', body, signal: AbortSignal.timeout(30000),
        headers: { 'User-Agent': UA, Accept: '*/*', 'Accept-Language': 'zh-TW,zh;q=0.9,en;q=0.8', ...(body ? { 'Content-Type': 'application/x-www-form-urlencoded' } : {}) }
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
const step = async (name, fn) => { try { await fn(); } catch (e) { err.push(`${name}：${e.message}`); console.log('✗', name, e.message); } };

// ---------- 讀舊資料 ----------
const old = read(F.market, {});
const news = read(F.news, { items: [] }).items;
const px = Object.fromEntries(Object.entries(old.px || {}).map(([k, a]) => [k, Object.fromEntries(a)]));
const names = old.names || {}, mkt = old.mkt || {};
const tbl = k => Object.fromEntries((old[k] || []).map(r => [r[0], r]));
const inst = tbl('inst'), oi = tbl('oi'), margin = tbl('margin'), turn = tbl('turn');
let tmf = old.tmf || {};
const put = (s, d, v) => { (px[s] ||= {})[d] = v; };

// ---------- 要追蹤哪些標的 ----------
const LABEL = { TAIEX: '大盤', TPEX: '櫃買', SOX: '費半', IXIC: '那斯達克', SPX: '標普500', DJI: '道瓊', NVDA: '輝達', MU: '美光', TSM: '台積電ADR', GOOGL: 'Alphabet', ASML: '艾司摩爾', INTC: '英特爾', AMD: '超微', ORCL: '甲骨文', AVGO: '博通', MSFT: '微軟', AAPL: '蘋果', META: 'Meta', AMZN: '亞馬遜', TSLA: '特斯拉', NET: 'Cloudflare', BUG: '資安ETF', IONQ: 'IonQ', BTC: '比特幣', KOSPI: '韓股', NIKKEI: '日股', STOXX: '歐股600', US10Y: '美國10年債', WTI: '西德州原油' };
const YH = { SOX: '^SOX', IXIC: '^IXIC', SPX: '^GSPC', DJI: '^DJI', BTC: 'BTC-USD', KOSPI: '^KS11', NIKKEI: '^N225', STOXX: '^STOXX', US10Y: '^TNX', WTI: 'CL=F' };
const isTW = s => /^\d{4,6}[A-Z]?$/.test(s);
const track = [...new Set([...news.map(x => x.track).filter(Boolean), 'TAIEX', 'TPEX', '2330', 'SOX', 'IXIC', 'SPX', 'NVDA', 'MU', 'TSM', 'US10Y', 'WTI'])];
const stocks = track.filter(isTW), foreign = track.filter(s => !isTW(s) && s !== 'TAIEX' && s !== 'TPEX');
const need = {}; // 每個標的最早要從哪一天開始有價格
for (const x of news) if (x.track && x.base && (!need[x.track] || x.base < need[x.track])) need[x.track] = x.base;
const first = Object.entries(need).filter(([s]) => isTW(s) || s === 'TAIEX' || s === 'TPEX').map(([, d]) => d).sort()[0] || addDay(today, -30);

// ---------- 證交所、櫃買中心：每月指數 ----------
const months = []; for (let d = first.slice(0, 7); d <= today.slice(0, 7); d = addDay(d + '-28', 5).slice(0, 7)) months.push(d);
const wantMonth = (s, m) => m === today.slice(0, 7) || (m === addDay(today, -7).slice(0, 7)) || !Object.keys(px[s] || {}).some(d => d.startsWith(m));
await step('加權指數', async () => {
  for (const m of months.filter(m => wantMonth('TAIEX', m))) {
    const j = await get(`https://www.twse.com.tw/rwd/zh/afterTrading/FMTQIK?date=${flat(m)}01&response=json`, { json: 1, gap: 3500 });
    for (const r of j.data || []) { const d = roc(r[0]), c = num(r[4]); if (d && c) { put('TAIEX', d, c); turn[d] = [d, Math.round(num(r[2]) / 1e8)]; } }
  }
});
await step('櫃買指數', async () => {
  for (const m of months.filter(m => wantMonth('TPEX', m))) {
    const j = await get(`https://www.tpex.org.tw/www/zh-tw/indexInfo/inx?date=${m.replace('-', '%2F')}%2F01&id=&response=json`, { json: 1, gap: 2500 });
    for (const r of j.tables?.[0]?.data || []) { const d = String(r[0]).replaceAll('/', '-'), c = num(r[4]); if (/^\d{4}-\d\d-\d\d$/.test(d) && c) put('TPEX', d, c); }
  }
});

// ---------- 個股收盤：每個交易日抓一次全市場，只留追蹤的 ----------
const days = Object.keys(px.TAIEX || {}).filter(d => d >= first).sort();
const lack = (d, m) => stocks.some(s => (!mkt[s] || mkt[s] === m) && d >= (need[s] || addDay(today, -10)) && px[s]?.[d] === undefined);
const table = async (m, d) => {
  if (m === 'twse') {
    const j = await get(`https://www.twse.com.tw/rwd/zh/afterTrading/MI_INDEX?date=${flat(d)}&type=ALLBUT0999&response=json`, { json: 1, gap: 3500 });
    const t = (j.tables || []).find(t => /每日收盤行情/.test(t.title || '')); if (!t?.data?.length) return null;
    const c = t.fields.indexOf('收盤價'); return new Map(t.data.map(r => [r[0].trim(), [r[1].trim(), num(r[c])]]));
  }
  const j = await get(`https://www.tpex.org.tw/www/zh-tw/afterTrading/otc?date=${d.replaceAll('-', '%2F')}&type=EW&id=&response=json`, { json: 1, gap: 2500 });
  const t = j.tables?.[0]; if (!t?.data?.length || roc(t.date) !== d) return null;
  return new Map(t.data.map(r => [r[0].trim(), [r[1].trim(), num(r[2])]]));
};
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
await step('三大法人', async () => {
  for (const d of recent.filter(d => !inst[d])) {
    const j = await get(`https://www.twse.com.tw/rwd/zh/fund/BFI82U?type=day&dayDate=${flat(d)}&response=json`, { json: 1, gap: 3500 });
    if (j.stat !== 'OK' || j.date !== flat(d)) continue;
    const v = k => (j.data || []).filter(r => r[0].startsWith(k)).reduce((a, r) => a + num(r[3]), 0) / 1e8;
    inst[d] = [d, r2(v('外資及陸資')), r2(v('投信')), r2(v('自營商')), r2(v('合計'))];
  }
});
await step('融資餘額', async () => {
  for (const d of recent.slice(-4).filter(d => !margin[d])) {
    const j = await get(`https://www.twse.com.tw/rwd/zh/marginTrading/MI_MARGN?date=${flat(d)}&selectType=MS&response=json`, { json: 1, gap: 3500 });
    const r = j.stat === 'OK' && j.date === flat(d) && j.tables?.[0]?.data?.find(r => r[0].startsWith('融資金額'));
    if (!r) continue;
    margin[d] = [d, r2(num(r[5]) / 1e5)];
    const p = days[days.indexOf(d) - 1]; if (p) margin[p] = [p, r2(num(r[4]) / 1e5)]; // 前一日以次日公布的數字為準
  }
});

// ---------- 期交所：三大法人台指期未平倉、微台 ----------
const csv = s => s.split(/\r?\n/).map(l => l.split(',').map(c => c.trim()));
const slash = d => d.replaceAll('-', '/');
await step('外資期貨未平倉', async () => {
  // 結束日還沒有資料時，期交所會回一頁錯誤訊息，所以依序往前一個交易日試
  const ends = [...new Set([today, ...days.slice(-3).reverse()])];
  let rows, c = -1, seen = '';
  for (const e of ends) {
    const s = await get('https://www.taifex.com.tw/cht/3/futContractsDateDown', { big5: 1, gap: 1500, body: `queryStartDate=${slash(addDay(e, -25))}&queryEndDate=${slash(e)}&commodityId=TXF` });
    rows = csv(s); c = rows[0].indexOf('多空未平倉口數淨額');
    if (c >= 0) break;
    seen = s.replace(/<[^>]+>/g, ' ').replace(/\s+/g, ' ').slice(0, 120);
    console.log('期交所', e, '沒有資料：', seen);
  }
  if (c < 0) throw new Error('期交所沒有回傳資料');
  for (const r of rows.slice(1)) {
    if (!/^\d{4}\/\d\d\/\d\d$/.test(r[0]) || r[1] !== '臺股期貨') continue;
    const d = r[0].replaceAll('/', '-'), i = r[2].startsWith('外資') ? 1 : r[2] === '投信' ? 2 : 3;
    (oi[d] ||= [d, null, null, null])[i] = num(r[c]);
  }
});
await step('微台', async () => {
  // 夜盤記在下一個交易日底下，週末、連假時日期會往後跳，所以先往後幾天查，查不到再退回今天
  let rows = [];
  for (const n of [4, 3, 2, 1, 0, -1]) {
    const s = await get('https://www.taifex.com.tw/cht/3/futDataDown', { big5: 1, gap: 1200, body: `down_type=1&commodity_id=TMF&commodity_id2=&queryStartDate=${slash(addDay(today, n - 12))}&queryEndDate=${slash(addDay(today, n))}` });
    rows = csv(s).filter(r => /^\d{4}\/\d\d\/\d\d$/.test(r[0]) && /^\d{6}$/.test(r[2]) && num(r[6]));
    if (rows.length) { console.log('微台查到', addDay(today, n)); break; }
  }
  if (!rows.length) throw new Error('沒有資料');
  const pick = night => { const a = rows.filter(r => (r[17] === '盤後') === night), d = a.map(r => r[0]).sort().at(-1), r = a.filter(r => r[0] === d).sort((x, y) => x[2].localeCompare(y[2]))[0]; return r && [d.replaceAll('/', '-'), r[2], ...[3, 4, 5, 6, 7].map(i => num(r[i]))]; };
  tmf = { day: pick(false), night: pick(true) }; // [交易日, 合約, 開, 高, 低, 收, 漲跌]
});

// ---------- 國外指數與個股（Yahoo Finance 收盤） ----------
for (const s of foreign) await step(LABEL[s] || s, async () => {
  const j = await get(`https://query1.finance.yahoo.com/v8/finance/chart/${encodeURIComponent(YH[s] || s)}?range=3mo&interval=1d`, { json: 1, gap: 400 });
  const q = j.chart?.result?.[0]; if (!q?.timestamp) throw new Error(j.chart?.error?.description || '沒有資料');
  const f = new Intl.DateTimeFormat('en-CA', { timeZone: q.meta.exchangeTimezoneName }), end = q.meta.currentTradingPeriod?.regular, now = Date.now() / 1000;
  const open = end && now >= end.start && now < end.end ? f.format(end.start * 1000) : ''; // 還在交易的那一天先不存
  q.timestamp.forEach((t, i) => { const d = f.format(t * 1000), c = q.indicators.quote[0].close[i]; if (c != null && d !== open) put(s, d, r2(c)); });
  names[s] = LABEL[s] || q.meta.shortName || s;
});
names.TAIEX = '大盤'; names.TPEX = '櫃買';

// ---------- 新聞標題（來源、篩選、去重複都在 news.mjs；只存標題、來源、連結） ----------
const ent = s => s.replace(/<!\[CDATA\[([\s\S]*?)\]\]>/g, '$1').replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/&quot;/g, '"').replace(/&apos;/g, "'").replace(/&#x([0-9a-f]+);/gi, (_, n) => String.fromCodePoint(parseInt(n, 16))).replace(/&#(\d+);/g, (_, n) => String.fromCodePoint(+n)).replace(/&nbsp;/g, ' ').replace(/&amp;/g, '&').replace(/<[^>]+>/g, '').replace(/\s+/g, ' ').trim();
const tag = (s, t) => { const m = s.match(new RegExp(`<${t}[^>]*>([\\s\\S]*?)</${t}>`)); return m ? ent(ent(m[1])) : ''; };
const when = (s, tz = '') => { s = s.replace(/^(\w{3}),(\d)/, '$1, $2'); if (/^\d{4}-\d\d-\d\d[T ]\d\d:\d\d:\d\d$/.test(s)) s = s.replace(' ', 'T') + (tz || '+08:00'); return new Date(s); };
const cut = Date.now() - 72 * 36e5, headErr = [], seen = new Map(), skip = /^(美時)$/;
const flatOld = read(F.head, { items: [] }).items.flatMap(({ m = [], a0, at0, n, ...x }) => [{ ...x, at: at0 || x.at }, ...m]);
for (const x of flatOld) if (x.k && Date.parse(x.at) > cut) seen.set(x.u, x);
const hadOld = seen.size;
const twNames = [...stocks.map(s => (names[s] || '').replace(/-.*$/, '')), '台達電', '緯創', '日月光', '奇鋐', '世芯', '技嘉', '智邦', '群創', '友達'].filter(n => n.length > 1 && !skip.test(n));
const NM = new RegExp(twNames.join('|')), stat = {};
const feed = async ([src, kind, url, o = {}]) => {
  try {
    const s = await get(url), c = stat[src] ||= [0, 0]; let n = 0;
    for (const m of s.matchAll(/<(item|entry)[\s>]([\s\S]*?)<\/\1>/g)) {
      let t = tag(m[2], 'title'); const u = tag(m[2], 'link') || (m[2].match(/<link[^>]*href="([^"]+)/) || [])[1] || '', d = when(tag(m[2], 'pubDate') || tag(m[2], 'dc:date') || tag(m[2], 'updated'), o.tz);
      if (!t || !/^https?:\/\//.test(u) || isNaN(d)) continue;
      n++; c[0]++;
      if (d > Date.now() + 36e5 || +d < cut || seen.has(u) || !keep(t, kind, o, NM)) continue;
      t = clean(t, o); c[1]++;
      const x = { t, s: src, u, at: stamp(d), k: kind };
      if (kind === 'tr') x.t = t.length > 230 ? t.slice(0, 230).replace(/\s+\S*$/, '') + '…' : t;
      if (src === '聯準會') { const z = fedTitle(t); if (z) x.z = z; }
      seen.set(u, x);
    }
    if (!n) throw new Error('沒有讀到新聞');
  } catch (e) { headErr.push(src); console.log('✗ 新聞', src, url.slice(0, 60), e.message); }
};
for (let i = 0; i < FEEDS.length; i += 6) await Promise.all(FEEDS.slice(i, i + 6).map(feed));
// 公司重大訊息：證交所、櫃買中心每天公布的前一日清單
for (const [url, c, n, d, t, j] of [['https://openapi.twse.com.tw/v1/opendata/t187ap04_L', '公司代號', '公司名稱', '發言日期', '發言時間', '主旨 '], ['https://www.tpex.org.tw/openapi/v1/mopsfin_t187ap04_O', 'SecuritiesCompanyCode', 'CompanyName', '發言日期', '發言時間', '主旨']]) try {
  for (const r of await get(url, { json: 1 })) {
    const cjk = s => String(s ?? '').replace(/[ \t\r\n]+/g, ' ').replace(/([\u4e00-\u9fff，。、：；（）]) (?=[\u4e00-\u9fff，。、：；（）])/g, '$1').trim(), subj = cjk(r[j] ?? r['主旨'] ?? r['主旨 ']), m = String(r[d]).match(/^(\d{3})(\d\d)(\d\d)$/), h = String(r[t]).padStart(6, '0');
    if (!m || !keepNotice(r[c], subj, new Set(stocks))) continue;
    const at = `${+m[1] + 1911}-${m[2]}-${m[3]}T${h.slice(0, 2)}:${h.slice(2, 4)}:${h.slice(4)}+08:00`, u = `https://mops.twse.com.tw/mops/#/web/t05st01?co=${r[c]}&t=${m[2]}${m[3]}${h}`;
    if (Date.parse(at) > cut && !seen.has(u)) seen.set(u, { t: `${r[n].trim()}（${r[c]}）${subj.replace(/^(公告)?本公司|^公告/, '').slice(0, 60)}`, s: '公開資訊觀測站', u, at, k: 'of', d: cjk(String(r['說明'] ?? '').replace(/\r?\n(?=\d+\.)/g, '¶').replace(/\r?\n/g, '')).replace(/¶/g, '\n').slice(0, 900) });
  }
} catch (e) { headErr.push('公開資訊觀測站'); console.log('✗ 重大訊息', e.message); }
// 英文標題機器翻譯；公司名或數字對不上就不用，保留英文
let chars = 0, okT = 0, badT = 0;
for (const x of [...seen.values()].filter(x => (x.k === 'en' || x.k === 'tr' || x.s === '聯準會') && !x.z && !x.nz).sort((a, b) => b.at.localeCompare(a.at)).slice(0, 45)) {
  if (chars + x.t.length > 4600) break;
  try {
    const j = await get(`https://api.mymemory.translated.net/get?q=${encodeURIComponent(x.t)}&langpair=en|zh-TW`, { json: 1, gap: 300 });
    if (j.quotaFinished || +j.responseStatus !== 200) { console.log('翻譯額度用完，先放英文'); break; }
    chars += x.t.length; const z = polish(j.responseData?.translatedText || '');
    if (goodTranslation(x.t, z)) { x.z = z; okT++; } else { x.nz = 1; badT++; console.log('不採用譯文：', x.t.slice(0, 80), '→', z.slice(0, 60)); }
  } catch (e) { console.log('翻譯失敗', e.message); break; }
}
const nHead = seen.size - hadOld, items = group([...seen.values()], 0.26).slice(0, 320).map(x => x.m?.length > 14 ? { ...x, n: x.m.length, m: x.m.slice(0, 14) } : x);
console.log('新聞', Object.entries(stat).map(([k, v]) => `${k}${v[1]}/${v[0]}`).join('、'), `｜譯文採用${okT}、不採用${badT}`);

// ---------- 存檔 ----------
const tail = (o, n = 90) => Object.entries(o).filter(([, v]) => v !== undefined).sort((a, b) => a[0].localeCompare(b[0])).slice(-n);
const rows = (o, n = 30) => Object.values(o).sort((a, b) => a[0].localeCompare(b[0])).slice(-n);
const out = { px: Object.fromEntries(track.filter(s => px[s]).map(s => [s, tail(px[s])])), names: Object.fromEntries(track.map(s => [s, names[s] || LABEL[s] || s])), mkt, turn: rows(turn), inst: rows(inst), oi: rows(oi), margin: rows(margin), tmf };
const line = (o, pre) => '{' + pre + Object.entries(o).map(([k, v]) => `\n${JSON.stringify(k)}:` + (k === 'px' ? '{' + Object.entries(v).map(([s, a]) => `\n${JSON.stringify(s)}:${JSON.stringify(a)}`).join(',') + '}' : JSON.stringify(v))).join(',') + '\n}\n';
const { updated: _u, err: _e, ...was } = old;
const changed = JSON.stringify(was) !== JSON.stringify(out) || JSON.stringify(old.err || []) !== JSON.stringify(err);
if (Object.keys(out.px).length && (changed || nHead)) {
  fs.mkdirSync('data', { recursive: true });
  fs.writeFileSync(F.market, line({ err, ...out }, `"updated":"${stamp(new Date())}",`));
  fs.writeFileSync(F.head, `{"updated":"${stamp(new Date())}","src":${JSON.stringify([...new Set([...FEEDS.map(f => f[0]), '公開資訊觀測站'])])},"err":${JSON.stringify([...new Set(headErr)])},"items":[\n` + items.map(x => JSON.stringify(x)).join(',\n') + '\n]}\n');
}
const lastOf = s => Object.entries(px[s] || {}).filter(([, v]) => v).sort((a, b) => a[0].localeCompare(b[0])).at(-1);
console.log('\n大盤', lastOf('TAIEX'), '台積電', lastOf('2330'), '費半', lastOf('SOX'), '\n法人', rows(inst).at(-1), '期貨', rows(oi).at(-1), '融資', rows(margin).at(-1), '\n微台', JSON.stringify(tmf), `\n新標題 ${nHead} 則，去重複後共 ${items.length} 組`, err.length ? '\n沒抓到：' + err.join('；') : '\n全部抓到');
for (const s of track) { const b = need[s]; if (b && px[s] && px[s][b] === undefined) console.log('缺基準日價格', s, b); if (!px[s]) console.log('完全沒有價格', s); }
if (!px.TAIEX) process.exit(1);
