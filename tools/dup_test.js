// Дубли пустых стандартных строк справочника при синхронизации. Нужны: python3 -m http.server 8780 (корень репозитория)
// и /home/claude/test/ghmock.py (копия tools/ghmock.py). node tools/dup_test.js
const {chromium}=require('playwright');const {spawn,execSync}=require('child_process');
const APP='http://localhost:8780/index.html', API='http://127.0.0.1:8771';const sleep=ms=>new Promise(r=>setTimeout(r,ms));let fails=0;const ok=(c,m)=>{console.log(c?'  ok  ':'  FAIL',m);if(!c)fails++;};
const REAL=[{id:'mig1',label:'Адрес квартиры',value:'ул. Тестовая'},{id:'mig2',label:'Лицевой счёт — газ',value:'123'},{id:'mig3',label:'Телефон аварийной службы',value:'104'}];
const PHONE={monthly:{},extra:[],categories:['Аренда'],eventCategories:['Другое'],events:[],info:REAL};
(async()=>{let mock;async function startMock(){try{execSync('fuser -k 8771/tcp');}catch(e){} await sleep(300);if(mock)mock.kill();mock=spawn('python3',['/home/claude/test/ghmock.py','8771'],{stdio:'ignore'});await sleep(700);}
const b=await chromium.launch({args:['--no-sandbox']});const errs=[];
async function dev(init){const ctx=await b.newContext({viewport:{width:390,height:844},serviceWorkers:'block'});const p=await ctx.newPage();p.on('dialog',d=>d.accept());p.on('pageerror',e=>errs.push(e.message));
 await p.addInitScript(([api,init])=>{if(!localStorage.getItem('__i')){localStorage.setItem('__i','1');localStorage.setItem('mrtekhnik.sync',JSON.stringify({repo:'mrtekhnik/sync',token:'test-token'}));localStorage.setItem('mrtekhnik.sync.api',api);if(init)localStorage.setItem('utilityTrackerData_v1',JSON.stringify(init));}},[API,init]);await p.goto(APP);await p.waitForTimeout(500);return p;}
const sync=async p=>{await p.click('#syncBtn');await p.waitForTimeout(250);await p.waitForFunction(()=>!document.getElementById('busyBg').classList.contains('show'),null,{timeout:15000});await p.waitForTimeout(250);return p.evaluate(()=>document.getElementById('msgToast').textContent);};
const info=p=>p.evaluate(()=>JSON.parse(localStorage.getItem('utilityTrackerData_v1')).info.filter(r=>r.id.indexOf('lnk_')!==0));
const dupes=rows=>{const c={};rows.forEach(r=>{const k=r.label.toLowerCase();c[k]=(c[k]||0)+1;});return Object.keys(c).filter(k=>c[k]>1);};

console.log('=== 1. «телефон» с настоящими строками → «ПК» с чистой установкой');
await startMock();let phone=await dev(PHONE),pc=await dev(null);
await sync(phone);let t=await sync(pc);console.log('   ПК:',t);let r=await info(pc);
ok(dupes(r).length===0,'на ПК нет строк с одинаковым названием: '+dupes(r).join(','));
ok(r.filter(x=>x.value).length===3,'настоящие строки на месте');
ok(!r.some(x=>x.id==='i1'||x.id==='i2'||x.id==='i12'),'пустые двойники «Адрес», «Лицевой счёт — газ», «Телефон аварийной службы» убраны');
ok(!r.some(x=>x.id==='i3'),'пустая заготовка без пары тоже убрана (с 4.7)');
t=await sync(phone);console.log('   телефон:',t);r=await info(phone);
ok(dupes(r).length===0,'на телефоне дублей нет');
ok(!r.some(x=>x.id==='i1'||x.id==='i2'||x.id==='i12'),'двойники на телефон не вернулись');
t=await sync(pc);ok(/Всё уже синхронизировано/.test(t)||!/получено|удалено/.test(t),'повторная синхронизация ПК спокойна: '+t);
t=await sync(phone);ok(/Всё уже синхронизировано/.test(t)||!/получено|удалено/.test(t),'повторная синхронизация телефона спокойна: '+t);

console.log('=== 2. сначала «ПК» отправляет пустые, потом «телефон» с настоящими');
await startMock();let pc2=await dev(null);let ph2=await dev(PHONE);
await sync(pc2);t=await sync(ph2);console.log('   телефон:',t);r=await info(ph2);
ok(dupes(r).length===0,'на телефоне нет дублей: '+dupes(r).join(','));
t=await sync(pc2);console.log('   ПК:',t);r=await info(pc2);
ok(dupes(r).length===0,'на ПК нет дублей: '+dupes(r).join(','));
ok(r.filter(x=>x.value).length===3,'настоящие строки на месте на ПК');

console.log('=== 3. правленую пустую строку не трогаем');
await startMock();let ph3=await dev(PHONE),pc3=await dev(null);
await sync(ph3);
await pc3.evaluate(()=>{const d=JSON.parse(localStorage.getItem('utilityTrackerData_v1'));d.mods['i:i1']=Date.now();localStorage.setItem('utilityTrackerData_v1',JSON.stringify(d));});await pc3.reload();await pc3.waitForTimeout(500);
const mod=await pc3.evaluate(()=>JSON.parse(localStorage.getItem('utilityTrackerData_v1')).mods['i:i1']);
await sync(pc3);r=await info(pc3);
ok(mod>0&&r.some(x=>x.id==='i1'),'правленая пустая строка «Адрес квартиры» осталась (mods='+mod+')');
ok(errs.length===0,'без ошибок JS '+errs.join(';'));
await b.close();if(mock)mock.kill();console.log(fails?`ПРОВАЛЕНО: ${fails}`:'ВСЕ ПРОВЕРКИ ПРОЙДЕНЫ');process.exit(fails?1:0);})();
