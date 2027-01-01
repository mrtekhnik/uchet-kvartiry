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
 for(const [btn,name] of [['#infoEditHead','справочник «Квартира»'],['#linkEditHead','ссылки']]){
  let el=await A.$(btn);if(el&&!(await el.isVisible())){await A.evaluate(b=>{var c=document.querySelector(b).closest('.fold-card');var h=c&&c.querySelector('h2');if(h)h.click();},btn);await p.waitForTimeout(250);}if(!el||!(await el.isVisible())){console.log('  ('+name+': кнопка не видна)');continue;}
  await A.click(btn);ok((await A.textContent(btn))==='✓',name+': режим правки включён');
  await back();ok((await A.textContent(btn)).includes('✏')&&await where()==='app','«Назад» вышло из правки: '+name);
  await A.click(btn);await A.click(btn);ok((await A.textContent(btn)).includes('✏'),'«Готово» вышло из правки: '+name);await toTiles(name);await fresh();}
 // 5. форма своего напоминания
 await A.click('nav.tabbar button:nth-child(4)');
 {const shown=()=>A.evaluate(()=>document.getElementById('ownForm').style.display==='block');
 if(!(await A.isVisible('#ownAddBtn'))){await A.evaluate(()=>document.querySelector('[data-fold=rem] .fold-head').click());await p.waitForTimeout(250);}
 await A.click('#ownAddBtn');ok(await shown(),'форма напоминания открыта');await back();ok(!(await shown())&&await where()==='app','«Назад» закрыло форму напоминания');
 await A.click('#ownAddBtn');await A.click('#ownCancelBtn');ok(!(await shown()),'«Отмена» закрыла форму напоминания');
 await A.click('#ownAddBtn');await A.fill('#own_text','Проверка');await A.fill('#own_date','2031-01-01');await A.click('#ownSaveBtn');await p.waitForTimeout(300);ok(!(await shown())&&await A.evaluate(()=>/Проверка/.test(document.getElementById('ownList').textContent)),'сохранение закрыло форму');
 await A.click('#ownList [data-own]');await back();ok(!(await shown())&&await where()==='app','«Назад» закрыло правку напоминания');
 await A.click('#ownList [data-own]');await A.click('#ownDelBtn');await p.waitForTimeout(300);ok(!(await shown())&&await A.evaluate(()=>!/Проверка/.test(document.getElementById('ownList').textContent)),'удаление закрыло форму');
 await toTiles('напоминание');await fresh();}
 // 6. правка события
 await A.click('nav.tabbar button:nth-child(4)');
 await A.evaluate(()=>{document.getElementById('ev_date').value='2030-01-01';document.getElementById('ev_type').value='Проверка';document.getElementById('addEventBtn').click();});await p.waitForTimeout(300);
 if(!(await A.isVisible('#eventList .event-row'))){await A.evaluate(()=>document.getElementById('eventList').closest('.fold-card').querySelector('.fold-head').click());await p.waitForTimeout(250);}
 await A.click('#eventList .event-row .desc');await p.waitForTimeout(500);const evE=()=>A.evaluate(()=>/Изменить/.test(document.getElementById('eventFormTitle').textContent));ok(await evE(),'правка события открыта');await back();ok(!(await evE())&&await where()==='app','«Назад» отменило правку события');await toTiles('событие');await fresh();
 ok(errs.length===0,'ошибок в консоли нет '+errs.join('|'));
 await ctx.close();}
console.log(fails?'ЕСТЬ ОШИБКИ: '+fails:'ВСЕ ПРОВЕРКИ OK');await b.close()})();
