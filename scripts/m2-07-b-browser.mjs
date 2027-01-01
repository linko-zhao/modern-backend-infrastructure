import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import { createRequire } from 'node:module';
import { appendFileSync, mkdirSync, readFileSync, realpathSync, writeFileSync } from 'node:fs';
import { arch } from 'node:os';
import { dirname, join, resolve } from 'node:path';
import { setTimeout as delay } from 'node:timers/promises';
import { pathToFileURL } from 'node:url';
import { a2Chrome, Blocked, NotRun, byteRecord, chooseHandoutEntry, collector, compareBytes, handoutEntry, nativePng, openNativeDisclosure, selectionBytes, sourceSummary, sha256, uniqueFragment } from './m2-07-b-evidence.mjs';

import { verifyInputAndOutput } from './m2-07-b-identity.mjs';
import { cells, decide, plannedChecks } from './m2-07-b-plan.mjs';

const [manifest, evidencePath, mode = 'targeted'] = process.argv.slice(2);
assert(manifest && evidencePath && ['targeted', 'full', 'native', 'native-workbench'].includes(mode),
  'node scripts/m2-07-b-browser.mjs <build.json> <new-evidence-directory> [targeted|full|native|native-workbench]');
const build = JSON.parse(readFileSync(manifest, 'utf8'));
assert(build.diagnosticOnly && build.contract === 'mbi-m2-07-b-isolated@1');
const plan = verifyInputAndOutput(build);
const output = resolve(evidencePath);
mkdirSync(output);
for (const name of ['expectations.json', 'cases.json']) {
  assert.deepEqual(readFileSync(join(build.workingDirectory, name)),
    readFileSync(new URL('../tests/fixtures/m2-07-b/' + name, import.meta.url)), 'frozen plan or cases differ');
}
const cases = JSON.parse(readFileSync(join(build.workingDirectory, 'cases.json'), 'utf8'));
const journal = collector(plannedChecks(build, plan, mode, cases), decide, output);
const { probe } = journal;
const require = createRequire(import.meta.url);
const native = mode.startsWith('native');
const onlyWorkbench = mode === 'native-workbench';
const nativeInput = process.env.MBI_NATIVE_INPUT;
const screenshot = (page, name) => page.screenshot({ path: join(output, name + '.png'), timeout: 5000 });
const nativeKeys = (...keys) => {
  if (!native || !nativeInput || !process.env.DISPLAY) throw new Blocked('缺可操作的 X11 桌面');
  try {
    return execFileSync('python3', [nativeInput, ...keys], { timeout: 7000 });
  } catch (cause) {
    throw new Blocked('X11 键鼠或剪贴板读回失败：' + cause.message);
  }
};
async function waitForValue(read, accept, message) {
  let value;
  for (let tick = 0; tick < 24; tick += 1) {
    value = await read();
    if (accept(value)) return value;
    await delay(100);
  }
  assert.fail(message + ' · ' + JSON.stringify(value));
}

let browser;
let host;
try {
  const { chromium } = require(process.env.MBI_PLAYWRIGHT_MODULE || 'playwright-core');
  browser = await chromium.launch({
    executablePath: process.env.MBI_BROWSER_EXECUTABLE,
    headless: !native,
    args: native ? ['--window-size=1448,964'] : []
  });
  const browserSession = await browser.newBrowserCDPSession();
  const processes = (await browserSession.send('SystemInfo.getProcessInfo')).processInfo;
  const pid = processes.find(process => process.type === 'browser')?.id;
  assert(Number.isInteger(pid) && pid > 0, 'Chrome browser process is unavailable');
  const command = readFileSync('/proc/' + pid + '/cmdline', 'utf8').split('\0');
  const executable = realpathSync('/proc/' + pid + '/exe');
  const binarySha256 = sha256(readFileSync(executable));
  const product = binarySha256 === a2Chrome ? execFileSync(executable, ['--version'], { encoding: 'utf8' })
    .trim().replace(/\s+[0-9.]+$/, '') : undefined;
  const os = 'Debian ' + readFileSync('/etc/debian_version', 'utf8').trim();
  const headless = command.some(arg => /^--headless(?:=|$)/.test(arg)) || executable.endsWith('/headless_shell');
  assert.equal(headless, !native, 'actual browser command does not match the planned mode');
  host = { browser: browser.version(), pid, executable, product, binarySha256, os, arch: arch(), headless,
    protocol: 'file:', display: native ? nativeDisplay() : null };
} catch (cause) {
  await browser?.close();
  await probe('environment.browser', () => { throw new Blocked(cause.message); });
  const evidence = join(output, 'report.json');
  const report = journal.write(evidence, { contract: plan.contract, diagnosticOnly: true, mode,
    build: resolve(manifest), buildSha256: sha256(readFileSync(manifest)) });
  console.log(JSON.stringify({ result: report.status, checks: report.checks.length, evidence }));
  process.exit(2);
}
const clipboardReads = {};
await probe('environment.browser', async () => ({ identity: host }));

