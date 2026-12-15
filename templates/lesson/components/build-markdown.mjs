import assert from 'node:assert/strict';
import {execFileSync} from 'node:child_process';
import fs from 'node:fs';
import {tmpdir} from 'node:os';
import path from 'node:path';
import {esc} from './render.mjs';
import {renderMarkdown} from './markdown.mjs';
import {readLesson} from './markdown-domain.mjs';

const CSS = ['styles/tokens.css', 'styles/foundations.css', 'styles/layout.css', 'styles/controls.css',
  'styles/components.css', 'diagrams/figure.css', 'learning/learning.css'];
const WORKBENCH = ['workbench/workbench.css', 'runtime/controls.js', 'workbench/workbench.js'];
const CSP = "default-src 'none'; script-src 'unsafe-inline'; style-src 'unsafe-inline'; img-src data: blob:; connect-src 'none'; font-src 'none'; object-src 'none'; base-uri 'none'; form-action 'none'";

function withVendor(root, render) {
  const vendor = path.join(root, 'vendor/lds');
  const lock = path.join(vendor, 'vendor-lock.json');
  const {version} = JSON.parse(fs.readFileSync(lock, 'utf8'));
  assert(typeof version === 'string' && /^\d+\.\d+\.\d+(?:-[\w.-]+)?$/.test(version), `${lock}: invalid version`);
  const archive = path.join(vendor, `learning-design-system-${version}.zip`);
  execFileSync(process.execPath, [path.join(root, 'scripts/vendor/verify-vendor.mjs'), lock, archive]);
  const directory = fs.mkdtempSync(path.join(tmpdir(), 'mbi-lds-'));
  try {
    execFileSync('unzip', ['-q', archive, ...CSS, 'runtime/page-shell.js', ...WORKBENCH, '-d', directory]);
    return render(file => fs.readFileSync(path.join(directory, file), 'utf8'));
  } finally {
    fs.rmSync(directory, {recursive:true, force:true});
  }
}

function unicodeShell(runtime) {
  // The pinned Shell compares browser-encoded fragments against decoded DOM IDs.
  for (const hash of ['link.hash', 'location.hash']) {
    const needle = `${hash}.slice(1)`;
    assert(runtime.includes(needle), 'Review the fragment adapter for this LDS upgrade');
    runtime = runtime.replace(needle, `mbiFragment(${hash})`);
  }
  const entry = 'entries.find(({ target }) => target.id === mbiFragment(location.hash))?.target';
  const current = 'setCurrent(current.id)';
  assert(runtime.includes(entry) && runtime.includes(current), 'Review the child heading adapter for this LDS upgrade');
  runtime = runtime
    .replace(entry, `${entry} || document.getElementById(mbiFragment(location.hash))?.closest('[data-mbi-toc-parent]')`)
    .replace(current, 'setCurrent(current.dataset.mbiTocParent || current.id)');
  return runtime.replace('(() => {', `(() => {
  function mbiFragment(hash) {
    try { return decodeURIComponent(hash.slice(1)); } catch { return ''; }
  }`);
}

export function buildMarkdown(root, source) {
  return withVendor(root, asset => {
    const {meta, course, text, manifest, resolve, renderResource} = readLesson(root, source);
    const {title, toc, handouts, html} = renderMarkdown(text, {
      filename:source, manifest, resolve, renderResource, courseSections:course ? meta.sections : undefined
    });
    assert(title === meta.title, `${source}: H1 must match lesson-source.json title`);
    const template = file => fs.readFileSync(new URL(file, import.meta.url), 'utf8');
    const workbench = html.includes(' data-mbi-workbench');
    const css = [...CSS, ...(workbench ? ['workbench/workbench.css'] : [])].map(asset).join('\n');
    const scripts = [template('../scripts/markdown-fragments.js'), unicodeShell(asset('runtime/page-shell.js'))];
    if (workbench) scripts.push(asset('runtime/controls.js'), asset('workbench/workbench.js'), template('../scripts/markdown-workbench.js'));
    const anchor = ({id, title:label}) => `<a href="#${esc(id)}">${esc(label)}</a>`;
    return `<!doctype html>
<html lang="zh-CN">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<meta http-equiv="Content-Security-Policy" content="${CSP}">
<meta name="generator" content="mbi-markdown-lds-v1">
<title>${esc(title)} · Modern Backend Infrastructure Engineering</title>
<style>${css}
/* Keep outlines inside the sticky TOC scrollport and below the page header. */
.lds-toc :is(summary, a) { scroll-margin-block-start: var(--lds-header-height); }
.lds-toc summary { padding-inline: var(--space-2); }
.lds-toc :is(summary, a):focus-visible { outline-offset: calc(-1 * var(--focus-width)); }
@media (scripting: enabled) {
  /* Allow for the last focus ring and scroll rounding within the TOC's end threshold. */
  .lds-page-content { padding-block-end: calc(var(--focus-offset) + var(--focus-width) + var(--border-width)); }
}
@media (scripting: none) {
  /* Native keyboard scrolling must clear the header and the focus ring. */
  .lds-page-content { padding-block-end: var(--space-2); }
  .lds-page-content :is(summary, a, [tabindex], pre) {
    scroll-margin-block: calc(var(--lds-header-height) + var(--space-4)) var(--space-2);
  }
  /* A disclosure fragment targets the heading below the summary and its gap. */
  .lds-disclosure-content > h2[id]:first-child {
    scroll-margin-block-start: calc(var(--lds-header-height) + var(--space-4) + var(--control-min) + var(--space-12));
  }
}
.lds-figure-scroll > img { margin-inline: auto; }
.lds-scroll-cue { margin-block-end: var(--space-2); }
.lds-workbench-field > .lds-meta { overflow-wrap: anywhere; }
</style>
</head>
<body>
<a class="lds-skip-link" href="#mbi:content">跳到正文</a>
<header class="lds-page-header"><div class="lds-header-inner">
<span>${esc(meta.id)} · 预览（未发布）</span>${handouts.map(anchor).join(' ')}
</div></header>
<div class="lds-page-shell">
<details class="lds-toc"><summary>目录</summary><nav data-lesson-toc aria-label="目录"><ul>
${toc.map(heading => `<li>${anchor(heading)}</li>`).join('\n')}
</ul></nav></details>
<main id="mbi:content" class="lds-page-content" tabindex="-1"${course ? ' data-mbi-course' : ''}>
${html}
</main>
</div>
${scripts.map(script => `<script>${script}</script>`).join('\n')}
</body>
</html>
`;
  });
}
