// Порядок шагов отмены: node tools/undo2_test.js <файл копии>; сервер: python3 -m http.server 8780 из корня.
const {chromium}=require('playwright');const fs=require('fs');let fails=0;const ok=(c,m)=>{console.log(c?'  ok  ':'  FAIL',m);if(!c)fails++;};
(async()=>{const b=await chromium.launch({args:['--no-sandbox']});const ctx=await b.newContext({viewport:{width:390,height:844},serviceWorkers:'block'});const p=await ctx.newPage();p.on('dialog',d=>d.accept());const errs=[];p.on('pageerror',e=>errs.push(e.message));
await p.addInitScript(d=>{if(!localStorage.getItem('utilityTrackerData_v1'))localStorage.setItem('utilityTrackerData_v1',d)},fs.readFileSync(process.argv[2],'utf8'));
await p.goto('http://localhost:8780/index.html');await p.waitForTimeout(600);
const mon=k=>p.evaluate(k=>{const m=JSON.parse(localStorage.getItem('utilityTrackerData_v1')).monthly[k];return m?JSON.parse(JSON.stringify(m)):null},k);
const toastOn=()=>p.evaluate(()=>document.getElementById('undoToast').style.display==='flex');
const hdrOn=()=>p.isVisible('#undoHdrBtn');
const msg=()=>p.textContent('#undoToastMsg');
async function hdr(){await p.evaluate(()=>document.getElementById('undoHdrBtn').click());await p.waitForTimeout(150);}
async function undoOnce(){ if(!(await toastOn())) await hdr(); await plaqueUndo(); }
async function plaqueUndo(){await p.evaluate(()=>document.getElementById('undoToastBtn').click());await p.waitForTimeout(250);}
async function tab(t){await p.click('.tab-btn[data-tab="'+t+'"]');await p.waitForTimeout(250);}
async function setMonth(k){await p.fill('#inputMonth',k);await p.dispatchEvent('#inputMonth','change');await p.waitForTimeout(200);}
const keys=await p.evaluate(()=>Object.keys(JSON.parse(localStorage.getItem('utilityTrackerData_v1')).monthly).sort());
const K=keys[keys.length-1];const NEW='2027-03';
await tab('input');

console.log('=== 1. новый месяц на пустом стеке: шаг есть, плашка не всплывает');
ok(!(await hdrOn()),'в начале ↶ скрыта');
await setMonth(NEW);await p.fill('#f_gasReading','100');await p.fill('#f_elReading','200');await p.click('#saveMonthBtn');await p.waitForTimeout(300);
ok((await mon(NEW))&&(await mon(NEW)).gasReading===100,'месяц сохранён');
ok(await hdrOn(),'↶ появилась');ok(!(await toastOn()),'плашка не всплыла сама (интерфейс не перегружен)');
await hdr();ok(await toastOn(),'первый тап ↶ показывает плашку');ok((await msg()).includes('внесён'),'в плашке: '+await msg());
await plaqueUndo();ok(!(await mon(NEW)),'«Отменить» убрало только что внесённый месяц');ok(!(await hdrOn()),'стек пуст — ↶ скрыта');

console.log('=== 2. удалить месяц → внести заново → ↶ отменяет ввод, а не старое «удалён»');
await setMonth(K);const before=await mon(K);
await p.click('#deleteMonthBtn');await p.waitForTimeout(300);ok(!(await mon(K)),'месяц удалён');
await p.fill('#f_gasReading','1234');await p.fill('#f_elReading','5678');await p.click('#saveMonthBtn');await p.waitForTimeout(300);
const mid=await mon(K);ok(mid&&mid.gasReading===1234,'внесён заново');
await undoOnce();ok(!(await mon(K)),'1-я отмена: новый ввод снят (месяц пуст как после удаления)');
await undoOnce();const back=await mon(K);ok(JSON.stringify(back)===JSON.stringify(before),'2-я отмена: вернулся исходный месяц целиком');

console.log('=== 3. правка существующего месяца: плашка всплывает, отмена работает');
await p.fill('#f_gasReading','9999');await p.click('#saveMonthBtn');await p.waitForTimeout(300);
ok(await toastOn(),'плашка после правки показана');ok((await mon(K)).gasReading===9999,'изменено');
await plaqueUndo();ok(JSON.stringify(await mon(K))===JSON.stringify(before),'отмена вернула прежние значения');

console.log('=== 4. отметки «оплачено»/«передано» встают в порядок отмены');
await p.fill('#f_gasReading','5555');await p.click('#saveMonthBtn');await p.waitForTimeout(300);            // шаг A
const afterA=await mon(K);
await p.click('#monthPaidBtn');await p.waitForTimeout(200);const paid=(await mon(K)).monthPaid;                // шаг B
await p.click('#monthSentBtn');await p.waitForTimeout(200);const sent=(await mon(K)).monthSent;               // шаг C
ok(paid===1||paid===0,'отметка оплаты изменена: '+paid);
await undoOnce();
const s1=await mon(K);ok(s1.gasReading===5555,'отмена отметки «передано» не трогает показания');
ok(s1.monthSent!==sent,'«передано» откатилось');ok(s1.monthPaid===paid,'«оплачено» осталось');
await undoOnce();const s2=await mon(K);ok(s2.monthPaid!==paid&&s2.gasReading===5555,'следующая отмена откатила только «оплачено»');
await undoOnce();ok(JSON.stringify(await mon(K))===JSON.stringify(before),'ещё одна отмена вернула месяц до правки показаний');

console.log('=== 5. новый месяц через окно на Главной');
await tab('main');await p.fill('#mainMonth',NEW);await p.dispatchEvent('#mainMonth','change');await p.waitForTimeout(200);
await p.click('#mainEditMonthBtn');await p.waitForTimeout(250);
const ids=await p.evaluate(()=>Array.from(document.querySelectorAll('#monthSheetBg input')).map(i=>i.id));
await p.fill('#'+ids[0],'321');await p.click('#msSave');await p.waitForTimeout(400);
ok((await mon(NEW))&&Object.values(await mon(NEW)).includes(321),'месяц внесён через окно');ok(await hdrOn(),'шаг отмены есть');
await undoOnce();ok(!(await mon(NEW)),'отмена убрала месяц');

console.log('=== 6. шаг в стеке не затирает более позднее изменение (регресс из сообщения)');
await tab('input');await setMonth(K);const b0=await mon(K);
await p.fill('#f_gasReading','7001');await p.click('#saveMonthBtn');await p.waitForTimeout(300);
await p.click('#deleteMonthBtn');await p.waitForTimeout(300);
await p.fill('#f_gasReading','7002');await p.fill('#f_elReading','7003');await p.click('#saveMonthBtn');await p.waitForTimeout(300);
await hdr();ok((await msg()).includes('внесён'),'верхний шаг — последний ввод, а не старое «удалён»: '+await msg());
ok((await mon(K)).gasReading===7002,'данные на месте до нажатия «Отменить»');
console.log(errs.length?errs:'ошибок JS нет');ok(errs.length===0,'без ошибок JS');
await b.close();console.log(fails?`ПРОВАЛЕНО: ${fails}`:'ВСЕ ПРОВЕРКИ ПРОЙДЕНЫ');process.exit(fails?1:0);})();
