#!/usr/bin/env node
/* Actual Chromium screenshot/line-length comparison. Baseline must be a
 * locally checked out, previously generated lesson (same teaching content).
 * The 55rem option is a visual experiment only, never a generated artifact. */
import fs from 'node:fs';
import path from 'node:path';
import assert from 'node:assert/strict';
import {fileURLToPath,pathToFileURL} from 'node:url';
import {createRequire} from 'node:module';
const require=createRequire(import.meta.url);
const {chromium}=require(process.env.MBI_PLAYWRIGHT_MODULE||'playwright-core');
const root=path.dirname(path.dirname(fileURLToPath(import.meta.url)));
const baseline=process.env.MBI_BASELINE_HTML;
const shots=process.env.MBI_SCREENSHOT_DIR;
assert(baseline&&fs.existsSync(baseline),'Set MBI_BASELINE_HTML to the previously generated 02A');
assert(shots,'Set MBI_SCREENSHOT_DIR');
fs.mkdirSync(shots,{recursive:true});
const browser=await chromium.launch({headless:true,...(process.env.MBI_BROWSER_EXECUTABLE?{executablePath:process.env.MBI_BROWSER_EXECUTABLE}:{})});
const ctx=await browser.newContext({offline:true,viewport:{width:1440,height:900}});
const page=await ctx.newPage();
const errors=[];page.on('pageerror',e=>errors.push(e.message));
const report={browser:browser.version(),baselineCommit:'c57017370b83cdeafef4a406ae90a34f958081d38530d2120ef0431e05097444',measurements:[]};
try{
 for(const [label,file,override] of [
   ['baseline',baseline,null],
   ['selected',path.join(root,'samples/v2/week-02/02a.html'),null],
   ['candidate-880',path.join(root,'samples/v2/week-02/02a.html'),'55rem']
 ]){
  for(const width of (override?[1440,1920]:[1280,1440,1600,1920,2560])){
   await page.setViewportSize({width,height:900});
   await page.goto(pathToFileURL(path.resolve(file)).href);
   await page.locator('html[data-lesson-ready=true]').waitFor();
   if(override)await page.evaluate(size=>document.documentElement.style.setProperty('--layout-reading',size),override);
   await page.evaluate(()=>new Promise(r=>requestAnimationFrame(()=>requestAnimationFrame(()=>requestAnimationFrame(r)))));
   const m=await page.evaluate(()=>{
    const bounds=e=>{const r=e.getBoundingClientRect();return {x:r.x,width:r.width,center:r.x+r.width/2,right:r.right};};
    const p=document.querySelector('#guide .reading > p'), s=getComputedStyle(p);
    const walker=document.createTreeWalker(p,NodeFilter.SHOW_TEXT), lines=new Map();let node;
    while(node=walker.nextNode())for(let i=0;i<node.length;i++){
     const range=document.createRange();range.setStart(node,i);range.setEnd(node,i+1);
     const r=range.getBoundingClientRect();if(!r.width)continue;
     // Bold inline text can shift glyph top a little; group by the line center.
     const key=[...lines.keys()].find(y=>Math.abs(y-(r.top+r.height/2))<5)??(r.top+r.height/2);
     lines.set(key,(lines.get(key)||'')+node.textContent[i]);
    }
    const canvas=document.createElement('canvas'), c=canvas.getContext('2d');
    c.font=s.fontWeight+' '+s.fontSize+' '+s.fontFamily;
    const english='A request waits when a shared resource is saturated. The queue grows and the tail latency increases even when average CPU usage remains low.';
    const avg=c.measureText(english).width/english.length;
    const cn=c.measureText('请求经过连接池后进入命令执行队列').width/'请求经过连接池后进入命令执行队列'.length;
    return {width:innerWidth,scrollWidth:document.documentElement.scrollWidth,
     shell:bounds(document.querySelector('.lesson-shell')),main:bounds(document.querySelector('main')),toc:bounds(document.querySelector('.toc')),
     reading:bounds(p),workbench:bounds(document.querySelector('.workbench')),
     font:s.fontSize,lineHeight:s.lineHeight,paragraphGap:s.marginBottom,
     actualGuideLineCharacters:[...lines.values()].map(t=>t.length),
     approximateChineseCapacity:Math.floor(p.clientWidth/cn),
     approximateEnglishCapacity:Math.floor(p.clientWidth/avg)};
   });
   assert(m.scrollWidth<=width+1);
   if(label!=='baseline'){assert(Math.abs(m.reading.center-width/2)<=1);assert(m.reading.x-m.toc.right>=40-1);}
   report.measurements.push({variant:label,...m});
   await page.screenshot({path:path.join(shots,label+'-'+width+'.jpg'),type:'jpeg',quality:76});
  }
 }
 assert.deepEqual(errors,[]);
 fs.writeFileSync(path.join(shots,'layout-comparison.json'),JSON.stringify(report,null,2)+'\n');
 console.log(JSON.stringify(report));
}finally{await browser.close();}
