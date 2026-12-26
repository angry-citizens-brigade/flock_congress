'use strict';
const assert=require('node:assert/strict');
const data=require('../watch/data.json');
global.window={};
require('../watch/custody.js');
const {model,routeLayout,routePoints,motionFrames,textSourceStates,crossingGaps}=window.FlockCustody;
const {sourceBillLabel}=window.FlockCustody;
const {compactBadgeDate,withBadgeDate}=window.FlockCustody;
assert.equal(compactBadgeDate('2025-04-08','2026-12-25').display,"Apr. 8 '25");
assert.equal(compactBadgeDate('2026-04-08','2026-12-25').display,"Apr. 8");
assert.equal(compactBadgeDate('2027-01-03','2026-12-25').display,"Jan. 3 '27");
assert.equal(withBadgeDate('Apr. 8 · Memorial · S. 1353','2025-04-08','2026-12-25'),"Apr. 8 '25 · Memorial · S. 1353");
assert.equal(withBadgeDate('Nov. 12 · Memorial · S. 1353','2026-11-12','2026-12-25',true),"Nov. 12 '26 · Memorial · S. 1353");
assert.equal(withBadgeDate("Nov. 12 '25 · Memorial · S. 1353",'2025-11-12','2026-12-25',false),"Nov. 12 · Memorial · S. 1353");
assert.equal(withBadgeDate("Dec. 16 '26 · FIA + Memorial",'2026-12-16','2026-12-25',true),"Dec. 16 '26 · FIA + Memorial");
const {badgeExpansionPlacement}=window.FlockCustody;
for(const view of [{left:0,top:0,right:375,bottom:667},{left:0,top:0,right:1440,bottom:900},{left:80,top:120,right:400,bottom:640}]){
  for(const [x,y] of [[view.left+1,view.top+1],[view.right-75,view.top+1],[view.left+1,view.bottom-24],[view.right-75,view.bottom-24]]){
    const rect={left:x,right:x+70,top:y,bottom:y+22};
    for(const size of [{width:225,height:95},{width:880,height:1000}]){
      for(const center of [false,true]){
        const p=badgeExpansionPlacement(rect,view,size,center);
        if(center)assert(p.x>=view.left+8&&p.y>=view.top+8&&p.x+p.width<=view.right-8&&p.y+p.height<=view.bottom-8);
        else {assert.equal(p.x,rect.left);assert.equal(p.y+p.height,rect.top);}
        assert.equal(p.yDirection,y<view.top+50?'down':'up');
        assert.equal(p.xDirection,x<view.left+50?'right':'left');
        if(center){
          assert.equal(p.x+p.width/2,(view.left+view.right)/2);
          assert.equal(p.y+p.height/2,(view.top+view.bottom)/2);
        }
      }
    }
  }
}

const anchored=badgeExpansionPlacement({left:210,top:270,right:410,bottom:300},{left:0,top:0,right:1440,bottom:900},{width:600,height:160});
assert.equal(anchored.x,210);assert.equal(anchored.y+anchored.height,270);
const wrapped=badgeExpansionPlacement({left:1030,top:270,right:1350,bottom:300},{left:0,top:0,right:1440,bottom:900},{width:600,height:160});
assert.equal(wrapped.x,1030);assert.equal(wrapped.width,600);assert(wrapped.x+wrapped.width>1440);

