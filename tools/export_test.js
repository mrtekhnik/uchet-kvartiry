// Тест единой кнопки экспорта: node tools/export_test.js <файл резервной копии>; из корня репозитория при `python3 -m http.server 8780`.
const {chromium}=require('playwright');const fs=require('fs');
const BK=fs.readFileSync(process.argv[2],'utf8');const VER=(fs.readFileSync(__dirname+'/../index.html','utf8').match(/APP_VERSION = "([\d.]+)"/)||[])[1];let fails=0;const ok=(c,m)=>{console.log(c?'  ok  ':'  FAIL',m);if(!c)fails++;};
(async()=>{const b=await chromium.launch({args:['--no-sandbox']});
async function open(init){
  const ctx=await b.newContext({viewport:{width:390,height:844},serviceWorkers:'block',acceptDownloads:true});const p=await ctx.newPage();
  p.errs=[];p.on('pageerror',e=>p.errs.push(e.message));p.dialogs=[];p.on('dialog',d=>{p.dialogs.push(d.message());d.accept();});
  await p.addInitScript(d=>{if(!localStorage.getItem('utilityTrackerData_v1'))localStorage.setItem('utilityTrackerData_v1',d)},BK);
  await p.addInitScript(init||'');
  await p.goto('http://localhost:8780/index.html');await p.waitForTimeout(700);
  await p.click('#gearBtn');await p.waitForTimeout(200);return p;
}
const last=p=>p.evaluate(()=>localStorage.getItem('utilityTrackerLastBackup_v1'));
const status=p=>p.evaluate(()=>document.getElementById('backupStatus').textContent);
const NAME=/^uchet-kvartiry-backup-\d{8}-\d{4}\.json$/;

console.log('=== 1. есть «Сохранить как…»');
let p=await open(`window.__w=[];window.__order=[];window.showSaveFilePicker=async o=>{window.__order.push('picker');window.__opt=o;return {name:o.suggestedName,createWritable:async()=>({write:async t=>{window.__order.push('write');window.__w.push(t)},close:async()=>{}})}};`);
await p.click('#backupExportBtn');await p.waitForTimeout(400);
let o=await p.evaluate(()=>({n:window.__opt.suggestedName,w:window.__w,ord:window.__order}));
ok(NAME.test(o.n),'имя с датой и временем: '+o.n);
ok(o.ord[0]==='picker'&&o.ord[1]==='write','сначала окно выбора, потом запись');
let j=JSON.parse(o.w[0]);
ok(j.monthly&&Object.keys(j.monthly).length>0,'в файле данные');
ok(j._backup&&j._backup.app==='uchet-kvartiry'&&j._backup.version===VER&&!isNaN(Date.parse(j._backup.date)),'в файле версия и дата');
ok(!!(await last(p)),'дата «Последний экспорт» обновлена');
ok((await status(p)).startsWith('Сохранено'),'статус: '+await status(p));
ok(await p.evaluate(()=>!JSON.stringify(JSON.parse(localStorage.getItem('utilityTrackerData_v1'))).includes('_backup')),'пометка не попала в данные приложения');
ok(p.errs.length===0,'без ошибок JS');
// файл из «Сохранить как» снова читается восстановлением
await p.setInputFiles('#backupImportInput',{name:'x.json',mimeType:'application/json',buffer:Buffer.from(o.w[0])});await p.waitForTimeout(500);
ok((await status(p)).startsWith('Данные восстановлены'),'такой файл восстанавливается: '+(await status(p)).slice(0,40));
ok(await p.evaluate(()=>!JSON.stringify(JSON.parse(localStorage.getItem('utilityTrackerData_v1'))).includes('_backup')),'после восстановления пометки в данных нет');
// старый файл без пометки
await p.setInputFiles('#backupImportInput',{name:'old.json',mimeType:'application/json',buffer:Buffer.from(BK)});await p.waitForTimeout(500);
ok((await status(p)).startsWith('Данные восстановлены'),'старый файл без пометки восстанавливается');
// меню: одна кнопка экспорта
ok(await p.evaluate(()=>[...document.querySelectorAll('button,label')].filter(x=>/резервную копию|Сохранить как|Отправить/i.test(x.textContent)).length===1),'в настройках одна кнопка экспорта копии');
ok(await p.evaluate(()=>document.getElementById('backupExportBtn').textContent==='Скачать резервную копию (.json)'),'название кнопки прежнее');

console.log('=== 2. отмена в окне');
p=await open(`window.showSaveFilePicker=async()=>{const e=new Error('x');e.name='AbortError';throw e};`);
await p.click('#backupExportBtn');await p.waitForTimeout(400);
ok(!(await last(p)),'дата не изменилась');ok((await status(p))==='','статус пустой (тишина)');
const dl=[];p.on('download',d=>dl.push(d));await p.waitForTimeout(300);ok(dl.length===0,'ничего не скачано');ok(p.dialogs.length===0,'без диалогов');

console.log('=== 3. сбой окна → скачивание');
p=await open(`window.showSaveFilePicker=async()=>{const e=new Error('boom');e.name='SecurityError';throw e};`);
let [d]=await Promise.all([p.waitForEvent('download'),p.click('#backupExportBtn')]);
ok(NAME.test(d.suggestedFilename()),'скачан файл: '+d.suggestedFilename());ok(!!(await last(p)),'дата обновлена');ok((await status(p)).includes('не открылось'),'сказано о причине');

console.log('=== 4. ошибка записи в выбранное место');
p=await open(`window.showSaveFilePicker=async o=>({name:o.suggestedName,createWritable:async()=>{throw new Error('Нет места')}});`);
await p.click('#backupExportBtn');await p.waitForTimeout(500);
ok(p.dialogs.some(m=>m.includes('Нет места')&&m.includes('ещё раз')),'диалог с причиной и подсказкой');ok(!(await last(p)),'дата не обновлена');

console.log('=== 5. только «Поделиться»');
p=await open(`delete window.showSaveFilePicker;window.__s=null;navigator.canShare=d=>!!(d&&d.files&&d.files.length);navigator.share=async d=>{window.__s={n:d.files[0].name,t:d.files[0].type};d.files[0].text().then(t=>window.__st=t)};`);
await p.click('#backupExportBtn');await p.waitForTimeout(500);
o=await p.evaluate(()=>({s:window.__s,t:window.__st}));
ok(o.s&&NAME.test(o.s.n)&&o.s.t==='application/json','передан файл '+(o.s&&o.s.n));ok(JSON.parse(o.t)._backup.version===VER,'содержимое корректно');
ok(!!(await last(p)),'дата обновлена');ok((await status(p)).includes('Проверьте'),'напоминание проверить доставку');

console.log('=== 6. «Поделиться»: отмена');
p=await open(`delete window.showSaveFilePicker;navigator.canShare=()=>true;navigator.share=async()=>{const e=new Error('c');e.name='AbortError';throw e};`);
await p.click('#backupExportBtn');await p.waitForTimeout(400);ok(!(await last(p)),'дата не изменилась');ok((await status(p))==='','тишина');

console.log('=== 7. «Поделиться»: сбой → скачивание');
p=await open(`delete window.showSaveFilePicker;navigator.canShare=()=>true;navigator.share=async()=>{const e=new Error('f');e.name='NotAllowedError';throw e};`);
[d]=await Promise.all([p.waitForEvent('download'),p.click('#backupExportBtn')]);
ok(NAME.test(d.suggestedFilename()),'скачан файл');ok((await status(p)).includes('«Поделиться» не сработало'),'сказано о причине');

console.log('=== 8. ничего нет → скачивание');
p=await open(`delete window.showSaveFilePicker;try{navigator.share=undefined;navigator.canShare=undefined}catch(e){}`);
[d]=await Promise.all([p.waitForEvent('download'),p.click('#backupExportBtn')]);
const tmp=await d.path();const jj=JSON.parse(fs.readFileSync(tmp,'utf8'));
ok(NAME.test(d.suggestedFilename()),'скачан файл '+d.suggestedFilename());ok(jj._backup&&jj.monthly,'файл корректен');ok(!!(await last(p)),'дата обновлена');
ok((await status(p)).startsWith('Файл скачан'),'статус: '+await status(p));

console.log('=== 9. плашка-напоминание вызывает ту же функцию');
p=await open(`window.__n=0;window.showSaveFilePicker=async o=>{window.__n++;return {name:o.suggestedName,createWritable:async()=>({write:async()=>{},close:async()=>{}})}};`);
await p.evaluate(()=>{localStorage.setItem('utilityTrackerLastBackup_v1',new Date(Date.now()-40*864e5).toISOString());localStorage.setItem('utilityTrackerFirstSeen_v1',String(Date.now()-90*864e5));});
await p.click('#settingsClose');await p.reload();await p.waitForTimeout(800);
const has=await p.evaluate(()=>!!document.querySelector('.rem-backup'));
if(has){await p.evaluate(()=>{const s=document.getElementById('reminderSum');if(s&&s.offsetParent)s.click();});await p.waitForTimeout(200);await p.click('.rem-backup');await p.waitForTimeout(400);ok(await p.evaluate(()=>window.__n)===1,'«скачать» в плашке открыло «Сохранить как…»');ok(Date.now()-Date.parse(await last(p))<60000,'дата обновлена');}
else ok(false,'плашка-напоминание не показана');
console.log('=== 10. двойной тап не открывает два окна');
p=await open(`window.__n=0;window.showSaveFilePicker=()=>{window.__n++;return new Promise(r=>setTimeout(()=>r({name:'a',createWritable:async()=>({write:async()=>{},close:async()=>{}})}),300))};`);
await p.evaluate(()=>{var b=document.getElementById('backupExportBtn');b.click();b.click();});await p.waitForTimeout(700);
ok(await p.evaluate(()=>window.__n)===1,'второй тап пока идёт первый — игнорируется');
await b.close();console.log(fails?`ПРОВАЛЕНО: ${fails}`:'ВСЕ ПРОВЕРКИ ПРОЙДЕНЫ');process.exit(fails?1:0);})();
