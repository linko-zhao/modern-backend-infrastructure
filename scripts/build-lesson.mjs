#!/usr/bin/env node
import fs from 'node:fs';
import path from 'node:path';
import {fileURLToPath} from 'node:url';
import assert from 'node:assert/strict';
import {Script} from 'node:vm';
import {spawnSync} from 'node:child_process';
import {resolveLessonNavigation} from '../templates/lesson/components/navigation.mjs';
import {esc,renderSection,renderHandout} from '../templates/lesson/components/render.mjs';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const TEMPLATES = path.join(ROOT,'templates/lesson');
const input = process.argv.slice(2);
if(input.includes('--help')||input.length===0){
  console.log('Usage: node scripts/build-lesson.mjs --source content.md --output preview.html\n       node scripts/build-lesson.mjs --source lesson.json --output lesson.html [--formal] [--replace]\nMarkdown builds are preview only. Legacy formal builds need --formal and --replace to overwrite an existing generated formal file.');
  process.exit(input.length===0?1:0);
}
function getFlag(flag){
  const i=input.indexOf(flag);return i===-1?null:input[i+1];
}
function parseArgs(){
  const accepted=new Set(['--source','--output','--formal','--replace']);
  const seen=new Set();
  for(let i=0;i<input.length;i++){
    const arg=input[i];assert(accepted.has(arg),'Unknown argument: '+arg);assert(!seen.has(arg),'Duplicate argument: '+arg);seen.add(arg);
    if(arg==='--source'||arg==='--output'){assert(input[i+1]&&!input[i+1].startsWith('--'),'Missing value for '+arg);i++;}
  }
}
parseArgs();
const sourcePath=path.resolve(getFlag('--source')??'');
assert(getFlag('--source')&&getFlag('--output'),'Both --source and --output required');
// Canonicalize the nearest existing parent so /var -> /private/var and other
// legitimate aliases do not break relative links or bypass formal-path guards.
function canonicalOutput(filename){
  const absolute=path.resolve(filename);
  let parent=path.dirname(absolute);
  const tail=[];
  while(!fs.existsSync(parent)){tail.unshift(path.basename(parent));parent=path.dirname(parent);}
  return path.join(fs.realpathSync(parent),...tail,path.basename(absolute));
}
function writeValidated(output, result) {
  fs.mkdirSync(path.dirname(output), {recursive:true});
  const targetParent=fs.realpathSync(path.dirname(output));
  assert(targetParent===path.dirname(output), 'Output parent must not be a symlink');
  const temp=path.join(targetParent,'.'+path.basename(output)+'.'+process.pid+'.tmp.html');
  const file=fs.openSync(temp,'wx');
  try {
    try { fs.writeFileSync(file,result,'utf8'); }
    finally { fs.closeSync(file); }
    const checked=spawnSync(process.env.PYTHON||'python3',[
      path.join(ROOT,'scripts/validate-lesson.py'),temp
    ],{stdio:'inherit'});
    if (checked.error) throw checked.error;
    assert(checked.status===0,'Static validation failed');
    fs.renameSync(temp,output);
  } finally {
    fs.rmSync(temp,{force:true});
  }
  console.log('Built:',output,'('+Buffer.byteLength(result)+' bytes); no index changes.');
}
const output=canonicalOutput(getFlag('--output'));
assert(output.endsWith('.html'),'Output must be .html');
if (sourcePath.endsWith('.md')) {
  const relative=path.relative(ROOT,output);
  assert(!input.includes('--formal')&&!input.includes('--replace'), 'Markdown builds are preview only');
  assert(relative.startsWith(`previews${path.sep}`)||relative.startsWith(`..${path.sep}`),
    'Markdown output must be under previews/ or outside the checkout');
  const existing=fs.lstatSync(output,{throwIfNoEntry:false});
  if (existing) {
    assert(existing.isFile(),'Output must be a regular file, not symlink');
    assert(fs.readFileSync(output,'utf8').includes('<meta name="generator" content="mbi-markdown-lds-v1">'),
      'Refusing to replace a non-Markdown-preview file');
  }
  const {buildMarkdown}=await import('../templates/lesson/components/build-markdown.mjs');
  writeValidated(output,buildMarkdown(ROOT,sourcePath));
  process.exit(0);
}
const data=JSON.parse(fs.readFileSync(sourcePath,'utf8'));
assert(data.schemaVersion===1,'Unsupported manifest schema');
const meta=data.meta;
assert(meta && ['A','B','C'].includes(meta.type),'meta.type must be A, B or C');
assert(typeof meta.preview==='boolean','meta.preview must be explicit');
for(const key of ['id','title','intro'])assert(typeof meta[key]==='string'&&meta[key].trim(),'Missing meta.'+key);
const relative=path.relative(ROOT,output).split(path.sep).join('/');
const isFormal=relative.startsWith('lessons/');
if(isFormal){
  assert(input.includes('--formal')&&!meta.preview,'Formal generation requires meta.preview=false and --formal');
  const m=meta.id.match(/^(0[1-9]|[12][0-9]|3[0-2])([ABC])$/);
  assert(m&&m[2]===meta.type,'Formal lesson ID/type mismatch');
  assert(relative===`lessons/week-${m[1]}/${m[1]}${m[2].toLowerCase()}.html`,'Formal path must match course ID');
}else assert(meta.preview&&!input.includes('--formal'),'Nonformal output must set meta.preview=true');
assert(output!==path.join(ROOT,'index.html'),'Cannot write the course index');
assert(!fs.existsSync(output)||fs.lstatSync(output).isFile(),'Output must be a regular file, not symlink');
if(fs.existsSync(output)){
  const old=fs.readFileSync(output,'utf8');
  const legacyRedirect=isFormal&&old.includes('data-legacy-archive="2026-12-14"');
  assert(old.includes('content="mbi-lesson-builder-v2"')||legacyRedirect,'Refusing to replace a non-generator file');
  assert(!isFormal||input.includes('--replace')||legacyRedirect,'Replacing generated formal file requires --replace');
}
const dir=fs.realpathSync(path.dirname(sourcePath));
function readText(filename){
  assert(typeof filename==='string'&&filename&&!path.isAbsolute(filename),'Input files must use relative paths');
  const name=fs.realpathSync(path.resolve(dir,filename));
  const rel=path.relative(dir,name);
  assert(rel&&!rel.startsWith('..'+path.sep)&&rel!=='..'&&!path.isAbsolute(rel),'Source file must stay within its lesson directory: '+filename);
  assert(fs.statSync(name).isFile(),'Source is not a file: '+filename);
  return fs.readFileSync(name,'utf8');
}
function readHtml(filename){
  const value=readText(filename);
  assert(!/<\/?(?:script|style|link|iframe|frame|object|embed|base|html|head|body|form)\b/i.test(value),'Prose fragments must be static HTML: '+filename);
  return value;
}
const read={text:readText,html:readHtml};
assert(Array.isArray(data.sections)&&data.sections.length,'sections required');
const roles=['guide','system','mechanism','experiment','implementation','verification','review'];
const covered=new Set();
let primary=null;
const ids=new Set(['main-content','lesson-toc','lesson-handout']);
for(const s of data.sections){
  assert(/^[a-z][a-z0-9-]*$/.test(s.id)&&!ids.has(s.id),'Invalid/duplicate section ID: '+s.id);
  ids.add(s.id);
  // Every source section explicitly declares its teaching-navigation role.
  const hasLabel=Object.hasOwn(s,'tocLabel'), hasParent=Object.hasOwn(s,'tocParent');
  assert(hasLabel!==hasParent,'Exactly one tocLabel or tocParent required: '+s.id);
  if(hasLabel){
    assert(typeof s.tocLabel==='string'&&s.tocLabel.trim()===s.tocLabel&&s.tocLabel.length,'Nonempty plain TOC label required: '+s.id);
    primary=s.id;
  }else{
    assert(primary&&s.tocParent===primary,'TOC subsection must follow its owning primary section: '+s.id);
  }
  assert(Array.isArray(s.roles)&&s.roles.length,'Section roles required');
  for(const role of s.roles){assert(roles.includes(role),'Unknown semantic role: '+role);covered.add(role);}
  assert(Array.isArray(s.blocks)&&s.blocks.length,'Section blocks required');
}
assert(roles.every(r=>covered.has(r)),'Missing semantic roles: '+roles.filter(r=>!covered.has(r)).join(', '));
assert(data.handout&&typeof data.handout.file==='string','Independent handout required');
assert(data.sections.some(s=>s.blocks.some(b=>b.type==='review')),'At least one review block required');
assert(data.sections.some(s=>s.blocks.some(b=>b.type==='system-map')),'Unified system-map required');
const experimentBlocks=data.sections.flatMap(s=>s.blocks).filter(b=>b.type==='workbench');
assert(new Set(experimentBlocks.map((b,i)=>b.id??'auto-'+i)).size===experimentBlocks.length,'Duplicate workbench IDs');
const modelFiles=data.models||[];
assert(Array.isArray(modelFiles),'models must be an array');
const models=modelFiles.map(name=>{
  assert(name.endsWith('.js'),'Model input must be .js');
  const js=readText(name);assert(!/<\/script/i.test(js),'Do not embed literal script closing tag in model');
  new Script(js,{filename:name});
  return '/* Lesson-specific model: '+name.replace(/[^\w./-]/g,'_')+' */\n'+js;
}).join('\n');
assert(!experimentBlocks.length||modelFiles.length,'Workbench requires a model file');
// Evaluate registration only with an isolated test registry (no DOM or Node globals).
const registry=new Map();
const vm=await import('node:vm');
const context=vm.createContext({window:{MBILesson:{register(name,model){
  assert(!registry.has(name)&&model&&typeof model.build==='function','Invalid/duplicate model registration: '+name);
  registry.set(name,model);
}}}});
new Script(models,{filename:'embedded-models.js'}).runInContext(context,{timeout:1000});
for(const b of experimentBlocks)assert(registry.has(b.model),'Unregistered model: '+b.model);
const design=fs.readFileSync(path.join(ROOT,'design.md'),'utf8');
const tokens=design.match(/```css\s*\n(:root\s*\{[^}]+\})\s*\n```/)?.[1];
assert(tokens,'Missing canonical token block in design.md');
const runtime=fs.readFileSync(path.join(TEMPLATES,'scripts/runtime.js'),'utf8');new Script(runtime);
const css=fs.readFileSync(path.join(TEMPLATES,'styles/base.css'),'utf8');
const type={A:'认识问题',B:'取证与验证',C:'比较与迁移'}[meta.type];
const indexUrl=path.relative(path.dirname(output),path.join(ROOT,'index.html')).split(path.sep).map(encodeURIComponent).join('/');
const identity=meta.id+' · '+meta.type+' / '+type;
const navigation=resolveLessonNavigation({root:ROOT,output,meta});
const adjacent=navigation.adjacent.map(({direction,id,href})=>
  '<a rel="'+direction+'" href="'+esc(href)+'">'+(direction==='prev'?'上一课':'下一课')+' · '+esc(id)+'</a>').join('');
