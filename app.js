// 網頁的程式（資料怎麼載入、怎麼畫）。要放在獨立檔案，因為 netlify.toml 設定了不執行寫在網頁裡的程式碼
{
const $=i=>document.getElementById(i),tm=s=>md(s)+' '+s.slice(11,16),E=s=>String(s??'').replace(/[&<>"']/g,c=>'&#'+c.charCodeAt()+';');
const K={N:'還沒反映',O:'持續中',R:'已反映'};
const md=d=>+d.slice(5,7)+'/'+ +d.slice(8,10),sg=v=>(v>0?'+':v<0?'−':'')+Math.abs(v),cm=n=>Math.abs(n).toLocaleString('en-US',{maximumFractionDigits:0});
const today=new Date(Date.now()+288e5).toISOString().slice(0,10),link=u=>/^https?:\/\//.test(u||'')?E(u):'';
let f={s:'',k:'N',c:'',q:''},lim=40,nf='',nv='',nq='',nl=40;try{Object.assign(f,JSON.parse(localStorage.getItem('nf')||'{}'),{q:''})}catch(e){}
// 資料有三個地方：網站上的、GitHub 上的（比較新）、當場抓的新聞。先到先畫，比較新的再換上去
const grab=(u,t)=>fetch(u,{cache:'no-cache',signal:AbortSignal.timeout(t)}).then(r=>r.ok?r.json():null).catch(()=>null),load=(b,t)=>Promise.all(['news','market','headlines'].map(n=>grab(b+n+'.json',t)));
let now=[null,null,null],hold=null,last=0,busy=0,miss=0;
// 最上面那條：這個網頁更新到幾點。先寫存著的時間，當場抓完就換成新的；超過1小時沒有更新，用黃底提醒
const clock=()=>{const[N,M,H]=now,t=[M?.updated,H?.updated].filter(Boolean).sort().at(-1);if(!t)return;
const m=Math.max(0,Math.floor((Date.now()-Date.parse(t))/6e4)),ago=m<1?'剛剛':m<60?m+'分鐘前':m<1440?Math.floor(m/60)+'小時前':Math.floor(m/1440)+'天前';
$('tb').textContent=`更新到 ${md(t)}（${'日一二三四五六'[new Date(t.slice(0,10)+'T00:00:00Z').getUTCDay()]}）${t.slice(11,16)}`;
$('ts').textContent=busy?'正在抓最新的…':miss?ago+'，沒抓到新的':ago;$('ts').className=!busy&&m>59?'late':'';
$('td').innerHTML=[H&&'新聞 '+tm(H.updated),M&&'行情 '+tm(M.updated),H?.cAt&&'Claude評分 '+tm(H.cAt),N&&'追蹤表判讀 '+tm(N.judged)].filter(Boolean).map(s=>`<i>${E(s)}</i>`).join('　')};
setInterval(clock,3e4);
const ver=x=>x?.judged||x?.updated||'',top3=()=>hold||now,links=H=>(H?.items||[]).flatMap(x=>[x.u,...(x.m||[]).map(y=>y.u)]);
const reading=()=>!$('v-news').hidden&&($('nl').getBoundingClientRect().top<40||!!$('nl').querySelector('details[open]'));
const put=c=>{const n=c[0]!==now[0]||c[2]!==now[2];now=c;hold=null;$('fr').hidden=true;show(...c,n)}; // n：新聞清單有沒有變，沒變就不重畫
const offer=b=>{const t=top3(),c=t.map((x,i)=>ver(b[i])>ver(x)?b[i]:x);if(!c[0]||c.every((x,i)=>x===t[i]))return;
if(!now[0]||!reading()||(c[0]===now[0]&&c[2]===now[2]))return put(c);
hold=c;$('fr').hidden=false;if(c[1]!==now[1]){now[1]=c[1];show(...now,false)}}; // 正在看新聞：行情先換，新聞等他按
$('fr').onclick=()=>{put(hold);document.querySelector('nav').scrollIntoView()};
const site=load('data/',15000).then(offer);
async function refresh(){if(busy)return;busy=1;last=Date.now();clock();$('lv').textContent='正在抓最新的新聞…';
const live=grab('/api/news',15000);grab('/api/market',15000).then(async m=>{await site;if(m?.px)offer([null,m,null])});offer(await load('https://raw.githubusercontent.com/tim001491/duokong-news/main/data/',12000));
const L=await live;await site;const H=top3()[2],n=(H?.items||[]).length;
if(L?.items?.length&&L.items.length>=n*.6&&L.err.length<=L.src.length/2){const k=new Set(links(H)),c=L.items.filter(x=>[x,...(x.m||[])].some(y=>!k.has(y.u))).length;offer([null,null,L]);miss=0;$('lv').textContent=`${L.updated.slice(11,16)}當場抓過，${c?`多了${c}則新的`:'沒有新的'}。`}
else{miss=1;$('lv').textContent=H?`這次沒有當場抓到，下面是${tm(H.updated)}抓的。`:''}busy=0;clock()}
Promise.all([refresh(),site]).then(()=>{if(!now[0])$('sub').textContent='資料讀不到，請重新整理。'});
// 回最上面：往下滑超過一個螢幕才出現。有還沒換上的新新聞，就順便換上
const upShow=()=>{$('up').hidden=scrollY<innerHeight};addEventListener('scroll',upShow,{passive:true});upShow();
$('up').onclick=()=>{if(hold)put(hold);scrollTo({top:0,behavior:matchMedia('(prefers-reduced-motion:reduce)').matches?'auto':'smooth'})};
document.addEventListener('visibilitychange',()=>{if(!document.hidden&&Date.now()-last>6e5)refresh()}); // 放著超過10分鐘再回來看，就重抓
function show(N,M,H,news){
clock();
const{items:D,px}=trackNews(N,M,today);
const sum=(s,k)=>D.filter(x=>x.side==s&&(!k||x.status==k)).reduce((a,x)=>a+x.impact,0),num=(s,k)=>D.filter(x=>x.side==s&&x.status==k).length,fl=D.filter(x=>x.flag).length;
const U=sum('u'),B=sum('d'),un=sum('u','N'),bn=sum('d','N');
$('hl').innerHTML=`<span>還沒反映的消息，</span><span>${un==bn?'多空一樣重':bn>un?'利空比利多重':'利多比利空重'}</span>`;
$('sub').textContent=`利多${U}分 − 利空${B}分 = ${sg(U-B)}分，${U==B?'多空打平':U<B?'偏空':'偏多'}。只看還沒反映的：${sg(un-bn)}分。`;
const mx=Math.max(...['N','O','R'].flatMap(k=>[sum('u',k),sum('d',k)]),1);
$('st').innerHTML=['N','O','R'].map(k=>`<div><b>${K[k]}</b><span class="mut">相減 ${sg(sum('u',k)-sum('d',k))}分</span>${['u','d'].map(s=>`<div class="b ${s=='u'?'up':'dn'}" style="width:${Math.max(sum(s,k)/mx*100,34)}%">${s=='u'?'利多':'利空'} ${sum(s,k)}分・${num(s,k)}條</div>`).join('')}</div>`).join('');
// 最新新聞的估分：固定看最新的100則，免得有時新聞多、有時少，分數忽高忽低
const HS=(H?.items||[]).filter(x=>x.v!=null),add=L=>{const o={u:0,d:0,nu:0,nd:0,n:L.length};for(const x of L)x.v>0?(o.u+=x.v,o.nu++):x.v<0&&(o.d-=x.v,o.nd++);o.s=o.u-o.d;o.e=L.filter(x=>x.e).length;o.j=L.filter(x=>x.j).length;o.w=Math.abs(o.s)<=8?'多空差不多':o.s>0?'偏多':'偏空';return o}; // 總分平均會差8分左右，差距這麼小就不說偏哪邊
const s100=add(HS.slice(0,100)),pre=add(HS.slice(100,200)),bar=(s,v,n,m)=>`<div class="b ${s}" style="width:${Math.max(v/m*100,34)}%">${s=='up'?'利多':'利空'} ${v}分・${n}則</div>`;
$('ng').hidden=!HS.length;if(HS.length)$('ng').innerHTML=`<b>最新${s100.n}則新聞${s100.w}</b><span class="mut">相減 ${sg(s100.s)}分</span>${bar('up',s100.u,s100.nu,Math.max(s100.u,s100.d,1))}${bar('dn',s100.d,s100.nd,Math.max(s100.u,s100.d,1))}<p class="mut">從${md(HS[s100.n-1].at)} ${HS[s100.n-1].at.slice(11,16)}到現在。${pre.n>49?`再往前${pre.n}則是${sg(pre.s)}分。`:''}${s100.j?`${s100.j}則由Claude評分${H.cAt?`（${md(H.cAt)} ${H.cAt.slice(11,16)}）`:''}${s100.e?'，標「估」的是剛出來、程式先粗估':''}。只看標題，可能有錯。`:s100.e<s100.n?'分數是AI模型看標題評的，標「估」的是剛出來、程式先粗估，都會有錯。':'分數是程式看標題粗估的，會有錯。'}</p>`;
// 最新數字
const T=[],tile=(l,v,c,g,x)=>T.push(`<div><small>${E(l)}</small><b class="${g>0?'u':g<0?'d':''}">${E(v)}</b><b class="${g>0?'u':g<0?'d':''}">${E(c)}</b>${x?`<small>${E(x)}</small>`:''}</div>`),ar=v=>v>0?'▲':v<0?'▼':'';
if(M){const p2=s=>{const a=px[s]||[];return a.length>1?[a.at(-1),a.at(-2)]:null};
  const o=(M.oi||[]).at(-1),op=(M.oi||[]).at(-2);if(o){const c=op?o[1]-op[1]:0;tile(`外資期貨淨${o[1]<0?'空':'多'}單 ${md(o[0])}`,cm(o[1])+'口',(o[1]<0?-c:c)>0?'增'+cm(c):c?'減'+cm(c):'',c)}
  const n=M.inst||[],e=n.at(-1);if(e){let k=0;for(let i=n.length-1;i>=0&&Math.sign(n[i][1])==Math.sign(e[1]);i--)k++;tile(`外資現貨 ${md(e[0])}`,`${e[1]>0?'買':'賣'}超${cm(e[1])}億`,k>1?`連${k}天`:'',e[1])}
  let z=p2('SOX');if(z){const c=(z[0][1]/z[1][1]-1)*100;tile(`費半 ${md(z[0][0])}`,cm(z[0][1]),ar(c)+Math.abs(c).toFixed(2)+'%',c)}
  z=p2('US10Y');if(z){const c=z[0][1]-z[1][1];tile(`美國10年債殖利率 ${md(z[0][0])}`,z[0][1].toFixed(2)+'%',ar(c)+Math.abs(c).toFixed(2),-c)}}
$('mk').innerHTML=T.join('');$('mk').hidden=!T.length;
const old=M&&Date.now()-Date.parse(M.updated)>4*864e5;
$('upd').innerHTML=`${old?'<b class="u">行情超過4天沒有更新，自動抓資料可能停了。</b> ':''}${M?.err?.length?`這次沒抓到：${E(M.err.map(e=>e.split('：')[0]).join('、'))}`:''}`;$('upd').hidden=!$('upd').innerHTML;
// 分頁
const go=v=>{for(const k of['list','news','dates']){$('v-'+k).hidden=k!=v;$('t-'+k).setAttribute('aria-selected',k==v)}},cur=()=>['news','dates'].includes(location.hash.slice(1))?location.hash.slice(1):'list';
document.querySelector('nav').onclick=e=>{const v=e.target.dataset.v;if(!v)return;history.replaceState(null,'','#'+v);go(v)};onhashchange=()=>go(cur());go(cur());
// 追蹤表
if(f.k=='F'&&!fl)f.k='N';
const bt=(id,key,o)=>{$(id).innerHTML=o.map(([v,t])=>`<button data-v="${v}">${t}</button>`).join('');$(id).onclick=e=>{const b=e.target.closest('button');if(!b)return;f[key]=b.dataset.v;lim=40;draw()}};
bt('side','s',[['','全部'],['u','利多'],['d','利空']]);bt('stat','k',[['','全部'],['N','還沒反映'],['O','持續中'],['R','已反映'],['F',`要重看 ${fl}`]]);
$('cat').innerHTML='<option value="">所有分類</option>'+[...new Set(D.map(x=>x.cat))].map(c=>`<option>${E(c)}</option>`).join('');$('cat').value=f.c;if($('cat').selectedIndex<0){f.c='';$('cat').value=''}
$('cat').onchange=e=>{f.c=e.target.value;lim=40;draw()};$('q').oninput=e=>{f.q=e.target.value.trim().toLowerCase();lim=40;draw()};$('more').onclick=()=>{lim+=40;draw()};
function draw(){
for(const[id,key]of[['side','s'],['stat','k']])for(const b of $(id).children)b.setAttribute('aria-pressed',b.dataset.v==f[key]);
try{localStorage.setItem('nf',JSON.stringify({s:f.s,k:f.k,c:f.c}))}catch(e){}
const L=D.filter(x=>(!f.s||x.side==f.s)&&(!f.k||(f.k=='F'?x.flag:x.status==f.k))&&(!f.c||x.cat==f.c)&&(!f.q||(x.title+x.note+x.next+x.nm).toLowerCase().includes(f.q))).sort((a,b)=>!!b.flag-!!a.flag||b.impact-a.impact||b.date.localeCompare(a.date));
$('cnt').textContent=L.length?`共${L.length}條，影響力大的在前。百分比是消息後的漲跌。`:f.k=='F'?'目前沒有要重看的消息。':'沒有符合的消息，換個條件試試。';
$('ls').innerHTML=L.slice(0,lim).map(x=>{const u=link(x.url),g='https://news.google.com/search?hl=zh-TW&amp;gl=TW&amp;ceid=TW:zh-Hant&amp;q='+encodeURIComponent(x.title.replace(/^傳/,'')),h=(x.hist||[]).length>1?x.hist.map(([d,k])=>md(d)+' '+K[k]).join(' → '):'';
return `<article class="i ${x.side=='u'?'up':'dn'}"><div class="n" title="影響力${x.impact}分">${x.side=='u'?'+':'−'}${x.impact}</div><div><h3><a href="${u||g}" target="_blank" rel="noopener">${E(x.title)}</a></h3><div class="r"><span class="t ${x.status}">${K[x.status]}</span>${x.flag?`<span class="t F">${E(x.flag)}</span>`:''}${x.pc!=null?`<span>${E(x.nm)} <b class="${x.pc>0?'u':x.pc<0?'d':''}">${sg(x.pc)}%</b> <span class="mut">${x.say}</span></span>`:x.wait?`<span class="mut">${E(x.nm)} ${x.wait}</span>`:''}</div><p>${E(x.note)}</p>${x.next?`<p><b>接著看：</b>${E(x.next)}</p>`:''}<p class="m">${md(x.date)}・${E(x.cat)}・${u?`<a href="${u}" target="_blank" rel="noopener">${E(x.src)}</a>`:`沒存原文，<a href="${g}" target="_blank" rel="noopener">搜尋相關新聞</a>`}${h?`<br>${h}`:''}</p></div></article>`}).join('');
$('more').hidden=L.length<=lim}
draw();
// 最新新聞：同一件事併成一組；英文附機器翻譯
if(news){
const HI=H?.items||[],isNew=x=>(x.a0||x.at)>N.judged,outs=x=>new Set([x.s,...(x.m||[]).map(y=>y.s)]).size;
const NK={'':()=>1,hot:x=>outs(x)>1,en:x=>x.k=='en',tr:x=>x.k=='tr'||/川普|Trump/.test((x.z||'')+x.t),of:x=>x.k=='of'||x.s=='聯準會'};
$('ny').hidden=!HS.length;$('ny').innerHTML=[['','全部'],['u','利多'],['d','利空'],['b','3分以上']].map(([v,t])=>`<button data-v="${v}">${t}</button>`).join('');const NV={'':()=>1,u:x=>x.v>0,d:x=>x.v<0,b:x=>Math.abs(x.v)>2};
$('nk').innerHTML=[['','不限來源'],['hot','多家報導'],['en','英文外媒'],['tr','川普'],['of','官方公告']].map(([v,t])=>`<button data-v="${v}">${t}</button>`).join('');
const src=x=>E(x.s)+(x.k=='en'||x.k=='tr'?'・英文':''),ttl=x=>`<a href="${link(x.u)}" target="_blank" rel="noopener">${E(x.z||x.t)}${x.z&&x.k!='of'?`<span class="o" lang="en">${E(x.t)}</span>`:''}</a>`;
const drawN=()=>{for(const b of $('nk').children)b.setAttribute('aria-pressed',b.dataset.v==nf);for(const b of $('ny').children)b.setAttribute('aria-pressed',b.dataset.v==nv);
const L=HI.filter(x=>NK[nf](x)&&NV[nv](x)&&(!nq||[x,...(x.m||[])].some(y=>((y.z||'')+y.t+y.s).toLowerCase().includes(nq))));if(nf=='hot')L.sort((a,b)=>outs(b)-outs(a)||b.at.localeCompare(a.at));
const w=L.filter(isNew).length;$('nh').textContent=L.length?`${L.length}則，${nf=='hot'?'越多家報導的越前面':'最新的在前'}。${w?`標「新」的${w}則是追蹤表上次判讀後才出來的。`:''}`:HI.length?'沒有符合的新聞。':'還沒有抓到新聞。';
$('nl').innerHTML=L.slice(0,nl).map(x=>{const m=x.m||[],c=x.n||m.length;return `<div class="h ${x.v==null?'':x.v>0?'up sc':x.v<0?'dn sc':'sc'}">${x.v==null?'':`<div class="n">${x.v?sg(x.v):'0'}${x.e?'<small>估</small>':''}</div>`}<div>${isNew(x)?'<span class="new">新</span>':''}${ttl(x)}<span class="mut">${tm(x.at0||x.at)}・${src(x)}</span>${m.length?`<details><summary>同一件事還有${c}則${x.at0&&x.at0<x.at?`，最新${x.at.slice(11,16)}`:''}</summary><ul>${m.map(y=>`<li>${ttl(y)}<span class="mut">${tm(y.at)}・${src(y)}</span></li>`).join('')}</ul></details>`:''}${x.d?`<details><summary>看公告內容</summary><p class="dd">${E(x.d)}</p></details>`:''}</div></div>`}).join('');$('nmore').hidden=L.length<=nl};
$('nk').onclick=e=>{const b=e.target.closest('button');if(!b)return;nf=b.dataset.v;nl=40;drawN()};$('ny').onclick=e=>{const b=e.target.closest('button');if(!b)return;nv=b.dataset.v;nl=40;drawN()};$('nq').oninput=e=>{nq=e.target.value.trim().toLowerCase();nl=40;drawN()};$('nmore').onclick=()=>{nl+=40;drawN()};drawN();
$('ns').innerHTML=`${H?.src?.length?`<b>自動抓的${H.src.length}個來源：</b>${E(H.src.join('、'))}。`:''}已去掉重複和跟市場無關的。英文標題是機器翻譯，請以原文為準。川普貼文來自第三方存檔網站。${H?.err?.length?`<br>這次沒連上：${E(H.err.join('、'))}`:''}`;
}
$('cal').innerHTML=(N.cal||[]).filter(r=>r[0]>=today).map(r=>`<li><b>${md(r[0])}（${'日一二三四五六'[new Date(r[0]+'T00:00:00Z').getUTCDay()]}）</b><span>${r[1]?E(r[1])+' ':''}${E(r[2])}</span></li>`).join('')||'<li>目前沒有排定的日期。</li>';
}}