function nativeDisplay() {
  const id = process.env.DISPLAY;
  try {
    const processes = execFileSync('ps', ['-C', 'Xvfb', '-o', 'pid=,args='], { encoding: 'utf8' });
    const [pid] = processes.split('\n').map(line => line.trim().split(/\s+/))
      .find(line => line.slice(2).includes(id)) ?? [];
    if (!pid) return null;
    const screen = execFileSync('xdpyinfo', ['-display', id], { encoding: 'utf8' });
    if (!screen.includes('X.Org')) return null;
    const executable = realpathSync('/proc/' + pid + '/exe');
    return { id, pid: Number(pid), executable, sha256: sha256(readFileSync(executable)) };
  } catch {
    return null;
  }
}

async function prepare(product, width, scripted) {
  assert.equal(sha256(readFileSync(product.entry)), product.sha256, 'build product differs from manifest');
  const context = await browser.newContext({
    offline: true, javaScriptEnabled: scripted, reducedMotion: 'reduce',
    viewport: native ? null : { width, height: width === 320 ? 640 : 900 }
  });
  context.setDefaultTimeout(8000);
  context.setDefaultNavigationTimeout(15000);
  try {
    const page = await context.newPage();
    const url = pathToFileURL(product.entry).href;
    const external = [];
    const errors = [];
    let scheme = false;
    page.on('request', req => {
      const target = req.url();
      if (scheme && !target.startsWith('data:') &&
        !(product.mode === 'single' ? target.split('#')[0] === url :
          target.startsWith(pathToFileURL(dirname(product.entry) + '/').href))) external.push(target);
    });
    page.on('pageerror', error => errors.push(error.message));
    const [disconnected] = await Promise.all([
      page.waitForEvent('requestfailed'),
      page.evaluate(() => fetch('https://offline-probe.invalid/').catch(() => {}))
    ]);
    assert.equal(disconnected.failure()?.errorText, 'net::ERR_INTERNET_DISCONNECTED');
    scheme = true;
    await page.goto(url);
    const cdp = await context.newCDPSession(page);
    if (native) {
      // Playwright enables simulated focus by default. Let Chrome see the
      // real foreground tab for the X11 visibility and keyboard probes.
      await cdp.send('Emulation.setFocusEmulationEnabled', { enabled: false });
    }
    await cdp.send('Network.emulateNetworkConditions', {
      offline: true, latency: 0, downloadThroughput: 0, uploadThroughput: 0
    });
    const online = await page.evaluate(() => navigator.onLine);
    assert.equal(online, false, 'offline after file navigation');
    const viewport = await page.evaluate(() => ({ width: innerWidth, height: innerHeight, dpr: devicePixelRatio }));
    return { page, context, url, external, errors, online, offline: disconnected.failure().errorText, viewport };
  } catch (cause) {
    await context.close();
    throw cause;
  }
}

const fragmentState = page => page.evaluate(({ handout, source }) => {
  const fragment = decodeURIComponent(location.hash.slice(1));
  const anchor = document.getElementById(fragment);
  const bounds = anchor?.getBoundingClientRect();
  const focus = document.activeElement;
  const focusBounds = focus.getBoundingClientRect();
  const headerBottom = Math.max(0, ...[...document.querySelectorAll('header')].filter(header =>
    ['sticky', 'fixed'].includes(getComputedStyle(header).position))
    .map(header => header.getBoundingClientRect().bottom));
  const sourceHeading = document.getElementById(source);
  const sourcePreviews = [...document.querySelectorAll('article details.ltk-preview[open]')].filter(panel => {
    const previous = [...document.querySelectorAll('article h2')].findLast(heading =>
      heading.compareDocumentPosition(panel) & Node.DOCUMENT_POSITION_FOLLOWING);
    return previous === sourceHeading;
  });
  const fold = document.getElementById(handout)?.closest('details');
  return {
    fragment, focus: focus.id || focus.tagName,
    focusIndex: [...document.querySelectorAll('a[href],button,select,summary,[tabindex]')].indexOf(focus),
    focusVisible: focusBounds.height > 0 && focusBounds.top >= 0 && focusBounds.bottom <= innerHeight,
    handoutOpen: fold?.open ?? null, sourceOpen: sourcePreviews.length, y: scrollY, top: bounds?.top, bottom: bounds?.bottom,
    viewportHeight: innerHeight, headerBottom,
    visible: !!bounds && bounds.top >= headerBottom - 1 && bounds.bottom <= innerHeight + 1 && bounds.height > 0,
    current: [...document.querySelectorAll('.lds-toc a[aria-current="location"]')]
      .map(link => decodeURIComponent(link.hash.slice(1))),
    opened: [...document.querySelectorAll('article details[open] > summary')].map(node => node.id || node.textContent)
  };
}, plan);

