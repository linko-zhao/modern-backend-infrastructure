import assert from 'node:assert/strict';
import {spawnSync} from 'node:child_process';
import fs from 'node:fs';
import {tmpdir} from 'node:os';
import path from 'node:path';
import {test} from 'node:test';
import {fileURLToPath} from 'node:url';

const root = fileURLToPath(new URL('..', import.meta.url));
const fixture = 'samples/markdown-contract';
const source = `${fixture}/content.md`;

const run = (cwd, output = 'previews/fixture.html', extra = []) => spawnSync(process.execPath, [
  'scripts/build-lesson.mjs', '--source', source, '--output', output, ...extra
], {cwd, encoding:'utf8'});

test('C01–C06: an isolated build preserves the source, and invalid inputs cannot replace its preview', async t => {
  const dir = fs.mkdtempSync(path.join(tmpdir(), 'mbi-contract-'));
  t.after(() => fs.rmSync(dir, {recursive:true, force:true}));
  for (const part of ['templates/lesson', 'vendor/lds', 'scripts/vendor', 'scripts/build-lesson.mjs', 'scripts/validate-lesson.py', fixture]) {
    fs.cpSync(path.join(root, part), path.join(dir, part), {recursive:true});
  }
  fs.symlinkSync(path.join(root, 'node_modules'), path.join(dir, 'node_modules'), 'dir');
  const output = path.join(dir, 'previews/fixture.html');
  const read = file => fs.readFileSync(path.join(dir, file), 'utf8');
  const write = (file, content) => fs.writeFileSync(path.join(dir, file), content);
  const text = read(source);
  const render = `${fixture}/render.json`;
  const bindings = read(render);
  const bind = edit => {
    const value = JSON.parse(bindings);
    edit(value);
    return JSON.stringify(value);
  };
  const build = () => {
    const result = run(dir);
    assert.equal(result.status, 0, result.stderr || result.stdout);
  };
  build();
  const html = fs.readFileSync(output, 'utf8');
  await t.test('C01: ordered H2 TOC, duplicate and Unicode IDs, separate handout', () => {
    const toc = html.match(/<nav data-lesson-toc[^>]*>([\s\S]+?)<\/nav>/)[1];
    assert.deepEqual([...toc.matchAll(/href="#([^"]+)"/g)].map(m => m[1]), ['运行机制', '运行机制-1', '理解验收']);
    assert.match(html, /<h1 id="示例理解一次请求">示例：理解一次请求<\/h1>/);
    assert.match(html, /href="#状态_与边界"/);
    assert.match(html, /<h3 id="状态_与边界">/);
    assert.match(html, /<header[^>]*>[\s\S]*?href="#本课讲义"[\s\S]*?<\/header>/);
  });
  await t.test('C02/C03/C04: semantic content, four code roles, passive offline assets and folds', () => {
    assert.match(html, /<strong>执行<\/strong> 与 <code>确认<\/code>/);
    for (const tag of ['blockquote', 'ol', 'table']) assert.match(html, new RegExp(`<${tag}[ >]`));
    assert.match(html, /<table class="lds-table"/);
    assert.match(html, /  printf &#39;hello &lt;%s&gt;\\n&#39; &#39;world&#39;\n/);
    for (const role of ['command', 'signature', 'run-data', 'pseudocode']) assert.match(html, new RegExp(`data-code-kind="${role}"`));
    for (const marker of ['data-handout', 'data-review-answer', 'data-source', 'data-pseudocode']) {
      assert.match(html, new RegExp(`<details(?=[^>]*${marker})(?![^>]*\\bopen(?:[ =>]))[^>]*>`));
    }
    assert.equal(html.split('答案标记：查订单行').length, 2);
    assert.equal(html.split('讲义标记：订单系统').length, 2);
    assert.match(html, /<img\b[^>]*src="data:image\/svg\+xml;base64,[^"]+"/);
    assert.match(html, /UNIQUE KEY uq_orders_request/);
    assert.doesNotMatch(html, /CONSTRAINT fk_outbox_order/);
    assert.match(html, /#L2-L10/);
    assert.match(html, /data-mbi-workbench-config/);
    assert.match(html, /静态解释：提交后超时不回滚已完成的事务/);
  });
  const lock = 'vendor/lds/vendor-lock.json';
  const svg = `${fixture}/assets/flow.svg`;
  const sql = `${fixture}/assets/source.sql`;
  for (const [name, file, changed, message] of [
    ['unknown top-level field', render, bind(x => { x.preview = true; }), /render\.json/],
    ['unknown binding field', render, bind(x => { x.bindings[0].open = true; }), /render\.json/],
    ['unknown kind', render, bind(x => { x.bindings[0].kind = 'notes'; }), /binding/],
    ['missing resource', render, bindings.replace('assets/source.sql', 'assets/not-there.sql'), /not-there/],
    ['undeclared resource', source, text + '\n[复核文件](review.md)\n', /review\.md/],
    ['unsafe path', source, text + '\n[越界](../../design.md)\n', /design\.md/],
    ['absolute path', source, text + '\n[绝对路径](/etc/passwd)\n', /passwd/],
    ['unknown adapter', render, bindings.replace('mbi.order-replay', 'example.unknown'), /example\.unknown/],
    ['duplicate normalized target', render, bind(x => x.bindings.push({...x.bindings[2], target:'assets/flow.svg'})), /duplicate/i],
    ['ambiguous target', source, text + '\n[另一个入口](./assets/source.sql)\n', /standalone|ambiguous/i],
    ['unbound target', source, text.replace('[固定源码摘录](assets/source.sql)', ''), /standalone|source\.sql/i],
    ['missing fence role', source, text.replace('bash command', 'bash'), /code fence/],
    ['unknown fence role', source, text.replace('bash command', 'bash source'), /code fence/],
    ['raw HTML', source, text + '\n<span>不可用</span>\n', /HTML/],
    ['dangerous URI', source, text + '\n[坏链接](javascript:alert%281%29)\n', /unsafe destination/],
    ['remote image', source, text + '\n![远程](https://example.com/a.svg)\n', /image must be local/],
    ['missing fragment', source, text + '\n[找不到](#不存在)\n', /unknown fragment/],
    ['invalid heading hierarchy', source, text.replace('### 状态_', '#### 状态_'), /heading hierarchy/],
    ['final anchor collision', source, text + '\n## 运行机制-1\n', /conflicting heading anchor/],
    ['unusable empty anchor', source, text + '\n## ?!\n', /heading anchor/],
    ['unsafe SVG', svg, read(svg).replace('</svg>', '<script>invalid</script></svg>'), /SVG/i],
    ['changed fixed source bytes', sql, read(sql) + '-- different file\n', /source|SHA-256/i],
    ['bad vendor digest', lock, read(lock).replace(/[0-9a-f]{64}/, '0'.repeat(64)), /SHA-256 mismatch/]
  ]) {
    await t.test(`C05: rejects ${name}`, () => {
      const original = read(file);
      try {
        write(file, changed);
        const result = run(dir);
        assert.equal(result.status, 1, result.stderr || result.stdout);
        assert.match(result.stderr, message);
        assert.equal(fs.readFileSync(output, 'utf8'), html);
      } finally {
        write(file, original);
      }
    });
  }
  await t.test('C05: refuses escaped links and protected outputs', () => {
    fs.renameSync(path.join(dir, svg), path.join(dir, 'outside.svg'));
    try {
      fs.symlinkSync(path.join(dir, 'outside.svg'), path.join(dir, svg));
      assert.match(run(dir).stderr, /flow\.svg/);
      assert.equal(read('previews/fixture.html'), html);
    } finally {
      fs.unlinkSync(path.join(dir, svg));
      fs.renameSync(path.join(dir, 'outside.svg'), path.join(dir, svg));
    }
    for (const destination of ['index.html', 'lessons/week-01/01a.html', 'archive/sample.html', `${fixture}/index.html`]) {
      assert.equal(run(dir, destination).status, 1);
      assert(!fs.existsSync(path.join(dir, destination)));
    }
    assert.equal(run(dir, 'previews/fixture.html', ['--formal']).status, 1);
    write('previews/existing.html', '<p>Other file</p>');
    assert.equal(run(dir, 'previews/existing.html').status, 1);
    assert.equal(read('previews/existing.html'), '<p>Other file</p>');
  });
  await t.test('C06: repeat build is byte-identical', () => {
    build();
    assert.equal(read('previews/fixture.html'), html);
  });
});
