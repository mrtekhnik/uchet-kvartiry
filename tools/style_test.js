// Сверка со «Схемой стиля» из ROADMAP.md. node tools/style_test.js <копия.json>  (сервер: python3 -m http.server 8780)
// Меняется стиль — сначала схема в ROADMAP.md, потом числа здесь.
const {chromium}=require('playwright');const fs=require('fs');let fails=0;const ok=(c,m)=>{console.log((c?'  ok   ':'  FAIL ')+m);if(!c)fails++;};
const INK='--ink',MU='--muted',PR='--primary',PI='--primary-ink',SO='--primary-soft',W='#ffffff';
// [вкладка, селектор, {f:размер, w:толщина, h:высота, r:скругление, c:цвет, bg:фон, bc:рамка}]
const S=[
['main','.brand-name',{f:20,w:700}],['main','.brand-sub',{f:12.5}],['main','.tab-btn.active',{f:12,w:600,c:W,bg:PR}],
['main','[data-card=period]',{r:16,bl:5}],['main','[data-card=period] h2',{f:14,w:700,h:28,c:PI}],['main','#mainMonth',{f:15,h:42,c:INK,bg:'--bg',bc:'--pline'}],
['main','#mainRangeToggle',{h:36,bg:SO,bc:'--pline'}],['main','.kpi',{r:10}],['main','.kpi .value',{f:18,w:700,c:PI}],['main','#kpiMoreBtn',{h:28,wd:34}],['main','#mainEditMonthBtn',{h:28,wd:34}],
['main','.ibtn',{h:22,wd:22,c:MU,bc:'--pline'}],['main','#segTrend',{h:30}],['main','#segDonut',{h:30}],['main','#trendMetric',{h:42}],['main','#trendCompareToggle',{h:42}],['main','#segSvc',{h:30}],['main','#segSvc .seg-btn.active',{f:13,w:700,c:W,bg:PR}],
['main','.bl-top',{f:15,c:INK}],['main','.bl-qty',{f:13,w:600,c:MU}],['main','.bl-pct',{f:13,w:600,c:MU}],['main','.bl-cost',{f:15,w:700,c:INK}],['main','.bl-track',{h:10}],['main','.bl-delta',{f:13}],
['input','#inputMonthCard',{r:16,bl:5}],['input','#inputBackToPrevBtn',{h:28}],['input','#inputMonth',{f:15,h:42}],['input','#tab-input input[type=number]',{f:15,w:700,h:35,c:INK,bg:'--bg',bc:'--pline'}],['input','#tab-input .total-row',{f:16,w:700}],['input','.month-row',{f:15}],
['extra','#ex_date',{f:15,h:42}],['extra','#segExtraCat',{h:30}],['extra','#addExpenseBtn',{f:15,w:700,c:W,bg:PR}],['extra','.expense-row .cat',{f:15}],['extra','.expense-row .amt',{f:15,w:700,c:INK}],
['ref','#tab-ref .fold-card',{r:16,bl:5}],['ref','#tab-ref .fold-head',{f:14,w:700,h:28,c:PI}],['ref','#trf_gas',{f:15,w:700,h:42,r:10,c:INK,bg:'--bg',bc:'--pline'}],['ref','#rt_pay0',{f:15,w:700,h:42,r:10,bg:'--bg',bc:'--pline'}],['ref','.rm-h',{f:13,w:600,c:MU}],['ref','.rm-sub',{f:14,w:700,c:'--name-ink'}],['ref','.ivl',{f:14,w:700,c:'--name-ink'}],['ref','.ivv',{f:15,w:400,c:INK}],['ref','.event-row .desc',{f:15,c:INK}],['ref','#ev_date',{f:15,h:42,r:10}],
['main','#svcSub',{f:13}],['input','#tab-input .field label',{f:13,w:600,c:MU}],['input','#tab-input .hint',{f:13}],['extra','.field label',{f:13,w:600,c:MU}],['extra','.expense-row .date',{f:13}],['ref','#tab-ref .row2 .field label',{f:13,w:600}],
];
(async()=>{const b=await chromium.launch({args:['--no-sandbox']});
for(const theme of ['teal','blue','warm','violet','dark']){const p=await b.newPage({viewport:{width:393,height:900}});await p.goto('http://localhost:8780/index.html');
 await p.evaluate(([d,theme])=>{const o=JSON.parse(d);(o.data||o).events=[{id:'e',date:'2026-05-14',category:'К',type:'Т',description:'о',note:''}];localStorage.setItem('utilityTrackerData_v1',JSON.stringify(o));localStorage.setItem('utilityTrackerPrefs_v1',JSON.stringify({m27:1,theme,cards:{structure:true}}));},[fs.readFileSync(process.argv[2],'utf8'),theme]);await p.reload();await p.waitForTimeout(300);
 let tab='',bad=[];for(const [t,q,e] of S){if(t!==tab){await p.evaluate(()=>document.activeElement.blur());await p.click(`.tab-btn[data-tab=${t}]`);await p.waitForTimeout(200);tab=t;if(t==='ref')await p.evaluate(()=>document.querySelectorAll('#tab-ref [data-fold].folded .fold-head').forEach(h=>h.click()));}
  const r=await p.evaluate(([t,q,e])=>{const x=[...document.querySelectorAll((q[0]==='#'||/brand|tab-btn/.test(q)?'':'#tab-'+t+' ')+q)].find(n=>n.getBoundingClientRect().width);if(!x)return ['нет элемента'];
   const cv=document.createElement('canvas').getContext('2d',{willReadFrequently:true}),px=c=>{cv.clearRect(0,0,1,1);cv.fillStyle=c;cv.fillRect(0,0,1,1);return [...cv.getImageData(0,0,1,1).data].join();},val=v=>v.startsWith('--')?getComputedStyle(document.documentElement).getPropertyValue(v).trim():v;
   const s=getComputedStyle(x),R=x.getBoundingClientRect(),o=[],num=(n,a)=>{if(e[n]!==undefined&&Math.abs(a-e[n])>.6)o.push(n+' '+a+' вместо '+e[n]);},col=(n,a)=>{if(e[n]&&px(a)!==px(val(e[n])))o.push(n+' '+a+' вместо '+e[n]);};
   if(e.f!==undefined&&Math.abs(parseFloat(s.fontSize)-e.f)>.05)o.push('шрифт '+s.fontSize+' вместо '+e.f);if(e.w&&+s.fontWeight!==e.w)o.push('толщина '+s.fontWeight+' вместо '+e.w);
   num('h',R.height);num('wd',R.width);num('r',parseFloat(s.borderTopRightRadius));num('bl',parseFloat(s.borderLeftWidth));col('c',s.color);col('bg',s.backgroundColor);col('bc',s.borderRightColor);return o;},[t,q,e]);
  if(r.length)bad.push(t+' '+q+': '+r.join(', '));}
 // единые размеры: все поля, главные кнопки и подписи, включая окна
 bad.push(...await p.evaluate(()=>{const o=[],id=e=>e.id||e.className||e.tagName,g=e=>getComputedStyle(e);
  document.querySelectorAll('input:not([type=checkbox]):not([type=color]):not([type=file]):not([type=hidden]),select,textarea').forEach(e=>{if(e.id!=='extraCatPeriodType'&&g(e).borderTopLeftRadius!=='10px')o.push('поле '+id(e)+' '+g(e).borderTopLeftRadius);});
  document.querySelectorAll('.btn-primary,.btn-secondary').forEach(e=>{const r=g(e).borderTopLeftRadius;if(r!=='10px')o.push('кнопка '+id(e)+' '+r);});
  if(g(document.getElementById('bgReset')).borderTopLeftRadius!=='10px')o.push('«Сбросить»');
  document.querySelectorAll('.seg,.seg-btn,.icon-btn,.link-chip,.paid-chip').forEach(e=>{if(g(e).borderTopLeftRadius!=='999px')o.push('должен быть овал '+id(e));});
  document.querySelectorAll('.card,.set-card').forEach(e=>{if(g(e).borderTopRightRadius!=='16px')o.push('карточка '+id(e)+' '+g(e).borderTopRightRadius);});
  document.querySelectorAll('.field label,.sg label').forEach(e=>{if(g(e).fontSize!=='13px')o.push('подпись '+e.textContent.trim()+' '+g(e).fontSize);});
  document.querySelectorAll('.hint,.warnline').forEach(e=>{if(g(e).fontSize!=='13px')o.push('подсказка '+id(e)+' '+g(e).fontSize);});return o;}));
 // шапки всех карточек главной: заголовок на одной высоте и с одним отступом слева
 await p.evaluate(()=>document.activeElement.blur());await p.click('.tab-btn[data-tab=main]');await p.waitForTimeout(200);
 bad.push(...await p.evaluate(()=>[...document.querySelectorAll('#tab-main .card[data-card]')].filter(c=>c.offsetHeight&&c.dataset.card!=='reminders'&&c.querySelector('h2')).map(c=>{const r=c.getBoundingClientRect(),h=c.querySelector('h2').getBoundingClientRect();return [c.dataset.card,h.left-r.left,(h.top+h.bottom)/2-r.top];}).filter(a=>Math.abs(a[1]-14)>.6||Math.abs(a[2]-23.3)>1).map(a=>'шапка '+a.join(' '))));
 ok(!bad.length,theme+': '+S.length+' элементов по схеме'+(bad.length?'\n     '+bad.join('\n     '):''));await p.close();}
console.log(fails?'ПРОВАЛЕНО: '+fails:'ВСЕ ПРОВЕРКИ ПРОЙДЕНЫ');await b.close();process.exit(fails?1:0);})();