assert.equal(sourceBillLabel(data,'H.R. 2913','ukraine'),'H.R. 2913 · Ukraine Support');
assert.equal(sourceBillLabel(data,'S. 4615'),'S. 4615 · FY2027 IAA');
for(const code of ['H.R. 8800','S. 4784','H.R. 11244']){
  assert.equal(sourceBillLabel(data,code),code+' · FY2027 NDAA');
}
assert.equal(sourceBillLabel(data,'S. 1353'),"S. 1353 · U.S. Army's 2nd Infantry Division Memorial");
assert.equal(sourceBillLabel(data,'H.Con.Res. 126','iran-withdrawal'),'H.Con.Res. 126 · Iran withdrawal');
assert.equal(sourceBillLabel(data,'H.R. 9999'),'H.R. 9999');
assert(Object.values(data.billColors).every(bill=>bill.shortName));
const byId=new Map([...data.events,...data.next].map(e=>[e.id,e]));
for(const [id,label] of Object.entries({
  'ndaa-reed-floor-remarks-dec15':'Sen. Reed (D–RI) · Floor remarks',
  'organ-iran-cutoff-floor-account':'Sen. Kaine (D–VA) / Sen. Van Hollen (D–MD) · Floor remarks',
  'organ-iran-cutoff-duckworth-interview':'Sen. Duckworth (D–IL) · CBS interview',
  'ndaa-iran-cutoff-kaine-press':'Sen. Kaine (D–VA) · Press remarks'
}))assert.equal(byId.get(id).boardMarker.label,label);
// Scope markers include both cloture badges and later take-up/reconsideration context.
const markerOf=e=>e.stageBadge??e.ukraineBadge??e.boardMarker;
const scopedEvents=data.events.filter(e=>markerOf(e)?.clotureScope);
const originalClotureIds=[
  'senate-procedure','senate-2913-cloture','senate-ndaa-cloture-filed',
  'senate-ndaa-cloture-failed','senate-2913-rescheduled','senate-2913-cloture-failed',
  'organ-senate-stopgap-cloture-filed','organ-senate-stopgap-cloture-scheduled',
  'organ-senate-stopgap-cloture-passed','fia-s1353-senate-cloture-filed-dec17'
];
const laterTakeUpContext={
  'senate-ndaa-reconsider-entered-jul14':['Jul. 14 · Sen. Thune (R–SD) enters reconsideration motion','07_14_2026_Senate_Floor.htm'],
  'senate-ndaa-proceed-jul14':['Jul. 14 · Motion to take up bill','07_14_2026_Senate_Floor.htm'],
  'senate-ndaa-proceed-jul20':['Jul. 20 · Motion to take up bill','07_20_2026_Senate_Floor.htm'],
  'senate-ndaa-proceed-jul23':['Jul. 23 · Motion to take up bill','07_23_2026_Senate_Floor.htm'],
  'senate-ndaa-proceed-withdrawn-jul23':['Jul. 23 · Take-up motion withdrawn','07_23_2026_Senate_Floor.htm'],
  'senate-ndaa-proceed-jul27':['Jul. 27 · Motion to take up bill','07_27_2026_Senate_Floor.htm'],
  'senate-ndaa-reconsider-agreed-dec20':['Dec. 20 · Senate agrees to reconsider cloture','12_19_2026_Senate_Floor.htm'],
  'senate-ndaa-cloture-failed-dec20':['Dec. 20 · Cloture fails again, 56–42','vote_119_2_00340.htm']
};
assert.deepEqual(scopedEvents.map(e=>e.id).sort(),[...originalClotureIds,...Object.keys(laterTakeUpContext)].sort(),
  'every scoped marker is explicitly accounted for, including non-vote procedural context');
const clotureMarks=originalClotureIds.map(id=>markerOf(byId.get(id)));
assert(clotureMarks.every(b=>b.label.includes('Cloture')&&
  (b.clotureScope==='take-up'?/Tak(e|ing) up bill for debate/i.test(b.label):/agreeing to House (text|amendment)/.test(b.label))));
for(const [id,[label,sourceSuffix]] of Object.entries(laterTakeUpContext)){
  const event=byId.get(id),badge=markerOf(event);
  assert.equal(badge.clotureScope,'take-up');
  assert.equal(badge.label,label);
  assert(event.sources.some(([,url])=>url.startsWith('https://www.senate.gov/legislative/LIS/')&&url.endsWith(sourceSuffix)),
    id+' retains its precise Senate source');
}
assert.equal(byId.get('senate-ndaa-cloture-filed').stageBadge.label,'Cloture filed · Request to take up bill for debate');
for(const id of ['senate-ndaa-cloture-failed','senate-2913-cloture-failed']){
  const row=byId.get(id);
  assert.equal((row.stageBadge??row.ukraineBadge??row.boardMarker).label,
    'Cloture failed · Request to take up bill for debate');
}
const ordered=[...data.replay].sort((a,b)=>byId.get(a.records[0]).date.localeCompare(byId.get(b.records[0]).date));
const opts={recordInScope:()=>true,billInScope:key=>key==='organ',hiddenBillKeys:new Set()};
// Synthetic later editions test the lifetime without inventing a live NDAA amendment.
assert(!JSON.stringify(data).includes('§§'),'reader-facing section lists use one symbol per number');
assert.deepEqual(crossingGaps(100,500,[[100,124],[257,341],[476,500]],16),
  [{lo:124,hi:257,mid:190.5},{lo:341,hi:476,mid:408.5}],
  'label and arrowhead clearance divide the wire into two centered crossing corridors');
