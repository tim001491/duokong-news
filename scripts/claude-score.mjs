// Claude 定時評分：抓最新新聞、列出還沒評的標題，再把 Claude 逐則判讀的分數存回 GitHub
// 步驟和評分的尺寫在 CLAUDE.md 的「給最新新聞評分」。分數存在每則新聞的 c 欄位，優先於模型評的 a
//   node scripts/claude-score.mjs start        請 GitHub 抓最新新聞，等它跑完，列出要評的標題
//   node scripts/claude-score.mjs save 答案檔   檢查答案，寫進 data/headlines.json，存回 GitHub，印出總分
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { execFileSync } from 'node:child_process';
import { scoreGroup } from './score.mjs';

const REPO = 'tim001491/duokong-news', FILE = 'data/headlines.json', LIST = path.join(os.tmpdir(), 'claude-score-list.json');
const run = (cmd, ...a) => execFileSync(cmd, a, { encoding: 'utf8', stdio: ['ignore', 'pipe', 'pipe'], maxBuffer: 1 << 26 }).trim();
const git = (...a) => run('git', ...a), sleep = s => new Promise(r => setTimeout(r, s * 1e3)), why = e => String(e.stderr || e.message).trim().slice(0, 300);
const read = () => JSON.parse(fs.readFileSync(FILE, 'utf8')), sg = v => (v > 0 ? '+' : '') + v;
const latest = () => { git('fetch', '-q', 'origin', 'main'); return JSON.parse(git('show', 'origin/main:' + FILE)).updated; };
const [, , cmd, ...args] = process.argv;

if (cmd === 'start') {
  if (git('status', '--porcelain', '--untracked-files=no')) { console.log('✗ 這個資料夾有還沒提交的修改，先處理完再跑'); process.exit(1); }
  const t0 = Date.now(), fresh = at => Date.parse(at) > t0 - 8 * 6e4; let at = latest();
  if (!fresh(at)) {
    try {
      run('gh', 'workflow', 'run', 'update.yml', '-R', REPO, '--ref', 'main');
      while (!fresh(at) && Date.now() - t0 < 6 * 6e4) { await sleep(12); at = latest(); }
    } catch (e) { console.log('⚠ 沒辦法請 GitHub 更新：' + why(e)); }
    if (!fresh(at)) console.log(`⚠ 沒等到新的新聞，先評 ${at.slice(5, 16).replace('T', ' ')} 的版本`);
  }
  git('reset', '-q', '--hard', 'origin/main');
  const all = read().items.slice(0, 200), L = all.filter(x => x.c == null), done = all.filter(x => x.j && Math.abs(x.v) > 1);
  fs.writeFileSync(LIST, JSON.stringify(L.map(x => x.t)));
  console.log((fs.readFileSync('CLAUDE.md', 'utf8').match(/## 給最新新聞評分[\s\S]*?(?=\n## |$)/) || [''])[0]);
  // 前幾次評過的大消息也列出來，同一件事才不會每次都重複加減分
  if (L.length && done.length) console.log('\n# 前幾次已經評過的大消息（要評的標題如果是同一件事、又沒有新進展，給 0 或 ±1）\n' + done.map(x => `${sg(x.v)} ${(x.z || x.t).slice(0, 48)}`).join('\n'));
  console.log(`\n# 要評的標題（新聞更新 ${at.slice(5, 16).replace('T', ' ')}）`);
  L.forEach((x, i) => {
    const n = (x.n || x.m?.length || 0) + 1, was = (x.m || []).find(y => y.c != null), en = x.k === 'en' || x.k === 'tr';
    console.log(`${i + 1}|${{ tr: '［川普貼文］', of: '［官方公告］' }[x.k] || ''}${en ? x.t.slice(0, 180) + (x.z ? `（${x.z}）` : '') : x.t}${n > 2 ? `｜${n}則在報` : ''}${was ? `｜這件事上次評${sg(was.c)}` : ''}`);
  });
  console.log(L.length ? `共${L.length}則` : '沒有新的標題要評，到這裡就好');
}

if (cmd === 'save') {
  const T = JSON.parse(fs.readFileSync(LIST, 'utf8')), s = fs.readFileSync(args[0], 'utf8'), A = new Map(), bad = [];
  if (+(s.match(/共\s*(\d+)\s*則/) || [])[1] !== T.length) bad.push(`第一行要寫「共${T.length}則」，表示整份都看過了`);
  for (const m of s.matchAll(/(\d+)\s*[:：]\s*([+\-−]?\d+)/g)) {
    const i = +m[1], v = +m[2].replace('−', '-');
    if (i < 1 || i > T.length || Math.abs(v) > 5 || A.has(i)) bad.push(`看不懂或重複：${m[0]}`); else A.set(i, v);
  }
  const big = [...A.values()].filter(v => Math.abs(v) > 2).length;
  if (T.length > 39 && big > T.length * .2 && !args.includes('--ok')) bad.push(`3 分以上有 ${big} 則，超過兩成，多半是給太重。照評分的尺重看一次，確定沒錯再加 --ok`);
  if (bad.length) { console.log('✗ 沒有存，請修正後重跑：\n' + bad.join('\n')); process.exit(1); }
  const S = new Map(T.map((t, i) => [t, A.get(i + 1) || 0])); let H;
  for (let k = 1; ; k++) { // 存的時候剛好有新的更新，就拿最新的檔案重寫一次
    git('fetch', '-q', 'origin', 'main'); git('reset', '-q', '--hard', 'origin/main'); H = read();
    for (const x of H.items) {
      for (const y of [x, ...(x.m || [])]) if (S.has(y.t)) y.c = S.get(y.t);
      delete x.e; delete x.j; Object.assign(x, scoreGroup(x));
    }
    H.cAt = new Date(Date.now() + 288e5).toISOString().slice(0, 19) + '+08:00';
    fs.writeFileSync(FILE, JSON.stringify(H));
    git('add', FILE);
    git('-c', 'user.name=claude', '-c', 'user.email=noreply@anthropic.com', 'commit', '-q', '-m', `Claude 評分 ${H.cAt.slice(0, 16).replace('T', ' ')} [skip netlify]`);
    try { git('push', '-q', 'origin', 'HEAD:main'); break; } catch (e) { if (k > 3) throw new Error('存不回 GitHub：' + why(e)); await sleep(4 * k); }
  }
  const sum = L => { const u = L.reduce((p, x) => p + Math.max(0, x.v), 0), d = L.reduce((p, x) => p - Math.min(0, x.v), 0), n = u - d; return `利多 ${u} − 利空 ${d} = ${sg(n)}，${Math.abs(n) <= 8 ? '多空差不多' : n > 0 ? '偏多' : '偏空'}`; };
  const N = H.items.slice(0, 100), top = N.filter(x => Math.abs(x.v) > 2).sort((a, b) => Math.abs(b.v) - Math.abs(a.v)).slice(0, 6);
  console.log(`✓ 存好了，這次評了 ${T.length} 則\n最新 ${N.length} 則（從 ${N.at(-1).at.slice(5, 16).replace('T', ' ')} 開始，其中 ${N.filter(x => x.j).length} 則是 Claude 評的）：${sum(N)}\n再往前 100 則：${sum(H.items.slice(100, 200))}`);
  if (top.length) console.log('影響最大的：\n' + top.map(x => `${sg(x.v)} ${x.z || x.t}`).join('\n'));
}
