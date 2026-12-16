#!/usr/bin/env node
// Run with --html PATH (a standalone file in its own directory).
// Optionally set MBI_SCREENSHOT_DIR to save viewport screenshots outside that directory.
import {loadOffline, verifyOffline} from './offline.mjs';
import {createRequire} from 'node:module';
import {createHash} from 'node:crypto';
import {mkdirSync, readFileSync, readdirSync, lstatSync} from 'node:fs';
import {resolve, dirname, basename, join} from 'node:path';
import {pathToFileURL} from 'node:url';

const [flag, file] = process.argv.slice(2);
if (flag !== '--html' || !file) {
  console.error('Usage: node test_run_focus.mjs --html PATH');
  process.exit(flag === '--help' ? 0 : 2);
}
const require = createRequire(import.meta.url);
const pw = process.env.MBI_PLAYWRIGHT_MODULE || 'playwright-core';
const {chromium} = require(pw);
const html = resolve(file);
const url = pathToFileURL(html).href;
const shots = process.env.MBI_SCREENSHOT_DIR;
if (shots) mkdirSync(shots, {recursive:true});
function digest() {
  const entries = readdirSync(dirname(html));
  if (entries.length !== 1 || entries[0] !== basename(html) || !lstatSync(html).isFile())
    throw new Error('Place only the standalone HTML in its directory');
  return createHash('sha256').update(readFileSync(html)).digest('hex');
}
const sha256 = digest();
const log = data => console.log(JSON.stringify(data));
const executablePath = process.env.MBI_BROWSER_EXECUTABLE || chromium.executablePath();
const browser = await chromium.launch({executablePath});
const height = 900;
const source = '源码与证据';
log({html,sha256,node:process.version,playwright:require(pw + '/package.json').version,
  executablePath,chromium:browser.version(),offline:true,height,shots,argv:process.argv});

// DevTools only reads the document. Locator actions or scrollIntoView would
// hide exactly the native keyboard scrolling failures this test exercises.
function measure(source) {
  const summaries = [...document.querySelectorAll('main details[data-source] > summary')];
  const runs = summaries.filter(s => /^RUN\s*·/.test(s.textContent.trim()));
  if (runs.length !== 1) throw new Error('Expected a unique RUN disclosure');
  const [summary] = runs;
  const run = summary.parentElement;
  const active = document.activeElement;
  const toc = document.querySelector('.lds-toc');
  const current = [...toc.querySelectorAll('a[aria-current]')].map(a =>
    ({id:decodeURIComponent(a.hash.slice(1)),value:a.getAttribute('aria-current')}));
  const header = Math.max(0,document.querySelector('header').getBoundingClientRect().bottom);
  const heading = document.getElementById(source);
  const {top:headingTop,bottom:headingBottom} = heading.getBoundingClientRect();
  let stop;
  if (active.matches('main a[download="sources.json"]')) stop = 'download';
  if (summaries.includes(active)) stop = active.textContent.split('·')[0].trim();
  if (run.contains(active) && active.matches('a[href*="/run.py#"]')) stop = 'link';
  if (run.contains(active) && active.matches('pre[data-path$="/run.py"]')) stop = 'pre';

  const {left,right,top,bottom,width,height} = active.getBoundingClientRect();
  const css = getComputedStyle(active);
  const line = parseFloat(css.outlineWidth), offset = parseFloat(css.outlineOffset);
  const ring = line + offset;
  const clearance = {left:left-ring,top:top-header-ring,
    right:innerWidth-right-ring,bottom:innerHeight-bottom-ring};
  // The RUN listing spans several viewports. Native no-script Tab may center
  // it. Check its visible slice and side outlines, not both distant ends.
  const start = Math.max(top,header), end = Math.min(bottom,innerHeight);
  const hit = end>start && active.contains(document.elementFromPoint((left+right)/2,(start+end)/2));
  const tall = stop==='pre' && height+2*ring>innerHeight-header;
  const vertical = tall ? end-start>=44 : clearance.top>=0 && clearance.bottom>=0;
  const focusVisible = active.matches(':focus-visible') && css.outlineStyle==='solid' &&
    line===2 && offset===3 && width>0 && hit && vertical && clearance.left>=0 && clearance.right>=0;
  return {offline:!navigator.onLine,noScript:matchMedia('(scripting: none)').matches,
    hash:decodeURIComponent(location.hash.slice(1)),x:scrollX,y:scrollY,
    remaining:document.documentElement.scrollHeight-innerHeight-scrollY,
    overflow:document.documentElement.scrollWidth-innerWidth,local:active.scrollLeft,
    headingTop,headingVisible:heading.matches('h2') && headingTop>=header && headingBottom<=innerHeight,
    tocOpen:toc.open,current,open:run.open,tag:active.tagName,stop,
    label:active.ariaLabel || active.textContent.trim().slice(0,32),
    header,left,right,top,bottom,outline:css.outline,offset,clearance,hit,focusVisible};
}

