import assert from 'node:assert/strict';
import { lstatSync, readdirSync, readFileSync, readlinkSync, realpathSync } from 'node:fs';
import { join, relative } from 'node:path';
import { sha256 } from './m2-07-b-evidence.mjs';

export function fileTree(root) {
  const rows = [];
  function visit(dir) {
    for (const entry of readdirSync(dir, { withFileTypes: true }).sort((a, b) => a.name < b.name ? -1 : a.name > b.name ? 1 : 0)) {
      const path = join(dir, entry.name);
      const name = relative(root, path);
      if (entry.isDirectory()) {
        rows.push({ name, type: 'directory' });
        visit(path);
      } else if (entry.isSymbolicLink()) {
        const target = readlinkSync(path);
        assert(!relative(root, realpathSync(path)).startsWith('..'), 'link leaves sealed tree: ' + name);
        rows.push({ name, type: 'link', target });
      } else {
        assert(entry.isFile(), 'unexpected file type: ' + name);
        rows.push({ name, type: 'file', size: lstatSync(path).size, sha256: sha256(readFileSync(path)) });
      }
    }
  }
  visit(root);
  return rows;
}

export function verifyInputAndOutput(build) {
  const input = fileTree(build.workingDirectory);
  assert.deepEqual(input, build.inputTree, 'input tree differs from build manifest');
  for (const product of build.products) {
    assert.equal(sha256(readFileSync(product.entry)), product.sha256, 'entry differs from build manifest');
    if (product.mode === 'directory') assert.deepEqual(fileTree(product.root), product.tree, 'output tree differs');
  }
  const plan = JSON.parse(readFileSync(join(build.workingDirectory, 'expectations.json'), 'utf8'));
  assert.equal(plan.contract, build.contract);
  for (const source of plan.sources) {
    assert.deepEqual(readFileSync(join(build.workingDirectory, 'sources', source.name)), Buffer.from(source.original));
  }
  return plan;
}
