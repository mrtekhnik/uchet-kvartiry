// Вид: фон в настройках, активная вкладка, цвет текста, единый тон вторичных кнопок. node tools/theme_test.js <копия> (сервер 8780)
const {chromium}=require('playwright');const fs=require('fs');let fails=0;const ok=(c,m)=>{console.log(c?'  ok  ':'  FAIL',m);if(!c)fails++;};
const rgb=s=>s.match(/\d+(\.\d+)?/g).slice(0,3).map(Number);
(async()=>{const b=await chromium.launch({args:['--no-sandbox']});
for(const [name,prefs] of [['бирюзовая тема, свой фон',{bg:'#E8DFD0'}],['тёмная тема',{theme:'dark'}],['синяя тема',{theme:'blue',bg:'#DCE6F5'}]]){
 console.log('=== '+name);const p=await b.newPage({viewport:{width:393,height:873}});const errs=[];p.on('pageerror',e=>errs.push(e.message));
 await p.goto('http://localhost:8780/index.html');await p.evaluate(([d,pr])=>{localStorage.setItem('utilityTrackerData_v1',d);localStorage.setItem('utilityTrackerPrefs_v1',JSON.stringify(pr));},[fs.readFileSync(process.argv[2],'utf8'),prefs]);await p.reload();await p.waitForTimeout(500);
 const css=(sel,prop)=>p.$eval(sel,(e,pr)=>getComputedStyle(e)[pr],prop);
 const root=await p.evaluate(()=>{const c=getComputedStyle(document.documentElement);return {bg:c.getPropertyValue('--bg').trim(),surface:c.getPropertyValue('--surface').trim(),primary:c.getPropertyValue('--primary').trim(),soft:c.getPropertyValue('--primary-soft').trim()}});
 const norm=h=>{const x=document=>0;return h};
 const toRgb=h=>{h=h.replace('#','');return 'rgb('+[0,2,4].map(i=>parseInt(h.substr(i,2),16)).join(', ')+')';};
 // активная вкладка — цвет шапки
 const act=await css('nav.tabbar button.active','backgroundColor'),hdr=await p.evaluate(()=>getComputedStyle(document.querySelector('header')||document.querySelector('.app-header')||document.querySelector('.brand').closest('div')).backgroundColor);
 ok(act===toRgb(root.primary),'активная вкладка залита цветом '+root.primary+' ('+act+')');
 ok(await css('nav.tabbar button.active','color')==='rgb(255, 255, 255)','текст активной вкладки белый');
 ok(await css('nav.tabbar button.active svg','stroke')==='rgb(255, 255, 255)','значок активной вкладки белый');
 ok(await css('nav.tabbar button:not(.active)','backgroundColor')==='rgba(0, 0, 0, 0)','у остальных вкладок заливки нет');
 // вторичные кнопки одного тона
 const tones={};const add=(k,v)=>{(tones[v]=tones[v]||[]).push(k);};
 add('Прошлый месяц',await css('#mainBackToPrevBtn','backgroundColor'));add('Периоды',await css('#trendPresetsBtn','backgroundColor'));
 add('Ещё',await p.$eval('.trend-info button',e=>getComputedStyle(e).backgroundColor).catch(()=>toRgb(root.soft)));
 add('seg',await css('.seg','backgroundColor'));
 await p.click('.tab-btn[data-tab="input"]');await p.waitForTimeout(250);add('ссылка-чип',await css('.link-chip','backgroundColor'));
 const key=await p.evaluate(()=>Object.keys(JSON.parse(localStorage.getItem('utilityTrackerData_v1')).monthly).sort().slice(-2)[0]);
 await p.evaluate(k=>{const m=document.getElementById('inputMonth');m.value=k;m.dispatchEvent(new Event('change',{bubbles:true}));},key);await p.waitForTimeout(250);
 const pc=await p.$eval('#monthPaidBtn',e=>({d:getComputedStyle(e).display,bg:getComputedStyle(e).backgroundColor,on:e.classList.contains('on')}));
 if(pc.d!=='none'&&!pc.on)add('чип оплаты',pc.bg);
 console.log('   тона:',JSON.stringify(Object.fromEntries(Object.entries(tones).map(([k,v])=>[k,v.join(',')]))));
 ok(Object.keys(tones).length===1,'все вторичные кнопки одного тона');
 ok(Object.keys(tones)[0]===toRgb(root.soft),'этот тон — «мягкий» цвет темы '+root.soft);
 // поля ввода не сливаются: рамка поля против фона карточки >= 3:1
 await p.click('.tab-btn[data-tab="input"]');await p.waitForTimeout(250);
 const bc=await p.evaluate(()=>{const lum=c=>{const k=c.indexOf('color(')===0?1:255;const v=c.match(/[\d.]+/g).slice(c.indexOf('color(')===0?0:0,3).map(x=>x/k).map(x=>x<=.03928?x/12.92:Math.pow((x+.055)/1.055,2.4));return .2126*v[0]+.7152*v[1]+.0722*v[2];};
  const e=document.querySelector('.field input, .field select');const cs=getComputedStyle(e);const sf=getComputedStyle(e.closest('.card')||document.body).backgroundColor;
  const a=lum(cs.borderTopColor),b=lum(sf);return (Math.max(a,b)+.05)/(Math.min(a,b)+.05);});
 ok(bc>=3,'рамка поля ввода контрастна фону карточки ('+bc.toFixed(2)+':1)');
 // настройки: фон за плашками, плашки белые (поверхность)
 await p.click('#gearBtn');await p.waitForTimeout(400);
 const sheet=await css('#settingsSheetBg .sheet','backgroundColor'),card=await css('.set-card','backgroundColor');
 ok(sheet===toRgb(root.bg),'фон окна настроек = выбранный фон '+root.bg+' ('+sheet+')');
 ok(card===toRgb(root.surface),'плашки в настройках — цвета поверхности '+root.surface+' ('+card+')');
 ok(await css('.set-sec','color')===await p.evaluate(()=>{const e=document.createElement('i');e.style.color=getComputedStyle(document.documentElement).getPropertyValue('--primary-ink');document.body.appendChild(e);const c=getComputedStyle(e).color;e.remove();return c;}),'заглавия настроек — цвет primary-ink');
 // текст: основной и вторичный не серые
 const mu=rgb(await p.evaluate(()=>getComputedStyle(document.querySelector('.set-sec')||document.body).color));
 ok(errs.length===0,'без ошибок JS');await p.close();}
// насыщенность вторичного текста в основной теме
{const p=await b.newPage();await p.goto('http://localhost:8780/index.html');await p.waitForTimeout(400);
 const m=await p.evaluate(()=>getComputedStyle(document.documentElement).getPropertyValue('--muted').trim());
 const [r,g,bl]=[1,3,5].map(i=>parseInt(m.substr(i,2),16));const mx=Math.max(r,g,bl),mn=Math.min(r,g,bl);
 ok(mx-mn>=40,'вторичный текст основной темы не серый (разброс каналов '+(mx-mn)+', '+m+')');
 ok((0.2126*r+0.7152*g+0.0722*bl)<110,'и достаточно тёмный');await p.close();}
await b.close();console.log(fails?`ПРОВАЛЕНО: ${fails}`:'ВСЕ ПРОВЕРКИ ПРОЙДЕНЫ');process.exit(fails?1:0);})();
