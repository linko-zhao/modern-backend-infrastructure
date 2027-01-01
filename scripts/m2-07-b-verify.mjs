import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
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
const expected = plannedChecks(build, plan, report.mode, cases);
assert.equal(report.planSha256, sha256(JSON.stringify(expected)));
const actual = recompute(expected, report.samples, decide, dirname(resolve(reportPath)));
assert.deepEqual({ status: report.status, checks: report.checks, firstFailure: report.firstFailure }, actual);
console.log(JSON.stringify({ verification: 'MATCH', candidate: actual.status, firstFailure: actual.firstFailure?.id }));
