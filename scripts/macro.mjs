// 經濟指標：最近一次公布的數字、市場預期、前值，還有接下來要公布的日期
// 國外：Nasdaq 經濟日曆（有預期值）；台灣：主計總處「中華民國統計資訊網」、中央銀行、中經院的官方頁面
// 由 GitHub 更新時執行（update.mjs）。Netlify 連不上 Nasdaq，所以網頁不能當場抓。每個指標只留最近一次
import { stamp } from './news.mjs';

const CAL = d => `https://api.nasdaq.com/api/calendar/economicevents?date=${d}`;
const STAT = 'https://www.stat.gov.tw/';
const day = (d, n) => new Date(Date.parse(d.slice(0, 10) + 'T00:00:00Z') + n * 864e5).toISOString().slice(0, 10);

// ---------- 國外要追蹤的指標 ----------
// [國家, 日曆上的英文名稱, 代號, 中文名稱, 重要性1到5, 單位, 說明, 種類]
// 種類 y：同名的兩列是年增和月增，以年增為主；m：以月增為主；n：挑不是百分比的那列；p：挑百分比那列；e：只有時間沒有數字
const US = 'United States', CN = 'China', JP = 'Japan', KR = 'South Korea', EU = 'Euro Zone', UK = 'United Kingdom';
const ZH = { [US]: '美國', [CN]: '中國', [JP]: '日本', [KR]: '韓國', [EU]: '歐元區', [UK]: '英國' };
const FOREIGN = [
  [US, 'Fed Interest Rate Decision', 'us.fed', '聯準會利率（區間上限）', 5, '', '利率越高，科技股的評價壓力越大'],
  [US, 'FOMC Meeting Minutes', 'us.min', '聯準會會議紀錄', 4, '', '', 'e'],
  [US, 'CPI', 'us.cpi', 'CPI年增', 5, '', '消費者物價，越高升息壓力越大', 'y'],
  [US, 'Core CPI', 'us.ccpi', '核心CPI年增', 5, '', '扣掉食物和能源的物價', 'y'],
  [US, 'PCE Price Index', 'us.pce', 'PCE物價年增', 4, '', '聯準會最看重的物價', 'y'],
  [US, 'Core PCE Price Index', 'us.cpce', '核心PCE物價年增', 5, '', '聯準會最看重，扣掉食物和能源', 'y'],
  [US, 'PPI', 'us.ppi', 'PPI年增', 4, '', '生產者物價，會慢慢傳到CPI', 'y'],
  [US, 'Core PPI', 'us.cppi', '核心PPI年增', 3, '', '', 'y'],
  [US, 'Nonfarm Payrolls', 'us.nfp', '非農新增就業', 5, '萬人', '每月多了多少工作，看景氣也看升息'],
  [US, 'Unemployment Rate', 'us.un', '失業率', 4, '', '越低代表就業越熱'],
  [US, 'Average Hourly Earnings', 'us.ahe', '平均時薪年增', 3, '', '薪資漲太快會推升物價', 'y'],
  [US, 'ADP Nonfarm Employment Change', 'us.adp', 'ADP民間新增就業', 3, '萬人', '非農公布前的參考'],
  [US, 'Initial Jobless Claims', 'us.ijc', '初領失業金人數', 3, '萬人', '每週公布，越低代表越少人被裁員'],
  [US, 'JOLTS Job Openings', 'us.jolts', 'JOLTS職缺', 3, '萬個', '企業還想找多少人'],
  [US, 'GDP', 'us.gdp', 'GDP季增年率', 4, '', '經濟成長速度'],
  [US, 'Retail Sales', 'us.rs', '零售銷售月增', 4, '', '美國人花錢的力道', 'm'],
  [US, 'ISM Manufacturing PMI', 'us.ism', 'ISM製造業指數', 4, '', '50以上是擴張'],
  [US, 'ISM Non-Manufacturing PMI', 'us.isms', 'ISM服務業指數', 4, '', '50以上是擴張'],
  [US, 'CB Consumer Confidence', 'us.cb', '消費者信心（經濟諮商會）', 3, '', '越高代表越敢花錢'],
  [US, 'Michigan Consumer Sentiment', 'us.mi', '消費者信心（密西根大學）', 3, '', '越高代表越敢花錢'],
  [US, 'Michigan 1-Year Inflation Expectations', 'us.mie', '民眾預期1年後的通膨', 3, '', '密西根大學調查'],
  [US, 'Industrial Production', 'us.ip', '工業生產月增', 2, '', '', 'm'],
  [US, 'Durable Goods Orders', 'us.dg', '耐久財訂單月增', 2, '', '企業買設備的意願'],
  [US, 'Chicago PMI', 'us.chi', '芝加哥PMI', 2, '', '50以上是擴張'],
  [US, 'Philadelphia Fed Manufacturing Index', 'us.phi', '費城製造業指數', 2, '', '0以上是擴張'],
  [US, 'NY Empire State Manufacturing Index', 'us.ny', '紐約製造業指數', 2, '', '0以上是擴張'],
  [US, 'Housing Starts', 'us.hs', '新屋開工（換算全年）', 2, '萬戶', '對利率很敏感', 'n'],
  [US, 'Existing Home Sales', 'us.eh', '成屋銷售（換算全年）', 2, '萬戶', '對利率很敏感', 'n'],
  [US, 'Trade Balance', 'us.tb', '貿易收支', 2, '億美元', '負的是逆差'],
  [CN, 'Manufacturing PMI', 'cn.pmi', '官方製造業PMI', 4, '', '50以上是擴張'],
  [CN, 'Non-Manufacturing PMI', 'cn.nmi', '官方非製造業PMI', 2, '', '50以上是擴張'],
  [CN, 'RatingDog Manufacturing PMI', 'cn.rd', '民間製造業PMI（RatingDog）', 3, '', '50以上是擴張'],
  [CN, 'CPI', 'cn.cpi', 'CPI年增', 3, '', '', 'y'],
  [CN, 'PPI', 'cn.ppi', 'PPI年增', 3, '', ''],
  [CN, 'Exports', 'cn.ex', '出口年增（美元計價）', 3, '', '', 'p'],
  [CN, 'Imports', 'cn.im', '進口年增（美元計價）', 2, '', '', 'p'],
  [CN, 'Trade Balance (USD)', 'cn.tb', '貿易順差', 2, '億美元', ''],
  [CN, 'Industrial Production', 'cn.ip', '工業生產年增', 3, '', ''],
  [CN, 'Retail Sales', 'cn.rs', '零售銷售年增', 3, '', ''],
  [CN, 'Fixed Asset Investment', 'cn.fai', '固定資產投資年增（今年累計）', 2, '', ''],
  [CN, 'GDP', 'cn.gdp', '經濟成長率（年增）', 4, '', '', 'y'],
  [JP, 'BoJ Interest Rate Decision', 'jp.boj', '日本央行利率', 5, '', '升息會讓借日圓買股票的錢回流'],
  [JP, 'National Core CPI', 'jp.cpi', '核心CPI年增', 3, '', '日本央行最看重的物價'],
  [JP, 'Tokyo Core CPI', 'jp.tk', '東京核心CPI年增', 3, '', '全國物價的領先參考'],
  [JP, 'GDP Annualized', 'jp.gdp', 'GDP季增年率', 3, '', ''],
  [JP, 'Tankan Large Manufacturers Index', 'jp.tan', '短觀大型製造業指數', 3, '', '0以上代表看好的企業較多'],
  [JP, 'Exports', 'jp.ex', '出口年增', 2, '', '', 'p'],
  [KR, 'Exports', 'kr.ex', '出口年增', 4, '', '晶片比重高，常拿來對照台股', 'p'],
  [KR, 'Interest Rate Decision', 'kr.rate', '韓國央行利率', 3, '', ''],
  [KR, 'CPI', 'kr.cpi', 'CPI年增', 2, '', '', 'y'],
  [EU, 'Deposit Facility Rate', 'eu.ecb', '歐洲央行存款利率', 4, '', ''],
  [EU, 'CPI', 'eu.cpi', 'CPI年增', 3, '', '', 'y'],
  [EU, 'Core CPI', 'eu.ccpi', '核心CPI年增', 3, '', '', 'y'],
  [EU, 'HCOB Eurozone Manufacturing PMI', 'eu.pmi', '製造業PMI', 2, '', '50以上是擴張'],
  [UK, 'BoE Interest Rate Decision', 'uk.boe', '英國央行利率', 2, '', ''],
].map(([c, e, k, n, w, u, h, g = '']) => ({ c, e: e.toLowerCase(), k, n, w, u, h, g }));
const PICK = new Map(FOREIGN.map(x => [x.c + '|' + x.e, x])), PICKK = new Set(FOREIGN.filter(x => x.g === 'e').map(x => x.k));

