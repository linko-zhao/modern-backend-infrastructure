#!/usr/bin/env node
import assert from 'node:assert/strict';
import {loadOffline, verifyOffline} from './offline.mjs';
import {createRequire} from 'node:module';
import {pathToFileURL} from 'node:url';

const [flag, file] = process.argv.slice(2);
if (flag !== '--html' || !file) {
  console.log('Usage: node tests/test_mbi_history.mjs --html PATH');
  process.exit(flag === '--help' ? 0 : 1);
}
const require = createRequire(import.meta.url);
const {chromium} = require(process.env.MBI_PLAYWRIGHT_MODULE || 'playwright-core');
const url = pathToFileURL(file).href;

// Sample after native restoration, disclosure layout and the TOC scroll observer.
async function position(page, id) {
  await page.waitForFunction(id => decodeURIComponent(location.hash.slice(1)) === id, id);
  await page.waitForFunction(() => {
    const y = scrollY;
    return new Promise(resolve => setTimeout(() => resolve(y === scrollY), 250));
  });
  return page.evaluate(id => {
    const heading = document.getElementById(id);
    const {top, bottom, height} = heading.getBoundingClientRect();
    const current = [...document.querySelectorAll('.lds-toc a[aria-current="location"]')]
      .map(link => decodeURIComponent(link.hash.slice(1)));
    const header = document.querySelector('header').getBoundingClientRect().bottom;
    return {
      id, top, bottom, y: scrollY, current,
      visible: height > 0 && top >= Math.max(header, 0) - 1 && bottom <= innerHeight + 1
    };
  }, id);
}

async function checkHeading(page, id, step, inToc = true) {
  const state = await position(page, id);
  assert(state.visible && (!inToc || (state.current.length === 1 && state.current[0] === id)),
    `${step}: expected visible heading${inToc ? ' and matching TOC' : ''}, got ${JSON.stringify(state)}`);
}

async function enterSection(page, id) {
  const toc = page.locator('.lds-toc');
  if (!await toc.evaluate(el => el.open)) await toc.locator('summary').press('Enter');
  await toc.locator(`a[href="#${id}"]`).press('Enter');
}

async function sections(page) {
  const ids = await page.locator('.lds-toc a[href^="#"]').evaluateAll(links =>
    links.map(link => decodeURIComponent(link.hash.slice(1))));
  assert(ids.length >= 3, 'Expected at least three TOC sections');
  const first = ids[0];
  const reading = ids[Math.floor((ids.length - 1) / 2)];
  const next = ids.at(-1);
  return {first, reading, next};
}

// A non-focusable fragment can leave body active. Test the browser's actual
// Tab starting point, allowing it to cross sections without any tab stops.
async function checkContinuation(page, id, step) {
  const focus = await page.evaluate(() => {
    const el = document.activeElement;
    const {top, bottom} = el.getBoundingClientRect();
    return {tag:el.tagName, id:el.id, top,
      visible:el === document.body || (bottom > 0 && top < innerHeight)};
  });
  await page.keyboard.press('Tab');
  const next = await page.evaluate(id => {
    const heading = document.getElementById(id);
    const el = document.activeElement;
    const follows = (a, b) => Boolean(a.compareDocumentPosition(b) & Node.DOCUMENT_POSITION_FOLLOWING);
    // The visible handout summary after the answer is a guaranteed Tab stop.
    const summary = document.querySelector('[data-handout] > summary');
    const skipped = heading.closest('[data-review-answer]') && summary?.getClientRects().length &&
      follows(heading, summary) && follows(summary, el);
    return {tag:el.tagName, id:el.id, valid:follows(heading, el) && !skipped};
  }, id);
  assert(focus.visible && next.valid,
    `${step}: expected keyboard navigation from #${id}, got ${JSON.stringify({focus, next})}`);
}

