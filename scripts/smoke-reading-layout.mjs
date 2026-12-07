#!/usr/bin/env node
/* V2.1 #16: viewport-centered reading, safe directory clearance, and responsive regression. */
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import {fileURLToPath,pathToFileURL} from 'node:url';
import {createRequire} from 'node:module';
const require=createRequire(import.meta.url);
const {chromium}=require(process.env.MBI_PLAYWRIGHT_MODULE||'playwright-core');
const root=path.dirname(path.dirname(fileURLToPath(import.meta.url)));
const url=pathToFileURL(path.join(root,'samples/v2/week-02/02a.html')).href;
const browser=await chromium.launch({headless:true,...(process.env.MBI_BROWSER_EXECUTABLE?{executablePath:process.env.MBI_BROWSER_EXECUTABLE}:{})});
const shots=process.env.MBI_SCREENSHOT_DIR;if(shots)fs.mkdirSync(shots,{recursive:true});
const report={browser:browser.version(),desktop:[],viewports:[],tables:[],limitations:['Chromium only; root font 200%, not comprehensive WCAG certification.']};
const errors=[],external=[],failed=[];
function watch(context,page){
  context.on('request',r=>{if(/^https?:/.test(r.url()))external.push(r.url());});
  context.on('requestfailed',r=>failed.push(r.url()));
  page.on('pageerror',e=>errors.push(e.message));
  page.on('console',m=>{if(m.type()==='error')errors.push(m.text());});
}
const ctx=await browser.newContext({offline:true,viewport:{width:1440,height:900}});
const page=await ctx.newPage();watch(ctx,page);
const toc=page.locator('#lesson-toc'),toggle=page.locator('[data-toc-toggle]');
const probe=page.locator('#verification-redis-probe').locator('..').locator('.table-scroll').first();
const prose=page.locator('#envoy .table-scroll[data-table-kind=prose]').first();
async function settle(){await page.evaluate(()=>new Promise(r=>requestAnimationFrame(()=>requestAnimationFrame(()=>requestAnimationFrame(r)))));}
async function open(width,height=900){
  await page.setViewportSize({width,height});await page.goto('about:blank');await page.goto(url);
  await page.locator('html[data-lesson-ready=true]').waitFor();await settle();
}
async function shot(name){if(shots)await page.screenshot({path:path.join(shots,name+'.png')});}
async function align(selector){await page.locator(selector).first().evaluate(e=>e.scrollIntoView({block:'start',behavior:'auto'}));await settle();}
async function geometry(){
  return page.evaluate(()=>{
    const r=e=>{const b=e.getBoundingClientRect();return {x:b.x,right:b.right,y:b.y,width:b.width,height:b.height};};
    const main=document.querySelector('main'),aside=document.querySelector('.toc'),shell=document.querySelector('.lesson-shell'),nav=aside.querySelector('nav'),items=[...nav.querySelectorAll('a')],first=items[0],navStyle=getComputedStyle(nav),itemStyle=getComputedStyle(first),readings=[...main.querySelectorAll(':scope > .reading,:scope > .lesson-section > .reading')];
    const wideTables=[...main.querySelectorAll('.reading > .table-scroll:has(> table > thead > tr > th:nth-child(5))')].filter(e=>e.getClientRects().length&&!e.closest('details:not([open])'));
    const figures=[...main.querySelectorAll('.reading > .figure')].filter(e=>e.getClientRects().length&&!e.closest('details:not([open])'));
    const headings=[...main.querySelectorAll('h1,h2,h3,h4')].filter(e=>e.getClientRects().length&&!e.closest('details:not([open])'));
    return {width:innerWidth,scrollWidth:document.documentElement.scrollWidth,font:parseFloat(getComputedStyle(document.documentElement).fontSize),
      main:r(main),aside:r(aside),shell:r(shell),shellRight:r(shell).right-parseFloat(getComputedStyle(shell).paddingRight),nav:{gap:parseFloat(navStyle.rowGap),pad:parseFloat(itemStyle.paddingBlockStart),lineHeight:parseFloat(itemStyle.lineHeight),font:parseFloat(itemStyle.fontSize),minHeight:parseFloat(itemStyle.minHeight),decorations:items.map(a=>getComputedStyle(a).textDecorationLine),active:items.filter(a=>a.hasAttribute('aria-current')).map(a=>({underline:getComputedStyle(a).textDecorationLine,border:getComputedStyle(a).borderLeftColor,background:getComputedStyle(a).backgroundColor}))},tocOpen:document.querySelector('#lesson-toc').open,gridGap:parseFloat(getComputedStyle(document.querySelector('.lesson-shell')).columnGap)||0,
      hero:r(document.querySelector('.hero')),reading:readings.map(r),workbench:r(main.querySelector('.workbench')),
      bodyStyle:(()=>{const s=getComputedStyle(main.querySelector('#guide .reading > p'));return {fontSize:parseFloat(s.fontSize),lineHeight:parseFloat(s.lineHeight),gap:parseFloat(s.marginBottom)};})(),
      wideFigures:figures.filter(e=>e.dataset.layout==='wide').map(r),regularFigures:figures.filter(e=>e.dataset.layout!=='wide').map(r),
      figures:figures.map(r),wideTables:wideTables.map(r),headings:headings.map(e=>({title:e.textContent.slice(0,60),width:e.clientWidth,scrollWidth:e.scrollWidth})),
      tocCount:document.querySelectorAll('#lesson-toc nav a').length,semanticHeadings:document.querySelectorAll('h3.mechanism-heading').length,graphHeadings:[...main.querySelectorAll('h3')].filter(e=>/^图 D/.test(e.textContent)).length};
  });
}
function common(g){
  assert(g.scrollWidth<=g.width+1,'whole-page overflow '+JSON.stringify({width:g.width,scroll:g.scrollWidth,font:g.font}));
  assert(g.reading.every(r=>r.width<=48*g.font+1),'48rem reading cap');
  assert(g.workbench.width<=70*g.font+1,'70rem workbench cap');
  assert(Math.abs(g.bodyStyle.lineHeight/g.bodyStyle.fontSize-1.8)<.01&&g.bodyStyle.gap===g.font,'body rhythm');
  assert(g.headings.every(h=>h.scrollWidth<=h.width+1),'heading overflow '+JSON.stringify(g.headings.filter(h=>h.scrollWidth>h.width+1)));
  assert.equal(g.tocCount,8,'primary teaching chapter count');
}
const closeTo=(a,b,what,eps=1.1)=>assert(Math.abs(a-b)<=eps,what+' '+a+' vs '+b);
function desktop(g){
  common(g);
  closeTo(g.aside.width,14.5*g.font,'directory width');
  assert(g.main.width<=70*g.font+1);
  assert(g.main.x-g.aside.right>=2.5*g.font-1,'directory clearance ≥40px');
  const center=g.width/2;
  closeTo(g.main.x+g.main.width/2,center,'main centered on viewport, not remainder');
  closeTo(g.main.width,Math.min(70*g.font,g.width-2*(2+14.5+2.5)*g.font),'main adapts to symmetric safety reserve');
  for(const x of [...g.reading,g.workbench,...g.figures,...g.wideTables])closeTo(x.x+x.width/2,center,'shared center axis');
  assert(g.hero.x-g.aside.right>=2.5*g.font-1,'comfortable reading gap');
  if(g.main.width>g.hero.width+20){assert(g.wideTables.some(t=>t.width>g.hero.width+20),'wide table expands symmetrically');assert(g.wideFigures.some(t=>t.width>g.hero.width+20),'complex figure expands symmetrically');}
  assert(g.wideFigures.length===2,'explicit complex figures');
  for(const t of [...g.wideTables,...g.figures])assert(t.x>=g.main.x-1&&t.right<=g.main.right+1);
  for(const t of g.regularFigures)assert(t.width<=g.hero.width+1,'ordinary figure reading width');
  assert(g.nav.gap===4&&g.nav.pad===8&&g.nav.lineHeight===22&&g.nav.font===14&&g.nav.minHeight===38,'relaxed directory rhythm');
  assert(g.nav.decorations.every(d=>d==='none')&&g.nav.active.length===1&&g.nav.active[0].underline==='none'&&g.nav.active[0].border!=='rgba(0, 0, 0, 0)'&&g.nav.active[0].background!=='rgba(0, 0, 0, 0)','TOC selection without underline');
}
function centered(g){
  common(g);
  const center=g.width/2;
  closeTo(g.main.x+g.main.width/2,center,'viewport-centered main');
  for(const r of [...g.reading,g.workbench,...g.figures,...g.wideTables])closeTo(r.x+r.width/2,center,'centered reading/workbench');
  for(const x of [...g.wideTables,...g.figures])assert(x.x>=g.main.x-1&&x.right<=g.main.right+1);
}
async function workbenchGeometry(){
  return page.locator('[data-workbench]').first().evaluate(root=>{
    const layout=root.querySelector('.workbench-layout'),controls=root.querySelector('.workbench-controls'),stage=root.querySelector('.workbench-stage'),evidence=root.querySelector('.workbench-evidence');
    const l=layout.getBoundingClientRect(),c=controls.getBoundingClientRect(),s=stage.getBoundingClientRect(),e=evidence.getBoundingClientRect();
    return {width:l.width,controlsBottom:c.bottom,stageTop:s.top,stageBottom:s.bottom,evidenceTop:e.top,dual:Math.abs(s.top-e.top)<=1,
      naturalHeight:[stage,evidence].every(node=>{const style=getComputedStyle(node);return style.maxHeight==='none'&&!['hidden','clip'].includes(style.overflowY);}),
      stepControls:controls.querySelectorAll('[data-action="prev"],[data-action="next"],[data-action="play"],[data-action="reset"]').length,
      allStepControls:root.querySelectorAll('[data-action="prev"],[data-action="next"],[data-action="play"],[data-action="reset"]').length,
      targets:[...root.querySelectorAll('button,select,summary')].filter(e=>e.getClientRects().length).map(e=>{const r=e.getBoundingClientRect();return {label:e.textContent.trim().slice(0,40)||e.getAttribute('aria-label'),width:r.width,height:r.height};})};
  });
}
function checkWorkbench(w,font){
  assert(w.stepControls===4&&w.allStepControls===4,'exactly one four-button step control set');
  assert(w.controlsBottom<=w.stageTop+1,'controls precede the current canvas '+JSON.stringify(w));
  assert(w.naturalHeight,'snapshot content is not clipped by fixed height');
  assert(w.targets.length>=8&&w.targets.every(t=>t.width>=44&&t.height>=44),'visible workbench targets must be at least 44px '+JSON.stringify(w.targets));
  if(w.width>=56*font-1)assert(w.dual,'wide enough workbench uses two columns '+JSON.stringify(w));
  else assert(!w.dual&&w.evidenceTop>=w.stageBottom-1,'narrow workbench stacks snapshot after canvas '+JSON.stringify(w));
}
async function tableGeometry(locator){
 return locator.evaluate(e=>{
   const t=e.querySelector('table'),headers=[...t.querySelectorAll('thead th')],row=t.querySelector('tbody tr'),cells=[...row.querySelectorAll('td')];
   const cell=cells[4]||cells[0],range=document.createRange();range.selectNodeContents(cell);
   const rects=[...range.getClientRects()].filter(x=>x.width&&x.height);
   return {width:e.clientWidth,scrollWidth:e.scrollWidth,tableWidth:t.getBoundingClientRect().width,minHeader:Math.min(...headers.map(h=>h.getBoundingClientRect().width)),
     colCount:headers.length,headerWidths:headers.map(h=>h.getBoundingClientRect().width),sample:cell.textContent.trim(),lines:new Set(rects.map(r=>Math.round(r.top))).size,
     name:e.getAttribute('aria-label'),role:e.getAttribute('role'),tabIndex:e.tabIndex,hint:getComputedStyle(e,'::before').content};
 });
}
async function keyboardScroll(locator){
  await locator.evaluate(e=>{e.scrollIntoView({block:'start',behavior:'auto'});e.scrollLeft=0;});await settle();
  await locator.evaluate(e=>e.focus({preventScroll:true}));await page.keyboard.press('ArrowRight');
  await page.waitForFunction(()=>document.activeElement.scrollLeft>0,null,{timeout:5000});
  const m=await locator.evaluate(e=>{const s=getComputedStyle(e),r=e.getBoundingClientRect(),header=document.documentElement.dataset.navSticky==='true'?document.querySelector('.topbar').getBoundingClientRect().bottom:0;
    return {scroll:e.scrollLeft,focus:e.matches(':focus-visible'),outline:s.outlineWidth,top:r.top,left:r.left,right:r.right,header,bodyScroll:document.documentElement.scrollWidth,viewport:innerWidth,scrollX};
  });
  assert(m.focus&&parseFloat(m.outline)>=2&&m.left>=5&&m.right<=m.viewport-5&&m.top>=m.header-1,'keyboard focus visible '+JSON.stringify(m));
  assert(m.bodyScroll<=m.viewport+1&&m.scrollX===0);
  return m;
}
try{
  for(const width of [1200,1280,1440,1600,1920,2560]){
    await open(width);
    let g=await geometry();desktop(g);
    const wb=await workbenchGeometry();checkWorkbench(wb,g.font);
    const current=toc.locator('nav a[aria-current=location]');await current.hover();assert.equal(await current.evaluate(e=>getComputedStyle(e).textDecorationLine),'none','hovered current directory item has no underline');await page.mouse.move(width-5,450);
    assert(g.semanticHeadings>=9&&g.graphHeadings>=5,'existing lead labels and graph titles are real H3');
    await page.locator('#lesson-handout summary').click();await settle();
    const h=await page.locator('.handout-article').evaluate(e=>{const a=e.getBoundingClientRect(),w=e.closest('.reading').getBoundingClientRect();return {width:a.width,inset:a.left-w.left,center:a.left+a.width/2,outerCenter:w.left+w.width/2};});
    assert(h.width<=40*g.font+1&&h.inset>=0,'handout width/inset '+JSON.stringify(h));closeTo(h.center,g.width/2,'handout article viewport center');closeTo(h.outerCenter,g.width/2,'handout fold viewport center');
    await page.locator('#lesson-handout summary').click();
    report.desktop.push({width,aside:g.aside.width,gap:g.main.x-g.aside.right,mainX:g.main.x,mainCenter:g.main.x+g.main.width/2,readingX:g.hero.x,readingWidth:g.hero.width,workbenchX:g.workbench.x,workbenchWidth:g.workbench.width,workbenchColumns:wb.dual?2:1,workbenchControlsAboveCanvas:wb.controlsBottom<=wb.stageTop+1,controlTargets:wb.targets,wideTables:g.wideTables,wideFigures:g.wideFigures,handout:h,readingGap:g.hero.x-g.aside.right,nav:g.nav,bodyStyle:g.bodyStyle});
    if(width===1440){await align('#envoy');await shot('desktop-mechanism');await align('[data-mechanism-figure=d4]');await shot('desktop-wide-figure');await align('#verification-redis-probe');await shot('desktop-wide-table');await align('[data-workbench]');await shot('desktop-workbench');}
    if(width===1920||width===2560){await align('#envoy');await shot('desktop-'+width);}
    await toc.locator('summary').click();await settle();g=await geometry();assert(!g.tocOpen);centered(g);const collapsedWb=await workbenchGeometry();checkWorkbench(collapsedWb,g.font);report.desktop.at(-1).collapsed={readingWidth:g.hero.width,mainCenter:g.main.x+g.main.width/2,workbenchColumns:collapsedWb.dual?2:1};
    if(width===1440){await align('.workbench-controls');await shot('desktop-workbench-dual');await align('#envoy');await shot('desktop-collapsed');}
    if(width===1920||width===2560){await align('#envoy');await shot('desktop-'+width+'-collapsed');}
    await toggle.click();await settle();desktop(await geometry());
  }
  for(const width of [1199,768,767,390,320]){
    await open(width,width<768?844:900);
    let g=await geometry();assert(!g.tocOpen);centered(g);
    const wb=await workbenchGeometry();checkWorkbench(wb,g.font);
    if(width===390){await align('.workbench-controls');await shot('mobile-workbench-controls');}
    // Large evidence/prose tables are readable inside their own scrollport.
    const p=await tableGeometry(probe),t=await tableGeometry(prose);
    assert(p.colCount===9&&p.minHeader>=6*g.font-1&&p.lines===1,'numeric cell squeezed '+JSON.stringify(p));
    assert(t.minHeader>=10*g.font-1,'prose columns too narrow '+JSON.stringify(t));
    assert(p.name&&p.role==='region'&&p.tabIndex===0&&p.hint.includes('横向滚动'));
    if(width<=390){
      assert(p.scrollWidth>p.width&&t.scrollWidth>t.width,'narrow table must scroll locally');
      await probe.evaluate(e=>{e.scrollIntoView({block:'start',behavior:'auto'});e.scrollTo({left:0,behavior:'instant'});});
      await settle();
      assert.equal(await probe.evaluate(e=>e.scrollLeft),0,'left edge initially visible');
      if(width===390)await shot('mobile-evidence-table');
      await probe.evaluate(e=>e.scrollTo({left:e.scrollWidth,behavior:'instant'}));
      await settle();
      assert(await probe.evaluate(e=>Math.abs(e.scrollLeft-(e.scrollWidth-e.clientWidth))<=1),'right edge reachable');
      if(width===390)await shot('mobile-evidence-table-right');
      const key=await keyboardScroll(probe);
      await keyboardScroll(prose);
      report.tables.push({width,numeric:p,prose:t,keyboard:key});
    }
    report.viewports.push({width,scrollWidth:g.scrollWidth,reading:g.hero.width,workbench:g.workbench.width,workbenchColumns:wb.dual?2:1,workbenchControlsAboveCanvas:wb.controlsBottom<=wb.stageTop+1,controlTargets:wb.targets});
  }
  await open(320,720);await page.evaluate(()=>document.documentElement.style.fontSize='200%');await settle();
  let g=await geometry();common(g);assert.equal(g.font,32);
  checkWorkbench(await workbenchGeometry(),g.font);await align('.workbench-controls');await shot('workbench-font-200');
  const p=await tableGeometry(probe);assert(p.scrollWidth>p.width&&p.minHeader>=192-1&&p.lines===1);
  await keyboardScroll(probe);await probe.evaluate(e=>{e.scrollLeft=0;});await settle();await shot('font-200-evidence');
  // Code remains scrollable and named in the existing disclosures without
  // altering the original prose, evidence, or model.
  const pre=page.locator('main pre').first();
  assert(await pre.count()>0,'expected code/command sample');
  await pre.evaluate(e=>{for(let p=e.parentElement;p;p=p.parentElement)if(p.tagName==='DETAILS')p.open=true;});
  await settle();
  const code=await pre.evaluate(e=>({width:e.clientWidth,scrollWidth:e.scrollWidth,name:e.getAttribute('aria-label'),tabIndex:e.tabIndex}));
  assert(code.name&&code.tabIndex===0&&code.scrollWidth>code.width,'named local code scroll '+JSON.stringify(code));
  await keyboardScroll(pre);common(await geometry());
  report.zoom={width:320,rootFont:32,table:p,code};
  // No-JS fallback uses the same semantic source, local table and visible hint.
  const noJS=await browser.newContext({offline:true,javaScriptEnabled:false,viewport:{width:390,height:844}});
  const np=await noJS.newPage();watch(noJS,np);await np.goto(url+'#verification-redis-probe');
  const local=np.locator('#verification-redis-probe').locator('..').locator('.table-scroll').first();
  const ng=await tableGeometry(local);assert(ng.scrollWidth>ng.width&&ng.tabIndex===0&&ng.lines===1);
  await noJS.close();
  assert.deepEqual(errors,[],'runtime/console errors');assert.deepEqual(external,[],'external requests');assert.deepEqual(failed,[],'failed resources');
  console.log('READING LAYOUT REAL BROWSER PASS',JSON.stringify(report));
  if(shots)fs.writeFileSync(path.join(shots,'reading-layout-check.json'),JSON.stringify(report,null,2)+'\n');
}catch(e){if(shots){await shot('reading-layout-failure').catch(()=>{});fs.writeFileSync(path.join(shots,'reading-layout-failure.json'),JSON.stringify({message:String(e),geometry:await geometry().catch(()=>null),report},null,2));}throw e;}finally{await browser.close();}