async function selectByKey(select, value) {
  const options = await select.locator('option').evaluateAll(nodes => nodes.map(node => node.value));
  const previous = options.indexOf(await select.inputValue());
  const next = options.indexOf(value);
  assert(previous >= 0 && next >= 0, 'select option must exist');
  const key = next > previous ? 'ArrowDown' : 'ArrowUp';
  for (let i = 0; i < Math.abs(next - previous); i += 1) await select.press(key);
  assert.equal(await select.inputValue(), value);
}

async function chooseToc(page, fragment) {
  const toc = page.locator('.lds-toc');
  if (!await toc.evaluate(node => node.open)) await toc.locator('summary').press('Enter');
  await (await uniqueFragment(toc, fragment)).press('Enter');
}

async function historyCheck(cell, label, scripted, enhanced, delay, withTab = false) {
  const { page, url } = cell;
  const handout = enhanced && !build.legacy ? plan.handoutShortcut : plan.handout;
  const chooseHandout = enhanced && !build.legacy ?
    () => chooseHandoutEntry(page, handout) :
    () => chooseToc(page, handout);
  const observations = [];
  async function observe(action, target, focusRequired = false) {
    await page.waitForTimeout(delay);
    const state = await fragmentState(page);
    let disclosure;
    if (!scripted && enhanced && !build.legacy && [handout, plan.source].includes(target)) {
      const summary = target === handout ? page.locator('summary[id=' + JSON.stringify(handout) + ']') :
        await sourceSummary(page, plan.sources[0].name);
      disclosure = await openNativeDisclosure(summary, delay === 350 ? 'Space' : 'click');
    }
    observations.push({ action, target, focusRequired, ...state, disclosure });
    if (withTab) {
      await page.keyboard.press('Tab');
      observations.at(-1).afterTab = await fragmentState(page);
    }
    appendFileSync(join(output, label + '-history.ndjson'), JSON.stringify(observations.at(-1)) + '\n');
    if (['forward', 'refresh'].includes(action)) await screenshot(page, label + '-' + action);
  }
  await page.goto('about:blank');
  await page.goto(url);
  await chooseToc(page, plan.question);
  await observe('question', plan.question, true);
  await chooseHandout();
  await observe('handout', handout, true);
  await chooseToc(page, plan.source);
  await observe('source', plan.source, true);
  await page.goBack();
  await observe('back', handout);
  await page.goForward();
  await observe('forward', plan.source, true);
  await page.reload();
  await observe('refresh', plan.source);
  await chooseToc(page, plan.source);
  await observe('reselect', plan.source, true);
  await page.goBack();
  await observe('back-again', handout);
  await chooseHandout();
  await observe('recover', handout, true);
  return { delay, withTab, observations };

}

async function openPreview(page, filename) {
  const summary = await sourceSummary(page, filename);
  const panel = summary.locator('..');
  if (!await panel.evaluate(node => node.open)) await summary.press('Enter');
  return panel;
}

