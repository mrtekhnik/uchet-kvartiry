// Порядок блоков «Справочники», бледные отметки, строка авторства: node tools/ref_test.js <файл копии>
const {chromium}=require('playwright');const fs=require('fs');let fails=0;const ok=(c,m)=>{console.log(c?'  ok  ':'  FAIL',m);if(!c)fails++;};
(async()=>{const b=await chromium.launch({args:['--no-sandbox']});const ctx=await b.newContext({viewport:{width:390,height:844},serviceWorkers:'block'});const p=await ctx.newPage();const errs=[];p.on('pageerror',e=>errs.push(e.message));
await p.addInitScript(d=>{if(!localStorage.getItem('utilityTrackerData_v1'))localStorage.setItem('utilityTrackerData_v1',d)},fs.readFileSync(process.argv[2],'utf8'));
await p.goto('http://localhost:8780/index.html');await p.waitForTimeout(600);
await p.click('.tab-btn[data-tab="ref"]');await p.waitForTimeout(300);
const hs=await p.$$eval('#tab-ref h2',e=>e.map(x=>x.firstChild.textContent.trim()));console.log('  порядок:',hs.join(' | '));
ok(hs.slice(hs.indexOf('Квартира')).slice(0,4).join()==='Квартира,Тарифы,Напоминания,Категории расходов','порядок: Квартира, Тарифы, Напоминания, Категории расходов');
ok(hs.indexOf('Категории расходов')<hs.indexOf('Категории событий'),'категории расходов выше категорий событий');
ok(await p.$$eval('#categoryChips .chip, #categoryChips > *',e=>e.length)>0,'чипы категорий на месте');
await p.fill('#newCategoryInput','Тест-кат');await p.click('#addCategoryBtn');await p.waitForTimeout(200);
ok(await p.$$eval('#categoryChips *',e=>e.some(x=>x.textContent.includes('Тест-кат'))),'добавление категории работает');
// отметки
await p.click('.tab-btn[data-tab="input"]');await p.waitForTimeout(250);
const K=await p.evaluate(()=>Object.keys(JSON.parse(localStorage.getItem('utilityTrackerData_v1')).monthly).sort().pop());
await p.fill('#inputMonth',K);await p.dispatchEvent('#inputMonth','change');await p.waitForTimeout(250);
const col=async s=>p.$eval(s,e=>{const c=getComputedStyle(e);return {bg:c.backgroundColor,fg:c.color,bd:c.borderTopColor,on:e.classList.contains('on'),vis:e.offsetParent!==null}});
const save=await p.$eval('#saveMonthBtn',e=>getComputedStyle(e).backgroundColor);
for(const id of ['#monthPaidBtn','#monthSentBtn']){let c=await col(id);if(!c.vis){console.log('  ',id,'скрыта');continue;}
  if(!c.on){await p.click(id);await p.waitForTimeout(250);c=await col(id);}
  console.log('  ',id,JSON.stringify(c),'| сохранить:',save);
  ok(c.on,id+' включена');ok(c.bg!==save&&c.fg!=='rgb(255, 255, 255)',id+' не такая яркая, как «Сохранить месяц»');}
// авторство
await p.click('#gearBtn');await p.waitForTimeout(250);
const last=await p.$eval('#appFooter',e=>({t:e.innerText.trim().split('\n').filter(Boolean).pop(),all:e.innerText}));
ok(last.t==='© 2026–2027 Сергей Добычин. Все права защищены.','авторство — последняя строка блока версии');
ok(last.all.indexOf('Версия программы')<last.all.indexOf('©')&&last.all.indexOf('Синхронизация')<last.all.indexOf('©'),'после версии и строк о состоянии');
await p.screenshot({path:'/tmp/set.png'});
await p.click('#settingsClose');await p.click('.tab-btn[data-tab="input"]');await p.waitForTimeout(200);
await p.locator('.status-row').first().scrollIntoViewIfNeeded();await p.screenshot({path:'/tmp/inp.png'});
ok(errs.length===0,'без ошибок JS '+errs.join(';'));
await b.close();console.log(fails?`ПРОВАЛЕНО: ${fails}`:'ВСЕ ПРОВЕРКИ ПРОЙДЕНЫ');process.exit(fails?1:0);})();
