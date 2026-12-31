// 最新新聞自動評分：-5 到 5，正的利多、負的利空、0 是中性或看不出來。站在台股大盤和台指期的角度看
// 有三種分數，前面的優先：
//   0. Claude 評分：定時請 Claude 逐則判讀（scripts/claude-score.mjs），存在 c 欄位，直接採用
//   1. 模型評分：GitHub 更新新聞後，用開源語言模型看標題打分數（scripts/ai-score.py），存在每則新聞的 a 欄位，比較準
//   2. 當場估：剛出來、還沒輪到模型看的，用下面這個小程式先估。它把標題拆成用字和「主題＋方向」，每個都有一個權重，加起來就是分數
// 權重在 weights.mjs，是用一萬多則舊標題訓練出來的，不要手改。訓練的材料在 auto-update-test 分支的 train 資料夾
import { W } from './weights.mjs';

// 同一個東西的不同寫法，先統一
const SAME = [[/臺/g, '台'], [/聯儲局|美聯儲|聯準會|\bFed\b|\bFOMC\b/gi, '聯準會'], [/英偉達|NVIDIA/gi, '輝達'], [/特朗普/g, '川普'], [/谷歌|Alphabet/gi, 'google'], [/台積(?!電)/g, '台積電'], [/TSMC/gi, '台積電'], [/荷姆茲|霍爾木茲/g, '荷莫茲'], [/那指|納指|納斯達克|那斯達克/g, '那指'], [/標普500|標普|S&P ?500/gi, '標普'], [/費城半導體(指數)?/g, '費半'], [/南韓|韓國/g, '韓國'], [/美國國債|美國公債|美公債|公債/g, '美債'], [/收益率/g, '殖利率'], [/人工智慧|人工智能/g, 'AI'], [/記憶體晶片|內存/g, '記憶體'], [/億美元|億元/g, '億']];
export const norm = t => { t = String(t).normalize('NFKC'); for (const [a, b] of SAME) t = t.replace(a, b); return t.replace(/\s+/g, ' ').trim(); };
// 變多變強是好事的主題（包含重要公司和產品）、變多變強是壞事的主題、往上的詞、往下的詞
const GOOD = '營收|獲利|純益|淨利|EPS|每股盈餘|業績|訂單|接單|需求|出貨|銷售|銷量|毛利率?|股價|目標價|財測|展望|評等|買超|買盤|外銷|出口(?!管制|限制|禁令)|GDP|經濟成長|景氣|信心|產能利用率|資本支出|擴產|產值|市占|利多|美股|那指|標普|道瓊|費半|科技股|晶片股|半導體|亞股|日股|日經|韓股|ADR|漲價|報價|合約價|良率|動能|成長|復甦|談判|協議|停火|降息|鬆綁|豁免|合作|投資|加碼|輝達|台積電|美光|博通|超微|微軟|蘋果|甲骨文|亞馬遜|google|Meta|特斯拉|聯發科|鴻海|CoreWeave|記憶體|DRAM|NAND|HBM|CoWoS|現貨價|晶片|AI股|權值股|財報|財測|資料中心|伺服器|台股|夜盤|期貨|股市|台幣|外資|國安基金|多頭';
const BAD = '通膨|CPI|PPI|PCE|物價|殖利率|利率|升息|緊縮|油價|原油|失業率?|關稅|管制|禁令|制裁|庫存|賣超|賣壓|空單|違約|風險|疑慮|憂慮|擔憂|恐慌|衝突|戰事|戰爭|緊張|壓力|成本|赤字|裁員|泡沫|虧損|封鎖|攻擊|空襲|威脅|危機|貶值|禁售|調查|走私|罷工|缺電|放緩|衰退';
const UP = '大增|暴增|激增|增|升|飆|漲|攀|創高|創新高|新高|走高|走強|強勁|強|旺|熱|擴大|加劇|加碼|突破|翻倍|倍增|上修|調高|上調|優於|超預期|超乎|超越|亮眼|回溫|回升|反彈|勁揚|揚|看好|延續|持續|再起|重啟|恢復|轉正|轉盈|滿載|吃緊|供不應求|售罄|順利|達成|宣布|啟動|來襲|升高|升級|加嚴|趨嚴|重燃|擴散|蔓延|高於|破百|逼近|衝';
const DOWN = '銳減|驟減|大減|減輕|減少|減|降溫|降低|降|跌|崩|挫|摔|縮|放緩|趨緩|緩和|緩解|紓緩|緩|落空|回落|滑落|滑|下修|下調|調降|低於|不如|不及|低|弱|終止|終結|結束|停止|暫停|暫緩|取消|喊卡|撤回|撤銷|消退|消除|解除|解封|放寬|鬆動|收斂|腰斬|衰退|探底|破裂|破局|失守|翻黑|走低|走弱|疲弱|不振|僵局|受阻|遇阻|延後|延遲|落後|拒絕|否決|失利|不再|無望|出盡|鈍化|轉買|回補|轉向';
const TOPIC = [[new RegExp(GOOD, 'gi'), 1], [new RegExp(BAD, 'gi'), -1]], DIR = new RegExp(`(${DOWN})|${UP}`, 'g');

