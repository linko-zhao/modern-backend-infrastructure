#!/usr/bin/env node
/* Real Chromium, no network. Exercise long-document navigation, not a DOM mock. */
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import {fileURLToPath,pathToFileURL} from 'node:url';
import {createRequire} from 'node:module';
const require=createRequire(import.meta.url);
const {chromium}=require(process.env.MBI_PLAYWRIGHT_MODULE||'playwright-core');
const root=path.dirname(path.dirname(fileURLToPath(import.meta.url)));
const url=pathToFileURL(path.join(root,'samples/v2/week-02/02a.html')).href;
const launch={headless:true};
if(process.env.MBI_BROWSER_EXECUTABLE)launch.executablePath=process.env.MBI_BROWSER_EXECUTABLE;
const browser=await chromium.launch(launch);
const shotDir=process.env.MBI_SCREENSHOT_DIR;
if(shotDir)fs.mkdirSync(shotDir,{recursive:true});
const report={browser:browser.version(),targets:[],viewports:[],history:{},keyboard:{},limitations:['Chromium only; no complete WCAG certification.']};
const errors=[],external=[],failed=[];
const ctx=await browser.newContext({offline:true,viewport:{width:1440,height:900}});
function watch(context,page){
  context.on('request',r=>{if(/^https?:/.test(r.url()))external.push(r.url());});
  context.on('requestfailed',r=>failed.push([r.url(),r.failure()?.errorText]));
  page.on('pageerror',e=>errors.push(e.message));
  page.on('console',m=>{if(m.type()==='error')errors.push(m.text());});
}
const page=await ctx.newPage();watch(ctx,page);
const toc=page.locator('#lesson-toc'),toggle=page.locator('[data-toc-toggle]');
const link=id=>toc.locator('nav a[href="#'+id+'"]');
async function settle(){
  await page.evaluate(()=>new Promise(r=>requestAnimationFrame(()=>requestAnimationFrame(()=>requestAnimationFrame(r)))));
}
async function open(hash=''){
  await page.goto('about:blank');await page.goto(url+hash);await page.locator('html[data-lesson-ready=true]').waitFor();await settle();
}
async function current(id){
  await page.waitForFunction(id=>{
    const a=document.querySelectorAll('#lesson-toc nav a[aria-current="location"]');
    return a.length===1&&a[0].hash==='#'+id;
  },id,{timeout:5000});
}
async function geom(){
  return page.evaluate(()=>{
    const header=document.querySelector('.topbar'),aside=document.querySelector('.toc');
    const cur=document.querySelector('#lesson-toc nav a[aria-current="location"]');
    const as=aside.getBoundingClientRect(),a=cur?.getBoundingClientRect(),h=header.getBoundingClientRect();
    return {width:innerWidth,height:innerHeight,scroll:scrollY,scrollWidth:document.documentElement.scrollWidth,
      sticky:document.documentElement.dataset.navSticky==='true',headerTop:h.top,headerBottom:h.bottom,
      tocOpen:document.querySelector('#lesson-toc').open,tocTop:as.top,tocBottom:as.bottom,tocHeight:as.height,
      tocScroll:aside.scrollTop,tocOverflow:aside.scrollHeight>aside.clientHeight+1,
      current:cur?.hash.slice(1),currentTop:a?.top,currentBottom:a?.bottom,history:history.length,hash:location.hash};
  });
}
async function assertAnchor(id,parent=id){
  await current(parent);
  const m=await page.evaluate(id=>{
    const node=document.getElementById(id),r=node.getBoundingClientRect();
    const active=document.activeElement;
    return {top:r.top,bottom:r.bottom,visibleBottom:innerHeight,headerBottom:document.documentElement.dataset.navSticky==='true'?document.querySelector('.topbar').getBoundingClientRect().bottom:0,
      focus:active===node||node.contains(active),hash:location.hash};
  },id);
  assert(m.top>=m.headerBottom-2&&m.top<m.visibleBottom,'anchor unobscured '+id+' '+JSON.stringify(m));
  assert.equal(m.hash,'#'+id,'URL fragment '+id);
  return m;
}
async function assertAside(){
  const m=await geom();
  assert(m.sticky&&m.tocOpen&&m.headerTop>=-1&&m.headerTop<=1,'desktop header '+JSON.stringify(m));
  assert(m.tocTop>=m.headerBottom-1&&m.tocBottom<=m.height+1,'bounded sticky TOC '+JSON.stringify(m));
  assert(m.currentTop>=m.tocTop-1&&m.currentBottom<=m.tocBottom+1,'current entry visible '+JSON.stringify(m));
  return m;
}
async function scrollToId(id,parent=id){
  await page.evaluate(id=>{
    const n=document.getElementById(id),h=document.querySelector('.topbar').getBoundingClientRect().height;
    window.scrollTo(0,Math.max(0,scrollY+n.getBoundingClientRect().top-h-10));
  },id);
  await settle();await current(parent);
}
async function screenshot(name){if(shotDir)await page.screenshot({path:path.join(shotDir,name+'.png')});}
try{
  await open();
  const ids=await toc.locator('nav a').evaluateAll(a=>a.map(x=>x.hash.slice(1)));
  const hero=await page.locator('.hero').innerText(),header=await page.locator('.topbar').innerText();
  assert.match(hero,/02A · A \/ 认识问题/);assert.match(hero,/CPU 还没满，为什么 p99 先失控？/);
  for(const label of ['V2 预览 · 非正式课件','第一阶段 · 请求路径、排队与反压','约 50–65 分钟','K02 排队与饱和','Envoy、Redis / Valkey'])assert(hero.includes(label),label);
  assert(!/预览|阶段|理解验收|当前章节|认识问题/.test(header));
  assert.deepEqual(await page.locator('.topbar a').allTextContents(),['课程目录','本课讲义']);
  assert.equal(await page.locator('.footer-nav').count(),0);
  assert(await toggle.isHidden());
  await screenshot('desktop-header-hero');
  assert.deepEqual(ids,['guide','system','envoy','cache','queue','experiment','verification','review']);
  assert.equal(ids.length,new Set(ids).size);
  assert.deepEqual(await toc.locator('nav a').allTextContents(),['课程导读','系统定位','连接池机制','网络与命令执行','容量与尾延迟','机制工作台','工程证据与取舍','理解验收']);
  assert.equal(await toc.evaluate(e=>e.open),true);
  const initialHistory=(await geom()).history;
  // Traverse ALL H2, opt-in H3 and independent reading anchor.
  for(const id of ids){
    await link(id).click();await settle();
    const m=await assertAnchor(id);
    assert(m.focus,'focus target '+id);
    report.targets.push({id,top:m.top,headerBottom:m.headerBottom,focus:m.focus});
  }
  assert.equal((await geom()).history,initialHistory+ids.length);
  await page.locator('.topbar a[href="#lesson-handout"]').click();await settle();
  assert.equal(await page.locator('#lesson-handout').evaluate(e=>e.open),true);
  await current('review');
  await page.locator('#lesson-handout summary').focus();await page.keyboard.press('Enter');
  assert.equal(await page.locator('#lesson-handout').evaluate(e=>e.open),false);
  // Two transitions and actual native history traversal.
  await link('envoy').click();await assertAnchor('envoy');
  await page.evaluate(()=>location.hash='verification-redis-probe');await settle();await assertAnchor('verification-redis-probe','verification');
  const historyBefore=(await geom()).history;
  await page.evaluate(()=>history.back());await page.waitForFunction(()=>location.hash==='#envoy');await settle();await assertAnchor('envoy');
  await page.evaluate(()=>history.forward());await page.waitForFunction(()=>location.hash==='#verification-redis-probe');await settle();await assertAnchor('verification-redis-probe','verification');
  // Normal scrolling must not rewrite hash/history or scroll the body when revealing the current link.
  await page.mouse.move(1100,500);
  for(const id of ['guide','system','envoy','cache','queue','experiment','verification','verification-valkey-case','review','cache']){
    await scrollToId(id,id==='verification-valkey-case'?'verification':id);await assertAside();
    assert.equal((await geom()).history,historyBefore);
    assert.equal((await geom()).hash,'#verification-redis-probe');
  }
  await page.evaluate(()=>window.scrollTo(0,document.documentElement.scrollHeight));await settle();await current('review');await assertAside();
  console.log('All anchors, browser history and document bottom passed');
  report.history={entries:historyBefore,hashPreserved:true,backForward:true,reverseScroll:true,bottom:true};
  for(const [id,parent] of [['guide-learning-path','guide'],['redis','cache'],['valkey','cache'],['verification-redis-probe','verification'],['verification-valkey-case','verification']]){
    await open('#'+id);await assertAnchor(id,parent);
  }
  // Fresh deep-link plus explicit directory collapse/reopen while reading.
  await open('#verification-valkey-case');await assertAnchor('verification-valkey-case','verification');await assertAside();
  await screenshot('desktop-deep-link');
  await toc.locator('summary').click();await settle();assert.equal(await toc.evaluate(e=>e.open),false);
  assert.equal(await toggle.getAttribute('aria-expanded'),'false');
  await toggle.click();await settle();assert.equal(await toc.evaluate(e=>e.open),true);assert(await toggle.isHidden());await assertAside();
  await scrollToId('queue');await screenshot('desktop-reading-middle');
  // A genuinely overflowing directory scrolls locally and reveals the current
  // item without moving the document or stealing focus.
  await page.setViewportSize({width:1440,height:500});await open('#review');await assertAnchor('review');await assertAside();
  let longDirectory=await geom();assert(longDirectory.tocOverflow,'short desktop must overflow the directory');
  const documentY=longDirectory.scroll;
  await page.locator('.toc').evaluate(e=>{e.scrollTop=0;});await settle();
  assert.equal((await geom()).scroll,documentY,'directory-only scrolling must not move the document');
  await scrollToId('review');longDirectory=await geom();assertAside();assert(longDirectory.tocScroll>0,'current final chapter revealed inside directory');
  report.longDirectory=longDirectory;
  // Cross breakpoints without reloading or replacing the hash. The target and
  // its single parent highlight must survive actual layout/viewport changes.
  await page.setViewportSize({width:1440,height:900});await open('#redis');
  const resizeHistory=(await geom()).history;
  for(const width of [1199,768,767,390,320,1440]){
    await page.setViewportSize({width,height:width<768?844:900});await settle();
    await assertAnchor('redis','cache');const m=await geom();
    assert.equal(m.history,resizeHistory);assert.equal(m.hash,'#redis');assert(m.scrollWidth<=width+1,'live resize overflow '+JSON.stringify(m));
    report.liveResize=(report.liveResize||[]).concat({width,current:m.current,hash:m.hash,history:m.history,scrollWidth:m.scrollWidth});
  }
  await page.evaluate(()=>{scrollTo(0,0);scrollTo(0,document.documentElement.scrollHeight);const n=document.getElementById('experiment');scrollTo(0,scrollY+n.getBoundingClientRect().top-70);});
  await settle();await current('experiment');assert.equal((await geom()).history,resizeHistory);report.fastScroll={current:'experiment',hash:(await geom()).hash,history:resizeHistory};
  await page.setViewportSize({width:1600,height:900});await settle();await current('experiment');
  assert.equal((await geom()).hash,'#redis','ordinary scrolling keeps the original hash');
  report.fastScroll.staleHashResize={current:(await geom()).current,hash:(await geom()).hash,history:(await geom()).history};
  // Test all breakpoint-adjacent viewports; on smaller widths topbar opens same list from mid-document.
  for(const width of [1600,1440,1200,1199,768,767,390,320]){
    await page.setViewportSize({width,height:width<768?844:900});await open();
    const headerGeometry=await page.locator('.topbar').evaluate(e=>{
      const r=e.getBoundingClientRect(),s=getComputedStyle(e);
      const items=[...e.querySelectorAll('a,button,.lesson-code')].filter(x=>x.getClientRects().length).map(x=>{const b=x.getBoundingClientRect();return {text:x.textContent.trim(),left:b.left,right:b.right,top:b.top,bottom:b.bottom,height:b.height,scrollWidth:x.scrollWidth,clientWidth:x.clientWidth};});
      return {height:r.height,border:s.borderBottomWidth,shadow:s.boxShadow,background:s.backgroundColor,items,viewport:innerWidth};
    });
    assert.equal(headerGeometry.border,'1px');assert.equal(headerGeometry.shadow,'none');assert.equal(headerGeometry.background,'rgb(255, 255, 255)');
    if(width>=1200)assert(headerGeometry.height>=52&&headerGeometry.height<=56,JSON.stringify(headerGeometry));
    assert(headerGeometry.items.every(x=>x.left>=0&&x.right<=width+1&&x.top>=0&&x.bottom<=headerGeometry.height&&x.scrollWidth<=x.clientWidth+1),JSON.stringify(headerGeometry));
    assert(headerGeometry.items.filter(x=>x.text!=='02A').every(x=>x.height>=44),'touch target');
    for(const [i,a] of headerGeometry.items.entries())for(const b of headerGeometry.items.slice(i+1))assert(a.right<=b.left+1||b.right<=a.left+1||a.bottom<=b.top+1||b.bottom<=a.top+1,'header overlap');
    if(width===390||width===320)await screenshot('header-hero-'+width);
    await scrollToId('redis','cache');
    let m=await geom();
    assert(m.scrollWidth<=width+1,'page overflow '+JSON.stringify(m));
    if(width>=1200)await assertAside();
    else {
      assert(!m.tocOpen&&m.headerTop>=-1&&m.headerTop<=1&&m.sticky,'compact navigation '+JSON.stringify(m));
      const y=m.scroll;
      await toggle.click();await settle();
      m=await geom();
      assert(m.tocOpen&&m.tocTop>=m.headerBottom-1&&m.tocBottom<=m.height+1,'compact TOC bounded '+JSON.stringify(m));
      assert(Math.abs(m.scroll-y)<=2,'opening menu must not jump document '+JSON.stringify({before:y,after:m.scroll}));
      assert(m.currentTop>=m.tocTop-1&&m.currentBottom<=m.tocBottom+1,'current item visible on open');
      if(width===390)await screenshot('mobile-directory-open');
      await link('verification').click();await settle();
      const anchor=await assertAnchor('verification');
      assert(anchor.focus&&!(await toc.evaluate(e=>e.open)),'compact selection focuses and closes');
      if(width===390)await screenshot('mobile-anchor');
      await toggle.focus();await page.keyboard.press('Space');await settle();
      await page.keyboard.press('Escape');await settle();assert(!(await toc.evaluate(e=>e.open))&&await toggle.evaluate(e=>e===document.activeElement));
    }
    if(!await toc.evaluate(e=>e.open)){await toggle.click();await settle();}
    const density=await toc.locator('nav a').first().evaluate(e=>{
      const s=getComputedStyle(e),nav=getComputedStyle(e.parentElement);const original=e.textContent;
      const initial=e.getBoundingClientRect().height;
      e.textContent='用于检查长标题自然换行且不会裁切的一级教学章节测试名称'.repeat(6);
      const wrapped=e.getBoundingClientRect().height;
      const result={font:s.fontSize,line:s.lineHeight,min:s.minHeight,gap:nav.rowGap,pad:s.paddingInlineStart,radius:s.borderRadius,initial,wrapped,overflow:e.scrollWidth>e.clientWidth+1};
      e.textContent=original;return result;
    });
    assert.equal(density.font,'14px');assert.equal(density.line,'22px');assert.equal(density.min,width>=1200?'38px':'44px');
    assert.equal(density.gap,'4px');assert.equal(density.pad,'12px');assert.equal(density.radius,'6px');
    assert(density.initial>=Number.parseFloat(density.min)&&density.wrapped>density.initial&&!density.overflow,JSON.stringify(density));
    report.viewports.push({width,height:m.height,sticky:m.sticky,topbarBottom:m.headerBottom,tocOverflow:m.tocOverflow,density,headerGeometry});
    console.log('Viewport navigation passed',width);
  }
  // 200% root size, 320px and short screen degradation; no unreachable or clipped controls.
  await page.setViewportSize({width:320,height:720});await open();
  await page.evaluate(()=>document.documentElement.style.fontSize='200%');await settle();
  let m=await geom();assert(m.scrollWidth<=320+1,'200% overflow '+JSON.stringify(m));assert(!m.sticky,'200% large header must release sticky');
  await page.evaluate(()=>scrollTo(0,0));await settle();await toggle.click();await settle();
  assert(await toc.evaluate(e=>e.open));await link('envoy').click();await settle();await assertAnchor('envoy');
  report.zoom={width:320,font:await page.locator('html').evaluate(e=>getComputedStyle(e).fontSize),...await geom()};
  await page.evaluate(()=>document.documentElement.style.fontSize='');
  await page.setViewportSize({width:1440,height:260});await open();
  m=await geom();assert(!m.sticky,'short viewport must remove sticky header');
  await link('queue').click();await settle();await assertAnchor('queue');report.short=await geom();
  // Keyboard: skip link and native menu summary/child, and focus path on mobile.
  await page.setViewportSize({width:1440,height:900});await open();
  await page.keyboard.press('Tab');assert(await page.locator('.skip-link').evaluate(e=>e===document.activeElement));
  await page.keyboard.press('Enter');assert.equal(await page.evaluate(()=>document.activeElement.id),'main-content');
  await toc.locator('summary').focus();await page.keyboard.press('Tab');
  assert(await toc.locator('nav a').first().evaluate(e=>e===document.activeElement&&e.matches(':focus-visible')));
  await page.keyboard.press('Shift+Tab');assert(await toc.locator('summary').evaluate(e=>e===document.activeElement));
  await page.keyboard.press('Space');await settle();assert(!await toc.evaluate(e=>e.open));
  assert(await toggle.evaluate(e=>e===document.activeElement),'collapsing focused summary returns focus to topbar toggle');
  await page.keyboard.press('Space');await settle();assert(await toc.evaluate(e=>e.open));
  assert(await toc.locator('summary').evaluate(e=>e===document.activeElement),'reopened desktop directory restores summary focus');
  assert(await toggle.isHidden());
  report.keyboard={skip:true,tab:true,shiftTab:true,summary:true,escape:true,focus:true};
  // Reduced motion and no JavaScript, same real HTML and local anchor links.
  const reduced=await browser.newContext({offline:true,reducedMotion:'reduce',viewport:{width:390,height:844}});
  const rp=await reduced.newPage();watch(reduced,rp);await rp.goto(url+'#verification-valkey-case');
  await rp.waitForFunction(()=>document.querySelector('#lesson-toc nav a[aria-current="location"]')?.hash==='#verification');
  assert.equal(await rp.locator('html').evaluate(e=>getComputedStyle(e).scrollBehavior),'auto');
  await reduced.close();
  const noJS=await browser.newContext({offline:true,javaScriptEnabled:false,viewport:{width:390,height:844}});
  const np=await noJS.newPage();watch(noJS,np);await np.goto(url);
  assert(await np.locator('#lesson-toc').evaluate(e=>e.open));
  assert(await np.locator('[data-toc-toggle]').isHidden());
  await np.locator('#lesson-toc a[href="#verification"]').click();
  assert.equal(new URL(np.url()).hash,'#verification');
  await np.locator('#lesson-handout summary').click();assert(await np.locator('.handout-article').isVisible());
  await noJS.close();
  assert.deepEqual(errors,[],'runtime/console errors');assert.deepEqual(external,[],'external requests');assert.deepEqual(failed,[],'failed resources');
  console.log('NAVIGATION REAL BROWSER PASS',JSON.stringify(report));
  if(shotDir)fs.writeFileSync(path.join(shotDir,'navigation-check.json'),JSON.stringify(report,null,2)+'\n');
}catch(e){
  if(shotDir){await screenshot('navigation-failure').catch(()=>{});fs.writeFileSync(path.join(shotDir,'navigation-failure.json'),JSON.stringify({message:String(e),state:await geom().catch(()=>null),report},null,2));}
  throw e;
}finally{await browser.close();}