async function sourceChecks(cell, label, scripted) {
  const { page } = cell;
  for (const item of plan.sources) {
    const expected = Buffer.from(item.original);
    const parsed = Buffer.from(item.preview);
    await probe(label + '.lf.' + item.name + '.download', async () => {
      const link = page.locator(`a[download=${JSON.stringify(item.name)}]`);
      const textLink = link.filter({ hasText: /原件/ });
      assert.equal(await textLink.count(), 1, 'authored download link');
      const [download] = await Promise.all([page.waitForEvent('download'), textLink.press('Enter')]);
      assert.equal(download.suggestedFilename(), item.name);
      const actual = readFileSync(await download.path());
      const file = label + '.download-' + item.name;
      writeFileSync(join(output, file), actual, { flag: 'wx' });
      return { ...compareBytes(expected, actual), file };
    });
    for (const kind of ['dom', 'range', 'selection', 'button']) {
      await probe(label + '.lf.' + item.name + '.' + kind, async () => {
        if (kind === 'button' && !native) throw new Blocked('复制按钮需要有头模式和真实 X11 读取');
        const panel = await openPreview(page, item.name);
        const code = panel.locator('pre code');
        assert.equal(await code.count(), 1);
        if (kind === 'button') {
          await page.bringToFront();
          const button = panel.getByRole('button', { name: /^复制/ });
          await button.evaluate(element => element.addEventListener('click', event => {
            element.dataset.mbiTrustedClick = String(event.isTrusted);
          }, { once: true }));
          await button.click();
          const clicked = panel.getByRole('button', { name: /已复制/ });
          try {
            await clicked.waitFor({ timeout: 8000 });
          } catch (cause) {
            throw new Blocked('未观测到复制完成状态：' + cause.message);
          }
          const clickTrusted = await clicked.getAttribute('data-mbi-trusted-click') === 'true';
          if (!clickTrusted) throw new Blocked('缺复制按钮真实点击证据');
          const actual = nativeKeys('clipboard');
          const file = label + '.clipboard-' + item.name;
          writeFileSync(join(output, file), actual, { flag: 'wx' });
          const clipboardSha256 = sha256(actual);
          clipboardReads[label + '.lf.' + item.name + '.button'] = { file, clickTrusted, clipboardSha256 };
          return { ...compareBytes(expected, actual), preview: byteRecord(parsed), file, clickTrusted, clipboardSha256 };
        }
        const captured = await code.evaluate((element, operation) => {
          if (operation === 'dom') return element.textContent;
          if (operation === 'range') {
            const range = document.createRange();
            range.selectNodeContents(element);
            return range.toString();
          }
          getSelection().selectAllChildren(element);
          const selection = getSelection();
          const selected = { text: selection.toString(), target: element.matches('pre code') ? 'pre code' : null,
            anchor: element.contains(selection.anchorNode), focus: element.contains(selection.focusNode) };
          selection.removeAllRanges();
          return selected;
        }, kind);
        const actual = Buffer.from(kind === 'selection' ? captured.text : captured, 'utf8');
        if (kind === 'selection') return selectionBytes(parsed, actual,
          { ...host, scripted, selection: captured, operation: 'selectAllChildren' });
        const proof = compareBytes(parsed, actual);
        return { ...proof, pass: proof.match };
      });
    }
  }
  if (!native || !scripted) return;
  let selected;
  await probe(label + '.lf.single.txt.native-drag', async () => {
    const item = plan.sources.find(row => row.name === 'single.txt');
    const panel = await openPreview(page, item.name);
    const code = panel.locator('pre code');
    await page.bringToFront();
    await code.scrollIntoViewIfNeeded();
    const coordinates = await code.evaluate(element => {
      const range = document.createRange();
      range.selectNodeContents(element);
      const rects = [...range.getClientRects()].filter(rect => rect.width > 0);
      const line = rects[0];
      const border = (outerWidth - innerWidth) / 2;
      const left = screenX + border;
      const top = screenY + outerHeight - innerHeight - border;
      const tail = Math.max(...rects.filter(rect => Math.abs(rect.top - line.top) < 4).map(rect => rect.right));
      return { width: innerWidth, height: innerHeight, dpr: devicePixelRatio,
        startX: Math.round(left + line.left - 2), endX: Math.round(left + tail + 4),
        y: Math.round(top + line.top + line.height / 2),
        targetBounds: { left: left + line.left, right: left + tail, top: top + line.top, bottom: top + line.bottom } };
    });
    nativeKeys('drag', coordinates.startX, coordinates.y, coordinates.endX, coordinates.y);
    selected = await code.evaluate(element => {
      const selection = getSelection();
      return { text: selection.toString(), target: element.matches('pre code') ? 'pre code' : null,
        anchor: element.contains(selection.anchorNode), focus: element.contains(selection.focusNode) };
    });
    return selectionBytes(Buffer.from(item.preview), Buffer.from(selected.text), {
      ...host, ...coordinates, scripted, selection: selected, operation: 'single-line-drag'
    });
  });
  await probe(label + '.lf.single.txt.ctrl-c', async () => {
    if (!selected?.anchor || !selected?.focus) throw new NotRun('未完成实际目标选区');
    nativeKeys('Control_L+c');
    const clipboard = nativeKeys('clipboard');
    const file = label + '.native-ctrl-c-single.txt';
    writeFileSync(join(output, file), clipboard, { flag: 'wx' });
    return { ...compareBytes(Buffer.from(plan.sources.find(row => row.name === 'single.txt').preview), clipboard), file };
  });

}

