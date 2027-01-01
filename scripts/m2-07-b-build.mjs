import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import { cpSync, mkdirSync, readFileSync, existsSync, writeFileSync } from 'node:fs';
import { isAbsolute, dirname, join, relative, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { byteRecord, sha256 } from './m2-07-b-evidence.mjs';

const [cli, target, options] = process.argv.slice(2);
assert(cli && isAbsolute(cli) && target && [undefined, '--legacy'].includes(options),
  'node scripts/m2-07-b-build.mjs /absolute/toolkit/dist/cli.js /new/diagnostic-directory [--legacy]');
const output = resolve(target);
const root = fileURLToPath(new URL('../', import.meta.url));
const where = relative(root, output);
assert(where.startsWith('..' + '/') && !existsSync(output), 'choose a new path outside the MBI worktree');
const repositoryFixture = join(root, 'tests/fixtures/m2-07-b');
const input = join(output, '隔离输入 M2-07 B');
mkdirSync(output);
cpSync(repositoryFixture, input, { recursive: true });
const plan = JSON.parse(readFileSync(join(input, 'expectations.json'), 'utf8'));
const lesson = join(input, 'lesson.md');
const configPath = join(input, 'render.json');
mkdirSync(join(input, 'sources'));
for (const item of plan.sources) writeFileSync(join(input, 'sources', item.name), item.original, { flag: 'wx' });
const commands = [];
function cliRun(...args) {
  const result = execFileSync(process.execPath, [cli, ...args], { encoding: 'utf8' });
  commands.push({ executable: process.execPath, args: [cli, ...args], stdout: result });
  return result.trim();
}
const version = cliRun('--version');
const help = cliRun('--help');
const render = JSON.parse(readFileSync(configPath, 'utf8'));
const selectedConfig = options ? join(input, 'render-legacy.json') : configPath;
if (options) {
  render.collapse = render.collapse.map(({ section }) => ({ section }));
  writeFileSync(selectedConfig, JSON.stringify(render, null, 2));
}
const products = [];
for (const enhanced of [false, true]) {
  const form = enhanced ? 'enhanced' : 'plain';
  const config = enhanced ? ['--render', selectedConfig] : [];
  cliRun('check', lesson, ...config);
  for (const mode of ['single', 'directory']) {
    const path = join(output, form + '-' + mode + (mode === 'single' ? '.html' : ''));
    cliRun('build', lesson, '--mode', mode, '-o', path, ...config);
    const entry = mode === 'single' ? path : join(path, 'index.html');
    products.push({ form, mode, entry, sha256: sha256(readFileSync(entry)) });
  }
}
const inputs = ['lesson.md', 'expectations.json', 'decision-card.md', 'cases.json', 'work.js', 'work.css', 'render.json',
  ...(options ? ['render-legacy.json'] : []), ...plan.sources.map(item => 'sources/' + item.name)];
const report = { contract: plan.contract, diagnosticOnly: true, legacy: Boolean(options), version, help, cli,
  cliSha256: sha256(readFileSync(cli)), workingDirectory: dirname(lesson), commands, products,
  inputs: inputs.map(file => ({ file, ...byteRecord(readFileSync(join(input, file))) })) };
writeFileSync(join(output, 'build.json'), JSON.stringify(report, null, 2) + '\n', { flag: 'wx' });
console.log(join(output, 'build.json'));