assert.deepEqual(crossingGaps(100,150,[[90,126],[133,155]],12),[],
  'do not manufacture a midpoint where the visual gap is too tight');
const sourceTarget='ndaa-11244-published';
const sourceFixture=new Map(byId);
const provenanceChange=(status,target=sourceTarget)=>[{target,source:'intel-bill',status}];
const evidence=sourceFixture.get(sourceTarget).sources;
sourceFixture.set('fixture-passage',{id:'fixture-passage',sources:evidence});
sourceFixture.set('fixture-verified-strike',{id:'fixture-verified-strike',sources:evidence,
  custodyTextSourceChanges:provenanceChange('removed')});
sourceFixture.set('fixture-verified-restoration',{id:'fixture-verified-restoration',sources:evidence,
  custodyTextSourceChanges:provenanceChange('restored')});
sourceFixture.set('fixture-unverified-strike',{id:'fixture-unverified-strike',
  custodyTextSourceChanges:provenanceChange('removed')});
sourceFixture.set('fixture-other-version',{id:'fixture-other-version',sources:evidence,
  custodyTextSourceChanges:provenanceChange('removed','different-version')});
const states=(rows)=>textSourceStates(rows,sourceFixture,sourceTarget,()=>true);
const scope=(rows)=>states(rows).filter(d=>!d.removedBy).map(d=>d.source.record);
const rows=(...records)=>records.map(id=>({records:[id]}));
const original=['senate-bill','intel-bill'];
assert.deepEqual(scope(rows(sourceTarget,'ndaa-11244-rule-rejected','fixture-passage')),original,
  'procedure, or passage without a documented text removal, does not hide verified lineage');
assert.deepEqual(scope(rows(sourceTarget,'fixture-unverified-strike','fixture-other-version')),original,
  'an unsourced removal or a change to a different edition cannot hide a lineage link');
assert.deepEqual(scope([...rows(sourceTarget),{prediction:true,records:['fixture-verified-strike']}]),original,
  'a forecast must not remove a real historical lineage link');
const afterStrike=rows(sourceTarget,'fixture-verified-strike');
assert.deepEqual(scope(afterStrike),['senate-bill'],'a verified strike removes only the affected wire');
assert.equal(states(afterStrike).find(d=>d.removedBy)?.source.record,'intel-bill','the removed source keeps its label as historical evidence');
assert.deepEqual(states([...afterStrike,...rows('ndaa-11244-rule-rejected')]).map(d=>d.source.record),['senate-bill'],
  'the next replay step clears the struck label');
assert.deepEqual(scope(afterStrike.slice(0,1)),original,'rewinding restores the source');
assert.deepEqual(scope([...afterStrike,...rows('fixture-verified-restoration')]),original,
  'a later verified restoration can bring the source back');
assert(!sourceFixture.get(sourceTarget).textSources.some(d=>d.billKey==='house'),
  'the old House defense technology §219 has no verified source wire into H.R. 11244');