async function benchChecks(cell, label) {
  const { page } = cell;
  const board = page.locator('[data-workbench][data-state="ready"]');
  const control = id => board.locator('#' + id);
  const select = control('case');
  const prediction = control('prediction');
  const point = control('step');
  const play = control('play');
  const back = control('back');
  const reset = control('reset');
  const reveal = control('reveal');
  const trace = control('trace');
  const expectFrame = async frame => assert.match(await trace.innerText(), new RegExp('^' + frame + '/4'));
  const predict = async (value = '未知') => {
    await selectByKey(prediction, value);
    assert(await play.isDisabled() && await point.isDisabled(), '选择预测不代表提交');
    await control('submit').press('Enter');
  };
  const clock = ms => page.waitForTimeout(ms);
  const boardReady = label + '.workbench.initial';
  await probe(boardReady, async () => {
    await board.waitFor();
    const first = await trace.innerText();
    await clock(900);
    return { frames: [first, await trace.innerText()], pointDisabled: await point.isDisabled(),
      playDisabled: await play.isDisabled(), revealDisabled: await reveal.isDisabled(),
      gate: await control('status').innerText() };
  });
  await probe(label + '.workbench.pause-before-frame', async () => {
    await reset.press('Enter');
    await predict();
    await play.press('Enter');
    await play.press('Space');
    await clock(950);
    await expectFrame(0);
    return { frame: await trace.innerText(), revealDisabled: await reveal.isDisabled(), status: await control('status').innerText() };
  });
  await probe(label + '.workbench.painted-first-step', async () => {
    await reset.press('Enter');
    await predict('未提交');
    await play.press('Enter');
    assert(await reveal.isDisabled());
    await page.waitForFunction(() => document.querySelector('[data-workbench]').shadowRoot.querySelector('#trace')
      .textContent.startsWith('1/4'));
    await play.press('Space');
    const firstFrame = await trace.innerText();
    await reveal.press('Enter');
    const revealed = await control('judgment').isVisible();
    await back.press('Enter');
    await expectFrame(0);
    return { firstFrame, revealed, afterBack: await trace.innerText(), revealDisabled: await reveal.isDisabled(),
      hiddenJudgment: await control('judgment').isHidden(), prediction: await prediction.inputValue() };
  });
  await probe(label + '.workbench.rapid-switch', async () => {
    await selectByKey(select, 'A');
    await reset.press('Enter');
    await predict('已提交');
    await play.press('Enter');
    await selectByKey(select, 'B');
    await selectByKey(select, 'C');
    await clock(950);
    await expectFrame(0);
    return { frame: await trace.innerText(), case: await select.inputValue(), prediction: await prediction.inputValue(),
      revealDisabled: await reveal.isDisabled() };
  });
  await probe(label + '.workbench.fold-retains-state', async () => {
    await reset.press('Enter');
    await predict('未知');
    await point.press('Enter');
    const before = await trace.innerText();
    const handout = page.locator('summary[id=' + JSON.stringify(plan.handoutShortcut) + ']');
    if (!await handout.count()) throw new Blocked('当前构建缺独立讲义绑定');
    const fold = handout.locator('..');
    if (await fold.evaluate(node => node.open)) await handout.press('Enter');
    await handout.press('Enter');
    const opened = await fold.evaluate(node => node.open);
    await handout.press('Space');
    const closed = !await fold.evaluate(node => node.open);
    const after = await trace.innerText();
    const focus = await handout.evaluate(node => node === document.activeElement);
    return { before, after, focus, opened, closed, prediction: await prediction.inputValue() };
  });
  await probe(label + '.workbench.manual-terminal', async () => {
    const rows = [];
    for (const entry of cases) {
      for (const choice of ['未知', '未提交', '已提交']) {
        await selectByKey(select, entry.id);
        await reset.press('Enter');
        await predict(choice);
        const observed = [];
        for (const [index, step] of entry.steps.entries()) {
          await point.press(index % 2 ? 'Space' : 'Enter');
          const shown = await trace.innerText();
          assert.equal(shown, `${index + 1}/4 ${step}`);
          observed.push(shown);
        }
        const focused = await reset.evaluate(node => node === node.getRootNode().activeElement);
        assert(focused && await point.isDisabled() && await play.isDisabled());
        await reveal.press('Enter');
        const judgment = await control('judgment').innerText();
        await reset.press('Enter');
        await expectFrame(0);
        assert.equal(await prediction.inputValue(), '');
        assert.equal(await select.inputValue(), entry.id);
        rows.push({ case: entry.id, choice, observed, focused, judgment, resetCase: await select.inputValue(),
          resetPrediction: await prediction.inputValue(), resetFrame: await trace.innerText() });
      }
    }
    return { rows };
  });
  await probe(label + '.workbench.automatic-terminal', async () => {
    await reset.press('Enter');
    await predict();
    await play.press('Enter');
    await page.waitForFunction(() => document.querySelector('[data-workbench]').shadowRoot
      .querySelector('#trace').textContent.startsWith('4/4'));
    await clock(900);
    await expectFrame(4);
    return { frame: await trace.innerText(), focus: await reset.evaluate(node => node === node.getRootNode().activeElement),
      status: await control('status').innerText() };
  });
  await probe(label + '.workbench.visibility', async () => {
    if (!native) throw new Blocked('真后台切页需要有头 X11 桌面');
    await page.bringToFront();
    await reset.press('Enter');
    await predict();
    async function awaitVisibility(expected) {
      try {
        return await waitForValue(() => page.evaluate(() => document.hidden), hidden => hidden === expected,
          '未观测到真实切页：document.hidden=' + expected);
      } catch (cause) {
        throw new Blocked(cause.message);
      }
    }
    async function hideAt(frame) {
      let during;
      let hidden;
      nativeKeys('Control_L+t');
      try {
        hidden = await awaitVisibility(true);
        await clock(1050);
        during = await trace.innerText();
      } finally {
        nativeKeys('Control_L+w');
      }
      const returnedHidden = await awaitVisibility(false);
      await clock(950);
      return { frame, hidden, during, returnedHidden, returned: await trace.innerText(),
        playing: await play.getAttribute('aria-pressed') };
    }
    await play.press('Enter');
    const before = await hideAt(0);
    assert(await reveal.isDisabled());
    await play.press('Enter');
    await page.waitForFunction(() => document.querySelector('[data-workbench]').shadowRoot
      .querySelector('#trace').textContent.startsWith('1/4'));
    return { frames: [before, await hideAt(1)] };
  });
  await probe(label + '.workbench.focus-and-motion', async () => {
    await reset.press('Enter');
    await predict();
    await point.focus();
    await page.keyboard.press('Tab');
    await page.keyboard.press('Shift+Tab');
    assert(await point.evaluate(node => node === node.getRootNode().activeElement));
    const reference = await point.elementHandle();
    if (!native) await page.setViewportSize({ width: (await page.evaluate(() => innerWidth)) === 320 ? 1440 : 320, height: 640 });
    await clock(150);
    const geometry = await point.evaluate(node => {
      const { width, height, left, right, top, bottom } = node.getBoundingClientRect();
      return { width, height, visible: left >= 0 && right <= innerWidth && top >= 0 && bottom <= innerHeight,
        focus: node === node.getRootNode().activeElement,
        outline: getComputedStyle(node).outlineStyle === 'solid', reduced: matchMedia('(prefers-reduced-motion: reduce)').matches };
    });
    const same = await point.evaluate((node, old) => node === old, reference);
    const sizes = await board.locator('button,select').evaluateAll(nodes => nodes.map(node => {
      const { width, height } = node.getBoundingClientRect();
      return { id: node.id, width, height };
    }));
    return { geometry, sizes, same, pass: sizes.every(({ width, height }) => width >= 44 && height >= 44) &&
      geometry.visible && geometry.focus && geometry.reduced && same };
  });
}

