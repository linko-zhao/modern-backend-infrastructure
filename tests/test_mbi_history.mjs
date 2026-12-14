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
  const toc = page.locator('.lds-toc');
  if (!await toc.evaluate(el => el.open)) await toc.locator('summary').press('Enter');
  await toc.locator(`a[href="#${source}"]`).press('Enter');
  await checkHeading(page, source, 'source link');
  await page.reload();
  await checkHeading(page, source, 'reload');
  await page.goBack();
  await checkHeading(page, answer, 'back to answer', false);
  await page.goForward();
  await checkHeading(page, source, 'forward to source');
}

async function scrolledHistory(page) {
  const ids = await page.locator('.lds-toc a[href^="#"]').evaluateAll(links =>
    links.map(link => decodeURIComponent(link.hash.slice(1))));
  assert(ids.length >= 3, 'Expected at least three TOC sections');
  const first = ids[0];
  const reading = ids[Math.floor((ids.length - 1) / 2)];
  const next = ids.at(-1);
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
    for (const test of [foldedHistory, scrolledHistory]) {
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
