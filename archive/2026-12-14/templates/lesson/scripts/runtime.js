/* Offline common UI. Domain models are registered separately in lesson-specific files.
 * Model build(config) returns a sequence of snapshots, not DOM. The optional
 * render(host, snapshot) and judge(prediction, snapshot, config) only see the selected snapshot.
 */
(() => {
  'use strict';
  const models = new Map();
  const playerStates = new WeakMap();
  const $ = (root, selector) => root.querySelector(selector);
  const all = (root, selector) => Array.from(root.querySelectorAll(selector));
  const element = (tag, text, cls) => {
    const el = document.createElement(tag);
    if (cls) el.className = cls;
    if (text !== undefined) el.textContent = String(text);
    return el;
  };
  const labels = {unknown:'未开始',running:'执行中',wait:'等待',success:'完成',error:'异常'};
  const fmt = (metric) => metric.value === null || metric.value === undefined ? '无记录' : String(metric.value) + (metric.unit ? ' ' + metric.unit : '');
  function register(name, model) {
    if (!/^[a-z][a-z0-9-]*$/.test(name) || !model || typeof model.build !== 'function' || models.has(name)) {
      throw new Error('Invalid or duplicate lesson model: ' + name);
    }
    models.set(name, model);
  }
  function validateSteps(steps) {
    if (!Array.isArray(steps) || steps.length < 1 || steps.length > 10000) throw new Error('Model must return 1–10000 snapshots');
    for (const s of steps) {
      if (!s || typeof s.title !== 'string' || typeof s.description !== 'string' || !Object.hasOwn(labels, s.state) || !Array.isArray(s.metrics)) throw new Error('Invalid model snapshot');
      for (const m of s.metrics) {
        if (!m || typeof m.label !== 'string' || !(m.value === null || ['string','number'].includes(typeof m.value)) || (typeof m.value === 'number' && !Number.isFinite(m.value)) || (m.unit !== undefined && typeof m.unit !== 'string')) throw new Error('Invalid snapshot metric');
      }
    }
    return steps;
  }

  function initPlayer(root) {
    if (playerStates.has(root)) return playerStates.get(root);
    const cfg = JSON.parse($(root,'[data-workbench-config]').textContent);
    const model = models.get(cfg.model);
    if (!model) throw new Error('Unregistered lesson model: ' + cfg.model);
    const scenarioField = $(root,'[data-scenario]');
    const predictionField = $(root,'[data-prediction]');
    const predictionFields=all(root,'[data-prediction-key]');
    const readPrediction=()=>predictionFields.length
      ? Object.fromEntries(predictionFields.map(f=>[f.dataset.predictionKey,f.value]))
      : predictionField.value;
    const clearPredictions=()=>{for(const f of [...predictionFields,...(predictionField?[predictionField]:[])])f.value='';};
    const domainDetails=$(root,'[data-domain-details]');
    const advanced = $(root,'[data-advanced]');
    const state = {mode:'guided',scenario:cfg.guideScenario,params:{},steps:[],index:0,timer:null,saved:null};
    const getScene = () => cfg.scenarios.find(s=>s.id===state.scenario);
    const snapshot = () => state.steps[state.index];
    const last = () => state.index === state.steps.length-1;
    const action = name => $(root,'[data-action="'+name+'"]');
    const set = (selector,value) => {$(root,selector).textContent = String(value);};
    function announce(message) {set('[data-player-status]',message);}
    const reduced = window.matchMedia('(prefers-reduced-motion: reduce)');
    function stop() {
      if(state.timer !== null) clearInterval(state.timer);
      state.timer = null;
    }
    function config() {return {scenario:state.scenario,params:{...state.params},mode:state.mode};}
    function renderScenarioChoices() {
      const options=cfg.scenarios.filter(s=>state.mode==='free'||s.guided);
      scenarioField.replaceChildren(...options.map(s=>{const opt=element('option',s.label);opt.value=s.id;return opt;}));
      scenarioField.value=state.scenario;
      for(const field of all(root,'[data-param]')) field.value=String(state.params[field.dataset.param]);
    }
    function renderComparison() {
      const node=$(root,'[data-comparison]');
      const saved=state.saved;
      if(!saved){node.textContent='尚未暂存对照。';return;}
      const values=(c)=>cfg.parameters.map(p=>p.label+'='+String(c.params[p.id])+(p.unit?' '+p.unit:'')).join('；');
      const savedScene=cfg.scenarios.find(s=>s.id===saved.config.scenario);
      const summary=saved.snapshot.metrics.map(m=>m.label+'：'+fmt(m)).join('；');
      const lines=[element('p','暂存 · L1 · '+savedScene.label+' · '+values(saved.config)),element('p',summary)];
      if(last()){
        const changed=cfg.parameters.filter(p=>saved.config.params[p.id]!==state.params[p.id]);
        const compare=changed.length===1?'单参数变化：'+changed[0].label:changed.length===0?'参数未变':'多参数变化：不能单独归因';
        lines.push(element('p','本轮 · '+getScene().label+' · '+values(config())+'；'+compare));
        lines.push(element('p',snapshot().metrics.map(m=>m.label+'：'+fmt(m)).join('；')));
        if(typeof model.compare==='function')lines.push(element('p',model.compare(structuredClone(saved),{config:config(),snapshot:structuredClone(snapshot())})));
      }else lines.push(element('p','本轮尚未结束；运行到最后一步后可对照。'));
      node.replaceChildren(...lines);
    }
    function render() {
      const s=snapshot(); const isLast=last();
      for(const b of all(root,'[data-mode]')) b.setAttribute('aria-pressed',String(b.dataset.mode===state.mode));
      advanced.hidden=state.mode!=='free';
      const scene=getScene();
      const changed=cfg.parameters.filter(p=>scene.params[p.id]!==state.params[p.id]).map(p=>p.label);
      set('[data-scene-description]',scene.description+(changed.length?' · 自定义参数：'+changed.join('、'):''));
      set('[data-step-title]',s.title);
      set('[data-step-description]',s.description);
      const stateBadge=$(root,'[data-state]');
      stateBadge.className='badge state-'+s.state;
      stateBadge.textContent=labels[s.state];
      const metrics=$(root,'[data-metrics]');
      metrics.replaceChildren(...s.metrics.map(m=>{
        const d=element('div');d.append(element('dt',m.label),element('dd',fmt(m),'numeric'));return d;
      }));
      set('[data-observation]',s.observation||'当前观测仅为教学模型。');
      const host=$(root,'[data-canvas]');
      host.replaceChildren();
      if(typeof model.render==='function') model.render(host,structuredClone(s));
      if(domainDetails?.open)renderDomainDetail();
      else if(domainDetails)$(domainDetails,'[data-domain-detail]').textContent='展开查看当前快照。';
      const feedback=$(root,'[data-prediction-feedback]');
      feedback.hidden=!isLast;
      if(isLast){
        feedback.textContent=typeof model.judge==='function'
          ? String(model.judge(readPrediction(), structuredClone(s), config(),state.saved?structuredClone(state.saved):null))
          : '模型观察结束。将预测与当前证据对照，说明原因或反例。';
      }else feedback.textContent='';
      set('[data-position]',(state.index+1)+' / '+state.steps.length+' 步'+(s.modelTime!==undefined?' · '+String(s.modelTime):'')+' · '+(state.timer!==null?'播放中':'静止'));
      action('prev').disabled=state.index===0;action('next').disabled=isLast;
      action('play').disabled=isLast;action('play').textContent=state.timer!==null?'暂停':'播放';
      action('play').setAttribute('aria-pressed',String(state.timer!==null));
      action('save').disabled=!isLast;action('clear').disabled=!state.saved;
      renderComparison();
    }
    function rebuild({clearPrediction=false,message}) {
      stop(); if(clearPrediction) clearPredictions();
      // Domain model receives only config; UI keeps control state separately.
      state.steps=validateSteps(model.build(config()));
      state.index=0;renderScenarioChoices();render();announce(message);
    }
    function chooseScenario(id, message) {
      const scene=cfg.scenarios.find(s=>s.id===id);
      if(!scene|| (state.mode==='guided'&&!scene.guided)) return;
      state.scenario=id;state.params={...scene.params};
      rebuild({clearPrediction:true,message});
    }
    function step(delta, manual=true) {
      if(manual) stop();
      state.index=Math.min(state.steps.length-1,Math.max(0,state.index+delta));
      if(last())stop();
      render();
      if(manual||last())announce(last()?'本轮已结算，可暂存并进行对照。':'已切换到第 '+(state.index+1)+' 步。');
    }
    // Setup each control exactly once, and leave the initial state static.
    for(const b of all(root,'[data-mode]')) b.addEventListener('click',()=>{
      const mode=b.dataset.mode;
      if(mode===state.mode)return;
      stop();state.mode=mode;
      if(mode==='guided'){
        advanced.open=false;
        chooseScenario(cfg.guideScenario,'回到引导；清空预测，保留暂存。');
      }else{
        rebuild({message:'自由实验；当前参数和预测保留。'});
      }
    });
    scenarioField.addEventListener('change',()=>chooseScenario(scenarioField.value,'场景复位；清空预测，保留暂存。'));
    for(const field of all(root,'[data-param]'))field.addEventListener('change',()=>{
      if(state.mode!=='free')return;
      const p=cfg.parameters.find(x=>x.id===field.dataset.param);
      const value=p.options.find(o=>String(o.value)===field.value);
      if(!value)return;
      state.params[p.id]=value.value;
      rebuild({clearPrediction:true,message:'参数复位；清空预测，保留暂存。'});
    });
    action('prev').addEventListener('click',()=>step(-1));
    action('next').addEventListener('click',()=>step(1));
    action('reset').addEventListener('click',()=>rebuild({message:'已复位；预测和暂存保留。'}));
    action('play').addEventListener('click',()=>{
      if(state.timer!==null){stop();render();announce('已暂停。');return;}
      if(last())return;
      if(reduced.matches){step(1);announce('减少动效：本次仅手动推进一步。');return;}
      state.timer=setInterval(()=>step(1,false),cfg.intervalMs);
      render();announce('播放中；可暂停或手动步进。');
    });
    action('save').addEventListener('click',()=>{
      if(!last())return;
      state.saved={config:config(),snapshot:structuredClone(snapshot()),prediction:readPrediction()};
      render();announce('已暂存；可改变一个参数验证。');
    });
    action('clear').addEventListener('click',()=>{state.saved=null;render();announce('已清除暂存轮次。');});
    for(const f of [...predictionFields,...(predictionField?[predictionField]:[])])f.addEventListener('change',()=>{if(last())render();});
    function renderDomainDetail(){
      const host=$(domainDetails,'[data-domain-detail]');
      host.replaceChildren();
      if(typeof model.renderDetails==='function')model.renderDetails(host,structuredClone(snapshot()));
      else host.textContent='本模型没有详细记录。';
    }
    // Native details toggles asynchronously. Populate *before* its click default action
    // opens the panel, so a previous scenario's rows never flash into view.
    domainDetails?.querySelector('summary')?.addEventListener('click',()=>{if(!domainDetails.open)renderDomainDetail();});
    domainDetails?.addEventListener('toggle',()=>{if(domainDetails.open)renderDomainDetail();else $(domainDetails,'[data-domain-detail]').textContent='展开查看当前快照。';});
    state.review=()=>({config:config(),snapshot:structuredClone(snapshot()),complete:last(),prediction:readPrediction(),saved:state.saved?structuredClone(state.saved):null});
    state.model=model;
    function pauseIfPlaying(reason) {if(state.timer!==null){stop();render();announce(reason);}}
    document.addEventListener('visibilitychange',()=>{if(document.hidden)pauseIfPlaying('页面隐藏，已暂停。');});
    window.addEventListener('pagehide',()=>stop());
    reduced.addEventListener?.('change',()=>{if(reduced.matches)pauseIfPlaying('减少动效偏好，已暂停。');});
    chooseScenario(cfg.guideScenario,'初始状态。先预测，再逐步观察。');
    playerStates.set(root,state);
    root.dataset.ready='true';
    return state;
  }

  function initNavigation() {
    const html=document.documentElement, shell=$(document,'[data-shell]'), toc=$(document,'#lesson-toc');
    const topbar=$(document,'.topbar'), aside=$(shell,'.toc'), toggle=$(topbar,'[data-toc-toggle]');
    const wide=window.matchMedia('(min-width: 75rem)');
    const targets=all(toc,'nav a[href^="#"]').map(a=>({a,node:document.getElementById(a.hash.slice(1))})).filter(x=>x.node);
    const byId=new Map(targets.map(t=>[t.node.id,t]));
    let sticky=false, topHeight=0, readingLine=0, frame=0, selected=null, requested=null, interacting=false;
    let hashFrame=0;
    function visible(node) {
      return !node.closest('[hidden]') && !node.parentElement?.closest('details:not([open])') && node.getClientRects().length>0;
    }
    function revealCurrent(force=false) {
      if(!toc.open||!selected||(!force&&(interacting||aside.contains(document.activeElement))))return;
      const a=selected.a, r=a.getBoundingClientRect(), b=aside.getBoundingClientRect(), pad=6;
      // Move ONLY the scrollable directory, never use scrollIntoView on its links.
      if(aside.scrollHeight>aside.clientHeight+1){
        if(r.top<b.top+pad)aside.scrollTop+=r.top-b.top-pad;
        else if(r.bottom>b.bottom-pad)aside.scrollTop+=r.bottom-b.bottom+pad;
      }
    }
    function mark(target) {
      if(!target)return;
      if(selected!==target){
        selected=target;
        for(const {a,node} of targets){
          if(node===target.node)a.setAttribute('aria-current','location');else a.removeAttribute('aria-current');
        }
      }
      revealCurrent();
    }
    function measure() {
      const h=Math.ceil(topbar.getBoundingClientRect().height);
      // Preserve reading space on very short displays or exceptionally large type.
      sticky=innerHeight-h>=240&&h<=innerHeight*.4;
      topHeight=sticky?h:0;
      html.dataset.navSticky=String(sticky);
      html.style.setProperty('--topbar-height',topHeight+'px');
      readingLine=topHeight+parseFloat(getComputedStyle(html).fontSize);
    }
    function markScroll() {
      const candidates=targets.filter(t=>visible(t.node));
      if(!candidates.length)return;
      if(requested&&Math.abs(scrollY-requested.y)<=2&&visible(requested.target.node)){
        mark(requested.target);return;
      }
      requested=null;
      let current=candidates[0];
      for(const t of candidates){
        if(t.node.getBoundingClientRect().top<=readingLine+2)current=t;
        else break;
      }
      // At the very end, short final sections may never cross the reading line.
      if(scrollY+innerHeight>=document.documentElement.scrollHeight-2){
        const last=candidates[candidates.length-1];
        if(last.node.getBoundingClientRect().top<innerHeight)current=last;
      }
      mark(current);
    }
    function schedule(){
      if(!frame)frame=requestAnimationFrame(()=>{frame=0;measure();markScroll();});
    }
    function resize(){
      const node=hashTarget(),section=node?.closest('.lesson-section');
      const target=section&&byId.get(section.dataset.navParent||section.id);
      // Re-anchor only while the reader is still at the explicit hash. A stale
      // hash after ordinary scrolling must never pull the document back.
      if(node&&target&&requested?.target===target)followHistory();
      else schedule();
    }
    function sync() {
      shell.classList.toggle('toc-open',toc.open);
      toggle.setAttribute('aria-expanded',String(toc.open));
      // Desktop uses the visible native summary; the header provides recovery
      // when collapsed. Move keyboard focus before hiding the recovery control.
      const hideToggle=wide.matches&&toc.open;
      if(hideToggle&&document.activeElement===toggle)$(toc,'summary').focus({preventScroll:true});
      toggle.hidden=hideToggle;
      if(!toc.open&&aside.contains(document.activeElement))toggle.focus({preventScroll:true});
      if(toc.open){measure();revealCurrent(true);}
      schedule();
    }
    function setOpen(open) {
      const hadFocus=aside.contains(document.activeElement);
      toc.open=open;sync();
      if(!open&&hadFocus)toggle.focus({preventScroll:true});
    }
    function openTarget(node) {
      // An explicit same-file link can disclose a closed ancestor. This is
      // navigation only: it does not alter the experiment or reveal answers.
      const parents=[];
      for(let p=node.parentElement;p;p=p.parentElement)if(p.tagName==='DETAILS')parents.unshift(p);
      for(const d of parents)d.open=true;
      if(node.tagName==='DETAILS')node.open=true;
    }
    function focusTarget(node) {
      const dest=node.tagName==='DETAILS'?$(node,':scope > summary'):
        (node.matches('.lesson-section')?$(node,'h2')||node:node);
      if(!dest.matches('summary, a, button, input, select, textarea, [tabindex]'))dest.tabIndex=-1;
      dest.focus({preventScroll:true});
    }
    function go(node,{focus=false,record=false}={}) {
      if(!node)return;
      openTarget(node);
      if(!wide.matches&&toc.open)setOpen(false);
      measure();
      const section=node.closest('.lesson-section');
      // A legacy deep link selects its owning primary section, not a new menu item.
      const target=section&&byId.get(section.dataset.navParent||section.id);
      if(record&&location.hash!=='#'+node.id){
        // Native same-document history semantics, including offline file://.
        // Do not add entries while scrolling. Fallback if a browser restricts file history.
        try{history.pushState(null,'','#'+encodeURIComponent(node.id));}
        catch{location.hash=encodeURIComponent(node.id);}
      }
      node.scrollIntoView({block:'start',behavior:'auto'});
      if(focus)focusTarget(node);
      if(target){requested={target,y:scrollY};mark(target);}
      else {requested=null;markScroll();}
      schedule();
    }
    function hashTarget(){
      try{return document.getElementById(decodeURIComponent(location.hash.slice(1)));}catch{return null;}
    }
    function followHistory(){
      if(hashFrame)cancelAnimationFrame(hashFrame);
      // Wait for native fragment/history scroll restoration and layout to settle.
      hashFrame=requestAnimationFrame(()=>{hashFrame=requestAnimationFrame(()=>{
        hashFrame=0;
        const node=hashTarget();
        if(node&&node.id!=='main-content')go(node);
        else schedule();
      });});
    }
    function navigationClick(e) {
      if(e.defaultPrevented||e.button!==0||e.metaKey||e.ctrlKey||e.shiftKey||e.altKey)return;
      const a=e.currentTarget;
      const node=document.getElementById(a.dataset.openDetails||a.hash.slice(1));
      if(!node)return;
      e.preventDefault();go(node,{focus:true,record:true});
    }
    toc.open=wide.matches;
    html.dataset.navReady='true';
    measure();sync();
    toc.addEventListener('toggle',sync);
    $(toc,'summary').addEventListener('click',e=>{e.preventDefault();setOpen(!toc.open);});
    // Pointer focus on the sticky control must not ask the page to scroll.
    toggle.addEventListener('pointerdown',e=>{if(e.button===0){e.preventDefault();toggle.focus({preventScroll:true});}});
    toggle.addEventListener('click',()=>{
      setOpen(!toc.open);
      if(toc.open&&!sticky&&!wide.matches){
        toc.scrollIntoView({block:'start',behavior:'auto'});
        $(toc,'summary').focus({preventScroll:true});
      }
    });
    wide.addEventListener?.('change',()=>{setOpen(wide.matches);schedule();});
    aside.addEventListener('pointerenter',()=>{interacting=true;});
    aside.addEventListener('pointerleave',()=>{interacting=false;revealCurrent();});
    aside.addEventListener('focusout',()=>requestAnimationFrame(()=>revealCurrent()));
    document.addEventListener('keydown',e=>{
      if(e.key==='Escape'&&!wide.matches&&toc.open){
        e.preventDefault();setOpen(false);toggle.focus({preventScroll:true});
      }
    });
    document.addEventListener('pointerdown',e=>{
      if(!wide.matches&&toc.open&&sticky&&!aside.contains(e.target)&&!toggle.contains(e.target))setOpen(false);
    });
    document.addEventListener('focusin',e=>{
      if(!wide.matches&&toc.open&&sticky&&!aside.contains(e.target)&&!topbar.contains(e.target))setOpen(false);
      if(sticky&&!topbar.contains(e.target)&&!aside.contains(e.target)&&!e.target.matches('.skip-link')){
        const r=e.target.getBoundingClientRect();
        if(r.top<topHeight&&r.bottom>0)e.target.scrollIntoView({block:'start',behavior:'auto'});
      }
    });
    for(const a of new Set([...targets.map(t=>t.a),...all(topbar,'a[href^="#"]'),...all(document,'a[data-open-details]')]))a.addEventListener('click',navigationClick);
    window.addEventListener('scroll',schedule,{passive:true});
    window.addEventListener('resize',resize,{passive:true});
    window.addEventListener('hashchange',followHistory);
    window.addEventListener('popstate',followHistory);
    document.addEventListener('toggle',e=>{if(!toc.contains(e.target))schedule();},true);
    if(typeof ResizeObserver==='function'){
      const observer=new ResizeObserver(schedule);
      observer.observe(topbar);observer.observe($(shell,'main'));
    }
    markScroll();
    // Init runs before the player is rendered; the load/RAF pass aligns a deep link against final layout.
    if(location.hash){
      if(document.readyState==='complete')followHistory();
      else window.addEventListener('load',followHistory,{once:true});
    }
  }
  function initReflection(root){
    const player=document.getElementById(root.dataset.reflectionPlayer);
    const state=player&&playerStates.get(player);
    const status=$(root,'[data-export-status]');
    const button=$(root,'[data-export-review]');
    if(!state||typeof state.model.reviewText!=='function'){button.disabled=true;status.textContent='暂无可导出的模型记录。';return;}
    button.addEventListener('click',()=>{
      try{
        const data={...state.review(),checks:all(root,'[data-reflection-check]').map(c=>({text:c.value,checked:c.checked})),note:$(root,'[data-reflection-note]').value,run:$(root,'[data-reflection-run]').value};
        const blob=new Blob([state.model.reviewText(data)],{type:'text/markdown;charset=utf-8'});
        const url=URL.createObjectURL(blob),a=element('a');
        a.href=url;a.download=root.dataset.reflectionFilename;document.body.append(a);a.click();a.remove();
        setTimeout(()=>URL.revokeObjectURL(url),1000);
        status.textContent='已发起复习卡下载（仅 L1 与个人笔记，运行引用非认证）。';
      }catch(e){status.textContent='无法导出：'+e.message;console.error(e);}
    });
  }

  let initialized=false;
  function init() {
    if(initialized)return;
    initialized=true;
    initNavigation();
    for(const root of all(document,'[data-workbench]')){
      try {initPlayer(root);}catch(e){
        root.dataset.ready='error';$(root,'[data-player-status]').textContent='交互不可用：'+e.message;
        for(const c of all(root,'button,select,input,textarea'))c.disabled=true;
        console.error(e);
      }
    }
    for(const root of all(document,'[data-reflection]'))initReflection(root);
    document.documentElement.dataset.lessonReady='true';
  }
  window.MBILesson=Object.freeze({register,init});
})();
