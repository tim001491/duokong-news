// 網頁上的「請 Claude 現在評分」按鈕：/api/score
// 叫醒使用者 Claude 帳號裡的定時工作「多空新聞評分（中午到晚上）」，用的是方案的用量，所以要密碼
// 兩個設定放在 Netlify 的環境變數，不能寫進這個公開的專案：
//   SCORE_TOKEN  那個定時工作的 API 權杖        SCORE_PIN  按按鈕要輸入的密碼，至少 8 個字
import { createHash, timingSafeEqual } from 'node:crypto';

const TASK = 'trig_016weXV13Lkj5fRYNsY28S1D';
const hash = s => createHash('sha256').update(String(s)).digest();
const say = (status, code) => new Response(JSON.stringify({ code }), { status, headers: { 'Content-Type': 'application/json; charset=utf-8', 'Cache-Control': 'no-store' } });

export default async req => {
  if (req.method !== 'POST') return say(405, 'method');
  const token = (process.env.SCORE_TOKEN || '').trim(), pin = (process.env.SCORE_PIN || '').trim();
  if (!token || pin.length < 8) return say(503, 'setup');
  const got = (await req.json().catch(() => null))?.pin;
  if (!got) return say(401, 'pin');
  if (!timingSafeEqual(hash(String(got).trim()), hash(pin))) return say(401, 'wrong');
  try {
    const r = await fetch(`https://api.anthropic.com/v1/claude_code/routines/${TASK}/fire`, {
      method: 'POST', signal: AbortSignal.timeout(8500), body: '{}',
      headers: { Authorization: 'Bearer ' + token, 'anthropic-beta': 'experimental-cc-routine-2026-04-01', 'anthropic-version': '2023-06-01', 'Content-Type': 'application/json' },
    });
    if (r.ok) return say(200, 'ok');
    console.log('叫不動定時工作：HTTP ' + r.status, (await r.text()).slice(0, 300));
    return say(502, r.status === 401 || r.status === 403 ? 'token' : r.status === 429 ? 'limit' : 'fail');
  } catch (e) {
    console.log('叫不動定時工作：' + e.message);
    return say(502, e.name === 'TimeoutError' ? 'slow' : 'fail'); // 逾時不代表沒叫到，網頁會繼續等結果
  }
};
export const config = { path: '/api/score', rateLimit: { windowLimit: 6, windowSize: 60, aggregateBy: ['ip', 'domain'] } };
