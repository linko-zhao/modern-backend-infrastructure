#!/usr/bin/env node
/* Regression for #8: compare every observable snapshot of the frozen V1 pure model.
 * This is deterministic L1 teaching simulation, not real middleware performance.
 */
import assert from 'node:assert/strict';
import fs from 'node:fs';
import vm from 'node:vm';
import {spawnSync} from 'node:child_process';
import path from 'node:path';

const src='samples/v2/week-02/02a-source';
const page='samples/v2/week-02/02a.html';
const raw=fs.readFileSync('lessons/week-02/02a.html','utf8');
const old=vm.runInNewContext(raw.slice(raw.indexOf('const N=100'),raw.indexOf('function readConfig'))+'\nsimulate');
let model;
vm.runInNewContext(fs.readFileSync(src+'/model.js','utf8'),{window:{MBILesson:{register(name,m){assert.equal(name,'queue-02a');model=m;}}}});
let combos=0,snapshots=0;
for(const rate of [100,200,250,500])for(const slots of [1,2,8,32])for(const io of [1,2,4])for(const longcmd of [0,1,2]){
  const c={rate,slots,io,longcmd};
  const v1=old(c),v2=model.build({params:c,mode:'free'});
  // Cross-vm objects compare via exact JSON representation.
  assert.equal(JSON.stringify(v2.map(x=>x.raw)),JSON.stringify(v1.steps),'all sampled states '+JSON.stringify(c));
  assert.equal(JSON.stringify(v2.map(x=>x.raw)),JSON.stringify(model.build({params:c,mode:'guided'}).map(x=>x.raw)));
  for(const s of v2){
    const d=s.raw;assert.equal(d.ok+d.timeout+d.rejected+d.live,d.arrived);
    assert(d.active<=slots&&d.ioActive<=io&&d.pool<=24);
    assert(d.rows.every(r=>r.arrival<=d.t));
    assert(s.metrics.some(m=>m.label==='成功 p99'&&m.value===(d.p99===null?'无样本':d.p99)));
  }
  assert.equal(v2.at(-1).raw.arrived,100);
  assert.equal(v2.at(-1).raw.live,0);
  combos++;snapshots+=v2.length;
}
const manifest=JSON.parse(fs.readFileSync(src+'/lesson.json'));
const bench=manifest.sections.flatMap(x=>x.blocks).find(x=>x.type==='workbench');
assert.equal(bench.scenarios.length,9);assert(bench.scenarios.every(s=>s.guided));
assert.equal(bench.parameters.reduce((n,p)=>n*p.options.length,1),144);
const expected={baseline:[100,0,0,7], 'baseline-200':[100,0,0,7], pool:[27,68,5,59], io:[27,73,0,59], 'io-four':[100,0,0,7], slow:[100,0,0,45], 'slow-off':[100,0,0,7],'slow-io-two':[100,0,0,45],'pool-slow':[11,79,10,27]};
const final={};
for(const sc of bench.scenarios){
  const cfg={scenario:sc.id,params:sc.params,mode:'guided'},snap=model.build(cfg).at(-1);
  assert.deepEqual([snap.raw.ok,snap.raw.timeout,snap.raw.rejected,snap.raw.p99],expected[sc.id],sc.id);
  final[sc.id]={config:cfg,snapshot:snap,prediction:{first:'',deadline:'',peak:'',effect:''}};
}
assert.match(model.compare(final.pool,final['pool-slow']),/成功 p99 -32 ms；失败数（超时\+拒绝）变化 \+16/);
assert.match(model.compare(final.pool,final['pool-slow']),/反例/);
assert.match(model.judge({first:'命令执行',deadline:'没有',peak:'命令执行',effect:''},final.slow.snapshot,final.slow.config,null),/与模型相符/);
const exported=model.reviewText({...final['pool-slow'],complete:true,saved:final.pool,checks:[{text:'自检',checked:true}],note:'反证测试',run:''});
for(const v of ['-32 ms','+16','[x] 自检','未复现','L1 教学模拟','L2-CI-REDIS-SLOW','反证测试'])assert(exported.includes(v),v);
const uncomplete={...final.baseline,snapshot:model.build(final.baseline.config)[0],complete:false,checks:[],note:'',run:'manual-id',saved:null};
assert.match(model.reviewText(uncomplete),/尚未完成/);assert.match(model.reviewText(uncomplete),/手填引用（未认证）：manual-id/);
console.log('02A V2 pure adapter',combos,'configurations,',snapshots,'selected snapshots identical to V1; 9 golden scenarios, comparison, judge, export PASS');
const pageBefore=fs.readFileSync(page);
const files=fs.readdirSync(src).filter(x=>x.endsWith('.html')||x==='lesson.json');
const before=new Map(files.map(x=>[x,fs.readFileSync(path.join(src,x))]));
const run=(c,args)=>{const r=spawnSync(c,args,{stdio:'inherit'});assert.equal(r.status,0,c);};
run(process.env.PYTHON||'python3',['-B',src+'/prepare.py']);
for(const [name,data] of before)assert(data.equals(fs.readFileSync(path.join(src,name))),'prepared source differs '+name);
run('node',['scripts/build-lesson.mjs','--source',src+'/lesson.json','--output',page]);
assert(pageBefore.equals(fs.readFileSync(page)),'generated 02A differs');
const html=pageBefore.toString();
const evidence=fs.readFileSync('docs/v2/02a/source-evidence.md','utf8');
const anchors=[...evidence.matchAll(/https:\/\/github\.com\/[^\s)]+\/blob\/[^\s)]+#L\d+-L\d+/g)].map(m=>m[0]);
assert.equal(anchors.length,77);for(const url of anchors)assert(html.includes(url),'Missing source evidence '+url);
for(const s of ['L2-CI-REDIS-SLOW','L2-PUBLIC-VALKEY-CM4','L3-CI-REDIS-SLOW','8.467','9.866','3,544','data-reflection','data-mechanism-figure="d5"'])assert(html.includes(s),s);
console.log('02A deterministic preparation / independent built HTML / 77 pinned source links / evidence labels PASS');