function snapshot(id,options=opts){
  const index=ordered.findIndex(f=>f.records.includes(id));
  assert(index>=0,id);
  return model(data,byId,ordered.slice(0,index+1),options);
}
const lookup=(s,key)=>[...s.routes.values()].flatMap(r=>r.events).find(x=>x.event.id===key);
const houseVote=snapshot('organ-house-passed');
assert.equal(houseVote.trains.get('organ').at,'hf','passage is not receipt');
assert(houseVote.trains.get('organ').parked.get('hf').decisions.some(e=>e.id==='organ-house-passed'));
const firstReceipt=snapshot('organ-senate-referral');
assert.equal(firstReceipt.trains.get('organ').at,'sc');
assert.equal(lookup(firstReceipt,'organ-senate-referral').vote.id,'organ-house-passed');
assert(!firstReceipt.trains.get('organ').parked.get('hf').decisions.some(e=>e.id==='organ-house-passed'));
const senateAmend=snapshot('organ-senate-amendment');
assert.equal(senateAmend.trains.get('organ').at,'sf');
assert.deepEqual(senateAmend.trains.get('organ').editions.map(v=>v.stamp.id),['organ-introduced','organ-senate-amendment']);
const houseReceipt=snapshot('organ-house-received');
assert.equal(houseReceipt.trains.get('organ').at,'hf');
assert.equal(houseReceipt.trains.get('organ').editions.at(-1).label,'S.Amdt. 7028 · Senate organ transplant text');
const draft=snapshot('house-funding-substitute-1520');
assert.equal(draft.trains.get('organ').editions.at(-1).label,'S.Amdt. 7028 · Senate organ transplant text','proposal does not swap active text');
assert.equal(draft.trains.get('organ').proposed.id,'house-funding-substitute-1520');
const funding=snapshot('organ-senate-stopgap-cloture-filed');
assert.equal(funding.trains.get('organ').at,'sf');
assert.equal(funding.trains.get('organ').editions.at(-1).label,'Government funding rewrite');
assert.equal(funding.trains.get('organ').proposed,null);
assert.equal(funding.trains.get('organ').editions.at(-1).record.id,'house-funding-substitute-1520');
assert.equal(funding.trains.get('organ').record.id,'organ-introduced','lead badge keeps its original evidence');
assert.equal(funding.trains.get('organ').texts.length,0,'old amendment does not ride the replacement text');
assert.equal(lookup(funding,'organ-house-funding-received-senate').vote.id,'organ-house-stopgap-approved');
assert.equal(lookup(funding,'organ-senate-stopgap-cloture-filed'),undefined,'cloture filing does not move the House text');
assert(funding.trains.get('organ').parked.get('sf').procedure.some(e=>e.id==='organ-senate-stopgap-cloture-filed'),
  'filing stays on the Senate-floor train');
const agreement=snapshot('organ-senate-stopgap-concurred');
assert.equal(agreement.trains.get('organ').at,'sf','concurrence is not a documented clerk receipt');
assert(agreement.trains.get('organ').parked.get('sf').decisions.some(e=>e.id==='organ-senate-stopgap-concurred'));
assert.equal(snapshot('organ-house-enrollment-correction').trains.get('hconres128').at,'hf');
assert.equal(snapshot('organ-house-enrollment-correction').trains.get('organ').at,'sf');
const correctionReceipt=snapshot('organ-correction-senate-received');
assert.equal(correctionReceipt.trains.get('hconres128').at,'sf');
assert.equal(correctionReceipt.trains.get('organ').at,'sf');
assert(lookup(correctionReceipt,'organ-correction-senate-received'));
assert.equal(snapshot('organ-correction-senate-agreed').trains.get('hconres128').agreed.id,'organ-correction-senate-agreed');
assert(!lookup(agreement,'organ-stopgap-signed'));
const enacted=snapshot('organ-stopgap-signed');
assert.equal(enacted.trains.get('organ').at,'law');
assert(!enacted.trains.has('hconres128'),'the resolution does not enter the signing route');
const via=enacted.trains.get('organ').via;
assert.deepEqual(via,['sf','he','pr','law']);
const vertices=routePoints(via);
assert.equal(vertices.length,12,'preserve every vertex from all three SVG legs');
const motion=motionFrames(vertices,vertices.at(-1));
assert.equal(motion[0].offset,0);
assert.deepEqual(motion.at(-1),{offset:1,transform:'translate(0px,0px)'});
assert(motion.every((k,i)=>!i||k.offset>motion[i-1].offset),'distance-weight the travel on the wire');
assert(enacted.routes.get('he:pr').events.some(r=>r.kind==='inferred'));
assert(enacted.routes.get('pr:law').events.some(r=>r.kind==='outcome'));
assert.equal(snapshot('organ-stopgap-signed',{...opts,hiddenBillKeys:new Set(['organ'])}).trains.size,0);
console.log('Custody replay: passage, receipt, amendment, concurrence, enrollment and signing passed.');

