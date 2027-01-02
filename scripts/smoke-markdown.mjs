#!/usr/bin/env node
import assert from 'node:assert/strict';
import fs from 'node:fs';
import {createHash} from 'node:crypto';
import {createRequire} from 'node:module';
import {tmpdir} from 'node:os';
import path from 'node:path';
import {pathToFileURL} from 'node:url';

const require = createRequire(import.meta.url);
const [file, flag] = process.argv.slice(2);
if (!file || file === '--help') {
  console.log('Usage: node scripts/smoke-markdown.mjs <preview.html> [--fixture]');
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
  const root = document.documentElement;
  const rail = document.querySelector('.lds-toc');
  const compact = document.querySelector('.lds-compact-nav');
  const blocks = [...document.querySelectorAll('main > :is(.lds-reading,.lds-wide,.lds-workbench)')];
  const headings = [...document.querySelectorAll('[data-mbi-toc-heading]')];
  const images = [...document.querySelectorAll('main figure img')];
  const benches = [...document.querySelectorAll('[data-mbi-workbench]')];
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
    if (desktop && report.maxLeft - report.minLeft > 1) return 'TOC horizontal drift';
    if (desktop && (getComputedStyle(rail).position !== 'sticky' || toc.top < 0 || toc.bottom > innerHeight + 1)) return 'TOC not sticky';
    const mobile = !desktop && compact;
    if (rail.open !== desktop || !inside(mobile ? bounds(compact) : toc,{left:0,right:width})) return 'TOC state';
    if (mobile && (toc.right !== toc.left || compact.disabled || compact.value ||
        compact.title !== '当前章节：' + [...compact.options].find(option => option.value === expected.id)?.textContent)) return 'compact TOC state';
    if (expected && (current.length !== 1 || current[0] !== expected.id)) return 'wrong or duplicate current location';
    if (desktop && expected) {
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
  report.error = await new Promise(resolve => requestAnimationFrame(t => resolve(sample('start', t))));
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
      if (report.error) return report;
      if (y === scrollY) continue;
      report.error = await new Promise(resolve => {
        const timer = setTimeout(() => resolve('scroll stalled at target ' + y), 2000);
        window.addEventListener('scroll', () => requestAnimationFrame(t => {
          clearTimeout(timer);
          resolve(sample(pass, t) || (scrollY !== y ? 'missed scroll target ' + y : undefined));
        }), {once:true});
        scrollTo({top:y,behavior:'instant'});
      });
    }
  }
  return report;
}

async function viewers(page, name, report) {
  for (const [i, trigger] of (await page.locator('figure .lds-figure-open:visible').all()).entries()) {
    await trigger.evaluate(el => { el.scrollIntoView({block:'center'}); el.focus(); });
    const position = () => trigger.evaluate(el => ({y:scrollY, top:el.getBoundingClientRect().top, focused:document.activeElement === el}));
    const before = await position();
    await capture(page, name + '-figure-' + i);
    await page.keyboard.press('Enter');
    const dialog = page.locator('dialog.lds-viewer[open]');
    await dialog.waitFor();
    await ready(page);
    const fit = dialog.getByRole('button',{name:'适屏'});
    assert.equal(await fit.getAttribute('aria-pressed'), 'true');
    await dialog.getByRole('button',{name:'原始尺寸'}).press('Enter');
    const width = await dialog.locator('img').evaluate(img => img.getBoundingClientRect().width);
    assert(Math.abs(width - report.dimensions[i].width) <= 1, 'viewer original width ' + width);
    await capture(page, name + '-original-' + i);
    await fit.press('Enter');
    if (i % 2) await dialog.getByRole('button',{name:'关闭'}).press('Enter');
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
      for (const fold of await page.locator('details[data-handout]').all()) {
        const id = await fold.locator(':scope > .lds-disclosure-content > h2[id]').getAttribute('id');
        assert(id, 'missing handout heading id');
        const href = `a[href=${JSON.stringify('#' + id)}]:visible`;
        const header = page.locator(`.lds-header-tools ${href}`);
        const entry = await header.count() ? header : page.locator(`main ${href}`);
        assert.equal(await entry.count(), 1, `unique handout entry for ${id}`);
        await entry.press('Enter');
        await page.waitForFunction(target => {
          const details = document.getElementById(target).closest('details[data-handout]');
          return details.open && document.activeElement === details.querySelector(':scope > summary');
        }, id);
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
