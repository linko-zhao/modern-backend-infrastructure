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
  console.log('Usage: node scripts/smoke-lesson.mjs <generated.html> [--demo]\nInstall playwright-core and its chromium headless shell, or set MBI_PLAYWRIGHT_MODULE to its absolute package path. Optional MBI_BROWSER_EXECUTABLE, MBI_SCREENSHOT_DIR.');
  process.exit(args.includes('--help')?0:1);
}
const file=path.resolve(args[0]);
const demo=args.includes('--demo');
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
    exact(await action('prev').isDisabled(),true,'initial previous disabled');
    const initial=await text('[data-position]');
    const status=loc('[data-player-status]');
    assert((await status.textContent()).includes('初始状态'),'player feedback uses its own live region');
    if(demo)assert((await loc('[data-canvas] strong').allTextContents()).includes('执行槽'),'status feedback must not overwrite domain graph');

    await action('next').focus();await page.keyboard.press('Enter');
    assert.notEqual(await text('[data-position]'),initial,'keyboard next changes state');
    await action('prev').click();exact(await text('[data-position]'),initial,'previous restores state');
    await action('play').click();exact(await action('play').textContent(),'暂停','explicit play');
    await action('play').click();exact(await action('play').textContent(),'播放','pause');
    await action('reset').click();exact(await text('[data-position]'),initial,'reset initial');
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
  await page.locator('#lesson-toc summary').click();
  await page.setViewportSize({width:390,height:844});await page.waitForFunction(()=>!document.querySelector('#lesson-toc').open);
  await noOverflow(page,'390px');
  if(shotDir)await page.screenshot({path:path.join(shotDir,'mobile-390.png'),fullPage:true});
  await page.setViewportSize({width:320,height:720});await noOverflow(page,'320px');
  await page.evaluate(()=>{document.documentElement.style.fontSize='200%';});
  await noOverflow(page,'320px + 200% root font');
  if(await first.count())assert(await first.locator('[data-action="reset"]').isVisible(),'controls still visible');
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
