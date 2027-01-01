#!/usr/bin/env node
import assert from 'node:assert/strict';
import fs from 'node:fs';
import {createHash} from 'node:crypto';
import {createRequire} from 'node:module';
import {tmpdir} from 'node:os';
import path from 'node:path';
import {pathToFileURL} from 'node:url';
import {chooseHandoutEntry, openNativeDisclosure, sourceSummary, uniqueFragment} from './m2-07-b-evidence.mjs';
import {verifyInputAndOutput} from './m2-07-b-identity.mjs';

const require = createRequire(import.meta.url);
const [file, flag] = process.argv.slice(2);
if (!file || file === '--help') {
  console.log('Usage: node scripts/smoke-markdown.mjs <preview.html> [--fixture | --toolkit]');
  process.exit(file ? 0 : 1);
}
const {chromium} = require(process.env.MBI_PLAYWRIGHT_MODULE || 'playwright-core');
const url = pathToFileURL(path.resolve(file)).href;
const launch = process.env.MBI_BROWSER_EXECUTABLE ? {executablePath:process.env.MBI_BROWSER_EXECUTABLE} : {};
const shots = process.env.MBI_SCREENSHOT_DIR || fs.mkdtempSync(path.join(tmpdir(), 'mbi-smoke-'));
console.log('C07 evidence',shots);
const htmlSha256 = createHash('sha256').update(fs.readFileSync(file)).digest('hex');
fs.mkdirSync(shots, {recursive:true});
const capture = (page, name) => page.screenshot({path:path.join(shots, `${name}.png`)});
const folds = 'details:is([data-handout], [data-review-answer], [data-source], [data-pseudocode])';
const toc = '.lds-toc';
async function open(context) {
  const errors = [];
  const page = await context.newPage();
  // Probe from about:blank so the lesson's CSP cannot masquerade as offline.
  const [failed] = await Promise.all([
    page.waitForEvent('requestfailed',{timeout:5000}),
    page.evaluate(() => fetch('https://offline-probe.invalid/').catch(() => {}))
  ]);
  assert.equal(failed.failure().errorText,'net::ERR_INTERNET_DISCONNECTED');
  page.on('pageerror', e => errors.push(e.message));
  page.on('console', e => { if (e.type() === 'error') errors.push(e.text()); });
  page.on('requestfailed', r => errors.push(`${r.url()}: ${r.failure()?.errorText}`));
  page.on('request', r => { if (!r.url().startsWith(url) && !r.url().startsWith('data:')) errors.push(r.url()); });
  await page.goto(url, {waitUntil:'load'});
  // Chromium can reset navigator.onLine on the first file: process swap.
  const session = await context.newCDPSession(page);
  await session.send('Network.emulateNetworkConditions',{offline:true,latency:0,downloadThroughput:0,uploadThroughput:0});
  assert.equal(await page.evaluate(() => navigator.onLine),false);
  return {page, done: () => assert.deepEqual(errors, [], 'standalone file: no failed or external requests or console errors')};
}

async function geometry(page) {
  const {width, scroll, centers} = await page.evaluate(() => ({
    width: document.documentElement.clientWidth, scroll: document.documentElement.scrollWidth,
    centers: [...document.querySelectorAll('main > :is(.lds-reading, .lds-wide, .lds-workbench)')].map(el => {
      const {left, width} = el.getBoundingClientRect();
      return left + width / 2;
    })
  }));
  assert(scroll <= width + 1, `page horizontal overflow: ${scroll}/${width}`);
  assert(centers.length && centers.every(center => Math.abs(center - width / 2) <= 1), `off-center content at ${width}px: ${centers}`);
}

async function ready(page) {
  await page.evaluate(async () => {
    await document.fonts.ready;
    await Promise.all([...document.images].map(img => img.decode()));
    await new Promise(resolve => requestAnimationFrame(() => requestAnimationFrame(resolve)));
  });
}

