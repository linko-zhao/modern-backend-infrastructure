import fs from 'node:fs';
import path from 'node:path';
import crypto from 'node:crypto';
import { execFileSync } from 'node:child_process';
import { SaxesParser } from 'saxes';

import {esc, orderTopology} from './render.mjs';
const utf8 = new TextDecoder('utf-8', {fatal:true});
const sha = bytes => crypto.createHash('sha256').update(bytes).digest('hex');
const inside = (base, file) => file === base || file.startsWith(base + path.sep);
const text = (v, where) => { if (typeof v !== 'string' || !v.trim()) throw Error(`${where}: expected nonempty string`); return v; };
const list = (v, where) => { if (!Array.isArray(v)) throw Error(`${where}: expected array`); return v; };
const readText = file => utf8.decode(fs.readFileSync(file));
const json = file => { try { return JSON.parse(readText(file)); } catch (e) { throw Error(`${file}: ${e.message}`); } };
const mime = {'.png':'image/png','.jpg':'image/jpeg','.jpeg':'image/jpeg','.gif':'image/gif','.webp':'image/webp','.svg':'image/svg+xml','.txt':'text/plain','.md':'text/plain','.sql':'text/plain','.json':'application/json','.csv':'text/plain','.log':'text/plain','.pdf':'application/pdf','.zip':'application/octet-stream'};

const nodes = new Map(orderTopology.nodes.map(n => [n.id, n.name]));
const edges = new Map(orderTopology.edges.map(e => [e.id, `${nodes.get(e.from)} → ${nodes.get(e.to)}（${e.label}；${e.async ? '异步' : '同步'}）`]));
const states = {initial:'初始', running:'执行中', paused:'已暂停', wait:'等待',
  success:'成功', error:'失败', empty:'空数据', changed:'参数变化', unknown:'未知'};

