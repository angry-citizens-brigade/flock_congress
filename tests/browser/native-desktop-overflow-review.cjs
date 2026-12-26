const {spawn}=require('node:child_process'),fs=require('node:fs/promises'),{join}=require('node:path'),{tmpdir}=require('node:os'),assert=require('node:assert/strict');
const base=process.env.FLOCK_NATIVE_REVIEW_URL||'http://127.0.0.1:8873';

const sleep=ms=>new Promise(r=>setTimeout(r,ms));
async function until(fn,label,ms=12000){let end=Date.now()+ms;while(Date.now()<end){try{let a=await fn();if(a)return a}catch{}await sleep(100)}throw Error(label)}
async function run(width,height){
 const path=await fs.mkdtemp(join(tmpdir(),'flock-dec23-smoke-'));
 const browser=spawn('/Applications/Google Chrome.app/Contents/MacOS/Google Chrome',['--headless','--disable-gpu','--no-first-run','--remote-debugging-port=0','--user-data-dir='+path,'about:blank'],{stdio:'ignore'});
 let ws;
 try{
  const port=await until(async()=>Number((await fs.readFile(join(path,'DevToolsActivePort'),'utf8')).split('\n')[0]),'headless startup');
  const targets=await(await fetch('http://127.0.0.1:'+port+'/json/list')).json();
  ws=new WebSocket(targets.find(t=>t.type==='page').webSocketDebuggerUrl);
  await new Promise((r,j)=>{ws.onopen=r;ws.onerror=j});
  let seq=0;const pending=new Map();
  ws.onmessage=e=>{const v=JSON.parse(e.data);if(!pending.has(v.id))return;const [a,b]=pending.get(v.id);pending.delete(v.id);v.error?b(Error(v.error.message)):a(v.result)};
  const call=(method,params={})=>new Promise((a,b)=>{const id=++seq;pending.set(id,[a,b]);ws.send(JSON.stringify({id,method,params}))});
  const ev=async expression=>{const r=await call('Runtime.evaluate',{expression,returnByValue:true,awaitPromise:true});if(r.exceptionDetails)throw Error(r.exceptionDetails.exception?.description??r.exceptionDetails.text);return r.result.value};
  await call('Emulation.setDeviceMetricsOverride',{width,height,deviceScaleFactor:width<500?3:1,mobile:width<500});
  if(width<500)await call('Emulation.setTouchEmulationEnabled',{enabled:true,maxTouchPoints:1});
  await call('Network.enable');await call('Network.setCacheDisabled',{cacheDisabled:true});
  const q=s=>'document.querySelector('+JSON.stringify(s)+')';
  const click=async selector=>{
    const point=await ev('(()=>{const e='+q(selector)+';if(!e||e.hidden)return null;e.scrollIntoView({block:"center",inline:"nearest"});const r=e.getBoundingClientRect();return {x:r.x+r.width/2,y:r.y+r.height/2};})()');assert(point,'visible '+selector);
    await call('Input.dispatchMouseEvent',{type:'mousePressed',button:'left',clickCount:1,...point});await call('Input.dispatchMouseEvent',{type:'mouseReleased',button:'left',clickCount:1,...point});
  };
  const shot=async label=>{let r=await call('Page.captureScreenshot',{format:'png'});await fs.writeFile('/tmp/flock-v2-native-review'+'-'+width+'-'+label+'.png',Buffer.from(r.data,'base64'))};


  await call('Page.navigate',{url:base+'/?replay=senate-ndaa-cloture-failed-dec20'});
  const target='.custody-canvas button[data-event="senate-ndaa-cloture-failed-dec20"][data-v2-story]';
  const overlay='.v2-expanded-badge[data-expanded-event="senate-ndaa-cloture-failed-dec20"]';
  await until(()=>ev('!!'+q(target)),'Dec. 20 cloture badge loaded');
  await sleep(650);
  // Position the right-side badge so that the expansion cannot fit.
  const point=await ev(`(()=>{const b=document.querySelector('${target}'),board=document.querySelector('#custody-scroll');b.scrollIntoView({block:'center',inline:'nearest'});const r=b.getBoundingClientRect();board.scrollLeft=Math.max(0,Math.min(board.scrollWidth-board.clientWidth,board.scrollLeft+r.left-(innerWidth-145)));const a=b.getBoundingClientRect(),v=board.getBoundingClientRect();const left=Math.max(v.left,a.left,0),right=Math.min(v.right,a.right,innerWidth);return {x:(left+right)/2,y:(a.top+a.bottom)/2,left:a.left,right:a.right}})()`);
  console.log('edge target',point);
  await call('Input.dispatchMouseEvent',{type:'mouseMoved',x:point.x,y:point.y});
  await until(()=>ev('!!'+q(overlay)),'expanded Dec. 20 badge');
  const geometry=()=>ev(`(()=>{const b=document.querySelector('${target}'),o=document.querySelector('${overlay}'),a=b.getBoundingClientRect(),r=o.getBoundingClientRect(),board=document.querySelector('#custody-scroll'),v=board.getBoundingClientRect();return {x:a.left,y:a.top,overlayX:r.left,overlayBottom:r.bottom,overlayRight:r.right,width:r.width,scrollWidth:board.scrollWidth,clientWidth:board.clientWidth,scrollX:board.scrollLeft,pageWidth:document.documentElement.scrollWidth,innerWidth,boardRight:v.right,boardLeft:v.left,carWidth:b.offsetWidth,carLeft:b.offsetLeft,parent:o.parentElement.id}})()`);
  const initial=await geometry();console.log(initial);
  assert(Math.abs(initial.x-initial.overlayX)<1&&Math.abs(initial.y-initial.overlayBottom)<1,'bottom-left meets compact top-left');
  assert(initial.overlayRight>initial.boardRight&&initial.scrollWidth>initial.clientWidth,'preview creates real horizontal board overflow');
  assert.equal(initial.parent,'custody-scroll');assert(initial.pageWidth<=initial.innerWidth+1,'outer page does not widen');
  assert(await ev(`(()=>{const board=document.querySelector('#custody-scroll'),o=document.querySelector('${overlay}'),r=o.getBoundingClientRect(),v=board.getBoundingClientRect();return !o.contains(document.elementFromPoint(Math.min(innerWidth-1,v.right+2),r.bottom-15))})()`),'right boundary clips preview hit testing');
  // Move up into the card before scrolling; the original train stays put.
  const inside=await ev(`(()=>{const r=document.querySelector('${overlay}').getBoundingClientRect();return {x:Math.max(r.left+10,Math.min(innerWidth-10,r.right-10)),y:Math.max(10,r.bottom-15)}})()`);
  await call('Input.dispatchMouseEvent',{type:'mouseMoved',...inside});
  await ev(`(()=>{const board=document.querySelector('#custody-scroll'),o=document.querySelector('${overlay}'),r=o.getBoundingClientRect(),v=board.getBoundingClientRect();board.scrollLeft+=r.right-v.right+18})()`);
  await sleep(150);
  const after=await geometry();console.log(after);
  assert(after.scrollX>initial.scrollX&&after.overlayRight<=after.boardRight+1,'reader can scroll the entire expanded badge into view inside the board');
  assert(Math.abs(after.x-after.overlayX)<1&&Math.abs(after.y-after.overlayBottom)<1,'anchor follows board scrolling');
  assert.equal(after.carWidth,initial.carWidth);assert.equal(after.carLeft,initial.carLeft);
  await shot('desktop-scrollable-overflow');
  const close=overlay+' .v2-expanded-close';
  assert(await ev(`(()=>{const c=document.querySelector('${close}'),o=document.querySelector('${overlay}'),a=c.getBoundingClientRect(),b=o.getBoundingClientRect();return a.width>=44&&a.height>=44&&a.right<=b.right&&a.right>b.right-4&&a.top>=b.top&&a.top<b.top+4})()`),'desktop close X is in the upper-right corner');
  assert(await ev(`(()=>{const c=document.querySelector('${close}'),g=c.querySelector('.v2-expanded-close-glyph').getBoundingClientRect(),b=document.querySelector('${overlay}').getBoundingClientRect();return b.right-(g.left+g.right)/2<17&&(g.top+g.bottom)/2-b.top<17&&c.getBoundingClientRect().width>=44})()`),'desktop close glyph sits tight to the right/top edges with a 44px target');
  await click(close);await until(()=>ev('!'+q(overlay)),'desktop X dismisses');
  assert(await ev("!document.querySelector('#evidence-dialog').open"),'desktop X never opens inspector');

  const early='.custody-canvas button[data-event="fia-house-introduced"].bill';
  const earlyOverlay='.v2-expanded-badge[data-expanded-event="fia-house-introduced"]';
  const leftPoint=await ev(`(()=>{const b=document.querySelector('${early}'),board=document.querySelector('#custody-scroll');b.scrollIntoView({block:'center',inline:'nearest'});const r=b.getBoundingClientRect(),v=board.getBoundingClientRect();board.scrollLeft+=r.left-v.left+r.width/2;const a=b.getBoundingClientRect();return {x:(v.left+a.right)/2,y:(a.top+a.bottom)/2,anchor:a.left,edge:v.left}})()`);
  assert(leftPoint.anchor<leftPoint.edge,'compact origin is partly under left edge');
  await call('Input.dispatchMouseEvent',{type:'mouseMoved',x:leftPoint.x,y:leftPoint.y});
  await until(()=>ev('!!'+q(earlyOverlay)),'left-clipped origin expands');
  assert(await ev(`(()=>{const o=document.querySelector('${earlyOverlay}'),b=document.querySelector('${early}'),v=document.querySelector('#custody-scroll').getBoundingClientRect(),r=o.getBoundingClientRect();return Math.abs(r.left-b.getBoundingClientRect().left)<1&&r.left<v.left&&!o.contains(document.elementFromPoint(v.left-2,r.bottom-10))})()`),'left boundary clips preview painting and hit region while preserving exact anchor');
  await shot('desktop-left-clipped');
  console.log('PASS desktop scrollable overflow, both edges');
 }finally{if(ws)ws.close();browser.kill();await sleep(250);await fs.rm(path,{recursive:true,force:true}).catch(()=>{})}
}
run(1000,800).catch(e=>{console.error(e.stack);process.exitCode=1});
