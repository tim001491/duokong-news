// 網頁和判讀程式共用：算每條消息「消息後漲跌」，並決定要不要標「要重看」
globalThis.trackNews = (N, M, today) => {
  const IDX = new Set(['TAIEX', 'TPEX', 'SOX', 'IXIC', 'SPX', 'DJI', 'STOXX', 'KOSPI', 'NIKKEI']); // 指數門檻 3%，個股 5%
  const px = {}; for (const s in M?.px || {}) px[s] = M.px[s].filter(r => r[1]);
  const at = (s, d) => { const a = px[s] || []; for (let i = a.length - 1; i >= 0; i--) if (a[i][0] <= d) return a[i]; };
  const before = (s, d) => (px[s] || []).filter(r => r[0] < d).at(-1), last = s => (px[s] || []).at(-1);
  // 美股當天的收盤，台灣隔天清晨才出來：在台灣下午判讀時還沒看到，所以「上次判讀時的漲跌」要算到前一個收盤
  const TW = s => /^\d/.test(s) || ['TAIEX', 'TPEX', 'KOSPI', 'NIKKEI'].includes(s), seen = (s, d) => TW(s) ? at(s, d) : before(s, d);
  const md = d => +d.slice(5, 7) + '/' + +d.slice(8, 10);
  const items = N.items.map(x => {
    const o = { ...x }, dir = x.side === 'u' ? 1 : -1, T = IDX.has(x.track) ? 3 : 5, l = last(x.track);
    // 基準價：消息出來前最後一個收盤；還沒發生的事件，等日期到了再決定
    const b = x.base ? at(x.track, x.base) : x.ev && x.ev <= today ? (x.after ? at(x.track, x.ev) : before(x.track, x.ev)) : null;
    o.nm = M?.names?.[x.track] || x.track;
    if (b && l && l[0] > b[0]) {
      o.pc = Math.round((l[1] / b[1] - 1) * 1000) / 10;
      const c = seen(x.track, x.chk || x.date), r = o.pc * dir, r0 = c && c[0] > b[0] ? (c[1] / b[1] - 1) * 100 * dir : 0; // r0：上次判讀時的漲跌
      if (x.status === 'N' && r >= T && r0 < T) o.flag = '價格已動，可能已反映';
      else if (x.status !== 'N' && r <= -T && r0 > -T) o.flag = '走勢反過來了';
      else if (r <= -T / 2 && r0 > -T / 2) o.soon = true; // 走反超過門檻一半：網頁不標，只在判讀清單提醒
      if (o.flag) o.from = `消息前 ${b[1].toLocaleString('en-US')}，${md(l[0])} 收 ${l[1].toLocaleString('en-US')}`;
      o.say = Math.abs(o.pc) < .5 ? '幾乎沒動' : r > 0 ? (dir > 0 ? '有照利多走' : '有照利空走') : (dir > 0 ? '沒照利多走' : '沒照利空走');
    } else o.wait = x.ev && x.ev > today && !x.base ? `等${md(x.ev)}` : b ? '等下一次收盤' : '';
    if (!o.flag && x.ev && (x.after ? x.ev < today : x.ev <= today) && (x.chk || '') < x.ev) o.flag = '日期已到，要重新判讀';
    return o;
  });
  return { items, px, at, last, md };
};
// 外資期貨：期交所有數字就用期交所的，沒有的日子才用 Claude 從新聞補的（data/news.json 的 oi：[日期, 淨口數, 哪一家, 連結]）
// oi 是合起來的；by[日期] 是新聞來源；gap 是還缺的交易日（today 當天 15:30 以前不算缺）
globalThis.futOi = (N, M, now) => {
  const oi = (M?.oi || []).slice(), by = {};
  for (const [d, v, s, u] of N?.oi || []) if (!oi.some(r => r[0] === d)) { oi.push([d, v, null, null]); by[d] = [s, u]; }
  oi.sort((a, b) => a[0].localeCompare(b[0]));
  const from = oi[0]?.[0] || '', gap = (M?.px?.TAIEX || []).map(r => r[0]).filter(d => d > from && !oi.some(r => r[0] === d) && now >= d + 'T15:30').slice(-5);
  // 外資多單 [日期, 口數, 哪一家, 連結]：期交所有就用期交所的，沒有的日子用判讀時補的（data/news.json 的 long）
  const long = (M?.oi || []).filter(r => r[4] != null).map(r => [r[0], r[4]]);
  for (const r of N?.long || []) if (!long.some(x => x[0] === r[0])) long.push(r);
  long.sort((a, b) => a[0].localeCompare(b[0]));
  return { oi, by, gap, long };
};