// Runs in the file itself. Queue our frame *after* the shell's scroll handler
// so aria-current and geometry describe the same paint, even on fast passes.
async function sweep(desktop) {
  // Toolkit uses the LDS shell without a compact select. Short screens and
  // enlarged type can make the rail flow even at desktop viewport widths.
  const toolkit = typeof desktop === 'object';
  const scripted = !toolkit || desktop.scripted;
  const root = document.documentElement;
  const rail = document.querySelector('.lds-toc');
  const compact = document.querySelector('.lds-compact-nav');
  const blocks = [...document.querySelectorAll('main > :is(.lds-reading,.lds-wide,.lds-workbench)')];
  if (toolkit) desktop = getComputedStyle(rail).position === 'sticky';
  const headings = toolkit ? [...rail.querySelectorAll('a')].map(a => document.getElementById(decodeURIComponent(a.hash.slice(1))))
    : [...document.querySelectorAll('[data-mbi-toc-heading]')];
  const images = [...document.querySelectorAll('main figure img')];
  const benches = [...document.querySelectorAll(toolkit ? '[data-workbench][data-state]' : '[data-mbi-workbench]')];
  const bounds = el => {
    const {left, right, top, bottom} = el.getBoundingClientRect();
    return {left, right, top, bottom};
  };
  const dimensions = images.map(img => {
    // A viewBox-only SVG can have a synthetic, rounded naturalWidth.
    if (img.src.startsWith('data:image/svg+xml;base64,')) {
      const svg = new DOMParser().parseFromString(atob(img.src.split(',')[1].split('#')[0]), 'image/svg+xml').documentElement;
      const box = svg.viewBox.baseVal;
      if (box.width) return {width:parseFloat(svg.getAttribute('width')) || box.width, ratio:box.width / box.height};
    }
    return {width:img.naturalWidth, ratio:img.naturalWidth / img.naturalHeight};
  });
  const frames = [];
  const max = root.scrollHeight - innerHeight;
  const report = {desktop, max, dimensions, frames, minLeft:Infinity, maxLeft:-Infinity};
  const inside = (a,b) => a.left >= b.left - 1 && a.right <= b.right + 1 && a.right > a.left;
  function sample(pass, time) {
    const toc = bounds(rail);
    const width = root.clientWidth;
    const content = blocks.map(bounds);
    const centers = content.map(b => (b.left + b.right) / 2);
    const figures = images.map(img => ({
      ...bounds(img), reading:img.closest('.lds-reading') && bounds(img.closest('.lds-reading')),
      media:bounds(img.parentElement), scrollWidth:img.parentElement.scrollWidth, clientWidth:img.parentElement.clientWidth
    }));
    const workbenches = benches.map(bounds);
    const links = [...rail.querySelectorAll('[aria-current="location"]')];
    const current = links.map(a => decodeURIComponent(a.hash.slice(1)));
    const threshold = headings.length && parseFloat(getComputedStyle(headings[0]).scrollMarginTop);
    const expected = max > 2 && scrollY >= max - 2 ? headings.at(-1)
      : headings.filter(h => bounds(h).top <= threshold + 1).at(-1) || headings[0];
    frames.push({pass,time,scrollY,scrollX,width,scrollWidth:root.scrollWidth,toc,content,centers,figures,workbenches,current,expected:expected?.id});
    report.minLeft = Math.min(report.minLeft, toc.left);
    report.maxLeft = Math.max(report.maxLeft, toc.left);
    if (toolkit) {
      const frame = frames.at(-1);
      frame.direction = !pass || pass === 'start' ? 'start' : scrollY > frames.at(-2).scrollY ? 'down' : 'up';
      frame.centerError = Math.max(...centers.map(x => Math.abs(x - width / 2)));
      frame.drift = report.maxLeft - report.minLeft;
    }
    if (desktop && report.maxLeft - report.minLeft > 1) return 'TOC horizontal drift';
    if (desktop && (getComputedStyle(rail).position !== 'sticky' || toc.top < 0 || toc.bottom > innerHeight + 1)) return 'TOC not sticky';
    const mobile = !desktop && compact;
    const expanded = toolkit ? !scripted || matchMedia('(min-width: 75rem)').matches : desktop;
    if (rail.open !== expanded || !inside(mobile ? bounds(compact) : toc,{left:0,right:width})) return 'TOC state';
    if (mobile && (toc.right !== toc.left || compact.disabled || compact.value ||
        compact.title !== '当前章节：' + [...compact.options].find(option => option.value === expected.id)?.textContent)) return 'compact TOC state';
    if (scripted && expected && (current.length !== 1 || current[0] !== expected.id)) return 'wrong or duplicate current location';
    if (desktop && scripted && expected) {
      if (toolkit) {
        const active = bounds(links[0]);
        if (active.top < toc.top - 1 || active.bottom > toc.bottom + 1) return 'current chapter out of rail';
      }
      const marker = getComputedStyle(links[0]);
      if (!parseFloat(marker.borderInlineStartWidth) || marker.borderInlineStartColor === 'rgba(0, 0, 0, 0)') return 'invisible current marker';
    }
    if (!centers.length || centers.some(x => Math.abs(x - width / 2) > 1)) return 'content off center';
    for (const [i,img] of images.entries()) {
      const media = img.parentElement;
      const b = figures[i];
      if (media.matches('.lds-figure-scroll[role="region"][aria-label][tabindex="0"]') && img.closest('figure.lds-wide')) continue;
      const reading = b.reading;
      if (!reading || !media.matches('.lds-figure-media') || img.closest('.lds-wide') ||
          !inside(b, reading) || !inside(b, b.media) || b.scrollWidth > b.clientWidth ||
          ['scroll','auto'].includes(getComputedStyle(media).overflowX)) return 'ordinary figure overflow #' + i;
      if (Math.abs((b.right - b.left) / dimensions[i].ratio - (b.bottom - b.top)) > 1) return 'figure aspect ratio #' + i;
    }
    if (workbenches.some((b,i) => !inside(b,{left:0,right:width}) || benches[i].scrollWidth > benches[i].clientWidth)) return 'workbench overflow';
    if ([...content,...workbenches,...figures].some(b => b.top < toc.bottom && b.bottom > toc.top && b.left < toc.right && b.right > toc.left)) return 'TOC overlaps content';
    if (scrollX || root.scrollWidth > width || rail.scrollWidth > rail.clientWidth) return 'horizontal overflow';
  }
  if (toolkit && !scripted) {
    // Timers and rAF are disabled in this document. The external frame
    // clock drives synchronous measurements, leaving page scripts disabled.
    window.readFrame = pass => {
      report.error ||= sample(pass, performance.now());
      return report.error;
    };
    window.readReport = () => report;
    window.readFrame('start');
  } else report.error = await new Promise(resolve => requestAnimationFrame(t => resolve(sample('start', t))));
  const targets = [];
  for (const [pass,step] of [['continuous',Math.floor(innerHeight / 5)],['fast',innerHeight]]) {
    const points = new Set([0,max]);
    for (let y = step; y < max; y += step) points.add(y);
    for (const el of [...images,...benches]) {
      const {top,bottom} = bounds(el);
      for (const edge of [top + scrollY - innerHeight,bottom + scrollY]) {
        for (const delta of [-8,8]) points.add(Math.round(Math.max(0,Math.min(max,edge + delta))));
      }
    }
    const down = [...points].sort((a,b) => a-b);
    for (const y of down.concat(down.slice().reverse())) {
      if (toolkit && !scripted) { targets.push([pass,y]); continue; }
      if (report.error) return report;
      if (y === scrollY || (toolkit && Math.abs(y-scrollY)<=0.5)) continue;
      report.error = await new Promise(resolve => {
        const timer = setTimeout(() => resolve('scroll stalled at target ' + y), toolkit ? 8000 : 2000);
        window.addEventListener('scroll', () => requestAnimationFrame(t => {
          clearTimeout(timer);
          resolve(sample(pass, t) || ((toolkit ? Math.abs(scrollY-y) > 0.5 : scrollY !== y) ? 'missed scroll target ' + y : undefined));
        }), {once:true});
        scrollTo({top:y,behavior:'instant'});
      });
    }
  }
  return toolkit && !scripted ? targets : report;
}

async function viewers(page, name, report, screenshot = capture) {
  for (const [i, trigger] of (await page.locator('figure .lds-figure-open:visible').all()).entries()) {
    await trigger.evaluate(el => { el.scrollIntoView({block:'center'}); el.focus(); });
    const position = () => trigger.evaluate(el => ({y:scrollY, top:el.getBoundingClientRect().top, focused:document.activeElement === el}));
    const before = await position();
    await screenshot(page, name + '-figure-' + i);
    await page.keyboard.press('Enter');
    const dialog = page.locator('dialog.lds-viewer[open]');
    await dialog.waitFor();
    await ready(page);
    const fit = dialog.getByRole('button',{name:'适屏'});
    assert.equal(await fit.getAttribute('aria-pressed'), 'true');
    await dialog.getByRole('button',{name:'原始尺寸'}).press('Enter');
    const width = await dialog.locator('img').evaluate(img => img.getBoundingClientRect().width);
    assert(Math.abs(width - report.dimensions[i].width) <= 1, 'viewer original width ' + width);
    if (flag==='--toolkit') {
      const stage=dialog.locator('.lds-viewer-stage');
      const info=await stage.evaluate(el=>({
        title:el.parentElement.getAttribute('aria-label'),
        caption:el.parentElement.querySelector('.lds-viewer-caption').textContent,
        x:el.scrollWidth-el.clientWidth,y:el.scrollHeight-el.clientHeight
      }));
      assert(info.title?.trim(),'missing figure name');
      if (info.x>1) await stage.press('ArrowRight');
      if (info.y>1) await stage.press('ArrowDown');
      if (info.x>1 || info.y>1) await page.waitForTimeout(300);
      const reach=await stage.evaluate(el=>({x:el.scrollLeft,y:el.scrollTop}));
      for (const axis of ['x','y']) assert(info[axis]<=1 || reach[axis]>0,'viewer arrow '+axis);
      report.dimensions[i].viewer={...info,reach};
    }
    await screenshot(page, name + '-original-' + i);
    await fit.press('Enter');
    if (flag==='--toolkit' && name.startsWith('390-')) await page.mouse.click(1,1);
    else if (i % 2 || (flag==='--toolkit' && name.startsWith('1440-'))) await dialog.getByRole('button',{name:'关闭'}).press('Enter');
    else await page.keyboard.press('Escape');
    await page.locator('dialog.lds-viewer').waitFor({state:'detached'});
    await ready(page);
    const after = await position();
    Object.assign(report.dimensions[i], {before,after,originalWidth:width});
    assert(after.focused && Math.abs(after.y-before.y) <= 1 && Math.abs(after.top-before.top) <= 1, 'viewer focus/position #' + i);
  }
  assert(report.dimensions.every(d => d.after), 'missing viewer trigger');
}

