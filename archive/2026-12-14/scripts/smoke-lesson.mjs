#!/usr/bin/env node
/* Real-browser smoke: optional Playwright dev/test dependency, never in generated HTML. */
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import {pathToFileURL} from 'node:url';
import {createRequire} from 'node:module';
const require=createRequire(import.meta.url);
const args=process.argv.slice(2);
if(!args.length||args.includes('--help')){
  console.log('Usage: node scripts/smoke-lesson.mjs <generated.html> [--demo | --02a]\nInstall playwright-core and its chromium headless shell, or set MBI_PLAYWRIGHT_MODULE to its absolute package path. Optional MBI_BROWSER_EXECUTABLE, MBI_SCREENSHOT_DIR.');
  process.exit(args.includes('--help')?0:1);
}
const file=path.resolve(args[0]);
const demo=args.includes('--demo');
const lesson02a=args.includes('--02a');
const {chromium}=require(process.env.MBI_PLAYWRIGHT_MODULE||'playwright-core');
const launch={headless:true};
if(process.env.MBI_BROWSER_EXECUTABLE)launch.executablePath=process.env.MBI_BROWSER_EXECUTABLE;
const browser=await chromium.launch(launch);
const failures=[];
const url=pathToFileURL(file).href;
const shotDir=process.env.MBI_SCREENSHOT_DIR;
if(shotDir)fs.mkdirSync(shotDir,{recursive:true});
function exact(value,expected,what){assert.equal(value,expected,what);}
async function watch(context) {
  const errors=[];const external=[];const failed=[];
  context.on('request',r=>{if(/^https?:/i.test(r.url()))external.push(r.url());});
  context.on('requestfailed',r=>failed.push([r.url(),r.failure()?.errorText]));
  const page=await context.newPage();
  page.on('pageerror',e=>errors.push(e.message));
  page.on('console',m=>{if(m.type()==='error')errors.push(m.text());});
  return {page,done(){
    assert.deepEqual(external,[],'No network request allowed');
    assert.deepEqual(failed,[],'No failed resource request');
    assert.deepEqual(errors,[],'No runtime/console errors');
  }};
}
async function open(page) {
  await page.goto(url,{waitUntil:'load'});
  await page.locator('html[data-lesson-ready="true"]').waitFor();
  exact(await page.locator('[data-workbench][data-ready="error"]').count(),0,'all players initialized');
  exact(await page.locator('[data-handout]').evaluate(el=>el.open),false,'handout closed initially');
  assert(await page.locator('[data-review-answer]').count()>0);
  exact(await page.locator('[data-review-answer][open]').count(),0,'answers hidden initially');
  exact(await page.locator('[data-source][open]').count(),0,'source closed initially');
  exact(await page.locator('[data-advanced]:not([hidden])').count(),0,'advanced hidden in guided mode');
}
async function noOverflow(page, label) {
  const sizes=await page.evaluate(()=>({width:innerWidth,scroll:document.documentElement.scrollWidth}));
  assert(sizes.scroll<=sizes.width+1,`${label}: page overflows horizontally: ${sizes.scroll}/${sizes.width}`);
}
async function controlGeometry(root) {
  return root.evaluate(element=>{
    const r=element.getBoundingClientRect(),c=element.querySelector('.workbench-controls').getBoundingClientRect(),a=element.querySelector('[data-action="next"]').getBoundingClientRect(),stage=element.querySelector('.workbench-stage').getBoundingClientRect();
    return {top:c.top-r.top,left:c.left-r.left,width:c.width,nextTop:a.top-r.top,nextLeft:a.left-r.left,stageTop:stage.top-r.top,stageGap:stage.top-c.bottom};
  });
}
const desktop=await browser.newContext({offline:true,viewport:{width:1440,height:900}});
try{
  const {page,done}=await watch(desktop);
  await open(page);
  exact(await page.locator('#lesson-toc').evaluate(e=>e.open),true,'wide TOC initially open');
  await noOverflow(page,'desktop');
  if(shotDir)await page.screenshot({path:path.join(shotDir,'desktop.png'),fullPage:true});
  console.log('Desktop file:// offline initial state PASS: Chromium',browser.version());
  const first=page.locator('[data-workbench]').first();
  if(await first.count()){
    const loc=s=>first.locator(s);
    const action=n=>loc('[data-action="'+n+'"]');
    const text=s=>loc(s).textContent();
    const readingOrder=await first.evaluate(root=>{
      const nodes=['[data-prediction],[data-prediction-key]','.workbench-controls','[data-canvas]','[data-metrics]','[data-observation]','[data-comparison]','[data-advanced]'].map(s=>root.querySelector(s));
      return nodes.every(Boolean)&&nodes.every((node,i)=>i===0||nodes[i-1].compareDocumentPosition(node)&Node.DOCUMENT_POSITION_FOLLOWING);
    });
    assert(readingOrder,'actual DOM follows prediction → controls → snapshot → explanation → comparison');
    exact(await first.locator('[data-action="prev"]').count(),1,'one focusable previous control');
    exact(await first.locator('[data-action="next"]').count(),1,'one focusable next control');
    exact(await first.locator('.workbench-controls [data-state]').count(),1,'state lives in step controls');
    exact(await action('prev').isDisabled(),true,'initial previous disabled');
    const initial=await text('[data-position]');
    const status=loc('[data-player-status]');
    assert((await status.textContent()).includes('初始状态'),'player feedback uses its own live region');
    if(demo)assert((await loc('[data-canvas] strong').allTextContents()).includes('执行槽'),'status feedback must not overwrite domain graph');

    const initialGeometry=await controlGeometry(first);
    assert(initialGeometry.top>=0&&initialGeometry.stageGap>=0,'controls immediately precede canvas without overlap');
    await action('next').focus();await page.keyboard.press('Enter');
    assert.notEqual(await text('[data-position]'),initial,'keyboard next changes state');
    const focused=await action('next').evaluate(e=>{const s=getComputedStyle(e),r=e.getBoundingClientRect();return {active:e===document.activeElement,visible:e.matches(':focus-visible'),outline:parseFloat(s.outlineWidth),left:r.left,right:r.right,viewport:innerWidth};});
    assert(focused.active&&focused.visible&&focused.outline>=2&&focused.left>=0&&focused.right<=focused.viewport,'step keyboard focus remains visible');
    assert.deepEqual(await controlGeometry(first),initialGeometry,'stepping does not move controls or canvas origin');
    await action('prev').click();exact(await text('[data-position]'),initial,'previous restores state');
    await action('play').click();exact(await action('play').textContent(),'暂停','explicit play');
    await action('play').click();exact(await action('play').textContent(),'播放','pause');
    await action('reset').click();exact(await text('[data-position]'),initial,'reset initial');
    const returnLink=loc('.workbench-return a');
    await returnLink.focus();await page.keyboard.press('Enter');
    await page.waitForFunction(()=>document.activeElement===document.querySelector('.workbench-controls'));
    const returned=await loc('.workbench-controls').evaluate(e=>{const r=e.getBoundingClientRect(),header=document.querySelector('.topbar').getBoundingClientRect();return {focused:e===document.activeElement,top:r.top,bottom:r.bottom,header:document.documentElement.dataset.navSticky==='true'?header.bottom:0,viewport:innerHeight,outline:parseFloat(getComputedStyle(e).outlineWidth)};});
    assert(returned.focused&&returned.top>=returned.header-1&&returned.bottom>returned.header&&returned.top<returned.viewport&&returned.outline>=2,'return link focuses visible step controls');
    if(demo){
      await loc('[data-prediction]').selectOption('会等待');
      assert(await loc('[data-prediction-feedback]').isHidden(),'prediction answer hidden');
      await action('next').click();await action('next').click();
      assert(await action('save').isEnabled(),'baseline reached final state');
      assert((await text('[data-prediction-feedback]')).includes('预测与模型不同'),'prediction revealed at final');
      await action('save').click();
      assert((await text('[data-comparison]')).includes('暂存 · L1'));
      await loc('[data-scenario]').selectOption('limited');
      assert(await action('save').isDisabled(),'scenario resets to initial');
      assert((await text('[data-comparison]')).includes('暂存 · L1'),'saved cross-scene');
      for(let i=0;i<3;i++)await action('next').click();
      assert(await action('save').isEnabled(),'limited final');
      assert((await text('[data-comparison]')).includes('单参数变化'),'single-factor comparison');
      await loc('[data-mode="free"]').click();
      assert(await loc('[data-advanced]').isVisible(),'advanced available in free mode');
      exact(await loc('[data-advanced]').evaluate(e=>e.open),false,'advanced defaults closed');
      await loc('[data-scenario]').selectOption('overload');
      await loc('[data-advanced] summary').click();
      await loc('[data-param="slots"]').selectOption('2');
      assert((await text('[data-scene-description]')).includes('自定义参数'));
      assert((await text('[data-comparison]')).includes('暂存 · L1'));
      await loc('[data-mode="guided"]').click();
      assert(await loc('[data-advanced]').isHidden(),'return guided hides advanced');
      exact(await loc('[data-scenario]').inputValue(),'baseline','return guide reloads preset');
      await action('clear').click();exact(await text('[data-comparison]'),'尚未暂存对照。','clear saved');
      await action('play').click();
      await page.waitForFunction(()=>!document.querySelector('[data-action="save"]').disabled,{},{timeout:6000});
      exact(await action('play').textContent(),'播放','automatic stop at final');
      await action('reset').click();
      assert((await status.textContent()).includes('已复位'),'reset feedback stays in live region');
      assert((await loc('[data-canvas] strong').allTextContents()).includes('执行槽'),'reset feedback does not overwrite domain graph');
      console.log('Guided/free, predictions, complete/save, compare, parameter change, playback and reset PASS');
    }
    if(lesson02a){
      const scene=loc('[data-scenario]'),firstGuess=loc('[data-prediction-key="first"]'),late=loc('[data-prediction-key="deadline"]');
      const details=loc('[data-domain-details]');
      const currentMetrics=async()=>await loc('[data-metrics] div').evaluateAll(nodes=>Object.fromEntries(nodes.map(n=>[n.querySelector('dt').textContent,n.querySelector('dd').textContent])));
      const finish=async()=>{let steps=0;while(await action('next').isEnabled()){await action('next').click();assert(++steps<30,'bounded sample steps');}assert(await action('save').isEnabled());};
      const choose=async id=>{await scene.selectOption(id);exact(await firstGuess.inputValue(),'','scene clears prediction');assert(await loc('[data-prediction-feedback]').isHidden(),'prediction hidden before end');};
      const expected={baseline:[100,0,0,7],'baseline-200':[100,0,0,7],pool:[27,68,5,59],io:[27,73,0,59],'io-four':[100,0,0,7],slow:[100,0,0,45],'slow-off':[100,0,0,7],'slow-io-two':[100,0,0,45],'pool-slow':[11,79,10,27]};
      const assertFinal=async id=>{
        const m=await currentMetrics(),r=expected[id];exact(m['已到达'],'100 / 100',id);
        exact(m['按时成功（样本 n）'],r[0]+' 条',id);exact(m['客户端超时'],r[1]+' 条',id);exact(m['入队拒绝'],r[2]+' 条',id);
        exact(m['未截止且在途'],'0 条',id);exact(m['成功 p99'],r[3]+' ms',id);
      };
      assert(await loc('[data-canvas]').innerText().then(x=>x.includes('未到达')));
      exact((await currentMetrics())['成功 p99'],'无样本','initial p99 missing');
      if(shotDir)await first.screenshot({path:path.join(shotDir,'workbench-step-before.png')});
      await action('next').click();
      if(shotDir)await first.screenshot({path:path.join(shotDir,'workbench-step-after.png')});
      await action('prev').click();exact(await text('[data-position]'),initial,'step before/after return to identical initial position');
      await details.locator('summary').click();assert((await details.innerText()).includes('尚无记录'));
      await action('next').click();exact(await details.locator('tbody tr').count(),1,'current-only row after t=0');
      await action('reset').click();assert((await details.innerText()).includes('尚无记录'));await details.locator('summary').click();
      await firstGuess.selectOption('无等待');await late.selectOption('没有');
      await action('reset').click();exact(await firstGuess.inputValue(),'无等待','ordinary reset keeps prediction');
      await finish();await assertFinal('baseline');
      assert((await text('[data-prediction-feedback]')).includes('与模型相符'),'feedback correct');
      const pair=async(a,b)=>{
        await choose(a);await finish();await assertFinal(a);await action('save').click();
        await choose(b);assert((await text('[data-comparison]')).includes('本轮尚未结束'));await finish();await assertFinal(b);
        assert((await text('[data-comparison]')).includes('单参数变化'));assert((await text('[data-comparison]')).includes('失败数'));
      };
      await pair('baseline-200','pool');await pair('io','io-four');await pair('slow','slow-off');await pair('slow-io-two','slow');
      await details.locator('summary').click();
      await page.waitForFunction(()=>document.querySelectorAll('[data-domain-detail] tbody tr').length===100);
      exact(await details.locator('tbody tr').count(),100,'final complete rows');
      const row13=details.locator('tbody tr').nth(12);
      assert.deepEqual(await row13.locator('td').allTextContents(),['request-13','24','0','0','38','45','成功'],'sentinel slow');
      await details.locator('summary').click();
      await pair('pool','pool-slow');
      assert((await text('[data-comparison]')).includes('-32 ms'));assert((await text('[data-comparison]')).includes('+16'));assert((await text('[data-comparison]')).includes('不能称优化'));
      const evidence=await page.locator('[data-evidence-level="L2"]').allTextContents();
      const reflection=page.locator('[data-reflection]');
      await reflection.locator('[data-reflection-check]').first().check();
      await reflection.locator('[data-reflection-note]').fill('对照失败分母');
      await reflection.locator('[data-reflection-run]').fill('learner-manual');
      const downloaded=page.waitForEvent('download');
      await reflection.locator('[data-export-review]').click();
      const download=await downloaded;
      exact(download.suggestedFilename(),'w02-02a-review.md','download filename');
      const data=fs.readFileSync(await download.path(),'utf8');
      for(const v of ['-32 ms','+16','[x]','手填引用（未认证）：learner-manual','对照失败分母','L2-CI-REDIS-SLOW'])assert(data.includes(v),'export '+v);
      await loc('[data-mode="free"]').click();assert(await loc('[data-advanced]').isVisible());
      exact(await loc('[data-advanced]').evaluate(e=>e.open),false,'advanced collapsed by default');
      await loc('[data-advanced] summary').click();await loc('[data-param="rate"]').selectOption('250');
      exact(await loc('[data-param="slots"]').inputValue(),'1','single config maintains other params');
      assert(await action('save').isDisabled());assert((await text('[data-comparison]')).includes('暂存'));
      const partialDownload=page.waitForEvent('download');await reflection.locator('[data-export-review]').click();
      const partial=fs.readFileSync(await (await partialDownload).path(),'utf8');assert(partial.includes('尚未完成'));
      await loc('[data-mode="guided"]').click();exact(await scene.inputValue(),'baseline','guide default returns');
      await action('clear').click();exact(await text('[data-comparison]'),'尚未暂存对照。');
      exact(JSON.stringify(await page.locator('[data-evidence-level="L2"]').allTextContents()),JSON.stringify(evidence),'L2 immutable through L1');
      await action('play').click();await page.waitForFunction(()=>document.querySelector('[data-position]').textContent.includes('2 /'));
      await action('play').click();const paused=await text('[data-position]');await page.waitForTimeout(900);exact(await text('[data-position]'),paused,'paused');
      await action('play').click();
      // Exercise the real browser event handler with a controlled hidden-state simulation.
      await page.evaluate(()=>{Object.defineProperty(document,'hidden',{configurable:true,get:()=>true});document.dispatchEvent(new Event('visibilitychange'));delete document.hidden;});
      assert((await status.textContent()).includes('页面隐藏'));exact(await action('play').textContent(),'播放','visibility pause');
      await action('reset').click();await action('play').click();await page.waitForFunction(()=>!document.querySelector('[data-action="save"]').disabled,{},{timeout:20000});
      exact(await action('play').textContent(),'播放','autoplay stops at final');
      if(shotDir){await first.screenshot({path:path.join(shotDir,'workbench-final.png')});}
      await choose('slow');await action('next').click();if(shotDir){await first.screenshot({path:path.join(shotDir,'workbench-current.png')});}
      await action('reset').click();
      console.log('02A actual guide (9 presets), comparisons, sentinel / all records, immutable L2, free parameters, export both final/partial, visibility event and timer PASS');
    }
    const before=await text('[data-position]');
    await page.locator('.topbar [data-open-details]').click();
    exact(await page.locator('#lesson-handout').evaluate(e=>e.open),true,'dedicated handout opens');
    exact(await text('[data-position]'),before,'handout does not alter model');
    await page.locator('#lesson-handout summary').focus();await page.keyboard.press('Enter');
    exact(await page.locator('#lesson-handout').evaluate(e=>e.open),false,'keyboard fold handout');
  }
  const answer=page.locator('[data-review-answer]').first();
  await answer.locator('summary').focus();await page.keyboard.press('Enter');
  exact(await answer.evaluate(e=>e.open),true,'keyboard reveal answer');
  await answer.locator('summary').click();
  const source=page.locator('[data-source]').first();
  if(await source.count()){await source.locator('summary').click();exact(await source.evaluate(e=>e.open),true,'source details');await source.locator('summary').click();}
  await page.locator('#lesson-toc summary').click();
  exact(await page.locator('#lesson-toc').evaluate(e=>e.open),false,'TOC collapse');
  await page.locator('[data-toc-toggle]').click();
  await page.setViewportSize({width:390,height:844});await page.waitForFunction(()=>!document.querySelector('#lesson-toc').open);
  await noOverflow(page,'390px');
  if(lesson02a){
    await first.locator('[data-action="next"]').click();
    await first.locator('[data-domain-details] summary').click();
    await page.locator('[data-source]').first().locator('summary').click();
    await noOverflow(page,'390px with raw details and source');
    if(shotDir)await first.screenshot({path:path.join(shotDir,'mobile-workbench.png')});
    await first.locator('[data-domain-details] summary').click();await page.locator('[data-source]').first().locator('summary').click();
  }
  if(shotDir)await page.screenshot({path:path.join(shotDir,'mobile-390.png'),fullPage:true});
  await page.setViewportSize({width:320,height:720});await noOverflow(page,'320px');
  await page.evaluate(()=>{document.documentElement.style.fontSize='200%';});
  await noOverflow(page,'320px + 200% root font');
  if(await first.count()){
    const zoomAction=n=>first.locator('[data-action="'+n+'"]');
    assert(await zoomAction('reset').isVisible(),'controls still visible');
    await zoomAction('reset').click();
    const zoomGeometry=await controlGeometry(first);
    await zoomAction('play').click();
    assert.deepEqual(await controlGeometry(first),zoomGeometry,'200% play feedback keeps controls and canvas origin stable');
    await zoomAction('play').click();
    assert.deepEqual(await controlGeometry(first),zoomGeometry,'200% pause feedback keeps controls and canvas origin stable');
    await zoomAction('next').click();
    assert.deepEqual(await controlGeometry(first),zoomGeometry,'200% next keeps controls and canvas origin stable');
    await zoomAction('prev').click();
    assert.deepEqual(await controlGeometry(first),zoomGeometry,'200% previous keeps controls and canvas origin stable');
    await zoomAction('reset').click();
    assert.deepEqual(await controlGeometry(first),zoomGeometry,'200% reset feedback keeps controls and canvas origin stable');
    const scene=first.locator('[data-scenario]');
    const alternateScene=await scene.locator('option').evaluateAll((options,value)=>options.find(o=>o.value!==value)?.value,await scene.inputValue());
    if(alternateScene){
      const beforeScene=await controlGeometry(first);
      await scene.selectOption(alternateScene);
      const afterScene=await controlGeometry(first);
      assert.equal(afterScene.stageTop-afterScene.top,beforeScene.stageTop-beforeScene.top,'200% scene feedback keeps canvas stable within controls');
    }
    const beforeFree=await controlGeometry(first);
    await first.locator('[data-mode="free"]').click();
    const afterFree=await controlGeometry(first);
    assert.equal(afterFree.stageTop-afterFree.top,beforeFree.stageTop-beforeFree.top,'200% free-mode feedback keeps canvas stable within controls');
    const param=first.locator('[data-param]').first();
    if(await param.count()){
      await first.locator('[data-advanced] summary').click();
      const alternate=await param.locator('option').evaluateAll((options,value)=>options.find(o=>o.value!==value)?.value,await param.inputValue());
      const beforeParameter=await controlGeometry(first);
      await param.selectOption(alternate);
      const afterParameter=await controlGeometry(first);
      // The visible custom-parameter summary above may grow; feedback itself must not move the canvas.
      assert.equal(afterParameter.nextTop-afterParameter.top,beforeParameter.nextTop-beforeParameter.top,'200% parameter feedback keeps buttons stable within controls');
      assert.equal(afterParameter.stageTop-afterParameter.top,beforeParameter.stageTop-beforeParameter.top,'200% parameter feedback keeps canvas stable within controls');
    }
    const beforeGuided=await controlGeometry(first);
    await first.locator('[data-mode="guided"]').click();
    const afterGuided=await controlGeometry(first);
    assert.equal(afterGuided.stageTop-afterGuided.top,beforeGuided.stageTop-beforeGuided.top,'200% guided-mode feedback keeps canvas stable within controls');
  }
  console.log('390/320px, root font 200%, keyboard/folds and TOC PASS');
  done();
  const reduced=await browser.newContext({offline:true,reducedMotion:'reduce',viewport:{width:390,height:844}});
  const reducedTest=await watch(reduced);await open(reducedTest.page);
  const player=reducedTest.page.locator('[data-workbench]').first();
  if(await player.count()){
    const before=await player.locator('[data-position]').textContent();
    if(await player.locator('[data-action="play"]').isEnabled()){
      await player.locator('[data-action="play"]').click();
      const after=await player.locator('[data-position]').textContent();
      assert.notEqual(after,before,'reduced motion manual step');
      assert(after.includes('静止'),'reduced motion remains static');
      await reducedTest.page.waitForTimeout(1200);
      exact(await player.locator('[data-position]').textContent(),after,'no timer in reduced motion');
    }
  }
  reducedTest.done();await reduced.close();
  const noJS=await browser.newContext({offline:true,javaScriptEnabled:false,viewport:{width:390,height:844}});
  const staticPage=await noJS.newPage();await staticPage.goto(url);
  assert(await staticPage.locator('h1').isVisible(),'no-JS heading');
  assert(await staticPage.locator('[data-section-roles]').first().isVisible(),'no-JS teaching text');
  await staticPage.locator('#lesson-handout summary').click();assert(await staticPage.locator('.handout-article').isVisible(),'no-JS handout readable');
  await noJS.close();
  console.log('Reduced motion and no-JavaScript reading PASS');
  console.log('REAL BROWSER SMOKE PASS (not full WCAG conformance)');
}catch(e){failures.push(e);throw e;}finally{await browser.close();}
