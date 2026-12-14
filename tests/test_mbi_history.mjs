#!/usr/bin/env node
import assert from 'node:assert/strict';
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

async function foldedHistory(page) {
  const {answer, source} = await page.evaluate(() => {
    const answer = document.querySelector('[data-review-answer] h2[id]');
    const evidence = document.querySelector('[data-source]');
    const source = [...document.querySelectorAll('main h2[id]')].filter(h =>
      evidence && h.compareDocumentPosition(evidence) & Node.DOCUMENT_POSITION_FOLLOWING).at(-1);
    return {answer:answer?.id, source:source?.id};
  });
  assert(answer && source, 'Expected an answer disclosure and a section with source evidence');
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
  await page.mouse.move(page.viewportSize().width / 2, 450);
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

const browser = await chromium.launch({executablePath:process.env.MBI_BROWSER_EXECUTABLE});
try {
  for (const width of [320, 390, 1440]) {
    for (const test of [keyboardHistory, foldedHistory, scrolledHistory]) {
      const page = await browser.newPage({offline:true, viewport:{width, height:900}});
      page.setDefaultTimeout(5000);
      try {
        await page.goto(url);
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
