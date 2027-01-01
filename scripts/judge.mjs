// 判讀追蹤表（早上開盤前一次、收盤後一次）：抓最新資料、列出清單；把 Claude 的判讀檢查過再存回 GitHub。規則寫在 CLAUDE.md
//   node scripts/judge.mjs start           請 GitHub 更新，等它跑完，印出判讀用的清單（當天沒開盤或已經判讀過，就說一聲結束）
//   node scripts/judge.mjs start --am      早上開盤前用：看昨晚美股、夜盤和新消息（今天判讀過，或一天內判讀過又沒有新的收盤價，就說一聲結束；週一一定會看）
//   node scripts/judge.mjs start --any     不管有沒有收盤、判讀過，都照樣列（週六、週日的定時判讀，和使用者要求隨時重看時用）
//   node scripts/judge.mjs save 變更檔      檢查、寫進 data/news.json、存回 GitHub，印出總分
import fs from 'node:fs';
import { execFileSync } from 'node:child_process';

const REPO = 'tim001491/duokong-news';
const run = (cmd, ...a) => execFileSync(cmd, a, { encoding: 'utf8', stdio: ['ignore', 'pipe', 'pipe'], maxBuffer: 1 << 26 }).trim();
const git = (...a) => run('git', ...a), sleep = s => new Promise(r => setTimeout(r, s * 1e3)), why = e => String(e.stderr || e.message).trim().slice(0, 400);
const J = f => JSON.parse(fs.readFileSync(f, 'utf8')), sg = v => (v > 0 ? '+' : v < 0 ? '−' : '') + Math.abs(v), md = d => +d.slice(5, 7) + '/' + +d.slice(8, 10);
const [, , cmd, ...args] = process.argv, now = new Date(Date.now() + 288e5).toISOString(), today = now.slice(0, 10);

if (cmd === 'start') {
  const am = args.includes('--am'), any = am || args.includes('--any');
  if (git('status', '--porcelain', '--untracked-files=no')) { console.log('✗ 這個資料夾有還沒提交的修改，先處理完再跑'); process.exit(1); }
  const load = () => { git('fetch', '-q', 'origin', 'main'); const f = n => JSON.parse(git('show', 'origin/main:data/' + n + '.json')); return { H: f('headlines'), M: f('market'), N: f('news') }; };
  const last = a => a?.at(-1)?.[0] || '', t0 = Date.now(); let D = load();
  if (am ? D.N.judged >= today : !any && D.N.judged >= today + 'T14:00') { console.log(`今天 ${D.N.judged.slice(11, 16)} 已經判讀過，到這裡就好`); process.exit(0); }
  // 新聞要是 15 分鐘內的，而且今天的外資期貨、三大法人都要進來；不夠新就請 GitHub 抓一次
  const good = d => Date.parse(d.H.updated) > t0 - 15 * 6e4 && (!am || d.M.updated >= today + 'T06:10') && (any || (last(d.M.oi) === today && last(d.M.inst) === today));
  if (!good(D)) {
    const was = D.H.updated;
    try {
      run('gh', 'workflow', 'run', 'update.yml', '-R', REPO, '--ref', 'main');
      while (D.H.updated === was && Date.now() - t0 < 8 * 6e4) { await sleep(15); D = load(); }
      if (D.H.updated === was) console.log(`⚠ 沒等到新的資料，先用 ${was.slice(5, 16).replace('T', ' ')} 的版本`);
    } catch (e) { console.log('⚠ 沒辦法請 GitHub 更新：' + why(e)); }
  }
  const close = last(D.M.px.TAIEX);
  if (!any && close !== today && !(D.M.err || []).some(e => e.includes('加權指數'))) { console.log(`今天台股沒開盤，或收盤資料還沒出來（最近一次收盤 ${md(close)}），不用判讀，到這裡就好`); process.exit(0); }
  if (am) { // 上次判讀之後，美股或台股有沒有新的收盤價。美股某天的收盤，是台灣隔天清晨 5 點
    const us = last(D.M.px.SPX), usAt = us && new Date(Date.parse(us + 'T05:00:00Z') + 864e5).toISOString().slice(0, 16), j = D.N.judged;
    if (D.M.updated < today + 'T06:10') console.log('⚠ 行情還是舊的，昨晚美股和夜盤可能還沒進來');
    else if (usAt <= j && close + 'T13:30' <= j && t0 - Date.parse(j) < 864e5 && new Date(today).getUTCDay() !== 1) { // 週一不跳過：週日晚上判讀過，還是要看過一夜的新消息
      console.log(`上次判讀（${md(j)} ${j.slice(11, 16)}）之後，台股和美股都沒有新的收盤價，不用判讀，到這裡就好`); process.exit(0); }
    console.log(`早上開盤前判讀：美股最近收盤 ${md(us)}，台股最近收盤 ${md(close)}`);
  }
  git('reset', '-q', '--hard', 'origin/main');
  for (const [k, n] of [['oi', '外資期貨未平倉'], ['inst', '三大法人'], ['margin', '融資']]) if (!any && last(D.M[k]) !== today) console.log(`⚠ ${n}還沒有今天的，最新是 ${md(last(D.M[k]))}${k === 'margin' ? '（融資晚上 9 點多才公布，正常）' : ''}`);
  console.log(run(process.execPath, 'scripts/brief.mjs'));
}

if (cmd === 'save') {
  try { console.log(run(process.execPath, 'scripts/apply.mjs', args[0])); } catch (e) { console.log(why(e)); process.exit(1); }
  if (!git('status', '--porcelain', 'data/news.json')) { console.log('沒有變動，不用存'); process.exit(0); }
  const N = J('data/news.json');
  git('add', 'data/news.json');
  git('-c', 'user.name=claude', '-c', 'user.email=noreply@anthropic.com', 'commit', '-q', '-m', `判讀追蹤表 ${N.judged.slice(0, 16).replace('T', ' ')}`);
  for (let k = 1; ; k++) { // 剛好有別的更新在存，就接在它後面再推一次
    try { git('-c', 'user.name=claude', '-c', 'user.email=noreply@anthropic.com', 'pull', '-q', '--rebase', 'origin', 'main'); git('push', '-q', 'origin', 'HEAD:main'); break; } catch (e) { if (k > 3) { console.log('✗ 存不回 GitHub：' + why(e)); process.exit(1); } await sleep(5 * k); }
  }
  const S = (s, k) => N.items.filter(x => x.side === s && (!k || x.status === k)).reduce((a, x) => a + x.impact, 0), d = S('u') - S('d'), n = S('u', 'N') - S('d', 'N');
  console.log(`✓ 存好了，網站幾分鐘內更新\n利多 ${S('u')} − 利空 ${S('d')} = ${sg(d)}，${d > 0 ? '偏多' : d < 0 ? '偏空' : '多空打平'}。只看還沒反映的：${S('u', 'N')} − ${S('d', 'N')} = ${sg(n)}`);
}
if (!['start', 'save'].includes(cmd)) console.log('用法：node scripts/judge.mjs start [--am 或 --any]，或 save 變更檔');
