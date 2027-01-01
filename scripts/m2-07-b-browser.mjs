import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import { createRequire } from 'node:module';
import { appendFileSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { arch } from 'node:os';
import { dirname, join, resolve } from 'node:path';
import { setTimeout as delay } from 'node:timers/promises';
import { pathToFileURL } from 'node:url';
import { Blocked, byteRecord, collector, compareBytes, selectionBytes, sha256, uniqueFragment } from './m2-07-b-evidence.mjs';

const [manifest, evidencePath, mode = 'targeted'] = process.argv.slice(2);
assert(manifest && evidencePath && ['targeted', 'full', 'native', 'native-workbench'].includes(mode),
  'node scripts/m2-07-b-browser.mjs <build.json> <new-evidence-directory> [targeted|full|native|native-workbench]');
const build = JSON.parse(readFileSync(manifest, 'utf8'));
assert(build.diagnosticOnly && build.contract === 'mbi-m2-07-b-isolated@1');
const plan = JSON.parse(readFileSync(join(build.workingDirectory, 'expectations.json'), 'utf8'));
const output = resolve(evidencePath);
mkdirSync(output);
const journal = collector();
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
try {
  const { chromium } = require(process.env.MBI_PLAYWRIGHT_MODULE || 'playwright-core');
  browser = await chromium.launch({
    executablePath: process.env.MBI_BROWSER_EXECUTABLE,
    headless: !native,
    args: native ? ['--window-size=1448,960'] : []
  });
} catch (cause) {
  await probe('environment.browser', () => { throw new Blocked(cause.message); });
  const evidence = join(output, 'report.json');
  const report = journal.write(evidence, { contract: plan.contract, diagnosticOnly: true, mode,
    build: resolve(manifest), buildSha256: sha256(readFileSync(manifest)) });
  console.log(JSON.stringify({ result: report.status, checks: report.checks.length, evidence }));
  process.exit(2);
}
const version = browser.version();
const os = 'Debian ' + readFileSync('/etc/debian_version', 'utf8').trim();
const host = { browser: version, os, arch: arch(), headless: !native, protocol: 'file:' };
const matrix = mode === 'full' ? [320, 390, 768, 1440] : mode === 'targeted' ? [320, 1440] : [1440];

async function prepare(product, width, scripted) {
  assert.equal(sha256(readFileSync(product.entry)), product.sha256, 'build product differs from manifest');
  const context = await browser.newContext({
    offline: true, javaScriptEnabled: scripted, reducedMotion: 'reduce',
    viewport: native ? null : { width, height: width === 320 ? 640 : 900 }
  });
  context.setDefaultTimeout(4000);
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
  return { page, context, url, external, errors, online, offline: disconnected.failure().errorText };
}

const fragmentState = page => page.evaluate(() => {
  const fragment = decodeURIComponent(location.hash.slice(1));
  const anchor = document.getElementById(fragment);
  const bounds = anchor?.getBoundingClientRect();
  const focus = document.activeElement;
  return {
    fragment, focus: focus.id || focus.tagName, y: scrollY, top: bounds?.top, bottom: bounds?.bottom,
    visible: !!bounds && bounds.bottom > 0 && bounds.top < innerHeight && bounds.height > 0,
    current: [...document.querySelectorAll('.lds-toc a[aria-current="location"]')]
      .map(link => decodeURIComponent(link.hash.slice(1))),
    opened: [...document.querySelectorAll('article details[open] > summary')].map(node => node.id || node.textContent)
  };
});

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
    async () => (await uniqueFragment(page.locator('article .ltk-section-shortcuts'), handout)).press('Enter') :
    () => chooseToc(page, handout);
  const observations = [];
  async function observe(action, target, focusRequired = false) {
    await page.waitForTimeout(delay);
    const state = await fragmentState(page);
    const match = state.fragment === target && state.visible &&
      (!scripted || !focusRequired || state.focus === target);
    observations.push({ action, target, focusRequired, ...state, match });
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
  for (const id of [plan.handout, plan.source]) {
    await page.goto('about:blank');
    await page.goto(url + '#' + encodeURIComponent(id));
    await observe('fresh-' + id, id);
  }
  return { delay, withTab, observations, pass: observations.every(item => item.match) };
}

async function openPreview(page, filename) {
  const pattern = new RegExp('^' + filename.replaceAll('.', '\\.') + ' · ');
  const summary = page.locator('details.ltk-preview > summary').filter({ hasText: pattern });
  assert.equal(await summary.count(), 1, 'unique preview bound to ' + filename);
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
      writeFileSync(join(output, label + '.download-' + item.name), actual, { flag: 'wx' });
      const proof = compareBytes(expected, actual);
      return { ...proof, pass: proof.match };
    });
    for (const kind of ['dom', 'range', 'selection', 'button']) {
      await probe(label + '.lf.' + item.name + '.' + kind, async () => {
        if (kind === 'button' && !native) throw new Blocked('复制按钮需要有头模式和真实 X11 读取');
        const panel = await openPreview(page, item.name);
        const code = panel.locator('pre code');
        assert.equal(await code.count(), 1);
        if (kind === 'button') {
          await page.bringToFront();
          await panel.getByRole('button', { name: /^复制/ }).click();
          const actual = nativeKeys('clipboard');
          writeFileSync(join(output, label + '.clipboard-' + item.name), actual, { flag: 'wx' });
          const proof = compareBytes(expected, actual);
          return { ...proof, preview: byteRecord(parsed), pass: proof.match };
        }
        const captured = await code.evaluate((element, operation) => {
          if (operation === 'dom') return element.textContent;
          if (operation === 'range') {
            const range = document.createRange();
            range.selectNodeContents(element);
            return range.toString();
          }
          getSelection().selectAllChildren(element);
          const selected = getSelection().toString();
          getSelection().removeAllRanges();
          return selected;
        }, kind);
        const actual = Buffer.from(captured, 'utf8');
        if (kind === 'selection') return selectionBytes(parsed, actual,
          { ...host, scripted, target: 'pre code', operation: 'selectAllChildren' });
        const proof = compareBytes(parsed, actual);
        return { ...proof, pass: proof.match };
      }, kind === 'button' && !scripted ?
        { applicability: 'excluded', basis: '禁脚本输出无可操作复制按钮，下载单列。' } : {});
    }
  }
  if (native && scripted) await probe(label + '.lf.single.txt.native-drag', async () => {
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
        y: Math.round(top + line.top + line.height / 2) };
    });
    nativeKeys('drag', coordinates.startX, coordinates.y, coordinates.endX, coordinates.y);
    const selected = await code.evaluate(element => {
      const selection = getSelection();
      return { text: selection.toString(), target: element.contains(selection.anchorNode) && element.contains(selection.focusNode) };
    });
    nativeKeys('Control_L+c');
    const clipboard = nativeKeys('clipboard');
    writeFileSync(join(output, label + '.native-ctrl-c-single.txt'), clipboard, { flag: 'wx' });
    const x11 = execFileSync('ps', ['-C', 'Xvfb', '-o', 'args='], { encoding: 'utf8' });
    const display = x11.split('\n').some(row => row.split(/\s+/).includes(process.env.DISPLAY)) ? 'Xvfb/X11' : 'X11';
    const read = selectionBytes(Buffer.from(item.preview), Buffer.from(selected.text), {
      ...host, ...coordinates, scripted, target: selected.target ? 'pre code' : undefined,
      operation: 'single-line-drag', display
    });
    return { ...read, clipboard: byteRecord(clipboard), documentSelection: selected,
      pass: selected.target && read.pass && clipboard.equals(Buffer.from(selected.text)) };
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
    await reset.press('Enter');
    await expectFrame(0);
    await clock(900);
    await expectFrame(0);
    return { pass: await point.isDisabled() && await play.isDisabled() && await reveal.isDisabled(),
      gate: await control('status').innerText() };
  });
  await probe(label + '.workbench.pause-before-frame', async () => {
    await reset.press('Enter');
    await predict();
    await play.press('Enter');
    await play.press('Space');
    await clock(950);
    await expectFrame(0);
    return { pass: await reveal.isDisabled(), status: await control('status').innerText() };
  }, { dependencies: [boardReady] });
  await probe(label + '.workbench.painted-first-step', async () => {
    await reset.press('Enter');
    await predict('未提交');
    await play.press('Enter');
    assert(await reveal.isDisabled());
    await page.waitForFunction(() => document.querySelector('[data-workbench]').shadowRoot.querySelector('#trace')
      .textContent.startsWith('1/4'));
    await play.press('Space');
    await expectFrame(1);
    await reveal.press('Enter');
    assert(await control('judgment').isVisible());
    await back.press('Enter');
    await expectFrame(0);
    return { pass: await reveal.isDisabled() && await control('judgment').isHidden(),
      prediction: await prediction.inputValue() };
  }, { dependencies: [boardReady] });
  await probe(label + '.workbench.rapid-switch', async () => {
    await selectByKey(select, 'A');
    await reset.press('Enter');
    await predict('已提交');
    await play.press('Enter');
    await selectByKey(select, 'B');
    await selectByKey(select, 'C');
    await clock(950);
    await expectFrame(0);
    return { pass: await select.inputValue() === 'C' && await prediction.inputValue() === '' && await reveal.isDisabled() };
  }, { dependencies: [boardReady] });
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
    assert(await fold.evaluate(node => node.open));
    await handout.press('Space');
    assert(!await fold.evaluate(node => node.open));
    const after = await trace.innerText();
    const focus = await handout.evaluate(node => node === document.activeElement);
    return { before, after, focus, pass: before === after && await prediction.inputValue() === '未知' && focus };
  }, { dependencies: [boardReady] });
  await probe(label + '.workbench.manual-terminal', async () => {
    const cases = JSON.parse(readFileSync(join(build.workingDirectory, 'cases.json'), 'utf8'));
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
        assert.equal(await control('judgment').innerText(), entry.outcome + '。' + entry.basis);
        await reset.press('Enter');
        await expectFrame(0);
        assert.equal(await prediction.inputValue(), '');
        assert.equal(await select.inputValue(), entry.id);
        rows.push({ case: entry.id, choice, observed, focused });
      }
    }
    return { rows };
  }, { dependencies: [boardReady] });
  await probe(label + '.workbench.automatic-terminal', async () => {
    await reset.press('Enter');
    await predict();
    await play.press('Enter');
    await page.waitForFunction(() => document.querySelector('[data-workbench]').shadowRoot
      .querySelector('#trace').textContent.startsWith('4/4'));
    await clock(900);
    await expectFrame(4);
    return { pass: await reset.evaluate(node => node === node.getRootNode().activeElement),
      status: await control('status').innerText() };
  }, { dependencies: [boardReady] });
  await probe(label + '.workbench.visibility', async () => {
    if (!native) throw new Blocked('真后台切页需要有头 X11 桌面');
    await page.bringToFront();
    await reset.press('Enter');
    await predict();
    async function hideAt(frame) {
      nativeKeys('Control_L+t');
      try {
        await waitForValue(() => page.evaluate(() => document.hidden), hidden => hidden, '真实切页后 document.hidden 未变为 true');
        await clock(1050);
        await expectFrame(frame);
      } finally {
        nativeKeys('Control_L+w');
      }
      await waitForValue(() => page.evaluate(() => document.hidden), hidden => !hidden, '返回原页后 document.hidden 未恢复 false');
      await clock(950);
      await expectFrame(frame);
      assert.equal(await play.getAttribute('aria-pressed'), 'false');
    }
    await play.press('Enter');
    await hideAt(0);
    assert(await reveal.isDisabled());
    await play.press('Enter');
    await page.waitForFunction(() => document.querySelector('[data-workbench]').shadowRoot
      .querySelector('#trace').textContent.startsWith('1/4'));
    await hideAt(1);
    return { frames: [0, 1], background: 'observed document.hidden on actual X11 tab', explicitResume: true };
  }, { dependencies: [boardReady] });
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
        focus: node === node.getRootNode().activeElement, reduced: matchMedia('(prefers-reduced-motion: reduce)').matches };
    });
    const same = await point.evaluate((node, old) => node === old, reference);
    const sizes = await board.locator('button,select').evaluateAll(nodes => nodes.map(node => {
      const { width, height } = node.getBoundingClientRect();
      return { id: node.id, width, height };
    }));
    return { geometry, sizes, same, pass: sizes.every(({ width, height }) => width >= 44 && height >= 44) &&
      geometry.visible && geometry.focus && geometry.reduced && same };
  }, { dependencies: [boardReady] });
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
    const pass = state.utf8 && state.noPageOverflow && state.hasQuestion && state.visibleMechanism && state.staticCard &&
      (!enhanced || (state.handoutClosed && state.answerClosed)) && (scripted || state.unmounted) &&
      (!enhanced || !cell.url.endsWith('enhanced-single.html') || state.inline) &&
      !cell.external.length && !cell.errors.length;
    return { ...state, offline: cell.offline, external: cell.external, errors: cell.errors, pass: Boolean(pass) };
  });
  if (!enhanced || build.legacy) return;
  await probe(label + '.D03.explicit-teaching-toc', async () => {
    const actual = await page.locator('.lds-toc a').evaluateAll(links =>
      links.map(link => decodeURIComponent(link.hash.slice(1))));
    return { expected: plan.teachingChapters, actual, pass: JSON.stringify(actual) === JSON.stringify(plan.teachingChapters) };
  });
  await probe(label + '.D07.handout-subtree-excluded', async () => {
    const ignored = [plan.handout, ...plan.handoutChildren];
    const existing = await page.evaluate(ids => ids.map(id => ({ id, tag: document.getElementById(id)?.tagName })), ignored);
    const actual = await page.locator('.lds-toc a').evaluateAll(links =>
      links.map(link => decodeURIComponent(link.hash.slice(1))));
    return { ignored, existing, actual, pass: existing.every(item => item.tag && !actual.includes(item.id)) };
  });
  await probe(label + '.D07.header-entry', async () => {
    const target = await page.locator('header a[href]').evaluateAll((links, id) => links.filter(link =>
      decodeURIComponent(link.hash.slice(1)) === id).map(link => link.getAttribute('href')), plan.handoutShortcut);
    return { expected: '顶部 Header 的原生讲义入口', actual: target, pass: target.length === 1 };
  });
  await probe(label + '.D07.body-shortcut', async () => {
    const target = await uniqueFragment(page.locator('article .ltk-section-shortcuts'), plan.handoutShortcut);
    const summary = page.locator('summary[id=' + JSON.stringify(plan.handoutShortcut) + ']');
    assert.equal(await summary.count(), 1);
    const root = summary.locator('..');
    assert.equal(await root.evaluate(section => section.open), false);
    await target.press('Enter');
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
    const focusAfterClose = await summary.evaluate(el => el === document.activeElement);
    return { href: await target.getAttribute('href'), state, opened, closed, title, focusAfterClose,
      pass: opened && closed && title === plan.handout && focusAfterClose && (!scripted || focused) };
  });
  await probe(label + '.D04.child-to-parent', async () => {
    const observations = [];
    for (const [child, parent] of Object.entries(plan.childSections)) {
      await page.goto(url + '#' + encodeURIComponent(child));
      await page.waitForTimeout(350);
      const state = await fragmentState(page);
      observations.push({ child, parent, ...state, pass: state.current.length === 1 && state.current[0] === parent && state.visible });
    }
    const handout = plan.handoutShortcut;
    await (await uniqueFragment(page.locator('article .ltk-section-shortcuts'), handout)).press('Enter');
    await page.waitForTimeout(350);
    const state = await fragmentState(page);
    const parent = plan.teachingChapters.at(-1);
    observations.push({ handout, parent, ...state, pass: state.current.length === 1 && state.current[0] === parent && state.visible });
    return { observations, pass: observations.every(row => row.pass) };
  }, scripted ? {} : { applicability: 'excluded', basis: '禁脚本保留原生导航，动态 aria-current 仅在脚本态验。' });
}

