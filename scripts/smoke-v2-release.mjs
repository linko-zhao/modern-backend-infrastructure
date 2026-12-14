#!/usr/bin/env node
/* Complement smoke-lesson: actual publication entry, breakpoints and computed contrast. */
import assert from 'node:assert/strict';
import fs from 'node:fs';
import http from 'node:http';
import path from 'node:path';
import {fileURLToPath, pathToFileURL} from 'node:url';
import {createRequire} from 'node:module';
const root=path.dirname(path.dirname(fileURLToPath(import.meta.url)));
const archive=path.join(root,'archive/2026-12-14');
const sample=path.join(archive,'samples/v2/week-02/02a.html');
const archived01A=path.join(archive,'lessons/week-01/01a.html');
const index=path.join(root,'index.html');
const require=createRequire(import.meta.url);
const {chromium}=require(process.env.MBI_PLAYWRIGHT_MODULE||'playwright-core');
const browser=await chromium.launch({headless:true,...(process.env.MBI_BROWSER_EXECUTABLE?{executablePath:process.env.MBI_BROWSER_EXECUTABLE}:{})});
const shotDir=process.env.MBI_SCREENSHOT_DIR;
if(shotDir)fs.mkdirSync(shotDir,{recursive:true});
const ctx=await browser.newContext({offline:true,viewport:{width:1440,height:900},acceptDownloads:true});
const errors=[],network=[];
ctx.on('request',r=>{if(/^https?:/i.test(r.url())) network.push(r.url());});
const page=await ctx.newPage();
page.on('pageerror',e=>errors.push(e.message));
page.on('console',m=>{if(m.type()==='error')errors.push(m.text());});
const report={browser:browser.version(),breakpoints:[],contrast:[],keyboard:[]};
const shot=async name=>{if(shotDir)await page.screenshot({path:path.join(shotDir,name+'.png')});};
const overflow=async label=>{
  const m=await page.evaluate(()=>({width:innerWidth,scroll:document.documentElement.scrollWidth}));
  assert(m.scroll<=m.width+1,label+': horizontal overflow '+JSON.stringify(m));
};
async function contrast(label,selector='body'){
  // CSS-computed opaque colors, recursively composite ancestor backgrounds. Decorative
  // borders, disabled controls, browser-native internals & non-text redundant meters are
  // excluded; system SVG labels, node borders and edge strokes are checked separately.
  const result=await page.evaluate(({selector})=>{
    const rgb=s=>{
      const m=s.match(/^rgba?\(\s*([\d.]+)[, ]+([\d.]+)[, ]+([\d.]+)(?:\s*[,/]\s*([\d.]+))?\s*\)$/);
      if(!m)throw Error('Unsupported computed color: '+s);
      return [Number(m[1]),Number(m[2]),Number(m[3]),m[4]===undefined?1:Number(m[4])];
    };
    const over=(a,b)=>a.slice(0,3).map((x,i)=>x*a[3]+b[i]*(1-a[3])).concat(1);
    const lum=c=>c.slice(0,3).map(v=>v/255).map(v=>v<=.04045?v/12.92:((v+.055)/1.055)**2.4).reduce((s,v,i)=>s+v*[.2126,.7152,.0722][i],0);
    const ratio=(a,b)=>{const x=lum(a),y=lum(b);return (Math.max(x,y)+.05)/(Math.min(x,y)+.05);};
    const bg=e=>e?over(rgb(getComputedStyle(e).backgroundColor),bg(e.parentElement)):[255,255,255,1];
    const visible=e=>e.getClientRects().length&&getComputedStyle(e).visibility==='visible'&&!e.closest('[hidden]')&&e.checkVisibility({checkVisibilityCSS:true});
    const desc=e=>e.tagName+' '+(e.id||e.className?.baseVal||e.className||'')+' '+(e.textContent||'').trim().slice(0,60);
    const result={text:0,controls:0,svg:0,minText:Infinity,minNonText:Infinity,failures:[]};
    const check=(type,e,c,b,threshold)=>{
      const r=ratio(over(c,b),b);
      result[type]++;
      const key=type==='text'?'minText':'minNonText';
      result[key]=Math.min(result[key],r);
      if(r+1e-6<threshold)result.failures.push({type,element:desc(e),ratio:r,threshold});
    };
    const base=document.querySelector(selector);
    for(const e of [base,...base.querySelectorAll('*')]){
      if(!(e instanceof HTMLElement)||!visible(e)||e.matches('script,style,option,noscript,:disabled')||e.closest('details:not([open])')&&!e.closest('summary'))continue;
      const cs=getComputedStyle(e);
      const direct=[...e.childNodes].some(n=>n.nodeType===Node.TEXT_NODE&&n.textContent.trim());
      if(direct||e.matches('select,input:not([type=checkbox]):not([type=range]),textarea')){
        check('text',e,rgb(cs.color),bg(e),4.5);
      }
      if(e.matches('button,select,textarea,input:not([type=checkbox]):not([type=range]):not([type=radio])')){
        const outer=bg(e.parentElement),border=rgb(cs.borderTopColor),fill=bg(e);
        const candidate=ratio(border,outer)>=ratio(fill,outer)?border:fill;
        check('controls',e,candidate,outer,3);
      }
    }
    for(const e of base.querySelectorAll('.system-svg .node text')){
      const rect=e.closest('.node').querySelector('rect');
      check('text',e,rgb(getComputedStyle(e).fill),rgb(getComputedStyle(rect).fill),4.5);
    }
    for(const e of base.querySelectorAll('.system-svg .edge-label')){
      check('text',e,rgb(getComputedStyle(e).fill),bg(e.closest('svg')),4.5);
    }
    for(const e of base.querySelectorAll('.system-svg .node rect,.system-svg .edge')){
      check('svg',e,rgb(getComputedStyle(e).stroke),bg(e.closest('svg')),3);
    }
    for(const e of base.querySelectorAll('.reading a[href],.sample-preview a[href]')){
      if(visible(e)&&(!e.closest('details:not([open])')||e.closest('summary'))&&!getComputedStyle(e).textDecorationLine.includes('underline'))result.failures.push({type:'link',element:desc(e),reason:'no non-color cue'});
    }
    return result;
  },{selector});
  report.contrast.push({label,...result});
  assert(result.text>0,label+' no text checked');
  assert.deepEqual(result.failures,[],label+' contrast/link failures');
  console.log('DOM CONTRAST',label,JSON.stringify(result));
}
try{
  await page.goto(pathToFileURL(index).href);
  const data=await page.evaluate(()=>({
    manifest:JSON.parse(document.querySelector('#published-lessons').textContent),
    weeks:JSON.parse(document.querySelector('#course-catalog').textContent).flatMap(s=>s.weeks),
    progress:document.querySelector('progress').value,max:document.querySelector('progress').max,
    official:[...document.querySelectorAll('#catalog a.lesson')].map(a=>a.getAttribute('href')),
    latest:document.querySelector('#latest-lesson a')?.getAttribute('href')??null
  }));
  assert.equal(data.progress,Object.keys(data.manifest).length);assert.equal(data.max,data.weeks.length*3);
  assert.deepEqual(data.official.sort(),Object.values(data.manifest).map(x=>x.path).sort());
  const publishedCodes=Object.keys(data.manifest).sort();
  assert.equal(data.latest,publishedCodes.length?data.manifest[publishedCodes.at(-1)].path:null);
  const preview=page.locator('.sample-preview'),downloadLink=preview.locator('a[download]');
  await contrast('index preview','.sample-preview');
  await shot('index-desktop');
  await page.setViewportSize({width:390,height:844});await overflow('390px index');
  await preview.scrollIntoViewIfNeeded();await shot('index-mobile');
  // file:// has no HTTP delivery: Chromium may navigate instead of emitting a
  // download event. The file already exists locally. Check the native anchor
  // against loopback HTTP (same-origin like Pages); keep the lesson test offline.
  assert.equal(await downloadLink.getAttribute('download'),'02a-v2.1-archived.html');
  assert.equal(await downloadLink.evaluate(a=>a.href),pathToFileURL(sample).href);
  const sampleUrl='/archive/2026-12-14/samples/v2/week-02/02a.html';
  const server=http.createServer((req,res)=>{
    const f=req.url==='/'?index:req.url===sampleUrl?sample:null;
    if(!f){res.writeHead(404);res.end();return;}
    res.writeHead(200,{'Content-Type':'text/html; charset=utf-8'});res.end(fs.readFileSync(f));
  });
  await new Promise((resolve,reject)=>{server.once('error',reject);server.listen(0,'127.0.0.1',resolve);});
  const httpContext=await browser.newContext({acceptDownloads:true});
  try{
    const origin='http://127.0.0.1:'+server.address().port;
    await httpContext.route('**/*',route=>route.request().url().startsWith(origin+'/')?route.continue():route.abort());
    const httpPage=await httpContext.newPage();await httpPage.goto(origin+'/');
    const dl=httpPage.waitForEvent('download',{timeout:10000});
    await httpPage.locator('.sample-preview a[download]').click();
    const downloaded=await dl;
    assert.equal(downloaded.suggestedFilename(),'02a-v2.1-archived.html');
    assert.deepEqual(fs.readFileSync(await downloaded.path()),fs.readFileSync(sample),'downloaded HTML equals sample');
  }finally{await httpContext.close();await new Promise(resolve=>server.close(resolve));}
  await preview.locator('a[href="archive/2026-12-14/samples/v2/week-02/02a.html"]:not([download])').click();
  await page.locator('html[data-lesson-ready=true]').waitFor();
  assert.equal(page.url(),pathToFileURL(sample).href);
  assert((await page.locator('.hero').innerText()).includes('非正式课件'));
  assert(!(await page.locator('.topbar').innerText()).includes('非正式课件'));
  console.log('INDEX BROWSER PASS',data.progress+'/'+data.max,'official, file:// preview navigates, same-origin HTTP byte-identical download');
  report.index={published:data.progress,total:data.max,latest:data.latest,downloadBytes:fs.statSync(sample).size};
  for(const width of [1440,1200,1199,768,767,390,320]){
    await page.setViewportSize({width,height:900});
    await page.waitForFunction(w=>document.querySelector('#lesson-toc').open===(w>=1200),width);
    await overflow(width+'px');
    const layout=await page.evaluate(()=>{
      const toc=document.querySelector('#lesson-toc'),main=document.querySelector('main'),shell=document.querySelector('[data-shell]');
      return {tocOpen:toc.open,shellClass:shell.className,mainWidth:main.getBoundingClientRect().width};
    });
    assert.equal(layout.tocOpen,width>=1200);
    report.breakpoints.push({width,...layout});
  }
  await page.evaluate(()=>document.documentElement.style.fontSize='200%');
  await overflow('320px root font 200%');
  assert.equal(await page.locator('html').evaluate(e=>getComputedStyle(e).fontSize),'32px');
  await page.locator('[data-workbench]').scrollIntoViewIfNeeded();await shot('font-200');
  await page.evaluate(()=>document.documentElement.style.fontSize='');
  await page.setViewportSize({width:1440,height:900});
  await page.reload();
  await page.locator('html[data-lesson-ready=true]').waitFor();
  // Chromium 200% browser-zoom equivalent: 1440x900 physical pixels become
  // 720x450 CSS pixels at DPR 2; the separate 32px root-font check remains.
  const cdp=await ctx.newCDPSession(page);
  await cdp.send('Emulation.setDeviceMetricsOverride',{width:720,height:450,deviceScaleFactor:2,mobile:false,screenWidth:1440,screenHeight:900});
  await page.waitForFunction(()=>innerWidth===720&&devicePixelRatio===2);
  await overflow('Chromium 200% zoom equivalent');
  const zoomPosition=await page.locator('[data-position]').textContent();
  await page.locator('[data-action=next]').click();
  assert.notEqual(await page.locator('[data-position]').textContent(),zoomPosition,'200% zoom workbench remains operable');
  report.browserZoom={physicalWidth:1440,physicalHeight:900,cssWidth:await page.evaluate(()=>innerWidth),cssHeight:await page.evaluate(()=>innerHeight),devicePixelRatio:await page.evaluate(()=>devicePixelRatio),scrollWidth:await page.evaluate(()=>document.documentElement.scrollWidth)};
  await shot('browser-zoom-200');
  await cdp.send('Emulation.clearDeviceMetricsOverride');
  await page.setViewportSize({width:1440,height:900});
  await page.reload();
  await page.locator('html[data-lesson-ready=true]').waitFor();
  // Reading order exactly follows outline (plus independent handout).
  const reading=await page.evaluate(()=>({
    sections:[...document.querySelectorAll('main .lesson-section[data-nav-primary]')].map(e=>e.id),
    toc:[...document.querySelectorAll('#lesson-toc nav a')].map(a=>a.hash.slice(1)),
    roles:[...document.querySelectorAll('[data-section-roles]')].flatMap(e=>e.dataset.sectionRoles.split(/\s+/)),
  }));
  assert.deepEqual(reading.sections,reading.toc.filter(id=>reading.sections.includes(id)));
  assert.equal(new Set(reading.sections).size,reading.sections.length);
  // Real keyboard, skip/return focus, native summary and first TOC link.
  await page.keyboard.press('Tab');
  assert(await page.locator('.skip-link').evaluate(e=>e===document.activeElement));
  await page.keyboard.press('Enter');
  assert.equal(await page.evaluate(()=>document.activeElement.id),'main-content');
  await page.locator('#lesson-toc summary').focus();await page.keyboard.press('Tab');
  assert(await page.locator('#lesson-toc nav a').first().evaluate(e=>e===document.activeElement));
  const focus=await page.evaluate(()=>{
    const e=document.activeElement,s=getComputedStyle(e),r=e.getBoundingClientRect();
    return {visible:e.matches(':focus-visible'),style:s.outlineStyle,width:parseFloat(s.outlineWidth),color:s.outlineColor,offset:parseFloat(s.outlineOffset),inside:r.left>=0&&r.right<=innerWidth};
  });
  assert(focus.visible&&focus.style!=='none'&&focus.width>=2&&focus.inside);
  report.keyboard.push({control:'TOC first link',...focus});
  await shot('keyboard-focus');
  await page.keyboard.press('Shift+Tab');assert(await page.locator('#lesson-toc summary').evaluate(e=>e===document.activeElement));
  await page.keyboard.press('Space');assert.equal(await page.locator('#lesson-toc').evaluate(e=>e.open),false);
  await page.locator('[data-toc-toggle]').focus();await page.keyboard.press('Space');assert.equal(await page.locator('#lesson-toc').evaluate(e=>e.open),true);
  await contrast('sample initial');
  const player=page.locator('[data-workbench]').first(),next=player.locator('[data-action=next]');
  const stage=player.locator('.workbench-stage');
  const initial=await stage.boundingBox();
  await next.focus();await page.keyboard.press('Enter');
  const stepped=await stage.boundingBox();
  assert(Math.abs(initial.width-stepped.width)<=1,'stage width stays stable');
  await contrast('sample step');
  await next.hover();await contrast('hovered controls','[data-workbench]');
  await player.locator('[data-mode=free]').click();
  await player.locator('[data-advanced] summary').click();
  await contrast('free mode expanded','[data-workbench]');
  await player.locator('[data-mode=guided]').click();
  for(const fold of await page.locator('main details').all()){
    // Open disclosures only when their summary is visible, keeping workbench state unchanged.
    if(await fold.locator(':scope > summary').isVisible()&&!await fold.evaluate(e=>e.open))await fold.locator(':scope > summary').click();
  }
  await contrast('sample disclosures');
  await page.setViewportSize({width:390,height:844});await overflow('390px disclosures');
  await page.locator('h1').scrollIntoViewIfNeeded();await shot('sample-mobile-heading');
  const archiveChecks=[
    {legacy:Object.hasOwn(data.manifest,'01A')?null:path.join(root,'lessons/week-01/01a.html'),archived:archived01A,heading:'超时以后，订单到底成功了吗？'},
    {legacy:path.join(root,'samples/v2/week-02/02a.html'),archived:sample,heading:'CPU 还没满，为什么 p99 先失控？'},
    {legacy:path.join(root,'samples/v2/week-02/02a.html'),archived:sample,fragment:'#redis',heading:'CPU 还没满，为什么 p99 先失控？'},
    {legacy:path.join(root,'samples/v2/week-02/02a.html'),archived:sample,fragment:'#experiment',heading:'CPU 还没满，为什么 p99 先失控？'}
  ];
  for(const check of archiveChecks){
    const fragment=check.fragment??'';
    await page.goto(pathToFileURL(check.legacy??check.archived).href+fragment);
    await page.waitForURL(pathToFileURL(check.archived).href+fragment);
    assert.deepEqual(await page.locator('h1').allTextContents(),[check.heading]);
  }
  report.archive={formal01A:pathToFileURL(archived01A).href,sample:pathToFileURL(sample).href,legacyRedirects:archiveChecks.filter(check=>check.legacy).length};
  assert.deepEqual(errors,[],'console/runtime errors');assert.deepEqual(network,[],'network requests');
  console.log('RELEASE BROWSER PASS (computed contrast checks, not full WCAG certification)',JSON.stringify(report));
  if(shotDir)fs.writeFileSync(path.join(shotDir,'release-check.json'),JSON.stringify(report,null,2)+'\n');
}finally{await browser.close();}