// Synthetic conference transfer exercises a new route and confirms that only
// explicitly transmitted text travels. It is never included in the Explorer data.
const fixtureEvent={id:'fixture-committee-referral',lane:'organ',custodyRoute:{
  from:'hf',to:'sc',label:'Send bill to Senate committee',
  documents:['organ-senate-amendment'],vote:'organ-house-passed'
}};
const nextEvent={id:'fixture-senate-receipt',lane:'organ',custodyRoute:{
  from:'sc',to:'sf',label:'Report to Senate floor'
}};
const records=new Map([...byId,[fixtureEvent.id,fixtureEvent],[nextEvent.id,nextEvent]]);
const atPass=ordered.findIndex(f=>f.records.includes('organ-house-passed'));
const base=ordered.slice(0,atPass+1);
const conference=model(data,records,[...base,{records:[fixtureEvent.id]}],opts);
assert.equal(conference.trains.get('organ').at,'sc');
assert.equal(conference.trains.get('organ').texts[0].event.id,'organ-senate-amendment');
assert.equal(lookup(conference,fixtureEvent.id).vote.id,'organ-house-passed');
const atSenate=model(data,records,[...base,{records:[fixtureEvent.id]},{records:[nextEvent.id]}],opts);
assert.equal(atSenate.trains.get('organ').at,'sf');
assert.equal(atSenate.trains.get('organ').texts.length,0,'not named as transmitted on the next leg');
assert.deepEqual(atSenate.routes.get('sc:sf').events.map(x=>x.label),[nextEvent.custodyRoute.label]);
assert.equal(model(data,records,[...base,{records:[nextEvent.id]}],opts).trains.get('organ').at,'hf',
  'a routing record cannot move a bill from a holder it has not entered');
console.log('Custody routing: verified origin, matching vote and explicitly sent documents passed.');

const full=model(data,byId,ordered,{recordInScope:()=>true,billInScope:()=>true,hiddenBillKeys:new Set()});
const geometry=routeLayout(full.routes.values());
const enrollment=geometry.get('sf:he'),house=geometry.get('he:pr'),senate=geometry.get('se:pr');
assert.equal(enrollment[0][1],820,'enrollment exits the top of Senate Floor');
assert.equal(enrollment.at(-1)[1],314,'enrollment enters the bottom of the House Clerk');
assert.equal(enrollment[1][1],(314+527)/2,'enrollment splits the clear gap above the middle row');
assert.equal(house[1][0],(1974+2290)/2,'presentment turns halfway across the gutter');
assert.equal(senate[1][0],house[1][0],'separate approaches can share a column without overlapping');
assert(Math.abs(house.at(-1)[1]-(527+80/3))<1e-8,'upper presentment uses the one-third port');
assert(Math.abs(senate.at(-1)[1]-(527+160/3))<1e-8,'lower presentment uses the two-thirds port');
const referral=geometry.get('hd:hc'), returnToIntroduction=geometry.get('hc:hd');
assert(referral.every(point=>point[1]===234+80/2),'ordinary House referral runs center to center');
assert(returnToIntroduction.every(point=>point[1]<234+80/2),'alternate return route remains separate');
const segments=[];
for(const [id,path] of geometry)for(let i=1;i<path.length;i++){
  const [x,y]=path[i-1],[u,v]=path[i];
  assert(x===u||y===v,'orthogonal path '+id);
  if(x===u&&y===v)continue;
  const vertical=x===u,axis=vertical?x:y;
  const lo=Math.min(vertical?y:x,vertical?v:u),hi=Math.max(vertical?y:x,vertical?v:u);
  for(const line of segments)if(line.id!==id&&line.vertical===vertical&&Math.abs(line.axis-axis)<1e-6)
    assert(Math.min(line.hi,hi)-Math.max(line.lo,lo)<1e-6,id+' overlaps '+line.id);
  segments.push({id,vertical,axis,lo,hi});
}
console.log('Custody geometry: centered corridors, spaced ports and no shared wire segments.');