async function checkDetails(page) {
  assert.equal(await page.locator(`${folds}[open]`).count(), 0);
  for (const fold of await page.locator(folds).all()) {
    if (!await fold.isVisible()) continue;
    await fold.locator(':scope > summary').press('Space');
    assert(await fold.evaluate(el => el.open));
    await fold.locator(':scope > summary').press('Enter');
    assert(!await fold.evaluate(el => el.open));
  }
}

if (flag === '--toolkit') {
  await toolkitSmoke();
  process.exit(0);
}

const browser = await chromium.launch(launch);
try {
  for (const [width,height] of [[1920,1080],[1536,864],[1366,768],[1280,720],[1024,768],[390,844],[1440,900],[390,900],[320,900]]) {
    const name = `markdown-${width}x${height}`;
    const desktop = width >= 1200;
    let report = {};
    const context = await browser.newContext({offline:true,viewport:{width,height}});
    try {
      const {page, done} = await open(context);
      assert.equal(await page.locator(`${folds}[open]`).count(),0);
      // A future handout or answer may include ordinary figures as well.
      const folded = await page.locator('main details:not([open]):has(figure img)').elementHandles();
      for (const fold of folded) await fold.evaluate(el => { el.open = true; });
      await ready(page);
      report = await page.evaluate(sweep,desktop);
      assert(!report.error, name + ' ' + report.error + ' y=' + report.frames.at(-1).scrollY);
      await capture(page,name);
      await viewers(page,name,report);
      for (const fold of folded) await fold.evaluate(el => { el.open = false; });
      await geometry(page);
      const reading = await page.locator('main > .lds-reading').first().evaluate(el => el.getBoundingClientRect().width);
      if (width >= 1024) assert.equal(reading,696,'LDS Reading width');
      const summary = page.locator(`${toc} summary`);
      assert.equal(await page.locator(toc).evaluate(el => el.open), desktop);
      const compact = page.locator('.lds-compact-nav');
      if (desktop) {
        await summary.press('Enter');
        await geometry(page);
        assert.equal(await page.locator(toc).evaluate(el => el.open), false);
        await summary.press('Enter');
        assert(await page.locator(toc).evaluate(el => el.open));
        for (const card of await page.locator(`${toc} a`).all()) {
          assert(await card.evaluate(a => {
            const css = getComputedStyle(a);
            return css.textDecorationLine === 'none' && parseFloat(css.borderRadius) === 0 &&
              parseFloat(css.borderInlineStartWidth) === (a.hasAttribute('aria-current') ? 2 : 1) &&
              a.getBoundingClientRect().height >= 44;
          }), 'TOC rail style');
        }
      } else if (await compact.count()) {
        assert(await compact.isVisible() && await compact.isEnabled());
        assert(await summary.isHidden());
        assert.deepEqual(await compact.locator('option').evaluateAll(items => items.slice(1).map(item => item.value)),
          await page.locator('[data-mbi-toc-heading]').evaluateAll(items => items.map(item => item.id)));
      }
      const link = page.locator(`${toc} a`).last();
      if (await link.count()) {
        const target = (await link.getAttribute('href')).slice(1);
        if (desktop) await link.press('Enter');
        else await compact.selectOption(target);
        await page.waitForFunction(id => document.activeElement.id === id &&
          document.querySelector('.lds-toc [aria-current="location"]')?.getAttribute('href') === `#${id}`, target);
        assert.equal(await page.locator(toc).evaluate(el => el.open), desktop);
        await ready(page);
        assert.equal(await page.locator('.lds-toc [aria-current]').count(),1);
        assert(await page.evaluate(() => {
          const b = document.activeElement.getBoundingClientRect();
          return b.top >= document.querySelector('header').getBoundingClientRect().bottom - 1 && b.bottom <= innerHeight + 1;
        }), 'last TOC target hidden');
        await capture(page,name + '-last');
        const last = page.locator('main :is(summary,a[href],button:enabled,select:enabled,[tabindex="0"]):visible').last();
        if (await last.count()) {
          await last.focus();
          await page.keyboard.press('Shift+Tab');
          await page.keyboard.press('Tab');
          await ready(page);
          report.lastFocus = await last.evaluate(el => {
            const {top,bottom} = el.getBoundingClientRect();
            return {top,bottom,header:document.querySelector('header').getBoundingClientRect().bottom,focused:document.activeElement === el};
          });
          const {focused,top,bottom,header} = report.lastFocus;
          assert(focused && top >= header - 1 && bottom <= height + 1,'last control focus');
          await capture(page,name + '-focus');
        }
        await geometry(page);
      }
      await checkDetails(page);
      const handout = page.locator('.lds-header-tools a:not(.lds-header-lab)').first();
      if (await handout.count()) {
        await handout.press('Enter');
        await page.waitForFunction(() => document.activeElement.matches('[data-handout] > summary'));
      }
      const sub = page.locator('[data-mbi-toc-parent]').first();
      if (await sub.count()) {
        const anchor = await sub.getAttribute('id'), parent = await sub.getAttribute('data-mbi-toc-parent');
        await page.goto(`${url}#${encodeURIComponent(anchor)}`);
        await page.waitForFunction(id => document.querySelector('.lds-toc [aria-current="location"]')?.getAttribute('href') === `#${id}`, parent);
      }
      const deep = page.locator(`${folds} h3[id]`).first();
      if (await deep.count()) {
        const id = await deep.getAttribute('id');
        await page.goto(`${url}#${encodeURIComponent(id)}`);
        assert(await deep.isVisible(), `folded fragment ${id}`);
      }
      await page.goto(url, {waitUntil:'load'});
      await ready(page);
      const figure = page.locator('.lds-figure-scroll').first();
      if (await figure.count()) {
        await figure.scrollIntoViewIfNeeded();
        assert(await figure.locator('img').evaluate(el => el.complete && el.naturalWidth > 0));
        const overflows = await figure.evaluate(el => el.scrollWidth > el.clientWidth);
        if (overflows) {
          await figure.press('ArrowRight');
          await page.waitForFunction(() => document.activeElement.scrollLeft > 0);
          await figure.evaluate(el => { el.scrollLeft = 0; });
        }
      }
      for (const bench of await page.locator('[data-mbi-workbench]').all()) {
        const prediction = bench.locator('[data-mbi-prediction]');
        const step = bench.locator('[data-workbench-step]');
        const play = bench.locator('[data-workbench-play]');
        const next = bench.locator('[data-workbench-next]');
        const reset = bench.locator('[data-workbench-reset]');
        const rows = bench.locator('.lds-workbench-matrix tbody tr');
        assert.equal(await rows.count(),await bench.locator('[data-mbi-scenario] option').count());
        assert.equal(await bench.locator('.lds-workbench-panel').evaluate(el => el.getBoundingClientRect().width), reading);
        const initial = await step.textContent();
        await prediction.selectOption({index:1});
        await next.press('Enter');
        assert.notEqual(await step.textContent(), initial);
        const advanced = await step.textContent();
        await page.setViewportSize({width:desktop ? 390 : 1280,height});
        await ready(page);
        assert.equal(await step.textContent(), advanced);
        assert.equal(await page.locator(toc).evaluate(el => el.open), !desktop);
        await page.setViewportSize({width,height});
        await ready(page);
        assert.equal(await step.textContent(), advanced);
        assert(await prediction.inputValue());
        await bench.scrollIntoViewIfNeeded();
        await capture(page,name + '-workbench');
        await reset.press('Enter');
        assert.equal(await step.textContent(), initial);
        assert.equal(await prediction.inputValue(), '');
        await prediction.selectOption({index:1});
        await play.press('Enter');
        await bench.locator('[data-mbi-result]').waitFor({state:'visible'});
        if (flag === '--fixture') assert.match(await bench.locator('[data-mbi-diagnostic]').textContent(), /客户端状态不能代替订单表/);
        await reset.press('Enter');
        if (flag === '--fixture') {
          await bench.locator('[data-mbi-scenario]').selectOption('timeout-before-commit');
          await next.press('Enter');
          assert.match(await bench.locator('[data-mbi-diagnostic]').textContent(), /独立核对回滚和订单表/);
          assert.equal(await prediction.inputValue(), '');
          await reset.press('Enter');
          assert.equal(await bench.locator('[data-mbi-scenario]').inputValue(), 'timeout-before-commit');
        }
        await page.emulateMedia({reducedMotion:'reduce'});
        await page.waitForFunction(el => el.disabled, await play.elementHandle());
        await next.press('Enter');
        assert.notEqual(await step.textContent(), initial);
        await geometry(page);
        await page.emulateMedia({reducedMotion:'no-preference'});
      }
      await page.evaluate(() => window.scrollTo(0,0));
      await capture(page, `markdown-${width}`);
      done();
    } catch (error) {
      const page = context.pages()[0];
      report.failure = {error:String(error),position:await page?.evaluate(() => ({y:scrollY,x:scrollX,focus:document.activeElement.outerHTML.slice(0,160)}))};
      if (page) await capture(page,name + '-failure');
      throw error;
    } finally {
      fs.writeFileSync(path.join(shots,name + '.json'),JSON.stringify({htmlSha256,url,width,height,browser:browser.version(),...report}));
      await context.close();
    }
  }
  const context = await browser.newContext({offline:true,javaScriptEnabled:false,viewport:{width:320,height:900}});
  try {
    const {page, done} = await open(context);
    assert(await page.locator('main h1').isVisible());
    await geometry(page);
    await page.locator(`${toc} summary`).press('Enter');
    assert(await page.locator(toc).evaluate(el => el.open));
    await checkDetails(page);
    const fallback = page.getByText('静态轨迹与证据', {exact:true}).first();
    if (await fallback.count()) {
      assert.equal(await page.getByRole('button', {name:'下一步',exact:true}).count(), 0);
      await fallback.press('Enter');
      assert(await fallback.evaluate(el => el.parentElement.open));
    }
    done();
  } finally { await context.close(); }
  console.log(`C07 layout, deep links, folds, Workbench (if present), offline and no-JS PASS · Chromium ${browser.version()}`);
} finally { await browser.close(); }

