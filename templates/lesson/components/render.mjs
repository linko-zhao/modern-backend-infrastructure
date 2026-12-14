/* Build-time component renderers; do not include this module in the browser. */
import assert from 'node:assert/strict';

export const esc = value => String(value ?? '').replace(/[&<>"']/g, c => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const txt = (value, name) => { assert(typeof value === 'string' && value.trim(), name + ' is required'); return esc(value); };
const list = (value, name) => { assert(Array.isArray(value) && value.length, name + ' must be a nonempty array'); return value; };
const identifier = (value, name) => { assert(typeof value === 'string' && /^[a-z][a-z0-9-]*$/.test(value), name + ' must be a lowercase ID'); return value; };
const tone = value => { assert(['theory','architecture','practice','warning','extension'].includes(value), 'Invalid tone'); return 'tone-' + value; };
const details = (id, summary, content, extra='') => `<details id="${esc(id)}" ${extra}><summary>${summary}</summary><div class="details-content">${content}</div></details>`;
const json = value => JSON.stringify(value).replace(/</g,'\\u003c').replace(/>/g,'\\u003e').replace(/&/g,'\\u0026');
const link = item => {
  const url = new URL(item.url);
  assert(['http:','https:'].includes(url.protocol) && !url.username && !url.password, 'Only explicit HTTP(S) source links');
  return `<a href="${esc(url.href)}" rel="noopener noreferrer">${txt(item.label,'source link label')}</a>`;
};

const nodes = [
  {id:'client',name:'客户端',x:12,y:22,w:111}, {id:'envoy',name:'Envoy',x:157,y:22,w:110},
  {id:'api',name:'Go 订单 API',x:311,y:22,w:142}, {id:'mysql',name:'MySQL 订单与 Outbox',x:548,y:22,w:190},
  {id:'cache',name:'Redis / Valkey',x:82,y:225,w:158}, {id:'publisher',name:'事件发布器',x:548,y:130,w:190},
  {id:'kafka',name:'Kafka',x:548,y:225,w:190}, {id:'worker',name:'Go 投影 Worker',x:315,y:225,w:157},
];
const edges = [
  {id:'client-envoy',from:'client',to:'envoy',label:'HTTP',d:'M123 48 H157',x:140,y:16},
  {id:'envoy-api',from:'envoy',to:'api',label:'代理',d:'M267 48 H311',x:289,y:16},
  {id:'api-mysql',from:'api',to:'mysql',label:'写入 / 回源',d:'M453 48 H548',x:500,y:16},
  {id:'api-cache',from:'api',to:'cache',label:'缓存读取',d:'M382 74 V120 H161 V225',x:270,y:112},
  {id:'mysql-publisher',from:'mysql',to:'publisher',label:'待发布',async:true,d:'M643 74 V130',x:685,y:107},
  {id:'publisher-kafka',from:'publisher',to:'kafka',label:'发送事件',async:true,d:'M643 182 V225',x:691,y:210},
  {id:'kafka-worker',from:'kafka',to:'worker',label:'消费',async:true,d:'M548 251 H472',x:510,y:240},
  {id:'worker-cache',from:'worker',to:'cache',label:'投影',async:true,d:'M315 251 H240',x:277,y:240}
];
export const orderTopology = {nodes, edges};
export function systemMap(b, id) {
  const activeNodes = new Set(b.activeNodes || []);
  const activeEdges = new Set(b.activeEdges || []);
  for(const node of activeNodes) assert(nodes.some(n=>n.id===node), 'Unknown order node: '+node);
  for(const edge of activeEdges) {
    const e=edges.find(x=>x.id===edge); assert(e,'Unknown order path: '+edge);
    activeNodes.add(e.from); activeNodes.add(e.to);
  }
  assert(activeNodes.size, 'system-map requires activeNodes or activeEdges');
  const name = id + '-arrow';
  return `<figure class="figure" data-system-map>
    <div class="map-wide"><svg class="system-svg" viewBox="0 0 750 292" role="presentation" aria-hidden="true" xmlns="http://www.w3.org/2000/svg">
    <defs><marker id="${name}" markerWidth="7" markerHeight="7" refX="6" refY="3.5" orient="auto"><path d="M0 0 L7 3.5 L0 7 Z" fill="var(--graph-neutral)"/></marker></defs>
    ${edges.map(e=>`<path class="edge${e.async?' async':''}${activeEdges.has(e.id)?' active':''}" d="${e.d}" marker-end="url(#${name})"/><text class="edge-label" x="${e.x}" y="${e.y}" text-anchor="middle">${esc(e.label)}</text>`).join('')}
    ${nodes.map(n=>`<g class="node${activeNodes.has(n.id)?' active':''}"><rect x="${n.x}" y="${n.y}" width="${n.w}" height="52" rx="7"/><text x="${n.x+n.w/2}" y="${n.y+21}" text-anchor="middle">${esc(n.name)}</text><text class="node-status" x="${n.x+n.w/2}" y="${n.y+40}" text-anchor="middle">${activeNodes.has(n.id)?'当前研究':'系统背景'}</text></g>`).join('')}
    </svg></div>
    <figcaption>${txt(b.caption,'map caption')}。实线＝同步请求/数据访问；虚线＝异步事件；深线及「当前研究」为选择路径，未选为系统背景，不表示已部署。</figcaption>
    <div class="map-summary">
      <p><strong>当前节点：</strong>${nodes.filter(n=>activeNodes.has(n.id)).map(n=>esc(n.name)).join('、')}</p>
      <details><summary>系统完整路径的文字说明</summary><div class="details-content"><ul>
      ${edges.map(e=>`<li>${activeEdges.has(e.id)?'<strong>当前 · </strong>':'背景 · '}${esc(nodes.find(n=>n.id===e.from).name)} → ${esc(nodes.find(n=>n.id===e.to).name)}（${esc(e.label)}；${e.async?'异步':'同步'}）</li>`).join('')}
      </ul></div></details>
      <p><strong>当前路径：</strong>${edges.filter(e=>activeEdges.has(e.id)).map(e=>esc(nodes.find(n=>n.id===e.from).name)+' → '+esc(nodes.find(n=>n.id===e.to).name)+'（'+esc(e.label)+'）').join('；')||'当前研究对象见上方节点。'}</p>
    </div>
  </figure>`;
}
function flow(b) {
  const statuses={idle:'背景',active:'当前',wait:'等待',error:'失败',success:'完成'};
  return `<figure class="figure"><ol class="flow">${list(b.nodes,'flow.nodes').map(n=>{
    const status=n.status||'idle'; assert(statuses[status],'Invalid flow status');
    return `<li data-status="${status}"><span class="meta">${statuses[status]}</span><br><strong>${txt(n.name,'node name')}</strong><p>${txt(n.detail,'node detail')}</p>${n.relation?`<span class="relation">${esc(n.relation)}</span>`:''}</li>`;
  }).join('')}</ol><figcaption>${txt(b.caption,'flow caption')}</figcaption></figure>`;
}
const levels = {L1:'L1 教学模拟',L2:'L2 真实证据',L3:'L3 本地复现'};
function evidence(b, id, read) {
  assert(levels[b.level], 'Invalid evidence level');
  const fields = list(b.fields,'evidence.fields').map(f=>`<div><dt>${txt(f.label,'field label')}</dt><dd>${txt(f.value,'field value')}</dd></div>`).join('');
  return `<div class="evidence" data-evidence-level="${b.level}"><div class="evidence-header"><span class="badge ${b.level==='L1'?'tone-architecture':b.level==='L2'?'tone-extension':'tone-practice'}">${levels[b.level]}</span><span class="badge">${txt(b.status,'evidence status')}</span><span class="meta">${txt(b.evidenceId,'evidence ID')}</span></div><p>${txt(b.summary,'evidence summary')}</p><dl>${fields}</dl>${b.file?details(id+'-data','原始记录 / 数据说明',read.html(b.file)):''}</div>`;
}
function source(b,id,read) {
  const heading=txt(b.title,'source title');
  const excerpt=b.codeFile?`<pre tabindex="0" aria-label="源码片段"><code>${esc(read.text(b.codeFile))}</code></pre>`:'';
  return details(id,`源码与证据 · ${heading} <span class="meta">${txt(b.evidenceId,'evidence ID')}</span>`,`<p>${txt(b.status,'source status')} · ${txt(b.location,'source location')}</p>${b.file?read.html(b.file):''}${excerpt}${b.links?.length?`<ul>${b.links.map(x=>`<li>${link(x)}</li>`).join('')}</ul>`:''}`,'data-source');
}
function review(b,id,read) {
  return `<div data-review>${list(b.questions,'review.questions').map((q,i)=>`<div class="review-question"><p><strong>${i+1}. ${txt(q.question,'review question')}</strong></p>${details(id+'-answer-'+(i+1),'揭晓答案',q.answerFile?read.html(q.answerFile):`<p>${txt(q.answer,'review answer')}</p>`,'data-review-answer')}</div>`).join('')}</div>`;
}
function workbench(b,id) {
  identifier(b.model,'workbench model'); const key=identifier(b.id||id,'workbench ID');
  const params=b.parameters||[]; assert(Array.isArray(params),'parameters must be an array');
  const paramIds=new Set();
  for (const p of params) {
    identifier(p.id,'parameter ID');assert(!paramIds.has(p.id),'Duplicate parameter ID');paramIds.add(p.id);
    txt(p.label,'parameter label');const values=new Set();
    for(const o of list(p.options,'parameter options')){
      assert(['string','number','boolean'].includes(typeof o.value),'Parameter values must be scalar');assert(!values.has(String(o.value)),'Duplicate parameter option'); values.add(String(o.value));txt(o.label,'parameter option label');
    }
  }
  const scenarios=list(b.scenarios,'scenarios');const sceneIds=new Set();
  for(const s of scenarios){
    identifier(s.id,'scenario ID');assert(!sceneIds.has(s.id),'Duplicate scenario');sceneIds.add(s.id);
    txt(s.label,'scenario label');txt(s.description,'scenario description');
    const values=s.params||{};assert(Object.keys(values).length===params.length,'Scenario must set every parameter');
    for(const p of params)assert(p.options.some(o=>o.value===values[p.id]),'Unknown parameter value in scenario '+s.id);
  }
  const guide=scenarios.find(s=>s.id===b.guideScenario);
  assert(guide && guide.guided,'guideScenario must be a guided scenario');
  const prediction=txt(b.prediction,'prediction prompt');
  const options=b.predictionOptions||[];
  assert(Array.isArray(options),'predictionOptions must be an array');
  // Optional multi-question prediction contract; old single-question manifests stay unchanged.
  const predictions=b.predictions||[];
  assert(Array.isArray(predictions),'predictions must be an array');
  const predictionIds=new Set();
  for(const q of predictions){
    identifier(q.id,'prediction ID');assert(!predictionIds.has(q.id),'Duplicate prediction ID');predictionIds.add(q.id);
    txt(q.question,'prediction question');list(q.options,'prediction options').forEach(o=>txt(o,'prediction option'));
  }
  function predictionControl(q){
    return `<label class="field"><span>${esc(q.question)}</span><select data-prediction-key="${q.id}"><option value="">暂不作答</option>${q.options.map(o=>`<option value="${esc(o)}">${esc(o)}</option>`).join('')}</select></label>`;
  }
  const multiple=predictions.length?`<div class="prediction-grid">${predictions.filter(q=>!q.optional).map(predictionControl).join('')}</div>${predictions.some(q=>q.optional)?details(key+'-more-predictions','补充预测（可选）',predictions.filter(q=>q.optional).map(predictionControl).join('')):''}`:'';
  const controls=params.map(p=>`<label class="field"><span>${esc(p.label)}${p.unit?'（'+esc(p.unit)+'）':''}</span><select data-param="${p.id}">${p.options.map(o=>`<option value="${esc(o.value)}">${esc(o.label)}</option>`).join('')}</select></label>`).join('');
  const config={key,model:b.model,scenarios,parameters:params,guideScenario:b.guideScenario,predictionOptions:options,predictions,detailTitle:b.detailTitle||null,intervalMs:Math.max(100,Math.min(5000,Number(b.intervalMs)||900))};
  return `<div class="workbench" id="${key}" data-workbench data-model="${esc(b.model)}">
    <script type="application/json" data-workbench-config>${json(config)}</script>
    <div class="workbench-top"><h3>${txt(b.title,'workbench title')}</h3><span class="badge tone-architecture">L1 教学模拟</span></div>
    <p>${txt(b.goal,'workbench goal')}</p>
    <p class="support">${txt(b.assumptions,'model assumptions')}</p>
    <div class="mode-switch" role="group" aria-label="实验模式">
      <button type="button" data-mode="guided" aria-pressed="true">引导实验</button>
      <button type="button" data-mode="free" aria-pressed="false">自由实验</button>
    </div>
    <label class="field"><span>场景</span><select data-scenario>${scenarios.filter(s=>s.guided).map(s=>`<option value="${s.id}"${s.id===guide.id?' selected':''}>${esc(s.label)}</option>`).join('')}</select></label>
    <p class="support" data-scene-description>${esc(guide.description)}</p>
    <div class="note tone-practice">${multiple?`<p><strong>${prediction}</strong></p>`: ''}${multiple||`<label class="field"><span>${prediction}</span>${options.length?`<select data-prediction><option value="">暂不作答</option>${options.map(o=>`<option value="${esc(o)}">${esc(o)}</option>`).join('')}</select>`:'<input type="text" data-prediction placeholder="写下你的预测（可选）">'}</label>`}</div>
    <section class="workbench-controls" id="${key}-controls" aria-label="步进控制" tabindex="-1">
      <div class="actions"><button type="button" data-action="prev" disabled>上一步</button><button type="button" class="primary" data-action="next">下一步</button><button type="button" data-action="play">播放</button><button type="button" data-action="reset">复位</button></div>
      <div class="workbench-current"><span class="badge state-unknown" data-state>未开始</span><p class="support" data-position>初始状态</p></div>
      <p class="workbench-status" data-player-status role="status" aria-live="polite"></p>
    </section>
    <div class="workbench-layout has-evidence">
      <div class="workbench-main"><div class="workbench-stage"><h4 data-step-title>等待开始</h4><p data-step-description>${txt(b.initialText||'点击下一步观察当前模型状态。','initial text')}</p><div class="workbench-canvas" data-canvas></div></div></div>
      <aside class="workbench-evidence" aria-label="当前模型状态"><h4>关键快照</h4><dl class="metrics" data-metrics></dl></aside>
    </div>
    <div class="workbench-explanation"><h4>本步解释</h4><p data-observation>当前观测仅为简化模型。</p><p data-prediction-feedback hidden></p></div>
    <div class="workbench-bottom">
      <div class="comparison"><div class="actions"><button type="button" data-action="save" disabled>暂存本轮</button><button type="button" data-action="clear" disabled>清除暂存</button></div><div data-comparison>尚未暂存对照。</div></div>
${b.detailTitle?details(key+'-domain-details',txt(b.detailTitle,'detail title'),'<div data-domain-detail>尚无记录。</div>','data-domain-details'):''}
      ${details(key+'-advanced','进阶参数 · 自由实验',`<div class="advanced-grid">${controls||'<p>本模型无额外参数。</p>'}</div>`,'data-advanced hidden')}
      <p class="workbench-return"><a href="#${key}-controls">返回步进控制</a></p>
    </div>
    <noscript><p>此交互需要 JavaScript；正文与独立讲义可继续阅读。</p></noscript>
  </div>`;
}

function reflection(b,id){
  const key=identifier(b.workbench,'reflection workbench ID');
  assert(/^[a-z0-9-]+\.md$/.test(b.filename),'Invalid reflection filename');
  const checks=list(b.checks,'reflection checks');
  return `<div class="reading" data-reflection data-reflection-player="${key}" data-reflection-filename="${esc(b.filename)}">
    <h3>整理自己的诊断卡</h3><p>自检是学习记录，不代表真实系统已复现。导出只保存本地文本；手填 run_id 不认证来源。</p>
    <div class="checklist">${checks.map((v,i)=>`<label><input type="checkbox" data-reflection-check value="${esc(v)}"><span>${txt(v,'check text')}</span></label>`).join('')}</div>
    <label class="field">我的因果路径与反证<textarea rows="4" data-reflection-note placeholder="现象 → 等待位置 → 拟检查指标 → 单变量干预 → 反例"></textarea></label>
    <label class="field">真实实验引用（可空，学习者本人运行待补）<input type="text" data-reflection-run placeholder="run_id / 证据路径"></label>
    <button type="button" class="primary" data-export-review>导出复习卡（Markdown）</button><p class="support" role="status" data-export-status></p>
  </div>`;
}

export function renderSection(s,read) {
  identifier(s.id,'section ID'); txt(s.title,'section title');
  const roles=list(s.roles,'section.roles').join(' ');
  const blocks=list(s.blocks,'section.blocks').map((b,i)=>{
    const id=s.id+'-block-'+(i+1);
    if(b.type==='html')return `<div class="reading">${read.html(b.file)}</div>`;
    if(b.type==='system-map')return `<div class="reading">${systemMap(b,id)}</div>`;
    if(b.type==='flow')return `<div class="reading">${flow(b)}</div>`;
    if(b.type==='note')return `<div class="reading"><div class="note ${tone(b.tone)}"><strong>${txt(b.title,'note title')}</strong><p>${txt(b.text,'note text')}</p></div></div>`;
    if(b.type==='evidence')return `<div class="reading">${evidence(b,id,read)}</div>`;
    if(b.type==='source')return `<div class="reading">${source(b,id,read)}</div>`;
    if(b.type==='review')return `<div class="reading">${review(b,id,read)}</div>`;
    if(b.type==='workbench')return workbench(b,id);
    if(b.type==='reflection')return reflection(b,id);
    throw Error('Unknown component: '+b.type);
  }).join('\n');
  return `<section class="lesson-section" id="${s.id}" data-section-roles="${esc(roles)}" ${s.tocParent?`data-nav-parent="${esc(s.tocParent)}"`:`data-nav-primary`}><div class="reading"><h2>${esc(s.title)}</h2></div>${blocks}</section>`;
}
export function renderHandout(b,read) {
  return `<div class="reading handout">${details('lesson-handout',`本课讲义 <span class="meta">独立阅读 · ${txt(b.duration,'handout duration')}</span>`,`<article class="handout-article" aria-label="本课讲义">${read.html(b.file)}</article>`,'data-handout')}</div>`;
}
