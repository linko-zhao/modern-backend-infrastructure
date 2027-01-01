import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { arch } from 'node:os';
import { dirname, join, resolve } from 'node:path';
import { recompute, sha256 } from './m2-07-b-evidence.mjs';
import { fileTree, verifyInputAndOutput } from './m2-07-b-identity.mjs';
import { decide, plannedChecks } from './m2-07-b-plan.mjs';

const [reportPath, manifestPath, manifestSha256] = process.argv.slice(2);
assert(reportPath && manifestPath && /^[0-9a-f]{64}$/.test(manifestSha256 ?? ''),
  'node scripts/m2-07-b-verify.mjs <report.json> <build.json> <independently recorded build SHA-256>');
const manifest = readFileSync(manifestPath);
assert.equal(sha256(manifest), manifestSha256);
const build = JSON.parse(manifest);
assert(build.diagnosticOnly && build.contract === 'mbi-m2-07-b-isolated@1');
assert.deepEqual(fileTree(build.runtime), build.runtimeTree, 'runtime differs from the recorded Toolkit tree');
const plan = verifyInputAndOutput(build);
for (const name of ['expectations.json', 'cases.json']) {
  assert.deepEqual(readFileSync(join(build.workingDirectory, name)),
    readFileSync(new URL('../tests/fixtures/m2-07-b/' + name, import.meta.url)), 'frozen plan or cases differ');
}
const cases = JSON.parse(readFileSync(join(build.workingDirectory, 'cases.json'), 'utf8'));
const report = JSON.parse(readFileSync(reportPath, 'utf8'));
assert(report.diagnosticOnly && report.contract === plan.contract &&
  ['targeted', 'full', 'native', 'native-workbench'].includes(report.mode));
assert.equal(report.buildSha256, manifestSha256);
const environment = report.samples.find(row => row.id === 'environment.browser');
if (environment?.observed) {
  const bytes = readFileSync(join(dirname(resolve(reportPath)), 'execution.json'));
  assert.equal(sha256(bytes), report.executionSha256, 'browser execution record differs');
  const execution = JSON.parse(bytes);
  assert.equal(execution.mode, report.mode);
  assert.equal(execution.buildSha256, manifestSha256);
  const identity = execution.host;
  assert.deepEqual(identity, report.host, 'browser execution identity differs from the receipt');
  assert.deepEqual(identity, environment.observed.identity, 'browser setup differs from the execution record');
  const confirmed = Object.fromEntries(report.samples.filter(({ id, observed }) => id.endsWith('.button') && observed)
    .map(({ id, observed }) => [id, { file: observed.file, clickTrusted: observed.clickTrusted,
      clipboardSha256: observed.clipboardSha256 }]));
  assert.deepEqual(confirmed, execution.clipboardReads, 'X11 clipboard evidence differs from recorded trusted reads');
  assert.equal(identity.headless, !report.mode.startsWith('native'), 'browser execution contradicts the planned mode');
  assert.equal(identity.arch, arch());
  assert.equal(identity.os, 'Debian ' + readFileSync('/etc/debian_version', 'utf8').trim());
  assert.equal(sha256(readFileSync(identity.executable)), identity.binarySha256, 'Chrome binary differs');
  if (identity.display) {
    assert.equal(sha256(readFileSync(identity.display.executable)), identity.display.sha256, 'X11 server binary differs');
  }
}
const expected = plannedChecks(build, plan, report.mode, cases);
assert.equal(report.planSha256, sha256(JSON.stringify(expected)));
const evidenceDir = dirname(resolve(reportPath));
for (const row of expected.filter(row => row.rule === 'page')) {
  const observed = report.samples.find(sample => sample.id === row.id)?.observed;
  if (!observed) continue;
  const { environmentPath, environmentSha256, ...metrics } = observed;
  assert.equal(environmentPath, row.id.replace(/\.environment\.page$/, '.page-environment.json'));
  const bytes = readFileSync(join(evidenceDir, environmentPath));
  assert.equal(sha256(bytes), environmentSha256, 'page environment bytes differ');
  assert.deepEqual(JSON.parse(bytes), metrics, 'page environment metrics differ');
}
const actual = recompute(expected, report.samples, decide, evidenceDir);
assert(!actual.checks.some(check => check.validationError && check.id.includes('.lf.') &&
  (check.id.endsWith('.selection') || check.id.endsWith('.native-drag'))), 'contradictory Selection evidence');
assert(!actual.checks.some(check => check.validationError && check.id.endsWith('.button')),
  'contradictory X11 clipboard evidence');
assert.deepEqual({ status: report.status, checks: report.checks, firstFailure: report.firstFailure }, actual);
console.log(JSON.stringify({ verification: 'MATCH', candidate: actual.status, firstFailure: actual.firstFailure?.id }));
