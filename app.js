// 網頁的程式（資料怎麼載入、怎麼畫）。要放在獨立檔案，因為 netlify.toml 設定了不執行寫在網頁裡的程式碼
{
const $=i=>document.getElementById(i),tm=s=>md(s)+' '+s.slice(11,16),E=s=>String(s??'').replace(/[&<>"']/g,c=>'&#'+c.charCodeAt()+';');
const K={N:'還沒反映',O:'持續中',R:'已反映'};
const md=d=>+d.slice(5,7)+'/'+ +d.slice(8,10),sg=v=>(v>0?'+':v<0?'−':'')+Math.abs(v),cm=n=>Math.abs(n).toLocaleString('en-US',{maximumFractionDigits:0});
const today=new Date(Date.now()+288e5).toISOString().slice(0,10),link=u=>/^https?:\/\//.test(u||'')?E(u):'';
let f={s:'',k:'N',c:'',q:''},lim=40,nf='',nv='',nt='',nq='',nl=40,mac=null,mv='',dx=location.hash=='#dates';try{Object.assign(f,JSON.parse(localStorage.getItem('nf')||'{}'),{q:''})}catch(e){}try{dx=dx||!!localStorage.getItem('dx')}catch(e){}
// 資料有三個地方：網站上的、GitHub 上的（比較新）、當場抓的新聞。先到先畫，比較新的再換上去
const grab=(u,t)=>fetch(u,{cache:'no-cache',signal:AbortSignal.timeout(t)}).then(r=>r.ok?r.json():null).catch(()=>null),load=(b,t)=>Promise.all(['news','market','headlines'].map(n=>grab(b+n+'.json',t)));
let now=[null,null,null],hold=null,last=0,busy=0,miss=0;
// 最上面那條：這個網頁更新到幾點。先寫存著的時間，當場抓完就換成新的；超過1小時沒有更新，用黃底提醒
const clock=()=>{const[N,M,H]=now,t=[M?.updated,H?.updated].filter(Boolean).sort().at(-1);if(!t)return;
const m=Math.max(0,Math.floor((Date.now()-Date.parse(t))/6e4)),ago=m<1?'剛剛':m<60?m+'分鐘前':m<1440?Math.floor(m/60)+'小時前':Math.floor(m/1440)+'天前';
$('ts').textContent=ago+(miss?'，沒抓到新的':'');$('ts').hidden=busy||m<60; // 資料超過一小時沒更新才出現
// 第三欄是固定更新時間。市場關鍵數據照 update.mjs 的 SLOT；評分和判讀照 Claude 的定時工作，改時間要一起改
$('td').innerHTML=[H&&['最新新聞',H.updated,'打開網頁就更新'],M&&['市場關鍵數據',M.updated,'平日約 6:10、14:30、15:20、21:20'],H?.cAt&&['Claude評分',H.cAt,'平日 8:20、11:50、15:50、21:50'],N&&['重大消息追蹤判讀',N.judged,'平日 7:50、16:40']].filter(Boolean).map(([a,b,c])=>`<span>${a}<b>${E(tm(b))}</b><small>${c.replace(/[^、 ]+(、|$)/g,'<i>$&</i>')}</small></span>`).join('')};
setInterval(clock,3e4);
const ver=x=>x?.judged||(x?.cAt||'')+(x?.updated||''),top3=()=>hold||now,links=H=>(H?.items||[]).flatMap(x=>[x.u,...(x.m||[]).map(y=>y.u)]);
const reading=()=>!$('v-news').hidden&&($('nl').getBoundingClientRect().top<40||!!$('nl').querySelector('details[open]'));
const put=c=>{const n=c[0]!==now[0]||c[2]!==now[2];now=c;hold=null;$('fr').hidden=true;show(...c,n)}; // n：新聞清單有沒有變，沒變就不重畫
const offer=b=>{const t=top3(),c=t.map((x,i)=>ver(b[i])>ver(x)?b[i]:x);if(!c[0]||c.every((x,i)=>x===t[i]))return;
if(!now[0]||!reading()||(c[0]===now[0]&&c[2]===now[2]))return put(c);
hold=c;$('fr').hidden=false;if(c[1]!==now[1]){now[1]=c[1];show(...now,false)}}; // 正在看新聞：行情先換，新聞等他按
$('fr').onclick=()=>{put(hold);document.querySelector('nav').scrollIntoView()};
const site=load('data/',15000).then(offer);
const takeM=x=>{if(x?.now?.length&&(!mac||x.updated>mac.updated)){mac=x;drawM();drawD()}},RAW='https://raw.githubusercontent.com/tim001491/duokong-news/main/data/';grab('data/macro.json',15000).then(takeM); // 經濟指標自己一份，不跟新聞綁在一起
async function refresh(){if(busy)return;busy=1;last=Date.now();clock();$('lv').textContent='正在抓最新的新聞…';
const live=grab('/api/news',15000);grab(RAW+'macro.json',12000).then(takeM);grab('/api/market',15000).then(async m=>{await site;if(m?.px)offer([null,m,null])});offer(await load(RAW,12000));
const L=await live;await site;const H=top3()[2],n=(H?.items||[]).length;
if(L?.items?.length&&L.items.length>=n*.6&&L.err.length<=L.src.length/2){const k=new Set(links(H)),c=L.items.filter(x=>[x,...(x.m||[])].some(y=>!k.has(y.u))).length;offer([null,null,L]);miss=0;$('lv').textContent=`${L.updated.slice(11,16)}當場抓過，${c?`多了${c}則新的`:'沒有新的'}。`}
else{miss=1;$('lv').textContent=H?`這次沒有當場抓到，下面是${tm(H.updated)}抓的。`:''}busy=0;clock()}
Promise.all([refresh(),site]).then(()=>{if(!now[0])$('hl').textContent='資料讀不到，請重新整理。'});
// ---------- 牛熊動畫 ----------
// 紅牛是利多、綠熊是利空，停在兩邊分數的比例。程式在 scene.js（原始碼是 scripts/scene3d.js）。先把數字畫好，有空才去載
// 手機不支援 3D、開了省流量、或載不到，就改放長條圖（no3），其他功能一樣
let S3=null,sk='N',sig='',weigh=()=>{},picked=()=>{}; // sk：現在看哪一種；weigh、picked 在 show 裡換成有資料的
const no3=e=>{if(e)console.warn('3D 開不了：'+e.message);S3=null;$('sc3').classList.add('no3')};
const start3=()=>{if(S3||navigator.connection?.saveData)return S3||no3();import('./scene.js').then(m=>{const q=matchMedia('(prefers-color-scheme:dark)'),dark=()=>({dark:true,light:false})[document.documentElement.dataset.theme]??q.matches;
S3=m.bullbear($('cv'),{dark:dark(),reduce:matchMedia('(prefers-reduced-motion:reduce)').matches,onPick:x=>picked(x)});q.onchange=()=>S3?.theme(dark());weigh()}).catch(no3)};
site.then(()=>(window.requestIdleCallback||setTimeout)(start3));
// ---------- 請 Claude 現在評分 ----------
// 按了就叫醒 Claude 的定時工作（netlify/functions/score.mjs），之後每 10 到 15 秒看一次 GitHub 上進行到哪裡。按的時間記在這支手機
const mem={get:k=>{try{return localStorage.getItem(k)}catch{return null}},set:(k,v)=>{try{v==null?localStorage.removeItem(k):localStorage.setItem(k,v)}catch{}}};
const cSay=(t,link)=>{$('cm').textContent=t;$('cm').hidden=!t;if(link){const a=document.createElement('a');a.href='https://claude.ai/code/routines';a.target='_blank';a.rel='noopener';a.textContent=link===2?'打開 Claude 去按立即執行':'打開 Claude 的定時工作';if(link===2)a.className='go';if(link===2)a.onclick=()=>{const at=Date.now();mem.set('cAt',at);setTimeout(cWait,0,at,'到 Claude 按了「立即執行」（Run now）以後，回到這裡等就好。')};$('cm').append(' ',a)}}; // link 是 2：點了連結就開始等新分數
const cBusy=b=>{$('cb').disabled=b;$('cb').textContent=b?'Claude 評分中…':'請 Claude 現在評分'};
const WAIT=12*6e4,REPO='tim001491/duokong-news',C={t:0,tick:0,n:0,sha:'',at:0,two:0,N:null,tau:20}; // n：取消就加一，正在讀的那次就不算
const cEnd=(t,link)=>{clearTimeout(C.t);clearInterval(C.tick);C.n++;mem.set('cAt',null);$('cg').hidden=true;cBusy(false);cSay(t,link)};
// 進度：第1步抓新聞、第2步評分、第3步換上。走到哪一步是看 GitHub 上的紀錄，每一步裡面的百分比是照平常花的時間估的
const cDraw=()=>{const s=Math.max(0,(Date.now()-C.at)/1e3),two=C.two>0,p=Math.round(two?78+19*(1-Math.exp(-(Date.now()-C.two)/1e3/C.tau)):3+72*(1-Math.exp(-s/90)));
$('cb0').style.width=p+'%';$('cb1').setAttribute('aria-valuenow',p);$('cp1').textContent=`約 ${p}%・已經等了${s<60?'':Math.floor(s/60)+'分'}${Math.floor(s%60)}秒`;
const L=[two?'新聞抓好了':'抓最新的新聞（最花時間，約2分鐘）',C.N!=null?`Claude 評分，共${C.N}則`:'Claude 評分',' 換上新分數'.trim()],k=two?1:0;
const h=L.map((x,i)=>`<li class="${i<k?'ok':i===k?'on':''}">${i<k?'✓':i+1}　${E(x)}${i===k?'…':''}</li>`).join('');if($('cs1').dataset.h!==h){$('cs1').innerHTML=h;$('cs1').dataset.h=h}};
// 先問 GitHub 新聞檔最新是哪一版，有新的才下載那一版，這樣不用等它的快取（5分鐘）；問不到就直接讀最新的
async function cWatch(){clearTimeout(C.t);const n=C.n,at=C.at,q=await grab(`https://api.github.com/repos/${REPO}/commits?path=data/headlines.json&per_page=1`,10000),sha=q?.[0]?.sha;if(n!==C.n)return;
if(!sha||sha!==C.sha){const H=await grab(sha?`https://raw.githubusercontent.com/${REPO}/${sha}/data/headlines.json`:RAW+'headlines.json',20000);if(n!==C.n)return;
if(H?.items){if(sha)C.sha=sha;
if(H.cAt&&Date.parse(H.cAt)>at){cEnd(`評好了${C.N?`，這次評了${C.N}則`:''}，分數是${tm(H.cAt)}的。`);return offer([null,null,H])}
const up=Date.parse(H.updated);if(up>at-8*6e4){C.N=H.items.slice(0,200).filter(x=>x.c==null).length;if(!C.two){C.two=Date.now();C.tau=up>at?20:60}
if(!C.N&&up>at-6*6e4){cEnd('沒有新的新聞要評，現在的分數就是最新的。');return offer([null,null,H])}}}}
if(Date.now()-at>WAIT)return cEnd('等了12分鐘還沒看到新分數。可能還在跑，也可能失敗了，可以到這裡看：',1);
cDraw();C.t=setTimeout(cWatch,C.two?1e4:15e3)}
const cWait=(at,say='')=>{clearTimeout(C.t);clearInterval(C.tick);Object.assign(C,{at,sha:'',two:0,N:null,n:C.n+1});cBusy(true);cSay(say+'通常3分鐘左右，最久約10分鐘，好了會自動換上，可以先關掉網頁。');$('cg').hidden=false;$('cx').hidden=false;cDraw();C.tick=setInterval(cDraw,1e3);cWatch()};
// 鑰匙還沒設定時，按了也先出現進度條，停在 0%，等他到 Claude 按立即執行
const cIdle=()=>{$('cg').hidden=false;$('cx').hidden=true;$('cb0').style.width='0';$('cb1').setAttribute('aria-valuenow',0);$('cp1').textContent='0%・等你按立即執行';$('cs1').dataset.h='';$('cs1').innerHTML='<li class="on">到 Claude 按立即執行…</li><li>1　抓最新的新聞</li><li>2　Claude 評分</li><li>3　換上新分數</li>'};
$('cx').onclick=()=>cEnd('');
async function cGo(){cBusy(true);cSay('正在叫 Claude…');
const d=await fetch('/api/score',{method:'POST',signal:AbortSignal.timeout(15000)}).then(r=>r.status===429?{code:'many'}:r.json()).catch(()=>({code:'net'})),r=d.code;
if(r==='ok'||r==='run'){mem.set('cAt',d.at);return cWait(d.at,r==='run'?'剛剛已經有人按了，一起等結果。':'')}
cBusy(false);$('cg').hidden=r!=='setup';if(r==='setup')cIdle();
const t=r==='wait'?new Date(d.next+288e5).toISOString().slice(11,16):'';
cSay({wait:`半小時內評過了，${t}以後可以再按。`,full:'今天按的次數用完了，明天再按。平日的定時評分照常。',setup:'還沒開始評。點下面的按鈕到 Claude，選「網站按鈕評分」，按「立即執行」（Run now），再回到這裡看進度。',token:'按鈕的鑰匙失效了，要請網站主人重新設定。',limit:'這一小時按太多次了，晚點再試。',many:'按太快了，等一分鐘再試。',net:'連不上，看一下網路再試。'}[r]||'沒叫成功，過一下再試。',r==='setup'?2:0)}
$('cb').onclick=cGo;mem.set('cPin',null);
{const at=+mem.get('cAt');if(at&&Date.now()-at<WAIT)cWait(at)}
// 回最上面：往下滑超過一個螢幕才出現。有還沒換上的新新聞，就順便換上
const upShow=()=>{$('up').hidden=scrollY<innerHeight};addEventListener('scroll',upShow,{passive:true});upShow();
$('up').onclick=()=>{if(hold)put(hold);scrollTo({top:0,behavior:matchMedia('(prefers-reduced-motion:reduce)').matches?'auto':'smooth'})};
document.addEventListener('visibilitychange',()=>{if(!document.hidden&&Date.now()-last>6e5)refresh()}); // 放著超過10分鐘再回來看，就重抓
// 重要日期：判讀時寫的（法說會、法案…），再自動加上排定的重要經濟指標。平常只列最近4個，按鈕展開看全部
const DK={'us.fed':['利率決議',/Fed|聯準會/],'us.min':['Fed會議紀錄',/會議紀錄/],'us.cpi':['CPI',/CPI/],'us.cpce':['PCE物價',/PCE/],'us.ppi':['PPI',/PPI/],'us.nfp':['非農就業',/非農|就業/],'us.un':['失業率',/失業率|就業/],'us.gdp':['GDP',/GDP/],'us.rs':['零售銷售',/零售/],'us.ism':['ISM製造業',/ISM製造/],'us.isms':['ISM服務業',/ISM服務/],'cn.pmi':['官方PMI',/中國.*PMI/],'cn.gdp':['經濟成長率',/中國.*(GDP|成長率)/],'jp.boj':['央行利率決議',/日本央行|日銀/],'kr.ex':['出口',/韓國.*出口/],'eu.ecb':['央行利率決議',/歐洲央行/],'tw.ord':['外銷訂單',/外銷訂單/],'tw.ex':['出口',/台灣.*出口/],'tw.cpi':['CPI',/台灣.*CPI/],'tw.li':['景氣燈號',/景氣/],'tw.gdp':['經濟成長率',/成長率/]};
function drawD(){
const cal=now[0]?.cal;if(!cal)return;
const T=n=>new Date(Date.now()+288e5+n).toISOString(),d0=T(0).slice(0,10),d1=T(864e5).slice(0,10),cut=T(-18e5),A={};
for(const x of mac?.next||[]){const k=DK[x.k],d=x.t.slice(0,10),h=x.t.slice(11,16);if(!k||(x.k=='kr.ex'&&+d.slice(8)>10)||cal.some(r=>r[0]==d&&k[1].test(r[2])))continue;(A[d+h+x.c]||=[d,h,x.c,[]])[3].push(k[0])} // 韓國出口月中那次只是修正，不列
const L=[...cal,...Object.values(A).map(([d,h,c,n])=>[d,h,c+n.join('、')])].filter(r=>r[0]>d0||(r[0]==d0&&(!r[1]||r[0]+'T'+r[1]>=cut.slice(0,16)))).sort((a,b)=>(a[0]+a[1]).localeCompare(b[0]+b[1]));
const N=4,S=dx?L:L.slice(0,N);$('dt').hidden=!L.length;$('dn').hidden=!dx;
$('dl').innerHTML=S.map((r,i)=>`<li class="${r[0]==d0?'now ':''}${i&&S[i-1][0]==r[0]?'c':''}"><b>${i&&S[i-1][0]==r[0]?'':r[0]==d0?'今天 '+md(r[0]):r[0]==d1?'明天 '+md(r[0]):md(r[0])+`（${'日一二三四五六'[new Date(r[0]+'T00:00:00Z').getUTCDay()]}）`}</b><span>${r[1]?`<i>${E(r[1])}</i>`:''}${E(r[2])}</span></li>`).join('');
$('dx').hidden=L.length<=N;$('dx').textContent=dx?'收合 ▴':`展開全部${L.length}個 ▾`;$('dx').setAttribute('aria-expanded',!!dx);
$('dx').onclick=()=>{dx=!dx;try{localStorage.setItem('dx',dx?1:'')}catch(e){}drawD()}}
// 經濟指標：最近公布、各國最新一次、接下來要公布的
function drawM(){
const C={tw:['台灣'],us:['美國'],as:['中國','日本','韓國','歐元區','英國']},wd=d=>'日一二三四五六'[new Date(d+'T00:00:00Z').getUTCDay()],mi=s=>E(s).replace(/-(?=\d)/g,'−'),now=new Date(Date.now()+288e5).toISOString().slice(0,19)+'+08:00';
$('mc').innerHTML=[['','最近公布'],['tw','台灣'],['us','美國'],['as','中日韓歐'],['next','接下來']].map(([v,t])=>`<button data-v="${v}" aria-pressed="${v==mv}">${t}</button>`).join('');
$('mc').onclick=e=>{const b=e.target.closest('button');if(b){mv=b.dataset.v;drawM()}};
const tag=x=>x.d!=null?[x.d?'F':'',x.d>0?'高於預期':x.d<0?'低於預期':'符合預期']:x.q!=null?['',x.q>0?'比上次高':x.q<0?'比上次低':'和上次一樣']:null,nm=(x,no)=>(no?'':`<i>${E(x.c)}</i>`)+E(x.n)+(x.m?`<span>（${E(x.m)}）</span>`:'');
const pv=x=>[x.f&&'預期'+mi(x.f),x.p&&'上次'+mi(x.p)].filter(Boolean).join('・'),day=t=>t.slice(0,10),hd=d=>`<h2 class="eh">${md(d)}（${wd(d)}）${d==day(now)?'今天':''}</h2>`;
const row=(x,dt)=>{const g=tag(x);return `<div class="e"><div><h3>${nm(x,dt)}</h3><p>${pv(x)}</p>${x.x?`<p class="mut">${/\.gdp$/.test(x.k)?'季增':E(x.x.n)}${mi(x.x.a||'')}${pv(x.x)?`（${pv(x.x)}）`:''}</p>`:''}${x.h||dt?`<p class="mut">${dt&&x.t?md(x.t)+(x.k=='tw.rate'?'起':'公布')+(x.h?'。':''):''}${E(x.h||'')}</p>`:''}</div><div class="ev"><b>${mi(x.a)}</b>${g?`<span class="${g[0]}">${g[1]}</span>`:''}</div></div>`};
const nx=x=>`<div class="e"><div><h3>${nm(x)}</h3><p>${pv(x)||'還沒有預期數字'}</p>${x.h?`<p class="mut">${E(x.h)}</p>`:''}</div><div class="ev"><b class="s">${x.t.slice(11,16)}</b>${x.late?'<span class="F">等數字</span>':''}</div></div>`;
const by=(L,r)=>{let d='',o='';for(const x of L){const k=day(x.t);if(k!=d){d=k;o+=hd(k)}o+=r(x)}return o};
let L,h;const td=mac.next.filter(x=>day(x.t)==day(now)&&(x.t>now||x.late));
if(mv=='next'){L=mac.next.filter(x=>x.t>now||x.late);h=by(L,nx);$('mh').textContent=L.length?'時間都是台灣時間。美國的預期數字通常公布前幾天才會出來。':'目前沒有排定的指標。'}
else if(mv){L=mac.now.filter(x=>C[mv].includes(x.c)).sort((a,b)=>b.w-a.w||(b.t||'').localeCompare(a.t||''));h=(mv=='as'?C.as.map(c=>{const g=L.filter(x=>x.c==c);return g.length?`<h2 class="eh">${c}</h2>`+g.map(x=>row(x,1)).join(''):''}).join(''):L.map(x=>row(x,1)).join(''));$('mh').textContent='每個指標最近一次的數字，影響大的在前。'}
else{const cut=new Date(Date.now()-10*864e5).toISOString().slice(0,10);L=mac.now.filter(x=>x.t);const q=L.filter(x=>day(x.t)>=cut);L=q.length>7?q:L.slice(0,12);h=(td.length?`<h2 class="eh">今天要公布</h2>`+td.map(nx).join(''):'')+by(L,x=>row(x));$('mh').textContent='最近10天公布的。標黃色的是和市場預期不一樣的，股市通常對這種比較有反應。'}
$('ml').innerHTML=h;
$('mn').innerHTML=`指標更新到${tm(mac.updated)}。國外的數字和預期來自<a href="https://www.nasdaq.com/market-activity/economic-calendar" target="_blank" rel="noopener">Nasdaq經濟日曆</a>；台灣的來自<a href="https://www.stat.gov.tw/" target="_blank" rel="noopener">主計總處統計資訊網</a>、中央銀行、中經院，官方沒有提供預期數字。${mac.err?.length?`這次沒抓到：${E(mac.err.join('、'))}。`:''}`}
function show(N,M,H,news){
clock();
const{items:D,px}=trackNews(N,M,today);
const sum=(s,k)=>D.filter(x=>x.side==s&&(!k||x.status==k)).reduce((a,x)=>a+x.impact,0),num=(s,k)=>D.filter(x=>x.side==s&&x.status==k).length,fl=D.filter(x=>x.flag).length;
const U=sum('u'),B=sum('d'),un=sum('u','N'),bn=sum('d','N');
// 左紅右綠一整條，長度照分數比；net：右邊的相減分數，紅是偏多、綠是偏空
const split=(u,d,nu,nd,q)=>`<div class="sp"><div class="b up" style="flex-grow:${u}">利多 ${u}分・${nu}${q}</div><div class="b dn" style="flex-grow:${d}">利空 ${d}分・${nd}${q}</div></div>`,net=(v,flat)=>`<b class="${flat||!v?'':v>0?'u':'d'}">${sg(v)}<i>分</i></b>`;
$('nbt').textContent=H?.cAt?`${tm(H.cAt)} 評分`:'';
$('sub').textContent=`${D.length}條合計 ${sg(U-B)}分，${U==B?'多空打平':U<B?'偏空':'偏多'}（利多${U}、利空${B}）。`;$('sub').insertAdjacentHTML('beforeend','<span class="mut">按上面三格，牛熊會換成那一種。</span>');
$('st').innerHTML=['N','O','R'].map(k=>{const u=sum('u',k),d=sum('d',k);return `<button data-k="${k}"><span>${K[k]}</span>${net(u-d)}<i class="mini"><i style="flex-grow:${u}"></i><i style="flex-grow:${d}"></i></i></button>`}).join('');
// 選哪一種，標題、底色、數字和牛熊就一起換。top：點牛或熊時，輪流出現那邊影響最大的幾條
const g=Object.fromEntries(['N','O','R'].map(k=>{const T=s=>D.filter(x=>x.side==s&&x.status==k).sort((a,b)=>b.impact-a.impact||(b.date||'').localeCompare(a.date||'')).slice(0,6);return[k,{u:sum('u',k),d:sum('d',k),top:{u:T('u'),d:T('d')}}]}));
weigh=k=>{if(k)sk=k;const u=sum('u',sk),d=sum('d',sk),nu=num('u',sk),nd=num('d',sk),say=u==d?'多空一樣重':d>u?'利空比利多重':'利多比利空重';
$('he').className=u==d?'':d>u?'dn':'up';$('hl').innerHTML=`<small>${K[sk]}的大消息</small><span>${say}</span>`;$('hs').innerHTML=`${sg(u-d)}<i>分</i>`;
$('pl').innerHTML=`利多 ${nu}條<b>${u}<i>分</i></b>`;$('pr').innerHTML=`利空 ${nd}條<b>${d}<i>分</i></b>`;$('pb').innerHTML=split(u,d,nu,nd,'條');$('cv').setAttribute('aria-label',`牛熊對推，${K[sk]}的大消息：利多${nu}條${u}分，利空${nd}條${d}分，${say}`);
for(const b of $('st').children)b.setAttribute('aria-pressed',b.dataset.k==sk);
const j=sk+JSON.stringify(g);if(j!==sig||k){picked(null);if(S3){const first=!sig;sig=j;S3.show({k:sk,g},first)}}};
$('st').onclick=e=>{const b=e.target.closest('button');if(b)weigh(b.dataset.k)};
// 點到牛或熊：下面寫出是哪條消息，再點就跳到清單裡那一條
picked=x=>{const o=x&&D.find(y=>y.id==x.id);$('pk').innerHTML=o?`<button class="${o.side=='u'?'up':'dn'}"><span class="n s${o.impact}">${o.side=='u'?'+':'−'}${o.impact}</span><span>${E(o.title)}</span><u>看說明</u></button>`:'紅綠地墊是兩邊分數的比例，白線是正中間。<br>點牛或熊看大消息，左右滑可以轉。';
if(o)$('pk').firstChild.onclick=()=>{Object.assign(f,{s:'',k:o.status,c:'',q:''});$('q').value=$('cat').value='';lim=200;draw();history.replaceState(null,'','#list');go('list');const a=$('n-'+o.id);a?.scrollIntoView({block:'start',behavior:matchMedia('(prefers-reduced-motion:reduce)').matches?'auto':'smooth'});a?.classList.add('hit');setTimeout(()=>a?.classList.remove('hit'),2400)}};
if(!$('pk').textContent)picked(null);weigh();
// 最新新聞的分數：固定看評過的最新100則，免得有時新聞多、有時少，分數忽高忽低
// 程式粗估的（e）不顯示也不算分，標「未評」，等 Claude 或模型評過才有分數（使用者 2027-01-01 要求）
for(const x of H?.items||[])if(x.e)delete x.v;
const HS=(H?.items||[]).filter(x=>x.v!=null),add=L=>{const o={u:0,d:0,nu:0,nd:0,n:L.length};for(const x of L)x.v>0?(o.u+=x.v,o.nu++):x.v<0&&(o.d-=x.v,o.nd++);o.s=o.u-o.d;o.j=L.filter(x=>x.j).length;o.w=Math.abs(o.s)<=8?'多空差不多':o.s>0?'偏多':'偏空';return o}; // 總分平均會差8分左右，差距這麼小就不說偏哪邊
const s100=add(HS.slice(0,100)),pre=add(HS.slice(100,200));
$('ng').hidden=!HS.length;if(HS.length)$('ng').innerHTML=`<small>最新${s100.n}則新聞標題</small><div class="nt2"><b>${s100.w}</b>${net(s100.s,Math.abs(s100.s)<=8)}</div>${split(s100.u,s100.d,s100.nu,s100.nd,'則')}<p class="mut">從${md(HS[s100.n-1].at)} ${HS[s100.n-1].at.slice(11,16)}開始。${pre.n>49?`再往前${pre.n}則是${sg(pre.s)}分。`:''}${s100.j?`Claude只看標題評的，可能有錯。`:'分數是AI模型看標題評的，會有錯。'}${H.items.length>HS.length?`<br>還有${H.items.length-HS.length}則沒評分，沒算進去。要評就按下面的按鈕。`:''}</p>`;
// 和 3 個、20 個交易日、3 個月的平均比。avg(資料, 數字寫法, 平均後面的單位, 差距後面的單位)；資料不夠長的那一行不寫
const avg=(a,f,u,w)=>{const z=a.at(-1),q=n=>+f(n).replace(/,/g,''),from=new Date(Date.parse(z[0])-92*864e5).toISOString().slice(0,10),g=(l,b)=>{const m=b.reduce((s,r)=>s+r[1],0)/b.length,k=q(z[1])-q(m),t=f(Math.abs(k));return`${l}平均${f(m)}${u} ${+t.replace(/,/g,'')?(k>0?'高':'低')+'\u2060'+t+w:'一樣'}`};
  return[a.length>2&&g('3日',a.slice(-3)),a.length>19&&g('20日',a.slice(-20)),a.length>19&&Date.parse(z[0])-Date.parse(a[0][0])>84*864e5&&g('3個月',a.filter(r=>r[0]>=from))].filter(Boolean).join('\n')};
// 市場關鍵數據：10 格，兩格一排。tile(名稱, 數字, 增減, 顏色（正的紅、負的綠、0 不上色）, 下面小字；小字寫成 [字, 網址] 就是連結, 連結下面再加的小字)
const T=[],tile=(l,v,c,g,x,y)=>T.push(`<div><small>${E(l)}</small><b class="${g>0?'u':g<0?'d':''}">${E(v).replace(/[口億]$/,'<i>$&</i>')}</b><b class="${g>0?'u':g<0?'d':''}">${E(c)}</b>${!x?'':Array.isArray(x)?`<small><a href="${E(x[1])}" target="_blank" rel="noopener">${E(x[0])}</a></small>`:`<small>${E(x).replaceAll('\n','<br>')}</small>`}${y?`<small>${E(y).replaceAll('\n','<br>')}</small>`:''}</div>`),ar=v=>v>0?'▲':v<0?'▼':'';
const F=futOi(N,M,new Date(Date.now()+288e5).toISOString().slice(0,16)); // 期交所沒有的日子，用 Claude 從新聞補的
if(M){const p2=s=>{const a=px[s]||[];return a.length>1?[a.at(-1),a.at(-2)]:null},upTo=(a,d)=>(a||[]).filter(r=>r[1]&&r[0]<=d).at(-1);
  const pct=(l,s,f,x)=>{const z=p2(s);if(z){const c=(z[0][1]/z[1][1]-1)*100;tile(`${l} ${md(z[0][0])}`,f(z[0][1]),ar(c)+Math.abs(c).toFixed(2)+'%',c,x?.(z[0]))}};
  const o=F.oi.at(-1),op=F.oi.at(-2),by=o&&F.by[o[0]];if(o){const c=op?o[1]-op[1]:0;tile(`外資期貨淨${o[1]<0?'空':'多'}單 ${md(o[0])}`,cm(o[1])+'口',(o[1]<0?-c:c)>0?'增'+cm(c):c?'減'+cm(c):'',o[1],by&&[`數字來自${by[0]}`,by[1]],avg(F.oi.map(r=>[r[0],o[1]<0?-r[1]:r[1]]),cm,'',''))} // 顏色看淨空還是淨多：淨空是綠、淨多是紅（使用者 2027-01-02 要求），不看今天增減
  const spot=(l,j)=>{const n=M.inst||[],e=n.at(-1);if(e){let k=0;for(let i=n.length-1;i>=0&&Math.sign(n[i][j])==Math.sign(e[j]);i--)k++;tile(`${l} ${md(e[0])}`,`${e[j]>0?'買':'賣'}超${cm(e[j])}億`,k>1?`連${k}天`:'',e[j])}};spot('外資現貨',1);
  // 外資多單：只算買進的口數（淨空單＝空單－多單）。平均只用最近連續的交易日算，中間有缺就不算
  const q=F.long.at(-1),q0=F.long.at(-2);if(q){const ds=(px.TAIEX||[]).map(r=>r[0]),pv=d=>ds[ds.indexOf(d)-1];let i=F.long.length-1;while(i>0&&F.long[i-1][0]==pv(F.long[i][0]))i--;
    const c=q0?q[1]-q0[1]:0,net=F.oi.find(r=>r[0]==q[0]);tile(`外資期貨多單 ${md(q[0])}`,cm(q[1])+'口',c?(q0[0]==pv(q[0])?'':`比${md(q0[0])}`)+(c>0?'增':'減')+cm(c):'',1,q[2]&&[`數字來自${q[2]}`,q[3]],[net&&`空單${cm(q[1]-net[1])}口`,avg(F.long.slice(i),cm,'','')].filter(Boolean).join('\n'))}
  pct('那斯達克','IXIC',cm);
  pct('加權指數','TAIEX',cm,z=>{const t=(M.turn||[]).find(r=>r[0]==z[0]);return[t&&`成交${cm(t[1])}億`,avg(px.TAIEX,cm,'','')].filter(Boolean).join('\n')});
  const g=(M.margin||[]).at(-1),g0=(M.margin||[]).at(-2);if(g&&g0){const c=Math.round(g[1]-g0[1]);tile(`融資餘額 ${md(g[0])}`,cm(g[1])+'億',c?(c>0?'增':'減')+cm(c)+'億':'沒什麼變',0,avg(M.margin,cm,'','億'))} // 增加不一定是好或壞，不上色
  pct('台積電ADR','TSM',v=>v.toFixed(2),z=>{const t=upTo(px['2330'],z[0]),r=upTo(M.twd,z[0]);if(!t||!r)return;const k=(z[1]*r[1]/5/t[1]-1)*100;return`比台股${k<0?'便宜':'貴'}${Math.abs(k).toFixed(1)}%`}); // 1 股 ADR 是 5 股台積電
  pct('費半','SOX',cm);
  const w=(M.twd||[]).at(-1),w0=(M.twd||[]).at(-2);if(w&&w0){const c=w[1]-w0[1],a=Math.abs(c);tile(`台幣匯率 ${md(w[0])}`,w[1].toFixed(3),a<5e-4?'平盤':(c>0?'貶':'升')+(a>=.1?(a*10).toFixed(2)+'角':(a*100).toFixed(1)+'分'),a<5e-4?0:-c,'1美元換多少台幣')}
  const z=p2('US10Y');if(z){const c=z[0][1]-z[1][1];tile(`美國10年債殖利率 ${md(z[0][0])}`,z[0][1].toFixed(2)+'%',ar(c)+Math.abs(c).toFixed(2),-c,avg(px.US10Y,v=>v.toFixed(2),'%',''))}}
$('mk').innerHTML=T.join('');$('mk').hidden=$('mkh').hidden=!T.length;$('mkt').textContent=M?`${tm(M.updated)} 更新`:'';
const old=M&&Date.now()-Date.parse(M.updated)>4*864e5,er=(M?.err||[]).map(e=>e.split('：')[0]),fx=e=>/^(外資期貨|微台)/.test(e),lost=er.filter(e=>!fx(e)); // 外資期貨真的少了某一天才說；微台不在這 10 格裡，不用說
$('upd').innerHTML=[old&&'<b class="u">市場關鍵數據超過4天沒有更新，自動抓資料可能停了。</b>',F.gap.length&&F.oi.length&&`${er.some(fx)?'期交所連不上，':''}外資期貨還停在${md(F.oi.at(-1)[0])}。`,lost.length&&`這次沒抓到：${E(lost.join('、'))}`].filter(Boolean).join(' ');$('upd').hidden=!$('upd').innerHTML;
// 分頁
const TB=['list','news','macro'],go=v=>{for(const k of TB){$('v-'+k).hidden=k!=v;$('t-'+k).setAttribute('aria-selected',k==v)}},cur=()=>TB.includes(location.hash.slice(1))?location.hash.slice(1):'list';
document.querySelector('nav').onclick=e=>{const v=e.target.dataset.v;if(!v)return;history.replaceState(null,'','#'+v);go(v)};onhashchange=()=>go(cur());go(cur());
// 追蹤表
if(f.k=='F'&&!fl)f.k='N';
const bt=(id,key,o)=>{$(id).innerHTML=o.map(([v,t])=>`<button data-v="${v}">${t}</button>`).join('');$(id).onclick=e=>{const b=e.target.closest('button');if(!b)return;f[key]=b.dataset.v;lim=40;draw()}};
bt('side','s',[['','全部'],['u','利多'],['d','利空']]);bt('stat','k',[['','全部'],['N','還沒反映'],['O','持續中'],['R','已反映'],['F','要重看']]);
$('cat').innerHTML='<option value="">所有分類</option>'+(D.some(x=>x.p)?'<optgroup label="主題">'+[['#M','總經'],['#I','經濟指標'],['#W','權值股'],['#F','國外']].map(([v,t])=>`<option value="${v}">${t}</option>`).join('')+'</optgroup>':'')+'<optgroup label="分類">'+[...new Set(D.map(x=>x.cat))].filter(c=>c!='總經').map(c=>`<option>${E(c)}</option>`).join('')+'</optgroup>';$('cat').value=f.c;if($('cat').selectedIndex<0){f.c='';$('cat').value=''}
$('cat').onchange=e=>{f.c=e.target.value;lim=40;draw()};$('q').oninput=e=>{f.q=e.target.value.trim().toLowerCase();lim=40;draw()};$('more').onclick=()=>{lim+=40;draw()};
function draw(){
for(const[id,key]of[['side','s'],['stat','k']])for(const b of $(id).children)b.setAttribute('aria-pressed',b.dataset.v==f[key]);
try{localStorage.setItem('nf',JSON.stringify({s:f.s,k:f.k,c:f.c}))}catch(e){}
const A=D.filter(x=>(!f.k||(f.k=='F'?x.flag:x.status==f.k))&&(!f.c||(f.c[0]=='#'?(x.p||'').includes(f.c[1]):x.cat==f.c))&&(!f.q||(x.title+x.note+x.next+x.nm).toLowerCase().includes(f.q))).sort((a,b)=>!!b.flag-!!a.flag||b.impact-a.impact||b.date.localeCompare(a.date)),L=A.filter(x=>!f.s||x.side==f.s),ot=f.k=='F'&&f.s?A.length-L.length:0,os=ot?`${f.s=='u'?'利空':'利多'}還有${ot}條。`:'';
$('stat').querySelector('[data-v=F]').textContent=`要重看 ${D.filter(x=>x.flag&&(!f.s||x.side==f.s)).length}`; // 數字跟著利多、利空走
$('cnt').textContent=L.length?`共${L.length}條，影響力大的在前。${os}百分比是消息後的漲跌。`:f.k=='F'?(os?`這邊沒有要重看的，${os}`:'目前沒有要重看的消息。'):'沒有符合的消息，換個條件試試。';
$('ls').innerHTML=L.slice(0,lim).map(x=>{const u=link(x.url),g='https://news.google.com/search?hl=zh-TW&amp;gl=TW&amp;ceid=TW:zh-Hant&amp;q='+encodeURIComponent(x.title.replace(/^傳/,'')),h=(x.hist||[]).length>1?x.hist.map(([d,k])=>md(d)+' '+K[k]).join(' → '):'';
return `<article class="i ${x.side=='u'?'up':'dn'}" id="n-${E(x.id)}"><div class="n s${x.impact}" title="影響力${x.impact}分">${x.side=='u'?'+':'−'}${x.impact}</div><div><h3><a href="${u||g}" target="_blank" rel="noopener">${E(x.title)}</a></h3><div class="r"><span class="t ${x.status}">${K[x.status]}</span>${x.flag?`<span class="t F">${E(x.flag)}</span>`:''}${x.pc!=null?`<span>${E(x.nm)} <b class="${x.pc>0?'u':x.pc<0?'d':''}">${sg(x.pc)}%</b> <span class="mut">${x.say}</span></span>`:x.wait?`<span class="mut">${E(x.nm)} ${x.wait}</span>`:''}</div>${x.from?`<p class="m">${E(x.from)}。等下次判讀更新</p>`:''}<p>${E(x.note)}</p>${x.next?`<p><b>接著看：</b>${E(x.next)}</p>`:''}<p class="m">${md(x.date)}・${E(x.cat)}・${u?`<a href="${u}" target="_blank" rel="noopener">${E(x.src)}</a>`:`沒存原文，<a href="${g}" target="_blank" rel="noopener">搜尋相關新聞</a>`}${h?`<br>${h}`:''}</p></div></article>`}).join('');
$('more').hidden=L.length<=lim}
draw();
// 最新新聞：同一件事併成一組；英文附機器翻譯
if(news){
const HI=H?.items||[],isNew=x=>(x.a0||x.at)>N.judged,outs=x=>new Set([x.s,...(x.m||[]).map(y=>y.s)]).size;
const NK={'':()=>1,hot:x=>outs(x)>1,en:x=>x.k=='en',tr:x=>x.k=='tr'||/川普|Trump/.test((x.z||'')+x.t),of:x=>x.k=='of'||x.s=='聯準會'};
$('ny').hidden=!HS.length;$('ny').innerHTML=[['','多空都看'],['u','利多'],['d','利空'],['b','3分以上']].map(([v,t])=>`<button data-v="${v}">${t}</button>`).join('');const NV={'':()=>1,u:x=>x.v>0,d:x=>x.v<0,b:x=>Math.abs(x.v)>2};
$('nk').innerHTML=[['','不限來源'],['hot','多家報導'],['en','英文外媒'],['tr','川普'],['of','官方公告']].map(([v,t])=>`<option value="${v}">${t}</option>`).join('');$('nk').value=nf;
$('nt').hidden=!HI.some(x=>x.p);$('nt').innerHTML=[['','全部'],['M','總經'],['I','經濟指標'],['W','權值股'],['F','國外']].map(([v,t])=>`<button data-v="${v}">${t}</button>`).join('');
const src=x=>E(x.s)+(x.k=='en'||x.k=='tr'?'・英文':''),ttl=x=>`<a href="${link(x.u)}" target="_blank" rel="noopener">${E(x.z||x.t)}${x.z&&x.k!='of'?`<span class="o" lang="en">${E(x.t)}</span>`:''}</a>`;
const drawN=()=>{for(const b of $('nt').children)b.setAttribute('aria-pressed',b.dataset.v==nt);for(const b of $('ny').children)b.setAttribute('aria-pressed',b.dataset.v==nv);
const L=HI.filter(x=>NK[nf](x)&&NV[nv](x)&&(!nt||(x.p||'').includes(nt))&&(!nq||[x,...(x.m||[])].some(y=>((y.z||'')+y.t+y.s).toLowerCase().includes(nq))));if(nf=='hot')L.sort((a,b)=>outs(b)-outs(a)||b.at.localeCompare(a.at));
const w=L.filter(isNew).length;$('nh').textContent=L.length?`${L.length}則，${nf=='hot'?'越多家報導的越前面':'最新的在前'}。${w?`標「新」的${w}則是重大消息追蹤上次判讀後才出來的。`:''}`:HI.length?'沒有符合的新聞。':'還沒有抓到新聞。';
$('nl').innerHTML=L.slice(0,nl).map(x=>{const m=x.m||[],c=x.n||m.length;return `<div class="h ${x.v==null?(x.e?'sc':''):x.v>0?'up sc':x.v<0?'dn sc':'sc'}">${x.v==null?(x.e?'<div class="n"><small>未評</small></div>':''):`<div class="n s${Math.abs(x.v)}">${x.v?sg(x.v):'0'}</div>`}<div>${isNew(x)?'<span class="new">新</span>':''}${ttl(x)}<span class="mut">${tm(x.at0||x.at)}・${src(x)}</span>${m.length?`<details><summary>同一件事還有${c}則${x.at0&&x.at0<x.at?`，最新${x.at.slice(11,16)}`:''}</summary><ul>${m.map(y=>`<li>${ttl(y)}<span class="mut">${tm(y.at)}・${src(y)}</span></li>`).join('')}</ul></details>`:''}${x.d?`<details><summary>看公告內容</summary><p class="dd">${E(x.d)}</p></details>`:''}</div></div>`}).join('');$('nmore').hidden=L.length<=nl};
$('nk').onchange=e=>{nf=e.target.value;nl=40;drawN()};$('nt').onclick=e=>{const b=e.target.closest('button');if(!b)return;nt=b.dataset.v;nl=40;drawN()};$('ny').onclick=e=>{const b=e.target.closest('button');if(!b)return;nv=b.dataset.v;nl=40;drawN()};$('nq').oninput=e=>{nq=e.target.value.trim().toLowerCase();nl=40;drawN()};$('nmore').onclick=()=>{nl+=40;drawN()};drawN();
$('ns').innerHTML=`${H?.src?.length?`<b>自動抓的${H.src.length}個來源：</b>${E(H.src.join('、'))}。`:''}已去掉重複和跟市場無關的。英文標題是機器翻譯，請以原文為準。川普貼文來自第三方存檔網站。${H?.err?.length?`<br>這次沒連上：${E(H.err.join('、'))}`:''}`;
}
drawD();
}}