function validateSvg(bytes, file, systemMap) {
  const missing = systemMap && new Set([...nodes.keys(), ...edges.keys()]);
  const tags = new Set('svg g path rect circle ellipse line polyline polygon text tspan title desc defs marker clipPath mask linearGradient radialGradient stop pattern use symbol'.split(' '));
  const attrs = new Set('xmlns xmlns:xlink viewBox width height x y x1 y1 x2 y2 cx cy r rx ry d points transform fill fill-opacity fill-rule stroke stroke-width stroke-opacity stroke-linecap stroke-linejoin stroke-dasharray opacity font-family font-size font-weight text-anchor dominant-baseline role aria-label aria-labelledby id class preserveAspectRatio marker-start marker-mid marker-end clip-path mask offset stop-color stop-opacity gradientUnits gradientTransform patternUnits patternTransform refX refY markerWidth markerHeight orient href xlink:href'.split(' '));
  const parser = new SaxesParser({xmlns:false});
  let root;
  parser.on('doctype', () => { throw Error(`${file}: SVG doctype forbidden`); });
  parser.on('processinginstruction', () => { throw Error(`${file}: SVG processing instruction forbidden`); });
  parser.on('opentag', node => {
    if (!root) { if (node.name !== 'svg') throw Error(`${file}: SVG root required`); root = node.attributes; }
    if (!tags.has(node.name)) throw Error(`${file}: forbidden SVG element ${node.name}`);
    if (missing && ['g', 'rect', 'path', 'line', 'polyline', 'polygon'].includes(node.name)) missing.delete(node.attributes.id);
    for (const [name, value] of Object.entries(node.attributes)) {
      if (name === 'xmlns' || name === 'xmlns:xlink') {
        if (value !== (name === 'xmlns' ? 'http://www.w3.org/2000/svg' : 'http://www.w3.org/1999/xlink')) throw Error(`${file}: invalid SVG namespace`);
        continue;
      }
      if (!attrs.has(name) || /[\u0000-\u001f]/.test(value) || /(?:javascript:|data:|https?:|\/\/|@import|expression\s*\()/i.test(value)) throw Error(`${file}: forbidden SVG attribute ${name}`);
      if ((name === 'href' || name === 'xlink:href') && !/^#[\w.-]+$/.test(value)) throw Error(`${file}: external SVG reference`);
      if (/url\s*\(/i.test(value) && !/^url\(#[\w.-]+\)$/.test(value)) throw Error(`${file}: external SVG reference`);
    }
  });
  try { parser.write(utf8.decode(bytes)).close(); } catch (e) { throw Error(`${file}: invalid SVG: ${e.message}`); }
  if (!root) throw Error(`${file}: empty SVG`);
  if (missing?.size) throw Error(`${file}: order topology missing ${[...missing].join(', ')}`);
  // SVGs without an absolute width otherwise shrink to fit even in a scroll area.
  if (root.viewBox && (!root.width || root.width.endsWith('%') || root.width === 'auto')) {
    const box = root.viewBox.trim().split(/[ ,]+/).map(Number);
    if (box.length === 4 && box.every(Number.isFinite) && box[2] > 0 && box[3] > 0) return box[2];
  }
}

export function readLesson(root, source) {
  root = fs.realpathSync(root);
  source = fs.realpathSync(source);
  const dir = path.dirname(source);
  if (!inside(root, source) || inside(path.join(root, 'archive'), source)) throw Error(`${source}: source outside authorized repository`);
  const manifestPath = path.join(dir, 'lesson-source.json');
  if (!inside(dir, fs.realpathSync(manifestPath))) throw Error(`${manifestPath}: metadata escapes candidate`);
  const manifest = json(manifestPath);
  if (manifest.schema_version !== '1.0' || manifest.project !== 'modern-backend-infrastructure') throw Error(`${manifestPath}: invalid Source v1 identity`);
  for (const field of ['id','type','title','body','sources','status']) text(manifest[field], `${manifestPath}:${field}`);
  if (!/^(0[1-9]|[12][0-9]|3[0-2])[ABC]$/.test(manifest.id) || manifest.type !== manifest.id.slice(-1)) throw Error(`${manifestPath}: invalid lesson id/type`);
  const course = inside(path.join(root, 'content'), source);
  if (course && dir !== path.join(root, 'content', manifest.id)) throw Error(`${manifestPath}: course directory must match its ID`);
  if (!['draft','reviewed','content-ready'].includes(manifest.status)) throw Error(`${manifestPath}: unsupported status`);
  for (const field of ['objectives','prerequisites','sections','resources','acceptance']) list(manifest[field], `${manifestPath}:${field}`);
  if (!manifest.objectives.length || !manifest.sections.length) throw Error(`${manifestPath}: objectives and sections required`);
  manifest.objectives.forEach(v => text(v, 'objective'));
  manifest.prerequisites.forEach(v => text(v, 'prerequisite'));
  const sections = new Map();
  for (const section of manifest.sections) {
    for (const k of ['id','heading','kind']) text(section[k], `${manifestPath}: section.${k}`);
    if (sections.has(section.id)) throw Error(`${manifestPath}: duplicate section ${section.id}`);
    sections.set(section.id, section);
  }
  for (const id of manifest.acceptance) if (!sections.has(id)) throw Error(`${manifestPath}: unknown acceptance section ${id}`);
  if (course && !manifest.acceptance.some(id => sections.get(id).kind === 'acceptance')) throw Error(`${manifestPath}: declare an acceptance section`);
  const ext = manifest.extensions?.mbi;
  const requiredUnique = (values, valid) => Array.isArray(values) && values.length &&
    new Set(values).size === values.length && values.every(valid);
  if (!ext || Object.keys(ext).length !== 2 ||
      !requiredUnique(ext.knowledge_nodes, v => typeof v === 'string' && /^K\d{2}$/.test(v)) ||
      !requiredUnique(ext.evidence_levels, v => ['L1','L2','L3'].includes(v))) {
    throw Error(`${manifestPath}: invalid MBI extension (knowledge_nodes and evidence_levels must be unique)`);
  }
  function allowed(file, base = dir) {
    const real = fs.realpathSync(file);
    if (!inside(base, real) || !fs.statSync(real).isFile()) throw Error(`${file}: not a regular file within ${base}`);
    return real;
  }
  const labDir = path.join(root, 'labs');
  function declaredPath(value) {
    text(value, 'resource path');
    if (path.isAbsolute(value) || value.includes('\\') || value.split('/').includes('..')) throw Error(`${value}: invalid repository-relative path`);
    const file = path.resolve(root, value);
    if (!inside(dir, file) && !inside(labDir, file)) throw Error(`${file}: resource outside candidate or labs`);
    return allowed(file, inside(dir, file) ? dir : labDir);
  }
  if (manifest.body !== 'content.md' || allowed(path.join(dir, manifest.body)) !== source) throw Error(`${manifestPath}: body does not match content.md`);
  if (manifest.sources !== 'sources.json') throw Error(`${manifestPath}: sources must be sources.json`);
  const sourcePath = allowed(path.join(dir, manifest.sources));
  const sourceIndex = json(sourcePath);
  if (sourceIndex.schema_version !== '1.0') throw Error(`${sourcePath}: invalid schema`);
  const sources = new Map();
  for (const entry of list(sourceIndex.sources, 'sources')) {
    for (const k of ['id','title','url','repository','revision','path','retrieved_at','verification']) text(entry[k], `${sourcePath}: source.${k}`);
    if (sources.has(entry.id) || !/^https?:\/\//.test(entry.url) || !/^https?:\/\//.test(entry.repository) ||
        !/^\d{4}-\d{2}-\d{2}$/.test(entry.retrieved_at) || path.posix.isAbsolute(entry.path) ||
        entry.path.split('/').includes('..')) throw Error(`${sourcePath}: invalid source ${entry.id}`);
    sources.set(entry.id, entry);
  }
  const resources = new Map();
  const ids = new Set();
  for (const item of manifest.resources) {
    for (const k of ['id','kind','path','description']) text(item[k], `resource.${k}`);
    if (ids.has(item.id)) throw Error(`duplicate resource ${item.id}`);
    ids.add(item.id);
    for (const id of list(item.source_ids, `resource ${item.id} source_ids`)) if (!sources.has(id)) throw Error(`resource ${item.id}: unknown source ${id}`);
    const file = declaredPath(item.path);
    if (resources.has(file)) throw Error(`duplicate resource path ${item.path}`);
    resources.set(file, item);
  }
  const reviewFile = allowed(path.join(dir, 'review.md'));
  if (!readText(reviewFile).trim()) throw Error(`${reviewFile}: review record must not be empty`);
  const renderPath = path.join(dir, 'render.json');
  const bindings = fs.lstatSync(renderPath, {throwIfNoEntry:false}) ? json(allowed(renderPath)) : undefined;
  function resolve(destination) {
    if (/^https?:\/\//i.test(destination)) {
      const url = new URL(destination);
      if (url.username || url.password) throw Error('source links cannot contain credentials');
      return {key:destination, kind:'remote', href:destination};
    }
    if (/^[a-z][a-z\d+.-]*:/i.test(destination) || destination.startsWith('/') || destination.includes('\\') || destination.includes('?')) throw Error(`${destination}: invalid local destination`);
    const hash = destination.indexOf('#');
    let name, fragment;
    try { name = decodeURIComponent(hash < 0 ? destination : destination.slice(0, hash)); fragment = hash < 0 ? '' : decodeURIComponent(destination.slice(hash + 1)); } catch { throw Error(`${destination}: invalid encoding`); }
    if (!name || name.includes('\0') || name.includes('\\') || path.isAbsolute(name)) throw Error(`${destination}: invalid local destination`);
    const candidate = path.resolve(dir, name);
    if (!inside(dir, candidate) && !inside(labDir, candidate)) throw Error(`${destination}: outside candidate or labs`);
    const file = allowed(candidate, inside(dir, candidate) ? dir : labDir);
    if (!resources.has(file)) throw Error(`${destination}: resource must be declared`);
    return {key:JSON.stringify([file, fragment]),kind:'local',href:destination,path:file,fragment};
  }
  let figureCount = 0;
  function renderResource({resource, kind, label, title, link, index, adapter, inline, alternative}) {
    const attrTitle = title ? ` title="${esc(title)}"` : '';
    const item = resource.kind === 'local' ? resources.get(resource.path) : null;
    if (!label.trim()) throw Error(`${resource.href}: a visible resource label is required`);
    if (kind === 'source') {
      let entry, file;
      if (item) {
        const matches = item.source_ids.map(id => sources.get(id)).filter(s => /#L\d+(?:-L\d+)?$/.test(s.url));
        if (matches.length !== 1) throw Error(`${resource.href}: source needs one fixed line-range source`);
        entry = matches[0];
        file = resource.path;
      } else {
        entry = [...sources.values()].find(s => s.url === resource.href);
        if (!entry) throw Error(`${resource.href}: undeclared source`);
        const matches = [...resources].filter(([, r]) => r.source_ids.includes(entry.id));
        if (matches.length !== 1) throw Error(`${resource.href}: source needs one declared original`);
        file = matches[0][0];
      }
      const lines = /#L(\d+)(?:-L(\d+))?$/.exec(entry.url);
      const expected = `${entry.repository.replace(/\/$/, '')}/blob/${entry.revision}/${entry.path}`;
      if (!lines || !/^(?:[a-f0-9]{40}|[a-f0-9]{64})$/i.test(entry.revision) ||
          entry.url.slice(0, entry.url.indexOf('#')) !== expected || entry.verification !== 'source-confirmed') {
        throw Error(`${entry.id}: source is not pinned and confirmed`);
      }
      const start = Number(lines[1]), end = Number(lines[2] || lines[1]);
      const bytes = fs.readFileSync(file);
      let original;
      try {
        original = execFileSync('git', ['--no-lazy-fetch', '-C', root, 'cat-file', 'blob', `${entry.revision}:${entry.path}`],
          {stdio:['ignore','pipe','ignore'], maxBuffer:32 * 1024 * 1024});
      } catch {
        if (!/^[a-f\d]{64}$/i.test(entry.sha256 || '') || sha(bytes) !== entry.sha256.toLowerCase()) throw Error(`${entry.id}: pinned original unavailable or SHA-256 mismatch`);
        original = bytes;
      }
      if (!original.equals(bytes)) throw Error(`${entry.id}: local original differs from pinned source`);
      const content = utf8.decode(original).split(/\r?\n/);
      if (!Number.isSafeInteger(end) || start < 1 || end < start || end > content.length || end === content.length && content.at(-1) === '') throw Error(`${entry.id}: invalid source line range`);
      const cue = `mbi:source-${index}-scroll`;
      return `<details class="lds-disclosure lds-source" data-source><summary>${esc(label)} · ${esc(entry.id)}</summary><div class="lds-disclosure-content">
<p><a href="${esc(entry.url)}"${attrTitle}>${link}</a> · 已核查源码 (${esc(entry.verification)}) · ${esc(entry.revision)} · ${esc(entry.path)}:${start}-${end}</p>
<p id="${cue}" class="lds-scroll-cue">代码行较长时，可横向滚动或聚焦后按左右方向键查看。</p>
<pre class="lds-code lds-local-scroll" role="region" aria-describedby="${cue}" tabindex="0" aria-label="${esc(label)}" data-code-kind="source" data-path="${esc(entry.path)}" data-start="${start}" data-end="${end}"><code>${esc(content.slice(start - 1, end).join('\n'))}</code></pre>
</div></details>`;
    }
    if (resource.kind !== 'local') throw Error(`${resource.href}: ${kind} requires local resource`);
    const bytes = fs.readFileSync(resource.path), extension = path.extname(resource.path).toLowerCase(), type = mime[extension];
    if (!type) throw Error(`${resource.href}: unsupported resource type`);
    if (type.startsWith('image/') && extension !== '.svg') {
      const valid = extension === '.png' ? bytes.subarray(0, 8).equals(Buffer.from('89504e470d0a1a0a', 'hex'))
        : extension === '.jpg' || extension === '.jpeg' ? bytes.subarray(0, 3).equals(Buffer.from('ffd8ff', 'hex'))
        : extension === '.gif' ? ['GIF87a', 'GIF89a'].includes(bytes.subarray(0, 6).toString('ascii'))
        : bytes.subarray(0, 4).toString('ascii') === 'RIFF' && bytes.subarray(8, 12).toString('ascii') === 'WEBP';
      if (!valid) throw Error(`${resource.href}: invalid raster image`);
    }
    const systemMap = item.id === 'order-topology';
    if (systemMap && (inline || item.kind !== 'asset' || extension !== '.svg' || !['image', 'wide-figure'].includes(kind))) {
      throw Error(`${resource.href}: order-topology must be a standalone SVG asset`);
    }
    const svgWidth = extension === '.svg' && validateSvg(bytes, resource.href, systemMap);
    if (kind === 'workbench') {
      if (adapter !== 'mbi.order-replay') throw Error(`${resource.href}: unknown workbench adapter ${adapter}`);
      if (item.kind !== 'experiment' || item.run_level !== 'L1' || !ext.evidence_levels.includes('L1') || extension !== '.json') throw Error(`${resource.href}: workbench requires declared L1 experiment JSON`);
      const config = JSON.parse(utf8.decode(bytes));
      const {scenarios, prediction} = config;
      if (!Array.isArray(scenarios) || !scenarios.length || !Array.isArray(prediction?.options) || !prediction.options.length) throw Error(`${resource.href}: invalid workbench scenarios/prediction`);
      text(prediction.question, 'prediction question');
      prediction.options.forEach(option => text(option, 'prediction option'));
      const seen = new Set();
      for (const scenario of scenarios) {
        text(scenario.id, 'scenario id');
        text(scenario.label, 'scenario label');
        if (seen.has(scenario.id) || !Array.isArray(scenario.steps) || scenario.steps.length < 2) throw Error(`${resource.href}: invalid scenario`);
        seen.add(scenario.id);
        for (const step of scenario.steps) {
          if (!Object.hasOwn(states, step.status)) throw Error(`${resource.href}: invalid snapshot status`);
          text(step.explanation, 'snapshot explanation');
          if (step.diagnostic !== undefined) text(step.diagnostic, 'snapshot diagnostic');
          const topology = [];
          for (const [field, names] of [['nodes', nodes], ['edges', edges]]) {
            if (step[field] === undefined) continue;
            if (!Array.isArray(step[field]) || step[field].some(v => !names.has(v))) throw Error(`${resource.href}: invalid topology ${field}`);
            if (step[field].length) topology.push(step[field].map(v => names.get(v)).join('、'));
          }
          // Nodes are observations, not an implied path. Only explicit edges carry arrows.
          step.routes = (step.edges || []).map(id => {
            const edge = orderTopology.edges.find(e => e.id === id);
            return {from:nodes.get(edge.from), to:nodes.get(edge.to), label:edge.label, async:edge.async};
          });
          step.objects = (step.nodes || []).map(id => nodes.get(id));
          step.topology = topology.join('；');
          if (step.metrics !== undefined && (!Array.isArray(step.metrics) || step.metrics.some(m =>
            !m || !m.label?.trim?.() || !m.unit?.trim?.() || (m.value !== null && typeof m.value !== 'string' && !Number.isFinite(m.value))))) {
            throw Error(`${resource.href}: invalid metrics`);
          }
        }
      }
      if (item.scenarios && JSON.stringify(item.scenarios) !== JSON.stringify([...seen])) throw Error(`${resource.href}: scenarios do not match the resource declaration`);
      const key = `mbi:workbench-${index}`;
      const configJson = JSON.stringify({key, scenarios, states}).replace(/</g, '\\u003c');
      const staticSteps = scenarios.map(s => `<li><strong>${esc(s.label)}</strong><ol>${s.steps.map(step =>
        `<li>${states[step.status]}：${esc(step.explanation)}${step.topology ? `；${esc(step.topology)}` : ''}${step.metrics?.length ? `；${step.metrics.map(m => `${esc(m.label)}：${esc(m.value ?? '未记录')} ${esc(m.unit)}`).join('；')}` : ''}${step.diagnostic ? `；${esc(step.diagnostic)}` : ''}</li>`).join('')}</ol></li>`).join('');
      const rows = scenarios.map(({label, steps}) => {
        const last = steps.at(-1);
        return `<tr><th scope="row">${esc(label)}</th><td>${states[last.status]}</td><td>${esc(last.explanation)}</td></tr>`;
      }).join('');
      return `<section id="${key}" class="lds-workbench" data-mbi-workbench aria-labelledby="${key}-title">
<p id="${key}-title" class="lds-meta">L1 · 教学模拟，不是实测。</p>
<noscript><p>${esc(label)}需要 JavaScript；可直接打开静态轨迹与证据。</p></noscript>
<div class="lds-workbench-panel" data-mbi-interaction hidden>
<div class="lds-workbench-observation"><strong>${esc(label)}</strong><span data-workbench-step></span></div>
<div class="lds-workbench-flow lds-workbench-example" data-workbench-canvas data-mbi-diagnostic></div>
<div class="lds-workbench-line" role="status" aria-live="polite"><strong data-workbench-status></strong><p data-workbench-explanation></p></div>
<p id="${key}-question">${esc(prediction.question)}</p>
<form class="lds-workbench-section" data-workbench-parameters>
<div class="lds-workbench-field"><label for="${key}-scenario">场景</label><select class="lds-select" id="${key}-scenario" name="scenario" data-mbi-scenario data-value-output="${key}-scenario-value" aria-describedby="${key}-scenario-value">
${scenarios.map(s => `<option value="${esc(s.id)}">${esc(s.label)}</option>`).join('')}</select>
<span class="lds-meta" id="${key}-scenario-value" hidden></span></div></form>
<form class="lds-workbench-field" data-workbench-predictions aria-describedby="${key}-question"><label for="${key}-prediction">预测结果</label>
<select class="lds-select" id="${key}-prediction" name="prediction" data-mbi-prediction data-value-output="${key}-prediction-value" aria-describedby="${key}-prediction-value"><option value="">暂不预测</option>${prediction.options.map(v => `<option value="${esc(v)}">${esc(v)}</option>`).join('')}</select>
<span class="lds-meta" id="${key}-prediction-value" hidden></span></form>
<div class="lds-workbench-actions">
<div class="lds-workbench-controls" role="group" aria-label="回放控制"><button type="button" data-workbench-previous>上一步</button><button type="button" data-workbench-next>下一步</button><button type="button" data-workbench-play>播放</button><button type="button" data-workbench-reset>复位</button></div>
<p class="lds-workbench-feedback" role="status" data-workbench-feedback></p>
<p data-mbi-result hidden></p>
</div></div>
<section class="lds-workbench-section" aria-labelledby="${key}-matrix">
<h3 id="${key}-matrix">场景对照 · L1 教学模拟</h3>
<p id="${key}-cue" class="lds-scroll-cue">表格较宽时，可横向滚动或聚焦后按左右方向键查看。</p>
<div class="lds-table-scroll lds-local-scroll" role="region" tabindex="0" aria-labelledby="${key}-matrix" aria-describedby="${key}-cue">
<table class="lds-workbench-matrix"><thead><tr><th scope="col">场景</th><th scope="col">末步状态</th><th scope="col">末步解释</th></tr></thead><tbody>${rows}</tbody></table>
</div></section>
<details class="lds-disclosure"><summary>静态轨迹与证据</summary><ul>${staticSteps}</ul></details>
<script type="application/json" data-mbi-workbench-config>${configJson}</script></section>`;
    }
    const data = `data:${type};base64,${bytes.toString('base64')}${resource.fragment ? '#'+encodeURIComponent(resource.fragment) : ''}`;
    if (['image','inline-image','wide-figure'].includes(kind)) {
      if (!type.startsWith('image/')) throw Error(`${resource.href}: image required`);
      const wide = kind === 'wide-figure';
      const sizing = inline ? ' style="max-inline-size:100%;block-size:auto"'
        : wide && svgWidth ? ` style="min-inline-size:${svgWidth / 16}rem"` : '';
      const img = `<img src="${data}" alt="${esc(label)}"${attrTitle}${sizing}>`;
      if (inline) return img;
      const key = `mbi:figure-${index}`;
      const media = wide
        ? `<p id="${key}-scroll" class="lds-scroll-cue">图幅较宽时，可横向滚动或聚焦后按左右方向键查看。</p>
<div class="lds-figure-scroll lds-local-scroll" role="region" tabindex="0" aria-label="${esc(label)}" aria-describedby="${key}-scroll ${key}-text">${img}</div>`
        : `<div class="lds-figure-media">${img}</div>`;
      const references = item.source_ids.length ? ` · 依据：${item.source_ids.map(esc).join('、')}` : '';
      return `<figure class="lds-figure${wide ? ' lds-wide' : ''}"${systemMap ? ' data-system-map' : ''} aria-labelledby="${key}-title" aria-describedby="${key}-caption">
<header class="lds-figure-header"><p class="lds-figure-number lds-meta">图 ${String(++figureCount).padStart(2,'0')}</p><h3 id="${key}-title">${esc(item.description || label)}</h3></header>
${media}
<figcaption><p id="${key}-caption" class="lds-figure-caption">${esc(title || label)}</p>
<details class="lds-figure-alternative"${wide ? ' open' : ''}><summary>文字说明与来源</summary><p id="${key}-text">${wide ? alternative : esc(label)}</p>
<p class="lds-figure-source">附件：${esc(item.path)}${references}</p></details></figcaption></figure>`;
    }
    if (kind !== 'attachment') throw Error(`${resource.href}: unsupported binding ${kind}`);
    return `<a href="${data}" download="${esc(path.basename(resource.path))}"${attrTitle}>${link}</a>`;
  }
  return {meta:manifest,course,text:readText(source),manifest:bindings,resolve,renderResource};
}
