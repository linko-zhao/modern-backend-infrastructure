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
for (const [name, fault, expected] of [
  ['drift','<script>addEventListener("scroll",()=>document.querySelector(".lds-toc").style.translate=scrollY>100?"5px":"0")</script>', 'TOC horizontal drift'],
  ['oversize','<style>.lds-figure-media > img { min-inline-size: 125% !important }</style>', 'ordinary figure overflow']
]) {
  const dir = path.join(run,name);
  fs.mkdirSync(dir);
  const copy = path.join(dir,'fault.html');
  fs.writeFileSync(copy, source.replace('</body>',fault + '</body>'));
  const result = spawnSync(process.execPath,[smoke,copy],{encoding:'utf8',env:{...process.env,MBI_SCREENSHOT_DIR:dir}});
  fs.writeFileSync(path.join(dir,'smoke.log'),result.stdout + result.stderr);
  assert.equal(result.status,1,result.stderr);
  const report = JSON.parse(fs.readFileSync(path.join(dir,'markdown-1920x1080.json'),'utf8'));
  assert(report.error?.startsWith(expected),result.stderr);
  assert(fs.statSync(path.join(dir,'markdown-1920x1080-failure.png')).size > 0);
  console.log('Rejected',report.error,'scrollY',report.frames.at(-1).scrollY);
}
