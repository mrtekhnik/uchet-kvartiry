// Напоминания «ждёт оплаты» и «передать показания»: только за прошлые месяцы. node tools/rem2_test.js (сервер 8780 из корня)
const {chromium}=require('playwright');let fails=0;const ok=(c,m)=>{console.log(c?'  ok  ':'  FAIL',m);if(!c)fails++;};
const DATA={monthly:{
 '2026-11':{gasReading:1000,gasPayment:100,deliveryPayment:60,elReading:5000,elPayment:200,waterReading:300,waterPayment:80,rent:120,monthPaid:1,monthSent:1},
 '2026-12':{waterReading:305,deliveryPayment:63,rent:118,monthPaid:0,monthSent:0}},
 extra:[],categories:['Аренда'],eventCategories:['Другое'],events:[],info:[]};
function api(st){return async route=>{const r=route.request(),u=new URL(r.url());
 if(!u.pathname.includes('/contents/reminders/uchet-kvartiry.json'))return route.fulfill({status:404,body:'{}'});
 if(r.method()==='GET'){if(!st.file)return route.fulfill({status:404,contentType:'application/json',body:'{"message":"Not Found"}'});return route.fulfill({status:200,contentType:'application/json',body:JSON.stringify({sha:st.sha,content:Buffer.from(st.file).toString('base64')})});}
 const b=JSON.parse(r.postData());st.file=Buffer.from(b.content,'base64').toString('utf8');st.sha='s1';return route.fulfill({status:200,contentType:'application/json',body:JSON.stringify({content:{sha:'s1'}})});};}
async function run(b,date){const st={};const ctx=await b.newContext({viewport:{width:393,height:873}});const p=await ctx.newPage();const errs=[];p.on('pageerror',e=>errs.push(e.message));
 await p.clock.install({time:new Date(date)});await p.route('https://api.github.com/**',api(st));
 await p.goto('http://localhost:8780/index.html');
 await p.evaluate(d=>{localStorage.setItem('utilityTrackerData_v1',JSON.stringify(d));localStorage.setItem('mrtekhnik.sync',JSON.stringify({repo:'mrtekhnik/sync',token:'t'}));localStorage.setItem('utilityTrackerFirstSeen_v1',String(Date.now()));},DATA);
 await p.reload();await p.clock.runFor(4000);await p.waitForTimeout(300);
 const banner=await p.evaluate(()=>document.getElementById('reminderCard').style.display==='none'?'':document.getElementById('reminderList').innerText);
 const bot=st.file?JSON.parse(st.file).items.map(i=>i.id.split(':')[1]+'|'+i.text+'|'+i.remindFrom):[];
 await p.evaluate(()=>{const m=document.getElementById('mainMonth');m.value='2026-12';m.dispatchEvent(new Event('change',{bubbles:true}));});await p.clock.runFor(300);
 const sub=await p.evaluate(()=>document.getElementById('svcSub').textContent);
 await p.click('.tab-btn[data-tab="input"]');await p.evaluate(()=>{const m=document.getElementById('inputMonth');m.value='2026-12';m.dispatchEvent(new Event('change',{bubbles:true}));});await p.clock.runFor(300);
 const chips=await p.evaluate(()=>['monthPaidBtn','monthSentBtn'].map(i=>{const b=document.getElementById(i);return (getComputedStyle(b).display==='none'?'СКРЫТА':b.textContent)+'|'+b.classList.contains('wait');}));
 await ctx.close();return {banner,bot,errs,sub,chips};}
(async()=>{const b=await chromium.launch({args:['--no-sandbox']});
console.log('=== 19 декабря 2026: декабрь ещё идёт');
let r=await run(b,'2026-12-19T10:00:00+02:00');console.log('   баннер:',JSON.stringify(r.banner),'| бот:',r.bot);
ok(!/Ждёт оплаты · декабрь/.test(r.banner),'нет «Ждёт оплаты · декабрь»');
ok(!/Передать показания · декабрь/.test(r.banner),'нет «Передать показания · декабрь»');
ok(!r.bot.some(x=>/^send-2026-12/.test(x))&&r.bot.filter(x=>/^pay-2026-12/.test(x)).every(x=>x.endsWith('|2027-01-10')),'в файле для бота send за декабрь нет, pay — только с 10 января');
ok(/воды за декабрь/.test(r.banner)===false,'вода внесена — напоминания о воде нет');
ok(!/ждёт оплаты/.test(r.sub),'подпись карточки «Основные услуги» без «ждёт оплаты»: '+JSON.stringify(r.sub));
ok(r.chips[0]==='СКРЫТА|false'&&r.chips[1]==='СКРЫТА|false','в декабре отметки «оплачено»/«передано» на «Вводе» скрыты: '+r.chips.join(' ; '));
ok(r.errs.length===0,'без ошибок JS');
console.log('=== 10 января 2027: декабрь закончился, срок оплаты начался');
r=await run(b,'2027-01-10T10:00:00+02:00');console.log('   баннер:',JSON.stringify(r.banner),'| бот:',r.bot);
ok(/Ждёт оплаты · декабрь/.test(r.banner),'«Ждёт оплаты · декабрь» появилось');
ok(/Передать показания · декабрь/.test(r.banner),'«Передать показания · декабрь» появилось');
ok(r.bot.some(x=>/^pay-2026-12/.test(x))&&r.bot.some(x=>/^send-2026-12/.test(x)),'в файле для бота есть pay и send за декабрь');
ok(/ждёт оплаты/.test(r.sub),'подпись карточки: «ждёт оплаты» за декабрь появилась: '+JSON.stringify(r.sub));
ok(r.chips[0]==='○ Ждёт оплаты|true'&&r.chips[1]==='○ Показания не переданы|true','в январе отметки появились: '+r.chips.join(' ; '));
{const q=await run(b,'2027-01-02T10:00:00+02:00');ok(!/Ждёт оплаты/.test(q.banner)&&/Передать показания · декабрь — до 3 янв/.test(q.banner),'2 января: об оплате ещё рано, передать показания — до 3 января: '+JSON.stringify(q.banner));}
ok(!r.chips.join('').includes('?'),'в названиях отметок нет знака вопроса');
ok(r.errs.length===0,'без ошибок JS');
console.log('=== 5 декабря 2026: ноябрь оплачен и передан — тишина по ноябрю');
r=await run(b,'2026-12-05T10:00:00+02:00');ok(!/ноябрь/.test(r.banner.toLowerCase())||/показания газа и электро за ноябрь/.test(r.banner.toLowerCase())===false,'про ноябрь, который закрыт, не напоминает: '+JSON.stringify(r.banner));
await b.close();console.log(fails?`ПРОВАЛЕНО: ${fails}`:'ВСЕ ПРОВЕРКИ ПРОЙДЕНЫ');process.exit(fails?1:0);})();
