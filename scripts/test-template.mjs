#!/usr/bin/env node
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import {spawnSync} from 'node:child_process';
import vm from 'node:vm';
import {fileURLToPath} from 'node:url';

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
 run('node',[build,'--source',input,'--output',path.join(root,'lessons/week-02/02a.html')],false);
 console.log('13 invalid HTML mutations + missing role + formal overwrite guard rejected PASS');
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
