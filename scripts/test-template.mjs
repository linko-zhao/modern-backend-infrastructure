#!/usr/bin/env node
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import {spawnSync} from 'node:child_process';
import vm from 'node:vm';
import {fileURLToPath} from 'node:url';
import {resolveLessonNavigation} from '../templates/lesson/components/navigation.mjs';

const root=path.resolve(path.dirname(fileURLToPath(import.meta.url)),'..');
const dir=path.join(root,'samples/v2/template-demo');
const manifest=path.join(dir,'lesson.json');
const output=path.join(dir,'index.html');
const build=path.join(root,'scripts/build-lesson.mjs');
const validate=path.join(root,'scripts/validate-lesson.py');
const run=(cmd,args,pass=true)=>{
 const result=spawnSync(cmd,args,{cwd:root,encoding:'utf8'});
 assert((result.status===0)===pass,`${cmd} ${args.join(' ')} expected ${pass?'success':'failure'}\n${result.stdout}\n${result.stderr}`);
 return result;
};
const work=fs.mkdtempSync(path.join(os.tmpdir(),'mbi-template-test-'));
try{
 // Generated demo must be byte reproducible and checked-in artifact current.
 const saved=fs.readFileSync(output,'utf8');
 // Build in a directory shaped exactly like the original navigation location.
 const one=path.join(dir,'.test-'+process.pid+'-one.html');
 const two=path.join(dir,'.test-'+process.pid+'-two.html');
 try{
  run('node',[build,'--source',manifest,'--output',one]);
  run('node',[build,'--source',manifest,'--output',two]);
  exactFiles(one,two);assert.equal(fs.readFileSync(one,'utf8'),saved,'generated demo out of date');
  run('python3',[validate,one]);
  console.log('Deterministic build, committed artifact and static validator PASS');
  // Public generated DOM: one prediction → controls → snapshot → explanation → secondary data path.
  const workbenchStart=saved.indexOf('<div class="workbench" id="queue-demo"');
  const workbench=saved.slice(workbenchStart,saved.indexOf('<noscript>',workbenchStart));
  const control=workbench.match(/<section class="workbench-controls"[^>]*>([\s\S]*?)<\/section>/)?.[1];
  assert(control,'single semantic step control section');
  for(const token of ['data-action="prev"','data-action="next"','data-action="play"','data-action="reset"','data-position','data-state','data-player-status'])assert(control.includes(token),'control section includes '+token);
  const order=['data-prediction','class="workbench-controls"','data-canvas','data-metrics','data-observation','data-prediction-feedback','data-comparison','data-advanced','href="#queue-demo-controls"'];
  const positions=order.map(token=>workbench.indexOf(token));
  assert(positions.every(index=>index>=0)&&positions.every((index,i)=>i===0||index>positions[i-1]),'workbench reading/focus order '+order.map((token,i)=>token+':'+positions[i]).join(', '));
  assert(/<section class="workbench-controls" id="queue-demo-controls"[^>]*tabindex="-1"/.test(workbench),'return link has a programmatically focusable target');
  console.log('Workbench single-control reading and focus order PASS');
 }finally{for(const f of [one,two])if(fs.existsSync(f))fs.unlinkSync(f);}
 // Flexible semantic sections: preserve seven roles but merge/split by A/B/C.
 const fixture=path.join(work,'input');fs.cpSync(dir,fixture,{recursive:true,filter:p=>path.basename(p)!=='index.html'});
 const input=path.join(fixture,'lesson.json');const base=JSON.parse(fs.readFileSync(input,'utf8'));
 for(const type of ['A','B','C']){
  const m=structuredClone(base);m.meta.type=type;
  if(type==='B'){
   const original=m.sections.splice(3,1)[0];m.sections[2].roles.push('verification');m.sections[2].blocks.push(...original.blocks);
  }
  if(type==='C'){
   const original=m.sections[1];m.sections.splice(2,0,{id:'implementation-test',tocLabel:'实现解剖',title:'实现解剖',roles:['implementation'],blocks:[original.blocks.pop()]});original.roles=['mechanism'];
  }
  fs.writeFileSync(input,JSON.stringify(m));
  run('node',[build,'--source',input,'--output',path.join(work,'test-'+type+'.html')]);
 }
 console.log('A/B/C variants with 4/5/6 sections PASS');
 const invalid=path.join(work,'bad.html');
 // Give copies valid local normal navigation to allow isolation of bad mutations.
 const valid=fs.readFileSync(path.join(work,'test-A.html'),'utf8');
 const mutations=[
  s=>s.replace('</head>','<script src="https://example.invalid/app.js"></script></head>'),
  s=>s.replace('</style>','@import url("https://example.invalid/a.css");</style>'),
  s=>s.replace('id="overview"','id="mechanism"'),
  s=>s.replace('href="#review"','href="#missing"'),
  s=>s.replace('data-handout','data-handout open'),
  s=>s.replace('data-review-answer','data-review-answer open'),
  s=>s.replace('--bg-page: #FAFAFA;','--bg-page: #FFFFFF;'),
  s=>s.replace('</body>','<img src="./missing.png"></body>'),
  s=>s.replace('</body>','<script>fetch("https://example.invalid/test")</script></body>'),
  s=>s.replace('connect-src \'none\'','connect-src *'),
  s=>s.replace('</style>','.reading{ --bg-page:#FFFFFF; }</style>'),
  s=>s.replace('<body>','<body style="--bg-page:#FFFFFF">'),
  s=>s.replace("connect-src 'none'","connect-src 'none'; script-src-elem *"),
 ];
 for(const mutate of mutations){
  const changed=mutate(valid);assert.notEqual(changed,valid,'negative fixture unchanged');
  fs.writeFileSync(invalid,changed);
  run('python3',[validate,invalid],false);
 }
 fs.writeFileSync(input,JSON.stringify({...base,sections:base.sections.filter(s=>!s.roles.includes('review'))}));
 run('node',[build,'--source',input,'--output',path.join(work,'missing.html')],false);
 fs.writeFileSync(input,JSON.stringify(base));
 // The builder resolves formal paths relative to its own repository root.
 const formalRoot=path.join(work,'formal-repo');
 const week=path.join(formalRoot,'lessons/week-02');
 fs.mkdirSync(week,{recursive:true});
 for(const file of ['scripts/build-lesson.mjs','scripts/validate-lesson.py','templates/lesson','design.md','index.html']){
  fs.cpSync(path.join(root,file),path.join(formalRoot,file),{recursive:true});
 }
 const formalBuild=path.join(formalRoot,'scripts/build-lesson.mjs');
 run('node',[formalBuild,'--source',input,'--output',path.join(week,'02a.html')],false);
 const redirect=path.join(week,'02b.html');
 fs.writeFileSync(redirect,'<!doctype html><html lang="zh-CN" data-legacy-archive="2026-12-14"><body>legacy placeholder</body></html>');
 const formalBase=structuredClone(base);formalBase.meta={...formalBase.meta,id:'02B',type:'B',preview:false};
 fs.writeFileSync(input,JSON.stringify(formalBase));
 run('node',[formalBuild,'--source',input,'--output',redirect,'--formal']);
 assert(fs.readFileSync(redirect,'utf8').includes('data-lesson-id="02B"'));
 console.log('13 invalid HTML mutations + missing role + formal overwrite guard rejected; authorized legacy placeholder replacement PASS');
 // Explicit primary labels and contiguous child ownership, independent of headings.
 const prose=path.join(fixture,'mechanism.html'),originalProse=fs.readFileSync(prose,'utf8');
 const sub='<h3 id="mechanism-constraints">容量约束 &amp; 选择</h3>';
 const nested=path.join(work,'toc-sub.html');
 fs.writeFileSync(prose,sub+originalProse);
 const grouped=structuredClone(base);
 grouped.sections[1].tocLabel='机制 & 约束';
 delete grouped.sections[2].tocLabel;grouped.sections[2].tocParent=grouped.sections[1].id;
 fs.writeFileSync(input,JSON.stringify(grouped));
 run('node',[build,'--source',input,'--output',nested]);
 const subOutput=fs.readFileSync(nested,'utf8');
 const nav=subOutput.match(/<nav data-lesson-toc[^>]*>(.*?)<\/nav>/s)[1];
 assert(nav.includes('<a href="#mechanism">机制 &amp; 约束</a>'));
 assert(!/mechanism-constraints|experiment|lesson-handout/.test(nav));
 assert(subOutput.includes('id="mechanism-constraints"')&&subOutput.includes('data-nav-parent="mechanism"'));
 for(const mutate of [
  m=>delete m.sections[0].tocLabel,
  m=>m.sections[0].tocParent='mechanism',
  m=>m.sections[2].tocParent='overview',
  m=>m.sections[1].tocLabel='  ',
 ]){const bad=structuredClone(grouped);mutate(bad);fs.writeFileSync(input,JSON.stringify(bad));run('node',[build,'--source',input,'--output',path.join(work,'toc-invalid.html')],false);}
 fs.writeFileSync(input,JSON.stringify(grouped));
 fs.writeFileSync(prose,sub+sub+originalProse);
 run('node',[build,'--source',input,'--output',path.join(work,'toc-duplicate.html')],false);
 fs.writeFileSync(prose,originalProse);
 console.log('Explicit primary labels, grouped child, stable H3 ID and invalid contract rejection PASS');
 // Header/Hero scope and adjacent link resolution: real file fixtures, no publication writes.
 const header=saved.match(/<header class="topbar">([\s\S]*?)<\/header>/)[1];
 assert(!/预览|非正式|理解验收|当前章节|data-current-title/.test(header));
 assert(saved.includes('<span class="hero-preview">V2 预览 · 非正式课件</span>'));
 assert(!saved.includes('<nav class="footer-nav"'));
 const navRoot=path.join(work,'navigation-fixture');fs.mkdirSync(navRoot);
 const catalog=[{title:'真实阶段',weeks:[{week:'02',projects:'组件'}]}];
 const published={'01C':{path:'lessons/week-01/01c.html'},'02B':{path:'lessons/week-02/02b.html'}};
 fs.writeFileSync(path.join(navRoot,'index.html'),'<script type="application/json" id="course-catalog">'+JSON.stringify(catalog)+'</script><script type="application/json" id="published-lessons">'+JSON.stringify(published)+'</script>');
 const candidate=(rel,id,kind,marker=true)=>{
  const p=path.join(navRoot,rel);fs.mkdirSync(path.dirname(p),{recursive:true});fs.writeFileSync(p,'<html lang="zh-CN" data-lesson-id="'+id+'" data-lesson-kind="'+kind+'"><meta content="'+(marker?'mbi-lesson-builder-v2':'v1')+'">');
 };
 const preview={root:navRoot,output:path.join(navRoot,'samples/v2/week-02/02a.html'),meta:{id:'02A',type:'A',preview:true}};
 const formal={root:navRoot,output:path.join(navRoot,'lessons/week-02/02a.html'),meta:{id:'02A',type:'A',preview:false}};
 candidate('lessons/week-01/01c.html','01C','formal');
 candidate('lessons/week-02/02b.html','02B','formal',false);
 assert.deepEqual(resolveLessonNavigation(preview),{stage:'真实阶段',projects:'组件',adjacent:[]});
 assert.deepEqual(resolveLessonNavigation(formal).adjacent,[{direction:'prev',id:'01C',href:'../week-01/01c.html'}]);
 candidate('samples/v2/week-01/01c.html','01C','preview');
 candidate('samples/v2/week-02/02b.html','02B','formal');
 assert.deepEqual(resolveLessonNavigation(preview).adjacent,[{direction:'prev',id:'01C',href:'../week-01/01c.html'}]);
 candidate('samples/v2/week-02/02b.html','02B','preview');
 assert.deepEqual(resolveLessonNavigation(preview).adjacent,[{direction:'prev',id:'01C',href:'../week-01/01c.html'},{direction:'next',id:'02B',href:'02b.html'}]);
 candidate('lessons/week-02/02b.html','02B','formal');
 assert.equal(resolveLessonNavigation(formal).adjacent.length,2);
 assert.deepEqual(resolveLessonNavigation({...formal,meta:{id:'01A',type:'A',preview:false}}).adjacent,[]);
 console.log('Header/Hero scope, real adjacent paths, missing and V1/cross-scope targets PASS');
 // Pure model invariant: all 6 combinations.
 let module;
 const context=vm.createContext({window:{MBILesson:{register(name,model){assert.equal(name,'queue-demo');module=model;}}}});
 new vm.Script(fs.readFileSync(path.join(dir,'model.js'),'utf8')).runInContext(context);
 for(const arrivals of [2,4,6])for(const slots of [1,2]){
   const steps=module.build({params:{arrivals,slots}});
   for(const step of steps){
     const arrived=step.metrics.find(m=>m.label==='已到达').value;
     assert.equal(arrived,step.active+step.waiting+step.completed+step.rejected);
     assert(step.active<=slots&&step.waiting<=2);
   }
   const final=steps.at(-1);
   assert.equal(final.completed+final.rejected,arrivals);
   assert.equal(final.active+final.waiting,0);
 }
 console.log('Pure demo model 6 combinations PASS; synthetic, not a real middleware test');
}finally{fs.rmSync(work,{recursive:true,force:true});}
function exactFiles(a,b){assert.equal(fs.readFileSync(a,'utf8'),fs.readFileSync(b,'utf8'));}
