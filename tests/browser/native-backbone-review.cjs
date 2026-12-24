const {spawn}=require('node:child_process'),fs=require('node:fs/promises'),{join}=require('node:path'),{tmpdir}=require('node:os'),assert=require('node:assert/strict');
const base='http://127.0.0.1:8873';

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
  await call('Page.navigate',{url:base+'/?qa='+Date.now()});
  await until(()=>ev("!!document.querySelector('.custody-canvas .custody-card')"),'board load');
  assert(await ev("!document.querySelector('#local-review-switch,#review-open-v1,#review-open-v2,#local-v2-root')"),'one native interface');
  assert(await ev("JSON.parse(document.querySelector('#evidence').textContent).backbone.recordCount===1147"),'compiled v2 source coverage');
  const picker=width<500?'#replay-mobile-date':'#forecast-select';
  const choose=async text=>{assert(await ev('(()=>{const p='+q(picker)+';const o=[...p.options].find(o=>o.textContent.includes('+JSON.stringify(text)+'));if(!o)return false;p.value=o.value;p.dispatchEvent(new Event("change",{bubbles:true}));return true})()'),'choose '+text)};
  const find=id=>'.custody-canvas button[data-event="'+id+'"]';
  await choose('House passed the Ukraine Support Act');
  await until(()=>ev("document.querySelector('.custody-canvas button[data-event=\"ukraine-house-passed\"]')?.textContent.includes('226 yes, 195 no')"),'Ukraine native canonical passage totals');
  await choose('H.R. 1520 referred to House Energy and Commerce');
  await until(()=>ev("document.querySelector('.custody-train.active[data-bill=organ]')?.closest('[data-custody-holder]')?.dataset.custodyHolder==='hc'"),'verified House referral reaches committee');
  await choose('Senate refers the memorial bill to Energy and Natural Resources');
  await until(()=>ev("document.querySelector('.custody-train.active[data-bill=s1353]')?.closest('[data-custody-holder]')?.dataset.custodyHolder==='sc'"),'verified Senate referral reaches committee');
  await choose('H.R. 1520 · Presented to the President');
  await until(()=>ev("document.querySelector('.custody-train.active[data-bill=organ]')?.closest('[data-custody-holder]')?.dataset.custodyHolder==='pr'"),'H.R. 1520 observed at president');
  assert(await ev('!!'+q(find('v2-hr1520-presented-dec11'))),'H.R. 1520 presentment evidence');
  await choose('President signs H.R. 1520 into law');
  await until(()=>ev("document.querySelector('.custody-train.active[data-bill=organ]')?.closest('[data-custody-holder]')?.dataset.custodyHolder==='law'"),'H.R. 1520 enacted');
  assert(await ev("document.querySelectorAll('.custody-canvas button[data-event=\"organ-stopgap-signed\"]').length===1"),'one enacted badge');
  assert(await ev("!Array.from(document.querySelectorAll('.custody-labels')).some(el=>el.textContent.includes('Speaker signed enrolled bill Dec. 11')||el.textContent.includes('Presented Dec. 11 · Time not listed'))"),'no fabricated inferred wire labels');
  await choose('H.R. 1520 · Presented to the President');
  await until(()=>ev("document.querySelector('.custody-train.active[data-bill=organ]')?.closest('[data-custody-holder]')?.dataset.custodyHolder==='pr'"),'rewind before enactment');
  await choose('Five additional written amendments');
  await until(()=>ev('!!'+q(find('v2-s1353-additional-amendments-dec18'))),'grouped amendment badge');
  assert(await ev("document.querySelectorAll('.custody-canvas button[data-event=\"v2-s1353-additional-amendments-dec18\"]').length===1"),'one editorial group, no repeated badges');
  await click('#replay-day-entity');
  await until(()=>ev("!document.querySelector('#replay-day-entity-list').hidden"),'group activity menu');
  await click('#replay-day-entity-list [data-activity="v2-s1353-additional-amendments-dec18"] .board-day-badge');
  await until(()=>ev("document.querySelector('#replay-day-entity-list').hidden"),'group centered');
  await sleep(650);
  await click(find('v2-s1353-additional-amendments-dec18'));await until(()=>ev("document.querySelector('#evidence-dialog').open"),'group evidence');
  assert(await ev("document.querySelector('#inspector').textContent.includes('not five votes')"),'submission is not a vote');
  await click('[data-close-evidence]');
  await choose('Senate agrees to House text on S. 1353');
  await until(()=>ev("document.querySelector('.custody-canvas button[data-event=\"fia-s1353-senate-concurred-dec20\"]')?.textContent.includes('73 yes, 25 no')"),'canonical concurrence totals in native badge');
  await choose('S. 1353 · Presented to the President');
  await until(()=>ev("document.querySelector('.custody-train.active[data-bill=s1353]')?.closest('[data-custody-holder]')?.dataset.custodyHolder==='pr'"),'observed president endpoint');
  assert(await ev('!!'+q(find('v2-s1353-presented-dec21'))),'native presentment badge');
  await click('#replay-day-entity');
  await until(()=>ev("!document.querySelector('#replay-day-entity-list').hidden"),'native day activity menu');
  await click('#replay-day-entity-list [data-activity="v2-s1353-presented-dec21"] .board-day-badge');
  await until(()=>ev("document.querySelector('#replay-day-entity-list').hidden"),'presentment centered from native activity');
  await sleep(600); await shot('native-presentment');
  await click(find('v2-s1353-presented-dec21'));await until(()=>ev("document.querySelector('#evidence-dialog').open"),'presentment evidence');
  assert(await ev("document.querySelector('#inspector').textContent.includes('delivery route') && !!document.querySelector('#inspector a[href*=CCAL-119hcal-2026-12-24]')"),'route unknown disclosed, primary source');
  await click('[data-close-evidence]');
  await choose('Congress publishes enrolled bill');
  await until(()=>ev("document.querySelector('.custody-train.active[data-bill=s1353]')?.closest('[data-custody-holder]')?.dataset.custodyHolder==='pr'"),'publication never moves back');
  assert(await ev("document.querySelector('#backbone-history a').href==='https://github.com/angry-citizens-brigade/git_congress' && document.querySelectorAll('#backbone-history li').length===69"),'full archive link and all gaps accessible');
  await click('.dated-records-row details.records summary');
  await until(()=>ev("document.querySelector('.dated-records-row details.records').open"),'dated records opens');
  await shot('native-history');
  console.log('PASS '+width+'x'+height+' '+base)
 }finally{if(ws)ws.close();browser.kill();await sleep(250);await fs.rm(path,{recursive:true,force:true}).catch(()=>{})}
}
(async()=>{await run(1440,900);await run(375,667);})().catch(e=>{console.error(e.stack);process.exitCode=1});
