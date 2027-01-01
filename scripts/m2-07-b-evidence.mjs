import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import { createHash } from 'node:crypto';
import { readFileSync, writeFileSync } from 'node:fs';
import { basename, join } from 'node:path';

export const sha256 = value => createHash('sha256').update(value).digest('hex');

export class Blocked extends Error {}
export class NotRun extends Error {}

export function compareBytes(expected, actual) {
  return { match: expected.equals(actual), expected: byteRecord(expected), actual: byteRecord(actual) };
}

export function byteRecord(bytes) {
  return { size: bytes.length, sha256: sha256(bytes), hex: bytes.toString('hex') };
}

// The exact native Selection operations witnessed in A2. Product version
// alone is insufficient, and this comparison is never used for copies.
export const a2Chrome = '0b20b130e7edd9dd51873be867761295fe0cfad490c2b9a64f95bd3cfc08fa71';
export const a2Xvfb = '16667b1eaafbe0b09527c2152e45f81b4b8e977012281062fc2fb2427afa66ce';

function singleLineDrag({ startX, endX, y, targetBounds }) {
  const { left, right, top, bottom } = targetBounds ?? {};
  return [startX, endX, y, left, right, top, bottom].every(Number.isFinite) &&
    startX < endX && left < right && top < y && y < bottom &&
    Math.abs(startX - left) <= 3 && Math.abs(endX - right) <= 5;
}

let lastPng;
export function nativePng(path) {
  let bytes;
  try {
    bytes = readFileSync(path);
    const digest = sha256(bytes);
    if (lastPng?.sha256 === digest) return lastPng;
    const [type, width, height, colors] = execFileSync('identify', ['-format', '%m %w %h %k', 'png:-'],
      { input: bytes, encoding: 'utf8', timeout: 8000 }).trim().split(/\s+/);
    assert(type === 'PNG' && Number(width) > 0 && Number(height) > 0 && Number(colors) > 1,
      'PNG is blank or invalid');
    lastPng = { sha256: digest, width: Number(width), height: Number(height), colors: Number(colors) };
    return lastPng;
  } catch (cause) {
    throw new Blocked('原生窗口 PNG 缺失、不可读或单色：' + cause.message);
  }
}

export function selectionBytes(expected, actual, environment) {
  const result = compareBytes(expected, actual);
  const { browser, product, binarySha256, os, arch, protocol, headless, scripted,
    selection, operation, display, dpr, width, height } = environment;
  const bound = selection?.target === 'pre code' && selection.anchor === true && selection.focus === true &&
    (operation === 'selectAllChildren' || operation === 'single-line-drag');
  const a2 = bound && product === 'Google Chrome for Testing' && binarySha256 === a2Chrome &&
    browser === '151.0.7922.34' && os === 'Debian 13.7' && arch === 'x64' &&
    protocol === 'file:' && scripted === true;
  const witnessed = a2 && ((headless === true && operation === 'selectAllChildren') ||
    (headless === false && operation === 'single-line-drag' && display?.sha256 === a2Xvfb &&
      typeof display?.id === 'string' && singleLineDrag(environment) && dpr === 1 && width === 1440 && height === 873));
  const exception = witnessed && expected.at(-1) === 10 && actual.equals(expected.subarray(0, -1));
  return { ...result, pass: Boolean(bound && (result.match || exception)), exception: Boolean(exception), environment };
}

export function resolveByteRecord(record) {
  assert(typeof record?.hex === 'string' && /^(?:[0-9a-f]{2})*$/.test(record.hex), 'invalid hexadecimal evidence');
  const bytes = Buffer.from(record.hex, 'hex');
  assert.deepEqual(byteRecord(bytes), record, 'byte evidence has inconsistent metadata');
  return bytes;
}

export async function uniqueFragment(scope, fragment) {
  assert(fragment, 'a named fragment is required');
  const raw = '#' + fragment;
  const encoded = '#' + encodeURIComponent(fragment);
  const selector = value => `a[href=${JSON.stringify(value)}]`;
  const link = scope.locator(`${selector(raw)},${selector(encoded)}`);
  assert.equal(await link.count(), 1, `expected one same-page link to ${encoded}`);
  return link;
}

export async function handoutEntry(page, fragment) {
  const scope = page.locator('header, article > .ltk-section-shortcuts');
  const link = await uniqueFragment(scope, fragment);
  const entry = await link.evaluate((element, id) => {
    const targets = [...document.querySelectorAll('[id]')].filter(node => node.id === id);
    const target = new URL(element.href);
    target.hash = '';
    const current = new URL(location.href);
    current.hash = '';
    return {
      id, href: element.getAttribute('href'), placement: element.closest('header') ? 'header' : 'article',
      label: element.innerText, samePage: target.href === current.href,
      targetExists: targets.length === 1 && targets[0].matches('details > summary'),
      keyboard: element.tabIndex >= 0 && !element.closest('[inert], [aria-hidden="true"]'),
      visible: element.getClientRects().length > 0 && element.checkVisibility({
        opacityProperty: true, visibilityProperty: true, contentVisibilityAuto: true
      })
    };
  }, fragment);
  return { link, entry };
}

export function validHandoutEntry(entry, fragment) {
  return entry.id === fragment && ['header', 'article'].includes(entry.placement) &&
    ['#' + fragment, '#' + encodeURIComponent(fragment)].includes(entry.href) &&
    entry.label.includes('讲义') && entry.samePage && entry.targetExists && entry.keyboard && entry.visible;
}