const dir = fs.mkdtempSync(path.join(tmpdir(), 'mbi-zoom-'));
try {
  const extension = path.join(dir, 'extension');
  fs.mkdirSync(extension);
  fs.writeFileSync(path.join(extension, 'manifest.json'), JSON.stringify({manifest_version:3,name:'MBI browser zoom check',version:'1.0',background:{service_worker:'zoom.js'}}));
  fs.writeFileSync(path.join(extension, 'zoom.js'), 'chrome.runtime.onInstalled.addListener(() => {});');
  const context = await chromium.launchPersistentContext(path.join(dir, 'profile'), {
    ...launch, channel:'chromium', offline:true, viewport:null,
    args:[`--disable-extensions-except=${extension}`,`--load-extension=${extension}`,'--window-size=640,900']
  });
  try {
    const worker = context.serviceWorkers()[0] || await context.waitForEvent('serviceworker', {timeout:6000});
    const {page, done} = await open(context);
    const before = await page.evaluate(() => ({width:innerWidth,dpr:devicePixelRatio}));
    await worker.evaluate(async () => {
      const [tab] = await chrome.tabs.query({active:true,currentWindow:true});
      await chrome.tabs.setZoomSettings(tab.id, {mode:'automatic',scope:'per-tab'});
      await chrome.tabs.setZoom(tab.id, 2);
    });
    await page.waitForFunction(dpr => devicePixelRatio === 2 * dpr, before.dpr);
    const after = await page.evaluate(() => innerWidth);
    assert(Math.abs(before.width - after * 2) <= 2, `zoom should halve CSS width: ${before.width}/${after}`);
    await geometry(page);
    {
      const session = await context.newCDPSession(page);
      const {data} = await session.send('Page.captureScreenshot', {captureBeyondViewport:false});
      fs.writeFileSync(path.join(shots, 'markdown-zoom-200.png'), Buffer.from(data, 'base64'));
    }
    done();
    console.log(`C07 actual Chromium 200% zoom PASS · ${before.width} → ${after} CSS px`);
  } finally { await context.close(); }
} finally { fs.rmSync(dir, {recursive:true,force:true}); }

