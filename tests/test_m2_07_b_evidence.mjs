import assert from 'node:assert/strict';
import { mkdtempSync, readFileSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { test } from 'node:test';
import { Blocked, collector, compareBytes, overall, selectionBytes, sha256 } from '../scripts/m2-07-b-evidence.mjs';

test('keeps original, preview, and Selection lengths separate', () => {
  const original = Buffer.from('package demo\r\n\r\nvar count=1\r\n');
  const preview = Buffer.from('package demo\n\nvar count=1\n');
  assert.deepEqual([original.length, preview.length, preview.subarray(0, -1).length], [29, 26, 25]);
  assert.equal(compareBytes(original, preview).match, false);
  assert.equal(compareBytes(preview, Buffer.from(preview)).match, true);
  assert.equal(compareBytes(Buffer.from('Å\n'), Buffer.from('Å\n')).match, false);
  assert.equal(compareBytes(Buffer.from(' \t\n'), Buffer.from(' \n')).match, false);
});

test('Selection exception applies to the single final LF only with matching evidence', () => {
  const witnessed = { browser: '151.0.7922.34', os: 'Debian 13.7', arch: 'x64', protocol: 'file:',
    headless: true, scripted: true, target: 'pre code', operation: 'selectAllChildren' };
  const samples = ['single\n', 'double\n\n', 'CRLF preview\n', '末空格 \n', '\t缩进\n\n中间\n'];
  for (const sample of samples) {
    const expected = Buffer.from(sample);
    const truncated = expected.subarray(0, -1);
    assert.equal(selectionBytes(expected, expected, {}).pass, true);
    assert.equal(selectionBytes(expected, truncated, witnessed).exception, true);
    assert.equal(selectionBytes(expected, expected.subarray(0, -2), witnessed).pass, false);
    for (const incorrect of [{ os: 'Debian 13.8' }, { protocol: 'http:' }, { headless: false }, { scripted: false },
      { target: 'article' }, { operation: 'drag' }, { browser: '151.0.7922.35' }]) {
      assert.equal(selectionBytes(expected, truncated, { ...witnessed, ...incorrect }).pass, false);
    }
  }
  assert.equal(selectionBytes(Buffer.from('no LF'), Buffer.from('no L'), witnessed).pass, false);
  assert.equal(selectionBytes(Buffer.from('x\n\t\ny\n'), Buffer.from('x\n\ny'), witnessed).pass, false);
  assert.equal(selectionBytes(Buffer.from('Å\n'), Buffer.from('Å'), witnessed).pass, false);
  const mouse = { ...witnessed, headless: false, operation: 'single-line-drag', display: 'Xvfb/X11',
    dpr: 1, width: 1440, height: 873 };
  assert.equal(selectionBytes(Buffer.from('line\n'), Buffer.from('line'), mouse).exception, true);
  assert.equal(selectionBytes(Buffer.from('line\n'), Buffer.from('line'), { ...mouse, dpr: 2 }).pass, false);
});

test('first failure survives independent probes and dependent probes remain unexecuted', async () => {
  const root = mkdtempSync(join(tmpdir(), 'mbi-isolated-evidence-'));
  try {
    const journal = collector();
    const failed = await journal.probe('first', async () => ({ pass: false, actual: '15 bytes', expected: '16 bytes' }));
    const blocked = await journal.probe('clipboard', async () => { throw new Blocked('系统剪贴板不可读'); });
    const independent = await journal.probe('download', async () => ({ sha256: sha256('original') }));
    const dependent = await journal.probe('repeat', async () => { assert.fail('not executed'); }, { dependencies: ['first'] });
    const refused = await journal.probe('missing-observation', async () => ({}));
    const excluded = await journal.probe('noscript.copy', async () => { assert.fail('not applicable'); },
      { applicability: 'excluded', basis: '禁脚本入口没有复制按钮' });
    assert.deepEqual([failed, blocked, independent, dependent, refused, excluded].map(row => row.status),
      ['FAIL', 'BLOCKED', 'PASS', 'NOT RUN', 'FAIL', 'NOT APPLICABLE']);
    const path = join(root, 'report.json');
    const report = journal.write(path, { diagnosticOnly: true });
    assert.equal(report.status, 'FAIL');
    assert.equal(report.firstFailure.id, 'first');
    const saved = JSON.parse(readFileSync(path, 'utf8'));
    assert.equal(saved.firstFailure.sha256, sha256(JSON.stringify(saved.firstFailure.evidence)));
    assert.throws(() => journal.write(path, {}), { code: 'EEXIST' });
    await assert.rejects(journal.probe('first', () => ({})), /duplicate/);
    await assert.rejects(journal.probe('dependency', () => ({}), { dependencies: ['missing'] }), /undeclared/);
    assert.equal(overall([independent, blocked]), 'BLOCKED');
    assert.equal(overall([independent, dependent]), 'BLOCKED');
    assert.equal(overall([independent, excluded]), 'PASS');
  } finally {
    rmSync(root, { recursive: true });
  }
});
