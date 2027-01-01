#!/usr/bin/env node
// Inject one fault per disposable copy. A launch failure or unrelated
// assertion cannot satisfy the test. Keep the failing frame and screenshot.
import assert from 'node:assert/strict';
import {spawnSync} from 'node:child_process';
import fs from 'node:fs';
import {createHash} from 'node:crypto';
import {pathToFileURL} from 'node:url';
import {tmpdir} from 'node:os';
import path from 'node:path';
import {fileURLToPath} from 'node:url';

const source = fs.readFileSync(process.argv[2], 'utf8');
const smoke = fileURLToPath(new URL('./smoke-markdown.mjs', import.meta.url));
const root = process.env.MBI_SCREENSHOT_DIR || tmpdir();
fs.mkdirSync(root, {recursive:true});
const run = fs.mkdtempSync(path.join(root, 'geometry-negative-'));
console.log('Negative evidence',run);
if (process.argv[3]==='--toolkit') {
  const entry=path.resolve(process.argv[2]);
  const digest=()=>createHash('sha256').update(fs.readFileSync(entry)).digest('hex');
  const report={htmlSha256:digest(),url:pathToFileURL(entry).href,checks:[],failures:[]};
  for (const [kind,expected] of [['drift','TOC horizontal drift'],['oversize','ordinary figure overflow #0']]) {
    const dir=path.join(run,kind);
    fs.mkdirSync(dir);
    try {
      // Probe the actual DOM in memory. Never patch the sealed file or CSP.
      const result=spawnSync(process.execPath,[smoke,entry,'--toolkit',kind],{
        encoding:'utf8',env:{...process.env,MBI_SCREENSHOT_DIR:dir}});
      fs.writeFileSync(path.join(dir,'smoke.log'),result.stdout+result.stderr);
      const evidence=JSON.parse(fs.readFileSync(path.join(dir,'smoke.json'),'utf8'));
      const cell=evidence.cells[0];
      const track=JSON.parse(fs.readFileSync(path.join(dir,cell.track),'utf8'));
      const png=path.join(dir,cell.name+'-failure.png');
      assert.equal(result.status,1,result.stderr);
      assert.equal(evidence.fault,kind);
      assert.equal(evidence.htmlSha256,report.htmlSha256);
      assert.equal(evidence.url,report.url);
      if (report.checks.length) {
        assert.equal(report.taskId,evidence.taskId);
        assert.equal(report.pageId,evidence.pageId);
      }
      report.taskId=evidence.taskId;
      report.pageId=evidence.pageId;
      assert.equal(track.error,expected,result.stderr);
      assert.equal(cell.error,expected);
      assert(fs.statSync(png).size>0);
      report.browser=evidence.browser;
      report.checks.push({kind,error:track.error,frame:track.frames.at(-1),screenshot:path.relative(root,png)});
      console.log('Rejected',expected,'scrollY',track.frames.at(-1).scrollY);
    } catch(e) {
      report.failures.push({kind,error:String(e)});
    }
  }
  assert.equal(digest(),report.htmlSha256);
  fs.writeFileSync(path.join(root,'geometry.json'),JSON.stringify(report));
  assert.deepEqual(report.failures,[]);
  process.exit(0);
}
// Make figure #0 visible even when all lesson figures are wide or folded.
// Match the renderer's Reading markup and constrain the fault to this image.
const svg = '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 800 120"><rect width="800" height="120" fill="teal"/></svg>';
const probe = `<section class="lds-reading"><figure class="lds-figure">
<div class="lds-figure-media"><img src="data:image/svg+xml;base64,${Buffer.from(svg).toString('base64')}" alt="超宽测试" style="min-inline-size:125% !important"></div>
<figcaption>普通图超宽测试</figcaption></figure></section>`;
const drift = '<script>addEventListener("scroll",()=>document.querySelector(".lds-toc").style.translate=scrollY>100?"5px":"0")</script>';
for (const [name, html, expected] of [
  ['drift', source.replace('</body>', drift + '</body>'), 'TOC horizontal drift'],
  ['oversize', source.replace(/<main\b[^>]*>/, '$&' + probe), 'ordinary figure overflow #0']
]) {
  const dir = path.join(run,name);
  fs.mkdirSync(dir);
  const copy = path.join(dir,'fault.html');
  assert.notEqual(html, source, 'Missing injection point for ' + name);
  fs.writeFileSync(copy, html);
  const result = spawnSync(process.execPath,[smoke,copy],{encoding:'utf8',env:{...process.env,MBI_SCREENSHOT_DIR:dir}});
  fs.writeFileSync(path.join(dir,'smoke.log'),result.stdout + result.stderr);
  assert.equal(result.status,1,result.stderr);
  const report = JSON.parse(fs.readFileSync(path.join(dir,'markdown-1920x1080.json'),'utf8'));
  assert.equal(report.error,expected,result.stderr);
  assert(fs.statSync(path.join(dir,'markdown-1920x1080-failure.png')).size > 0);
  console.log('Rejected',report.error,'scrollY',report.frames.at(-1).scrollY);
}