export async function chooseHandoutEntry(page, fragment) {
  const { link, entry } = await handoutEntry(page, fragment);
  assert(validHandoutEntry(entry, fragment), 'a visible, keyboard-accessible handout shortcut is required');
  await link.press('Enter');
  return link;
}

export async function sourceSummary(page, filename) {
  const escaped = filename.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
  const summary = page.locator('details.ltk-preview > summary').filter({ hasText: new RegExp('^' + escaped + ' · ') });
  assert.equal(await summary.count(), 1, 'unique preview bound to ' + filename);
  return summary;
}

export async function openNativeDisclosure(summary, gesture) {
  assert(['Space', 'click'].includes(gesture));
  assert.equal(await summary.count(), 1, 'unique native disclosure is required');
  const state = () => summary.evaluate(node => {
    const detail = node.parentElement;
    const contents = [...detail.children].filter(child => child !== node);
    return { open: detail.matches('details[open]'), readable: contents.some(child =>
      child.checkVisibility({ opacityProperty: true, visibilityProperty: true })) };
  });
  const before = await state();
  if (!before.open) {
    if (gesture === 'Space') await summary.press('Space');
    else await summary.click();
  }
  return { before, gesture: before.open ? null : gesture, after: await state() };
}

export function overall(checks) {
  const required = checks.filter(check => check.applicability === 'required');
  if (required.some(check => check.status === 'FAIL')) return 'FAIL';
  return required.length && required.every(check => check.status === 'PASS') ? 'PASS' : 'BLOCKED';
}

export function recompute(plan, samples, decide, evidenceDir) {
  assert(new Set(plan.map(row => row.id)).size === plan.length, 'duplicate plan key');
  assert(new Set(samples.map(row => row.id)).size === samples.length, 'duplicate sample key');
  assert(samples.every(row => plan.some(entry => entry.id === row.id)), 'unplanned sample');
  const checks = [];
  for (const entry of plan) {
    const { id, applicability, basis, dependencies } = entry;
    const check = { id, applicability, basis, dependencies };
    const sample = samples.find(row => row.id === id);
    const prereqs = dependencies.map(dependency => {
      const row = checks.find(item => item.id === dependency);
      assert(row, 'unknown or forward dependency ' + dependency);
      return row;
    });
    const disabled = applicability === 'excluded' || prereqs.some(row => row.status !== 'PASS');
    if (disabled || !sample) {
      assert(!sample, 'sample supplied for inapplicable or unmet dependency ' + id);
      check.status = applicability === 'excluded' ? 'NOT APPLICABLE' : 'NOT RUN';
    } else if (sample.problem) {
      assert(['FAIL', 'BLOCKED', 'NOT RUN'].includes(sample.problem.status) && sample.problem.message);
      check.status = sample.problem.status;
      check.observed = sample.problem;
    } else {
      check.observed = sample.observed;
      try {
        if (sample.observed?.file) {
          const name = sample.observed.file;
          assert.equal(name, basename(name), 'evidence must be local');
          assert.deepEqual(readFileSync(join(evidenceDir, name)), resolveByteRecord(sample.observed.actual),
            'raw evidence differs from its byte record');
        }
        const prior = dependency => {
          assert(dependencies.includes(dependency), 'undeclared evidence lookup ' + dependency);
          const proof = checks.find(row => row.id === dependency);
          assert.equal(proof?.status, 'PASS', 'unverified prerequisite ' + dependency);
          return proof.observed;
        };
        check.status = decide(entry, sample.observed, prior, evidenceDir) === true ? 'PASS' : 'FAIL';
      } catch (cause) {
        check.status = cause instanceof Blocked ? 'BLOCKED' : 'FAIL';
        check.validationError = cause.message;
      }
    }
    checks.push(check);
  }
  const first = checks.find(row => row.status === 'FAIL');
  const observed = first && (first.observed ?? { validationError: first.validationError });
  return { status: overall(checks), firstFailure: first ? { id: first.id, evidence: observed,
    sha256: sha256(JSON.stringify(observed)) } : null, checks };
}

export function collector(plan, decide, evidenceDir) {
  const samples = [];
  const attempted = new Set();
  async function probe(id, fn) {
    assert(plan.some(row => row.id === id) && !attempted.has(id), 'unknown or repeated probe ' + id);
    attempted.add(id);
    const eligible = recompute(plan, samples, decide, evidenceDir).checks.find(row => row.id === id);
    const prerequisites = plan.find(row => row.id === id).dependencies;
    const states = recompute(plan, samples, decide, evidenceDir).checks;
    if (eligible.applicability === 'excluded' || prerequisites.some(key => states.find(row => row.id === key).status !== 'PASS')) return;
    try {
      samples.push({ id, observed: await fn() });
    } catch (cause) {
      const status = cause instanceof Blocked ? 'BLOCKED' : cause instanceof NotRun ? 'NOT RUN' : 'FAIL';
      samples.push({ id, problem: { status, message: cause.message, stack: cause.stack,
        ...(cause.code === 'ERR_ASSERTION' && { expected: cause.expected, actual: cause.actual }) } });
    }
  }

  function write(output, identity) {
    const result = { ...identity, planSha256: sha256(JSON.stringify(plan)),
      ...recompute(plan, samples, decide, evidenceDir), samples };
    writeFileSync(output, JSON.stringify(result, null, 2) + '\n', { flag: 'wx' });
    return result;
  }

  return { probe, write };
}