try {
  for (const product of build.products) {
    if (native && (product.form !== 'enhanced' || product.mode !== 'single')) continue;
    const enhanced = product.form === 'enhanced';
    for (const width of matrix) {
      for (const scripted of [true, false]) {
        if (onlyWorkbench && !scripted) continue;
        const label = [product.form, product.mode, width, scripted ? 'js' : 'no-js'].join('-');
        let cell;
        try {
          cell = await prepare(product, width, scripted);
          if (!onlyWorkbench) await layoutAndNavigation(cell, label, scripted, enhanced);
          if (!onlyWorkbench && (width === 320 || width === 1440) && (!native || scripted)) {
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
              overflow: document.documentElement.scrollWidth > innerWidth + 1 }));
            const before = await metrics();
            try {
              nativeKeys(...Array(5).fill('Control_L+equal'));
              const after = await waitForValue(metrics, value => value.dpr === before.dpr * 2,
                '原生浏览器快捷键未观测到 200%');
              await screenshot(cell.page, label + '-native-200');
              return { before, after, nativeKeys: 5, pass: after.dpr === before.dpr * 2 &&
                Math.abs(after.width * 2 - before.width) <= 2 && !after.overflow };
            } finally {
              nativeKeys('Control_L+0');
            }
          });
        } catch (error) {
          await probe(label + '.browser-cell-error', () => { throw error; });
        } finally {
          await cell?.context.close();
        }
      }
    }
  }
} finally {
  const report = journal.write(join(output, 'report.json'), {
    contract: plan.contract, diagnosticOnly: true, mode, host,
    build: resolve(manifest), buildSha256: sha256(readFileSync(manifest))
  });
  console.log(JSON.stringify({ result: report.status, firstFailure: report.firstFailure?.id,
    checks: report.checks.length, evidence: join(output, 'report.json') }));
  await browser.close();
  process.exitCode = report.status === 'PASS' ? 0 : report.status === 'FAIL' ? 1 : 2;
}
