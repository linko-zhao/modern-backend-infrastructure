#!/usr/bin/env node
// Inject one fault per disposable copy. A launch failure or unrelated
// assertion cannot satisfy the test. Keep the failing frame and screenshot.
import assert from 'node:assert/strict';
import {spawnSync} from 'node:child_process';
import fs from 'node:fs';
import {tmpdir} from 'node:os';
import path from 'node:path';
import {fileURLToPath} from 'node:url';

const source = fs.readFileSync(process.argv[2], 'utf8');
const smoke = fileURLToPath(new URL('./smoke-markdown.mjs', import.meta.url));
const root = process.env.MBI_SCREENSHOT_DIR || tmpdir();
fs.mkdirSync(root, {recursive:true});
const run = fs.mkdtempSync(path.join(root, 'geometry-negative-'));
console.log('Negative evidence',run);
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