// 把標題拆成特徵：[名稱, 數值]
export function feats(title) {
  const t = norm(title), f = new Map(), add = (k, v = 1) => f.set(k, (f.get(k) || 0) + v);
  if (!/[\u4e00-\u9fff]/.test(t)) { // 沒有中文譯文的英文標題：看單字和相鄰的兩個字
    const w = (t.toLowerCase().match(/[a-z][a-z'&.-]*[a-z]|\d+(?:\.\d+)?%?/g) || []).map(x => /^\d/.test(x) ? (x.endsWith('%') ? '#%' : '#') : x.replace(/'s$/, ''));
    w.forEach((x, i) => { add('g:' + x); if (i) add(`g:${w[i - 1]} ${x}`); }); add('EN');
    return f;
  }
  // 主題＋離它最近的方向詞，例如「升息壓力銳減」是壞事變少
  const dirs = [...t.matchAll(DIR)].map(m => ({ i: m.index, e: m.index + m[0].length, s: m[1] ? -1 : 1 })); let c = 0;
  for (const [re, pol] of TOPIC) for (const m of t.matchAll(re)) {
    const a = m.index, b = a + m[0].length; let best = null, near = 10;
    for (const d of dirs) {
      if (d.i < b && d.e > a) continue;
      const gap = d.i >= b ? d.i - b : a - d.e + 2;
      if (gap < near && !/[，。；！？!?;]/.test(t.slice(Math.min(b, d.e), Math.max(a, d.i)))) { near = gap; best = d; }
    }
    if (best) { const s = pol * best.s; c += s; add((pol > 0 ? 'P' : 'Q') + (s > 0 ? '+' : '-')); }
    add(`x:${m[0]}${best ? (best.s > 0 ? '↑' : '↓') : ''}`);
  }
  if (c) add('C', Math.max(-3, Math.min(3, c)) / 1.5);
  // 用字：連續一到四個字為一組，數字都換成 #
  const s = t.replace(/\d[\d,.]*/g, '#').replace(/[〈〉《》【】「」『』（）()[\]]/g, '|');
  for (const run of s.match(/[\u4e00-\u9fff#%]+/g) || []) for (let n = 1; n <= 4; n++) for (let i = 0; i + n <= run.length; i++) add('g:' + run.slice(i, i + n));
  for (const w of s.match(/[A-Za-z][A-Za-z0-9&.-]+/g) || []) add('g:' + w.toLowerCase());
  if (/\?/.test(t)) add('?');
  if (/!/.test(t)) add('!');
  add('ZH');
  return f;
}
// 小程式估的分數（有小數）
export function estimate(title) {
  const f = feats(title); let n = 0, g = 0, o = W.b;
  for (const [k, v] of f) { const w = W.w.get(k) || 0; if (k.startsWith('g:')) { n++; g += w; } else o += w * v; }
  return o + g / Math.sqrt(Math.max(n, 8));
}
// 台股自己盤中、收盤的漲跌是結果，不是接下來漲跌的原因，給 0
const SELF = /^(快訊[／/]|〈台股.{1,3}〉|《台股》)?(台股|台指期?(?!夜盤)|加權指數|大盤|櫃買)(?!.*(外資|法人)).{0,10}(早盤|盤中|開盤|開低|開高|收盤|大漲|狂飆|暴漲|漲逾|漲\d|跌逾|跌\d|重挫|週跌|週漲|強彈|收復|翻黑|翻紅|終場)/;
// 小數分數 → -5 到 5。切點是照 Claude 逐則判過的標題定的，讓各級的比例跟人判的差不多
const CUT = { ai: [[.68, 1.15, 1.58, 1.92, 2.3], [.79, 1.51, 1.92, 2.23, 2.65]], est: [[.5, 1.05, 1.5], [.5, 1.1, 1.6]] }; // 粗估沒那麼準，最多給到 3 分
const level = (s, [up, down]) => s > 0 ? up.filter(c => s >= c).length : -down.filter(c => -s >= c).length || 0;
// 一組新聞（同一件事）的分數。Claude 評過就直接用（j：1）；沒有的話，代表那則算兩份，加上其他幾則一起平均
// e：1 表示 Claude 和模型都還沒評，是當場估的
export function scoreGroup(x) {
  const mine = [x, ...(x.m || [])].find(y => y.c != null);
  if (mine) return { v: mine.c, j: 1 };
  const all = [x, ...(x.m || []).slice(0, 8)].map((y, i) => [y, i ? 1 : 2]), ai = all.filter(([y]) => y.a != null);
  const use = (ai.length ? ai : all).map(([y, k]) => [y.a ?? estimate(y.z || y.t), k]);
  const s = use.reduce((p, [a, k]) => p + a * k, 0) / use.reduce((p, [, k]) => p + k, 0), v = SELF.test(norm(x.z || x.t)) ? 0 : level(s, CUT[ai.length ? 'ai' : 'est']);
  return ai.length ? { v } : { v, e: 1 };
}