async function inspect(page) {
  let previous, stable = 0;
  for (let i=0; i<60; i++) {
    await page.waitForTimeout(50);
    const state = await page.evaluate(measure,source);
    const snapshot = JSON.stringify(state);
    stable = snapshot===previous ? stable+1 : 0;
    if (stable>=3) return state;
    previous = snapshot;
  }
  throw new Error('Focus, scrolling or TOC did not settle');
}

async function run(width,javaScriptEnabled,route) {
  const id = [width,javaScriptEnabled?'js':'noscript',route].join('-');
  const errors = [];
  const page = await browser.newPage({offline:true,javaScriptEnabled,viewport:{width,height}});
  page.setDefaultTimeout(5000);
  await verifyOffline(page);
  page.on('pageerror', e => errors.push(e.message));
  page.on('request', r => {
    if (r.url().split('#')[0]!==url) errors.push('Unexpected request '+r.url());
  });
  const direct = route==='source';
  const check = (ok,message) => { if (!ok) errors.push(message); };
  async function step(name,key,expected,open=false,capture=true) {
    if (key==='wheel') {
      await page.mouse.move(width/2,height/2);
      await page.mouse.wheel(0,-8);
    } else if (key) await page.keyboard.press(key);
    const state = await inspect(page);
    const screenshot = shots && capture ? join(shots,id+'-'+name+'.png') : undefined;
    log({id,name,key,...state,screenshot});
    if (screenshot) await page.screenshot({path:screenshot});
    check(state.offline && state.noScript===!javaScriptEnabled && page.url().split('#')[0]===url,
      name+' environment');
    check(state.hash===(direct?source:'') && !state.x && !state.overflow,name+' navigation or overflow');
    check(state.open===open,name+' wrong RUN disclosure state');
    if (expected) {
      check(state.stop===expected,name+' expected '+expected);
      // Manual scrolling may move the focused item outside the viewport.
      if (key!=='wheel') check(state.focusVisible,name+' focus or outline obscured');
    }
    if (javaScriptEnabled) {
      check(state.current.length===1 && state.current[0].value==='location',name+' invalid current item');
      if (width===1440 && !open && (expected==='RUN' || name==='previous')) {
        const target = ['up8','previous'].includes(name) ? '理解验收' : source;
        check(state.tocOpen && state.current[0]?.id===target,name+' expected current '+target);
      }
    }
    return state;
  }
  try {
    await loadOffline(page, url+(direct ? '#'+encodeURIComponent(source) : ''));
    const start = await step('load',null,null,false,false);
    check(direct ? start.headingVisible && start.y>0 : start.y===0,'wrong initial position');
    if (!direct) {
      // Walk from the top without assuming a fixed number of intervening controls.
      const path = [];
      for (let i=0; i<80; i++) {
        await page.keyboard.press('Tab');
        await page.waitForTimeout(50);
        const s = await page.evaluate(measure,source);
        path.push({tag:s.tag,label:s.label,y:s.y});
        if (s.stop || s.tag==='BODY') break;
      }
      log({id,name:'walk',path});
    }
    await step('download',direct ? 'Tab' : null,'download',false,false);
    await step('api','Tab','API',false,false);
    await step('ddl','Tab','DDL',false,false);
    await step('run','Tab','RUN');
    if (!direct && javaScriptEnabled && width===1440) {
      const end = await step('end','End','RUN');
      const up = await step('up8','wheel','RUN');
      check(end.remaining===0 && up.remaining===8,'expected 8px scroll from bottom');
      await step('previous','Shift+Tab','DDL');
      await step('refocus','Tab','RUN');
      await step('expand','Enter','RUN',true);
      await step('collapse','Space','RUN');
    }
    await step('open','Enter','RUN',true);
    await step('link','Tab','link',true);
    const pre = await step('pre','Tab','pre',true);
    const right = await step('right','ArrowRight','pre',true,false);
    check(right.local>pre.local && right.y===pre.y,'ArrowRight must scroll only the code');
    await step('back-link','Shift+Tab','link',true,false);
    await step('back-run','Shift+Tab','RUN',true);
    await step('close','Space','RUN');
  } catch (e) {
    errors.push(e.stack);
  } finally {
    await page.close();
  }
  const result = {id,result:errors.length?'FAIL':'PASS',errors};
  log(result);
  return result;
}

const results = [];
try {
  for (const width of [320,390,1440]) {
    for (const route of ['source','walk']) {
      results.push(...await Promise.all([true,false].map(js => run(width,js,route))));
    }
  }
} finally {
  await browser.close();
}
const failed = results.filter(r => r.errors.length).length;
const unchanged = sha256===digest();
process.exitCode = failed || !unchanged ? 1 : 0;
log({total:results.length,failed,unchanged,exitCode:process.exitCode});