async function keyboardHistory(page) {
  const {first, reading} = await sections(page);
  await enterSection(page, first);
  await checkHeading(page, first, 'first TOC link');
  await enterSection(page, reading);
  await checkHeading(page, reading, 'second TOC link');
  await page.goBack();
  await checkHeading(page, first, 'keyboard back');
  await page.goForward();
  await checkHeading(page, reading, 'keyboard forward');
  await checkContinuation(page, reading, 'keyboard forward');
}

async function foldedSections(page) {
  const {answer, source} = await page.evaluate(() => {
    const answer = document.querySelector('[data-review-answer] h2[id]');
    const evidence = document.querySelector('[data-source]');
    const source = [...document.querySelectorAll('main h2[id]')].filter(h =>
      evidence && h.compareDocumentPosition(evidence) & Node.DOCUMENT_POSITION_FOLLOWING).at(-1);
    return {answer:answer?.id, source:source?.id};
  });
  assert(answer && source, 'Expected an answer disclosure and a section with source evidence');
  return {answer, source};
}

async function foldedHistory(page) {
  const {answer, source} = await foldedSections(page);
  await page.locator(`main a[href="#${answer}"]`).first().press('Enter');
  await checkHeading(page, answer, 'answer link', false);
  await enterSection(page, source);
  await checkHeading(page, source, 'source link');
  await page.reload();
  await checkHeading(page, source, 'reload');
  await page.goBack();
  await checkHeading(page, answer, 'back to answer', false);
  await checkContinuation(page, answer, 'back to answer');
  await page.goForward();
  await checkHeading(page, source, 'forward to source');
}

async function scrolledHistory(page) {
  const {first, reading, next} = await sections(page);
  await page.goto(`${url}#${encodeURIComponent(first)}`);
  await checkHeading(page, first, 'first link');
  await page.goto(`${url}#${encodeURIComponent(reading)}`);
  await checkHeading(page, reading, 'ordinary link');
  await page.goBack();
  await checkHeading(page, first, 'ordinary back');
  await page.goForward();
  await checkHeading(page, reading, 'ordinary forward');
  await page.mouse.move(page.viewportSize().width / 2, page.viewportSize().height / 2);
  await page.mouse.wheel(0, 410);
  // mouse.wheel can return before the browser applies the scroll.
  await page.waitForFunction(id => document.getElementById(id).getBoundingClientRect().bottom < 0, reading);
  const saved = await position(page, reading);
  assert(saved.bottom < 0, `Heading must have scrolled offscreen: ${JSON.stringify(saved)}`);
  await page.goto(`${url}#${encodeURIComponent(next)}`);
  await checkHeading(page, next, 'leave reading position');
  await page.goBack();
  const restored = await position(page, reading);
  assert(Math.abs(restored.y - saved.y) <= 2,
    `Back should preserve manual scroll at y=${saved.y}, got ${restored.y}`);
}

const localFigure = 'main figure:not([data-system-map])';

// Check real keyboard focus, including its outline and any sticky header.
// No locator.focus/scroll calls: the page and browser own navigation here.
async function activeFocus(page) {
  return page.evaluate(selector => {
    const el = document.activeElement;
    const {top, bottom, left, right, width, height} = el.getBoundingClientRect();
    const style = getComputedStyle(el);
    const ring = parseFloat(style.outlineWidth) + parseFloat(style.outlineOffset);
    const header = Math.max(0, document.querySelector('header').getBoundingClientRect().bottom);
    const hit = document.elementFromPoint(left + width / 2, top + height / 2);
    const visible = el.matches(':focus-visible') && width > 0 && height > 0 && parseFloat(style.outlineWidth) > 0 &&
      top - ring >= header && bottom + ring <= innerHeight && left >= ring &&
      right + ring <= innerWidth && el.contains(hit);
    return {
      tag:el.tagName, id:el.id, top, bottom, header, ring, visible,
      handout:el.matches('[data-handout] > summary'),
      download:el.matches('main a[download]') ? el.download : null,
      // Reading images stay in flow. Tab should reach the shared viewer trigger.
      figure:visible && el === document.querySelector(selector + ' > .lds-figure-open')
    };
  }, localFigure);
}

