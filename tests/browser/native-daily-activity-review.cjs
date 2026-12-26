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

  await call('Page.enable');
  await call('Page.addScriptToEvaluateOnNewDocument',{source:`{const RealDate=Date;const clockOffset=RealDate.parse('2026-12-25T20:00:00Z')-RealDate.now();window.fixtureDateOffset=clockOffset;window.Date=class extends RealDate{constructor(...args){super(...(args.length?args:[RealDate.now()+window.fixtureDateOffset]));}static now(){return RealDate.now()+window.fixtureDateOffset;}};}`});
  await call('Page.navigate',{url:base+'/?replay=ndaa-rogers-recall-request-dec22'});
  await until(()=>ev("!!document.querySelector('.custody-canvas .custody-card')"),'board load');
  await sleep(500);
  const watched='[data-custody-watch][data-custody-policy-caution]';
  await until(()=>ev('!!'+q(watched)),'policy caution watch on map');
  const positions=()=>ev(`[...document.querySelectorAll('.custody-canvas [data-custody-watch]')].map(b=>({id:b.dataset.event,x:b.offsetLeft,y:b.offsetTop,w:b.offsetWidth,h:b.offsetHeight}))`);
  const before=await positions();
  await ev("document.querySelector('#board-watch-visible').click()");
  assert(await ev(`[...document.querySelectorAll('.custody-canvas [data-custody-watch]')].every(b=>{const a=getComputedStyle(b,'::after');return a.content.includes('👀')&&a.position==='absolute'&&a.right==='0px'&&a.top==='0px'&&!getComputedStyle(b,'::before').content.includes('👀')})`),'all eyes use the upper-right exterior, with no inline duplicate');
  assert.deepEqual(await positions(),before,'watch toggling never shifts badges or trains');
  await ev("document.querySelector('#board-watch-visible').click()");
  assert(await ev(`[...document.querySelectorAll('.custody-canvas [data-custody-watch]')].every(b=>getComputedStyle(b,'::after').content==='none')`),'watch filter hides all eyes');
  const menu='#replay-day-entity-list';
  await click('#replay-day-entity');
  await until(()=>ev("!document.querySelector('#replay-day-entity-list').hidden"),'activity open');
  const results=await ev(`(()=>{const q=s=>document.querySelector(s),rows=[...document.querySelectorAll('#replay-day-entity-list [data-activity]')];return {count:q('#replay-day-entity-count').textContent,rows:rows.map(r=>({id:r.dataset.activity,faces:[...r.querySelectorAll('.board-day-face')].map(b=>({width:parseFloat(getComputedStyle(b).borderTopWidth),style:getComputedStyle(b).borderTopStyle}))})),tick:[...document.querySelectorAll('#replay-ticks .replay-tick')].find(t=>t.querySelector('.replay-tick-label')?.textContent==='Dec 22')?.querySelector('.replay-event-count')?.textContent}})()`);
  console.log(width,results);
  assert.equal(results.count,'2','count actual daily events');
  assert.equal(results.tick,'2','rail agrees with menu');
  assert.deepEqual(results.rows.map(r=>r.id),['fia-s1353-enrolled-dec22','ndaa-rogers-recall-request-dec22']);
  // Dec. 21 presentment is independently verified; publication on Dec. 22
  // has one mark, not three copies of an inferred custody movement.
  assert.equal(results.rows[0].faces.length,1,'one verified publication mark');
  assert.equal(results.rows[1].faces.length,1,'one recall-request mark');
  assert(results.rows.flatMap(r=>r.faces).every(f=>f.width<=2),'no map-scale border in unscaled menu');
  assert(await ev("[...document.querySelectorAll('#replay-day-entity-list [data-activity] .board-day-badge')].every(b=>b.tagName==='BUTTON'&&b.dataset.entity&&b.getAttribute('aria-controls')==='custody-scroll')"),'both event badges remain individually navigable');
  await shot('daily-menu');
  await click('#replay-day-entity-close');
  await click('#replay-today');
  await until(()=>ev("document.querySelector('#replay-today').disabled"),'quiet Today replay disabled');
  const selected=await ev("document.querySelector('#forecast-select').value");
  assert(await ev("document.querySelector('#replay-today').title.includes('No recorded activity')"),'quiet day title explains disabled control');
  await ev("document.querySelector('#replay-today').click()");
  await sleep(500);
  assert.equal(await ev("document.querySelector('#forecast-select').value"),selected,'quiet day cannot start historical fallback');
  await shot('quiet-today');
  await ev(`{const RealDate=Date,offset=RealDate.parse('2026-12-22T21:00:00Z')-RealDate.now();window.Date=class extends RealDate{constructor(...args){super(...(args.length?args:[RealDate.now()+offset]))}static now(){return RealDate.now()+offset}};document.dispatchEvent(new Event('visibilitychange'));}`);
  if(await ev("document.querySelector('#replay-today').title.includes('Jump to today')"))await click('#replay-today');
  await until(()=>ev("!document.querySelector('#replay-today').disabled&&(document.querySelector('#replay-today').getAttribute('aria-label')??document.querySelector('#replay-today').textContent)==='Replay day'"),'recorded Today replay available');
  console.log('PASS '+width+'x'+height+' '+base);
 }finally{if(ws)ws.close();browser.kill();await sleep(250);await fs.rm(path,{recursive:true,force:true}).catch(()=>{})}
}
(async()=>{await run(1440,900);await run(375,667);await run(320,874);})().catch(e=>{console.error(e.stack);process.exitCode=1});
