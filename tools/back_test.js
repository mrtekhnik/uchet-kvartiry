// Тест системной «Назад»: node tools/back_test.js <файл резервной копии>; запускать из корня репозитория при `python3 -m http.server 8780`.
// Сам создаёт и удаляет служебные страницы _tiles.html и _host.html (имитация лаунчера с фреймом).
const {chromium}=require('playwright');const fs=require('fs');
fs.writeFileSync('_tiles.html','<!doctype html><title>tiles</title><body><a id="go" href="_host.html">open</a>');
fs.writeFileSync('_host.html','<!doctype html><title>host</title><body style="margin:0"><iframe id="f" src="index.html" style="width:100%;height:100vh;border:0"></iframe>');
process.on('exit',()=>{try{fs.unlinkSync('_tiles.html');fs.unlinkSync('_host.html');}catch(e){}});
const BK=fs.readFileSync(process.argv[2],'utf8');let fails=0;const ok=(c,m)=>{console.log(c?'  ok  ':'  FAIL',m);if(!c)fails++;};
(async()=>{const b=await chromium.launch({args:['--no-sandbox']});
for(const framed of [true,false]){
 console.log(framed?'=== во фрейме (как в лаунчере)':'=== отдельно');
 const ctx=await b.newContext({viewport:{width:390,height:844},serviceWorkers:'block'});const p=await ctx.newPage();const errs=[];p.on('pageerror',e=>errs.push(e.message));p.on('dialog',d=>d.accept());
 await p.addInitScript(d=>{if(!localStorage.getItem('utilityTrackerData_v1'))localStorage.setItem('utilityTrackerData_v1',d)},BK);
 await p.goto('http://localhost:8780/_tiles.html');
 let A;
 if(framed){await p.click('#go');await p.waitForSelector('#f');await p.waitForTimeout(800);A=p.frames().find(f=>f.url().includes('index.html'));}
 else{await p.evaluate(()=>{location.href='index.html'});await p.waitForURL('**/index.html');await p.waitForTimeout(800);A=p;}
 const where=async()=>{const u=p.url();return u.includes('_tiles')?'tiles':'app'};
 const vis=sel=>A.evaluate(s=>document.querySelector(s).classList.contains('show'),sel);
 const back=async()=>{await p.goBack({waitUntil:'commit'}).catch(()=>{});await p.waitForTimeout(350);};
 const toTiles=async(m)=>{await back();ok(await where()==='tiles',m+': ещё одно «Назад» уводит к плиткам');};
 const fresh=async()=>{ if(await where()==='tiles'){ if(framed){await p.goForward();} else {await p.goForward();} await p.waitForTimeout(900); A=framed?p.frames().find(f=>f.url().includes('index.html')):p; } };
 // 0. с главного экрана — сразу к плиткам
 await back();ok(await where()==='tiles','главный экран: первое «Назад» → плитки');await fresh();
 // 1. настройки
 await A.click('#gearBtn');ok(await vis('#settingsSheetBg'),'настройки открыты');
 await back();ok(!(await vis('#settingsSheetBg'))&&await where()==='app','«Назад» закрыло настройки, приложение на месте');
 await toTiles('настройки');await fresh();
 await A.click('#gearBtn');await A.click('#settingsClose');ok(!(await vis('#settingsSheetBg')),'«Закрыть» закрыло настройки');await toTiles('после «Закрыть»');await fresh();
 await A.click('#gearBtn');await A.click('nav.tabbar button:nth-child(2)');ok(!(await vis('#settingsSheetBg')),'тап по вкладке закрыл настройки');await toTiles('после тапа по вкладке');await fresh();
 // быстро: открыть-закрыть-открыть
 await A.click('#gearBtn');await A.click('#settingsClose');await A.click('#gearBtn');await p.waitForTimeout(300);ok(await vis('#settingsSheetBg'),'повторное открытие сразу после закрытия');
 await back();ok(!(await vis('#settingsSheetBg'))&&await where()==='app','«Назад» после быстрого открыть-закрыть-открыть закрывает окно');await toTiles('быстрое переоткрытие');await fresh();
 // 2. окно месяца
 await A.click('nav.tabbar button:nth-child(1)');
 const hasM=await A.evaluate(()=>{var b=document.getElementById('mainEditMonthBtn');return !!b&&b.offsetParent!==null});
 if(hasM){await A.click('#mainEditMonthBtn');ok(await vis('#monthSheetBg'),'окно месяца открыто');await back();ok(!(await vis('#monthSheetBg'))&&await where()==='app','«Назад» закрыло окно месяца');
  await A.click('#mainEditMonthBtn');await A.click('#msCancel');ok(!(await vis('#monthSheetBg')),'«Отмена» закрыла окно месяца');await toTiles('окно месяца');await fresh();}
 else console.log('  (кнопки месяца на главной нет)');
 // 3. форма правки доп. расхода
 await A.click('nav.tabbar button:nth-child(3)');
 await A.fill('#ex_amount','123');await A.click('#addExpenseBtn');await p.waitForTimeout(300);
 await A.click('#extraList .expense-row');await p.waitForTimeout(300);
 ok(await A.evaluate(()=>document.getElementById('addExpenseBtn').textContent.includes('Сохранить')),'форма правки расхода открыта');
 await back();ok(await A.evaluate(()=>document.getElementById('addExpenseBtn').textContent.includes('Добавить'))&&await where()==='app','«Назад» отменило правку расхода');
 await A.click('#extraList .expense-row');await A.click('#cancelEditExpenseBtn');await p.waitForTimeout(200);ok(await A.evaluate(()=>document.getElementById('addExpenseBtn').textContent.includes('Добавить')),'«Отмена» закрыла правку');await toTiles('правка расхода');await fresh();
 // 4. режимы редактирования в Справочниках
 await A.click('nav.tabbar button:nth-child(4)');
 for(const [btn,name] of [['#infoEditBtn','справочник «Информация»'],['#linkEditBtn','ссылки']]){
  let el=await A.$(btn);if(el&&!(await el.isVisible())){await A.evaluate(b=>{var c=document.querySelector(b).closest('.fold-card');var h=c&&c.querySelector('h2');if(h)h.click();},btn);await p.waitForTimeout(250);}if(!el||!(await el.isVisible())){console.log('  ('+name+': кнопка не видна)');continue;}
  await A.click(btn);ok((await A.textContent(btn)).includes('Готово'),name+': режим правки включён');
  await back();ok((await A.textContent(btn)).includes('Редактировать')&&await where()==='app','«Назад» вышло из правки: '+name);
  await A.click(btn);await A.click(btn);ok((await A.textContent(btn)).includes('Редактировать'),'«Готово» вышло из правки: '+name);await toTiles(name);await fresh();}
 ok(errs.length===0,'ошибок в консоли нет '+errs.join('|'));
 await ctx.close();}
console.log(fails?'ЕСТЬ ОШИБКИ: '+fails:'ВСЕ ПРОВЕРКИ OK');await b.close()})();
