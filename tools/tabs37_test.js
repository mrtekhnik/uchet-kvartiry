// вид 3.7: Ввод, Доп. расходы, Справочники и настройки в стиле главной. node tools/tabs37_test.js <копия.json>  (сервер: python3 -m http.server 8780)
const {chromium}=require('playwright');const fs=require('fs');let fails=0;const ok=(c,m)=>{console.log((c?'  ok   ':'  FAIL ')+m);if(!c)fails++;};
(async()=>{const b=await chromium.launch({args:['--no-sandbox']});const errs=[];
const open=async font=>{const p=await b.newPage({viewport:{width:393,height:850}});p.on('pageerror',e=>errs.push(e.message));await p.goto('http://localhost:8780/index.html');
 await p.evaluate(([d,f])=>{const o=JSON.parse(d);(o.data||o).events=[{id:'e1',date:'2026-05-14',category:'Счётчики',type:'Проверка',description:'',note:''}];localStorage.setItem('utilityTrackerData_v1',JSON.stringify(o));localStorage.setItem('utilityTrackerPrefs_v1',JSON.stringify({font:f,m27:1}));},[fs.readFileSync(process.argv[2],'utf8'),font]);await p.reload();await p.waitForTimeout(400);return p;};
const tab=async(p,t)=>{await p.evaluate(()=>document.activeElement.blur());await p.click(`.tab-btn[data-tab="${t}"]`);await p.waitForTimeout(200);};
const bg=(p,s)=>p.$eval(s,e=>getComputedStyle(e).backgroundColor);
const p=await open('1');const dark=await bg(p,'#segSvc .seg-btn.active');
console.log('== ввод');await tab(p,'input');
for(const [s,o] of [['#inputBackToTodayBtn','#inputBackToPrevBtn'],['#inputBackToPrevBtn','#inputBackToTodayBtn']]){await p.click(s);await p.waitForTimeout(150);ok(await bg(p,s)===dark&&await bg(p,o)!==dark&&await p.isVisible(o),s+' активная — тёмная, вторая видна и светлая');}
await p.fill('#inputMonth','2026-10');await p.dispatchEvent('#inputMonth','change');await p.waitForTimeout(150);
ok(/^\+.+ · было /.test(await p.textContent('#hint_el')),'подсказка: '+await p.textContent('#hint_el'));
ok(await p.textContent('#monthList .month-row .m')==='Октябрь','месяц словами');
{const v=await p.inputValue('#f_elReading');await p.fill('#f_elReading','1');await p.waitForTimeout(120);ok(/^⚠ Меньше, чем было: \d/.test(await p.textContent('#hint_el')),'предупреждение: '+await p.textContent('#hint_el'));await p.fill('#f_elReading',v);await p.evaluate(()=>document.activeElement.blur());}
ok(!(await p.textContent('#tab-input')).includes('Электро')&&(await p.textContent('#tab-input')).includes('💡 Свет'),'услуга называется «Свет»');
const cnt=async q=>{await p.fill('#monthSearch',q);return p.$$eval('#monthList .month-row',e=>e.length);};
ok(await cnt('октябрь')>0&&await cnt('2026-10')===1&&await cnt('октябрь 2026')===1,'поиск словами и цифрами');await p.fill('#monthSearch','');
{const w=await p.evaluate(()=>{const g=(e,x)=>getComputedStyle(e,x).fontWeight,n=[...document.querySelectorAll('#tab-input input[type=number]'),...document.querySelectorAll('#monthSheetBg input[type=number]'),document.getElementById('ex_amount')];return {n:n.length,ms:document.querySelectorAll('#monthSheetBg input[type=number]').length,v:n.every(e=>g(e)==='700'&&getComputedStyle(e).fontSize==='15px'),ph:n.every(e=>g(e,'::placeholder')==='400')};});ok(w.v&&w.ph&&w.ms>0,'введённые числа жирные 15 px, как суммы на главной; подсказки обычные (полей '+w.n+', в быстром вводе '+w.ms+')');}
console.log('== доп. расходы');await tab(p,'extra');
ok(await p.$eval('#ex_date',e=>e.getBoundingClientRect().top)===await p.$eval('#ex_amount',e=>e.getBoundingClientRect().top),'дата и сумма в одной строке');
for(const [v,q] of [['year','#extraCatYear'],['month','#extraCatMonth']]){await p.click(`#segExtraCat [data-v=${v}]`);ok(await p.isVisible(q)&&await bg(p,`#segExtraCat [data-v=${v}]`)===dark,'категории: '+v);}
await p.click('#segExtraCat [data-v=all]');ok(!await p.isVisible('#extraCatPeriod'),'категории: всё');
ok(/^\d\d\.\d\d\.\d{4}/.test(await p.textContent('#extraList .date')),'дата дд.мм.гггг');
const n0=await p.$$eval('#extraList .expense-row',e=>e.length);await p.fill('#ex_date','2026-11-05');await p.fill('#ex_amount','10');await p.fill('#ex_note','тест37');await p.click('#addExpenseBtn');await p.waitForTimeout(250);
ok(await p.$$eval('#extraList .expense-row',e=>e.length)===n0+1&&(await p.textContent('#extraList')).includes('05.11.2026 · тест37'),'расход добавляется');
console.log('== справочники');await tab(p,'ref');
const heads=await p.$$('#tab-ref .fold-head');for(const h of heads)if(await h.evaluate(e=>!e.closest('.fold-card').classList.contains('folded')))await h.click({position:{x:15,y:12}});await p.waitForTimeout(150);
const sym=await p.$$eval('#tab-ref .fold-card.folded',c=>c.map(x=>{const r=x.getBoundingClientRect(),h=x.querySelector('.fold-head').getBoundingClientRect();return Math.abs((h.top-r.top)-(r.bottom-h.bottom));}));
ok(sym.length===heads.length&&Math.max(...sym)<=.6,'свёрнутые плашки симметричны: '+sym.map(x=>x.toFixed(1)));
const ic=()=>p.$eval('#tab-ref .fold-head',e=>{const s=getComputedStyle(e,'::before');return s.width+' '+s.backgroundColor;});const c1=await ic();await heads[0].click({position:{x:15,y:12}});const c2=await ic();ok(c1.startsWith('28px')&&c1!==c2&&c2.endsWith(dark),'значок раскрытия 28 px, открыто — тёмный');
await p.click('#tab-ref .ibtn');ok(await p.isVisible('#tab-ref .tip'),'ⓘ открывает пояснение, карточка не сворачивается');await p.click('#tab-ref .ibtn');ok(!await p.$('#tab-ref .tip'),'ⓘ закрывает');
await p.click('#linkEditHead');ok(await p.isVisible('#linkEditBtn')&&await p.isVisible('#addLinkBtn'),'✏ включает правку');await p.click('#linkEditBtn');await p.waitForTimeout(200);ok(!await p.isVisible('#linkEditBtn'),'«Готово» выключает правку');
const fz=s=>p.$eval(s,e=>parseFloat(getComputedStyle(e).fontSize));ok(await fz('.ivv')===15&&await fz('.ivl')===14,'текст справочников 15 / 14 px');
for(const theme of ['teal','blue','warm','violet','dark']){const c=await p.evaluate(theme=>{const o=JSON.parse(localStorage.utilityTrackerPrefs_v1);o.theme=theme;o.setFold=o.setFold||{};localStorage.setItem('utilityTrackerPrefs_v1',JSON.stringify(o));},theme).then(()=>p.reload()).then(()=>p.waitForTimeout(300)).then(()=>tab(p,'ref')).then(()=>p.evaluate(()=>{
 const L=c=>{const a=c.match(/[\d.]+/g).slice(0,3).map(v=>{v/=255;return v<=.03928?v/12.92:((v+.055)/1.055)**2.4});return .2126*a[0]+.7152*a[1]+.0722*a[2]},R=(a,b)=>{a=L(a);b=L(b);return (Math.max(a,b)+.05)/(Math.min(a,b)+.05)},g=q=>getComputedStyle(document.querySelector(q));
 const bg=g('#tab-ref .card').backgroundColor,n=g('.ivl'),v=g('.ivv'),en=g('.event-row .top > span'),ed=g('.event-row .desc');return {r:R(n.color,bg),diff:n.color!==v.color&&+n.fontWeight>+v.fontWeight,same:en.color===n.color&&en.fontWeight===n.fontWeight&&ed.color===v.color&&ed.fontSize===v.fontSize};}));
 ok(c.r>=4.5&&c.diff&&c.same,theme+': название отделено цветом и толщиной ('+c.r.toFixed(1)+' : 1), журнал в том же стиле');}
await p.evaluate(()=>{const o=JSON.parse(localStorage.utilityTrackerPrefs_v1);o.theme='teal';localStorage.setItem('utilityTrackerPrefs_v1',JSON.stringify(o));});await p.reload();await p.waitForTimeout(300);
console.log('== настройки');await p.click('#gearBtn');await p.waitForTimeout(250);
const sec=k=>p.locator('.set-sec[data-k='+k+']');
ok(await p.$$eval('.set-sec',e=>e.length)===7,'разделов семь');
ok(await p.$$eval('.set-sec .set-ico',e=>e.length)===7,'у каждого контурный значок');
await sec('look').click({position:{x:60,y:15}});
ok(await bg(p,'#themeGrid .theme-btn.active')===dark,'выбранная тема тёмная');
for(const [id,v,val,css] of [['#fontSel','1.15','1.15','--fs'],['#headSel','1.4','1.4','--hs']]){const g=()=>p.evaluate(c=>getComputedStyle(document.documentElement).getPropertyValue(c).trim(),css),w=await g();await p.selectOption(id,v);ok(await g()===val,id+' действует: '+await g());await p.selectOption(id,'1');ok(await g()===w||await g()==='1',id+' возвращается');}
{const c=()=>p.evaluate(()=>JSON.parse(localStorage.utilityTrackerPrefs_v1).shadow);await p.selectOption('#shSel','3');ok(await c()===3,'тень сохраняется');await p.selectOption('#shSel','1');}
ok(await p.evaluate(()=>{const w=[...document.querySelectorAll('.set-row select')].filter(e=>e.offsetParent).map(e=>Math.round(e.getBoundingClientRect().width));return w.length>=8&&new Set(w).size===1;}),'списки одной ширины');
await p.click('#bgGrid .bg-sw:nth-child(3)');await p.waitForTimeout(100);
ok(await p.$$eval('#bgGrid .bg-sw',e=>e.map(x=>getComputedStyle(x,'::after').content).filter(c=>c.includes('✓')).length)===1,'выбранный фон отмечен одной галочкой');
const pc=await p.evaluate(()=>{const L=x=>{const a=[1,3,5].map(i=>{const v=parseInt(x.substr(i,2),16)/255;return v<=.03928?v/12.92:((v+.055)/1.055)**2.4});return .2126*a[0]+.7152*a[1]+.0722*a[2]},c=getComputedStyle(document.documentElement),a=L(c.getPropertyValue('--placeholder').trim()),b=L('#ECEFF1');return (b+.05)/(a+.05);});
ok(pc>=3,'подсказка в поле на сером фоне: '+pc.toFixed(2)+' : 1');
for(const [n,id,v] of [['Контраст текста','#tconSel','--muted'],['Контраст окон','#wconSel','--pline']]){const g=()=>p.evaluate(v=>getComputedStyle(document.documentElement).getPropertyValue(v),v);const a=await g();const cnt=await p.$$eval(id+' option',e=>e.length);await p.selectOption(id,'2');const c=await g();ok(cnt===3&&a!==c,n+': 3 ступени, «Высокий» действует');await p.selectOption(id,'0');ok(await g()===a,n+': «Обычный» возвращает как было');}
await p.locator('.set-row',{hasText:'Ширина окна'}).locator('.ibtn').click();ok(await p.isVisible('.set-grp .tip'),'ⓘ в строке показывает пояснение');
await sec('look').click({position:{x:60,y:15}});ok(!await p.isVisible('#widthSel'),'раздел сворачивается');
await sec('sync').locator('.ibtn').first().click();ok(await p.isVisible('#syncNowBtn'),'ⓘ в свёрнутом разделе раскрывает его');
ok(await p.evaluate(()=>document.getElementById('sySecSt').textContent==='не настроена'&&document.getElementById('syConn').open),'синхронизация не настроена — «Подключение» раскрыто');
ok(await p.textContent('#lockSt')==='выключена','у «Защиты» видно состояние');
await p.close();
console.log('== быстрый ввод по ✏');
for(const f of ['1','1.15']){const q=await open(f);const go=async m=>{await q.fill('#mainMonth',m);await q.dispatchEvent('#mainMonth','change');await q.waitForTimeout(150);await q.evaluate(()=>{document.activeElement.blur();document.getElementById('mainEditMonthBtn').click();});await q.waitForTimeout(250);};
await go('2026-10');ok(await q.textContent('#msTitle')==='Октябрь 2026'&&/^\+.+ · было /.test(await q.textContent('#msw_el'))&&await q.textContent('#msw_auto')==='','шрифт '+f+': заголовок словами, подсказка «'+await q.textContent('#msw_el')+'»');
const bh=await q.evaluate(()=>['msCancel','msSave'].map(i=>document.getElementById(i).getBoundingClientRect().height));ok(bh[0]===bh[1],'кнопки одной высоты '+bh);
ok(await q.evaluate(()=>{const s=document.querySelector('#monthSheetBg .sheet').getBoundingClientRect();return [...document.querySelectorAll('#monthSheetBg input,#monthSheetBg button')].every(e=>{const r=e.getBoundingClientRect();return r.left>=s.left&&r.right<=s.right&&r.bottom<=s.bottom&&r.bottom<=innerHeight;});}),'всё внутри окна и экрана');
await q.click('#msInfo');ok(await q.isVisible('#monthSheetBg .tip'),'ⓘ открывает пояснение');
await q.fill('#ms_elReading','1');ok(/Меньше, чем было: \d/.test(await q.textContent('#msw_el')),'предупреждение о меньшем показании');
await q.click('#msCancel');await q.waitForTimeout(250);await go('2026-11');ok(!await q.$('#monthSheetBg .tip')&&await q.textContent('#msw_auto')==='Из прошлого месяца','новый месяц: пометка о подстановке, пояснение закрыто');
await q.fill('#ms_gasReading','9500');await q.click('#msSave');await q.waitForTimeout(400);ok(await q.evaluate(()=>{const o=JSON.parse(localStorage.utilityTrackerData_v1);return +(o.data||o).monthly['2026-11'].gasReading===9500;}),'сохраняется');await q.close();}
console.log('== размеры шрифта');
for(const f of ['0.95','1','1.05','1.1','1.15']){const q=await open(f);const bad=[];for(const t of ['input','extra','ref']){await tab(q,t);bad.push(...await q.evaluate(t=>{const o=[];document.querySelectorAll('#tab-'+t+' .card button,#tab-'+t+' .card h2,#tab-'+t+' .card input,#tab-'+t+' .card select,#tab-'+t+' .card .seg').forEach(e=>{const x=e.getBoundingClientRect(),c=e.closest('.card').getBoundingClientRect();if(x.width&&(x.right>c.right-2||x.left<c.left))o.push(t+':'+(e.id||e.className));});if(document.documentElement.scrollWidth>innerWidth)o.push(t+':ширина');return o;},t));}ok(!bad.length,'шрифт '+f+': ничего не вылезает '+bad);await q.close();}
ok(!errs.length,'ошибок нет '+errs);console.log(fails?'ПРОВАЛЕНО: '+fails:'ВСЕ ПРОВЕРКИ ПРОЙДЕНЫ');await b.close();})();