const {debateEvidence}=window.FlockCustody;
const reedRemarks=byId.get('ndaa-reed-floor-remarks-dec15');
const reedTurn=reedRemarks.debateTurns.turns[0];
assert.equal(debateEvidence(reedRemarks,data.people).qualifying,1);
assert.equal(debateEvidence({debateTurns:{status:'partial',turns:[reedTurn,{...reedTurn,israelSupport:undefined},{...reedTurn,source:undefined}]}},data.people).qualifying,2);
assert.equal(debateEvidence({debateTurns:{status:'pending',turns:[reedTurn]}},data.people).qualifying,0);
assert.equal(debateEvidence({debateTurns:{status:'partial',turns:[{...reedTurn,israelSupport:undefined}]}},data.people).qualifying,0);

const {actionEvidence}=window.FlockCustody;
const actors=id=>actionEvidence(byId.get(id),data.people,data.campaignSupportSnapshot);
assert.equal(actors('ndaa-11244-suspension-motion-dec16').qualifying,1);
assert.equal(actors('ndaa-11244-fast-track-debate-dec16').qualifying,0);
assert.equal(actors('fia-house-introduced').qualifying,1);
assert.equal(actors('fia-warrant-rule-vote').qualifying,0);
assert.equal(actors('senate-ndaa-cloture-filed').qualifying,0);

const memorialFrames=ordered.filter(f=>!f.displayBefore).flatMap(f=>[
  ...ordered.filter(step=>step.displayBefore===f.records[0]),f
]);
const s1353=(id,allow=true)=>{
  const stop=memorialFrames.findIndex(f=>f.records.includes(id));
  assert(stop>=0,id);
  return model(data,byId,memorialFrames.slice(0,stop+1),{...opts,billInScope:key=>allow&&key==='s1353'});
};
const introduced=s1353('memorial-s1353-introduced').trains.get('s1353');
assert.equal(introduced.at,'sd');
assert.equal(introduced.editions[0].record.custodyActColor,'Memorial');
assert.equal(introduced.editions[0].record.custodySections[0].label,'§1 · Memorial authority to 2032');
assert.equal(s1353('memorial-s1353-senate-referred').trains.get('s1353').at,'sc');
assert.equal(s1353('memorial-s1353-hearing').trains.get('s1353').editions.length,1);
assert.equal(s1353('memorial-s1353-reported').trains.get('s1353').at,'sf');
assert.equal(s1353('memorial-s1353-senate-passed').trains.get('s1353').at,'sf');
const held=s1353('memorial-s1353-house-received');
assert.equal(held.trains.get('s1353').at,'hf');
assert.equal(held.trains.get('s1353').editions.length,3);
assert(held.trains.get('s1353').editions.every(v=>v.record.custodySections.length===1));
const rewritten=s1353('fia-s1353-house-text-dec16');
assert.equal(rewritten.trains.get('s1353').editions.at(-1).icon,'frankenstein');
assert.deepEqual(rewritten.trains.get('s1353').editions.at(-1).record.custodySections.map(s=>s.group),
  ['memorial','surveillance-heading','added-surveillance','added-surveillance','added-surveillance']);
const s1353Vote=s1353('fia-s1353-house-passed-dec16');
assert.equal(s1353Vote.trains.get('s1353').at,'hf');
assert.equal(s1353Vote.trains.get('s1353').editions.length,4,'house passage cites the previous print, not an invented new edition');
assert(s1353Vote.trains.get('s1353').parked.get('hf').decisions.some(v=>v.id==='fia-s1353-house-passed-dec16'));
assert(!s1353('fia-s1353-house-passed-dec16',false).trains.has('s1353'));
console.log('S. 1353 memorial and later surveillance train: custody, scopes, append-only texts and House-only passage passed.');

