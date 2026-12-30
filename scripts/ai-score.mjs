// 模型評分：用開源語言模型（在 GitHub 的機器上跑，不用錢）看標題，判斷對台股是利多還是利空
// 由 .github/workflows/score.yml 執行，分三步：
//   node scripts/ai-score.mjs list              還有幾則沒評分
//   node scripts/ai-score.mjs ask 模型 out.json  問模型，把分數存成檔案
//   node scripts/ai-score.mjs save out.json     把分數寫進 data/headlines.json 的 a 欄位，重算每組的總分
import fs from 'node:fs';
import { scoreGroup } from './score.mjs';

const FILE = 'data/headlines.json', [, , cmd, ...args] = process.argv;
const H = JSON.parse(fs.readFileSync(FILE, 'utf8')), eight = x => [x, ...(x.m || []).slice(0, 8)];
// 每組問代表那則就好；組裡已經有一則評過就不用再問（Claude 評過的也不用）。英文和川普貼文看原文，不看機器翻譯
const todo = H.items.slice(0, 240).filter(x => eight(x).every(y => y.a == null && y.c == null)).map(x => x.t);

const RULE = `你是台灣股市的新聞編輯。判斷每則新聞標題，對台股大盤和台指期接下來是利多還是利空，每則給一個代號。
代號：u＝利多，d＝利空，後面接影響力1到5。0＝中性、無關，或多空互抵。
影響力：5 足以左右大盤好幾天；4 大盤或台積電單日可能動1%以上；3 影響整個族群，或美股大跌、外資大買賣、升息預期升高這類；2 影響幾檔個股或大盤一點點；1 幾乎只是背景。大多數是1或2，3不多，4和5極少。
原則：
- 利空：美債殖利率上升、升息、通膨升溫、油價大漲、戰爭、台海緊張、出口管制加嚴、關稅、美股或費半下跌、外資賣超、記憶體跌價、駭客勒索、調降目標價、AI泡沫疑慮。
- 利多：降息、殖利率下降、油價下跌、美股或費半上漲、外資買超、產品漲價、訂單滿、產能售罄、調高目標價、擴產、營收成長、國家隊或政府基金進場。
- 競爭對手（三星、中國晶片廠）變強是利空，變弱是利多。
- 盤點、懶人包、教學、廣告、人物花絮、捐贈、活動、跟台股無關的外國公司，給0。
- 只是描述台股自己盤中或收盤漲跌，是結果不是原因，給0。
- 一句裡有好有壞，看重點落在哪；真的抵銷給0。
- 壞事變少、結束、緩和是利多；好事變少、結束、落空是利空。
- 台股紅色是漲、綠色是跌：亮燈、高掛紅燈是漲停，收紅是漲；收黑、翻黑是跌。
例子：
美5月CPI降幅超過預期 升息壓力減輕 → u3
聯準會按兵不動 會後說法偏鷹 → d2
外資結束連7賣 → u2
外資由買轉賣 單日賣超260億 → d3
台股收盤漲188點 量縮觀望 → 0
記憶體合約價再漲一成 模組廠受惠 → u3
三星HBM良率追上 搶輝達訂單 → d2
美伊同意停火60天 油價急跌 → u2
某藥廠新藥取得許可 → 0
存股族必看 三檔高股息ETF比一比 → 0
外資下修IC設計廠目標價 → d1
散熱廠3月營收創新高 → u1
北京宣布稀土出口須逐案審批 → d3
證交所公布處置股名單 → 0
法說會時間表一次看 → 0`;
const CODES = ['0', ...'ud'.split('').flatMap(s => [1, 2, 3, 4, 5].map(i => s + i))];

// 模型的答案和把握程度 → 我們的分數。係數是拿 Claude 逐則判過的 984 則標題對出來的，因為模型給的分數普遍偏大
export function calibrate(code, u, d) {
  const v = code === '0' ? 0 : (code[0] === 'u' ? 1 : -1) * code[1], U = Math.max(v, 0) / 3, D = Math.max(-v, 0) / 3;
  return Math.round((-0.032 - 0.054 * u - 0.447 * d + 0.393 * (u - d) - 0.807 * U + 1.427 * D + 2.062 * U * u - 2.537 * D * d) * 100) / 100;
}

async function ask(model, titles) {
  const keys = titles.map((_, i) => String(i + 1));
  const r = await fetch('http://127.0.0.1:11434/api/chat', {
    method: 'POST', signal: AbortSignal.timeout(280000),
    body: JSON.stringify({
      model, stream: false, think: false, logprobs: true, top_logprobs: 8, options: { temperature: 0, num_ctx: 4096 },
      format: { type: 'object', properties: Object.fromEntries(keys.map(k => [k, { type: 'string', enum: CODES }])), required: keys },
      messages: [{ role: 'system', content: RULE }, { role: 'user', content: titles.map((t, i) => `${i + 1}. ${t}`).join('\n') + '\n\n用 JSON 回答，每個編號對一個代號。' }],
    }),
  });
  if (!r.ok) throw new Error('HTTP ' + r.status + ' ' + (await r.text()).slice(0, 200));
  const j = await r.json(), ans = JSON.parse(j.message.content), sure = {}; let s = '';
  // 每個答案第一個字的機率，就是模型對利多、利空、中性各有多少把握
  for (const e of j.logprobs || []) {
    const m = s.match(/"(\d+)"\s*:\s*"?$/);
    if (m && !sure[m[1]] && /^\s*"?[ud0]/.test(e.token)) {
      const q = { u: 0, d: 0, 0: 0 };
      for (const c of e.top_logprobs || []) { const h = c.token.trim().replace(/^"/, '')[0]; if (h in q) q[h] += Math.exp(c.logprob); }
      const z = q.u + q.d + q[0] || 1; sure[m[1]] = [q.u / z, q.d / z];
    }
    s += e.token;
  }
  return keys.map(k => { const c = ans[k]; return CODES.includes(c) ? calibrate(c, ...(sure[k] || [+(c[0] === 'u'), +(c[0] === 'd')])) : null; });
}

if (cmd === 'list') console.log(`n=${todo.length}`);
if (cmd === 'ask') {
  const [model, out] = args, end = Date.now() + 14 * 6e4, res = {}; let n = 0;
  for (let i = 0; i < todo.length && Date.now() < end; i += 16) {
    const b = todo.slice(i, i + 16);
    try { (await ask(model, b)).forEach((a, k) => { if (a != null) { res[b[k]] = a; n++; } }); } catch (e) { console.log('✗ 這批沒有成功：' + e.message); }
    fs.writeFileSync(out, JSON.stringify(res)); // 每批都先存，超過時間也不會白做
  }
  console.log(`評了 ${n} 則，共 ${todo.length} 則要評`);
  for (const [t, a] of Object.entries(res).filter(([, a]) => Math.abs(a) > 1.5).slice(0, 12)) console.log(a, t.slice(0, 60));
}
if (cmd === 'save') {
  const res = JSON.parse(fs.readFileSync(args[0], 'utf8')); let n = 0;
  for (const x of H.items) {
    for (const y of [x, ...(x.m || [])]) { const a = Object.hasOwn(res, y.t) ? res[y.t] : null; if (y.a == null && typeof a === 'number' && Math.abs(a) <= 5) { y.a = a; n++; } }
    delete x.e; delete x.j; Object.assign(x, scoreGroup(x));
  }
  fs.writeFileSync(FILE, JSON.stringify(H)); console.log(`寫入 ${n} 則`);
}
