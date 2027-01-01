import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { writeFileSync } from 'node:fs';

export const sha256 = value => createHash('sha256').update(value).digest('hex');

export class Blocked extends Error {}

export function compareBytes(expected, actual) {
  return { match: expected.equals(actual), expected: byteRecord(expected), actual: byteRecord(actual) };
}

export function byteRecord(bytes) {
  return { size: bytes.length, sha256: sha256(bytes), hex: bytes.toString('hex') };
}

// The exact native Selection operations witnessed in A2. Product version
// alone is insufficient, and this comparison is never used for copies.
export function selectionBytes(expected, actual, environment) {
  const result = compareBytes(expected, actual);
  const { browser, os, arch, protocol, headless, scripted, target, operation, display, dpr, width, height } = environment;
  const a2 = browser === '151.0.7922.34' && os === 'Debian 13.7' && arch === 'x64' &&
    protocol === 'file:' && scripted === true && target === 'pre code';
  const witnessed = a2 && ((headless === true && operation === 'selectAllChildren') ||
    (headless === false && operation === 'single-line-drag' && display === 'Xvfb/X11' &&
      dpr === 1 && width === 1440 && height === 873));
  const exception = !result.match && witnessed && expected.at(-1) === 10 &&
    actual.equals(expected.subarray(0, -1));
  return { ...result, pass: result.match || exception, exception, environment };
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

export function overall(checks) {
  const required = checks.filter(check => check.applicability === 'required');
  if (required.some(check => check.status === 'FAIL')) return 'FAIL';
  return required.length && required.every(check => check.status === 'PASS') ? 'PASS' : 'BLOCKED';
}

export function collector() {
  const checks = [];
  async function probe(id, fn, options = {}) {
    const { dependencies = [], applicability = 'required', basis = '隔离验收计划适用项' } = options;
    assert(!checks.some(check => check.id === id), `duplicate evidence key ${id}`);
    assert(['required', 'optional', 'excluded'].includes(applicability) && basis.length > 0);
    const prereqs = dependencies.map(key => {
      const recorded = checks.find(check => check.id === key);
      assert(recorded, `undeclared evidence dependency ${key}`);
      return recorded;
    });
    const check = { id, dependencies, applicability, basis };
    if (applicability === 'excluded') {
      check.status = 'NOT APPLICABLE';
    } else if (prereqs.some(recorded => recorded.status !== 'PASS')) {
      check.status = 'NOT RUN';
    } else {
      try {
        check.observed = await fn();
        assert(check.observed && typeof check.observed === 'object' && Object.keys(check.observed).length > 0 &&
          (check.observed.pass === undefined || typeof check.observed.pass === 'boolean'), 'probe did not capture observations');
        check.status = check.observed.pass === false ? 'FAIL' : 'PASS';
      } catch (failure) {
        check.status = failure instanceof Blocked ? 'BLOCKED' : 'FAIL';
        check.observed = { message: failure.message, stack: failure.stack };
        if (failure.code === 'ERR_ASSERTION') {
          check.observed.expected = failure.expected;
          check.observed.actual = failure.actual;
        }
      }
    }
    checks.push(check);
    return check;
  }

  function write(output, identity) {
    const first = checks.find(check => check.status === 'FAIL');
    const firstFailure = first && { id: first.id, evidence: first.observed,
      sha256: sha256(JSON.stringify(first.observed)) };
    const result = { ...identity, status: overall(checks), firstFailure: firstFailure ?? null, checks };
    writeFileSync(output, JSON.stringify(result, null, 2) + '\n', { flag: 'wx' });
    return result;
  }

  return { probe, write };
}