const senateSteps=['received','taken-up','concurrence-motion','cloture-filed','amendment-7120',
  'amendment-7121','referral-motion-7122','amendment-7123','amendment-7124'].map(s=>'fia-s1353-senate-'+s+'-dec17');
assert.deepEqual(senateSteps.map(id=>byId.get(id).boardMarker.icon),[
  'procedure','procedure','procedure','procedure','amendment','amendment','amendment','amendment','amendment'
]);
assert.equal(byId.get('fia-s1353-house-passed-dec16').boardMarker.icon,'vote');
const receiveS1353=s1353(senateSteps[0]);
assert(!byId.get('memorial-s1353-senate-passed').custodyTrailFlag);
assert(!byId.get(senateSteps[0]).custodyTrailFlag,'receipt is the handoff edge, not a car on the flagged trail');
assert(byId.get('fia-s1353-house-text-dec16').custodyTrailFlag);
assert(senateSteps.slice(1).every(id=>byId.get(id).custodyTrailFlag));
assert.equal(data.custodyWatchFocus[senateSteps[3]].group,data.custodyWatchFocus['fia-s1353-house-passed-dec16'].group);
assert(data.custodyWatchFocus[senateSteps[3]].priority>0);
const receivedRoute=lookup(receiveS1353,senateSteps[0]);
assert.equal(receiveS1353.trains.get('s1353').at,'sf','only recorded receipt returns S. 1353 to the Senate');
assert.equal(receivedRoute.vote,null,'the earlier House vote does not ride the receipt arrow');
assert(receiveS1353.routes.get('hf:sf').events.some(r=>r.event.id===senateSteps[0]));
for(const [index,id] of senateSteps.slice(1).entries()){
  const result=s1353(id), train=result.trains.get('s1353');
  assert.equal(train.at,'sf','a motion or amendment proposal does not move the bill');
  assert.equal(train.editions.at(-1).stamp.id,'fia-s1353-house-text-dec16','all proposed changes leave the House version current');
  assert.equal(train.editions.length,4);
  assert.deepEqual(train.parked.get('sf').procedure.map(e=>e.id),senateSteps.slice(1,index+2));
  assert(!train.parked.get('sf').decisions.some(e=>senateSteps.includes(e.id)),'a proposal is not a vote or concurrence');
}
assert(!s1353Vote.routes.get('hf:sf')?.events.some(r=>r.event.id===senateSteps[0]),'rewind hides the later receipt');
console.log('S. 1353 Senate handoff is distinct from House vote, proposals and concurrence.');
const acceptedId='fia-s1353-senate-concurred-dec20';
const accepted=s1353(acceptedId), acceptedTrain=accepted.trains.get('s1353');
assert.equal(acceptedTrain.at,'sf','concurrence alone does not establish a handoff');
assert.equal(acceptedTrain.editions.at(-1).stamp.id,'fia-s1353-house-text-dec16');
assert.equal(acceptedTrain.editions.length,4,'concurrence does not create a text edition');
assert(acceptedTrain.parked.get('sf').decisions.some(event=>event.id===acceptedId));
assert(!accepted.routes.get('sf:se').events.some(route=>route.billKey==='s1353'));
for(const id of senateSteps.slice(2,4)){
  assert.equal(data.custodyWatchFocus[id].until,acceptedId);
}
const withdrawalsId='fia-s1353-senate-thune-withdrawals-dec20';
const withdrawals=s1353(withdrawalsId).trains.get('s1353');
assert.equal(withdrawals.editions.at(-1).stamp.id,'fia-s1353-house-text-dec16',
  'withdrawing the motions leaves the House text intact');
assert(!withdrawals.parked.get('sf').decisions.some(event=>event.id===acceptedId),
  'withdrawal precedes the concurrence vote');
for(const id of senateSteps.slice(4)){
  assert.equal(data.custodyWatchFocus[id].until,withdrawalsId);
  assert.equal(byId.get(id).custodyProposalDisposition.record,withdrawalsId);
}