async function layoutAndNavigation(cell, label, scripted, enhanced) {
  const { page, url } = cell;
  await probe(label + '.T12.static-offline', async () => {
    const state = await page.evaluate(() => ({
      utf8: document.characterSet === 'UTF-8',
      noPageOverflow: document.documentElement.scrollWidth <= innerWidth + 1,
      hasQuestion: document.querySelector('h2[id="三道验收题"]')?.getBoundingClientRect().height > 0,
      visibleMechanism: document.querySelector('h2[id="机制与推演"]')?.getBoundingClientRect().height > 0,
      staticCard: document.querySelector('a[download="decision-card.md"]')?.textContent,
      handoutClosed: document.getElementById('本课讲义')?.closest('details:not([open])') != null,
      answerClosed: document.getElementById('参考答案')?.closest('details:not([open])') != null,
      unmounted: !document.querySelector('[data-workbench][data-state]'),
      inline: [...document.querySelectorAll('script,link[rel="stylesheet"]')].every(el => !el.src && !el.href)
    }));
    return { ...state, offline: cell.offline, external: cell.external, errors: cell.errors };
  });
  if (!enhanced || build.legacy) return;
  await probe(label + '.D03.explicit-teaching-toc', async () => {
    const actual = await page.locator('.lds-toc a').evaluateAll(links =>
      links.map(link => decodeURIComponent(link.hash.slice(1))));
    const outline = await page.locator('article :is(h2,h3)[id]').evaluateAll(headings =>
      headings.filter(node => !node.closest('details')).map(node => [node.tagName, node.id]));
    return { actual, outline };
  });
  await probe(label + '.D07.handout-subtree-excluded', async () => {
    const ignored = [plan.handout, ...plan.handoutChildren];
    const existing = await page.evaluate(ids => ids.map(id => ({ id, tag: document.getElementById(id)?.tagName })), ignored);
    const actual = await page.locator('.lds-toc a').evaluateAll(links =>
      links.map(link => decodeURIComponent(link.hash.slice(1))));
    return { existing, actual };
  });
  await probe(label + '.D07.independent-entry', async () => {
    const { entry } = await handoutEntry(page, plan.handoutShortcut);
    return entry;
  });
  await probe(label + '.T10.handout-access', async () => {
    const summary = page.locator('summary[id=' + JSON.stringify(plan.handoutShortcut) + ']');
    assert.equal(await summary.count(), 1);
    const root = summary.locator('..');
    assert.equal(await root.evaluate(section => section.open), false);
    const target = await chooseHandoutEntry(page, plan.handoutShortcut);
    await page.waitForTimeout(350);
    const state = await fragmentState(page);
    assert.equal(state.fragment, plan.handoutShortcut);
    assert(state.visible);
    const focused = await summary.evaluate(el => el === document.activeElement);
    if (!scripted) await summary.press('Space');
    const opened = await root.evaluate(section => section.open);
    const title = await root.locator('h2').innerText();
    await summary.press('Enter');
    const closed = !await root.evaluate(section => section.open);
    const focusAfterClose = await summary.evaluate(el => el === document.activeElement &&
      el.getBoundingClientRect().top >= 0 && el.getBoundingClientRect().bottom <= innerHeight);
    return { href: await target.getAttribute('href'), state, opened, closed, title, focusAfterClose, focused };
  });
  await probe(label + '.D07.deep-links', async () => {
    const observations = [];
    for (const id of [plan.handout, ...plan.handoutChildren, plan.source]) {
      await page.goto('about:blank');
      await page.goto(url);
      if (!scripted && id !== plan.source) {
        await page.locator('summary[id=' + JSON.stringify(plan.handoutShortcut) + ']').press('Enter');
      }
      await page.goto(url + '#' + encodeURIComponent(id));
      await page.waitForTimeout(350);
      observations.push({ ...(await fragmentState(page)),
        panelOpen: id === plan.source ? null : await page.locator('summary[id=' +
          JSON.stringify(plan.handoutShortcut) + ']').evaluate(node => node.parentElement.open) });
    }
    return { observations };
  });
  await probe(label + '.D04.child-to-parent', async () => {
    const observations = [];
    for (const [child, parent] of Object.entries(plan.childSections)) {
      await page.goto(url + '#' + encodeURIComponent(child));
      await page.waitForTimeout(350);
      const state = await fragmentState(page);
      observations.push({ child, parent, ...state });
    }
    const handout = plan.handoutShortcut;
    await chooseHandoutEntry(page, handout);
    await page.waitForTimeout(350);
    const state = await fragmentState(page);
    const parent = plan.teachingChapters.at(-1);
    observations.push({ handout, parent, ...state });
    return { observations };
  });
}

