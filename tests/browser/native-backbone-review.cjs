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
  await until(()=>ev("!!document.querySelector('#acb-red-alert-tray:not([hidden])')"),'red alert load');
  await until(()=>ev("document.querySelector('#acb-red-alert-tray').getBoundingClientRect().top>=-1"),'alert settled');
  await click('.acb-red-alert-close');
  assert(await ev("document.querySelector('#acb-red-alert-tray').hidden"),'alert dismissed before board checks');
  assert(await ev("(()=>{const d=JSON.parse(document.querySelector('#evidence').textContent),e=d.events;const p=e.find(x=>x.id==='house-passed'),l=e.find(x=>x.id==='luna-floor-319'),r=e.find(x=>x.id==='senate-received-house');return d.backbone.pendingSourceRows.length===4&&p.backboneRoll.verifiedPositionCount===431&&p.backboneRelatedRolls[0].id==='119:house:2:277'&&!r.backboneObservation.routeVerified&&l.means.includes('No separate named vote')})()"),'H.R.8800 source inventory and static receipt');
  assert(await ev("!document.querySelector('#local-review-switch,#review-open-v1,#review-open-v2,#local-v2-root')"),'one native interface');
  assert(await ev("JSON.parse(document.querySelector('#evidence').textContent).backbone.recordCount===1396"),'compiled v2 source coverage');
  assert(await ev("(()=>{const r=JSON.parse(document.querySelector('#evidence').textContent).events.find(e=>e.id==='senate-2913-cloture-failed');return r.backboneRoll.verifiedPositionCount===100 && r.recordedVote.sourceLabel.includes('100 positions') && r.sources.some(x=>x[1].includes('PgS6089-2'))})()"),'canonical full roll 300 identity coverage and direct evidence links');
  assert(await ev("(()=>{const d=JSON.parse(document.querySelector('#evidence').textContent);const e=d.events.find(e=>e.id==='ukraine-house-passed');return d.backbone.classifiedCount===1396 && e.backboneEvidence.some(r=>r.method_id===55 && r.custody.effect==='none') && e.means.includes('without a separate vote') && e.sources.some(x=>x[1].includes('PgH3879'))})()"),'automatic previous question grouped with existing passage, not new vote');
  assert(await ev("(()=>{const e=JSON.parse(document.querySelector('#evidence').textContent).events;const s=e.find(x=>x.id==='senate-2913-cloture-failed'),h=e.find(x=>x.id==='ukraine-discharge-vote'),f=e.find(x=>x.id==='senate-procedure');return s.means.includes('changed his vote to no') && s.backboneEvidence.some(r=>r.method_id===294) && s.sources.some(x=>x[1].includes('PgS6090.htm')) && h.means.includes('superseded that preliminary opinion') && [997,998,999].every(id=>h.backboneEvidence.some(r=>r.method_id===id)) && e.find(x=>x.id==='fia-s1353-enrolled-dec22').backboneEvidence[0].method_id===1000 && f.means.includes('17 signers')})()"),'Ukraine source-backed floor detail on same native badges');
  assert(await ev("(()=>{const d=JSON.parse(document.querySelector('#evidence').textContent),e=d.events;const n=e.find(x=>x.id==='ndaa-11244-suspension-failed-dec16'),r=e.find(x=>x.id==='ndaa-11244-rule-rejected'),f=e.find(x=>x.id==='ndaa-11244-house-referral');return d.backbone.gapCount===84 && n.backboneRoll.verifiedPositionCount===432 && n.backboneRoll.yea===205 && r.backboneRelatedRolls.length===2 && r.backboneRelatedRolls[1].id==='119:house:2:350' && !f.backboneObservation.routeVerified && n.v2MethodStories[0].text.includes('H.R. 11244')})()"),'NDAA five floor rosters grouped in canonical native badges; static referrals');
  // The expanded metaphor is prominent while the board car stays compact.
  if(width>=500){
    const frank='.custody-canvas button[data-event="ndaa-11244-published"]:has(.replay-icon-face[data-icon="frankenstein"])';
    await until(()=>ev('!!'+q(frank)),'Frank badge on current board');
    await sleep(650);
    const compact=await ev(q(frank)+'.offsetWidth');
    const point=await ev('(()=>{const b='+q(frank)+';b.scrollIntoView({block:"center",inline:"nearest"});const r=b.getBoundingClientRect();return {x:r.x+r.width/2,y:r.y+r.height/2}})()');
    await call('Input.dispatchMouseEvent',{type:'mouseMoved',...point});
    await until(()=>ev('!!document.querySelector(".v2-expanded-badge .replay-icon-face[data-icon=frankenstein]")'),'expanded Frank metaphor');
    assert(await ev('(()=>{const i=document.querySelector(".v2-expanded-badge .replay-icon-face[data-icon=frankenstein]");const r=i.getBoundingClientRect();return r.width>=42&&r.height>=42})()'),'Frank has the prominent 2.5em icon');
    assert.equal(await ev(q(frank)+'.offsetWidth'),compact,'Frank enlargement leaves compact car unchanged');
    await sleep(250);
    assert(await ev(`!!document.querySelector(".v2-expanded-badge .replay-icon-face[data-icon=frankenstein]")`),'Frank stays expanded while pointer rests');
    await shot('v2-frank-expanded');
    await call('Input.dispatchMouseEvent',{type:'mouseMoved',x:0,y:0});
  }
  const picker=width<500?'#replay-mobile-date':'#forecast-select';
  const choose=async text=>{assert(await ev('(()=>{const p='+q(picker)+';const o=[...p.options].find(o=>o.textContent.includes('+JSON.stringify(text)+'));if(!o)return false;p.value=o.value;p.dispatchEvent(new Event("change",{bubbles:true}));return true})()'),'choose '+text)};
  const find=id=>'.custody-canvas button[data-event="'+id+'"]';
  const observations=[
    ["Senate committee reports a separate intelligence bill","intel-bill","intel","sf","calendar 420"],
    ["House committee reports defense bill","senate-bill","senate","sf","calendar 436"],
    ["H.R. 1520 introduced in the House","organ-introduced","organ","hd","Rep. Cammack"],
    ["House takes up H.R. 1520 under suspension","organ-house-take-up","organ","hf","under suspension of the rules"],
    ["Senate discharges HELP and takes up H.R. 1520","organ-senate-take-up","organ","sf","took up the bill without objection"],
    ["Sen. Murkowski introduces the Second Division Memorial bill","memorial-s1353-introduced","s1353","sd","Sen. Murkowski"],
    ["Senate takes up the House-amended S. 1353 without objection","fia-s1353-senate-taken-up-dec17","s1353","sf","House amendment before the chamber"]
  ];
  for(const [label,id,bill,holder,phrase] of observations){
    await choose(label);
    const train='.custody-train.active[data-bill="'+bill+'"]';
    await until(()=>ev(q(train)+'?.closest("[data-custody-holder]")?.dataset.custodyHolder==='+JSON.stringify(holder)),"observed endpoint "+id);
    assert(await ev("!document.querySelector("+JSON.stringify('[data-custody-labels] [data-event="'+id+'"]')+")"),"no invented connector "+id);
    if(id==="organ-introduced"||id==="memorial-s1353-introduced"){
      // The introductory edition is the immutable bill identity marker, not
      // a ticker action badge. Its full method story stays in its inspector.
      const badge=find(id)+".bill";
      await until(()=>ev("!!"+q(badge)),"original edition badge "+id);
      if(id==='memorial-s1353-introduced')assert(await ev(q(badge)+'.textContent.includes('+JSON.stringify("Apr. 8 '25 · S. 1353 · Memorial · U.S. Army's 2nd Infantry Division Memorial")+')'),'original S.1353 badge displays explicit Memorial namespace and historical year');
      assert(await ev("!"+q(badge)+".hasAttribute(\"data-v2-story\")"),"bill identity preserved "+id);
      await click("#replay-day-entity");
      await until(()=>ev("!document.querySelector('#replay-day-entity-list').hidden"),"activity menu "+id);
      await click('#replay-day-entity-list [data-activity="'+id+'"] .board-day-badge');
      await sleep(650);
      if(width<500){
        const point=await ev('(()=>{const b='+q(badge)+';b.scrollIntoView({block:"center",inline:"nearest"});const r=b.getBoundingClientRect();return {x:r.x+r.width/2,y:r.y+r.height/2};})()');
        await call("Input.dispatchTouchEvent",{type:"touchStart",touchPoints:[point]});
        await call("Input.dispatchTouchEvent",{type:"touchEnd",touchPoints:[]});
      }else await click(badge);
      await until(()=>ev("document.querySelector('#evidence-dialog').open"),"intro evidence "+id);
      assert(await ev("document.querySelector('#inspector .v2-method-full-text')?.textContent.includes("+JSON.stringify(phrase)+")"),"precise introduction story in inspector "+id);
      await click("[data-close-evidence]");
    }else{
      const badge=find(id)+"[data-v2-story]";
      await until(()=>ev("!!"+q(badge)),"visible atlas badge "+id);
      assert(await ev(q(badge)+".textContent.includes("+JSON.stringify(phrase)+")"),"specific atlas sentence "+id);
    }
    if(id==='fia-s1353-senate-taken-up-dec17'){
      const cars=await ev(`(()=>{const row=document.querySelector('.custody-train.active[data-bill="s1353"]');return [...row.querySelectorAll('button[data-event]:not(.custody-section,[data-custody-insertions],[data-custody-section-count])')].map(b=>({id:b.dataset.event,text:b.querySelector('.v2-badge-text')?.textContent||b.textContent,act:b.closest('[data-act-color]')?.dataset.actColor}));})()`);
      const first=cars.find(c=>c.id==='memorial-s1353-introduced');
      const year=cars.find(c=>c.id==='memorial-s1353-senate-passed');
      const color=cars.find(c=>c.id==='fia-s1353-house-text-dec16');
      const later=cars.find(c=>c.id==='fia-s1353-senate-taken-up-dec17');
      assert(first?.text.includes("Apr. 8 '25"),JSON.stringify(cars));
      assert(year?.text.includes("Nov. 12 '26"),'year transition '+JSON.stringify(cars));
      assert(color?.text.includes("Dec. 16 '26"),'Act color transition '+JSON.stringify(cars));
      assert(later?.text.includes("Dec. 17 ·")&&!later.text.includes("Dec. 17 '26"),'same year and color remain compact '+JSON.stringify(cars));
    }
    console.log("Observed "+width+" "+id+" at "+holder);
  }
  await choose('House committee reports defense bill');
  await until(()=>ev("document.querySelector('.custody-train.active[data-bill=house]')?.closest('[data-custody-holder]')?.dataset.custodyHolder==='hf'"),'H.R.8800 reported and calendared observation');
  await choose('House passes H.R. 8800');
  await until(()=>ev("document.querySelector('.custody-canvas button[data-event=\"house-passed\"]')?.textContent.includes('216 yes, 212 no')"),'H.R.8800 passage vote');
  const hp='.custody-canvas button[data-event="house-passed"]';
  await until(()=>ev('!'+q(hp)+'.hasAttribute("data-custody-pop")'),'House passage badge arrival settles');
  await sleep(650);
  if(width<500){
    const point=await ev('(()=>{const b='+q(hp)+';const e=b.querySelector(".v2-badge-viewport");e.scrollIntoView({block:"center",inline:"nearest"});const r=e.getBoundingClientRect();return {x:r.x+r.width/2,y:r.y+r.height/2};})()');
    await call('Input.dispatchTouchEvent',{type:'touchStart',touchPoints:[point]});
    await call('Input.dispatchTouchEvent',{type:'touchEnd',touchPoints:[]});
  }else await click(hp+' .v2-badge-viewport');
  await until(()=>ev("document.querySelector('#evidence-dialog').open"),'H.R.8800 passage evidence');
  assert(await ev("document.querySelector('#inspector').textContent.includes('213–216') && !!document.querySelector('#inspector a[href*=roll277]')"),'separate recommit result in passage inspector');
  await click('[data-close-evidence]');
  await choose('Senate receives H.R. 8800 from the House');
  await until(()=>ev("document.querySelector('.custody-train.active[data-bill=house]')?.closest('[data-custody-holder]')?.dataset.custodyHolder==='sf'"),'H.R.8800 Senate receipt observation');
  assert(await ev("!document.querySelector('polyline[data-custody-edge=\"hf:sf\"].current') && document.querySelector('.custody-status-announcement').textContent.includes('physical text-delivery route remains unverified')"),'H.R.8800 receipt has no inferred route');
  await choose('House rejects H.Res. 1691');
  await until(()=>ev("document.querySelector('.custody-canvas button[data-event=\"ndaa-11244-rule-rejected\"]')?.textContent.includes('197 yes, 224 no')"),'H.Res.1691 canonical failed rule badge');
  await until(()=>ev('!'+q(find('ndaa-11244-rule-rejected'))+'.hasAttribute("data-custody-pop")'),'badge settles before evidence click');
  await sleep(650);
  await click(find('ndaa-11244-rule-rejected')+' .v2-badge-viewport');
  await until(()=>ev("document.querySelector('#inspector').textContent.includes('roll 350')"),'previous question included on rejected rule inspector');
  assert(await ev("!!document.querySelector('#inspector a[href*=roll351]') && !!document.querySelector('#inspector a[href*=roll350]')"),'both official rule rolls linked');
  await click('[data-close-evidence]');
  await choose('House fast-track vote on H.R. 11244 fails');
  await until(()=>ev("document.querySelector('.custody-canvas button[data-event=\"ndaa-11244-suspension-failed-dec16\"]')?.textContent.includes('205 yes, 216 no')"),'canonical suspension result badge');
  await until(()=>ev('!'+q(find('ndaa-11244-suspension-failed-dec16'))+'.hasAttribute("data-custody-pop")'),'badge settles before evidence click');
  await sleep(650);
  await click(find('ndaa-11244-suspension-failed-dec16')+' .v2-badge-viewport');
  await until(()=>ev("document.querySelector('#inspector').textContent.includes('11 not voting')"),'suspension full tally accessible');
  assert(await ev("!!document.querySelector('#inspector a[href*=roll366]') && document.querySelector('#inspector').textContent.includes('no House passage')"),'official failed suspension proof, no invented passage');
  await click('[data-close-evidence]');
  await choose('House passed the Ukraine Support Act');
  await until(()=>ev("document.querySelector('.custody-canvas button[data-event=\"ukraine-house-passed\"]')?.textContent.includes('226 yes, 195 no')"),'Ukraine native canonical passage totals');
  await choose('Senate received the House-passed Ukraine bill');
  await until(()=>ev("document.querySelector('.custody-train.active[data-bill=ukraine]')?.closest('[data-custody-holder]')?.dataset.custodyHolder==='sf'"),'Ukraine Senate receipt observed');
  assert(await ev("!document.querySelector('polyline[data-custody-edge=\"hf:sf\"].current') && document.querySelector('.custody-status-announcement').textContent.includes('not a verified continuous delivery route')"),'receipt without inferred route');
  await choose('Senate read the Ukraine bill for the first time');
  await until(()=>ev("document.querySelector('.custody-train.active[data-bill=ukraine]')?.closest('[data-custody-holder]')?.dataset.custodyHolder==='sf'"),'first reading not debate');
  await choose('Senate put the Ukraine bill on its calendar');
  await until(()=>ev("document.querySelector('.custody-train.active[data-bill=ukraine]')?.closest('[data-custody-holder]')?.dataset.custodyHolder==='sf'"),'calendar observed, no committee');
  assert(await ev("document.querySelector('.custody-status-announcement').textContent.includes('Calendar No. 462')"),'calendar evidence without debate');
  await choose('H.R. 11245 introduced in the House');
  await until(()=>ev("document.querySelector('.custody-train.active[data-bill=fia]')?.closest('[data-custody-holder]')?.dataset.custodyHolder==='hd'"),'FIA introduced edition observed');
  await choose('H.R. 11245 referred to House Judiciary and Intelligence');
  await until(()=>ev("document.querySelector('.custody-train.active[data-bill=fia]')?.closest('[data-custody-holder]')?.dataset.custodyHolder==='hc'"),'both FIA referrals observed');
  assert(await ev("document.querySelector('.release-log-label').textContent==='v.2.0.4' && document.querySelector('.release-log-new').textContent==='NEW'"),'unambiguous public v2 identifier');
  const expandable='button[data-event="fia-house-referred"][data-v2-story]';
  await until(()=>ev('!!'+q(expandable)),'source-bound FIA badge');
  await until(()=>ev('!'+q(expandable)+'.hasAttribute("data-custody-pop")'),'badge arrival settles');
  const measured=()=>ev('(()=>{const b='+q(expandable)+';const v=b.querySelector(".v2-badge-viewport");const train=b.closest(".custody-train");return [b.offsetWidth,v.clientWidth,v.scrollWidth,(b.hasAttribute("data-v2-truncated")&&getComputedStyle(v).textOverflow==="ellipsis"&&!b.querySelector(".v2-badge-ellipsis")),b.nextElementSibling?.className,train?.offsetWidth,train?.offsetHeight,b.offsetLeft]})()');
  await sleep(650);
  const before=await measured();
  assert(before[1]<=420&&before[2]>before[1]&&before[3]&&before[4]==='v2-expand-control','variable capped text, ellipsis and separate controller');
  const touch=await ev("matchMedia('(hover:none), (pointer:coarse), (max-width:760px)').matches");
  const control=expandable+' + .v2-expand-control';
  const expanded='.v2-expanded-badge[data-expanded-event="fia-house-referred"]';
  const verifyExpanded=async()=>{
    await until(()=>ev('!!'+q(expanded)),'expanded face exists');
    assert(await ev('(()=>{const o='+q(expanded)+',b='+q(expandable)+',r=o.getBoundingClientRect(),v=visualViewport;return (!o.hasAttribute("data-touch")||r.left>=v.offsetLeft+7&&r.top>=v.offsetTop+7&&r.right<=v.offsetLeft+v.width-7&&r.bottom<=v.offsetTop+v.height-7)&&o.querySelector(".v2-expanded-copy").textContent===b.querySelector(".v2-badge-text").textContent&&!o.getAnimations().length&&getComputedStyle(o).fontSize==="17px"})()'),'full static text fits the visible viewport');
    assert(await ev('(()=>{const i='+q(expanded)+'.querySelector(".replay-icon-face");return i.getBoundingClientRect().width>=34&&i.getBoundingClientRect().height>=34})()'),'enlarged 2em metaphor');
    assert.deepEqual(await measured(),before,'expansion never changes the badge or its train geometry');
    const placement=await ev(`(()=>{const o=document.querySelector('${expanded}'),b=document.querySelector('${expandable}'),r=o.getBoundingClientRect(),a=b.getBoundingClientRect(),v=visualViewport,board=document.querySelector('#custody-scroll').getBoundingClientRect(),c=document.querySelector('${control}').getBoundingClientRect();return {left:r.left,top:r.top,right:r.right,bottom:r.bottom,anchorLeft:a.left,anchorTop:a.top,viewLeft:v.offsetLeft,viewRight:v.offsetLeft+v.width,viewTop:v.offsetTop,viewBottom:v.offsetTop+v.height,boardLeft:Math.max(v.offsetLeft,board.left),boardRight:Math.min(v.offsetLeft+v.width,board.right),boardTop:Math.max(v.offsetTop,board.top),boardBottom:Math.min(v.offsetTop+v.height,board.bottom),controlX:(c.left+c.right)/2,controlY:(c.top+c.bottom)/2,axisX:o.dataset.expandX,axisY:o.dataset.expandY}})()`);
    if(touch){
      const usable=placement.boardBottom-placement.boardTop>=100&&placement.boardRight-placement.boardLeft>=100;
      const cx=usable?(placement.boardLeft+placement.boardRight)/2:(placement.viewLeft+placement.viewRight)/2;
      const cy=usable?(placement.boardTop+placement.boardBottom)/2:(placement.viewTop+placement.viewBottom)/2;
      assert(Math.abs((placement.left+placement.right)/2-cx)<1&&Math.abs((placement.top+placement.bottom)/2-cy)<1,'touch expansion is centered on visible board '+JSON.stringify(placement));
      assert.equal(placement.axisX,cx>=placement.controlX?'right':'left','arrow horizontal direction points to center');
      assert.equal(placement.axisY,cy>=placement.controlY?'down':'up','arrow vertical direction points to center');
    }else{
      assert(Math.abs(placement.left-placement.anchorLeft)<1&&Math.abs(placement.bottom-placement.anchorTop)<1,'desktop bottom-left anchors to compact top-left '+JSON.stringify(placement));
    }
  };
  if(touch){
    assert(await ev('getComputedStyle('+q(control)+').display!=="none"'),'phone expand icon is visible');
    assert(await ev(`[...document.querySelectorAll('.v2-expand-control')].every(c=>getComputedStyle(c).backgroundColor==='rgb(237, 243, 233)'&&getComputedStyle(c).color===getComputedStyle(document.querySelector('#board-fit')).color)`),'all mobile expand controls use the same sage-green palette');
    assert(await ev('(()=>{const c='+q(control)+',b='+q(expandable)+';return !!c.querySelector("svg")&&getComputedStyle(c,"::before").content==="none"&&c.getBoundingClientRect().left-b.getBoundingClientRect().right<=4})()'),'phone icon immediately follows badge without train arrow');
    const inspectControl=()=>ev('(()=>{const c='+q(control)+',b='+q(expandable)+',r=c.getBoundingClientRect(),p=b.getBoundingClientRect(),e=document.elementFromPoint(r.x+r.width/2,r.y+r.height/2);return {control:[r.x,r.y,r.width,r.height],badge:[p.x,p.y,p.width,p.height],hit:e?.outerHTML.slice(0,160),expanded:c.getAttribute("aria-expanded"),overlay:!!document.querySelector(".v2-expanded-badge")}})()');
    try{await click(control);await verifyExpanded();}catch(e){console.log('Phone control diagnostic',await inspectControl());await shot('phone-expand-debug');throw e;}
    assert(await ev('(()=>{const c='+q(control)+',o='+q(expanded)+';return c.getAttribute("aria-expanded")==="true"&&c.dataset.expandY===o.dataset.expandY&&c.dataset.expandX===o.dataset.expandX})()'),'mobile arrow reflects actual expansion direction');
    const close=expanded+' .v2-expanded-close';
    assert(await ev('(()=>{const f='+q(expanded)+',c='+q(close)+',b=f.getBoundingClientRect(),r=c.getBoundingClientRect();return f.getAttribute("aria-hidden")!=="true"&&c.getAttribute("aria-label")==="Close expanded badge"&&r.width>=44&&r.height>=44&&r.right<=b.right&&r.right>b.right-4&&r.top>=b.top&&r.top<b.top+4})()'),'mobile close is accessible at the upper right, with a large tap target');
    assert(await ev(`(()=>{const c=document.querySelector('${close}'),g=c.querySelector('.v2-expanded-close-glyph').getBoundingClientRect(),b=document.querySelector('${expanded}').getBoundingClientRect();return b.right-(g.left+g.right)/2<17&&(g.top+g.bottom)/2-b.top<17&&c.getBoundingClientRect().width>=44})()`),'mobile glyph matches the desktop corner inset');
    await shot('v2-phone-expanded');
    await click(close);await until(()=>ev('!'+q(expanded)),'phone X closes expanded badge');
    assert(await ev('!document.querySelector("#evidence-dialog").open'),'X does not open evidence');
    await click(control);await verifyExpanded();
    await click(expanded+' .v2-expanded-open');
    await until(()=>ev("document.querySelector('#evidence-dialog').open"),'tap enlarged badge opens original inspector');
    assert(await ev("document.querySelector('#inspector .v2-method-full-text').textContent.includes('Dec. 8 · FIA · H.R. 11245')"),'expanded tap routes to exact original record');
    await click('[data-close-evidence]');
    await call('Emulation.setEmulatedMedia',{features:[{name:'prefers-reduced-motion',value:'reduce'}]});
    await click(control);await verifyExpanded();
    await click(close);await until(()=>ev('!'+q(expanded)),'reduced motion collapse');
    await call('Emulation.setEmulatedMedia',{features:[]});
  }else{
    assert(await ev('getComputedStyle('+q(control)+').display==="none"'),'desktop control hidden');
    const pt=await ev('(()=>{const b='+q(expandable)+';b.scrollIntoView({block:"center",inline:"nearest"});const r=b.getBoundingClientRect();return {x:r.x+r.width/2,y:r.y+r.height/2}})()');
    await call('Input.dispatchMouseEvent',{type:'mouseMoved',...pt});
    await verifyExpanded();
    await shot('v2-desktop-expanded');
    const expandedPoint=await ev('(()=>{const o='+q(expanded)+',r=o.getBoundingClientRect();return {x:r.x+r.width/2,y:r.y+r.height/2}})()');
    await call('Input.dispatchMouseEvent',{type:'mouseMoved',...expandedPoint});
    await sleep(450);
    await verifyExpanded();
    await click(expanded+' .v2-expanded-open');
    await until(()=>ev("document.querySelector('#evidence-dialog').open"),'click enlarged badge opens original inspector');
    assert(await ev("document.querySelector('#inspector .v2-method-full-text').textContent.includes('Dec. 8 · FIA · H.R. 11245')"),'expanded click routes to exact original record');
    await click('[data-close-evidence]');
    await call('Input.dispatchMouseEvent',{type:'mouseMoved',x:0,y:0});
    await until(()=>ev('!'+q(expanded)),'hover exit collapses');
    await ev(q(expandable)+'.blur()');
    await call('Input.dispatchKeyEvent',{type:'keyDown',key:'Tab',code:'Tab',windowsVirtualKeyCode:9});
    await call('Input.dispatchKeyEvent',{type:'keyUp',key:'Tab',code:'Tab',windowsVirtualKeyCode:9});
    await ev(q(expandable)+'.focus()');await verifyExpanded();
    await ev(q(expandable)+'.blur()');
    await until(()=>ev('!'+q(expanded)),'keyboard blur collapses');
  }
  await shot('v2-badge-contract');
  await click(expandable);await until(()=>ev("document.querySelector('#evidence-dialog').open"),'badge still opens evidence panel');
  assert(await ev("document.querySelector('#inspector .v2-method-full-text').textContent.includes('Dec. 8 · FIA · H.R. 11245 · Measure sent to main committee:')"),'panel reveals exact full method text');
  await click('[data-close-evidence]');
  assert(await ev("!document.querySelector('polyline[data-custody-edge=\"hd:hc\"].current') && document.querySelector('.custody-status-announcement').textContent.includes('delivery routes and times are unverified')"),'no guessed FIA route');
  await choose('H.R. 11245 introduced in the House');
  await until(()=>ev("document.querySelector('.custody-train.active[data-bill=fia]')?.closest('[data-custody-holder]')?.dataset.custodyHolder==='hd'"),'rewind FIA to introduction');
  await choose('H.Con.Res. 126 introduced in the House');
  await until(()=>ev("document.querySelector('.custody-train.active[data-bill=iran-withdrawal]')?.closest('[data-custody-holder]')?.dataset.custodyHolder==='hd'"),'Iran resolution introduced');
  await choose('H.Con.Res. 126 referred to House Foreign Affairs');
  await until(()=>ev("document.querySelector('.custody-train.active[data-bill=iran-withdrawal]')?.closest('[data-custody-holder]')?.dataset.custodyHolder==='hc'"),'Iran House referral observed');
  await choose('House takes up H.Con.Res. 126 by unanimous consent');
  await until(()=>ev("document.querySelector('.custody-train.active[data-bill=iran-withdrawal]')?.closest('[data-custody-holder]')?.dataset.custodyHolder==='hf'"),'Iran floor consideration observed');
  await choose('House passes Iran withdrawal resolution H.Con.Res. 126');
  await until(()=>ev("document.querySelector('.custody-canvas button[data-event=\"iran-withdrawal-house-passed\"]')?.textContent.includes('213 yes, 208 no')"),'one recorded Iran resolution outcome');
  await choose('Senate receives H.Con.Res. 126 and refers it to Foreign Relations');
  await until(()=>ev("document.querySelector('.custody-train.active[data-bill=iran-withdrawal]')?.closest('[data-custody-holder]')?.dataset.custodyHolder==='sc'"),'Iran Senate committee destination');
  assert(await ev("!document.querySelector('polyline[data-custody-edge=\"hf:sc\"].current') && document.querySelector('.custody-status-announcement').textContent.includes('not an exact intermediate location')"),'no fabricated House-Senate wire');
  await choose('House passes Iran withdrawal resolution H.Con.Res. 126');
  await until(()=>ev("document.querySelector('.custody-train.active[data-bill=iran-withdrawal]')?.closest('[data-custody-holder]')?.dataset.custodyHolder==='hf'"),'Iran rewind before Senate receipt');
  await choose('H.R. 1520 referred to House Energy and Commerce');
  await until(()=>ev("document.querySelector('.custody-train.active[data-bill=organ]')?.closest('[data-custody-holder]')?.dataset.custodyHolder==='hc'"),'verified House referral reaches committee');
  await choose('Senate receives H.R. 1520 and sends it to HELP Committee');
  await until(()=>ev("document.querySelector('.custody-train.active[data-bill=organ]')?.closest('[data-custody-holder]')?.dataset.custodyHolder==='sc'"),'observed Senate committee referral');
  assert(await ev("!document.querySelector('polyline[data-custody-edge=\"hf:sc\"].current') && document.querySelector('.custody-status-announcement').textContent.includes('route are unverified')"),'observed referral without guessed wire');
  await choose('Senate receives the House funding rewrite');
  await until(()=>ev("document.querySelector('.custody-train.active[data-bill=organ]')?.closest('[data-custody-holder]')?.dataset.custodyHolder==='sf'"),'Senate message and floor position observed');
  assert(await ev("!document.querySelector('polyline[data-custody-edge=\"hf:sf\"].current') && document.querySelector('.custody-status-announcement').textContent.includes('not continuous text delivery')"),'observed funding receipt without guessed wire');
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
  await choose('Rules again blocks warrant-amendment floor access');
  await until(()=>ev('!!'+q(find('v2-fia-rule1700-dec14'))),'second Rules committee badge');
  assert(await ev("document.querySelectorAll('.custody-canvas button[data-event=\"v2-fia-rule1700-dec14\"]').length===1"),'only one editorial badge');
  await click('#replay-day-entity');
  await until(()=>ev("!document.querySelector('#replay-day-entity-list').hidden"),'FIA committee activity menu');
  await click('#replay-day-entity-list [data-activity="v2-fia-rule1700-dec14"] .board-day-badge');
  await until(()=>ev("document.querySelector('#replay-day-entity-list').hidden"),'FIA committee badge centered');
  await sleep(650);
  await click(find('v2-fia-rule1700-dec14'));
  await until(()=>ev("document.querySelector('#evidence-dialog').open"),'FIA committee evidence');
  assert(await ev("document.querySelector('#inspector').textContent.includes('5–6') && document.querySelector('#inspector').textContent.includes('7–4') && document.querySelector('#inspector').textContent.includes('not House adoption') && !!document.querySelector('#inspector a[href*=CRPT-119hrpt933]')"),'both committee votes and conditional outcome have source link');
  await click('[data-close-evidence]');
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
  await choose('House Clerk receives Senate passage notice');
  await until(()=>ev("document.querySelector('.custody-train.active[data-bill=s1353]')?.closest('[data-custody-holder]')?.dataset.custodyHolder==='sf'"),'notice does not move S.1353 to House');
  assert(await ev("document.querySelector('.custody-status-announcement').textContent.includes('not physical transfer')"),'notice announcement distinguishes message from receipt');
  await choose('S. 1353 · House receives bill and holds it at the desk');
  await until(()=>ev("document.querySelector('.custody-train.active[data-bill=s1353]')?.closest('[data-custody-holder]')?.dataset.custodyHolder==='hf'"),'next-day House desk observation');
  assert(await ev("!!document.querySelector('.custody-canvas button[data-event=\"v2-s1353-house-desk-nov17\"]') && !document.querySelector('polyline[data-custody-edge=\"sf:hf\"].current')"),'desk receipt uses existing surface with no fabricated current wire');
  await choose('Senate receives the House-amended S. 1353');
  await until(()=>ev("document.querySelector('.custody-train.active[data-bill=s1353]')?.closest('[data-custody-holder]')?.dataset.custodyHolder==='sf'"),'Senate desk receipt observed');
  assert(await ev("!document.querySelector('polyline[data-custody-edge=\"hf:sf\"].current')"),'no inferred current wire to Senate');
  await choose('Congress presents the bill to the President');
  await until(()=>ev("document.querySelector('.custody-train.active[data-bill=s1353]')?.closest('[data-custody-holder]')?.dataset.custodyHolder==='pr'"),'observed president endpoint');
  assert(await ev('!!'+q(find('fia-s1353-presented-dec21'))),'native presentment badge');
  await click('#replay-day-entity');
  await until(()=>ev("!document.querySelector('#replay-day-entity-list').hidden"),'native day activity menu');
  await click('#replay-day-entity-list [data-activity="fia-s1353-presented-dec21"] .board-day-badge');
  await until(()=>ev("document.querySelector('#replay-day-entity-list').hidden"),'presentment centered from native activity');
  await sleep(600); await shot('native-presentment');
  await click(find('fia-s1353-presented-dec21'));await until(()=>ev("document.querySelector('#evidence-dialog').open"),'presentment evidence');
  assert(await ev("document.querySelector('#inspector').textContent.includes('delivery route') && !!document.querySelector('#inspector a[href*=CCAL-119hcal-2026-12-24]')"),'route unknown disclosed, primary source');
  await click('[data-close-evidence]');
  await choose('Congress publishes enrolled bill');
  await until(()=>ev("document.querySelector('.custody-train.active[data-bill=s1353]')?.closest('[data-custody-holder]')?.dataset.custodyHolder==='pr'"),'publication never moves back');
  assert(await ev("document.querySelector('#backbone-history a').href==='https://github.com/angry-citizens-brigade/git_congress' && document.querySelectorAll('#backbone-history li').length===88"),'full archive link and all gaps accessible');
  await click('.dated-records-row details.records summary');
  await until(()=>ev("document.querySelector('.dated-records-row details.records').open"),'dated records opens');
  await shot('native-history');
  console.log('PASS '+width+'x'+height+' '+base)
 }finally{if(ws)ws.close();browser.kill();await sleep(250);await fs.rm(path,{recursive:true,force:true}).catch(()=>{})}
}
(async()=>{if(process.env.FLOCK_REVIEW_PHONE_ONLY!=='1')await run(1440,900);await run(Number(process.env.FLOCK_REVIEW_PHONE_WIDTH||375),Number(process.env.FLOCK_REVIEW_PHONE_HEIGHT||667));})().catch(e=>{console.error(e.stack);process.exitCode=1});
