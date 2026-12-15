const {chromium} = require(process.env.MBI_PLAYWRIGHT_MODULE);
const fs=require('node:fs'), path=require('node:path'),{pathToFileURL}=require('node:url');
(async()=>{
 const options={executablePath:process.env.MBI_BROWSER_EXECUTABLE,headless:true};
 const browser=await chromium.launch(options);
 try{
 const info={date:new Date().toISOString(),node:process.version,playwright:require(process.env.MBI_PLAYWRIGHT_MODULE+'/package.json').version,version:browser.version(),options};
 console.log(info);
 fs.writeFileSync('env.json',JSON.stringify(info,null,2));
 for (const [id,file] of [['S6','S6/preview.html'],['old','old/01A.html']]){
 for (const [width,height,javaScriptEnabled] of [[320,800,false],[390,844,false],[1440,900,false],[320,640,false],[320,800,true]]){
 const mode=id+'-'+width+'x'+height+'-'+(javaScriptEnabled?'js':'off');
 const config={viewport:{width,height},offline:true,javaScriptEnabled,deviceScaleFactor:1};
 const ctx=await browser.newContext(config);
 const p=await ctx.newPage(),requests=[],errors=[],steps=[];
 p.on('request',r=>requests.push(r.url()));p.on('pageerror',e=>errors.push(e.message));
 await p.goto(pathToFileURL(path.resolve(file)).href);
 for(const [step,key] of [['start',null],['skip','Tab'],['shortcut','Tab'],['entered','Enter'],['reverse','Shift+Tab'],['space','Space']]){
 if(key)await p.keyboard.press(key);
 await p.waitForTimeout(['entered','reverse','space'].includes(step)?400:75);
 const obs=await p.evaluate(()=>{
 const h=document.querySelector('header'), f=document.activeElement,s=document.querySelector('[data-handout] > summary'),t=document.getElementById('本课讲义');
 const b=s.getBoundingClientRect(),hb=h.getBoundingClientRect(),sty=getComputedStyle(s);
 const d=(e)=>e?.nodeName+'.'+e?.className;
 const hits=[];
 for(const dx of [.01,.5,.99])for(const dy of [.01,.5,.99]){
 const x=b.x+dx*b.width,y=b.y+dy*b.height,hit=document.elementFromPoint(x,y);
 hits.push({x,y,top:d(hit),header:h.contains(hit)});
 }
 return {url:decodeURI(location.href),online:navigator.onLine,jsDisabled:matchMedia('(scripting: none)').matches,noscript:document.querySelector('noscript p')?.textContent,scrollY,innerHeight,innerWidth,active:d(f),name:f===document.body?null:f.textContent.slice(0,50),activeRect:f.getBoundingClientRect().toJSON(),focus:s===f,visiblePseudo:s.matches(':focus-visible'),open:s.parentElement.open,header:hb.toJSON(),headerPos:getComputedStyle(h).position,summary:b.toJSON(),outline:sty.outline,outlineOffset:sty.outlineOffset,margin:sty.scrollMarginBlockStart,target:t.getBoundingClientRect().toJSON(),targetMargin:getComputedStyle(t).scrollMarginBlockStart,hits};
 });
 const shot=mode+'-'+step+'.png';await p.screenshot({path:shot});
 steps.push({step,key,shot,...obs});
 console.log(mode,step,obs.active,obs.name,obs.open,obs.header.bottom,obs.summary.y,obs.summary.bottom,obs.hits.filter(h=>h.header).length,obs.visiblePseudo);
 }
 fs.writeFileSync(mode+'.json',JSON.stringify({config,requests,errors,steps},null,2));await ctx.close();
 }
 }
 }finally{await browser.close();}
})().catch(e=>{console.error(e);process.exitCode=1});