// ---------- 數字 ----------
const SCALE = { K: 1e3, M: 1e6, B: 1e9, T: 1e12 }, UNIT = { 萬人: 1e4, 萬個: 1e4, 萬戶: 1e4, 億美元: 1e8 };
const raw = s => { const m = String(s ?? '').replace(/&nbsp;|\u00a0|,/g, '').trim().match(/^(-?\d+(?:\.\d+)?)\s*([KMBT%]?)$/); return m ? { v: +m[1] * (SCALE[m[2]] || 1), pct: m[2] === '%', big: m[2] in SCALE } : null; };
const comma = (v, n) => v.toLocaleString('en-US', { maximumFractionDigits: n });
export const show = (r, u) => { // 換成台灣習慣的單位：181K → 18.1萬人、-120.30B → -1,203億美元
  if (!r) return '';
  if (UNIT[u]) { const v = r.v / UNIT[u]; return comma(v, Math.abs(v) >= 1000 ? 0 : 1) + u; }
  return comma(r.v, 2) + (r.pct ? '%' : u);
};
const cmp = (a, f) => (a && f ? Math.sign(+(a.v - f.v).toFixed(6)) : null); // 1 高於預期、-1 低於、0 一樣

// 日曆標的日期比美東時間晚一天（標 12/31 的，是美東 12/30 的事），時間是美東時間；換成台灣時間
const nyOff = d => +new Intl.DateTimeFormat('en-US', { timeZone: 'America/New_York', timeZoneName: 'shortOffset' }).formatToParts(d).find(p => p.type === 'timeZoneName').value.replace('GMT', '') || 0;
export const twTime = (d, hm) => { const z = new Date(`${day(d, -1)}T${hm}:00Z`); return isNaN(z) ? '' : stamp(new Date(+z - nyOff(z) * 36e5)); };

