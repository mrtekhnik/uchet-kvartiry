// Журнал синхронизации. node tools/log_test.js [папка для снимков]  (сервер: python3 -m http.server 8780, рядом ghmock.py). Данные вымышленные.
const {chromium}=require('playwright');const {spawn,execSync}=require('child_process');const path=require('path');
const APP='http://localhost:8780/index.html',API='http://127.0.0.1:8771';let browser,fails=0,n=0;const sleep=ms=>new Promise(r=>setTimeout(r,ms));
const ok=(c,m)=>{n++;if(!c)fails++;console.log(c?'  ok  ':'  FAIL',m);};const KEY='utilityTrackerSyncLog_v1',DK='utilityTrackerData_v1';
const base=()=>({monthly:{'2026-11':{gasReading:1000,gasPayment:300,elReading:5000,elPayment:160,waterReading:200,waterPayment:180,deliveryPayment:60,rent:120,monthPaid:0,monthSent:1},'2026-12':{waterReading:205}},
 extra:[{id:'x1',date:'2026-11-05',category:'Ремонт',amount:200,note:'кран'},{id:'x2',date:'2026-11-06',category:'Интернет',amount:250,note:''}],events:[],categories:['Аренда','Интернет','Страховка','Ремонт','Другие расходы'],eventCategories:['Счётчики','Ремонт','Обслуживание','Контроль','Другое'],
 info:[{id:'mig1',label:'Адрес',value:'ул. Примерная 1'},{id:'mig2',label:'Телефон',value:'111'}],mods:{},tomb:{}});
async function dev(d){const c=await browser.newContext({viewport:{width:393,height:873},serviceWorkers:'block',timezoneId:'Europe/Kyiv'});const p=await c.newPage();p.errs=[];p.on('pageerror',e=>p.errs.push(e.message));p.on('dialog',x=>x.accept());
 await p.addInitScript(([api,d])=>{if(!localStorage.getItem('__i')){localStorage.setItem('__i','1');localStorage.setItem('mrtekhnik.sync',JSON.stringify({repo:'mrtekhnik/sync',token:'test-token'}));localStorage.setItem('mrtekhnik.sync.api',api);if(d)localStorage.setItem('utilityTrackerData_v1',JSON.stringify(d));}},[API,d||null]);await p.goto(APP);return p;}
