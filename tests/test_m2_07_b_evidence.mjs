import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import { mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { test } from 'node:test';
import { a2Chrome, a2Xvfb, Blocked, collector, compareBytes, nativePng, recompute, selectionBytes, sha256 } from '../scripts/m2-07-b-evidence.mjs';
import { fileTree } from '../scripts/m2-07-b-identity.mjs';
import { decide, plannedChecks } from '../scripts/m2-07-b-plan.mjs';

const original = 'package demo\r\n\r\nvar count=1\r\n';
const preview = 'package demo\n\nvar count=1\n';
const spec = (id, rule, expected, overrides = {}) => ({ id, rule, expected, basis: 'A2 Fixture',
  applicability: 'required', dependencies: [], ...overrides });
const select = { target: 'pre code', anchor: true, focus: true };
const coordinates = { startX: 376, endX: 557, y: 524,
  targetBounds: { left: 378, right: 553, top: 518, bottom: 530 } };
const chrome = { browser: '151.0.7922.34', product: 'Google Chrome for Testing', binarySha256: a2Chrome,
  os: 'Debian 13.7', arch: 'x64', protocol: 'file:', headless: true, scripted: true,
  selection: select, operation: 'selectAllChildren' };

test('preserves original, preview, Selection and Ctrl+C as different byte operations', () => {
  assert.deepEqual([Buffer.byteLength(original), Buffer.byteLength(preview), Buffer.byteLength(preview.slice(0, -1))], [29, 26, 25]);
  assert(!compareBytes(Buffer.from(original), Buffer.from(preview)).match);
  const bytes = Buffer.from('single\n');
  const strict = compareBytes(bytes, bytes.subarray(0, -1));
  assert(!decide(spec('ctrl-c', 'bytes', 'single\n'), { ...strict, pass: true }));
  assert(!compareBytes(Buffer.from('Å\n'), Buffer.from('Å\n')).match);
  assert(!compareBytes(Buffer.from(' \t\n'), Buffer.from(' \n')).match);
});

test('Selection requires both real endpoints even on exact text and limits the A2 exception', () => {
  for (const sample of ['single\n', 'double\n\n', preview, '末空格 \n', '\t缩进\n\n中间\n']) {
    const expected = Buffer.from(sample);
    const truncated = expected.subarray(0, -1);
    assert(!selectionBytes(expected, expected, {}).pass);
    assert(selectionBytes(expected, expected, { operation:'selectAllChildren', selection:select }).pass);
    assert(selectionBytes(expected, truncated, chrome).exception);
    assert(!selectionBytes(expected, expected.subarray(0, -2), chrome).pass);
    for (const invalid of [{ os: 'Debian 13.8' }, { protocol: 'http:' }, { headless: false }, { scripted: false },
      { selection: { ...select, target: 'article' } }, { selection: { ...select, anchor: false } },
      { selection: { ...select, focus: false } }, { product: 'Chromium' }, { binarySha256: 'other' },
      { operation: 'drag' }, { browser: '151.0.7922.35' }]) {
      assert(!selectionBytes(expected, truncated, { ...chrome, ...invalid }).pass);
    }
  }
  const mouse = { ...chrome, headless: false, operation: 'single-line-drag',
    display: { id: ':146', sha256: a2Xvfb }, ...coordinates, dpr: 1, width: 1440, height: 873 };
  const [expected, picked] = [Buffer.from('line\n'), Buffer.from('line')];
  assert(selectionBytes(expected, picked, mouse).exception);
  const { startX, ...missing } = mouse;
  assert.equal(startX, coordinates.startX);
  assert(!selectionBytes(expected, picked, missing).pass);
  assert(!selectionBytes(expected, picked, { ...mouse, y: 501 }).pass);
  assert(!selectionBytes(expected, picked, { ...mouse, height: 869 }).pass);
  assert(!selectionBytes(expected, picked, { ...mouse, display: { id: ':146', sha256: 'wrong' } }).pass);
});

test('fixed evidence plan rejects a forged CRLF pass and preserves original failure', async () => {
  const root = mkdtempSync(join(tmpdir(), 'mbi-isolated-evidence-'));
  try {
    const plan = [spec('copy', 'bytes', original, { file: 'copy.txt' }), spec('wait', 'browser', null),
      spec('download', 'bytes', original), spec('repeat', 'browser', null, { dependencies: ['copy'] }),
      spec('missing', 'browser', null), spec('noscript-copy', 'bytes', original, { applicability: 'excluded' })];
    writeFileSync(join(root, 'copy.txt'), preview);
    const journal = collector(plan, decide, root);
    await journal.probe('copy', async () => ({ ...compareBytes(Buffer.from(original), Buffer.from(preview)),
      file: 'copy.txt', match: false, pass: true }));
    await journal.probe('wait', async () => { throw new Blocked('系统剪贴板不可读'); });
    await journal.probe('download', async () => compareBytes(Buffer.from(original), Buffer.from(original)));
    await journal.probe('repeat', async () => { assert.fail('not executed'); });
    await journal.probe('noscript-copy', async () => { assert.fail('not applicable'); });
    const path = join(root, 'report.json');
    const result = journal.write(path, {});
    assert.deepEqual(result.checks.map(row => row.status), ['FAIL', 'BLOCKED', 'PASS', 'NOT RUN', 'NOT RUN', 'NOT APPLICABLE']);
    assert.equal(result.status, 'FAIL');
    assert.equal(result.firstFailure.id, 'copy');
    assert.equal(result.firstFailure.sha256, sha256(JSON.stringify(result.firstFailure.evidence)));
    assert.equal(recompute(plan, result.samples.slice(2), decide, root).status, 'BLOCKED');
    assert.throws(() => recompute(plan, [{ id: 'noscript-copy', observed: {} }], decide, root), /inapplicable/);
    assert.throws(() => journal.write(path, {}), { code: 'EEXIST' });
    writeFileSync(join(root, 'copy.txt'), original);
    assert.match(recompute(plan, result.samples, decide, root).checks[0].validationError, /raw evidence differs/);
  } finally {
    rmSync(root, { recursive: true });
  }
});

test('same CLI entry does not hide changed transitive runtime bytes', () => {
  const root = mkdtempSync(join(tmpdir(), 'mbi-runtime-'));
  try {
    writeFileSync(join(root, 'cli.js'), "import './shell.js'");
    writeFileSync(join(root, 'shell.js'), 'old');
    const initial = fileTree(root);
    writeFileSync(join(root, 'shell.js'), 'new');
    assert.deepEqual(fileTree(root)[0], initial[0]);
    assert.notDeepEqual(fileTree(root), initial);
  } finally {
    rmSync(root, { recursive: true });
  }
});

test('fixed F01 plan requires an independent entry and leaves deep links independently executable', () => {
  const plan = JSON.parse(readFileSync(new URL('./fixtures/m2-07-b/expectations.json', import.meta.url)));
  const build = { products: [{ form: 'enhanced', mode: 'single', entry: '/candidate.html' }], legacy: false };
  const rows = plannedChecks(build, plan, 'native', []);
  const scope = 'enhanced-single-1440-js.';
  assert(rows.find(row => row.id === scope + 'F01.350').dependencies.includes(scope + 'D07.independent-entry'));
  assert(!rows.find(row => row.id === scope + 'D07.deep-links').dependencies.includes(scope + 'D07.independent-entry'));
  assert.equal(rows.find(row => row.id === scope + 'lf.single.txt.ctrl-c').applicability, 'optional');
});

test('Selection environmental claims must match the sealed fixed cell and operation', () => {
  const bound = spec('native.no-js.lf.crlf.txt.selection', 'selection', preview, {
    selectionCell: { headless: false, scripted: false, operation: 'selectAllChildren', pageKey: 'page' }
  });
  const identity = { ...chrome, headless: false, display: { id: ':184', sha256: a2Xvfb } };
  const page = { scripted: false, viewport: { width: 1440, height: 873, dpr: 1 } };
  const proof = (key, expected, operation) => selectionBytes(Buffer.from(expected), Buffer.from(expected.slice(0, -1)), {
    ...identity, ...page.viewport, ...coordinates, scripted: page.scripted, operation, selection: { ...select, text: expected.slice(0, -1) }
  });
  const prior = id => id === 'page' ? page : { identity };
  const record = proof(bound, preview, 'selectAllChildren');
  assert.equal(decide(bound, record, prior), false);
  assert.throws(() => decide(bound, { ...record, pass: true,
    environment: { ...record.environment, headless: true, scripted: true } }, prior), /contradicts/);

  const drag = { ...bound, expected: 'line\n',
    selectionCell: { ...bound.selectionCell, scripted: true, operation: 'single-line-drag' } };
  page.scripted = true;
  const valid = proof(drag, 'line\n', 'single-line-drag');
  assert.equal(decide(drag, valid, prior), true);
  assert.throws(() => decide(drag, { ...valid, exception: false }, prior), /exception disagrees/);
  assert.throws(() => decide(drag, { ...valid, environment: { ...valid.environment, height: 869 } }, prior), /contradicts/);
});

test('F01 script-off captures a closed summary before the native disclosure', () => {
  const plan = JSON.parse(readFileSync(new URL('./fixtures/m2-07-b/expectations.json', import.meta.url)));
  const expected = { plan, newNavigation: true, enhanced: true, scripted: false, delay: 350, withTab: false };
  const handout = plan.handoutShortcut;
  const source = plan.source;
  const actions = [['question', plan.question], ['handout', handout], ['source', source], ['back', handout],
    ['forward', source], ['refresh', source], ['reselect', source], ['back-again', handout], ['recover', handout]];
  const observations = actions.map(([action, fragment]) => ({
    action, fragment, top: 30, bottom: 60, headerBottom: 0, viewportHeight: 720, handoutOpen: false,
    disclosure: { before: { open: false }, gesture: 'Space', after: { open: true, readable: true } }
  }));
  const receipt = { delay: 350, withTab: false, observations };
  assert.equal(decide({ rule: 'history', expected }, receipt), true);
  assert.equal(decide({ rule: 'history', expected }, { ...receipt,
    observations: observations.map(row => row.action === 'handout' ? { ...row, disclosure: undefined } : row) }), false);
  assert.equal(decide({ rule: 'history', expected: { ...expected, scripted: true } }, { ...receipt,
    observations: observations.map(row => ({ ...row, focus: row.fragment,
      current: [row.fragment === handout ? source : row.fragment], sourceOpen: 1 })) }), false);
});

test('a download replacing the captured clipboard fails even with matching self-reported bytes', () => {
  const root = mkdtempSync(join(tmpdir(), 'mbi-clipboard-'));
  try {
    const file = 'clipboard-crlf.txt';
    const entry = spec('lf.crlf.button', 'button', original, { file });
    const proof = compareBytes(Buffer.from(original), Buffer.from(original));
    writeFileSync(join(root, file), original);
    const actual = recompute([entry], [{ id: entry.id, observed: { ...proof, file, clickTrusted: true,
      clipboardSha256: sha256(preview) } }], decide, root);
    assert.equal(actual.checks[0].status, 'FAIL');
    assert.match(actual.checks[0].validationError, /X11 clipboard digest differs/);
  } finally {
    rmSync(root, { recursive: true });
  }
});

test('native zoom checks the real PNG file and blocks missing or single-color captures', () => {
  const root = mkdtempSync(join(tmpdir(), 'mbi-native-png-'));
  try {
    const name = 'native-200.png';
    const path = join(root, name);
    const url = 'file:///candidate.html';
    const entry = spec('zoom', 'zoom', url, { file: name });
    execFileSync('convert', ['-size', '8x4', 'gradient:black-white', path]);
    const view = { before: { dpr: 1, width: 8 }, after: { dpr: 2, width: 4, height: 2,
      overflow: false, hidden: false, title: 'Candidate', url }, nativeKeys: 5,
      activeWindow: { pid: 42, title: 'Candidate - Chrome' },
      screenshot: { name, ...nativePng(path) } };
    const prior = () => ({ identity: { pid: 42 } });
    assert.equal(decide(entry, view, prior, root), true);
    rmSync(path);
    assert.throws(() => decide(entry, view, prior, root), Blocked);
    execFileSync('convert', ['-size', '8x4', 'xc:white', path]);
    assert.throws(() => decide(entry, view, prior, root), Blocked);
  } finally {
    rmSync(root, { recursive: true });
  }
});

test('only declared teaching chapters enter the directory and own ordinary subsections', () => {
  const check = { rule: 'toc', expected: { chapters: ['A', 'B'], children: { sub: 'A' } } };
  const outline = [['H2', 'A'], ['H3', 'sub'], ['H2', 'B']];
  const actual = ['A', 'B'];
  assert(decide(check, { actual, outline }));
  assert(!decide(check, { actual: ['A', 'sub', 'B'], outline }));
  assert(!decide(check, { actual, outline: [outline[0], outline[2], outline[1]] }));
  const parent = { rule: 'parent', expected: { sub: 'A' } };
  const row = { fragment: 'sub', top: 20, bottom: 45, headerBottom: 0, viewportHeight: 400 };
  assert(decide(parent, { observations: [{ ...row, current: ['A'] }] }));
  assert(!decide(parent, { observations: [{ ...row, current: ['sub'] }] }));
});

test('an explicit handout shortcut in the header or at article start qualifies', () => {
  const check = { rule: 'entry', expected: 'toolkit:section:本课讲义' };
  const entry = { id: check.expected, href: '#' + encodeURIComponent(check.expected), placement: 'article',
    label: '打开本课讲义', samePage: true, targetExists: true, keyboard: true, visible: true };
  assert(decide(check, entry));
  assert(decide(check, { ...entry, placement: 'header' }));
  for (const invalid of [{ label: '更多' }, { href: '#wrong' }, { keyboard: false }, { visible: false },
    { samePage: false }, { targetExists: false }, { placement: 'toc' }]) {
    assert(!decide(check, { ...entry, ...invalid }));
  }
});
