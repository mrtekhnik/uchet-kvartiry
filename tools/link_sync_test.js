// Ссылки при синхронизации: копия «(другая версия)» остаётся ссылкой, ошибочные строки в «Квартире» исправляются. Нужны: python3 -m http.server 8780 (корень репозитория)
// и /home/claude/test/ghmock.py (копия tools/ghmock.py). node tools/link_sync_test.js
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

const all=p=>p.evaluate(()=>JSON.parse(localStorage.getItem('utilityTrackerData_v1')).info);
const setLink=(p,id,o)=>p.evaluate(async([id,o])=>{const d=JSON.parse(localStorage.getItem('utilityTrackerData_v1'));const r=d.info.find(x=>x.id===id);const v=Object.assign({u:'',t:'',b:'water'},o);r.value=JSON.stringify(v);d.mods['i:'+id]=Date.now();localStorage.setItem('utilityTrackerData_v1',JSON.stringify(d));},[id,o]).then(()=>p.reload()).then(()=>p.waitForTimeout(500));
const packs=rows=>rows.filter(r=>r.id.indexOf('lnk_')!==0&&/^\{"u"/.test(r.value));
const W='lnk_water_1';
console.log('=== 1. ссылка правлена только на одном устройстве — копий нет');
for(const first of ['phone','pc']){await startMock();const ph=await dev(PHONE),pc=await dev(null);
 if(first==='pc')await sync(pc);
 await setLink(ph,W,{t:'текст А {показание}'});await sync(ph);await sync(pc);await sync(ph);
 for(const [n,p] of [['телефон',ph],['ПК',pc]]){const r=await all(p);ok(!packs(r).length&&!r.some(x=>/другая версия/.test(x.label)),first+': '+n+' без копий');ok(r.find(x=>x.id===W).value.includes('текст А'),first+': '+n+' — правленый текст на месте');}}
console.log('=== 2. правлена на обоих по-разному — копия остаётся в «Ссылках»');
await startMock();let ph=await dev(PHONE),pc=await dev(null);await sync(ph);await sync(pc);await sync(ph);
await setLink(ph,W,{t:'текст А'});await sleep(50);await setLink(pc,W,{t:'текст Б'});await sync(ph);await sync(pc);await sync(ph);
for(const [n,p] of [['телефон',ph],['ПК',pc]]){const r=await all(p);ok(!packs(r).length,n+': в «Квартире» нет строки с {"u"…');const c=r.filter(x=>/другая версия/.test(x.label));ok(c.length===1&&c[0].id.indexOf('lnk_')===0&&c[0].value.includes('текст А')&&r.find(x=>x.id===W).value.includes('текст Б'),n+': обе версии в ссылках, основная — более новая');}
await pc.click('.tab-btn[data-tab="ref"]');await pc.waitForTimeout(200);ok((await pc.textContent('#linkFields')).includes('Показания (другая версия)')&&!(await pc.textContent('#infoFields')).includes('другая версия'),'на экране копия в «Ссылках», не в «Квартире»');
console.log('=== 3. исправление строки, которая уже попала в «Квартиру»');
const bad=(p,v,main)=>p.evaluate(([v,main])=>{const d=JSON.parse(localStorage.getItem('utilityTrackerData_v1'));d.info.push({id:'iold1',label:'Показания (другая версия)',value:JSON.stringify(v)});d.mods['i:iold1']=5;const r=d.info.find(x=>x.id==='lnk_water_1');r.value=JSON.stringify(main);d.mods['i:lnk_water_1']=6;localStorage.setItem('utilityTrackerData_v1',JSON.stringify(d));},[v,main]).then(()=>p.reload()).then(()=>p.waitForTimeout(500));
for(const [n,main,exp] of [['основная пустая',{u:'',t:'',b:'water'},'fill'],['основная такая же',{u:'',t:'текст В',b:'water'},'drop'],['основная другая',{u:'',t:'текст Г',b:'water'},'move']]){
 await startMock();const a=await dev(PHONE),c=await dev(null);await bad(a,{u:'',t:'текст В',b:'water'},main);
 // состояние «до исправления» на втором устройстве — то же самое
 await bad(c,{u:'',t:'текст В',b:'water'},main);
 await sync(a);await sync(c);await sync(a);const t=await sync(c);
 for(const [m,p] of [['A',a],['Б',c]]){const r=await all(p),cp=r.filter(x=>/другая версия/.test(x.label)),w=r.find(x=>x.id===W).value;
  ok(!r.some(x=>x.id==='iold1')&&!packs(r).length,n+' ('+m+'): в «Квартире» строки нет');
  ok(exp==='move'?cp.length===1&&cp[0].id==='lnk_ciold1'&&w.includes('текст Г'):!cp.length&&w.includes('текст В'),n+' ('+m+'): '+exp);
  ok(r.filter(x=>['mig1','mig2','mig3'].includes(x.id)).length===3,n+' ('+m+'): строки квартиры целы');}
 ok(/Всё уже синхронизировано/.test(t)||!/получено|удалено/.test(t),n+': повторная синхронизация спокойна: '+t);}
ok(errs.length===0,'без ошибок JS '+errs.join(';'));
await b.close();if(mock)mock.kill();console.log(fails?`ПРОВАЛЕНО: ${fails}`:'ВСЕ ПРОВЕРКИ ПРОЙДЕНЫ');process.exit(fails?1:0);})();