// Explicit m2.v1 branch for the Toolkit 1.0.0 standalone page. Positive
// runs use the moved, unmodified file. Geometry probes run in disposable tabs.
async function toolkitSmoke() {
  const fault = process.argv[4];
  // Export MBI_PAGE_PACKET=<functional packet.json> for both --toolkit commands.
  if (!process.env.MBI_PAGE_PACKET) console.warn('未指定 MBI_PAGE_PACKET，仅作开发探测。S7 请将其设为本席 packet.json 的绝对路径。');
  const packet = process.env.MBI_PAGE_PACKET && JSON.parse(fs.readFileSync(process.env.MBI_PAGE_PACKET,'utf8'));
  const sections = packet?.research.sections;
  const isolation = process.env.MBI_M2_07_B_BUILD;
  let navigationPlan;
  if (isolation) {
    assert(!packet, 'isolated navigation must not be attached to a production packet');
    const build = JSON.parse(fs.readFileSync(isolation, 'utf8'));
    assert(build.diagnosticOnly && !build.legacy && build.contract === 'mbi-m2-07-b-isolated@1');
    assert(build.products.some(product => product.form === 'enhanced' && product.mode === 'single' &&
      path.resolve(product.entry) === path.resolve(file) && product.sha256 === htmlSha256));
    navigationPlan = verifyInputAndOutput(build);
    assert.deepEqual(fs.readFileSync(path.join(build.workingDirectory, 'expectations.json')),
      fs.readFileSync(new URL('../tests/fixtures/m2-07-b/expectations.json', import.meta.url)));

  }
  assert(!fault || ['drift','oversize'].includes(fault));
  new TextDecoder('utf-8',{fatal:true}).decode(fs.readFileSync(file));
  const browser = await chromium.launch({...launch,chromiumSandbox:true});
  const result = {htmlSha256,url,browser:browser.version(),fault,checks:[],failures:[],cells:[],
    taskId:packet?.taskId,pageId:packet?.pageId};
  const dir = fs.mkdtempSync(path.join(tmpdir(),'mbi-toolkit-'));
  const clock = await browser.newPage({offline:true});
  async function runCell([width,height,mode],scripted) {
    const name = [width,height,mode,scripted?'on':'off'].join('-');
    const cell = {name,width,height,mode,scripted,htmlSha256,url,taskId:packet?.taskId,pageId:packet?.pageId,
      requests:[],errors:[],downloads:[],screenshots:[]};
    result.cells.push(cell);
    const settings = {offline:true,javaScriptEnabled:scripted,reducedMotion:'reduce'};
    const zoom = mode === 'zoom';
    const context = zoom ? await chromium.launchPersistentContext(path.join(dir,name),{
      ...settings,...launch,chromiumSandbox:true,channel:'chromium',viewport:null,
      args:[`--disable-extensions-except=${dir}/ext`,`--load-extension=${dir}/ext`,`--window-size=${width*2},${height*2}`]
    }) : await browser.newContext({...settings,viewport:{width,height}});
    context.setDefaultTimeout(15000);
    const page = await context.newPage();
    const session = await context.newCDPSession(page);
    const screenshot = async (target,stem) => {
      if (!zoom) return capture(target,stem);
      // Playwright may clip in CSS coordinates at native browser zoom.
      // Capture the compositor surface with no document-space clip.
      const {data}=await session.send('Page.captureScreenshot',{format:'png',captureBeyondViewport:false});
      fs.writeFileSync(path.join(shots,stem+'.png'),Buffer.from(data,'base64'));
    };
    const shot = async (label,target=page) => {
      const filename = name+'-'+label+'.png';
      await screenshot(target,name+'-'+label);
      cell.screenshots.push(filename);
    };
    const tick = () => clock.evaluate(()=>new Promise(resolve=>requestAnimationFrame(resolve)));
    try {
      // Probe before file navigation. Record the failed request separately.
      const [probe] = await Promise.all([
        page.waitForEvent('requestfailed'),
        page.evaluate(()=>fetch('https://offline-probe.invalid/').catch(()=>{}))
      ]);
      cell.offline = probe.failure().errorText;
      assert.equal(cell.offline,'net::ERR_INTERNET_DISCONNECTED');
      context.on('weberror',e=>cell.errors.push(e.error().message));
      context.on('console',e=>{if (e.type()==='error') cell.errors.push(e.text());});
      context.on('requestfailed',r=>cell.errors.push(r.failure().errorText));
      context.on('request',r=>{
        cell.requests.push(r.url().startsWith('data:') ? r.url().slice(0,100) : r.url());
        if (r.url().split('#')[0]!==url && !r.url().startsWith('data:')) cell.errors.push(r.url());
      });
      await page.goto(url);
      await page.bringToFront();
      await session.send('Network.emulateNetworkConditions',{offline:true,latency:0,downloadThroughput:0,uploadThroughput:0});
      const metrics = ()=>page.evaluate(()=>({width:innerWidth,height:innerHeight,dpr:devicePixelRatio,
        font:parseFloat(getComputedStyle(document.documentElement).fontSize),online:navigator.onLine,
        reduced:matchMedia('(prefers-reduced-motion:reduce)').matches}));
      cell.before = await metrics();
      if (zoom) {
        const worker = context.serviceWorkers()[0] || await context.waitForEvent('serviceworker');
        cell.nativeZoom = await worker.evaluate(async()=>{
          const [tab] = await chrome.tabs.query({active:true,currentWindow:true});
          await chrome.tabs.setZoomSettings(tab.id,{mode:'automatic',scope:'per-tab'});
          await chrome.tabs.setZoom(tab.id,2);
          return chrome.tabs.getZoom(tab.id);
        });
        assert.equal(cell.nativeZoom,2);
      }
      if (mode==='font') await page.evaluate(()=>{document.documentElement.style.fontSize='200%';});
      await page.evaluate(async()=>{
        await document.fonts.ready;
        await Promise.all([...document.images].map(i=>i.decode()));
      });
      await tick();
      cell.after = await metrics();
      assert.equal(cell.after.width,width);
      assert.equal(cell.after.online,false);
      assert(cell.after.reduced);
      if (zoom) {
        assert.equal(cell.after.dpr,cell.before.dpr*2);
        assert.equal(cell.before.width,width*2);
      }
      if (mode==='font') assert.equal(cell.after.font,cell.before.font*2);
      if (scripted) await page.waitForFunction(()=>[...document.querySelectorAll('[data-workbench]')].every(b=>b.dataset.state==='ready'));
      cell.initial = await page.evaluate(()=>{
        const root = document.querySelector('main[id="toolkit:content"] > article.lds-reading');
        const ids = [...document.querySelectorAll('[id]')].map(el=>el.id);
        const links = [...document.links];
        const invalid = links.filter(a=>a.hash && a.getAttribute('href').startsWith('#')
          ? !ids.includes(decodeURIComponent(a.hash.slice(1))) : !a.download && !/^https?:/.test(a.protocol));
        const embedded = [...document.querySelectorAll('img,script,link,iframe,video,audio,source,object')].every(el=>
          el.matches('img') ? el.alt && el.src.startsWith('data:image/') : el.matches('script:not([src])'));
        return {charset:document.characterSet,embedded,css:document.querySelectorAll('style').length,
          script:document.scripts.length,title:root.querySelector('h1').innerText,
          invalid:invalid.map(a=>a.href),unique:new Set(ids).size===ids.length,
          headings:[...root.querySelectorAll('h2')].map(h=>h.id),
          labels:[...root.querySelectorAll('h2')].map(h=>h.textContent.trim()),
          codeHeadings:[...root.querySelectorAll('pre code')].map(c=>[...root.querySelectorAll('h2')]
            .findLast(h=>h.compareDocumentPosition(c)&Node.DOCUMENT_POSITION_FOLLOWING)?.id),
          shown:[...root.querySelectorAll('h2')].filter(h=>!h.closest('details:not([open])') && h.getBoundingClientRect().height>0).map(h=>h.innerText),
          closed:[...root.querySelectorAll('h2')].filter(h=>h.closest('details:not([open])')).map(h=>h.textContent),
          openCode:[...root.querySelectorAll('pre code')].filter(c=>!c.closest('details:not([open])')).length,
          toc:[...document.querySelectorAll('.lds-toc a')].map(a=>decodeURIComponent(a.hash.slice(1))),
          folded:[...root.querySelectorAll('details:not([open])')].map(d=>d.querySelector('summary').innerText),
          expanded:root.querySelectorAll('details[open]').length,
          mounted:root.querySelectorAll('[data-workbench][data-state]').length,
          benches:root.querySelectorAll('[data-workbench]').length};
      });
      const initial = cell.initial;
      assert(initial.charset==='UTF-8' && initial.css && initial.script && initial.embedded && initial.title && initial.unique);
      assert.deepEqual(initial.invalid,[]);
      if (navigationPlan) {
        assert.deepEqual(initial.toc, navigationPlan.teachingChapters, 'D03 declared teaching directory');
        assert(navigationPlan.handoutChildren.every(id => !initial.toc.includes(id)) &&
          !initial.toc.includes(navigationPlan.handout), 'D07 handout subtree');
      } else {
        assert(initial.headings.length && initial.headings.every(id=>id && initial.toc.includes(id)));
      }
      assert.equal(initial.mounted,scripted ? initial.benches : 0);
      assert.equal(initial.openCode,0,'source details must be closed');
      const byLabel=label=>initial.headings[initial.labels.indexOf(label)];
      const source=byLabel(sections?.source) || initial.codeHeadings.find(id=>initial.labels[initial.headings.indexOf(id)]?.includes('源码'))
        || initial.codeHeadings[0] || byLabel(sections?.answers);
      cell.navigationPlan = navigationPlan && { shortcut: navigationPlan.handoutShortcut,
        handout: navigationPlan.handout, sourceFile: navigationPlan.sources[0].name, current: navigationPlan.teachingChapters.at(-1) };
      cell.roles = navigationPlan ? {question:navigationPlan.question, handout:navigationPlan.handoutShortcut,
        source:navigationPlan.source} : {question:byLabel(sections?.question || initial.shown[0]),handout:byLabel(sections?.handout || initial.closed[0]),source};
      assert(!initial.expanded && initial.shown.length && initial.closed.length>=2,
        'expected visible questions and separately folded answers and handout');
      await shot('start');
      const disclosures = page.locator('main details');
      for (const d of await disclosures.all()) {
        const summary = d.locator(':scope > summary');
        await summary.press('Enter');
        assert(await d.evaluate(el=>el.open));
      }
      await page.evaluate(()=>scrollTo(0,0));
      if (fault) await page.evaluate(kind=>{
        if (kind==='drift') addEventListener('scroll',()=>{document.querySelector('.lds-toc').style.translate=scrollY>0?'5px':'0';});
        else document.querySelector('figure .lds-figure-media img').style.setProperty('min-inline-size','125%','important');
      },fault);
      await tick();
      const frames = await page.evaluate(sweep,{scripted});
      if (!scripted) {
        let previous = 0;
        for (const [pass,y] of frames) {
          if (y===previous) continue;
          previous=y;
          await page.evaluate(y=>scrollTo({top:y,behavior:'instant'}),y);
          await tick();
          if (await page.evaluate(pass=>window.readFrame(pass),pass)) break;
        }
      }
      const report = scripted ? frames : await page.evaluate(()=>window.readReport());
      cell.track = name+'.json';
      fs.writeFileSync(path.join(shots,cell.track),JSON.stringify({name,htmlSha256,url,scripted,width,height:cell.after.height,
        taskId:packet?.taskId,pageId:packet?.pageId,...report}));
      cell.frames = report.frames.length;
      cell.error = report.error;
      assert(!report.error,report.error+' y='+report.frames.at(-1).scrollY);
      assert(!fault,'fault escaped');
      assert(report.max>0 && report.frames.at(-1).scrollY===0,'missing return sweep');
      await geometry(page);
      cell.style = await page.evaluate(toolkitStyles);
      assert(cell.style.minimum>=4.5 && (!scripted || cell.style.marker>=3),'contrast');
      if (scripted) {
        await viewers(page,name,report,screenshot);
        cell.viewers=report.dimensions;
      }
      await toolkitControls(page,cell,shot);
      const lost=cell.cases?.find(c=>c.resize && !c.resize.visible);
      assert(!lost,'workbench focus after resize '+JSON.stringify(lost?.resize));
      assert.deepEqual(cell.errors,[]);
      result.checks.push(name);
    } catch (e) {
      cell.failure = String(e);
      result.failures.push({name,error:cell.failure,stack:e.stack});
      await shot('failure');
      console.error(name,e.stack);
    } finally {
      fs.writeFileSync(path.join(shots,name+'-actions.json'),JSON.stringify(cell));
      await context.close();
      console.log(name,cell.frames,cell.failure||'PASS');
    }
  }
  try {
    fs.mkdirSync(path.join(dir,'ext'));
    fs.writeFileSync(path.join(dir,'ext/manifest.json'),JSON.stringify({manifest_version:3,name:'T12 zoom',version:'1.0',background:{service_worker:'zoom.js'}}));
    fs.writeFileSync(path.join(dir,'ext/zoom.js'),'chrome.runtime.onInstalled.addListener(()=>{});');
    const sizes=[[1920,1080],[1536,864],[1366,768],[1280,720],[1024,768],[390,844],[320,640],
      [1440,900],[1600,900],[2560,1440],[1199,900],[1200,900],[1201,900],[767,900],[768,900],
      [769,900],[479,900],[480,900],[481,900],[1440,639],[1440,640],[1440,641]];
    const matrix=[...sizes.map(([w,h])=>[w,h,'standard']),[1440,900,'font'],[320,640,'font'],[320,450,'zoom']];
    if (fault) await runCell(matrix[0],true);
    else {
      const todo = matrix.flatMap(size=>[true,false].map(js=>[size,js]));
      async function next() {while(todo.length) await runCell(...todo.shift());}
      await Promise.all(Array.from({length:4},next));
    }
    assert.equal(createHash('sha256').update(fs.readFileSync(file)).digest('hex'),htmlSha256);
    assert.deepEqual(result.failures,[]);
  } finally {
    fs.writeFileSync(path.join(shots,'smoke.json'),JSON.stringify(result));
    await browser.close();
    fs.rmSync(dir,{recursive:true,force:true});
  }
}

