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
  console.error('Usage: node test_noscript_focus.mjs --html PATH');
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
const options = {offline:true, javaScriptEnabled:false};
log({html,sha256,node:process.version,playwright:require(pw + '/package.json').version,
  executablePath,chromium:browser.version(),options,shots,argv:process.argv});

// Playwright evaluates read-only probes through DevTools. No script injection,
// locator actions, focus changes, or corrective scrolling in the document.
async function inspect(page) {
  let stable = 0, prev = '';
  for (let i=0; i<40 && stable<3; i++) {
    await page.waitForTimeout(60);
    const position = await page.evaluate(() => JSON.stringify([scrollX,scrollY,
      document.querySelector('[data-handout] > summary')?.getBoundingClientRect().top]));
    stable = position === prev ? stable + 1 : 0;
    prev = position;
  }
  if (stable < 3) throw new Error('Scroll did not settle');
  return page.evaluate(() => {
    const active = document.activeElement;
    const header = document.querySelector('header');
    const headerBottom = Math.max(0,header.getBoundingClientRect().bottom);
    const summary = document.querySelector('details[data-handout] > summary');
    const details = summary.parentElement;
    const hash = decodeURIComponent(location.hash.slice(1));
    const target = hash && document.getElementById(hash);
    function measure(el) {
      const {left,right,top,bottom,width,height} = el.getBoundingClientRect();
      const css = getComputedStyle(el);
      const line = parseFloat(css.outlineWidth), offset = parseFloat(css.outlineOffset);
      const ring = line + offset;
      const hit = document.elementFromPoint(left + width/2, top + height/2);
      const center = el.contains(hit);
      // The header link and skip link are drawn inside or above the header.
      const limit = header.contains(el) || el.matches('.lds-skip-link') ? 0 : headerBottom;
      const visible = width>0 && height>0 && left>=0 && right<=innerWidth &&
        top>=limit && bottom<=innerHeight && center;
      const focusVisible = visible && el.matches(':focus-visible') && line>=2 && offset>=3 &&
        css.outlineStyle!=='none' && top-ring>=limit && bottom+ring<=innerHeight &&
        left>=ring && right+ring<=innerWidth;
      return {tag:el.tagName,id:el.id,left,right,top,bottom,visible,center,
        hit:hit?.tagName,hitHeader:header.contains(hit),outline:css.outline,offset,
        ringTop:top-ring,focusVisible};
    }
    return {offline:!navigator.onLine,noScript:matchMedia('(scripting: none)').matches,
      y:scrollY,x:scrollX,hash,headerBottom,headerPosition:getComputedStyle(header).position,
      open:details.open,summary:measure(summary),active:measure(active),
      onSummary:active===summary,skip:active.matches('.lds-skip-link'),
      entry:active.matches('header a[href^="#"]') && active.textContent.includes('讲义'),
      download:active.matches('main a[download]') ? active.download : null,
      target:target ? measure(target) : null,handoutTarget:!!target && details.contains(target)};
  });
}

const results = [];
async function run(width, route, key) {
  const id = [width,route,key].join('-');
  const errors = [];
  const page = await browser.newPage({...options,viewport:{width,height:900}});
  page.setDefaultTimeout(5000);
  await verifyOffline(page);
  page.on('pageerror', e => errors.push(e.message));
  page.on('request', r => {
    if (/^https?:/.test(r.url())) errors.push('external request ' + r.url());
  });
  const check = (ok, message) => { if (!ok) errors.push(message); };
  async function step(name, press, capture=false) {
    if (press) await page.keyboard.press(press);
    const state = await inspect(page);
    const screenshot = capture && shots ? join(shots,id+'-'+name+'.png') : undefined;
    log({id,name,press,...state,screenshot});
    if (screenshot) await page.screenshot({path:screenshot});
    check(state.offline && state.noScript && page.url().split('#')[0]===url,name+' environment');
    return state;
  }
  function focus(s,expected,name) {
    check(expected,name+' wrong Tab stop');
    check(s.active.focusVisible,name+' focused control or outline obscured');
  }
  try {
    const direct = route==='source';
    await loadOffline(page, url+(direct ? '#'+encodeURIComponent('源码与证据') : ''));
    const start = await step('load');
    check(!start.open,'initially expanded');
    if (direct) {
      check(start.hash==='源码与证据' && start.target?.tag==='H2' && start.target.visible &&
        start.y>0,'source fragment not aligned');
      const link = await step('download','Tab');
      focus(link,link.download==='sources.json','download');
    } else {
      const skip = await step('skip','Tab');
      focus(skip,skip.skip,'skip');
      const entry = await step('entry','Tab');
      focus(entry,entry.entry,'entry');
      const jump = await step('jump','Enter',true);
      check(jump.handoutTarget && jump.y>entry.y && jump.target?.visible,'handout fragment not aligned');
      check(jump.summary.visible,'handout summary obscured on arrival');
    }
    let state = await step('reverse','Shift+Tab',true);
    focus(state,state.onSummary,'reverse');
    const initial = state.open;
    for (const name of ['toggle','restore']) {
      const before = state;
      state = await step(name,key,true);
      check(before.onSummary && before.active.focusVisible,name+' activated without visible summary focus');
      check(state.open!==before.open,name+' native state did not toggle');
      focus(state,state.onSummary,name);
    }
    check(state.open===initial,'original disclosure state not restored');
    const next = await step('continue','Tab');
    focus(next,next.download==='sources.json','continue');
  } catch (e) {
    errors.push(e.stack);
  } finally {
    await page.close();
  }
  const result = {id,result:errors.length?'FAIL':'PASS',errors};
  results.push(result);
  log(result);
}
try {
  for (const width of [320,390,1440]) {
    for (const key of ['Space','Enter']) await run(width,'header',key);
    if (width!==1440) await run(width,'source','Space');
  }
} finally {
  await browser.close();
}
const failed = results.filter(r=>r.errors.length).length;
const unchanged = sha256===digest();
process.exitCode = failed || !unchanged ? 1 : 0;
log({total:results.length,failed,unchanged,exitCode:process.exitCode});
