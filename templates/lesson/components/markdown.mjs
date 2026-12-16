import MarkdownIt from 'markdown-it';
import path from 'node:path';
import {esc} from './render.mjs';

const roles = new Set(['command', 'signature', 'run-data', 'pseudocode']);
const kinds = new Set(['handout', 'answers', 'source', 'wide-figure', 'workbench']);
const object = value => value !== null && typeof value === 'object' && !Array.isArray(value);
const hasHtml = token => ['html_block', 'html_inline'].includes(token.type) || token.children?.some(hasHtml);

export function renderMarkdown(text, {filename, manifest, resolve, renderResource, objectives, courseSections}) {
  const fail = (message, token) => { throw new Error(`${filename}${token?.map ? `:${token.map[0] + 1}` : ''}: ${message}`); };
  const md = new MarkdownIt('commonmark', {html: true}).enable('table');
  // Do not let markdown-it turn dangerous destinations into apparently harmless text.
  md.validateLink = () => true;
  const tokens = md.parse(text, {});
  const headings = [], ids = new Set(), counts = new Map(), headingTokens = new Map();
  let previous = 0, h1 = 0;
  const plain = children => children.map(t => t.type === 'text' || t.type === 'code_inline' ? t.content : t.type === 'softbreak' || t.type === 'hardbreak' ? ' ' : t.type === 'image' ? plain(t.children || []) : '').join('');
  for (let i = 0; i < tokens.length; i++) {
    const token = tokens[i];
    if (hasHtml(token)) fail('HTML is not allowed', token);
    if (token.type !== 'heading_open') continue;
    const level = Number(token.tag.slice(1)), inline = tokens[i + 1];
    if (token.level !== 0 || level > 4 || level > previous + 1 || (level === 1 && ++h1 > 1) || (!h1 && level !== 1)) fail('invalid heading hierarchy', token);
    if (inline.children.some(t => !['text', 'code_inline', 'em_open', 'em_close', 'strong_open', 'strong_close'].includes(t.type))) fail('heading must contain only text, emphasis, or code', token);
    const title = plain(inline.children);
    // Keep Unicode letters and numbers, but not combining marks.
    const base = title.replace(/[^\p{L}\p{N}_\- ]/gu, '').trim().toLowerCase().replace(/ /g, '-');
    const count = counts.get(base) || 0;
    counts.set(base, count + 1);
    const id = base + (count ? `-${count}` : '');
    if (!base || ids.has(id)) fail(`empty or conflicting heading anchor: ${id}`, token);
    ids.add(id);
    const heading = {id, title, level};
    headings.push(heading);
    headingTokens.set(i, heading);
    previous = level;
  }
  if (h1 !== 1) fail('exactly one H1 is required');
  if (courseSections) {
    const h2 = headings.filter(h => h.level === 2);
    if (h2.length !== courseSections.length || h2.some((h, i) => h.title !== courseSections[i].heading)) {
      fail('H2 headings must match lesson-source.json sections in order');
    }
    for (let i = 0; i < h2.length; i++) h2[i].kind = courseSections[i].kind;
  }

  const destination = (raw, token) => {
    if (!raw || /[\u0000-\u0020\u007f]/.test(raw)) fail(`invalid destination: ${raw}`, token);
    let decoded;
    try { decoded = decodeURIComponent(raw); } catch { fail(`invalid destination encoding: ${raw}`, token); }
    if (/[\u0000-\u001f\u007f]/.test(decoded) || decoded.includes('\\')) fail(`invalid destination: ${raw}`, token);
    if (raw.startsWith('#')) {
      const id = decoded.slice(1);
      if (!ids.has(id)) fail(`unknown fragment: ${raw}`, token);
      return {kind: 'fragment', key: `#${id}`, href: `#${id}`};
    }
    if (/^(?:[a-z][a-z0-9+.-]*:|\/\/)/i.test(decoded) && !/^https?:\/\//i.test(decoded)) fail(`unsafe destination: ${raw}`, token);
    let resource;
    try { resource = resolve(raw); } catch (error) { fail(`${raw}: ${error.message}`, token); }
    if (!resource || !['local', 'remote'].includes(resource.kind) || typeof resource.key !== 'string') fail(`invalid resource: ${raw}`, token);
    return resource;
  };
  const bindings = new Map(), sections = new Map();
  if (manifest !== undefined) {
    const renderPath = path.join(path.dirname(filename), 'render.json');
    if (!object(manifest) || Object.keys(manifest).some(k => !['contract', 'bindings'].includes(k)) || manifest.contract !== '1.0' || !Array.isArray(manifest.bindings)) {
      throw new Error(`${renderPath}: expected only contract "1.0" and a bindings array`);
    }
    for (const [index, binding] of manifest.bindings.entries()) {
      const at = `${renderPath}: bindings[${index}]`;
      if (!object(binding) || typeof binding.target !== 'string' || !binding.target) throw new Error(`${at}: missing target`);
      const bindingError = reason => { throw new Error(`${at} (${binding.target}): ${reason}`); };
      if (!kinds.has(binding.kind)) bindingError(`unknown kind ${binding.kind}`);
      const extra = Object.keys(binding).find(k => !['target', 'kind'].includes(k) && !(k === 'adapter' && binding.kind === 'workbench'));
      if (extra) bindingError(`unknown field ${extra}`);
      if (binding.kind === 'workbench' && (typeof binding.adapter !== 'string' || !binding.adapter.trim())) bindingError('missing adapter');
      const selected = () => {
        try { return destination(binding.target); }
        catch (error) { bindingError(error.message); }
      };
      if (binding.kind === 'handout' || binding.kind === 'answers') {
        if (!binding.target.startsWith('#')) bindingError('section binding needs an H2');
        const resource = selected();
        if (binding.target !== resource.key) bindingError('use the decoded H2 anchor');
        if (headings.find(h => h.id === resource.key.slice(1))?.level !== 2 || sections.has(resource.key)) bindingError('invalid or duplicate H2');
        sections.set(resource.key, binding);
      } else {
        if (binding.target.startsWith('#')) bindingError('resource binding needs a resource');
        const resource = selected();
        if (bindings.has(resource.key)) bindingError('duplicate binding');
        bindings.set(resource.key, {...binding, at, occurrences: []});
      }
    }
  }

  let index = 0;
  const occurrences = new WeakMap();
  for (let i = 0; i < tokens.length; i++) {
    const token = tokens[i];
    if (token.type === 'code_block') fail('indented code has no declared role; use a fenced code block', token);
    if (token.type === 'fence') {
      const info = token.info.trim().split(/\s+/);
      if (info.length === 1 && roles.has(info[0])) info.unshift('text');
      if (info.length !== 2 || !roles.has(info[1])) fail('code fence requires a recognized role', token);
      token.meta = {language: info[0], role: info[1]};
    }
    if (token.type !== 'inline') continue;
    const children = token.children;
    for (let j = 0; j < children.length; j++) {
      const child = children[j];
      if (child.type !== 'link_open' && child.type !== 'image') continue;
      const raw = child.attrGet(child.type === 'image' ? 'src' : 'href');
      const resource = destination(raw, token);
      if (child.type === 'image' && resource.kind !== 'local') fail(`image must be local: ${raw}`, token);
      let end = j;
      if (child.type === 'link_open') {
        while (children[++end].type !== 'link_close') {}
      }
      if (resource.kind !== 'local' && child.type === 'link_open') {
        child.attrSet('href', resource.href);
        if (resource.kind === 'remote') child.attrSet('rel', 'noopener noreferrer');
      }
      const standalone = token.level === 1 && tokens[i - 1]?.type === 'paragraph_open' && children.length === (child.type === 'image' ? 1 : end + 1) && j === 0;
      const occurrence = {resource, index: ++index, standalone, image: child.type === 'image', end, parent: token};
      occurrences.set(child, occurrence);
      bindings.get(resource.key)?.occurrences.push(occurrence);
    }
  }
  for (const binding of bindings.values()) {
    if (binding.occurrences.length !== 1 || !binding.occurrences[0].standalone) throw new Error(`${binding.at}: binding must select exactly one standalone resource: ${binding.target}`);
    const occurrence = binding.occurrences[0];
    if (binding.kind === 'wide-figure' ? !occurrence.image || occurrence.resource.kind !== 'local' : occurrence.image || (binding.kind === 'workbench' && occurrence.resource.kind !== 'local')) throw new Error(`${binding.at}: wrong resource type for ${binding.kind}: ${binding.target}`);
    occurrence.binding = binding;
  }
  const renderInline = children => md.renderer.renderInline(children, md.options, {});
  const resourceHtml = (child, occurrence, link, inline = false) => {
    const label = child.type === 'image' ? plain(child.children || []) : plain(occurrence.parent.children.slice(occurrence.parent.children.indexOf(child) + 1, occurrence.end));
    const kind = occurrence.binding?.kind || (child.type === 'image' ? 'image' : 'attachment');
    try {
      return renderResource({resource: occurrence.resource, kind, label, title: child.attrGet('title') || undefined, link, index: occurrence.index, inline, alternative: occurrence.alternative, adapter: occurrence.binding?.adapter});
    } catch (error) {
      fail(`${occurrence.resource.href}: ${error.message}`, occurrence.parent);
    }
  };
  const originalInline = md.renderer.renderInline.bind(md.renderer);
  md.renderer.renderInline = (children, options, env) => {
    let html = '';
    for (let i = 0; i < children.length; i++) {
      const child = children[i], occurrence = occurrences.get(child);
      if (child.type === 'link_open' && occurrence?.resource.kind === 'local') {
        html += resourceHtml(child, occurrence, md.renderer.renderInline(children.slice(i + 1, occurrence.end), options, env));
        i = occurrence.end;
      } else if (child.type === 'image') {
        html += resourceHtml(child, occurrence, '', true);
      } else {
        html += originalInline([child], options, env);
      }
    }
    return html;
  };
  let codeCount = 0;
  md.renderer.rules.fence = (tokens, i) => {
    const t = tokens[i], {language, role} = t.meta;
    const cue = `mbi:code-${++codeCount}`;
    const pre = `<p id="${cue}" class="lds-scroll-cue">代码行较长时，可横向滚动或聚焦后按左右方向键查看。</p><pre class="lds-code lds-local-scroll" role="region" aria-describedby="${cue}" tabindex="0" aria-label="${esc(language)} ${esc(role)}" data-code-kind="${role}"><code class="language-${esc(language)}">${esc(t.content)}</code></pre>`;
    return role === 'pseudocode' ? `<details class="lds-disclosure" data-pseudocode><summary>教学伪代码</summary><div class="lds-disclosure-content">${pre}</div></details>\n` : pre + '\n';
  };
  let tableCount = 0, contextTitle = headings[0].title;
  md.renderer.rules.table_open = () => {
    const cue = `mbi:table-${++tableCount}-scroll`;
    const label = `${esc(contextTitle)} · 表格 ${tableCount}`;
    return `<p class="lds-scroll-cue" id="${cue}">表格较宽时，可横向滚动查看。</p><div class="lds-table-scroll lds-local-scroll" role="region" aria-label="${label}" aria-describedby="${cue}" tabindex="0"><table class="lds-table" aria-label="${label}">\n`;
  };
  md.renderer.rules.th_open = (tokens, i, options, env, self) => {
    tokens[i].attrSet('scope', 'col');
    return self.renderToken(tokens, i, options);
  };
  md.renderer.rules.table_close = () => '</table></div>\n';

  const toc = [], handouts = [];
  let output = '', reading = '', special = null, primary, sectionClass = ' lds-section';
  const sectionRoles = new Map([['mechanism','lds-mechanism'], ['acceptance','lds-review']]);
  const flush = () => { if (reading) { output += `<section class="lds-reading${sectionClass}">${reading}</section>\n`; reading = ''; } };
  const closeSpecial = () => { if (special) { reading += `</div></details>${special.kind === 'handout' ? '</article>' : ''}`; special = null; } };
  for (let i = 0; i < tokens.length;) {
    const token = tokens[i], heading = headingTokens.get(i);
    if (heading) {
      contextTitle = heading.title;
      if (heading.level === 2) {
        closeSpecial();
        flush();
        sectionClass = ' lds-section' + (sectionRoles.has(heading.kind) ? ' ' + sectionRoles.get(heading.kind) : '');
        primary = undefined;
        const binding = sections.get(`#${heading.id}`);
        if (binding) {
          special = binding;
          if (binding.kind === 'handout') handouts.push(heading);
          reading += `${binding.kind === 'handout' ? '<article class="lds-handout lds-handout-article">' : ''}<details class="lds-disclosure${binding.kind === 'answers' ? ' lds-answer' : ''}" ${binding.kind === 'handout' ? 'data-handout' : 'data-review-answer'}><summary>${renderInline(tokens[i + 1].children)}</summary><div class="lds-disclosure-content"><h2 id="${esc(heading.id)}">${renderInline(tokens[i + 1].children)}</h2>`;
          i += 3;
          continue;
        }
        heading.number = String(toc.length + 1).padStart(2, '0');
        toc.push(heading);
        primary = heading.id;
      }
      const tocAttr = heading.level === 2 ? ` data-mbi-toc-heading data-n="${heading.number}"` : primary ? ` data-mbi-toc-parent="${esc(primary)}"` : '';
      const kindAttr = heading.kind ? ` data-mbi-section-kind="${esc(heading.kind)}"` : '';
      const label = renderInline(tokens[i + 1].children);
      reading += `<h${heading.level} id="${esc(heading.id)}"${tocAttr}${kindAttr}>${heading.number ? `<span>${label}</span>` : label}</h${heading.level}>\n`;
      if (heading.level === 1 && objectives?.length) {
        reading += `<aside class="lds-guide lds-objectives" aria-labelledby="mbi:objectives"><h3 id="mbi:objectives">学习目标</h3><ul>${objectives.map(v => `<li>${esc(v)}</li>`).join('')}</ul></aside>\n`;
      }
      i += 3;
      continue;
    }
    if (token.type === 'paragraph_open' && token.level === 0 && tokens[i + 1]?.type === 'inline') {
      const children = tokens[i + 1].children, first = children[0], occurrence = first && occurrences.get(first);
      if (occurrence?.standalone && (occurrence.image || occurrence.binding)) {
        const link = occurrence.image ? '' : renderInline(children.slice(1, occurrence.end));
        if (occurrence.binding?.kind === 'wide-figure') {
          // Preserve the author's equivalent paragraph once, initially visible.
          const description = tokens[i + 4];
          if (tokens[i + 3]?.type !== 'paragraph_open' || description?.type !== 'inline' ||
              !plain(description.children).trim() || description.children.some(t => t.type === 'image' || occurrences.get(t)?.binding)) {
            fail('wide-figure requires an adjacent text alternative', token);
          }
          occurrence.alternative = renderInline(description.children);
          i += 3;
        }
        const block = resourceHtml(first, occurrence, link);
        if (['wide-figure', 'workbench'].includes(occurrence.binding?.kind)) {
          if (special) fail('wide resources cannot be inside a folded section', token);
          if (primary && occurrence.binding.kind === 'workbench') toc.at(-1).workbench = true;
          flush();
          sectionClass = '';
          output += block + '\n';
        } else reading += block + '\n';
        i += 3;
        continue;
      }
    }
    let end = i + 1;
    if (token.nesting === 1) {
      let depth = 1;
      while (end < tokens.length && depth) { depth += tokens[end].nesting; end++; }
    }
    reading += md.renderer.render(tokens.slice(i, end), md.options, {});
    i = end;
  }
  closeSpecial(); flush();
  return {title: headings[0].title, headings, toc, handouts, html: output};
}