function toolkitStyles() {
  const root = getComputedStyle(document.documentElement);
  const colors = {};
  for (const name of root) if (name.startsWith('--') && /^#[\da-f]{6}$/i.test(root.getPropertyValue(name))) {
    colors[name]=root.getPropertyValue(name);
  }
  const luminance = rgb => rgb.match(/\d+/g).slice(0,3).map(Number).reduce((s,c,i)=>{
    const v=c/255;
    return s+[.2126,.7152,.0722][i]*(v<=.04045?v/12.92:((v+.055)/1.055)**2.4);
  },.05);
  const contrast = (a,b)=>Math.max(luminance(a),luminance(b))/Math.min(luminance(a),luminance(b));
  function sample(el) {
    const css=getComputedStyle(el);
    let background=el;
    while (background && getComputedStyle(background).backgroundColor==='rgba(0, 0, 0, 0)') {
      background=background.parentElement || background.getRootNode().host;
    }
    const bg=background ? getComputedStyle(background).backgroundColor : 'rgb(255,255,255)';
    const {width,height}=el.getBoundingClientRect();
    return {tag:el.tagName,fg:css.color,bg,ratio:contrast(css.color,bg),size:css.fontSize,width,height};
  }
  const elements=[...document.querySelectorAll('article :is(h1,h2,p,summary,a,td,th,code),.lds-toc a')];
  for (const bench of document.querySelectorAll('[data-state="ready"]')) {
    elements.push(...bench.shadowRoot.querySelectorAll('label,button:enabled,output,select:enabled'));
  }
  const actual=elements.filter(el=>el.getBoundingClientRect().width).map(sample);
  const current=document.querySelector('.lds-toc a[aria-current]');
  const marker=current ? contrast(getComputedStyle(current).borderInlineStartColor,sample(current).bg) : null;
  return {colors,actual,minimum:Math.min(...actual.map(s=>s.ratio)),marker:marker??undefined};
}