try {
  for (const { product, width, scripted, enhanced, label } of cells(build, mode)) {
        let cell;
        try {
          await probe(label + '.environment.page', async () => {
            try {
              cell = await prepare(product, width, scripted);
              const observed = { sha256: sha256(readFileSync(product.entry)), online: cell.online, offline: cell.offline,
                scripted, viewport: cell.viewport };
              const environmentPath = label + '.page-environment.json';
              const bytes = JSON.stringify(observed) + '\n';
              writeFileSync(join(output, environmentPath), bytes, { flag: 'wx' });
              return { ...observed, environmentPath, environmentSha256: sha256(bytes) };
            } catch (cause) {
              if (cause.name === 'TimeoutError') throw new Blocked(cause.message);
              throw cause;
            }
          });
          if (!cell) continue;
          if (!onlyWorkbench) await layoutAndNavigation(cell, label, scripted, enhanced);
          if (!onlyWorkbench && (width === 320 || width === 1440)) {
            for (const delay of native ? [350] : [350, 1250]) {
              await probe(label + '.F01.' + delay, () => historyCheck(cell, label + '-' + delay, scripted, enhanced, delay));
            }
            if (enhanced && product.mode === 'single' && scripted && width === 320) {
              await probe(label + '.F01.350-tab', () => historyCheck(cell, label + '-350-tab', scripted, enhanced, 350, true));
            }
          }
          if (!onlyWorkbench && enhanced && (native || (product.mode === 'single' && width === 1440))) {
            await cell.page.goto(cell.url);
            await sourceChecks(cell, label, scripted);
          }
          if (enhanced && scripted && product.mode === 'single' && (width === 320 || native)) await benchChecks(cell, label);
          if (native) await probe(label + '.native-zoom', async () => {
            await cell.page.bringToFront();
            const metrics = () => cell.page.evaluate(() => ({ dpr: devicePixelRatio, width: innerWidth,
              height: innerHeight, overflow: document.documentElement.scrollWidth > innerWidth + 1,
              title: document.title, hidden: document.hidden, url: location.href }));
            const before = await metrics();
            try {
              nativeKeys(...Array(5).fill('Control_L+equal'));
              const after = await waitForValue(metrics, value => value.dpr === before.dpr * 2,
                '原生浏览器快捷键未观测到 200%');
              const name = label + '-native-200.png';
              try {
                const root = execFileSync('xprop', ['-root', '_NET_ACTIVE_WINDOW'], { encoding: 'utf8', timeout: 5000 });
                const id = root.match(/0x[0-9a-f]+/i)?.[0];
                assert(id && id !== '0x0', '缺活动 Chrome 窗口');
                const properties = execFileSync('xprop', ['-id', id, '_NET_WM_PID', '_NET_WM_NAME'],
                  { encoding: 'utf8', timeout: 5000 });
                const pid = Number(properties.match(/_NET_WM_PID[^=]*= *(\d+)/)?.[1]);
                const title = properties.match(/_NET_WM_NAME[^=]*= *"([^\n]*)"/)?.[1] ?? '';
                assert(pid === host.pid && title.includes(after.title) && !after.hidden, '实际前台窗体与受验页不符');
                const raw = execFileSync('import', ['-window', 'root', 'png:-'], { timeout: 15000, maxBuffer: 16 * 1024 * 1024 });
                const screenshotPath = join(output, name);
                writeFileSync(screenshotPath, raw, { flag: 'wx' });
                const screenshot = { name, ...nativePng(screenshotPath) };
                return { before, after, nativeKeys: 5, activeWindow: { pid, title }, screenshot };
              } catch (cause) {
                throw new Blocked(cause.message);
              }
            } finally {
              nativeKeys('Control_L+0');
            }
          });
        } catch (error) {
          appendFileSync(join(output, 'cell-errors.ndjson'), JSON.stringify({label, message: error.message, stack: error.stack}) + '\n');
        } finally {
          await cell?.context.close();
        }
  }
} finally {
  const run = JSON.stringify({ mode, buildSha256: sha256(readFileSync(manifest)), host, clipboardReads }) + '\n';
  writeFileSync(join(output, 'execution.json'), run, { flag: 'wx' });
  const report = journal.write(join(output, 'report.json'), {
    contract: plan.contract, diagnosticOnly: true, mode, host, executionSha256: sha256(run),
    build: resolve(manifest), buildSha256: sha256(readFileSync(manifest))
  });
  console.log(JSON.stringify({ result: report.status, firstFailure: report.firstFailure?.id,
    checks: report.checks.length, evidence: join(output, 'report.json') }));
  await browser.close();
  process.exitCode = report.status === 'PASS' ? 0 : report.status === 'FAIL' ? 1 : 2;
}
