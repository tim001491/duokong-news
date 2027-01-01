// 網頁上的「請 Claude 現在評分」按鈕：/api/score
// 叫醒使用者 Claude 帳號裡的定時工作「多空新聞評分（中午到晚上）」，用的是方案的用量
// 網站要分享給別人用，所以不用密碼，改成限制次數：全部的人合起來，隔 GAP 才能再叫一次，一天最多 MAX 次
// 有人按過、還在評的時候，其他人按了會看到同一個進度，不會重複叫
// 鑰匙放在 Netlify 的環境變數 SCORE_TOKEN（那個定時工作的 API 權杖），不能寫進這個公開的專案
import { getStore } from '@netlify/blobs';

const TASK = 'trig_016weXV13Lkj5fRYNsY28S1D';
const RUN = 12 * 6e4, GAP = 30 * 6e4, MAX = 8;
const say = (status, code, more) => new Response(JSON.stringify({ code, ...more }), { status, headers: { 'Content-Type': 'application/json; charset=utf-8', 'Cache-Control': 'no-store' } });
const fire = token => fetch(`https://api.anthropic.com/v1/claude_code/routines/${TASK}/fire`, {
  method: 'POST', signal: AbortSignal.timeout(7000), body: '{}',
  headers: { Authorization: 'Bearer ' + token, 'anthropic-version': '2023-06-01', 'Content-Type': 'application/json' },
});

// 先佔位再叫，兩個人同時按也只會叫一次；紀錄讀不到就不叫，免得次數管不住
export async function press(store, token, go = fire, now = Date.now()) {
  const day = new Date(now + 288e5).toISOString().slice(0, 10); // 台北的日期
  const old = await store.getWithMetadata('last', { type: 'json', consistency: 'strong' });
  const last = old?.data || { at: 0, day, n: 0 }, n = last.day === day ? last.n : 0;
  if (now - last.at < RUN) return say(200, 'run', { at: last.at });
  if (now - last.at < GAP) return say(200, 'wait', { next: last.at + GAP });
  if (n >= MAX) return say(200, 'full');
  const put = await store.setJSON('last', { at: now, day, n: n + 1 }, old ? { onlyIfMatch: old.etag } : { onlyIfNew: true });
  if (!put.modified) return say(200, 'run', { at: now });
  let code;
  try {
    const r = await go(token);
    if (r.ok) return say(200, 'ok', { at: now });
    console.log('叫不動定時工作：HTTP ' + r.status, (await r.text()).slice(0, 300));
    code = r.status === 401 || r.status === 403 ? 'token' : r.status === 429 ? 'limit' : 'fail';
  } catch (e) {
    console.log('叫不動定時工作：' + e.message);
    if (e.name === 'TimeoutError') return say(200, 'ok', { at: now }); // 逾時不代表沒叫到，網頁繼續等結果
    code = 'fail';
  }
  await store.setJSON('last', { ...last, day, n }); // 沒叫成功，不算次數
  return say(502, code);
}

export default async req => {
  if (req.method !== 'POST') return say(405, 'method');
  const token = (process.env.SCORE_TOKEN || '').trim();
  if (!token) return say(503, 'setup');
  try { return await press(getStore('score'), token); } catch (e) { console.log('次數紀錄讀寫失敗：' + e.message); return say(502, 'fail'); }
};
export const config = { path: '/api/score', rateLimit: { windowLimit: 6, windowSize: 60, aggregateBy: ['ip', 'domain'] } };
