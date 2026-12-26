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
  await call('Page.navigate',{url:base+'/?qa='+Date.now()});
  await until(()=>ev("!!document.querySelector('.custody-canvas .custody-card')"),'board load');
  assert(await ev("(()=>{const d=JSON.parse(document.querySelector('#evidence').textContent),e=d.events;const p=e.find(x=>x.id==='house-passed'),l=e.find(x=>x.id==='luna-floor-319'),r=e.find(x=>x.id==='senate-received-house');return d.backbone.pendingSourceRows.length===4&&p.backboneRoll.verifiedPositionCount===431&&p.backboneRelatedRolls[0].id==='119:house:2:277'&&!r.backboneObservation.routeVerified&&l.means.includes('No separate named vote')})()"),'H.R.8800 source inventory and static receipt');
  assert(await ev("!document.querySelector('#local-review-switch,#review-open-v1,#review-open-v2,#local-v2-root')"),'one native interface');
  assert(await ev("JSON.parse(document.querySelector('#evidence').textContent).backbone.recordCount===1396"),'compiled v2 source coverage');
  assert(await ev("(()=>{const r=JSON.parse(document.querySelector('#evidence').textContent).events.find(e=>e.id==='senate-2913-cloture-failed');return r.backboneRoll.verifiedPositionCount===100 && r.recordedVote.sourceLabel.includes('100 positions') && r.sources.some(x=>x[1].includes('PgS6089-2'))})()"),'canonical full roll 300 identity coverage and direct evidence links');
  assert(await ev("(()=>{const d=JSON.parse(document.querySelector('#evidence').textContent);const e=d.events.find(e=>e.id==='ukraine-house-passed');return d.backbone.classifiedCount===1396 && e.backboneEvidence.some(r=>r.method_id===55 && r.custody.effect==='none') && e.means.includes('without a separate vote') && e.sources.some(x=>x[1].includes('PgH3879'))})()"),'automatic previous question grouped with existing passage, not new vote');
  assert(await ev("(()=>{const e=JSON.parse(document.querySelector('#evidence').textContent).events;const s=e.find(x=>x.id==='senate-2913-cloture-failed'),h=e.find(x=>x.id==='ukraine-discharge-vote'),f=e.find(x=>x.id==='senate-procedure');return s.means.includes('changed his vote to no') && s.backboneEvidence.some(r=>r.method_id===294) && s.sources.some(x=>x[1].includes('PgS6090.htm')) && h.means.includes('superseded that preliminary opinion') && [997,998,999].every(id=>h.backboneEvidence.some(r=>r.method_id===id)) && e.find(x=>x.id==='fia-s1353-enrolled-dec22').backboneEvidence[0].method_id===1000 && f.means.includes('17 signers')})()"),'Ukraine source-backed floor detail on same native badges');
  assert(await ev("(()=>{const d=JSON.parse(document.querySelector('#evidence').textContent),e=d.events;const n=e.find(x=>x.id==='ndaa-11244-suspension-failed-dec16'),r=e.find(x=>x.id==='ndaa-11244-rule-rejected'),f=e.find(x=>x.id==='ndaa-11244-house-referral');return d.backbone.gapCount===84 && n.backboneRoll.verifiedPositionCount===432 && n.backboneRoll.yea===205 && r.backboneRelatedRolls.length===2 && r.backboneRelatedRolls[1].id==='119:house:2:350' && !f.backboneObservation.routeVerified && n.v2MethodStories[0].text.includes('H.R. 11244')})()"),'NDAA five floor rosters grouped in canonical native badges; static referrals');
  // Check every visible record face, not just the new atlas story badges.
  // Numeric insert-count controls are not event labels.
  async function assertBadgeDates(context){
    const result=await ev(`(()=>{
      const data=JSON.parse(document.querySelector('#evidence').textContent);
      const records=new Map([...data.events,...data.next].map(e=>[e.id,e]));
      const months=['Jan.','Feb.','Mar.','Apr.','May.','Jun.','Jul.','Aug.','Sep.','Oct.','Nov.','Dec.'];
      const badges=[...document.querySelectorAll('.custody-canvas button.custody-mark[data-event],.custody-canvas button.custody-edge-label[data-event],.custody-canvas button.custody-edge-vote[data-event]')];
      const errors=[];
      for(const badge of badges){
        const event=records.get(badge.dataset.event);
        if(!event){errors.push('Missing record '+badge.dataset.event);continue;}
        const parts=event.date?.split('-');
        const year=new Intl.DateTimeFormat('en-US',{timeZone:'America/New_York',year:'numeric'}).format(new Date());
        const date=parts?months[Number(parts[1])-1]+' '+Number(parts[2])+(parts[0]===year?'':" '"+parts[0].slice(-2)):'Date unknown';
        const children=[...badge.childNodes];
        const face=children.find(n=>(n.nodeType===3&&n.textContent.trim())||
          n.matches?.('.custody-proposal-label,.v2-badge-viewport'));
        const text=face?.textContent.trim()??'';
        const metaphor=children.find(n=>n.matches?.('.replay-icon-face'));
        if(badge.getAttribute('title')!==''||badge.querySelector('[title]:not([title=""])'))
          errors.push(badge.dataset.event+': native tooltip can cover expansion');
        const reason=event.custodyWatchReason??event.watchReason;
        if(reason&&badge.hasAttribute('data-custody-watch')&&!badge.classList.contains('custody-scheduled')&&
           !badge.getAttribute('aria-description')?.includes(reason))
          errors.push(badge.dataset.event+': missing watch context');
        if(event.lane==='s1353'){
          const combined=event.date>='2026-12-16';
          if(combined&&!text.startsWith(date+' · FIA + Memorial · '))errors.push(event.id+': combined namespace missing');
          if(!combined&&text.includes('FIA + Memorial'))errors.push(event.id+': early memorial mislabeled');
        }
        if(!(text===date||text.startsWith(date+' · '))||
          (metaphor&&children.indexOf(metaphor)>children.indexOf(face))||
          text.startsWith(date+' · '+date+' · '))errors.push(badge.dataset.event+': '+text);
      }
      return {count:badges.length,errors};
    })()`);
    assert(result.count>0,'visible event badges '+context);
    assert.deepEqual(result.errors,[],'event date after metaphor '+context);
  }
  await assertBadgeDates('initial board');
  const picker=width<500?'#replay-mobile-date':'#forecast-select';
  const choose=async text=>{assert(await ev('(()=>{const p='+q(picker)+';const o=[...p.options].find(o=>o.textContent.includes('+JSON.stringify(text)+'));if(!o)return false;p.value=o.value;p.dispatchEvent(new Event("change",{bubbles:true}));return true})()'),'choose '+text)};
  const find=id=>'.custody-canvas button[data-event="'+id+'"]';
  assert(await ev("JSON.parse(document.querySelector('#evidence').textContent).backbone.methodBadgeCoverage.bound===107"),'107 exact stories, same 162 records');
  const cases=[
    ["Rep. Lee moves to fast-track S. 1353","fia-s1353-house-motion-dec16","Fast-track passage requested:","PgH7500"],
    ["submit S.Amdt. 6574", "senate-6574", "S.Amdt. 6574 · Written amendment submitted:", "BILLSTATUS-119s4784.xml"],
    ["submits S.Amdt. 6691", "senate-6691", "S.Amdt. 6691 · Written amendment submitted:", "BILLSTATUS-119s4784.xml"],
    ["Barrasso blocks Duckworth", "organ-iran-cutoff-consent-blocked", "Iran funding cutoff request; no vote", "PgS6350-4"],
    ["Senate agrees to H.Con.Res. 128", "organ-correction-senate-agreed", "H.Con.Res. 128 · Correction to final official copy directed:", "BILLSTATUS-119hconres128.xml"],
    ["House receives Senate notice of agreement", "fia-s1353-house-notice-dec21", "The House received notice that the Senate had agreed to its amendment.", "CREC-2026-12-21.pdf"],
    ['House committee votes 46–1','organ-house-markup','Committee report authorized:', 'CRPT-119-IF00-Vote016'],
    ['Senate Intelligence Committee votes 14–3','intel-bill-committee-vote','Committee ordered measure reported:', 'CRPT-119srpt133'],
    ['filed to limit debate on taking up S. 4784','senate-ndaa-cloture-filed','taking up the bill; 17 signers','PgS3192-5'],
    ['Senate agrees to reconsider earlier failed cloture vote','senate-ndaa-reconsider-agreed-dec20','cloture was not yet invoked','CREC-2026-12-19.pdf'],
    ['Thune offers S.Amdt. 7121 to amend S.Amdt. 7120','fia-s1353-senate-amendment-7121-dec17','S.Amdt. 7121 · Amendment to a pending amendment offered','CREC-2026-12-16-senate.pdf'],
    ['submits warrant amendment','fia-s1353-senate-paul-filed-dec18','S.Amdt. 7137 · Written amendment submitted','CREC-2026-12-18.pdf'],
    ['Senate orders amendment to lie on the table','fia-s1353-senate-paul-lie-on-table-dec18','no vote','CREC-2026-12-18.pdf']
  ];
  for(const [name,id,phrase,source] of cases){
    await choose(name);
    const combined=id.startsWith('fia-s1353-');
    if(combined)assert(await ev(q(picker)+'.selectedOptions[0].textContent.includes("FIA + Memorial") && '+q(picker)+'.selectedOptions[0].dataset.actColor==="neutral"'),'combined dropdown '+id);
    const group=id==='fia-s1353-senate-amendment-7121-dec17';
    // Preserve the board's OR summary of alternative motions. Each member's
    // exact action story is available at its own dated inspector, not a
    // misleading replacement of the entire alternative group.
    const badge=find(id)+(group?'[data-custody-option-members]':'[data-v2-story]');
    await until(()=>ev('!!'+q(badge)),'story badge '+id);
    await until(()=>ev('!'+q(badge)+'.hasAttribute("data-custody-pop")'),'arrival settled '+id);
    await sleep(650);
    if(group)assert(await ev(q(badge)+'.textContent.includes("OR S.Amdt. 7120, 7121") && '+q(badge)+'.dataset.custodyOptionMembers.includes("fia-s1353-senate-amendment-7120-dec17")'),'original alternative group preserved');
    else assert(await ev(q(badge)+'.textContent.includes('+JSON.stringify(phrase)+')'),'real badge '+id);
    for(const enabled of [true,false]){
      const toggle='#board-text-sources';
      const was=await ev(q(toggle)+'.getAttribute("aria-pressed")==="true"');
      if(was!==enabled)await click(toggle);
      await until(()=>ev(q(toggle)+'.getAttribute("aria-pressed")===String('+enabled+')'),'source toggle '+id);
      assert(await ev('!!'+q(badge)),'procedure persists across source toggle '+id);
      await assertBadgeDates(id+' sources '+enabled);
    }
    const current=await ev(q(picker)+'.value');
    await click('#replay-prev');
    await until(()=>ev(q(picker)+'.value!=='+JSON.stringify(current)),'back from '+id);
    await click('#replay-next');
    await until(()=>ev(q(picker)+'.value==='+JSON.stringify(current)),'forward to '+id);
    await until(()=>ev('!!'+q(badge)+'&&!'+q(badge)+'.hasAttribute("data-custody-pop")'),'settled return '+id);
    await assertBadgeDates(id+' after rewind and return');
    await click("#replay-day-entity");
    await until(()=>ev("!document.querySelector('#replay-day-entity-list').hidden"),"activity menu "+id);
    const activity='#replay-day-entity-list [data-activity="'+id+'"] .board-day-badge';
    await click(activity);
    await until(()=>ev("document.querySelector('#replay-day-entity-list').hidden"),"centered "+id);
    await sleep(650);
    if(width<500){
      const point=await ev('(()=>{const b='+q(badge)+';const e=b.querySelector(".v2-badge-viewport")||b;e.scrollIntoView({block:"center",inline:"nearest"});const r=e.getBoundingClientRect();return {x:r.x+r.width/2,y:r.y+r.height/2};})()');
      await call('Input.dispatchTouchEvent',{type:'touchStart',touchPoints:[point]});
      await call('Input.dispatchTouchEvent',{type:'touchEnd',touchPoints:[]});
    }else await click(badge+' .v2-badge-viewport'); // click the visible clipping window, not the potentially wider child
    await until(()=>ev("document.querySelector('#evidence-dialog').open"),'inspector '+id);
    if(combined)assert(await ev("document.querySelector('#inspector .pane-act-tags .act-pill').textContent==='FIA + Memorial' && document.querySelector('#inspector .pane-act-tags .act-pill').dataset.actColor==='neutral'"),'combined evidence panel '+id);
    try {await until(()=>ev("(()=>{const n=document.querySelector('#inspector .v2-method-full-text')?.cloneNode(true);if(!n)return false;n.querySelectorAll('sup').forEach(x=>x.remove());return n.textContent.includes("+JSON.stringify(phrase)+")})()"),'exact inspector sentence '+id,3000)} catch(e){console.log("Inspector observed",await ev("document.querySelector('#inspector').textContent.slice(0,1000)"));throw e;}
    assert(await ev("Array.from(document.querySelectorAll('#inspector a')).some(e=>e.href.includes("+JSON.stringify(source)+"))"),'primary source link '+id);
    await click('[data-close-evidence]');
    console.log('Verified '+width+' '+id);
  }
  console.log('PASS '+width+'x'+height+' '+base)
 }finally{if(ws)ws.close();browser.kill();await sleep(250);await fs.rm(path,{recursive:true,force:true}).catch(()=>{})}
}
(async()=>{await run(1440,900);await run(375,667);})().catch(e=>{console.error(e.stack);process.exitCode=1});
