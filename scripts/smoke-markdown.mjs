#!/usr/bin/env node
import assert from 'node:assert/strict';
import fs from 'node:fs';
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
const shots = process.env.MBI_SCREENSHOT_DIR;
if (shots) fs.mkdirSync(shots, {recursive:true});
const capture = (page, name) => shots && page.screenshot({path:path.join(shots, `${name}.png`)});
const folds = 'details:is([data-handout], [data-review-answer], [data-source], [data-pseudocode])';
const toc = '.lds-toc';
async function open(context) {
  const errors = [];
  const page = await context.newPage();
  page.on('pageerror', e => errors.push(e.message));
  page.on('console', e => { if (e.type() === 'error') errors.push(e.text()); });
  page.on('requestfailed', r => errors.push(`${r.url()}: ${r.failure()?.errorText}`));
  page.on('request', r => { if (!r.url().startsWith(url) && !r.url().startsWith('data:')) errors.push(r.url()); });
  await page.goto(url, {waitUntil:'load'});
  return {page, done: () => assert.deepEqual(errors, [], 'standalone file: no failed or external requests or console errors')};
}

async function geometry(page) {
  const {width, scroll, centers} = await page.evaluate(() => ({
    width: innerWidth, scroll: document.documentElement.scrollWidth,
    centers: [...document.querySelectorAll('main > :is(.lds-reading, .lds-wide, .lds-workbench)')].map(el => {
      const {left, width} = el.getBoundingClientRect();
      return left + width / 2;
    })
  }));
  assert(scroll <= width + 1, `page horizontal overflow: ${scroll}/${width}`);
  assert(centers.length && centers.every(center => Math.abs(center - width / 2) <= 1), `off-center content at ${width}px: ${centers}`);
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
  for (const width of [1440, 390, 320]) {
    const context = await browser.newContext({offline:true,viewport:{width,height:900}});
    try {
      const {page, done} = await open(context);
      await geometry(page);
      const summary = page.locator(`${toc} summary`);
      const desktop = width === 1440;
      assert.equal(await page.locator(toc).evaluate(el => el.open), desktop);
      await summary.press('Enter');
      await geometry(page);
      assert.equal(await page.locator(toc).evaluate(el => el.open), !desktop);
      if (desktop) await summary.press('Enter');
      const link = page.locator(`${toc} a`).last();
      if (await link.count()) {
        const target = (await link.getAttribute('href')).slice(1);
        await link.press('Enter');
        await page.waitForFunction(id => document.activeElement.id === id &&
          document.querySelector('.lds-toc [aria-current="location"]')?.getAttribute('href') === `#${id}`, target);
        assert.equal(await page.locator(toc).evaluate(el => el.open), desktop);
        await geometry(page);
      }
      await checkDetails(page);
      const handout = page.locator('header a[href^="#"]').first();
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
      const bench = page.locator('[data-mbi-workbench]').first();
      if (await bench.count()) {
        const prediction = bench.locator('[data-mbi-prediction]');
        const step = bench.locator('[data-workbench-step]');
        const play = bench.locator('[data-workbench-play]');
        const next = bench.locator('[data-workbench-next]');
        const reset = bench.locator('[data-workbench-reset]');
        const initial = await step.textContent();
        await prediction.selectOption({index:1});
        await next.press('Enter');
        assert.notEqual(await step.textContent(), initial);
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
        await page.waitForFunction(() => document.querySelector('[data-workbench-play]').disabled);
        await next.press('Enter');
        assert.notEqual(await step.textContent(), initial);
        await geometry(page);
      }
      await page.evaluate(() => window.scrollTo(0,0));
      await capture(page, `markdown-${width}`);
      done();
    } finally { await context.close(); }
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
    if (shots) {
      const session = await context.newCDPSession(page);
      const {data} = await session.send('Page.captureScreenshot', {captureBeyondViewport:false});
      fs.writeFileSync(path.join(shots, 'markdown-zoom-200.png'), Buffer.from(data, 'base64'));
    }
    done();
    console.log(`C07 actual Chromium 200% zoom PASS · ${before.width} → ${after} CSS px`);
  } finally { await context.close(); }
} finally { fs.rmSync(dir, {recursive:true,force:true}); }
