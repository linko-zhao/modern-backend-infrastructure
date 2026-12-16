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
    execFileSync('unzip', ['-q', archive, ...CSS, 'runtime/page-shell.js', 'runtime/figure.js', ...WORKBENCH, '-d', directory]);
    return render(file => fs.readFileSync(path.join(directory, file), 'utf8'));
  } finally {
    fs.rmSync(directory, {recursive:true, force:true});
  }
}

// Keep the shared Shell's fragment parser and scroll tracking. Only H2s have
// TOC entries, so a deep link to H3/H4 highlights its owning H2.
function sectionShell(runtime) {
  const entry = 'entries.find(({ target }) => target === element)?.target';
  const current = 'setCurrent(current.id)';
  assert(runtime.includes(entry) && runtime.includes(current), 'Review the child heading adapter for this LDS upgrade');
  return runtime
    .replace(entry, `${entry} || element?.closest('[data-mbi-toc-parent]')`)
    .replace(current, 'setCurrent(current.dataset.mbiTocParent || current.id)');
}

export function buildMarkdown(root, source) {
  return withVendor(root, asset => {
    const {meta, course, text, manifest, resolve, renderResource} = readLesson(root, source);
    const {title, toc, handouts, html} = renderMarkdown(text, {
      filename:source, manifest, resolve, renderResource, objectives:meta.objectives, courseSections:course ? meta.sections : undefined
    });
    assert(title === meta.title, `${source}: H1 must match lesson-source.json title`);
    const template = file => fs.readFileSync(new URL(file, import.meta.url), 'utf8');
    const workbench = html.includes(' data-mbi-workbench');
    const css = [...CSS, ...(workbench ? ['workbench/workbench.css'] : [])].map(asset).join('\n');
    const scripts = [template('../scripts/markdown-fragments.js'), sectionShell(asset('runtime/page-shell.js')), asset('runtime/figure.js')];
    if (workbench) scripts.push(asset('runtime/controls.js'), asset('workbench/workbench.js'), template('../scripts/markdown-workbench.js'));
    const lab = toc.find(h => h.kind === 'experiment') || toc.find(h => h.workbench);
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
/* Keep the focused control visible until the Shell transfers focus on resize. */
:root[data-lds-compact-nav] .lds-toc:focus-within,
:root[data-lds-compact-nav] .lds-compact-nav:focus { display: block; }
.lds-scroll-cue { margin-block-end: var(--space-2); }
.lds-header-tools { flex-wrap: wrap; }
.lds-header-tools > a:not(.lds-header-lab) { display: inline-flex; align-items: center; min-block-size: var(--control-min); font-size: var(--font-size-support); }
h2[data-n] > span { min-inline-size: 0; overflow-wrap: anywhere; }
.lds-workbench[data-mbi-workbench] { max-inline-size: var(--layout-reading); }
[data-mbi-interaction][hidden] { display: none; }
[data-mbi-diagnostic] { display: grid; grid-template-columns: minmax(0, 1fr); align-content: center; gap: var(--space-2); }
[data-mbi-diagnostic] > p { margin: 0; }
[data-mbi-diagnostic] .lds-workbench-slots { flex-wrap: wrap; align-items: center; }
[data-mbi-diagnostic] .lds-workbench-flow-part { flex-basis: min(5rem, 100%); }
[data-mbi-diagnostic] .lds-workbench-node { font-size: var(--font-size-support); text-align: center; }
[data-mbi-diagnostic] .lds-workbench-arrow { padding: 0; }
[data-mbi-diagnostic] small { margin: 0; text-align: center; }
[data-mbi-diagnostic] dl { display: flex; flex-wrap: wrap; gap: var(--space-4); }
[data-mbi-diagnostic] dl div { min-inline-size: 0; }
[data-mbi-interaction] .lds-workbench-line { display: grid; align-content: start; }
[data-mbi-interaction] select:disabled { color: var(--text-primary); opacity: 1; }
</style>
</head>
<body>
<a class="lds-skip-link" href="#mbi:content">跳到正文</a>
<header class="lds-page-header"><div class="lds-header-inner">
<span class="lds-brand"><strong>${esc(meta.id)}</strong><span>预览（未发布）</span></span>
<div class="lds-header-tools">
${handouts.map(h => anchor(handouts.length === 1 ? {...h,title:'讲义'} : h)).join(' ')}
${lab ? `<a class="lds-header-lab" href="#${esc(lab.id)}">去实验 ↓</a>` : ''}
${toc.length ? `<select class="lds-compact-nav" aria-label="章节定位" disabled><option value="">目录</option>
${toc.map(h => `<option value="${esc(h.id)}">${h.number} ${esc(h.title)}</option>`).join('\n')}
</select>` : ''}
</div>
</div></header>
<div class="lds-page-shell">
<details class="lds-toc"><summary>目录</summary><nav data-lesson-toc aria-label="目录"><ul>
${toc.map(heading => `<li>${anchor({...heading,title:heading.number + ' ' + heading.title})}</li>`).join('\n')}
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
