import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import { constants, cpSync, mkdirSync, readFileSync, existsSync, writeFileSync, realpathSync } from 'node:fs';
import { isAbsolute, dirname, join, relative, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { sha256 } from './m2-07-b-evidence.mjs';
import { fileTree } from './m2-07-b-identity.mjs';

const [originalCli, target, options] = process.argv.slice(2);
assert(originalCli && isAbsolute(originalCli) && target && [undefined, '--legacy'].includes(options),
  'node scripts/m2-07-b-build.mjs /absolute/toolkit/dist/cli.js /new/diagnostic-directory [--legacy]');
const requested = resolve(target);
const output = join(realpathSync(dirname(requested)), relative(dirname(requested), requested));
const root = fileURLToPath(new URL('../', import.meta.url));
const where = relative(root, output);
assert(where.startsWith('..' + '/') && !existsSync(output), 'choose a new path outside the MBI worktree');
const repositoryFixture = join(root, 'tests/fixtures/m2-07-b');
const input = join(output, '隔离输入 M2-07 B');
mkdirSync(output);
const packageRoot = dirname(dirname(realpathSync(originalCli)));
assert.equal(JSON.parse(readFileSync(join(packageRoot, 'package.json'), 'utf8')).name, 'learning-toolkit');
const runtime = join(output, 'toolkit-runtime');
mkdirSync(runtime);
const copy = (source, destination) => cpSync(source, destination, { recursive: true, verbatimSymlinks: true,
  mode: constants.COPYFILE_FICLONE });
for (const name of ['dist', 'vendor', 'package.json', 'package-lock.json', 'LICENSE', 'NOTICE']) {
  if (existsSync(join(packageRoot, name))) copy(join(packageRoot, name), join(runtime, name));
}
let dependencyRoot = packageRoot;
while (!existsSync(join(dependencyRoot, 'node_modules')) && dirname(dependencyRoot) !== dependencyRoot) {
  dependencyRoot = dirname(dependencyRoot);
}
assert.notEqual(dirname(dependencyRoot), dependencyRoot, 'actual Toolkit dependency directory is required');
copy(join(dependencyRoot, 'node_modules'), join(runtime, 'node_modules'));
const cli = join(runtime, 'dist', 'cli.js');
const runtimeTree = fileTree(runtime);
assert.equal(sha256(readFileSync(cli)), sha256(readFileSync(originalCli)));
cpSync(repositoryFixture, input, { recursive: true });
const plan = JSON.parse(readFileSync(join(input, 'expectations.json'), 'utf8'));
const lesson = join(input, 'lesson.md');
const configPath = join(input, 'render.json');
mkdirSync(join(input, 'sources'));
for (const item of plan.sources) writeFileSync(join(input, 'sources', item.name), item.original, { flag: 'wx' });
const commands = [];
function cliRun(...args) {
  const env = { ...process.env };
  delete env.NODE_PATH;
  delete env.NODE_OPTIONS;
  const result = execFileSync(process.execPath, [cli, ...args], { encoding: 'utf8', cwd: input, env });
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
    products.push({ form, mode, entry, sha256: sha256(readFileSync(entry)),
      ...(mode === 'directory' && { root: path, tree: fileTree(path) }) });
  }
}
assert.deepEqual(fileTree(runtime), runtimeTree, 'Toolkit runtime changed during the build');
const report = { contract: plan.contract, diagnosticOnly: true, legacy: Boolean(options), version, help, cli,
  originalCli, runtime, runtimeTree, node: process.version, cliSha256: sha256(readFileSync(cli)),
  workingDirectory: dirname(lesson), commands, products, inputTree: fileTree(input) };
writeFileSync(join(output, 'build.json'), JSON.stringify(report, null, 2) + '\n', { flag: 'wx' });
console.log(join(output, 'build.json'));
