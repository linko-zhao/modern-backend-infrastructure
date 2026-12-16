import assert from 'node:assert/strict';
import {spawnSync} from 'node:child_process';
import fs from 'node:fs';
import {tmpdir} from 'node:os';
import path from 'node:path';
import {test} from 'node:test';
import {createRequire} from 'node:module';
import {fileURLToPath, pathToFileURL} from 'node:url';
import {orderTopology} from '../templates/lesson/components/render.mjs';

const root = fileURLToPath(new URL('..', import.meta.url));
const fixture = 'samples/markdown-contract';
const source = `${fixture}/content.md`;

const run = (cwd, output = 'previews/fixture.html', extra = [], input = source) => spawnSync(process.execPath, [
  'scripts/build-lesson.mjs', '--source', input, '--output', output, ...extra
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
    assert.match(html, /class="lds-guide lds-objectives"[^>]*>.*<li>区分订单执行与响应确认<\/li>/);
    assert.match(html, /class="lds-header-lab" href="#运行机制-1"/);
    assert.match(html, /href="#状态_与边界"/);
    assert.match(html, /<h3 id="状态_与边界" data-mbi-toc-parent="运行机制">/);
    assert.match(html, /<header[^>]*>[\s\S]*?href="#本课讲义"[\s\S]*?<\/header>/);
  });
  await t.test('C02/C03/C04: semantic content, four code roles, passive offline assets and folds', () => {
    assert.match(html, /<strong>执行<\/strong> 与 <code>确认<\/code>/);
    for (const tag of ['blockquote', 'ol', 'table']) assert.match(html, new RegExp(`<${tag}[ >]`));
    assert.match(html, /<table class="lds-table" aria-label="状态_与边界 · 表格 1"/);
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
    assert.match(html, /固定源码摘录 · order-schema<\/summary>/);
    assert.match(html, /已核查源码 \(source-confirmed\)/);
    assert.match(html, /data-mbi-workbench-config/);
    assert.match(html, /静态解释：提交后超时不回滚已完成的事务/);
  });
  const lock = 'vendor/lds/vendor-lock.json';
  const svg = `${fixture}/assets/flow.svg`;
  const sql = `${fixture}/assets/source.sql`;
  const metadata = `${fixture}/lesson-source.json`;
  const sourceIndex = `${fixture}/sources.json`;
  await t.test('C02: source regions have a visible cue and both selects expose full values', () => {
    assert.match(html, /<p id="(mbi:source-\d+-scroll)" class="lds-scroll-cue">[^<]*横向滚动[^<]*<\/p>\s*<pre [^>]*role="region" aria-describedby="\1" tabindex="0" aria-label="固定源码摘录" data-code-kind="source"/);
    for (const field of ['scenario', 'prediction']) {
      const select = html.match(new RegExp(`<select [^>]*data-mbi-${field} [^>]*>`))[0];
      const id = select.match(/data-value-output="([^"]+)"/)[1];
      assert(select.includes(`aria-describedby="${id}"`));
      assert.equal(html.split(`id="${id}"`).length, 2);
    }
  });
  await t.test('C02: one shared Shell and viewer, explicit wide region with visible equivalent', () => {
    assert.equal(html.split('function fragmentTarget(hash)').length, 2);
    assert.equal(html.split('function openViewer(').length, 2);
    assert(html.indexOf('.lds-icon-button') < html.indexOf('.lds-figure-open'));
    assert.match(html, /<figure class="lds-figure lds-wide" aria-labelledby="(mbi:figure-\d+)-title" aria-describedby="\1-caption">\s*<header class="lds-figure-header"><p class="lds-figure-number lds-meta">图 01<\/p><h3 id="\1-title">合成图<\/h3>/);
    assert.match(html, /class="lds-figure-scroll lds-local-scroll" role="region" tabindex="0" aria-label="请求流转示意" aria-describedby="[^"]+ (mbi:figure-\d+)-text">[\s\S]*?<figcaption><p id="\1-caption" class="lds-figure-caption">请求执行与确认<\/p>\s*<details class="lds-figure-alternative" open><summary>文字说明与来源<\/summary><p id="\1-text">图中实线[\s\S]*?<p class="lds-figure-source">附件：samples\/markdown-contract\/assets\/flow\.svg<\/p><\/details><\/figcaption><\/figure>/);
    assert.equal(html.split('图中实线').length, 2);
  });
  await t.test('C02: only wide SVGs without a fixed width derive a minimum from the root viewBox', () => {
    const original = read(svg);
    const scalable = original.replace('width="780" height="90" ', '').replace('0 0 780 90', '-3, 0, 824, 90');
    const image = () => read('previews/fixture.html').match(/<img [^>]+>/)[0];
    try {
      assert.doesNotMatch(image(), /min-inline-size/);
      write(svg, scalable);
      build();
      assert.match(image(), /min-inline-size:51\.5rem/);
      write(render, bind(x => { x.bindings = x.bindings.filter(b => b.kind !== 'wide-figure'); }));
      build();
      assert.doesNotMatch(image(), /min-inline-size/);
    } finally {
      write(svg, original);
      write(render, bindings);
      build();
    }
  });
  if (process.env.MBI_PLAYWRIGHT_MODULE) {
    await t.test('C07: repeated handout focus, boundary actions and reset in offline Chromium', async () => {
      const {chromium} = createRequire(import.meta.url)(process.env.MBI_PLAYWRIGHT_MODULE);
      const browser = await chromium.launch({executablePath:process.env.MBI_BROWSER_EXECUTABLE});
      try {
        const page = await browser.newPage({offline:true, viewport:{width:320,height:900}});
        await page.goto(pathToFileURL(output).href);
        const press = selector => page.locator(selector).press('Enter');
        const summary = '[data-handout] > summary';
        const desktopLink = page.locator('.lds-toc[open] a').first();
        // MatchMedia may update the native details after setViewportSize resolves.
        const resize = async width => {
          await page.setViewportSize({width,height:900});
          if (width === 1280) await desktopLink.waitFor({state:'visible'});
          else {
            await page.locator('.lds-toc:not([open])').waitFor({state:'attached'});
            await page.locator('.lds-compact-nav').waitFor({state:'visible'});
          }
        };
        await press('.lds-header-lab');
        await page.waitForFunction(() => document.activeElement.id === '运行机制-1');
        await resize(1280);
        await desktopLink.focus();
        assert(await desktopLink.evaluate(el => el === document.activeElement));
        await resize(320);
        await page.waitForSelector('.lds-compact-nav:focus');
        await resize(1280);
        await page.waitForSelector('.lds-toc summary:focus');
        await resize(320);
        for (const entry of ['header', 'main']) {
          await press(`${entry} a[href="#本课讲义"]`);
          await page.waitForSelector(`${summary}:focus`);
          await page.keyboard.press('Space');
          assert.equal(await page.locator('[data-handout][open]').count(), 0);
        }
        await page.goto(pathToFileURL(output).href + '#' + encodeURIComponent('状态_与边界'));
        for (const width of [1280,320]) {
          await resize(width);
          await page.waitForFunction(() => {
            const sub = document.getElementById('状态_与边界');
            return document.querySelector('.lds-toc [aria-current]')?.getAttribute('href') === '#运行机制' &&
              Math.abs(sub.getBoundingClientRect().top - parseFloat(getComputedStyle(sub).scrollMarginTop)) < 2;
          });
        }
        await page.locator('.lds-compact-nav').selectOption('运行机制-1');
        await page.waitForFunction(() => document.activeElement.id === '运行机制-1');
        await page.goBack();
        await page.waitForFunction(() => document.querySelector('.lds-toc [aria-current]')?.getAttribute('href') === '#运行机制');
        const next = '[data-workbench-next]', previous = '[data-workbench-previous]';
        const prediction = page.locator('[data-mbi-prediction]');
        await prediction.selectOption({index:1});
        const value = page.locator(`[id="${await prediction.getAttribute('data-value-output')}"]`);
        assert.equal(await value.textContent(), await prediction.inputValue());
        const actionY = () => page.locator(next).evaluate(el => el.getBoundingClientRect().top + scrollY);
        const initialY = await actionY();
        await press(next);
        assert(await prediction.isDisabled());
        assert.equal(await actionY(), initialY);
        const snapshot = () => page.locator('[data-mbi-workbench]').evaluate(root => ({
          scenario:root.querySelector('[data-mbi-scenario]').value,
          prediction:root.querySelector('[data-mbi-prediction]').value,
          step:root.querySelector('[data-workbench-step]').textContent,
          focused:document.activeElement === root.querySelector('[data-workbench-next]')
        }));
        const advanced = await snapshot();
        assert(advanced.focused && advanced.prediction);
        for (const width of [1280, 320]) {
          await resize(width);
          await page.evaluate(() => new Promise(resolve => requestAnimationFrame(() => requestAnimationFrame(resolve))));
          assert.deepEqual(await snapshot(), advanced);
        }
        await press(next);
        assert(await page.locator(next).isDisabled());
        assert(await page.locator(previous + ':focus').count());
        assert.doesNotMatch(await page.locator('[data-workbench-feedback]').textContent(), /下一步|播放|步进/);
        await press(previous);
        await press(previous);
        assert(await page.locator(next + ':focus').count());
        await press('[data-workbench-reset]');
        assert.equal(await value.textContent(), '暂不预测');
        await press('[data-workbench-play]');
        await page.waitForSelector(previous + ':focus', {timeout:6000});
        assert(await page.locator(next).isDisabled());
      } finally { await browser.close(); }
    });
  }
  for (const [name, file, changed, message] of [
    ['unknown top-level field', render, bind(x => { x.preview = true; }), /render\.json/],
    ['unknown binding field', render, bind(x => { x.bindings[0].open = true; }), /render\.json: bindings\[0\] \(#本课讲义\): unknown field open/],
    ['unknown kind', render, bind(x => { x.bindings[0].kind = 'notes'; }), /binding/],
    ['missing resource', render, bindings.replace('assets/source.sql', 'assets/not-there.sql'), /not-there/],
    ['unknown MBI extension field', metadata, read(metadata).replace('"knowledge_nodes":', '"unrecognized":true,"knowledge_nodes":'), /invalid MBI extension/],
    ['duplicate MBI evidence levels', metadata, read(metadata).replace('"evidence_levels":["L1"]', '"evidence_levels":["L1","L1"]'), /invalid MBI extension/],
    ['missing source retrieval date', sourceIndex, read(sourceIndex).replace(/"retrieved_at":"[^"]+",/, ''), /source\.retrieved_at/],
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
    ['missing wide equivalent', source, text.replace(/图中实线.*?。/, '## 继续'), /wide-figure requires/],
    ['missing image alt', source, text.replace('请求流转示意', ''), /resource label/],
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
  await t.test('C01/C02: a preview with no bindings uses the default Figure and preserves valid anchors', () => {
    fs.unlinkSync(path.join(dir, render));
    write(source, text + '\n## mbi-content\n\n原始作者标题。\n');
    build();
    const plain = read('previews/fixture.html');
    assert.match(plain, /<h2 id="mbi-content" data-mbi-toc-heading data-n="06">/);
    assert.match(plain, /<section class="lds-reading lds-section">[\s\S]*?<figure class="lds-figure" aria-labelledby="[^"]+" aria-describedby="[^"]+">\s*<header class="lds-figure-header">[\s\S]*?<div class="lds-figure-media"><img [^>]+ alt="请求流转示意"[^>]*><\/div>\s*<figcaption><p id="[^"]+" class="lds-figure-caption">请求执行与确认<\/p>\s*<details class="lds-figure-alternative"><summary>文字说明与来源<\/summary><p [^>]*>请求流转示意<\/p>[\s\S]*?<\/figcaption><\/figure>/);
    assert.doesNotMatch(plain, /class="lds-figure-scroll|class="lds-figure lds-wide/);
    assert.doesNotMatch(plain, /<a class="lds-header-lab"/);
    assert.match(plain, /download="scenario\.json"/);
    assert.doesNotMatch(plain, /data-mbi-workbench-config/);
    write(source, text);
    write(render, bindings);
  });
  await t.test('C08 static gates: a course needs matching H2 metadata, visible topology and concealed answers', () => {
    const lesson = 'content/32C';
    const body = `${lesson}/content.md`, generated = 'previews/course.html';
    fs.cpSync(path.join(dir, fixture), path.join(dir, lesson), {recursive:true});
    const sections = JSON.parse(read(metadata));
    for (const resource of sections.resources) resource.path = resource.path.replace(fixture, lesson);
    sections.sections.unshift({id:'position',heading:'系统定位',kind:'orientation'});
    sections.sections.splice(2,0,{id:'evidence',heading:'工程证据',kind:'evidence'});
    write(body, text.replace('## 运行机制', '## 系统定位\n\n合成订单场景。\n\n## 运行机制')
      .replace('以下约束', '## 工程证据\n\n以下约束'));
    const metaFile = `${lesson}/lesson-source.json`;
    write(metaFile, JSON.stringify(sections));
    const course = () => run(dir, generated, [], body);
    assert.match(course().stderr, /Course requires unified order topology/);
    sections.resources[0].id = 'order-topology';
    write(metaFile, JSON.stringify(sections));
    assert.match(course().stderr, /order topology missing/);
    const nodes = orderTopology.nodes.map(n => `<g id="${n.id}"><rect x="${n.x}" y="${n.y}" width="${n.w}" height="52" fill="#eee"/><text x="${n.x+5}" y="${n.y+28}">${n.name}</text></g>`);
    const edges = orderTopology.edges.map(e => `<path id="${e.id}" d="${e.d}" fill="none" stroke="#777"/>`);
    write(`${lesson}/assets/flow.svg`, `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 750 292">${edges.join('')}${nodes.join('')}</svg>`);
    write(`${lesson}/render.json`, bind(x => { x.bindings = x.bindings.filter(b => b.kind !== 'wide-figure'); }));
    const result = course();
    assert.equal(result.status, 0, result.stderr);
    const accepted = read(generated);
    assert.match(accepted, /class="lds-reading lds-section lds-mechanism"/);
    assert.match(accepted, /class="lds-reading lds-section lds-review"/);
    assert.match(accepted, /<figure class="lds-figure" data-system-map aria-labelledby="[^"]+" aria-describedby="[^"]+">\s*<header class="lds-figure-header">[\s\S]*?<div class="lds-figure-media"><img /);
    const bad = bind(x => { x.bindings = x.bindings.filter(b => b.kind !== 'answers'); });
    write(`${lesson}/render.json`, bad);
    assert.match(course().stderr, /independent handout and hidden answers/);
    assert.equal(read(generated), accepted);
    write(`${lesson}/render.json`, bindings);
    sections.sections[0].heading = '别的章节';
    write(metaFile, JSON.stringify(sections));
    assert.match(course().stderr, /H2 headings must match/);
    assert.equal(read(generated), accepted);
  });
});
