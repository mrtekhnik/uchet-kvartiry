// Отмена ↶ для расходов, событий и справочников. node tools/undo3_test.js (сервер: python3 -m http.server 8780). Данные вымышленные.
const {chromium}=require('playwright');let fails=0,n=0;const ok=(c,m)=>{n++;if(!c)fails++;console.log(c?'  ok  ':'  FAIL',m);};
const D={monthly:{'2026-11':{gasReading:1,gasPayment:5}},extra:[{id:'x1',date:'2026-11-05',category:'Ремонт',amount:200,note:'кран'},{id:'x2',date:'2026-11-06',category:'Интернет',amount:250,note:''}],events:[{id:'v1',date:'2026-05-14',category:'Счётчики',type:'Поверка',description:'газ',note:''}],categories:['Интернет','Ремонт'],eventCategories:['Счётчики','Другое'],
 info:[{id:'a1',label:'Адрес',value:'ул. Примерная 1'},{id:'a2',label:'Телефон',value:'111'},{id:'a3',label:'Ключи',value:'2 шт'},{id:'lnk_el_1',label:'Сайт',value:'{"u":"https://example.com","t":"","b":"el"}'}]};
(async()=>{const b=await chromium.launch({args:['--no-sandbox']}),c=await b.newContext({viewport:{width:393,height:873},serviceWorkers:'block'}),p=await c.newPage();const errs=[];p.on('pageerror',e=>errs.push(e.message));let ans=null;p.on('dialog',d=>d.type()==='prompt'?d.accept(ans):d.accept());
 await p.addInitScript(d=>{if(!localStorage.getItem('__i')){localStorage.setItem('__i','1');localStorage.setItem('utilityTrackerData_v1',JSON.stringify(d));localStorage.setItem('utilityTrackerPrefs_v1',JSON.stringify({m27:1,fold:{trf:false,rem:false}}));}},D);await p.goto('http://localhost:8780/index.html');await p.waitForTimeout(300);
 const parts=()=>p.evaluate(()=>{const d=JSON.parse(localStorage.getItem('utilityTrackerData_v1')),o={};for(const k of ['monthly','extra','events','info','categories','eventCategories'])o[k]=d[k];return JSON.stringify(o);});
 const tab=async t=>{await p.evaluate(()=>document.activeElement&&document.activeElement.blur());await p.waitForTimeout(150);await p.click('.tab-btn[data-tab="'+t+'"]');await p.waitForTimeout(150);},js=f=>p.evaluate(f),cnt=()=>js(()=>document.getElementById('undoHdrBtn').style.display==='none'?0:+(document.querySelector('#undoHdrBtn b').textContent||1)),toast=()=>js(()=>document.getElementById('undoToast').style.display==='flex'),msg=()=>p.textContent('#undoToastMsg'),close=()=>js(()=>document.getElementById('undoToastClose').click());
 const undo=async()=>{if(!await toast())await js(()=>document.getElementById('undoHdrBtn').click());const m=await msg();await js(()=>document.getElementById('undoToastBtn').click());await p.waitForTimeout(120);return m;};
 const set=(sel,v)=>p.evaluate(([s,v])=>{const e=document.querySelector(s);e.value=v;e.dispatchEvent(new Event('change',{bubbles:true}));},[sel,v]),clk=sel=>p.evaluate(s=>document.querySelector(s).click(),sel);
 const ops=[
 ['расход добавлен',0,async()=>{await tab('extra');await set('#ex_date','2026-12-01');await set('#ex_amount','777');await clk('#addExpenseBtn');}],
 ['расход изменён',1,async()=>{await clk('#extraList [data-id=x1]');await set('#ex_amount','999');await clk('#addExpenseBtn');}],
 ['расход удалён',1,async()=>{await clk('#extraList [data-del=x1]');}],
 ['событие добавлено',0,async()=>{await tab('ref');await p.evaluate(()=>{document.getElementById('ev_date').value='2026-12-02';document.getElementById('ev_type').value='Замена';});await clk('#addEventBtn');}],
 ['событие изменено',1,async()=>{await clk('#eventList [data-id=v1]');await p.evaluate(()=>{document.getElementById('ev_type').value='Ремонт';});await clk('#addEventBtn');}],
 ['событие удалено',1,async()=>{await clk('#eventList [data-del-ev=v1]');}],
 ['категория расходов добавлена',0,async()=>{await p.evaluate(()=>{document.getElementById('newCategoryInput').value='Мебель';});await clk('#addCategoryBtn');}],
 ['категория переименована вместе с записями',1,async()=>{ans='Связь';await clk('[data-cat-edit="Интернет"]');}],
 ['категория удалена',1,async()=>{await clk('#categoryChips [data-cat="Ремонт"]');}],
 ['категория событий добавлена',0,async()=>{await p.evaluate(()=>{document.getElementById('newEventCategoryInput').value='Уборка';});await clk('#addEventCategoryBtn');}],
 ['категория событий переименована',1,async()=>{ans='Приборы';await clk('[data-evcat-edit="Счётчики"]');}],
 ['категория событий удалена',1,async()=>{await clk('#eventCategoryChips [data-evcat="Другое"]');}],
 ['строка «Квартиры» изменена',0,async()=>{await clk('#infoEditBtn');await p.waitForTimeout(100);await set('[data-info-value=a2]','222');}],
 ['название строки изменено',0,async()=>{await set('[data-info-label=a2]','Тел.');}],
 ['строка передвинута',0,async()=>{await clk('[data-info-down=a1]');}],
 ['строка добавлена',0,async()=>{await clk('#addInfoFieldBtn');}],
 ['строка удалена',1,async()=>{await clk('[data-info-del=a3]');}],
 ['ссылка изменена',0,async()=>{await clk('#linkEditBtn');await p.waitForTimeout(100);await set('[data-lid=lnk_el_1] [data-lf=label]','Кабинет');}],
 ['ссылка добавлена',0,async()=>{await clk('#addLinkBtn');}],
 ['ссылка удалена',1,async()=>{await clk('[data-ldel=lnk_el_1]');}],
 ['тариф',0,async()=>{await set('#trf_gas','8');}],['срок',0,async()=>{await set('#rt_gasel1','5');}],
 ['напоминание добавлено',0,async()=>{await clk('#ownAddBtn');await p.evaluate(()=>{document.getElementById('own_text').value='Поверка';document.getElementById('own_date').value='2030-01-01';});await clk('#ownSaveBtn');}],
 ['напоминание изменено',1,async()=>{await clk('#ownList [data-own]');await p.evaluate(()=>{document.getElementById('own_text').value='Поверка газа';});await clk('#ownSaveBtn');}],
 ['напоминание удалено',1,async()=>{await clk('#ownList [data-own]');await clk('#ownDelBtn');}]];
 const states=[await parts()];console.log('1. Каждое действие — один шаг');ok(await cnt()===0,'в начале ↶ скрыта');
 for(let i=0;i<ops.length;i++){const[name,loud,f]=ops[i];await f();await p.waitForTimeout(120);const s=await parts(),t=await toast();ok(s!==states[i]&&await cnt()===i+1&&t===!!loud,name+(loud?' (плашка)':' (тихо)')+(s===states[i]?' НЕ ИЗМЕНИЛОСЬ':'')+' шагов '+await cnt());states.push(s);if(t)await close();}
 console.log('2. Отмена по одному до самого начала');
 for(let i=ops.length-1;i>=0;i--){const m=await undo();const s=await parts();ok(s===states[i],'отменено: '+m.replace('Отменено. Следующий шаг: ','').split(' · шагов')[0]);if(s!==states[i]){console.log(s+'\n'+states[i]);break;}}
 ok(await cnt()===0,'стек пуст');
 console.log('3. Чужие изменения не затираются');await tab('extra');await set('#ex_date','2026-12-03');await set('#ex_amount','50');await clk('#addExpenseBtn');await tab('input');await p.fill('#inputMonth','2026-12');await p.dispatchEvent('#inputMonth','change');await p.fill('#f_gasReading','9');await clk('#saveMonthBtn');
 ok(await cnt()===2,'месяц и расход в одном порядке');await undo();let d=JSON.parse(await parts());ok(!d.monthly['2026-12']&&d.extra.length===3,'сначала отменился месяц');await undo();ok((JSON.parse(await parts())).extra.length===2,'потом расход');
 await tab('extra');await set('#ex_date','2026-12-03');await set('#ex_amount','60');await clk('#addExpenseBtn');await js(()=>document.querySelector('#extraList [data-id]').click());await undo();ok(await p.textContent('#extraFormTitle')==='Новая запись','отменили запись, открытую для правки, — форма закрылась');
 console.log('4. Плашка на 15 секунд');await p.clock.install();await p.reload();await p.clock.runFor(500);await js(()=>document.getElementById('gearBtn').click());await p.evaluate(()=>{const e=document.getElementById('undoSecSel');e.value='15';e.dispatchEvent(new Event('change',{bubbles:true}));});ok(await js(()=>document.getElementById('undoSecSel').value==='15'&&JSON.parse(localStorage.getItem('utilityTrackerPrefs_v1')).undoSec===15),'15 секунд выбирается и сохраняется');
 await js(()=>document.querySelector('#extraList [data-del]')||document.querySelector('.tab-btn[data-tab="extra"]').click());await js(()=>document.querySelector('#extraList [data-del]').click());await p.clock.runFor(14000);ok(await toast(),'через 14 секунд плашка видна');await p.clock.runFor(1500);ok(!await toast()&&await cnt()===1,'через 15 секунд закрылась, шаг ↶ остался');
 ok(!errs.length,'нет ошибок JS '+errs);console.log(fails?'ПРОВАЛЕНО: '+fails:'ВСЕ ПРОВЕРКИ ПРОЙДЕНЫ ('+n+')');await b.close();process.exit(fails?1:0);})();