const heroFields=[['阶段',navigation.stage],['预计时长',meta.duration],['知识域',meta.knowledge],['涉及组件',navigation.projects]];
for(const key of ['duration','knowledge'])if(Object.hasOwn(meta,key))assert(typeof meta[key]==='string'&&meta[key].trim(),'Invalid optional meta.'+key);
const heroMeta=heroFields.filter(([,value])=>value).map(([label,value])=>'<div><dt>'+label+'</dt><dd>'+esc(value)+'</dd></div>').join('');
// Only explicitly declared primary teaching sections enter the directory.
const renderedSections=data.sections.map(s=>({s,html:renderSection(s,read)}));
const toc=data.sections.filter(s=>Object.hasOwn(s,'tocLabel'))
  .map(s=>'<a href="#'+esc(s.id)+'">'+esc(s.tocLabel)+'</a>').join('');
const fields={
  TITLE:esc(meta.title+' · Modern Backend Infrastructure Engineering'),
  HEADING:esc(meta.title), INTRO:esc(meta.intro), IDENTITY:esc(identity), INDEX_URL:esc(indexUrl),
  LESSON_ID:esc(meta.id),LESSON_KIND:meta.preview?'preview':'formal',
  PREVIEW:meta.preview?'<span class="hero-preview">V2 预览 · 非正式课件</span>':'',
  HERO_META:heroMeta?'<dl class="hero-meta">'+heroMeta+'</dl>':'',
  ADJACENT:adjacent,FOOTER_NAV:adjacent?'<nav class="footer-nav" aria-label="前后课导航">'+adjacent+'</nav>':'',
  TOC:toc,
  SECTIONS:renderedSections.map(({html})=>html).join('\n'),
  HANDOUT:renderHandout(data.handout,read), TOKENS:tokens, CSS:css,RUNTIME:runtime, MODELS:models
};
const template=fs.readFileSync(path.join(TEMPLATES,'layout.html'),'utf8');
const result=template.replace(/\{\{([A-Z_]+)\}\}/g,(_,name)=>{
  assert(Object.hasOwn(fields,name),'Unknown template slot: '+name);return fields[name];
});
writeValidated(output,result);