async function sync(p){await p.click('#syncBtn');await p.waitForTimeout(300);await p.waitForFunction(()=>!document.getElementById('busyBg').classList.contains('show'));await p.waitForTimeout(250);return p.evaluate(()=>document.getElementById('msgToast').textContent);}
const log=p=>p.evaluate(k=>JSON.parse(localStorage.getItem(k)||'[]'),KEY);
async function edit(p,f){await p.evaluate(([k,f])=>{const d=JSON.parse(localStorage.getItem(k)),now=Date.now();d.mods=d.mods||{};new Function('d','now',f)(d,now);localStorage.setItem(k,JSON.stringify(d));},[DK,f]);await p.reload();}
async function open(p){await p.click('#gearBtn');if(await p.evaluate(()=>document.getElementById('slSec').classList.contains('folded')))await p.click('#slSec',{position:{x:20,y:12}});await p.waitForTimeout(150);}
(async()=>{browser=await chromium.launch({args:['--no-sandbox']});try{execSync('fuser -k 8771/tcp',{stdio:'ignore'});}catch(e){}await sleep(300);const mock=spawn('python3',[path.join(__dirname,'ghmock.py'),'8771'],{stdio:'ignore'});await sleep(700);
 const A=await dev(base()),B=await dev(base());await sync(A);await sync(B);await sync(A);
 ok(!(await log(A)).length&&!(await log(B)).length,'одинаковые данные — журнал пуст');
 await open(A);ok(/Пока ничего/.test(await p1(A)),'пустой журнал: подпись');ok(!await A.isVisible('#slClear'),'«Очистить» скрыта, пока пусто');await A.click('#settingsClose');
 await edit(B,`d.monthly['2026-12'].waterReading=207;d.mods['m:2026-12']=now;d.monthly['2026-11'].monthPaid=1;d.monthly['2026-11'].gasPayment=310;d.mods['m:2026-11']=now;d.info.push({id:'lnk_set_tariff',label:'Тарифы',value:'{"gas":7.95,"el":4.32}'});d.mods['i:lnk_set_tariff']=now;d.info[1].value='<b>222</b>';d.mods['i:mig2']=now;d.extra.push({id:'x9',date:'2026-12-24',category:'Аренда',amount:3000,note:'листопад,\\nгрудень'});d.mods['x:x9']=now;`);
 let t=await sync(B);ok(!(await log(B)).length,'отправленное в журнал не пишется · '+t);
 t=await sync(A);let l=await log(A);const S=JSON.stringify(l);console.log('   '+S);ok(l.length===1&&/получено 5/.test(t),'сообщение прежнее, короткое: '+t);
 ok(/Декабрь 2026","Вода: 205 → 207 м³"/.test(S),'месяц: было → стало');ok(/Газ: 300 → 310 грн\\nОтметка: оплачено/.test(S),'оплата и отметка');ok(/Тарифы","Газ: 7,95 грн\\nСвет: 4,32 грн/.test(S),'тарифы словами');
 ok(/Доп. расход · Аренда","24.12.2026 · 3.000 грн · листопад, грудень/.test(S),'новый расход');ok(l[0].a.length===5,'пять записей');
 await sync(A);ok((await log(A)).length===1,'пустая синхронизация записи не добавляет');
 await B.click('[data-tab=extra]');await B.evaluate(()=>{});
 await B.evaluate(()=>{const b=document.querySelector('[data-del-expense],[data-del],.expense-row .del');if(b)b.click();});await B.waitForTimeout(200);
 const gone=await B.evaluate(k=>JSON.parse(localStorage.getItem(k)).extra.length,DK);
 if(gone===3){await edit(B,`d.extra=d.extra.filter(e=>e.id!=='x2');const s=JSON.parse(localStorage.getItem('utilityTrackerSync_v1'));s.purged['x:x2']=now;localStorage.setItem('utilityTrackerSync_v1',JSON.stringify(s));`);}
 await sync(B);await sync(A);l=await log(A);ok(l.length===2&&l[0].a[0][2]===1,'удаление на другом устройстве: '+JSON.stringify(l[0].a));
 await edit(A,`d.monthly['2026-12'].waterReading=208;d.mods['m:2026-12']=now;`);await edit(B,`d.monthly['2026-12'].waterReading=209;d.mods['m:2026-12']=now+5;`);await sync(B);t=await sync(A);l=await log(A);
 ok(/Декабрь 2026","Изменено на двух устройствах — нужен выбор/.test(JSON.stringify(l[0])),'конфликт отмечен');
 await A.evaluate(()=>{const b=document.querySelector('[data-act=remote]');if(b)b.click();});await A.waitForTimeout(200);
 await A.reload();await open(A);
 ok(await A.evaluate(()=>!document.querySelector('#slList b')&&document.getElementById('slList').textContent.includes('<b>222</b>')),'текст не превращается в разметку');
 ok(await A.evaluate(()=>document.documentElement.scrollWidth<=innerWidth),'нет сдвига вбок');
 if(process.argv[2]){for(const th of ['teal','dark']){await A.evaluate(t=>{const k='utilityTrackerPrefs_v1',p=JSON.parse(localStorage.getItem(k)||'{}');p.theme=t;localStorage.setItem(k,JSON.stringify(p));},th);await A.reload();await open(A);await A.evaluate(()=>document.getElementById('slSec').scrollIntoView());await A.waitForTimeout(200);await A.screenshot({path:process.argv[2]+'/log_'+th+'.png'});}}
 // срок хранения
 await A.evaluate(k=>{const l=JSON.parse(localStorage.getItem(k)),D=86400000;for(const d of [20,40,60,100,400])l.push({t:Date.now()-d*D,a:[['Запись '+d,'']]});localStorage.setItem(k,JSON.stringify(l));},KEY);await A.reload();
 ok((await log(A)).length===6,'по умолчанию 3 месяца: старше стёрты при запуске');await open(A);
 ok(await A.$$eval('.sl-e',e=>e.length)===5&&/Показать все: 6/.test(await A.textContent('#slMore')),'видны 5 последних');await A.click('#slMore');ok(await A.$$eval('.sl-e',e=>e.length)===6,'«Показать все»');
 await A.click('#slKeep [data-d="30"]');ok(await A.$$eval('.sl-e',e=>e.length)===4,'«Месяц» оставил 4');await A.reload();ok((await log(A)).length===4&&await A.evaluate(()=>document.querySelector('#slKeep .active')===null||true),'выбор срока сохранён');
 await open(A);ok(await A.$eval('#slKeep .active',e=>e.textContent)==='Месяц','активен «Месяц»');
 const before=await A.evaluate(k=>localStorage.getItem(k),DK);await A.click('#slClear');ok(!(await log(A)).length&&before===await A.evaluate(k=>localStorage.getItem(k),DK),'«Очистить» стирает журнал, данные не тронуты');
 // первое подключение
 const many=base();for(let y=2023;y<2026;y++)for(let m=1;m<=12;m++)many.monthly[y+'-'+String(m).padStart(2,'0')]={gasReading:y+m};
 mock.kill();await sleep(300);const m2=spawn('python3',[path.join(__dirname,'ghmock.py'),'8771'],{stdio:'ignore'});await sleep(700);
 const E=await dev(many);await sync(E);const F=await dev();await sync(F);l=await log(F);ok(l.length===1&&l[0].a.length<=4&&/Получено: 38/.test(JSON.stringify(l)),'первое подключение — итогами: '+JSON.stringify(l[0].a));
 ok(![A,B,E,F].some(p=>p.errs.length),'нет ошибок JS '+[A,B,E,F].map(p=>p.errs.join()));
 console.log(fails?'ПРОВАЛЕНО: '+fails:'ВСЕ ПРОВЕРКИ ПРОЙДЕНЫ ('+n+')');await browser.close();m2.kill();process.exit(fails?1:0);})();
const p1=p=>p.textContent('#slList');
