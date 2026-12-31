// Пустые заготовки справочника не гуляют через синхронизацию. node tools/tpl_test.js (сервер: python3 -m http.server 8780, рядом ghmock.py)
const {chromium}=require('playwright');const {spawn,execSync}=require('child_process');const path=require('path');
const APP='http://localhost:8780/index.html',API='http://127.0.0.1:8771';let mock,browser,fails=0,n=0;const sleep=ms=>new Promise(r=>setTimeout(r,ms));
const ok=(c,m)=>{n++;if(!c)fails++;console.log(c?'  ok  ':'  FAIL',m);};
async function start(){if(mock)mock.kill();try{execSync('fuser -k 8771/tcp',{stdio:'ignore'});}catch(e){}await sleep(300);mock=spawn('python3',[path.join(__dirname,'ghmock.py'),'8771'],{stdio:'ignore'});await sleep(700);}
async function dev(d){const c=await browser.newContext({viewport:{width:390,height:844},serviceWorkers:'block'});const p=await c.newPage();p.errs=[];p.on('pageerror',e=>p.errs.push(e.message));p.on('dialog',x=>x.accept());
 await p.addInitScript(([api,d])=>{if(!localStorage.getItem('__i')){localStorage.setItem('__i','1');localStorage.setItem('mrtekhnik.sync',JSON.stringify({repo:'mrtekhnik/sync',token:'test-token'}));localStorage.setItem('mrtekhnik.sync.api',api);if(d)localStorage.setItem('utilityTrackerData_v1',JSON.stringify(d));}},[API,d||null]);
 await p.goto(APP);return p;}
const D=p=>p.evaluate(()=>JSON.parse(localStorage.getItem('utilityTrackerData_v1')));
const tpl=d=>d.info.filter(r=>/^i([1-9]|1[0-3])$/.test(r.id));
async function sync(p){await p.click('#syncBtn');await p.waitForTimeout(300);await p.waitForFunction(()=>!document.getElementById('busyBg').classList.contains('show'));await p.waitForTimeout(250);return p.evaluate(()=>document.getElementById('msgToast').textContent);}
const base=()=>({monthly:{'2026-10':{gasReading:10,gasPayment:5}},extra:[],events:[],categories:['Аренда','Интернет','Страховка','Ремонт','Другие расходы'],eventCategories:['Счётчики','Ремонт','Обслуживание','Контроль','Другое'],info:[{id:'mig1',label:'Адрес квартиры',value:'ул. Примерная 1'},{id:'mig9',label:'Счётчик газа',value:'000'}]});
(async()=>{browser=await chromium.launch({args:['--no-sandbox']});let t;
 console.log('1. Чистое приложение подключается к своим данным');await start();
 let A=await dev(base());await sync(A);let B=await dev();ok(tpl(await D(B)).length===13,'у чистого 13 заготовок');
 t=await sync(B);let b=await D(B);ok(!tpl(b).length&&b.info.some(r=>r.id==='mig1'),'B: свои строки есть, заготовок нет · '+t);ok(!/отправлено|удалено/.test(t),'B ничего не отправил');
 t=await sync(A);ok(/Всё уже/.test(t),'A: '+t);ok(!tpl(await D(A)).length,'A: заготовки не пришли');
 let C=await dev();await sync(C);t=await sync(A);ok(/Всё уже/.test(t)&&!tpl(await D(A)).length,'ещё одно чистое приложение — A: '+t);
 console.log('2. Заготовки, пришедшие от старой версии, убираются');await start();
 const old=base();for(const [i,l] of [[5,'№ счётчика газа'],[11,'Реквизиты УК / ОСББ'],[13,'Прочее']])old.info.push({id:'i'+i,label:l,value:''});
 old.info.push({id:'i6',label:'№ счётчика электроэнергии',value:'111'},{id:'i8',label:'Моё поле',value:''});old.mods={'i:i6':1700000000000,'i:i8':1700000000000};
 A=await dev(old);t=await sync(A);let a=await D(A);ok(tpl(a).map(r=>r.id).sort().join()==='i6,i8','остались только правленые: '+tpl(a).map(r=>r.id));ok(!/удалено/.test(t),'без «удалено»: '+t);
 B=await dev();await sync(B);b=await D(B);ok(b.info.find(r=>r.id==='i6').value==='111'&&!b.info.some(r=>/другая версия/.test(r.label)),'заполненная строка пришла без копии');
 t=await sync(A);ok(/Всё уже/.test(t),'A: '+t);
 console.log('3. Человек начинает с заготовок');await start();
 A=await dev();await A.evaluate(()=>{});a=await D(A);a.info[0].value='ул. Новая 2';a.mods={'i:i1':1700000000000};
 A=await dev(a);await sync(A);ok(tpl(await D(A)).length===13,'незаполненные заготовки на месте');
 B=await dev();await sync(B);b=await D(B);ok(tpl(b).length===13&&b.info.find(r=>r.id==='i1').value==='ул. Новая 2'&&!b.info.some(r=>/другая версия/.test(r.label)),'B: значение пришло, копий нет');
 t=await sync(B);ok(/Всё уже/.test(t),'B: '+t);t=await sync(A);ok(/Всё уже/.test(t),'A: '+t);
 console.log('4. Восстановление из копии с заготовками');await start();
 A=await dev();const cp=base();cp.info.unshift({id:'i11',label:'Реквизиты УК / ОСББ',value:''});cp.info.push({id:'i13',label:'Прочее',value:''});cp.mods={};
 await A.setInputFiles('#backupImportInput',{name:'k.json',mimeType:'application/json',buffer:Buffer.from(JSON.stringify(cp))});await A.waitForTimeout(600);
 await sync(A);a=await D(A);ok(!tpl(a).length&&a.info.some(r=>r.id==='mig1'),'после восстановления и синхронизации заготовок нет');
 B=await dev();await sync(B);ok(!tpl(await D(B)).length,'на другое устройство не попали');
 console.log('5. Очищенная своя строка');await start();
 const cl=base();cl.info.push({id:'i13',label:'Прочее',value:'текст'});cl.mods={'i:i13':1700000000000};A=await dev(cl);await sync(A);B=await dev();await sync(B);
 await A.evaluate(()=>{const d=JSON.parse(localStorage.getItem('utilityTrackerData_v1'));d.info.find(r=>r.id==='i13').value='';d.mods['i:i13']=Date.now();localStorage.setItem('utilityTrackerData_v1',JSON.stringify(d));});await A.reload();
 await sync(A);await sync(B);ok((await D(B)).info.find(r=>r.id==='i13').value==='','очистка своей строки дошла');
 ok(!A.errs.length&&!B.errs.length,'нет ошибок JS');
 console.log(fails?'ОШИБОК: '+fails:'Все проверки пройдены: '+n);await browser.close();mock.kill();process.exit(fails?1:0);})();
