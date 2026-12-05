// Read-only audit of the V1 lesson model functions. Run at repository root.
// Pin the original files to the audit baseline before interpreting results.
// These are teaching-model / synthetic checks, NOT real middleware measurements.
const fs=require('node:fs'),vm=require('node:vm'),assert=require('node:assert/strict');
function model(file,begin,end,expr){
 const raw=fs.readFileSync(file,'utf8');
 return vm.runInNewContext(raw.slice(raw.indexOf(begin),raw.indexOf(end,raw.indexOf(begin)))+'\n'+expr);
}
const a=model('lessons/week-01/01a.html','function buildTimeline','let events=','buildTimeline');
let ac=0;
for(const scene of ['normal','before','after'])for(let ms=200;ms<=1800;ms+=100){
 const events=a(scene,ms);
 assert(events.every((e,i)=>i===0||e.time>=events[i-1].time));
 assert.equal(events.at(-1).order,1);
 ac++;
}
for(const scene of ['normal','before','after']){
 const q=a(scene,600).find(x=>x.observe);
 console.log('01A',scene,q.client,q.order);
}
console.log('01A',ac,'monotonic & final 1/1 PASS');
const c=model('lessons/week-01/01c.html','function retryModel','function make(','({retryModel,asyncModel})');
let cc=0;
for(const overall of [320,350,600,900,1200,1500])for(const perTry of [0,200,300,600,1000,1200])for(const mode of ['off','allowed','overflow'])for(const lookup of [180,380,700]){
 const m=c.retryModel({overall,perTry,mode,lookup});
 assert(m.events.every((e,i)=>i===0||e.t>=m.events[i-1].t));
 assert(m.final.t<=overall&&m.final.orders===1&&m.final.attempts<=2);
 cc++;
}
console.log('01C retry',cc,'monotonic, deadline, orders & attempts PASS');
for(const p of ['new','same','atomic'])for(const crash of [false,true]){
 const x=c.asyncModel(p,crash).final;
 assert.equal(x.orders,p==='new'?2:1);
 assert.equal(x.effects,p==='new'?(crash?3:2):p==='same'?(crash?2:1):1);
 console.log('01C async',p,crash,x.orders,x.records.length,x.effects);
}
const q=model('lessons/week-02/02a.html','const N=100','function readConfig','({simulate,presets})');
// Golden cases are the exact results of the pinned V1 teaching model.
const expected={
 baseline:[null,100,0,0,7,0,0,0,0,0,0,7,997],
 pool:['pool',27,68,5,59,24,0,0,24,0,0,31,665],
 io:['io',27,73,0,59,20,31,0,0,24,0,31,403],
 slow:['exec',100,0,0,45,0,0,19,0,0,38,45,243],
 'A adjusted to 200/s':[null,100,0,0,7,0,0,0,0,0,0,7,502],
 'C io 4':[null,100,0,0,7,0,0,0,0,0,0,7,205],
 'D no slow':[null,100,0,0,7,0,0,0,0,0,0,7,205],
 'D io 2':['exec',100,0,0,45,0,0,19,0,0,38,45,243],
 'B slow':['pool',11,79,10,27,24,0,0,62,0,0,69,668]
};
function check(name,c){
 const m=q.simulate(c), f=m.final, r=f.rows.find(x=>x.id===13);
 assert.equal(f.arrived,100); assert.equal(f.ok+f.timeout+f.rejected,100); assert.equal(f.live,0);assert.equal(f.completed+f.rejected,100);
 assert(m.all.every(s=>s.ok+s.timeout+s.rejected+s.live===s.arrived&&s.active<=c.slots&&s.ioActive<=c.io&&s.pool<=24));
 const l=f.rows.filter(x=>x.state==='done'&&x.done-x.arrival<=60).map(x=>x.done-x.arrival).sort((a,b)=>a-b);
 assert.equal(f.p99,l.length?l[Math.ceil(l.length*.99)-1]:null);
 if(name){
  assert.deepEqual([f.firstWait,f.ok,f.timeout,f.rejected,f.p99,f.peak.pool,f.peak.io,f.peak.exec,r.poolStart-r.arrival,r.ioStart-r.poolStart,r.execStart-r.ioEnd,r.done-r.arrival,f.t],expected[name],name);
 }
 if(name)console.log(name,JSON.stringify({config:c,first:f.firstWait,ok:f.ok,timeout:f.timeout,reject:f.rejected,p99:f.p99,peak:f.peak,drain:f.t,sentinel:{arrival:r.arrival,pool:r.poolStart-r.arrival,io:r.ioStart-r.poolStart,exec:r.execStart-r.ioEnd,total:r.done-r.arrival}}));
}
let qc=0;
for(const rate of [100,200,250,500])for(const slots of [1,2,8,32])for(const io of [1,2,4])for(const longcmd of [0,1,2]){
 check(null,{rate,slots,io,longcmd});qc++;
}
console.log('02A',qc,'configs: snapshot conservation, bounds, completion, p99 PASS');
for(const [name,c] of Object.entries(q.presets))check(name,c);
check('A adjusted to 200/s',{...q.presets.baseline,rate:200});check('C io 4',{...q.presets.io,io:4});check('D no slow',{...q.presets.slow,longcmd:0});check('D io 2',{...q.presets.slow,io:2});check('B slow',{...q.presets.pool,longcmd:1});
// 01B evidence classifier: intentionally synthetic, never saved as a run.
const sourceB=fs.readFileSync('lessons/week-01/01b.html','utf8');
const b=vm.runInNewContext(
 sourceB.slice(sourceB.indexOf('const variants ='),sourceB.indexOf('const state ='))+
 sourceB.slice(sourceB.indexOf('function plainObject'),sourceB.indexOf('function node('))+
 ';({variants,validRecord,evaluateRecord})');
for(const [scene,v] of Object.entries(b.variants)){
 const run_id='synthetic',request_id='synthetic-key';
 const mk=(n,http,terminal,count,fault,quantity)=>{
  const ids={run_id,request_id,attempt:String(n)};
  const phases=n===1?(scene==='before'?['both_inserted','before_commit_wait','rollback_ok']:scene==='after'?['both_inserted','commit_called','commit_ok','after_commit_wait']:['both_inserted','commit_called','commit_ok']):[terminal];
  return {attempt:n,http_code:http,curl_exit:0,terminal,query_at:'placeholder',fault,quantity,
   query:{orders:count,order_id:count?'1':null,outbox:count},
   api:[...phases.map(phase=>({...ids,phase,order_id:1})),{...ids,phase:'attempt_end',result:terminal}],
   envoy:[{run_id,request_id,client_attempt:String(n),status:http,details:http==='504'?'upstream_response_timeout':'via_upstream',upstream_attempts:'1'}]};
 };
 const data={schema:1,scene,run_id,request_id,attempts:[
  mk(1,v.first,v.terminal,v.count,scene==='before'||scene==='after'?scene:'normal',1),
  mk(2,v.retry,v.retryTerminal,1,'normal',scene==='conflict'?2:1)]};
 assert(b.validRecord(data));
 assert.equal(b.evaluateRecord(data).label,'符合预期');
 let broken=JSON.parse(JSON.stringify(data));
 broken.attempts[0].api=[];
 assert.equal(b.evaluateRecord(broken).label,'证据不完整');
 broken=JSON.parse(JSON.stringify(data));
 broken.attempts[1].query.outbox=2;
 assert.equal(b.evaluateRecord(broken).label,'与假设不同');
 console.log('01B',scene,'synthetic complete/incomplete/mismatch PASS; no versions/digests still labeled 符合预期');
}
