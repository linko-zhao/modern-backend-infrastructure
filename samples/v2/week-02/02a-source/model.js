/* L1 only: domain model copied from frozen V1 02A (simulate unchanged).
 * UI adapter sees selected snapshots; no network, timer, or real evidence mutation.
 */
(() => {
'use strict';
const N=100, DEADLINE=60, PENDING_LIMIT=24;
const presets={
  baseline:{rate:100,slots:8,io:1,longcmd:0},
  pool:{rate:200,slots:1,io:1,longcmd:0},
  io:{rate:500,slots:32,io:1,longcmd:0},
  slow:{rate:500,slots:32,io:4,longcmd:1}
};
const commandCost=(id,c)=>c.longcmd===2?6:(c.longcmd===1&&id===12?40:2);
const percentile99=values=>{
  if(!values.length)return null;
  const a=values.slice().sort((x,y)=>x-y);
  return a[Math.ceil(a.length*.99)-1];
};
/*
 * Deterministic discrete simulation. Snapshots include only state visible at
 * that tick. Queues are FIFO within this abstract single pool; no cancellation.
 */
function simulate(c){
  const interval=1000/c.rate;
  if(!Number.isInteger(interval)||!Number.isInteger(c.slots)||c.slots<1||
      !Number.isInteger(c.io)||c.io<1)throw new Error("Unsupported model configuration");
  const rec=Array.from({length:N},(_,i)=>({id:i+1,arrival:i*interval,state:"new"}));
  const pool=[],iow=[],ew=[],ioActive=[],replies=[];
  let executor=null,active=0,arrived=0,completed=0,rejected=0;
  let peak={pool:0,io:0,exec:0},firstWait=null;
  const all=[];
  const admit=(r,t)=>{r.poolStart=t;r.state="io-wait";active++;iow.push(r)};
  function snapshot(t){
    let ok=0,timeout=0,live=0;
    const timely=[];
    for(const r of rec){
      if(r.state==="new"||r.state==="reject")continue;
      if(r.state==="done"&&r.done-r.arrival<=DEADLINE){ok++;timely.push(r.done-r.arrival)}
      else if(t-r.arrival>=DEADLINE)timeout++;
      else live++;
    }
    return {t,arrived,completed,rejected,active,pool:pool.length,io:iow.length,exec:ew.length,
      ioActive:ioActive.length,executor:executor?.id??null,executorEnd:executor?.execEnd??null,
      replies:replies.length,ok,timeout,live,p99:percentile99(timely),peak:{...peak},firstWait,
      rows:rec.filter(r=>r.state!=="new").map(r=>({...r}))};
  }
  all.push(snapshot(-1));
  for(let t=0;t<20000;t++){
    // Release all completed stages before accepting new arrivals.
    for(let i=replies.length-1;i>=0;i--){
      const r=replies[i];
      if(r.replyEnd===t){r.state="done";r.done=t;active--;completed++;replies.splice(i,1)}
    }
    if(executor&&executor.execEnd===t){
      executor.state="reply";executor.replyEnd=t+1;replies.push(executor);executor=null;
    }
    for(let i=0;i<ioActive.length;){
      const r=ioActive[i];
      if(r.ioEnd===t){r.state="exec-wait";ew.push(r);ioActive.splice(i,1)}else i++;
    }
    while(active<c.slots&&pool.length)admit(pool.shift(),t);
    if(arrived<N&&rec[arrived].arrival===t){
      const r=rec[arrived++];
      if(active<c.slots)admit(r,t);
      else if(pool.length<PENDING_LIMIT){r.state="pool";pool.push(r)}
      else {r.state="reject";r.rejectTime=t;rejected++}
    }
    while(ioActive.length<c.io&&iow.length){
      const r=iow.shift();r.state="io";r.ioStart=t;r.ioEnd=t+4;ioActive.push(r);
    }
    if(!executor&&ew.length){
      executor=ew.shift();executor.state="exec";executor.execStart=t;executor.execEnd=t+commandCost(executor.id,c);
    }
    if(pool.length&&!firstWait)firstWait="pool";
    if(iow.length&&!firstWait)firstWait="io";
    if(ew.length&&!firstWait)firstWait="exec";
    peak={pool:Math.max(peak.pool,pool.length),io:Math.max(peak.io,iow.length),exec:Math.max(peak.exec,ew.length)};
    all.push(snapshot(t));
    if(arrived===N&&completed+rejected===N)break;
  }
  const final=all[all.length-1];
  if(final.completed+final.rejected!==N)throw new Error("Model did not drain");
  const points=new Set([-1,0,final.t,rec[N-1].arrival]);
  for(let i=1;i<9;i++)points.add(Math.round(final.t*i/9));
  const first=all.find(x=>x.firstWait);
  if(first)points.add(first.t);
  if(c.longcmd===1&&Number.isFinite(rec[11].execStart)){
    points.add(rec[11].execStart);points.add(rec[11].execStart+10);points.add(rec[11].execEnd);
  }
  // Include the sentinel's execution start and eventual response if admitted.
  if(Number.isFinite(rec[12].execStart))points.add(rec[12].execStart);
  if(Number.isFinite(rec[12].done))points.add(rec[12].done);
  const steps=[...points].sort((a,b)=>a-b).map(t=>all[t+1]).filter(Boolean);
  return {config:{...c},steps,final,all};
}
const places={none:'无等待',pool:'连接池',io:'缓存 I/O',exec:'命令执行'};
const stageLabels={new:'未到达',pool:'等待连接槽','io-wait':'等待 I/O',io:'读入 / 解析','exec-wait':'等待命令执行',exec:'执行中',reply:'返回中',done:'已响应',reject:'入队拒绝'};
const costs=['全部 2 ms','#12 40 ms','全部 6 ms'];
const num=(s)=>s??'无样本';
function wait(r,t,which){
  if(!r||r.state==='reject')return null;
  const [begin,end]={pool:['arrival','poolStart'],io:['poolStart','ioStart'],exec:['ioEnd','execStart']}[which];
  if(!Number.isFinite(r[begin])||r[begin]>t)return null;
  return Math.max(0,(Number.isFinite(r[end])&&r[end]<=t?r[end]:t)-r[begin]);
}
function clientResult(r,t){
  if(!r)return '未到达';
  if(r.state==='reject')return '拒绝';
  if(r.state==='done')return r.done-r.arrival<=DEADLINE?'成功':'超时后响应';
  return t-r.arrival>=DEADLINE?'超时 · 仍在途':'在途';
}
function visibleRow(r,t){
  return {id:r.id,arrival:r.arrival,pool:wait(r,t,'pool'),io:wait(r,t,'io'),exec:wait(r,t,'exec'),
    total:r.state==='done'?r.done-r.arrival:null,stage:stageLabels[r.state],result:clientResult(r,t)};
}
function describe(s,c,last){
  if(s.t<0)return ['先预测：哪道资源最先排队？','模型尚未开始；下一步注入第一条请求。','预测可选。到达、成功、超时、拒绝与未终结均为 0；成功 p99 无样本。'];
  if(last)return ['停止到达，全部模型工作结算','100 条请求已结算。及时成功与迟到响应不同；拒绝和超时不纳入成功 p99。','对照历史峰值与首个等待点；暂存本轮并选择只改变一项资源的条件。'];
  if(s.executor===12&&c.longcmd===1)return ['第 12 条慢命令占用主执行位','已完成 I/O 的请求要等当前普通命令；观察 #13、执行等待与仍被占用的 H1 槽。','下一采样点检查执行位是否释放、积压是否回传。主线程被占用不等于机器所有核忙。'];
  if(s.exec)return ['命令执行队列非空','读入与解析完成的请求等待串行位；I/O 线程多也不能直接扩大普通命令执行容量。','查看 #13 执行等待与历史峰值；下一步观察槽占用是否累积。'];
  if(s.io)return ['读入 / 解析队列非空','网络 I/O 道当前不足以处理已接纳请求；先固定其他配置再比较更多 I/O 道。','下一步观察 I/O 是否积压，以及下游执行位是否空闲。'];
  if(s.pool)return ['Envoy 池有待分配请求','H1 槽直到返回才释放；等待队列满 24 会拒绝。下游变慢也能延长占用。','下一步检查已接纳与拒绝；历史最长队列不自动证明首个瓶颈。'];
  return ['当前采样点未见积压','工作正在到达、执行或释放，单个采样点无等待不代表全程没有等待。','下一步检查第一个排队点与 #13 的状态。'];
}
function build({params:c}){
  const model=simulate(c);
  return model.steps.map((s,i)=>{
    const last=i===model.steps.length-1;
    const [title,description,observation]=describe(s,c,last);
    return {title,description,observation,state:last?'success':s.t<0?'unknown':s.pool||s.io||s.exec?'wait':'running',
      modelTime:s.t<0?'未开始':s.t+' ms',config:{...c},raw:s,last,
      metrics:[
        {label:'已到达',value:s.arrived,unit:'/ 100'},
        {label:'按时成功（样本 n）',value:s.ok,unit:'条'},
        {label:'客户端超时',value:s.timeout,unit:'条'},
        {label:'入队拒绝',value:s.rejected,unit:'条'},
        {label:'未截止且在途',value:s.live,unit:'条'},
        {label:'成功 p99',value:s.p99===null?'无样本':s.p99,unit:s.p99===null?'':'ms'},
      ]};
  });
}
function el(tag,text,cls){
  const n=document.createElement(tag);
  if(text!==undefined)n.textContent=String(text);
  if(cls)n.className=cls;
  return n;
}
function resource(name,state,waiting,service,sub){
  const box=el('div',undefined,'resource-node');
  box.dataset.status=state;
  const stateName={idle:'空闲 / 无排队',active:'当前处理',wait:'有等待',error:'已拒绝事件',success:'已结算'}[state];
  box.append(el('span',stateName,'meta'),el('strong',name),el('p',waiting,'numeric'),el('p',service,'support'),el('p',sub,'support'));
  return box;
}
function render(host,snapshot){
  const {raw:s,config:c,last}=snapshot;
  const progress=el('progress');progress.max=N;progress.value=s.arrived;progress.setAttribute('aria-label','已到达请求');
  host.append(el('p','模型时间 '+(s.t<0?'未开始':s.t+' ms')+' · 到达 '+s.arrived+' / 100','support'),progress);
  const grid=el('div',undefined,'resource-grid');
  const state=(wait,service)=>wait?'wait':service?'active':'idle';
  grid.append(
    resource('Envoy · 池槽',state(s.pool,s.active),'等待 '+s.pool+' / 24','占用 '+s.active+' / '+c.slots,'满则拒绝；累计拒绝 '+s.rejected),
    resource('Go → 缓存 · I/O',state(s.io,s.ioActive),'等待 '+s.io+' 条','处理 '+s.ioActive+' / '+c.io,'每道 4 ms'),
    resource('Redis / Valkey · 普通命令',state(s.exec,s.executor),'等待 '+s.exec+' 条',s.executor?'执行 request-'+s.executor:'主执行位空闲','单道；'+costs[c.longcmd]),
    resource('响应 → 客户端',last?'success':state(0,s.replies),'完成 '+s.completed+' 条','返回中 '+s.replies+' 条','含迟到；返回完成才释放槽')
  );
  host.append(grid);
  if(s.rejected>0)host.append(el('p','异常 · 已发生入队拒绝 '+s.rejected+' 条；仅为累计计数，不代表本采样点刚发生。','note tone-warning'));
  host.append(el('h4','历史等待峰值（各队列独立）'));
  const peaks=el('div',undefined,'meter-list');
  for(const k of ['pool','io','exec']){
    const row=el('div',undefined,'meter-row'),bar=el('meter');
    bar.min=0;bar.max=N;bar.value=s.peak[k];bar.setAttribute('aria-label',places[k]+' 历史最大等待请求数');
    row.append(el('span',places[k]),bar,el('span',s.peak[k]+' 条','numeric'));peaks.append(row);
  }
  host.append(peaks,el('p','峰值可能来自不同时刻；不能相加。本轮截至当前首个排队点：'+(s.firstWait?places[s.firstWait]:'尚未观察到')+'。','support'));
  const r=s.rows.find(x=>x.id===13);
  const v=r?visibleRow(r,s.t):null;
  const ledger=el('dl',undefined,'metrics');
  for(const [label,value] of [['阶段',v?.stage??'未到达'],['客户端结果',v?.result??'未到达'],['到达',v?.arrival],['池等待',v?.pool],['I/O 等待',v?.io],['执行等待',v?.exec],['响应耗时',v?.total]]){
    const d=el('div');d.append(el('dt',label),el('dd',typeof value==='number'?value+' ms':value??'—','numeric'));ledger.append(d);
  }
  host.append(el('h4','哨兵 request-13'),el('p','等待中显示当前累计；未到阶段、未完成或拒绝显示 —，不从未来快照读取。','support'),ledger);
}
function renderDetails(host,{raw:s}){
  const wrap=el('div',undefined,'table-scroll');wrap.tabIndex=0;wrap.setAttribute('role','region');wrap.setAttribute('aria-label','全部已到达请求记录，可横向滚动');
  const table=el('table');table.append(el('caption','当前采样点 · 毫秒；未观测到显示 —'));
  const head=el('thead'),hr=el('tr');
  for(const label of ['请求','到达 ms','池等 ms','I/O 等 ms','执行等 ms','总耗时 ms','客户端结果']){const th=el('th',label);th.scope='col';hr.append(th);}
  head.append(hr);table.append(head);
  const body=el('tbody');
  if(!s.rows.length){const tr=el('tr'),td=el('td','尚无记录');td.colSpan=7;tr.append(td);body.append(tr);}
  for(const r of s.rows){const v=visibleRow(r,s.t),tr=el('tr');for(const value of ['request-'+v.id,v.arrival,v.pool,v.io,v.exec,v.total,v.result])tr.append(el('td',value??'—'));body.append(tr);}
  table.append(body);wrap.append(table);host.append(wrap);
}
function compact(c){return c.rate+'/s · 槽 '+c.slots+' · I/O '+c.io+' · '+costs[c.longcmd];}
function sign(x){return x>0?'+'+x:String(x);}
function compare(saved,current){
  const a=saved.snapshot.raw,b=current.snapshot.raw;
  const d=b.timeout+b.rejected-a.timeout-a.rejected;
  const dp=a.p99===null||b.p99===null?null:b.p99-a.p99;
  return '成功 p99 '+(dp===null?'不可比较':sign(dp)+' ms')+'；失败数（超时+拒绝）变化 '+sign(d)+'；成功样本 '+a.ok+' → '+b.ok+'。'+(dp!==null&&dp<0&&d>0?'反例：p99 下降但失败增多，不能称优化。':'结合单变量条件、首个等待和峰值解释；不外推生产性能。');
}
function judge(p,{raw:s},config,saved){
  const largest=Math.max(...Object.values(s.peak));
  const winners=largest?['pool','io','exec'].filter(k=>s.peak[k]===largest).map(k=>places[k]):[places.none];
  const first=places[s.firstWait??'none'];
  const predicted=(label,match)=>label+(match?'：与模型相符。':'：与模型不同，结合轨迹复述原因。');
  const feedback=['最早等待：'+first+'；历史最大队列：'+winners.join('、')+'（'+largest+' 条）。','超时 '+s.timeout+'，拒绝 '+s.rejected+'。'];
  if(p.first)feedback.push(predicted('首点预测 '+p.first,p.first===first));
  if(p.peak)feedback.push(predicted('峰值预测 '+p.peak,winners.includes(p.peak)));
  if(p.deadline)feedback.push(predicted('时限预测 '+p.deadline,(p.deadline==='有')===(s.timeout>0)));
  if(p.effect){
    if(!saved)feedback.push('失败变化预测需要已暂存轮次。');
    else if(Object.keys(config.params).filter(k=>saved.config.params[k]!==config.params[k]).length!==1)feedback.push('失败变化预测需单变量对照；当前不能归因。');
    else{const a=saved.snapshot.raw,d=s.timeout+s.rejected-a.timeout-a.rejected;feedback.push(predicted('失败变化 '+p.effect,p.effect===(d<0?'减少':d>0?'增多':'不变')));}
  }
  feedback.push('最大队列不自动证明根因；比较同一负载下只改变一个参数。');
  return feedback.join(' ');
}
function reviewText(r){
  const s=r.snapshot.raw,v=s.rows.find(x=>x.id===13),sv=v?visibleRow(v,s.t):null;
  const row=x=>x.ok+' / '+x.timeout+' / '+x.rejected+'；未终结 '+x.live+'；样本 '+x.ok+'；成功 p99 '+num(x.p99)+(x.p99===null?'':' ms');
  const pred=p=>Object.entries(p).map(([k,v])=>({first:'首点',peak:'峰值',deadline:'时限',effect:'失败变化'}[k]+': '+(v||'未填写'))).join('；');
  return ['# W02 / 02A 排队诊断卡','','L1 教学模拟，不能当实测。','- 当前配置：'+compact(r.config.params),'- 我的预测：'+pred(r.prediction),
    '- 状态：'+(r.complete?'已结算':'尚未完成')+'；采样点 '+s.t+' ms；到达 '+s.arrived+' / 100',
    '- 成功 / 超时 / 拒绝：'+row(s),'- 各历史峰值：池 '+s.peak.pool+' / I/O '+s.peak.io+' / 执行 '+s.peak.exec+' 条',
    '- 截至当前首个等待：'+(s.firstWait?places[s.firstWait]:'尚未观察到'),
    '- request-13：'+(sv?JSON.stringify(sv):'未到达')+'（时间单位 ms，null 未观察）',
    r.saved?'- 暂存配置：'+compact(r.saved.config.params)+'；'+row(r.saved.snapshot.raw)+'；预测 '+pred(r.saved.prediction):'- 无暂存轮次',
    r.saved&&r.complete?'- 对照：'+compare(r.saved,{config:r.config,snapshot:r.snapshot}):'- 本轮未完成或无暂存，不比较',
    '', '## 个人结论与下一步', r.note||'未填写反证',
    '- 学习者真实运行：'+(r.run?'手填引用（未认证）：'+r.run:'未复现'),
    '- 课程提供的 L2 真实证据：L2-CI-REDIS-SLOW / L2-PUBLIC-VALKEY-CM4；不代表学习者本人运行。',
    '- 完整订单读链路：待 W02B 复现。','',...r.checks.map(x=>'- ['+(x.checked?'x':' ')+'] '+x.text),''].join('\n');
}
window.MBILesson.register('queue-02a',{build,render,renderDetails,judge,compare,reviewText});
})();
