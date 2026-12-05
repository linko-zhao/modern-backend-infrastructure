// Standalone domain logic for the template smoke fixture.
// Deliberately NOT the 02A model or a claim about real infrastructure.
(() => {
  'use strict';
  function buildDemo({params}) {
    const total=Number(params.arrivals),slots=Number(params.slots);
    if(![2,4,6].includes(total)||![1,2].includes(slots))throw Error('Unsupported demo parameters');
    let arrived=0,active=0,waiting=0,completed=0,rejected=0,peakWait=0,t=0;
    const steps=[];
    function add(title,description,state,observation) {
      steps.push({title,description,state,observation,modelTime:'合成步 '+t++,
        active,waiting,completed,rejected,peakWait,
        metrics:[
          {label:'已到达',value:arrived,unit:'条'},{label:'运行中',value:active,unit:'条'},
          {label:'等待',value:waiting,unit:'条'},{label:'已完成',value:completed,unit:'条'},
          {label:'拒绝',value:rejected,unit:'条'},{label:'峰值等待',value:peakWait,unit:'条'}
        ]});
    }
    add('等待开始','先预测，再注入请求。','unknown','尚未到达任何请求。');
    arrived=total;active=Math.min(slots,total);waiting=Math.min(total-active,2);rejected=total-active-waiting;peakWait=waiting;
    add('请求到达','先分配槽位，剩余请求进入有界队列，超出队列上限即拒绝。',rejected?'error':waiting?'wait':'running','同时比较运行中、等待与拒绝的计数。');
    while(active){
      completed+=active;active=Math.min(waiting,slots);waiting-=active;
      add(active?'释放槽并接纳等待请求':'结算完成',active?'完成当前执行后继续分配。':'全部接纳请求已完成，拒绝结果单独保留。',active?'running':rejected?'error':'success',active?'槽位已重新分配。':'核对守恒并保存本轮对照。');
    }
    return steps;
  }
  function render(host,s) {
    const list=document.createElement('ol');list.className='flow';
    for(const [name,count,status] of [['执行槽',s.active,s.active?'active':'idle'],['等待队列',s.waiting,s.waiting?'wait':'idle'],['已完成',s.completed,'idle']]){
      const item=document.createElement('li');item.dataset.status=status;
      const label=document.createElement('strong');label.textContent=name;
      const value=document.createElement('p');value.textContent=count+' 条';
      item.append(label,value);list.append(item);
    }
    host.append(list);
  }
  function judge(prediction,s) {
    const expected=s.peakWait>0?'会等待':'不会等待';
    return (prediction?prediction===expected?'预测与模型一致。':'预测与模型不同。':'未填写预测。')+
      ' 本轮'+expected+'；峰值等待 '+s.peakWait+' 条。这仅是教学模型。';
  }
  window.MBILesson.register('queue-demo',{build:buildDemo,render,judge});
})();