async function toolkitControls(page,cell,shot) {
  const {scripted,width,height,mode}=cell;
  cell.reading = await page.locator('article').innerText();
  cell.sources = [];
  for (const block of await page.locator('pre code').all()) {
    const selected = await block.evaluate(el=>{
      getSelection().selectAllChildren(el);
      return {text:el.textContent,selected:getSelection().toString()};
    });
    assert.equal(selected.selected,selected.text,'source selection differs from displayed code');
    if (scripted) {
      const button=block.locator('xpath=../..').getByRole('button',{name:/^(复制|已复制|请手动复制)$/});
      if (await button.count()) {
        await button.press('Enter');
        await button.filter({hasText:/已复制|请手动复制/}).waitFor();
        selected.copy=await button.textContent();
      }
    }
    cell.sources.push(selected);
  }
  cell.scrolls=[];
  for (const el of await page.locator('pre,.lds-table-scroll,.lds-figure-scroll').all()) {
    const max = await el.evaluate(e=>e.scrollWidth-e.clientWidth);
    if (max<=0) continue;
    await el.evaluate(e=>{e.scrollLeft=0;});
    await el.press('ArrowRight');
    await page.waitForTimeout(300);
    const reach=await el.evaluate(e=>{
      const key=e.scrollLeft;
      e.scrollLeft=e.scrollWidth;
      const last=e.scrollLeft;
      e.scrollLeft=0;
      return {key,last};
    });
    cell.scrolls.push({max,...reach});
    assert(reach.key>0 && Math.abs(reach.last-max)<=1,'local horizontal scroll');
  }
  for (const link of await page.locator('a[download]').all()) {
    const name=await link.getAttribute('download');
    assert(name && path.basename(name)===name && !['.','..'].includes(name));
    const [item]=await Promise.all([page.waitForEvent('download'),link.press('Enter')]);
    assert.equal(item.suggestedFilename(),name);
    const folder=fs.mkdtempSync(path.join(shots,'download-'));
    const saved=path.join(folder,name);
    await item.saveAs(saved);
    const bytes=fs.readFileSync(saved);
    const data=await link.getAttribute('href');
    assert(/^data:.*?;base64,/.test(data) && bytes.equals(Buffer.from(data.split(',')[1],'base64')));
    cell.downloads.push({name,saved:path.relative(shots,saved),size:bytes.length,sha256:createHash('sha256').update(bytes).digest('hex')});
  }
  const rail=page.locator('.lds-toc'),summary=rail.locator('summary');
  if (scripted) {
    if (!await rail.evaluate(e=>e.open)) await summary.press('Enter');
    await rail.locator('a').first().press('Escape');
    assert(await summary.evaluate(e=>!e.parentElement.open && document.activeElement===e));
    await geometry(page);
    await summary.press('Enter');
  }
  const last=rail.locator('a').last();
  await last.press('Enter');
  await page.waitForTimeout(100);
  cell.end=await toolkitFocus(page);
  assert.equal(cell.end.fragment,cell.initial.toc.at(-1));
  if (scripted) assert(cell.end.focus===cell.end.fragment && cell.end.visible,'end heading focus');
  await shot('end');
  const control=page.locator('article :is(button:enabled,a[href],select:enabled,summary,[tabindex="0"]):visible').last();
  await control.focus();
  await page.keyboard.press('Shift+Tab');
  await page.keyboard.press('Tab');
  const focus = await control.evaluate(el=>{
    const {top,bottom}=el.getBoundingClientRect();
    return {top,bottom,active:el===document.activeElement,height:innerHeight,outline:getComputedStyle(el).outline};
  });
  cell.focus=focus;
  assert(focus.active && focus.top>=-1 && focus.bottom<=focus.height+1,'last control focus');
  if (scripted) {
    cell.cases=[];
    for (const [instance,host] of (await page.locator('[data-workbench]').all()).entries()) {
      await toolkitCases(page,host,cell,shot,instance);
    }
  }
  if (mode==='standard' && (width===320 || (width===1440 && height===900))) {
    cell.history=[];
    for (const delay of [350,1250]) {
      for (const tab of [false,true]) await toolkitHistory(page,cell,delay,tab,shot);
    }
    const mismatch=cell.history.find(row=>!row.match);
    assert(!mismatch,'F01 '+JSON.stringify(mismatch));
  }
}

async function toolkitFocus(page) {
  return page.evaluate(()=>{
    const fragment=decodeURIComponent(location.hash.slice(1));
    const title=document.getElementById(fragment);
    const rect=title?.getBoundingClientRect();
    const el=document.activeElement;
    const activeIndex=[...document.querySelectorAll('summary,a[href],button,input,select,pre[tabindex]')].indexOf(el);
    return {url:location.href,fragment,activeIndex,focus:el.id||el.tagName,y:scrollY,top:rect?.top,bottom:rect?.bottom,
      visible:!!rect && rect.height>0 && rect.top>=-1 && rect.bottom<=innerHeight+1,
      expanded:[...document.querySelectorAll('main details[open] h2')].map(e=>e.id),
      current:[...document.querySelectorAll('.lds-toc a[aria-current="location"]')].map(a=>decodeURIComponent(a.hash.slice(1))),
      openPreviews:document.querySelectorAll('main details.ltk-preview[open]').length};
  });
}