// 一天的日曆 → [{x 指標設定, t 時間, a, f, p, m 另一個數字}]
export function readDay(d, rows) {
  const by = new Map();
  for (const r of rows || []) {
    const x = PICK.get(r.country + '|' + String(r.eventName).trim().toLowerCase()), t = /^\d\d:\d\d$/.test(r.gmt) ? twTime(d, r.gmt) : '';
    if (!x || !t) continue;
    const k = x.k + '|' + t; if (!by.has(k)) by.set(k, { x, t, r: [] });
    by.get(k).r.push({ a: raw(r.actual), f: raw(r.consensus), p: raw(r.previous) });
  }
  return [...by.values()].map(({ x, t, r }) => {
    let [main, more] = r;
    if (x.g === 'n') { r = r.filter(y => (y.a || y.p) && !(y.a || y.p).pct); [main] = r; more = null; }
    if (x.g === 'p') { r = r.filter(y => (y.a || y.p)?.pct); [main] = r; more = null; }
    if (/[ym]/.test(x.g)) {
      if (r.length === 2) { // 日曆沒寫哪個是年增。年增的幅度通常大很多；差不到 2.5 倍就分不清楚，不用
        const size = y => ['a', 'f', 'p'].reduce((s, k) => s + Math.abs(y[k]?.v || 0), 0), [b, s] = [...r].sort((p, q) => size(q) - size(p));
        if (size(b) < size(s) * 2.5 || !size(b)) return null;
        [main, more] = x.g === 'y' ? [b, s] : [s, b];
      } else if (r.length === 1 && x.g === 'm') more = null; else return null;
    } else more = null;
    return main || x.g === 'e' ? { x, t, ...(main || {}), more } : null;
  }).filter(Boolean);
}
const item = ({ x, t, a, f, p, more }) => {
  const o = { k: x.k, c: ZH[x.c], n: x.n, w: x.w, t };
  if (a) o.a = show(a, x.u); if (f) o.f = show(f, x.u); if (p) o.p = show(p, x.u);
  if (a && f) o.d = cmp(a, f); // 和預期比
  if (a && p) o.q = cmp(a, p); // 和前值比
  if (more && (more.a || more.p)) o.x = { n: x.g === 'y' ? '月增' : '年增', ...(more.a ? { a: show(more.a, '') } : {}), ...(more.f ? { f: show(more.f, '') } : {}), ...(more.p ? { p: show(more.p, '') } : {}) };
  if (x.h) o.h = x.h;
  return o;
};