async function handoutOpen(page) {
  return page.locator('[data-handout]').evaluate(el => el.open);
}

// Run Tab and each activation from a fresh Back. Space may legitimately
// scroll the page, so it must not change the starting point of the Tab test.
async function manualBack(page, key) {
  const {first} = await sections(page);
  const {source} = await foldedSections(page);
  const timeline = await page.evaluate(selector => {
    const figure = document.querySelector(selector);
    const heading = [...document.querySelectorAll('main [data-mbi-toc-heading]')]
      .filter(h => figure && h.compareDocumentPosition(figure) & Node.DOCUMENT_POSITION_FOLLOWING).at(-1);
    return heading?.id;
  }, localFigure);
  assert(timeline && timeline !== source, 'Expected a local figure before the evidence section');
  const clickSection = async id => {
    await page.locator(`.lds-toc a[href="#${id}"]`).click();
    await checkHeading(page, id, 'TOC click');
  };
  await clickSection(first);
  await clickSection(timeline);
  await page.goBack();
  await checkHeading(page, first, 'before manual scroll');
  await page.goForward();
  await checkHeading(page, timeline, 'before manual scroll');
  const {width, height} = page.viewportSize();
  await page.mouse.move(width / 2, height / 2);
  await page.mouse.wheel(0, 410);
  await page.waitForFunction(id => document.getElementById(id).getBoundingClientRect().bottom < 0, timeline);
  const saved = await position(page, timeline);
  assert.deepEqual(saved.current, [timeline]);
  await clickSection(source);
  if (key !== 'Tab') {
    await page.keyboard.press(key === 'Space' ? 'Shift+Tab' : 'Tab');
    const before = await activeFocus(page);
    assert(before.visible && (key === 'Space' ? before.handout : before.download),
      `Expected visible control in evidence section: ${JSON.stringify(before)}`);
  }

  const downloads = [];
  page.on('download', d => downloads.push(d.suggestedFilename()));
  await page.goBack();
  const restored = await position(page, timeline);
  assert(Math.abs(restored.y - saved.y) <= 2, `Manual scroll lost: ${JSON.stringify({saved, restored})}`);
  assert.deepEqual(restored.current, [timeline]);
  const focus = await activeFocus(page);
  assert.equal(await handoutOpen(page), false);
  await page.keyboard.press(key);
  const after = await position(page, timeline);
  const next = await activeFocus(page);
  const open = await handoutOpen(page);
  assert(!focus.handout && !focus.download && focus.id !== source && !open && !downloads.length &&
    (key !== 'Tab' || next.figure),
    `Back + ${key}: ${JSON.stringify({focus, next, after, open, downloads})}`);
}

async function backTab(page) { await manualBack(page, 'Tab'); }
async function backSpace(page) { await manualBack(page, 'Space'); }
async function backEnter(page) { await manualBack(page, 'Enter'); }

// The initial history entry has no fragment or previously aligned heading.
async function unanchoredBackEnter(page) {
  const {source} = await foldedSections(page);
  const figure = page.locator(localFigure).first();
  const {width, height} = page.viewportSize();
  const distance = await figure.evaluate(el => el.getBoundingClientRect().top + 45);
  await page.mouse.move(width / 2, height / 2);
  await page.mouse.wheel(0, distance);
  await page.waitForFunction(selector => {
    const {top, bottom, height} = document.querySelector(selector).getBoundingClientRect();
    // Keep at least half the image or half a viewport in view, whichever is smaller.
    return top < 0 && bottom > Math.min(height, innerHeight) / 2;
  }, localFigure);
  const readingY = async () => {
    await page.waitForFunction(() => {
      const y = scrollY;
      return new Promise(resolve => setTimeout(() => resolve(y === scrollY), 250));
    });
    assert.equal(page.url(), url);
    return page.evaluate(() => scrollY);
  };
  const saved = await readingY();
  await page.locator(`.lds-toc a[href="#${source}"]`).click();
  await checkHeading(page, source, 'leave unanchored entry');
  await page.keyboard.press('Tab');
  const before = await activeFocus(page);
  assert(before.visible && before.download, `Expected visible download: ${JSON.stringify(before)}`);

  const downloads = [];
  page.on('download', d => downloads.push(d.suggestedFilename()));
  await page.goBack();
  const restored = await readingY();
  const focus = await activeFocus(page);
  await page.keyboard.press('Enter');
  const after = await readingY();
  assert(Math.abs(restored - saved) <= 2 && Math.abs(after - saved) <= 2 &&
    !focus.download && !downloads.length,
    `Unanchored Back + Enter: ${JSON.stringify({saved, restored, after, focus, downloads})}`);
}