async function toolkitHistory(page,cell,delay,tab,shot) {
  const {question:task,handout,source}=cell.roles;
  assert(task && handout && source && new Set([task,handout,source]).size===3,'F01 needs three distinct chapters');
  const observe=async(action,target,tabPage=page)=>{
    await tabPage.waitForTimeout(delay);
    const state=await toolkitFocus(tabPage);
    const previous=cell.history.at(-1);
    const record={action,target,delay,tab,fresh:tabPage!==page,...state};
    cell.history.push(record);
    await shot(['history',delay,Number(tab),action].join('-'),tabPage);
    record.fragmentMatch=state.fragment===target;
    // When the reader deliberately moved to a control with Tab, the shell
    // must not take focus back from that control on the history event.
    const retained=tab && ['back','forward','back-again'].includes(action)
      && state.activeIndex>=0 && state.activeIndex===previous.afterTab.activeIndex;
    record.retained=retained;
    const multi=!['source','back','forward'].includes(action) ||
      [handout,source].every(id=>state.expanded.includes(id));
    const mapped = cell.navigationPlan;
    const expectedCurrent = target === handout ? mapped?.current : target;
    let structural = !mapped ? multi :
      (target === handout ? state.expanded.includes(mapped.handout) : target !== source || state.openPreviews > 0);
    if (mapped && !cell.scripted && [handout, source].includes(target)) {
      const summary = target === handout ? tabPage.locator('summary[id=' + JSON.stringify(handout) + ']') :
        await sourceSummary(tabPage, mapped.sourceFile);
      record.disclosure = await openNativeDisclosure(summary, delay === 350 ? 'Space' : 'click');
      const first = action === 'handout' || action === 'source';
      structural = record.disclosure.after.open && record.disclosure.after.readable &&
        (!first || !record.disclosure.before.open);
    }
    const currentMatches = !mapped || !cell.scripted ||
      (state.current.length === 1 && state.current[0] === expectedCurrent);
    if (tab) {
      await tabPage.keyboard.press('Tab');
      record.afterTab=await toolkitFocus(tabPage);
    }
    record.match=structural && currentMatches && record.fragmentMatch && state.visible &&
      (!cell.scripted || state.focus===target || retained);
  };
  const choose=async(action,id)=>{
    if (cell.navigationPlan && id === handout) {
      await chooseHandoutEntry(page, id);
      await observe(action,id);
      return;
    }
    const nav=page.locator('.lds-toc');
    if (!await nav.evaluate(el=>el.open)) await nav.locator('summary').press('Enter');
    await (await uniqueFragment(nav, id)).press('Enter');
    await observe(action,id);
  };
  await page.goto('about:blank');
  await page.goto(url);
  await choose('question',task);
  await choose('handout',handout);
  await choose('source',source);
  await page.goBack(); await observe('back',handout);
  await page.goForward(); await observe('forward',source);
  await page.reload(); await observe('refresh',source);
  await choose('reselect',source);
  await page.goBack(); await observe('back-again',handout);
  await choose('recover',handout);
  for (const [i,target] of [handout,source].entries()) {
    const fresh=await page.context().newPage();
    try {
      await fresh.goto(url+'#'+encodeURIComponent(target));
      await fresh.bringToFront();
      await observe('deep-'+i,target,fresh);
    } finally {
      await fresh.close();
      await page.bringToFront();
    }
  }
}

async function toolkitCases(page,host,cell,shot,instance) {
  // Prefer the shared MBI hooks. Toolkit mounts the lesson controls in
  // open shadow roots, so keyboard locators are scoped to each instance.
  const choice=host.locator('select:is(#case,[data-mbi-scenario])');
  const prediction=host.locator('select:is(#prediction,[data-mbi-prediction])');
  const reset=host.locator('button:is(#reset,[data-workbench-reset])');
  const play=host.locator('button:is(#play,[data-workbench-play])');
  const step=host.locator('button:is(#step,[data-workbench-next])');
  const trace=host.locator('#trace,[data-workbench-step]');
  const names=await choice.locator('option').evaluateAll(options=>options.map(o=>o.value));
  assert(names.length && new Set(names).size===names.length,'missing or duplicate case selectors');
  for (const [index,name] of names.entries()) {
    const record={instance,index,name,steps:[]};
    cell.cases.push(record);
    await choice.selectOption(name);
    record.start=await trace.innerText();
    assert.equal(await prediction.inputValue(),'');
    assert(await step.isDisabled() && await play.isDisabled());
    await prediction.selectOption({index:1});
    await play.press('Enter');
    record.play=await play.innerText();
    assert.match(record.play,/暂停/);
    await play.press('Enter');
    record.pause=await play.innerText();
    assert.match(record.pause,/播放/);
    await reset.press('Enter');
    assert.equal(await trace.innerText(),record.start);
    await prediction.selectOption({index:1});
    record.prediction=await prediction.inputValue();
    while (!await step.isDisabled()) {
      const before=await trace.innerText();
      await step.press('Enter');
      const state=await trace.innerText();
      assert(state!==before && record.steps.length<100,'step did not advance');
      record.steps.push(state);
      if (record.steps.length===1) {
        if ([320,1440].includes(cell.width) && cell.mode!=='zoom') {
          record.before=await step.evaluate(el=>{
            const {top,bottom}=el.getBoundingClientRect();
            return {top,bottom,width:innerWidth,height:innerHeight,focused:el===el.getRootNode().activeElement};
          });
          await page.setViewportSize({width:cell.width===320 ? 1440 : 320,height:cell.height});
          await ready(page);
          record.resize=await step.evaluate(el=>{
            const {top,bottom}=el.getBoundingClientRect();
            return {top,bottom,width:innerWidth,height:innerHeight,focused:el===el.getRootNode().activeElement};
          });
          record.resize.trace=await trace.innerText();
          record.resize.prediction=await prediction.inputValue();
          await shot('resize-'+instance+'-'+index);
          const {top,bottom,height,focused}=record.resize;
          record.resize.visible=focused && top>=-1 && bottom<=height+1;
          await page.keyboard.press('Tab');
          await page.keyboard.press('Shift+Tab');
          record.resize.returned=await step.evaluate(el=>el===el.getRootNode().activeElement);
          await page.setViewportSize({width:cell.width,height:cell.height});
          await ready(page);
        }
        const fold=page.locator('main details summary').first();
        await fold.press('Enter'); await fold.press('Enter');
        assert.equal(await trace.innerText(),state);
        assert.equal(await prediction.inputValue(),record.prediction);
      }
    }
    assert(record.steps.length>0);
    await shot('case-'+instance+'-'+index);
    await reset.press('Enter');
    record.reset=await trace.innerText();
    assert.equal(record.reset,record.start);
    record.resetChoice=await choice.inputValue();
    record.resetPrediction=await prediction.inputValue();
    assert.equal(record.resetChoice,name);
    assert.equal(record.resetPrediction,'');
    await prediction.selectOption({index:1});
    await play.press('Enter');
    if (names.length>1) await choice.selectOption(names[(index+1)%names.length]);
    else await reset.press('Enter');
    record.switched={name:await choice.inputValue(),prediction:await prediction.inputValue(),play:await play.innerText()};
    assert.equal(record.switched.prediction,'');
    assert.match(record.switched.play,/播放/);
  }
}