// ---------- 台灣 ----------
// [代號, 頁面, 圖表標題, 中文名稱, 重要性, 單位, 發布時間表上的項目, 說明, 特別算法]
const P = { gdp: 'Point.aspx?sid=t.1&n=3580&sms=11480', cpi: 'Point.aspx?sid=t.2&n=3581&sms=11480', un: 'Point.aspx?sid=t.3&n=3582&sms=11480', ord: 'Point.aspx?sid=t.6&n=3584&sms=11480', ex: 'Point.aspx?sid=t.7&n=3586&sms=11480', fx: 'Point.aspx?sid=t.10&n=3589&sms=11480', li: 'Point.aspx?sid=t.11&n=3590&sms=11480' };
const TW = [
  ['tw.ord', P.ord, /^外銷訂單/, '外銷訂單年增', 5, '%', /^外銷訂單/, '國外下的單，通常比出口早1到3個月', 'yoy'],
  ['tw.ex', P.ex, /^出口年增率/, '出口年增', 5, '%', /進出口貿易/, '以美元計價'],
  ['tw.im', P.ex, /^進口年增率/, '進口年增', 2, '%', /進出口貿易/, ''],
  ['tw.li', P.li, /^景氣對策信號/, '景氣對策信號', 4, '分', /景氣對策信號/, '38分以上是紅燈，代表景氣熱', 'light'],
  ['tw.lead', P.li, /^景氣領先指標不含趨勢/, '景氣領先指標', 3, '點', /景氣動向指標/, '看未來幾個月的方向，要看是升還是降'],
  ['tw.cpi', P.cpi, /^消費者物價指數年增率/, 'CPI年增', 4, '%', /^消費者物價指數/, '2%是一般說的通膨警戒線'],
  ['tw.ccpi', P.cpi, /^核心CPI年增率/, '核心CPI年增', 3, '%', /^消費者物價指數/, '扣掉蔬果和能源的物價'],
  ['tw.ppi', P.cpi, /^生產者物價指數年增率/, 'PPI年增', 2, '%', /^生產者物價指數/, ''],
  ['tw.gdp', P.gdp, /^經濟成長率\(yoy\)/, '經濟成長率（年增）', 4, '%', /國民所得概估|經濟成長率/, ''],
  ['tw.un', P.un, /^失業率(?!\()/, '失業率', 3, '%', /失業率/, ''],
  ['tw.ip', P.ord, /^工業生產指數年增率/, '工業生產年增', 3, '%', /^工業生產/, ''],
  ['tw.rt', P.ord, /^零售業營業額年增率/, '零售業營業額年增', 2, '%', /零售/, '國內消費的力道'],
  ['tw.m1b', P.fx, /M1B\)?年增率/, 'M1B年增', 3, '%', /貨幣機構存款/, '股市的資金活水，低於M2叫死亡交叉'],
  ['tw.m2', P.fx, /M2\)?年增率/, 'M2年增', 2, '%', /貨幣機構存款/, ''],
  ['tw.fx', P.fx, /^外匯存底/, '外匯存底', 2, '億美元', /^外匯存底/, ''],
];
const LIGHT = v => (v >= 38 ? '紅燈' : v >= 32 ? '黃紅燈' : v >= 23 ? '綠燈' : v >= 17 ? '黃藍燈' : '藍燈');
const n2 = v => comma(v, 2), val = s => +String(s).replace(/,/g, '');
const chart = h => { const m = h.match(/hidChartData" value="([^"]*)"/); return m ? JSON.parse(m[1].replace(/&quot;/g, '"').replace(/&#39;/g, "'").replace(/&amp;/g, '&')) : []; };
export function vue(b) { // 發布時間表的資料寫在網頁的程式裡，把那一段 JSON 切出來
  const s = b.indexOf('var VueData = ') + 14; if (s < 14) return null;
  for (let j = s, d = 0, q = false; j < b.length; j++) { const c = b[j]; if (q) { if (c === '\\') j++; else if (c === '"') q = false; } else if (c === '"') q = true; else if (c === '{') d++; else if (c === '}' && !--d) return JSON.parse(b.slice(s, j + 1)); }
  return null;
}
// 時間表 → 某個項目每一次的 [台灣時間, 資料是哪一期]
const plan = (v, re) => (v?.list || []).filter(x => re.test(x.name) && !/服務業|營造|進、出口物價/.test(x.name)).flatMap(x => x.timedatas.flatMap((a, i) => a.map(y => {
  const n = v.year + 1911 + Math.floor((v.month - 1 + i) / 12), m = (v.month - 1 + i) % 12 + 1, d = parseInt(y.date, 10);
  return d ? [`${n}-${String(m).padStart(2, '0')}-${String(d).padStart(2, '0')}T${/^\d\d:\d\d$/.test(y.time) ? y.time : '16:00'}:00+08:00`, y.notice.replace(/[()（）]/g, '')] : null;
}))).filter(Boolean).sort((a, b) => a[0].localeCompare(b[0]));
const code = s => { const q = s.match(/(\d+)年第(\d)季/), m = s.match(/(\d+)年(\d+)月/); return q ? `${q[1]}Q${q[2]}` : m ? m[1] + m[2].padStart(2, '0') : ''; }; // 115年11月 → 11511
const short = s => s.replace(/^\d+年/, '');

export async function taiwan({ get, log = () => {}, now = Date.now() }) {
  const page = {}, err = [], out = [], next = [], iso = stamp(new Date(now));
  const load = async (k, u) => { try { page[k] = await get(u); } catch (e) { err.push(k); log('✗ 指標', k, e.message); } };
  for (const u of new Set(TW.map(r => r[1]))) await load(u, STAT + u);
  await load('plan', STAT + 'News_NoticeCalendar.aspx?n=3717&page=1&PageSize=200&Dept=all');
  await load('cbc', 'https://www.cbc.gov.tw/tw/lp-640-1.html');
  await load('pmi', 'https://www.cier.edu.tw/eco_cat/pmi-ch/');
  let sched = null; try { sched = vue(page.plan || ''); } catch (e) { log('✗ 發布時間表', e.message); }
  const charts = Object.fromEntries(Object.entries(page).filter(([k]) => k.startsWith('Point')).map(([k, h]) => { try { return [k, chart(h)]; } catch { return [k, []]; } }));
  for (const [k, u, re, n, w, unit, pl, h, how] of TW) {
    const c = (charts[u] || []).find(x => re.test(x.Title) && /月$|季$/.test(x.data?.[0]?.Title || '')), D = c?.data || [];
    if (!D[0] || isNaN(val(D[0].Value))) { if (page[u]) { err.push(n); log('✗ 指標', n, '頁面上找不到'); } continue; }
    const at = plan(sched, pl), id = code(D[0].Title), when = at.filter(r => r[1].includes(id) && r[0] <= iso).at(-1), nx = at.find(r => r[0] > iso);
    const o = { k, c: '台灣', n, w, t: when?.[0] || '', m: short(D[0].Title) }, v = i => val(D[i]?.Value);
    if (how === 'yoy') { const y = i => (v(i) / v(i + 12) - 1) * 100; o.a = n2(+y(0).toFixed(1)) + '%'; o.p = n2(+y(1).toFixed(1)) + '%'; o.x = { n: '金額', a: comma(v(0) / 100, 0) + '億美元', p: comma(v(1) / 100, 0) + '億美元' }; }
    else if (how === 'light') { o.a = `${v(0)}分 ${LIGHT(v(0))}`; o.p = `${v(1)}分 ${LIGHT(v(1))}`; }
    else if (k === 'tw.fx') { o.a = comma(v(0) * 10, 0) + unit; o.p = comma(v(1) * 10, 0) + unit; }
    else { o.a = n2(v(0)) + unit; o.p = n2(v(1)) + unit; }
    o.q = Math.sign(val(o.a.replace(/[^\d.,-].*$/, '')) - val(o.p.replace(/[^\d.,-].*$/, '')));
    if (k === 'tw.ex') { const g = (charts[u] || []).find(x => /^出口金額/.test(x.Title))?.data; if (g?.[0]?.Title === D[0].Title) o.x = { n: '金額', a: g[0].Value + '億美元', p: g[1].Value + '億美元' }; }
    if (h) o.h = h;
    out.push(o);
    if (nx) next.push({ k, c: '台灣', n, w, t: nx[0], p: o.a, ...(/^\d{5}$/.test(nx[1]) ? { m: +nx[1].slice(3) + '月' } : /^\d+Q\d$/.test(nx[1]) ? { m: `第${nx[1].slice(-1)}季` } : {}) });
  }
  // 央行利率：表格第一列是最近一次調整
  const r = page.cbc?.replace(/<[^>]+>/g, ' ').replace(/\s+/g, ' ').match(/短期融通利率 (20\d\d)\/(\d+)\/(\d+) ([\d.]+) [\d.]+ [\d.]+ 20\d\d\/\d+\/\d+ ([\d.]+)/);
  if (r) out.push({ k: 'tw.rate', c: '台灣', n: '央行重貼現率', w: 4, t: `${r[1]}-${r[2].padStart(2, '0')}-${r[3].padStart(2, '0')}`, a: +r[4] + '%', p: +r[5] + '%', q: Math.sign(r[4] - r[5]), h: '每季開會一次' }); else if (page.cbc) { err.push('央行利率'); log('✗ 央行利率 格式不對'); }
  // 中經院製造業 PMI：從新聞稿的句子讀（…指數回跌3.9個百分點至58.6%）。整體的數字會出現兩次以上，個別產業的只有一次
  const t = page.pmi?.replace(/<[^>]+>/g, ' ').replace(/\s+/g, ''), all = [...(t || '').matchAll(/PMI[^。]{0,40}?(升|揚|漲|增|跌|降|挫)(\d+\.\d)個百分點至(\d\d\.\d)%/g)], y = all.find(m => all.filter(z => z[3] === m[3]).length > 1), pm = t?.match(/(20\d\d)年(\d+)月台灣製造業採購經理人指數/);
  if (y && pm) { const a = +y[3], b = +(a + (/[升揚漲增]/.test(y[1]) ? -1 : 1) * y[2]).toFixed(1); out.push({ k: 'tw.pmi', c: '台灣', n: '製造業PMI（中經院）', w: 4, t: '', m: pm[2] + '月', a: String(a), p: String(b), q: Math.sign(a - b), h: '50以上是擴張' }); } else if (page.pmi) { err.push('中經院PMI'); log('✗ 中經院PMI 寫法變了，讀不到'); }
  return { out, next, err };
}

// 名稱、重要性和說明以這裡寫的為準，改了以後舊資料也會跟著變
const CFG = new Map([...FOREIGN.map(x => [x.k, { n: x.n, w: x.w, ...(x.h ? { h: x.h } : {}) }]), ...TW.map(r => [r[0], { n: r[3], w: r[4], ...(r[7] ? { h: r[7] } : {}) }]), ['tw.rate', { h: '每季開會一次' }], ['tw.pmi', { h: '50以上是擴張' }]]);

// ---------- 全部合起來 ----------
// back、ahead：日曆往前、往後抓幾天；tw：要不要看台灣的頁面（測試時可以關掉）
export async function macro({ get, old = {}, back = 3, ahead = 21, tw = true, batch = 5, log = () => {}, now = Date.now() }) {
  const today = stamp(new Date(now)).slice(0, 10), iso = stamp(new Date(now)), err = [];
  if (!old.now?.length) back = Math.max(back, 100); // 第一次：往前抓 100 天，每季的指標才有
  const days = []; for (let i = -back; i <= ahead + 1; i++) days.push(day(today, i));
  const todo = [...days], ev = [], bad = [], none = new Set(); let ok = 0;
  // 沒有事件的日子會回「查無資料」，但有事件的日子偶爾也會這樣回，所以多要幾次；日曆上的週日、週一本來就少，試兩次就好
  const rows = async d => { for (let i = 0, n = [0, 1].includes(new Date(d).getUTCDay()) ? 2 : 5; ; i++) { const j = await get(CAL(d), { json: 1, us: 1, ms: 8000 }); if (j?.data) return j.data.rows; if (i + 1 >= n) return null; await new Promise(r => setTimeout(r, 150 * (i + 1))); } };
  await Promise.all(Array.from({ length: batch }, async () => { for (let d; (d = todo.shift());) try { const r = await rows(d); ok++; r ? ev.push(...readDay(d, r)) : none.add(d); } catch (e) { bad.push(d); if (!ok && bad.length > 5) bad.push(...todo.splice(0)); } })); // 一開始就連不上，剩下的不用再試

  if (bad.length) { log('✗ 經濟日曆', bad.length + '天沒抓到', bad.slice(0, 5).join('、')); if (bad.length > days.length / 3) err.push('經濟日曆'); }
  const last = new Map((old.now || []).filter(x => CFG.has(x.k)).map(({ h, ...x }) => [x.k, { ...x, ...CFG.get(x.k) }])), put = x => { const o = last.get(x.k); if (!o || !x.t || x.t >= (o.t || '')) last.set(x.k, x); };
  for (const e of ev.filter(e => e.a).sort((a, b) => a.t.localeCompare(b.t))) put(item(e));
  // 接下來：還沒公布的；時間過了 12 小時內還沒有數字的，先標「等數字」
  const soon = stamp(new Date(now - 12 * 36e5)), got = new Set(days.filter(d => !bad.includes(d) && !none.has(d)));
  const apiDay = t => { const z = new Date(Date.parse(t)); return day(new Date(+z + nyOff(z) * 36e5).toISOString(), 1); }; // 台灣時間 → 日曆上標的日期
  let next = ev.filter(e => !e.a && (e.x.g === 'e' ? e.t > iso : e.t > soon)).map(item).map(x => (x.t <= iso ? { ...x, late: 1 } : x));
  // 這次沒拿到的那幾天，沿用上次的
  next.push(...(old.next || []).filter(x => !x.k.startsWith('tw.') && x.t > (PICKK.has(x.k) ? iso : soon) && !got.has(apiDay(x.t)) && !(last.get(x.k)?.t >= x.t)).map(x => (x.t <= iso ? { ...x, late: 1 } : x)));
  let at = old.tw || '';
  if (tw) {
    const due = (old.next || []).some(x => x.k.startsWith('tw.') && x.t <= iso); // 該公布的已經到時間
    if (!at || now - Date.parse(at) > 6 * 36e5 || due) { const r = await taiwan({ get, log, now }); r.out.forEach(put); next.push(...r.next); err.push(...r.err.filter(e => !e.startsWith('Point'))); if (r.err.some(e => e.startsWith('Point'))) err.push('統計資訊網'); if (r.out.length > 8) at = iso; else next.push(...(old.next || []).filter(x => x.k.startsWith('tw.') && !r.next.some(y => y.k === x.k))); }
    else next.push(...(old.next || []).filter(x => x.k.startsWith('tw.')));
  } else next.push(...(old.next || []).filter(x => x.k.startsWith('tw.')));
  const seen = new Set(), N = [...last.values()].sort((a, b) => (b.t || '').localeCompare(a.t || '') || b.w - a.w);
  next = next.filter(x => { const k = x.k + x.t; return !seen.has(k) && seen.add(k); }).sort((a, b) => a.t.localeCompare(b.t) || b.w - a.w);
  log(`經濟指標 ${N.length}項，接下來${next.length}個${err.length ? '，沒抓到：' + [...new Set(err)].join('、') : ''}`);
  return { updated: iso, tw: at, err: [...new Set(err)], now: N, next };
}