// Narrow screens: a focused disclosure hidden by the header can still toggle.
// A visible disclosure must still respond normally to keyboard activation.
async function checkSpace(page, source, step, allowHeading) {
  const focus = await activeFocus(page);
  assert.equal(await handoutOpen(page), false);
  await page.keyboard.press('Space');
  await position(page, source);
  const open = await handoutOpen(page);
  assert(focus.visible && (focus.handout || (allowHeading && focus.id === source)) &&
    open === focus.handout, `${step}: ${JSON.stringify({focus, open})}`);
  if (open) {
    const summary = await activeFocus(page);
    assert(summary.visible && summary.handout, `Expected visible summary: ${JSON.stringify(summary)}`);
    await page.keyboard.press('Enter');
    assert.equal(await handoutOpen(page), false, 'Visible handout should close on Enter');
  }
}

async function narrowForward(page) {
  const {answer, source} = await foldedSections(page);
  await page.goto(`${url}#${encodeURIComponent(answer)}`);
  await checkHeading(page, answer, 'answer fragment', false);
  await page.goto(`${url}#${encodeURIComponent(source)}`);
  await checkHeading(page, source, 'source fragment');
  await page.reload();
  await checkHeading(page, source, 'reloaded source');
  await page.goBack();
  await checkHeading(page, answer, 'back to answer', false);
  await page.keyboard.press('Tab');
  const before = await activeFocus(page);
  assert(before.visible && before.handout, `Expected visible handout: ${JSON.stringify(before)}`);
  await page.goForward();
  await checkHeading(page, source, 'forward from handout');
  await checkSpace(page, source, 'Forward + Space', true);
}

async function reverseTab(page) {
  const {source} = await foldedSections(page);
  await page.goto(`${url}#${encodeURIComponent(source)}`);
  await checkHeading(page, source, 'direct source fragment');
  await page.keyboard.press('Tab');
  const link = await activeFocus(page);
  assert(link.visible && link.download, `Expected visible download: ${JSON.stringify(link)}`);
  await page.keyboard.press('Shift+Tab');
  await position(page, source);
  await checkSpace(page, source, 'Shift+Tab + Space', false);
  await page.keyboard.press('Tab');
  const next = await activeFocus(page);
  assert(next.visible && next.download === link.download, `Expected download: ${JSON.stringify(next)}`);
  const [download] = await Promise.all([page.waitForEvent('download'), page.keyboard.press('Enter')]);
  assert.equal(download.suggestedFilename(), link.download);
  assert.equal(await handoutOpen(page), false);
}

const browser = await chromium.launch({executablePath:process.env.MBI_BROWSER_EXECUTABLE});
try {
  for (const width of [320, 390, 1440]) {
    const focusTests = width === 1440 ? [backTab, backSpace, backEnter, unanchoredBackEnter] : [narrowForward, reverseTab];
    for (const test of [keyboardHistory, foldedHistory, scrolledHistory, ...focusTests]) {
      const page = await browser.newPage({offline:true, viewport:{width, height:900}});
      page.setDefaultTimeout(5000);
      try {
        await verifyOffline(page);
        await loadOffline(page, url);
        await test(page);
        console.log(`PASS ${width}px ${test.name}`);
      } catch (error) {
        console.error(`FAIL ${width}px ${test.name}: ${error.message}`);
        process.exitCode = 1;
      } finally {
        await page.close();
      }
    }
  }
} finally {
  await browser.close();
}
