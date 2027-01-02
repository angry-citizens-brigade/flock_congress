(() => {
  'use strict';
  // The topology models places that can hold a measure, not milestones.
  function actionEvidence(event,people,snapshot){
    const debate=event.debateTurns;
    const partial=debate?.status==='partial';
    const turns=!debate?(event.verifiedActors??[]).filter(t=>people[t.personId]&&t.action&&/^https:\/\//.test(t.source??'')).map(t=>{
      const person=people[t.personId], funding=person.campaignSupport;
      const checked=funding?.checkedOn??snapshot?.checkedOn;
      const israelSupport=funding&&checked?{amount:funding.amountUsd,source:funding.source,period:'snapshot checked '+checked+'; coverage period not specified',methodologySource:snapshot?.methodology}:null;
      return {...t,speaker:person.name,israelSupport};
    }):['partial','verified'].includes(debate?.status)
      ? (debate.turns??[]).filter(t=>t.speaker&&/^https:\/\//.test(t.source??'')) : [];
    const bySpeaker=new Map(turns.filter(t=>people[t.personId]&&t.israelSupport?.source&&
      t.israelSupport?.period&&t.israelSupport?.amount>0).map(t=>[t.personId,t.israelSupport]));
    return {partial,turns,bySpeaker,qualifying:turns.filter(t=>bySpeaker.has(t.personId)).length};
  }
  const laneLeft=42;
  const nodes={
    hd:[130,234,'House introduction','File or publish a House measure for consideration'],
    hc:[650,234,'House Policy Committee','Receives referrals and considers text'],
    hf:[1170,234,'House Floor','Considers, amends and acts on the measure'],
    he:[1730,234,'House Enrolling Clerk','Prepares the final text of House-origin measures'],
    sd:[130,820,'Senate introduction','File or publish a Senate measure for consideration'],
    sc:[650,820,'Senate Policy Committee','Receives referrals and considers text'],
    sf:[1170,820,'Senate Floor','Considers, amends and acts on the measure'],
    se:[1730,820,'Senate Enrolling Clerk','Prepares the final text of Senate-origin measures'],
    cf:[1730,527,'House–Senate Conference','Optional negotiations between chambers'],
    pr:[2290,527,'President','Receives the final enrolled bill'],
    law:[2850,400,'Becomes law','Enactment is documented'],
    dead:[2850,654,'Does not become law','The measure did not take effect']
  };
  const background=[
    ['hd','hc','Refer to committee'],['sd','sc','Refer to committee'],
    ['hc','hf','Report to the House'],['sc','sf','Report to the Senate'],
    ['hf','he','Send agreed House-origin bill to enrollment'],['sf','se','Send agreed Senate-origin bill to enrollment'],
    ['he','pr','Present House-origin bill'],['se','pr','Present Senate-origin bill'],
    ['pr','law','Sign or become law without signature'],['pr','dead','Pocket veto or veto stands']
  ];
  const direct={
    'house-committee':'hc','house-discharge':'hf','house-floor-access':'hf',house:'hf',
    'house-pass-version':'hf','house-edits':'hf','house-stop':'hf',
    'senate-committee':'sc','senate-floor-access':'sf',senate:'sf','intel-track':'sf',
    'senate-pass-version':'sf','senate-edits':'sf','senate-stop':'sf','senate-filibuster':'sf',
    president:'pr', signed:'law', override:'law', 'veto-holds':'dead'
  };
  const isHouse=label=>/^H\s*\./i.test(label);
  function locationFor(id,label){
    if(id==='draft')return isHouse(label)?'hd':'sd';
    if(id==='enrolled')return isHouse(label)?'he':'se';
    // Agreement unlocks enrollment; it is not evidence of delivery to the clerk.
    return direct[id];
  }
  // A vote is promoted from the local stack only on a matching confirmed receipt.
  const receiptVotes={
    'senate-received-house':'house-passed','ukraine-senate-received':'ukraine-house-passed',
    'organ-house-referral':'House refers to committee',
    'organ-house-report':'Committee reports to House',
    'organ-senate-referral':'organ-house-passed','organ-house-received':'organ-senate-passed',
    'organ-house-funding-received-senate':'organ-house-stopgap-approved'
  };
  const routeLabels={
    'organ-senate-referral':'Senate receives; refers to committee',
    'organ-house-received':'House receives Senate amendment',
    'organ-house-funding-received-senate':'Senate receives House funding text',
    'organ-senate-take-up':'Discharge committee; take up bill',
    'organ-stopgap-signed':'Signs into law'
  };
  const knownDecision=new Set(['organ-house-markup','organ-house-passed','organ-senate-passed','organ-senate-amendment','organ-house-stopgap-approved','organ-senate-stopgap-cloture-passed','organ-senate-stopgap-budget-waiver','organ-senate-stopgap-concurred','organ-house-enrollment-correction']);
  const textIcons=new Set(['draft','amendment','letter']);
  const inferred='Timing not verified';
  const editions={
    'organ-introduced':['Original organ transplant bill','draft'],
    'organ-senate-amendment':['S.Amdt. 7028 · Senate organ transplant text','amendment'],
    'organ-house-stopgap-approved':['Government funding rewrite','frankenstein']
  };
  // Keep context only when it explains the current action. This list affects
  // visibility, not the chronological evidence store or the text train.
  const stepContext={
    'organ-house-passed':['organ-house-take-up'],
    'organ-senate-passed':['organ-senate-amendment']
  };
  const organHeadline={
    'organ-introduced':['H.R. 1520 - Original organ transplant bill - introduced in the House'],
    'house-funding-substitute-1520':['Same bill number, new proposal','The House published a temporary government funding rewrite. It is not yet the approved text.'],
    'organ-house-stopgap-approved':['House approves the government funding rewrite','Still H.R. 1520. The transplant protections are now in Division G; the Senate has not yet agreed.'],
    'organ-house-enrollment-correction':['House agrees to a separate title change','Rep. Dan Newhouse brought H.Con.Res. 128 to the House floor. The House agreed without objection. H.R. 1520 stays in the Senate.'],
    'organ-correction-senate-received':['Senate receives H.Con.Res. 128 · Changes H.R. 1520’s title','The House requests Senate agreement on the title correction. This message does not move H.R. 1520.'],
    'organ-correction-senate-agreed':['Senate agrees to H.Con.Res. 128 by unanimous consent · Changes H.R. 1520’s title','Both chambers approved the title correction. It applies when the House Clerk prepares the final copy; the funding text is unchanged.'],
    'organ-house-funding-received-senate':['Senate receives the House funding rewrite','The Senate then took it up without objection. It had not agreed to the text.'],
    'organ-senate-stopgap-cloture-filed':['Sen. Thune (R–SD) files to end debate on accepting the House funding text','The Senate already had the text. Filing did not move it or approve it.'],
    'organ-senate-stopgap-cloture-passed':['Senate ends debate, 85–14','The bill stays on the Senate floor. This was not approval of the text.'],
    'organ-senate-stopgap-budget-waiver':['Senate waives the budget objection, 70–25','The bill stays on the Senate floor. A separate vote still decides the text.'],
    'organ-senate-stopgap-concurred':['Senate accepts the House text, 82–14','Both chambers now agree. The House enrolling clerk prepares the final copy; the delivery time is not established here.'],
    'organ-stopgap-signed':['President signs H.R. 1520 into law','Congress records delivery on Dec. 11 without a clock time. The Speaker signed the enrolled bill Dec. 11, with no clock time reported. The President signed on Dec. 12.']
  };
  // Reviewed custody readings for the existing defense and intelligence records.
  // These override the numbered board's process stages, which also include
  // debate gates and proposals that do not transfer custody.
  const standaloneBills={'iran-withdrawal':{label:'H.Con.Res. 126',shortName:'Iran withdrawal',act:'neutral'}};
  const billOf=(data,key)=>data.billColors[key]??standaloneBills[key];
  // Format badge faces only. The original bill code stays the identifier.
  function sourceBillLabel(data,code,key){
    const bill=billOf(data,key)??Object.values({...data.billColors,...standaloneBills}).find(b=>b.label===code);
    return bill?.shortName?code+' · '+bill.shortName:code;
  }
  const defenseStops={
    'arms-sale32-introduced':{bill:'arms-sale32',seed:true,to:'sd',edition:['Introduced disapproval resolution','draft']},
    'arms-sale32-referred':{bill:'arms-sale32',seed:true,from:'sd',to:'sc',label:'Senate reads twice and refers to Foreign Relations'},
    'arms-sale32-motion':{bill:'arms-sale32',stay:true,local:'sc',focus:'sc'},
    'arms-sale32-rejected':{bill:'arms-sale32',stay:true,local:'sc',focus:'sc'},
    'arms-sale138-introduced':{bill:'arms-sale138',seed:true,to:'sd',edition:['Introduced disapproval resolution','draft']},
    'arms-sale138-referred':{bill:'arms-sale138',seed:true,from:'sd',to:'sc',label:'Senate reads twice and refers to Foreign Relations'},
    'arms-sale138-motion':{bill:'arms-sale138',stay:true,local:'sc',focus:'sc'},
    'arms-sale138-rejected':{bill:'arms-sale138',stay:true,local:'sc',focus:'sc'},
    'iran-withdrawal-house-introduced':{bill:'iran-withdrawal',seed:true,to:'hd',edition:['Introduced withdrawal resolution','draft']},
    'iran-withdrawal-house-referred':{bill:'iran-withdrawal',seed:true,to:'hc',label:'Referred to House Foreign Affairs',
      context:'H.Con.Res. 126 goes to House Foreign Affairs for review. This is not committee approval or an amendment to the defense bill.'},
    'iran-withdrawal-house-debate-consent':{bill:'iran-withdrawal',stay:true,focus:'hf',action:'House sets debate without objection',
      context:'The House set terms for future consideration. This was not a committee report, a transfer, or a passage vote.'},
    'iran-withdrawal-house-taken-up':{bill:'iran-withdrawal',seed:true,to:'hf',label:'House takes up H.Con.Res. 126 under its floor order',
      context:'The floor order opened consideration. No Foreign Affairs Committee approval is recorded.'},
    'iran-withdrawal-house-passed':{bill:'iran-withdrawal',seed:true,to:'hf',edition:['House-approved resolution','draft'],
      action:'House agrees to H.Con.Res. 126',context:'This was the House vote on the resolution. It was not a vote on the defense bill or a funding cutoff.'},
    'iran-withdrawal-senate-referred':{bill:'iran-withdrawal',seed:true,from:'hf',to:'sc',label:'Senate receives H.Con.Res. 126 and refers it to Foreign Relations',
      context:'Referral is not a Senate vote. The resolution remains with Senate Foreign Relations.'},
    'house-ndaa-introduced':{edition:['Introduced House text','draft']},
    'house-draft':{edition:['House committee-reported text','draft'],to:'hf',label:'Armed Services reports H.R. 8800',
      context:'The committee reported the bill to the House. This does not start floor debate.'},
    'house-passed':{edition:['House-passed text','draft'],action:'House passes H.R. 8800',
      context:'The House passed its own text. The Senate receipt is a separate step.'},
    'senate-received-house':{label:'Senate receives the House-passed H.R. 8800',
      context:'The Senate received the House-passed text. No Senate vote or start of debate is recorded at this stop.'},
    'senate-bill-original':{to:'sc',edition:['Original Senate defense bill','draft'],
      context:'This original bill came from Senate Armed Services. Its same-day print is a text reference, not a separate introduction or referral.'},
    'senate-bill':{from:'sc',to:'sf',label:'S. 4784 reported and placed on calendar',
      context:'The Senate Armed Services Committee reported an original bill. Calendar placement is not floor debate or passage.'},
    'intel-bill-original':{to:'sc',edition:['Original Senate intelligence bill','draft'],
      context:'This is the Intelligence Committee’s original bill from the same-day print. No separate pre-vote publication is verified.'},
    'intel-bill-committee-vote':{stay:true,local:'sc',
      context:'The Intelligence Committee voted to report its own bill. The full Senate did not vote.'},
    'intel-bill':{from:'sc',to:'sf',label:'S. 4615 reported and placed on calendar',
      headline:'Senate committee reports S. 4615; it is placed on the calendar',
      context:'This standalone bill can be taken up separately. Calendar placement is not floor debate or passage.'},
    'senate-6574':{proposal:'S.Amdt. 6574 · Submitted'},
    'senate-6691':{proposal:'S.Amdt. 6691 · Submitted'},
    'luna-submitted-1393':{proposal:'No. 1393 · Submitted'},
    'luna-submitted-1394':{proposal:'No. 1394 · Submitted'},
    'luna-edits':{action:'Luna’s floor amendments 319 and 320'},
    'luna-floor-319':{action:'No. 1393 (floor No. 319) · Adopted in a group'},
    'luna-floor-320':{action:'No. 1394 (floor No. 320) · Adopted in a group'},
    'ukraine-bill-introduced':{edition:['Introduced Ukraine text','draft']},
    'ukraine-introduced':{label:'Referred to nine House committees',context:'Referral sends the bill to committees; it does not recommend passage.'},
    'ukraine-rule-proposed':{action:'H.Res. 518 · Debate rule introduced',context:'A separate resolution proposes how the House would debate H.R. 2913.'},
    'ukraine-rule-introduced':{action:'H.Res. 518 · Referred to House Rules',context:'The debate rule, not H.R. 2913, goes to the Rules Committee.'},
    'ukraine-petition':{action:'Discharge Petition No. 8 · Opened',context:'The petition asks to get H.Res. 518 out of the Rules Committee; it does not move H.R. 2913.'},
    'ukraine-petition-threshold':{action:'Discharge Petition No. 8 · 218 signatures'},
    'ukraine-discharge-vote':{action:'H.Res. 518 · Discharged from Rules',context:'The House took the debate rule out of committee, not the Ukraine bill.'},
    'ukraine-rule-vote':{label:'H.Res. 518 adopted; House takes up H.R. 2913',bypassReport:true,routeVote:true,
      context:'Adopting the debate rule brought the bill to the House floor. A separate vote passed the bill.'},
    'ukraine-house-passed':{edition:['House-passed Ukraine text','draft'],action:'House passes H.R. 2913',
      context:'The House passed the bill. The Senate receipt is a separate stop.'},
    'ukraine-senate-received':{label:'Senate receives the House-passed H.R. 2913',
      context:'The Senate received the House text. Receipt did not begin debate or pass the bill.'},
    'ukraine-senate-first-reading':{action:'First reading · H.R. 2913',context:'The clerk read the title. The Senate did not take up the bill.'},
    'ukraine-senate-calendar':{action:'Second reading · Calendar No. 462',context:'Calendar placement makes the bill available for consideration. It does not start debate.'},
    'senate-procedure':{action:'H.R. 2913 · Cloture filed · Request to take up bill for debate',context:'A motion to limit debate on whether to take up the bill. This is neither the cloture vote nor a vote on passage.'},
    'senate-2913-cloture':{action:'H.R. 2913 · Cloture vote postponed · Taking up bill for debate',icon:'scheduled-vote'},
    'senate-2913-rescheduled':{action:'H.R. 2913 · Cloture vote rescheduled · Taking up bill for debate',icon:'scheduled-vote',
      context:'The vote was listed second in a series starting at 11:45 a.m. Eastern. This was not its exact start time or its result.'},
    'senate-2913-cloture-failed':{action:'H.R. 2913 · Cloture failed · Request to take up bill for debate',context:'The motion needed 60 yes votes. The Senate did not take up H.R. 2913 or vote on passage.'},
    'memorial-s1353-introduced':{bill:'s1353',seed:true,to:'sd',edition:['Introduced memorial text','draft']},
    'memorial-s1353-senate-referred':{bill:'s1353',seed:true,to:'sc',label:'Senate refers S. 1353 to Energy and Natural Resources'},
    'memorial-s1353-hearing':{bill:'s1353',action:'S. 1353 · Subcommittee hearing',icon:'hearing'},
    'memorial-s1353-ordered-reported':{bill:'s1353',action:'S. 1353 · Committee orders report'},
    'memorial-s1353-reported':{bill:'s1353',seed:true,from:'sc',to:'sf',label:'S. 1353 reported amended · Calendar 475',
      edition:['Committee-reported memorial text','draft']},
    'memorial-s1353-committee-amendment':{bill:'s1353',action:'S. 1353 · Senate agrees to committee amendment',icon:'amendment'},
    'memorial-s1353-senate-passed':{bill:'s1353',seed:true,stay:true,edition:['Version of text passed by the Senate','draft'],
      action:'S. 1353 · Senate passes memorial bill without objection'},
    'memorial-s1353-house-received':{bill:'s1353',seed:true,from:'sf',to:'hf',label:'House receives Senate text · held at the desk',
      context:'Receipt changes chambers, not the text or its approval. The House held it at the desk; no floor debate occurred at receipt.'},
    'fia-s1353-house-text-dec16':{bill:'s1353',seed:true,stay:true,edition:['S. 1353 · House text adds surveillance','frankenstein'],
      context:'The posted House print retains the memorial and adds surveillance. It is not a vote and does not amend the Senate-approved copy.'},
    'fia-s1353-house-motion-dec16':{bill:'s1353',action:'S. 1353 · Fast-track motion'},
    'fia-s1353-house-debate-dec16':{bill:'s1353',action:'S. 1353 · House debate',icon:'floor-debate'},
    'fia-s1353-presented-dec21':{bill:'s1353',seed:true,to:'pr',observe:true,action:'S. 1353 · Presented to President',context:'Presentment is documented; exact route and time are unknown.'},
    'fia-s1353-enrolled-dec22':{bill:'s1353',seed:true,stay:true,editionOnly:true,edition:['S. 1353 · Enrolled text','draft'],
      context:'The public print records the final wording, not another transfer after presentment.'},
    'fia-s1353-house-passed-dec16':{bill:'s1353',action:'S. 1353 · House passes the amended bill',
      context:'The House vote does not move the train to the Senate. A Senate receipt or agreement needs its own official record.'},
    'fia-11245-house-print-dec16':{bill:'fia',seed:true,stay:true,edition:['H.R. 11245 · Fast-track draft','draft'],
      context:'Posted House draft. Publication did not move the bill or pass it.'},
    'fia-house-introduced':{bill:'fia',seed:true,to:'hd',edition:['Introduced surveillance bill','draft']},
    'fia-house-referred':{bill:'fia',seed:true,to:'hc',label:'House refers H.R. 11245 to the Judiciary and Intelligence Committees'},
    'fia-warrant-rule-vote':{bill:'fia',stay:true,focus:false},
    'ndaa-11244-published':{bill:'ndaa-compromise',seed:true,to:'hd',edition:['Introduced defense package','frankenstein'],
      context:'The introduced package already includes Division F. The 6:49 p.m. Eastern timestamp is for the House text posting, not the formal introduction or referral.'},
    'ndaa-11244-house-referral':{bill:'ndaa-compromise',seed:true,from:'hd',to:'hc',
      label:'Referred to Armed Services and Budget',
      context:'The House referred the introduced bill on Dec. 8. The official record does not give a referral time.'},
    'ndaa-11244-rules':{bill:'ndaa-compromise',stay:true,focus:false,
      context:'The House Rules Committee met to set terms for debate. That meeting did not move or pass H.R. 11244.'},
    'ndaa-11244-rule-recommended':{bill:'ndaa-compromise',stay:true,focus:false,
      context:'The Rules Committee recommended a debate rule. The bill remains at its last documented custody stop.'},
    'ndaa-11244-crow-rule-vote-430':{bill:'ndaa-compromise',stay:true,focus:false},
    'ndaa-11244-crow-rule-vote-439':{bill:'ndaa-compromise',stay:true,focus:false},
    'ndaa-1699-rule-recommended':{bill:'ndaa-compromise',stay:true,focus:false},
    'ndaa-1699-previous-question':{bill:'ndaa-compromise',stay:true,focus:'hf',
      context:'The House ordered a vote on the proposed rule, without adopting it or passing the bill.'},
    'ndaa-1699-rule-rejected':{bill:'ndaa-compromise',stay:true,focus:'hf',
      context:'The rule failed, not the defense bill. It did not move H.R. 11244 or give effect to its directions for H.R. 2306.'},
    'ndaa-11244-rule-rejected':{bill:'ndaa-compromise',stay:true,focus:'hf',
      context:'The full House rejected the debate rule, not the defense bill. H.R. 11244 does not move, and H.R. 11245 is not added.'}
  };
  // A public draft can originate in a chamber without a verified formal
  // filing, a bill to carry it, or a transfer to another holder.
  const draftOrigins={
    'iran-funding-draft':'sd',
    'iran-house-cutoff-draft':'hd',
    'war-powers-iran-120th-draft':'hd',
    'war-powers-cuba-120th-draft':'hd'
  };
  const custodyBill=e=>e?.custodySpeech?.alongside?.[0]??defenseStops[e?.id]?.bill??e?.boardMarker?.billKey??e?.stageBadge?.billKey??e?.lane;
  // A debate rule is a distinct record, not the default face for a process step.
  function procedureIcon(event,fallback='procedure'){
    const rule=event.stageBadge?.kind==='debate-rules'||event.ukraineBadge?.kind==='debate-rules';
    if(rule)return 'debate-rules';
    if(event.custodyKind==='procedure'&&event.boardMarker?.icon==='amendment')return 'amendment';
    return fallback;
  }
  const defenseBills=new Set(['house','senate','intel','ndaa-compromise']);
  function voteCounts(e){
    if(e.backboneRoll)return [e.backboneRoll.yea,e.backboneRoll.nay];
    if(e.rollCall?.byParty){
      const parties=Object.values(e.rollCall.byParty);
      if(parties.length&&parties.every(p=>Number.isInteger(p.yes)&&Number.isInteger(p.no)))
        return ['yes','no'].map(key=>parties.reduce((n,p)=>n+p[key],0));
    }
    const match=e.recordedVote?.tally?.match(/\b(\d+) yes, (\d+) no\b/);
    if(match)return match.slice(1).map(Number);
    // The Organ committee's official report supplies this count without roll-call data.
    return e.id==='organ-house-markup'?[46,1]:null;
  }
  function voteLabel(e,label){
    const counts=voteCounts(e);
    if(counts){
      const [yes,no]=counts,pair=yes+' yes, '+no+' no';
      const short=new RegExp('\\b'+yes+'[–-]'+no+'\\b');
      return short.test(label)?label.replace(short,pair):label+' · '+pair;
    }
    const method=e.voteMethod==='voice'?'Voice vote':
      ['organ-senate-amendment','organ-senate-passed'].includes(e.id)?'Without objection':null;
    return method&&!label.toLowerCase().includes(method.toLowerCase())?label+' · '+method:label;
  }
  function localLabel(e){
    const label=voteLabel(e,defenseStops[e.id]?.action??e.stageBadge?.label??e.boardMarker?.label??e.ukraineBadge?.label??legalLabel(e));
    const badge=e.stageBadge??e.boardMarker??e.ukraineBadge;
    const code=badge?.code;
    return (defenseBills.has(custodyBill(e))||badge?.clotureScope)&&code&&!label.includes(code)?code+' · '+label:label;
  }
  const legalLabel=e=>e?.processLink?.caption??e?.title??e?.status??'Official record';
  const ballot=e=>!!(e?.rollCall||e?.recordedVote||e?.stageBadge?.kind==='vote'||e?.id==='memorial-s1353-senate-passed');
  function model(data,byId,frames,{recordInScope,billInScope,hiddenBillKeys}){
    const trains=new Map(), appearance=new Map(), routes=new Map(background.map(([from,to,label])=>[from+':'+to,{from,to,label,events:[]}]));
    // A holder visit starts at a verified move, not at each replay stop.
    const move=(train,to,event,via)=>{
      train.at=to;train.heldSince=appearance.get(event.id);train.via=via;
    };
    const active=(key)=>!!billOf(data,key)&&billInScope(key)&&!hiddenBillKeys.has(key);
    const add=(from,to,event,kind='routing',vote=null,label=routeLabels[event?.id]??legalLabel(event),billKey=event?.custodyRoute?.billKey??event?.boardMarker?.billKey??event?.lane)=>{
      if(!from||!to||from===to||from==='cf'||to==='cf')return;
      const id=from+':'+to;
      if(!routes.has(id))routes.set(id,{from,to,events:[]});
      const route=routes.get(id);
      if(!route.events.some(x=>x.event?.id===event?.id&&x.label===label))route.events.push({event,kind,vote,label,billKey});
    };
    for(const frame of frames){
      if(frame.prediction||frame.today)continue;
      const events=frame.records.map(id=>byId.get(id)).filter(e=>e&&recordInScope(e));
      for(const event of events)if(!appearance.has(event.id))appearance.set(event.id,appearance.size);
      for(const event of events){
        const c=event.custodyCompanion;
        if(!c||!active(event.lane))continue;
        if(c.stage==='start'&&!trains.has(c.key)){
          trains.set(c.key,{key:c.key,actKey:event.lane,label:c.label,at:'hf',
            heldSince:appearance.get(event.id),parked:new Map(),texts:[],editions:[],proposals:[],record:event,via:null});
        }
        const companion=trains.get(c.key);
        if(c.stage==='receipt'&&companion?.at==='hf'){
          add('hf','sf',event,'routing',null,'Senate receives '+companion.label,event.lane);
          move(companion,'sf',event,['hf','sf']);companion.receipt=event;
        }
        if(c.stage==='agree'&&companion?.at==='sf'){
          companion.agreed=event;companion.via=null;
        }
      }
      const moved=new Set(), handled=new Set();
      // The v2 producer can prove an endpoint without proving a handoff.
      // Park at that observed location; do not add a connector or animation.
      for(const event of events){
        const p=event.backboneObservation,train=trains.get(p?.billKey);
        if(!p||!train||p.routeVerified!==false||!nodes[p.node])continue;
        train.at=p.node;train.via=null;train.heldSince=appearance.get(event.id);
        train.backboneObserved=true;
        if(p.enactment===true&&p.node==='law'){
          train.enactment=event;
          for(const [id,companion] of trains)if(companion.actKey===p.billKey)trains.delete(id);
          handled.add(event.id);
        }
      }

      // Reviewed overrides allow additional methods without inventing routes from
      // captions or because a document happens to name the destination.
      for(const event of events){
        const r=event.custodyRoute, train=trains.get(r?.billKey??event.lane);
        if(!r||!train||!nodes[r.from]||!nodes[r.to]||train.at!==r.from||r.from===r.to||r.from==='cf'||r.to==='cf')continue;
        const vote=byId.get(r.vote);
        add(r.from,r.to,event,r.kind==='outcome'?'outcome':'routing',
          ballot(vote)&&recordInScope(vote)?vote:null,r.label??legalLabel(event),train.key);
        if(vote)for(const pile of train.parked.values())
          pile.decisions=pile.decisions.filter(x=>x.id!==vote.id);
        train.texts=(r.documents??[]).map(id=>byId.get(id)).filter(e=>e&&recordInScope(e))
          .map(e=>({event:e,icon:e.custodyDocumentKind??'draft',label:e.amendmentCode??e.boardMarker?.code??legalLabel(e)}));
        // Only an explicit, sourced outcome route can establish enactment.
        if(r.to==='law'&&r.kind==='outcome')train.enactment=event;
        move(train,r.to,event,[r.from,r.to]);moved.add(train.key);handled.add(event.id);
      }
      const starts=events.flatMap(event=>{
        const meta=defenseStops[event.id];
        if(event.backboneMessageOnly)return [];
        return meta?.seed?[[meta.bill,{record:event.id}]]:[];
      });
      for(const [key,version] of [...Object.entries(frame.chipStatus??{}),...starts]){
        if(!active(key))continue;
        const bill=billOf(data,key), event=byId.get(version.record)??events[0];
        if(!event||!recordInScope(event)||handled.has(event.id)||event.backboneMessageOnly)continue;
        let train=trains.get(key);
        const reviewed=defenseStops[event.id];
        const target=reviewed?.to??locationFor(version.node,bill.label);
        if(!train){
          if(!target)continue;
          train={key,label:bill.label,at:target,heldSince:appearance.get(event.id),parked:new Map(),texts:[],editions:[],proposals:[],record:event,via:null};
          trains.set(key,train);
        }
        const old=train.at, bound=byId.get(receiptVotes[event.id]);
        if(reviewed?.edition){
          const [label,icon]=reviewed.edition;
          if(!train.editions.some(v=>v.stamp.id===event.id))train.editions.push({stamp:event,record:event,label,icon});
        }else if(key==='organ'&&editions[event.id]){
          const [label,icon]=editions[event.id];
          train.editions.push({stamp:event,record:byId.get(version.textRecord)??event,label,icon});
          if(event.id==='organ-house-stopgap-approved')train.proposed=null;
        }
        if(reviewed?.editionOnly){handled.add(event.id);train.via=null;continue;}
        if(event.id==='organ-stopgap-signed'){
          const clerk=isHouse(bill.label)?'he':'se';
          add(old,clerk,event,'inferred',null,'Speaker signed enrolled bill Dec. 11 · Time not listed',key);
          add(clerk,'pr',event,'inferred',null,'Presented Dec. 11 · Time not listed',key);
          add('pr','law',event,'outcome',null,'Signs into law',key);
          for(const [id,companion] of trains)if(companion.actKey===key)trains.delete(id);
          train.enactment=event;
          move(train,'law',event,[old,clerk,'pr','law']);handled.add(event.id);moved.add(key);
        }else if(event.backbonePublicationOnly&&train.backboneObserved){
          train.via=null; // Public print does not return text to a prior holder.
        }else if(reviewed?.observe&&target!==old){
          // A source establishes the holder, but not the physical route.
          // Place statically so the timeline never invents a connector traversal.
          move(train,target,event,null);moved.add(key);
        }else if(reviewed?.from&&target!==old){
          // The record can establish an exact handoff without establishing its time.
          add(reviewed.from,target,event,'routing',null,reviewed.label,key);
          move(train,target,event,old===reviewed.from?[old,target]:null);moved.add(key);handled.add(event.id);
        }else if(!reviewed?.stay&&target&&target!==old){
          // Legacy nodes sometimes mark a vote, not a transfer. Cross-chamber
          // movement requires an explicit receipt or a reviewed custody record.
          const cross=old[0]!==target[0];
          if(!cross||event.processLink?.handoff||bound){
            add(old,target,event,'routing',bound&&ballot(bound)?bound:null,reviewed?.label??routeLabels[event.id]??legalLabel(event),key);
            if(bound)for(const pile of train.parked.values())
              pile.decisions=pile.decisions.filter(x=>x.id!==bound.id);
            move(train,target,event,[old,target]);moved.add(key);handled.add(event.id);
          }
        }
      }
      for(const e of events){
        const queries=data.letterRequests?.[e.id]?.boardQueries;
        if(queries){
          const references=new Map();
          // Multiple candidate amendments on the same bill are one letter car.
          // A related text that the letter does not identify is not a target.
          for(const [piece,query] of Object.entries(queries))
            for(const {billKey} of query.targets){
              if(!references.has(billKey))references.set(billKey,new Set());
              references.get(billKey).add(piece);
            }
          for(const [billKey,pieces] of references){
            const train=trains.get(billKey);
            if(!train)continue;
            train.letters??=new Map();
            train.letters.set(e.id,{event:e,pieces:[...pieces]});
          }
          continue;
        }
        if((handled.has(e.id)&&!e.custodyFloorActivity)||e.custodyCompanion)continue;
        if(e.custodySpeech||e.custodyFloorActivity){
          // One sourced event, shown next to each tracked defense text.
          // The context markers do not make a motion or move any train.
          for(const key of (e.custodySpeech??e.custodyFloorActivity).alongside){
            const contextualTrain=trains.get(key);
            if(!contextualTrain)continue;
            if(e.custodyEvidenceState||e.custodyDraftPlacement||e.custodyConductWatch){
              // Context records stay at the stage they explain. In particular,
              // a missing or blocked amendment must not ride to enactment.
              contextualTrain.evidence??=new Map();
              if(!contextualTrain.evidence.has(contextualTrain.at))contextualTrain.evidence.set(contextualTrain.at,new Map());
              const records=contextualTrain.evidence.get(contextualTrain.at);
              const placement=e.custodyDraftPlacement;
              const publicDraft=byId.get(placement?.record);
              // Reposition the public reference, not the legislative text.
              // Its original replay stop and evidence panel stay intact.
              if(publicDraft&&publicDraft.date<=e.date)records.set(publicDraft.id,{
                ...publicDraft,custodyEvidenceState:'inferred',custodyPlacementRecord:e.id,
                boardMarker:{...publicDraft.boardMarker,label:placement.label}
              });
              if(!e.custodyPlacementOnly)records.set(e.id,e);
            }else{
              // Put the evidence on the node it describes. A text handoff
              // cannot turn an earlier speech or floor action into a new one.
              const holder=e.custodyFloorActivity?.holder??contextualTrain.at;
              contextualTrain.speeches??=new Map();
              if(!contextualTrain.speeches.has(holder))contextualTrain.speeches.set(holder,new Map());
              contextualTrain.speeches.get(holder).set(e.id,e);
            }
          }
          continue;
        }
        const key=custodyBill(e);
        const train=trains.get(key);
        if(!train)continue;
        if(e.custodySections?.length&&train.editions.some(v=>v.stamp.id===e.id)&&!ballot(e))continue;
        if(e.id==='house-funding-substitute-1520'||defenseStops[e.id]?.proposal){
          if(!train.proposals.some(p=>p.id===e.id))train.proposals.push(e);
          if(e.id==='house-funding-substitute-1520')train.proposed=e;
          continue;
        }
        const at=defenseStops[e.id]?.local??train.at;
        if(!train.parked.has(at))train.parked.set(at,{decisions:[],procedure:[],finalization:[],text:[]});
        const pile=train.parked.get(at);
        const proposedText=byId.get(e.custodyProposalText);
        if(proposedText&&recordInScope(proposedText)&&custodyBill(proposedText)===key){
          // One submission stop, two distinct records: action and exact text.
          appearance.set(proposedText.id,appearance.get(e.id)+.25);
          if(!pile.text.some(x=>x.id===proposedText.id))pile.text.push(proposedText);
        }
        const icon=e.boardMarker?.icon??data.replayEvidence[e.id]?.icon;
        const kind=e.custodyKind==='finalization'?'finalization':e.custodyKind==='procedure'?'procedure':
          ballot(e)||knownDecision.has(e.id)?'decisions':
          textIcons.has(icon)&&e.id!==train.record?.id?'text':'procedure';
        if(e.id!==train.record?.id||kind==='decisions'||kind==='finalization')
          if(!pile[kind].some(x=>x.id===e.id))pile[kind].push(e);
        if(!moved.has(key))train.via=null;
      }
    }
    return {trains,routes,appearance};
  }
  const width=244,height=80,W=3160,H=1130;
  const pos=(id)=>({x:nodes[id][0],y:nodes[id][1]});
  const midpoint=(a,b)=>(a+b)/2;
  const fraction=(a,b,slot,n)=>a+(b-a)*(slot+1)/(n+1);
  function routeLayout(edges,{width:cardWidth=width,height:cardHeight=height}={}){
    const faces=new Map(),peers=new Map(),rails=new Map(),plans=new Map();
    const push=(map,key,item)=>{if(!map.has(key))map.set(key,[]);map.get(key).push(item);};
    const boxes=Object.keys(nodes).map(pos);
    const baseEdges=new Set(background.map(([from,to])=>from+':'+to));
    const laneYs=[...new Set(background.filter(([from,to])=>pos(from).y===pos(to).y)
      .map(([from])=>pos(from).y))].sort((a,b)=>a-b);
    const north=laneYs[0],south=laneYs.at(-1),divider=midpoint(north+cardHeight,south);
    const middle=boxes.filter(box=>box.y<=divider&&box.y+cardHeight>=divider);
    const gapTop=middle.length?Math.min(...middle.map(p=>p.y)):divider;
    const gapBottom=middle.length?Math.max(...middle.map(p=>p.y+cardHeight)):divider;
    const side=(vertical,positive)=>vertical?(positive?'bottom':'top'):(positive?'right':'left');
    for(const {from,to} of edges){
      const id=from+':'+to;
      if(plans.has(id))continue;
      const a=pos(from),b=pos(to);
      const across=a.y!==b.y&&[a.y,b.y].every(y=>y===north||y===south);
      const skips=a.y===b.y&&boxes.some(p=>p.y===a.y&&p.x>Math.min(a.x,b.x)&&p.x<Math.max(a.x,b.x));
      const vertical=a.x===b.x||across||skips;
      const start=side(vertical,skips?a.y>divider:vertical?b.y>a.y:b.x>a.x);
      const end=skips?start:side(vertical,vertical?b.y<a.y:b.x<a.x);
      const plan={id,a,b,vertical,start,end};
      plans.set(id,plan);
      const startFace=from+':'+start,endFace=to+':'+end;
      push(faces,startFace,{plan,key:'p',other:b});
      push(faces,endFace,{plan,key:'q',other:a});
      if(a.x===b.x&&a.y!==b.y){
        push(peers,startFace,endFace);push(peers,endFace,startFace);
      }
      if(across&&a.x!==b.x){
        const corridor=b.y===north?[north+cardHeight,gapTop]:[gapBottom,south];
        push(rails,'y:'+corridor.join(':'),{plan,corridor});
      }else if(skips){
        const corridor=start==='top'?[0,a.y]:[a.y+cardHeight,Math.max(H,south+cardHeight+160)];
        push(rails,'y:'+corridor.join(':'),{plan,corridor});
      }
    }
    const allocated=new Set();
    for(const face of faces.keys()){
      if(allocated.has(face))continue;
      const group=new Set([face]);
      for(const member of group)for(const peer of peers.get(member)??[])group.add(peer);
      const ports=[...group].flatMap(member=>faces.get(member));
      const axis=ports[0].plan.vertical?'x':'y';
      // Aligned facing cards share the same slot grid. If only one side
      // needs a turning lane, reserve that slot on both sides so the
      // straight arrows don't cross into it halfway between the cards.
      const slots=[...new Map(ports.map(port=>[port.plan.id,port])).values()];
      slots.sort((u,v)=>u.other[axis]-v.other[axis]||u.plan.id.localeCompare(v.plan.id));
      const rank=new Map(slots.map(({plan},i)=>[plan.id,i]));
      // Keep the ordinary same-row connection on the cards' centerline.
      // Alternate routes use the space on either side of that line.
      const center=axis==='y'?slots.findIndex(({plan})=>plan.a.y===plan.b.y&&baseEdges.has(plan.id)):-1;
      function portY(at,i){
        const middle=at.y+cardHeight/2;
        if(center<0)return fraction(at.y,at.y+cardHeight,i,slots.length);
        if(i===center)return middle;
        return i<center?fraction(at.y,middle,i,center):
          fraction(middle,at.y+cardHeight,i-center-1,slots.length-center-1);
      }
      for(const {plan,key} of ports){
        const at=key==='p'?plan.a:plan.b,side=key==='p'?plan.start:plan.end;
        const i=rank.get(plan.id);
        plan[key]=plan.vertical
          ?[fraction(at.x,at.x+cardWidth,i,slots.length),at.y+(side==='bottom'?cardHeight:0)]
          :[at.x+(side==='right'?cardWidth:0),portY(at,i)];
      }
      for(const member of group)allocated.add(member);
    }
    for(const slots of rails.values()){
      slots.sort((u,v)=>u.plan.id.localeCompare(v.plan.id));
      slots.forEach(({plan,corridor},i)=>plan.rail=fraction(...corridor,i,slots.length));
    }
    return new Map([...plans].map(([id,{p,q,vertical,rail}])=>{
      if(vertical&&p[0]===q[0]&&rail===undefined)return [id,[p,q]];
      if(vertical){
        const y=rail??midpoint(p[1],q[1]);
        return [id,[p,[p[0],y],[q[0],y],q]];
      }
      const x=midpoint(p[0],q[0]);
      return [id,[p,[x,p[1]],[x,q[1]],q]];
    }));
  }
  function routePoints(via,geometry){
    const legs=via.slice(1).map((to,i)=>({from:via[i],to}));
    const layout=geometry??routeLayout(legs);
    return legs.flatMap(({from,to})=>layout.get(from+':'+to));
  }
  function labelAnchor(path,from,to){
    const first=path[0],last=path.at(-1);
    // On a same-row route use the center of the horizontal gap. For a
    // cornered route use the center of its middle corridor, not an endpoint.
    const horizontal=first[1]===last[1]&&path[1][1]===first[1]
      ||pos(from).y===pos(to).y&&first[0]!==last[0]&&path[1][0]!==first[0];
    if(horizontal)return {lx:midpoint(first[0],last[0]),ly:Math.min(first[1],last[1]),alignment:'horizontal'};
    const a=path.length===2?first:path[1],b=path.length===2?last:path[2];
    return {lx:midpoint(a[0],b[0]),ly:midpoint(a[1],b[1]),alignment:a[0]===b[0]?'vertical':'horizontal'};
  }
  function motionFrames(waypoints,end){
    const path=waypoints.filter(([x,y],i)=>!i||x!==waypoints[i-1][0]||y!==waypoints[i-1][1]);
    const lengths=[0];
    for(let i=1;i<path.length;i++)lengths.push(lengths.at(-1)+Math.hypot(path[i][0]-path[i-1][0],path[i][1]-path[i-1][1]));
    const length=lengths.at(-1)||1;
    return path.map(([x,y],i)=>({offset:lengths[i]/length,
      transform:'translate('+(x-end[0])+'px,'+(y-end[1])+'px)'}));
  }
  function bindBoardGestures({viewport,panButton,getScale,zoom,zoomIn}){
    let gestureStartScale=null,touchPinch=null,drag=null,suppressClick=false;
    viewport.addEventListener('wheel',event=>{
      // Keep horizontal gestures and Shift-scroll available for panning.
      // Chromium and Firefox report trackpad pinch as a wheel event with Ctrl set.
      if(!event.ctrlKey&&(event.shiftKey||Math.abs(event.deltaX)>Math.abs(event.deltaY)))return;
      if(!event.deltaY)return;
      event.preventDefault();
      if(gestureStartScale!==null)return;
      const unit=event.deltaMode===1?16:event.deltaMode===2?viewport.clientHeight:1;
      const delta=Math.max(-120,Math.min(120,event.deltaY*unit));
      zoom(getScale()*Math.exp(-delta*(event.ctrlKey ? .012 : .0035)),false,event);
    },{passive:false});
    // Touchscreen pinch is board-local. One finger still scrolls/pans natively.
    const pinchPoint=touches=>({
      clientX:(touches[0].clientX+touches[1].clientX)/2,
      clientY:(touches[0].clientY+touches[1].clientY)/2,
      span:Math.hypot(touches[0].clientX-touches[1].clientX,touches[0].clientY-touches[1].clientY)
    });
    viewport.addEventListener('touchstart',event=>{
      if(event.touches.length!==2)return;
      const point=pinchPoint(event.touches);
      if(!point.span)return;
      event.preventDefault();
      gestureStartScale=null;
      touchPinch={span:point.span,scale:getScale()};
    },{passive:false});
    viewport.addEventListener('touchmove',event=>{
      if(!touchPinch||event.touches.length!==2)return;
      event.preventDefault();
      const point=pinchPoint(event.touches);
      zoom(touchPinch.scale*point.span/touchPinch.span,false,point);
    },{passive:false});
    for(const type of ['touchend','touchcancel'])
      viewport.addEventListener(type,()=>{touchPinch=null;},{passive:true});
    // Safari offers separate gesture events for a trackpad pinch.
    viewport.addEventListener('gesturestart',event=>{
      event.preventDefault();
      if(!touchPinch)gestureStartScale=getScale();
    },{passive:false});
    viewport.addEventListener('gesturechange',event=>{
      if(gestureStartScale===null)return;
      event.preventDefault();
      if(Number.isFinite(event.scale))zoom(gestureStartScale*event.scale,false,event);
    },{passive:false});
    viewport.addEventListener('gestureend',event=>{
      if(gestureStartScale===null)return;
      event.preventDefault();
      gestureStartScale=null;
    },{passive:false});
    function endDrag(event){
      if(!drag||(event&&event.pointerId!==drag.id))return;
      if(drag.moved)suppressClick=true;
      const id=drag.id;drag=null;
      if(viewport.hasPointerCapture(id))viewport.releasePointerCapture(id);
      viewport.classList.remove('board-pressing','board-dragging');
    }
    function setPan(enabled){
      endDrag();
      panButton.setAttribute('aria-pressed',String(enabled));
      viewport.classList.toggle('board-panning',enabled);
    }
    panButton.addEventListener('click',()=>{if(!viewport.hidden)setPan(panButton.getAttribute('aria-pressed')!=='true');});
    addEventListener('keydown',event=>{
      if(event.key==='Escape'&&!viewport.hidden&&panButton.getAttribute('aria-pressed')==='true'&&!viewport.ownerDocument.querySelector('dialog[open]'))setPan(false);
    });
    viewport.addEventListener('pointerdown',event=>{
      suppressClick=false;
      if(event.pointerType!=='mouse'||event.button!==0||drag||
         event.shiftKey||event.metaKey||event.ctrlKey||event.altKey)return;
      const frame=viewport.getBoundingClientRect();
      if(event.clientX>=frame.left+viewport.clientLeft+viewport.clientWidth||
         event.clientY>=frame.top+viewport.clientTop+viewport.clientHeight)return;
      if(viewport.scrollWidth<=viewport.clientWidth&&viewport.scrollHeight<=viewport.clientHeight)return;
      if(event.target.closest?.('.custody-note'))return;
      drag={id:event.pointerId,x:event.clientX,y:event.clientY,
        left:viewport.scrollLeft,top:viewport.scrollTop,moved:false};
      viewport.classList.add('board-pressing');
    });
    addEventListener('pointermove',event=>{
      if(!drag||event.pointerId!==drag.id)return;
      if(!(event.buttons&1)){endDrag(event);return;}
      const dx=event.clientX-drag.x,dy=event.clientY-drag.y;
      if(!drag.moved){
        if(Math.hypot(dx,dy)<5)return;
        drag.moved=true;
        try{viewport.setPointerCapture(event.pointerId);}catch(error){if(error.name!=='NotFoundError')throw error;}
        viewport.classList.add('board-dragging');
      }
      if(event.cancelable)event.preventDefault();
      viewport.scrollLeft=drag.left-dx;
      viewport.scrollTop=drag.top-dy;
    },{passive:false});
    addEventListener('pointerup',endDrag);
    addEventListener('pointercancel',endDrag);
    addEventListener('blur',()=>endDrag());
    viewport.addEventListener('lostpointercapture',endDrag);
    viewport.addEventListener('click',event=>{
      if(!suppressClick||event.detail===0)return;
      suppressClick=false;
      event.preventDefault();event.stopImmediatePropagation();
    },true);
    viewport.addEventListener('dblclick',event=>{
      if(event.button!==0||event.shiftKey||event.metaKey||event.ctrlKey||event.altKey||
         event.target.closest?.('button,a,input,select,textarea,[role="button"]'))return;
      event.preventDefault();
      zoomIn();
    });
    return {setPan,endDrag};

  }
  function conductIcon(){
    const mark=document.createElement('span');
    mark.className='conduct-exclamation';
    mark.textContent='!';
    mark.setAttribute('aria-hidden','true');
    return mark;
  }
  function flagConduct(badge,event){
    if(!event?.custodyConductWatch||badge.querySelector(':scope > .conduct-exclamation'))return;
    badge.prepend(conductIcon());
    badge.dataset.custodyPinnedAtEvent='';
  }
  // Desktop uses a board-scrolling overlay extending up/right from
  // the compact badge; phones use the center of the visible board.
  function badgeExpansionPlacement(rect,view,size={width:0,height:0},center=false){
    const inset=8;
    const left=view.left+inset,right=view.right-inset,top=view.top+inset,bottom=view.bottom-inset;
    const roomWidth=Math.max(1,right-left),roomHeight=Math.max(1,bottom-top);
    const cx=(left+right)/2,cy=(top+bottom)/2;
    const xDirection=cx>=((rect.left+rect.right)/2)?'right':'left';
    const yDirection=cy>=((rect.top+rect.bottom)/2)?'down':'up';
    const maxWidth=center?roomWidth:760,maxHeight=center?roomHeight:Infinity;
    const width=Math.min(size.width,maxWidth),height=Math.min(size.height,maxHeight);
    const x=center?cx-width/2:rect.left;
    const y=center?cy-height/2:rect.top-height;
    return {x,y,width,height,xDirection,yDirection,maxWidth,maxHeight};
  }
  function compactBadgeDate(date,today,showYear){
    const months=['Jan.','Feb.','Mar.','Apr.','May.','Jun.','Jul.','Aug.','Sep.','Oct.','Nov.','Dec.'];
    const match=/^(\d{4})-(0[1-9]|1[0-2])-(0[1-9]|[12]\d|3[01])$/.exec(date??'');
    if(!match)return {plain:'Date unknown',display:'Date unknown'};
    const [,year,month,day]=match;
    // Preserve the existing punctuation in the atlas's short month label.
    const plain=months[Number(month)-1]+' '+Number(day);
    const full=plain+" '"+year.slice(-2);
    return {plain,full,display:(showYear??(today?.slice(0,4)&&year!==today.slice(0,4)))?full:plain};
  }
  function withBadgeDate(text,date,today,showYear){
    const {plain,full,display}=compactBadgeDate(date,today,showYear);
    // Accept either existing form so a contextual train label can add or
    // remove the suffix without duplicating the date.
    for(const prefix of [full,plain].filter(Boolean)){
      if(text===prefix)return display;
      if(text.startsWith(prefix+' · '))return display+text.slice(prefix.length);
    }
    return [display,text].filter(Boolean).join(' · ');
  }
  const badgeSelector='button[data-event]:not([data-custody-insertions],[data-custody-section-count])';
  function stageKey(badge){
    if(badge.closest('.custody-context'))return JSON.stringify(['context',badge.dataset.event,'record']);
    if(badge.closest('.custody-draft-origin'))return JSON.stringify(['draft-origin',badge.dataset.event,'amendment']);
    const labels=badge.closest('[data-custody-labels]');
    if(labels){
      const edge=labels.dataset.custodyLabels;
      const role=badge.classList.contains('custody-edge-vote')?'vote':badge.textContent.trim();
      return JSON.stringify(['edge',edge,badge.dataset.event,role]);
    }
    const bill=badge.dataset.custodyCompanion??badge.closest('[data-bill]')?.dataset.bill;
    const role=badge.dataset.custodyVersion??badge.querySelector('[data-icon]')?.dataset.icon;
    return JSON.stringify(['train',bill,badge.dataset.event,role]);
  }
  function crossingGaps(start,end,covered,minimum){
    const lo=Math.min(start,end),hi=Math.max(start,end);
    const blocks=covered.map(([a,b])=>[Math.max(lo,a),Math.min(hi,b)])
      .filter(([a,b])=>a<b).sort((a,b)=>a[0]-b[0]);
    const gaps=[];let left=lo;
    for(const [a,b] of [...blocks,[hi,hi]]){
      if(a-left>=minimum)gaps.push({lo:left,hi:a,mid:(left+a)/2});
      left=Math.max(left,b);
    }
    return gaps;
  }
  function textSourceStates(frames,byId,target,recordInScope){
    const donors=byId.get(target)?.textSources??[];
    const removed=new Map();
    for(const [step,frame] of frames.entries()){
      if(frame.prediction||frame.today)continue;
      for(const id of frame.records??[]){
        const event=byId.get(id);
        // Curated only from a verified resulting edition, not a proposed strike
        // or a procedural vote. No inferred removal based on a reused number.
        if(!event||!recordInScope(event)||!event.sources?.length)continue;
        for(const change of event.custodyTextSourceChanges??[]){
          if(change.target!==target||!donors.some(source=>source.record===change.source))continue;
          if(change.status==='removed')removed.set(change.source,{event,step});
          else if(change.status==='restored')removed.delete(change.source);
        }
      }
    }
    return donors.flatMap(source=>{
      const strike=removed.get(source.record);
      if(strike&&strike.step<frames.length-1)return [];
      return [{source,removedBy:strike?.event??null}];
    });
  }
  function mount({board,legacy,navAnchor,badgeVisibility,fogButton,panButton,data,byId,el,btn,stripMarkup,recordInScope,billInScope,hiddenBillKeys,textSourceOperationIcon,circuitPath,activeActs=()=>[],realToday=()=>'',actsForRecord=()=>[],onRender=()=>{},onManualFit=()=>{}}){
    const open=new URLSearchParams(location.search).get('board')!=='legacy';
    let frame=null,lastTrains=new Map(),badgeHidden=false,displayedStop=null,displayedFrameCount=0,zoom=1,fitMode=true;
    let lastVisit=null,paneReturn=null;
    const space=el('div',null,'custody-space'),anchor=el('div',null,'custody-anchor');
    const root=el('section',null,'custody-canvas');
    // The enlarged face lives outside the scaled/clipped chart. The
    // original button and its neighboring cars never resize or move.
    let expandedBadge=null,expansionFrame=0,expansionDismissTimer=0;
    const touchExpansion=matchMedia('(hover: none), (pointer: coarse), (max-width: 760px)');
    const expansionView=()=>{
      const v=window.visualViewport,left=v?.offsetLeft??0,top=v?.offsetTop??0;
      return {left,top,right:left+(v?.width??innerWidth),bottom:top+(v?.height??innerHeight)};
    };
    const visibleBoardView=()=>{
      const view=expansionView(),r=board.getBoundingClientRect();
      const visible={left:Math.max(view.left,r.left),top:Math.max(view.top,r.top),
        right:Math.min(view.right,r.right),bottom:Math.min(view.bottom,r.bottom)};
      // When the board is only a sliver in the page, preserve a readable
      // close target by using the viewport instead.
      return visible.bottom-visible.top>=100&&visible.right-visible.left>=100?visible:view;
    };
    const onScreen=(rect,view)=>rect.right>view.left&&rect.left<view.right&&rect.bottom>view.top&&rect.top<view.bottom;
    const expansionAnchor=(badge,control,view)=>{
      const rect=badge.getBoundingClientRect();
      // At the left/right edge the compact face can be wholly off-screen
      // while its adjacent mobile control remains tappable. Anchor to the
      // visible control rather than rejecting the user's tap.
      const alternate=control?.getBoundingClientRect();
      const chosen=touchExpansion.matches&&alternate&&onScreen(alternate,view)?alternate:
        onScreen(rect,view)?rect:alternate&&onScreen(alternate,view)?alternate:null;
      return chosen?{left:Math.max(chosen.left,view.left),right:Math.min(chosen.right,view.right),
        top:Math.max(chosen.top,view.top),bottom:Math.min(chosen.bottom,view.bottom)}:null;
    };
    const setExpansionDirection=(control,placement)=>{
      if(!control)return;
      control.dataset.expandX=placement.xDirection;
      control.dataset.expandY=placement.yDirection;
    };
    function cancelExpansionDismiss(){
      clearTimeout(expansionDismissTimer);expansionDismissTimer=0;
    }
    function dismissExpansionSoon(badge){
      cancelExpansionDismiss();
      // Allow a mouse to cross the small gap into the enlarged badge.
      expansionDismissTimer=setTimeout(()=>{
        if(expandedBadge?.badge===badge)closeBadgeExpansion();
      },350);
    }
    function closeBadgeExpansion(){
      cancelExpansionDismiss();
      const active=expandedBadge;
      if(!active)return;
      expandedBadge=null;
      active.badge.removeAttribute('data-v2-expanded');
      active.control?.setAttribute('aria-expanded','false');
      active.control?.setAttribute('aria-label','Expand full badge text');
      active.face.remove();
    }
    function placeBadgeExpansion(){
      if(!expandedBadge)return;
      const {badge,control,face}=expandedBadge,center=touchExpansion.matches;
      const view=center?visibleBoardView():expansionView();
      // Keep the real source anchor alive as the board scrolls. Its compact
      // badge may be partially or entirely outside the exposed board area.
      const rect=center?expansionAnchor(badge,control,view):badge.getBoundingClientRect();
      if(!root.contains(badge)||!rect){closeBadgeExpansion();return;}
      const available=badgeExpansionPlacement(rect,view,undefined,center);
      face.style.position=center?'fixed':'absolute';
      face.style.maxWidth=Math.min(760,available.maxWidth)+'px';
      face.style.width=center?Math.min(760,available.maxWidth)+'px':'max-content';
      face.style.maxHeight=center?available.maxHeight+'px':'none';
      const measured=face.getBoundingClientRect();
      const placement=badgeExpansionPlacement(rect,view,{width:measured.width,height:measured.height},center);
      // Desktop belongs to an unscaled, absolutely positioned layer inside
      // the scrolling board. It contributes only to scrollable overflow and
      // is clipped by both board boundaries, never by the compact train.
      const boardRect=board.getBoundingClientRect();
      face.style.left=(center?placement.x:placement.x-boardRect.left-board.clientLeft+board.scrollLeft)+'px';
      face.style.top=(center?placement.y:Math.max(0,placement.y-boardRect.top-board.clientTop+board.scrollTop))+'px';
      face.dataset.expandX=placement.xDirection;face.dataset.expandY=placement.yDirection;
      setExpansionDirection(control,placement);
      face.style.visibility='visible';
    }
    function queueExpansionLayout(){
      if(expansionFrame||!data.backbone?.nativeVersion)return;
      expansionFrame=requestAnimationFrame(()=>{
        expansionFrame=0;
        if(touchExpansion.matches){
          const view=visibleBoardView();
          for(const control of root.querySelectorAll('.v2-expand-control')){
            const badge=control.previousElementSibling;
            const rect=badge&&expansionAnchor(badge,control,view);
            if(rect)setExpansionDirection(control,badgeExpansionPlacement(rect,view,undefined,true));
          }
        }
        placeBadgeExpansion();
      });
    }
    function showBadgeExpansion(badge,control,text){
      if(expandedBadge?.badge===badge){cancelExpansionDismiss();return;}
      closeBadgeExpansion();
      const face=el('div',null,'v2-expanded-badge');
      face.dataset.expandedEvent=badge.dataset.event;
      face.setAttribute('role','region');
      face.setAttribute('aria-label','Expanded badge');
      face.style.visibility='hidden';
      const openEvidence=el('button',null,'v2-expanded-open');
      openEvidence.type='button';
      openEvidence.setAttribute('aria-label','Open evidence: '+text);
      // Desktop keyboard users already have the original badge as their
      // single focus stop; mobile users may select either action.
      if(!touchExpansion.matches)openEvidence.tabIndex=-1;
      face.append(openEvidence);
      const style=getComputedStyle(badge);
      for(const prop of ['color','background-color','border-color','border-style','border-radius','font-weight']){
        face.style.setProperty(prop,style.getPropertyValue(prop));
      }
      // Copy only decorative metaphors, not nested buttons, flagpoles,
      // or the data attributes used by the original evidence navigation.
      for(const mark of [...badge.children].filter(n=>n.matches('.replay-icon-face,.custody-attention,.conduct-exclamation'))){
        const copy=mark.cloneNode(true);
        copy.removeAttribute('id');
        openEvidence.append(copy);
      }
      const copy=el('span',text,'v2-expanded-copy');
      if(badge.hasAttribute('data-custody-proposal-disposed'))copy.style.textDecoration='line-through';
      openEvidence.append(copy);
      if(touchExpansion.matches)face.dataset.touch='';
      const close=el('button',null,'v2-expanded-close');
      close.type='button';close.setAttribute('aria-label','Close expanded badge');
      const closeGlyph=el('span','×','v2-expanded-close-glyph');
      closeGlyph.setAttribute('aria-hidden','true');close.append(closeGlyph);
      if(!touchExpansion.matches)close.tabIndex=-1;
      close.addEventListener('click',e=>{
        e.preventDefault();e.stopPropagation();
        closeBadgeExpansion();
        if(touchExpansion.matches)control?.focus({preventScroll:true});
      });
      face.append(close);
      face.addEventListener('pointerenter',()=>{if(!touchExpansion.matches)cancelExpansionDismiss();});
      face.addEventListener('pointerleave',e=>{
        if(!touchExpansion.matches&&!badge.contains(e.relatedTarget))dismissExpansionSoon(badge);
      });
      face.addEventListener('click',e=>{
        if(e.target.closest('.v2-expanded-close'))return;
        e.preventDefault();e.stopPropagation();
        closeBadgeExpansion();
        if(root.contains(badge))badge.click();
      });
      (touchExpansion.matches?document.body:board).append(face);
      expandedBadge={badge,control,face};
      badge.dataset.v2Expanded='';
      control?.setAttribute('aria-expanded','true');
      control?.setAttribute('aria-label','Collapse full badge text');
      placeBadgeExpansion();
    }
    if(data.backbone?.nativeVersion){
      document.addEventListener('scroll',e=>{if(e.target!==expandedBadge?.face)queueExpansionLayout();},true);
      addEventListener('resize',queueExpansionLayout);
      window.visualViewport?.addEventListener('resize',queueExpansionLayout);
      window.visualViewport?.addEventListener('scroll',queueExpansionLayout);
      touchExpansion.addEventListener('change',()=>{closeBadgeExpansion();queueExpansionLayout();});
      document.addEventListener('pointerdown',e=>{
        const active=expandedBadge;
        if(active&&!active.badge.contains(e.target)&&!active.control?.contains(e.target)&&!active.face.contains(e.target))closeBadgeExpansion();
      },true);
      document.addEventListener('keydown',e=>{if(e.key==='Escape')closeBadgeExpansion();});
    }

    // Reserve ports from the full board history. Filtering Acts or rewinding
    // must not slide an already-drawn arrow to a different entry point.
    const dateOf=f=>f.date??byId.get(f.records?.[0])?.date??'';
    const historyFrames=[...data.replay].sort((a,b)=>dateOf(a).localeCompare(dateOf(b)));
    const routeInventory=model(data,byId,historyFrames,{
      recordInScope:()=>true,billInScope:()=>true,hiddenBillKeys:new Set()
    }).routes;
    const knownGeometry=routeLayout(routeInventory.values());
    const chamberRight=nodes.hd[0]-16;
    let chamberLeft=0;
    const foreground=el('div',null,'custody-pop-layer');
    foreground.setAttribute('aria-hidden','true');foreground.inert=true;document.body.append(foreground);
    const motions=new Set();
    let motionUntil=0;
    function track(motion,done=()=>{}){
      motions.add(motion);
      motion.finished.catch(()=>{}).then(()=>{motions.delete(motion);done();});
    }
    function cancelMotion(){
      for(const motion of motions)motion.cancel();
      motions.clear();foreground.replaceChildren();motionUntil=0;
    }
    function paintSnapshot(badge){
      const view=badge.getBoundingClientRect(),style=getComputedStyle(badge),copy=badge.cloneNode(true);
      for(const attr of ['background','color','border','border-radius','padding','font','box-shadow','gap','align-items','text-align','white-space','overflow-wrap','word-break','letter-spacing'])
        copy.style.setProperty(attr,style.getPropertyValue(attr));
      const icon=copy.querySelector('.replay-icon-face');
      if(icon){
        const original=getComputedStyle(badge.querySelector('.replay-icon-face'));
        icon.style.width=original.width;icon.style.height=original.height;icon.style.flex='none';
      }
      // Preserve the original wrap at its measured border-box size. A
      // retiring edge badge must not inherit the train's no-wrap styling.
      copy.style.boxSizing='border-box';
      copy.style.width=view.width/zoom+'px';copy.style.height=view.height/zoom+'px';
      copy.style.zoom=zoom;
      copy.style.margin=0;
      copy.removeAttribute('id');copy.tabIndex=-1;
      delete copy.dataset.custodyVisited;
      delete copy.dataset.custodyPop;delete copy.dataset.custodyPopScope;delete copy.dataset.custodyPopRecord;
      return {copy,view};
    }
    function badgeMap(snapshot=false){
      return new Map([...root.querySelectorAll(badgeSelector)].map(b=>[stageKey(b),snapshot?paintSnapshot(b):b]));
    }
    function paintLastVisit(){
      root.querySelector('[data-custody-visited]')?.removeAttribute('data-custody-visited');
      const badge=lastVisit&&[...root.querySelectorAll(badgeSelector)].find(b=>stageKey(b)===lastVisit);
      if(badge)badge.dataset.custodyVisited='';
      return badge;
    }
    function rememberVisit(trigger){
      if(!open||badgeHidden||!trigger?.matches(badgeSelector)||!root.contains(trigger))return;
      lastVisit=stageKey(trigger);
      paneReturn={stop:frame?.stop,left:board.scrollLeft,top:board.scrollTop,x:scrollX,y:scrollY};
      paintLastVisit();
    }
    function restoreVisit(){
      const position=paneReturn;
      paneReturn=null;
      if(!position||!open||frame?.stop!==position.stop)return;
      const badge=paintLastVisit();
      badge?.focus({preventScroll:true});
      board.scrollTo({left:position.left,top:position.top,behavior:'instant'});
      scrollTo({left:position.x,top:position.y,behavior:'instant'});
    }
    function switchAt(node,at,appearing,done=()=>{},recordChange=true){
      const before=appearing?'hidden':'visible',after=appearing?'visible':'hidden';
      if(recordChange)node.dataset.custodyPop=appearing?'in':'out';
      track(node.animate([{visibility:before},{visibility:after}],
        {duration:at,fill:'backwards',easing:'steps(1, end)'}),()=>{
        delete node.dataset.custodyPop;done();
      });
    }
    function retire(key,picture,at,layoutOnly=false){
      const {copy,view}=picture;
      const shell=el('div',null,'custody-retiring-badge');
      shell.dataset.custodyPopScope=JSON.parse(key)[0];
      shell.dataset.custodyPopRecord=JSON.parse(key).at(-2);
      shell.style.left=view.left+'px';shell.style.top=view.top+'px';
      shell.style.width=view.width+'px';shell.style.height=view.height+'px';
      shell.append(copy);foreground.append(shell);
      switchAt(shell,at,false,()=>shell.remove(),!layoutOnly);
    }
    let panX=0,panY=0,edgeLanding=false,built=false,cameraWidth=W,headerHeight=0,fitHeader=0;
    let reflowDiagram=()=>{},diagramWidth=W,diagramHeight=H;
    let activityReplay=null,activityFitFloor=null,activityLanding=null,replayCameraTaken=false;
    // The stage, type and routes share fixed world units. Only the camera
    // zoom changes their screen size. Stroke weights can remain visible.
    const stageHeight=96;
    root.style.setProperty('--custody-card-width',width+'px');
    root.style.setProperty('--custody-card-height',stageHeight+'px');
    function diagramStrokes(scale){
      root.style.setProperty('--custody-source-stroke',Math.max(2,1.15/scale)+'px');
      root.style.setProperty('--custody-source-dash',Math.max(4,2.4/scale)+'px');
      root.style.setProperty('--custody-eye-size',13/scale+'px');
      root.style.setProperty('--custody-stale-stroke',Math.max(2,2.15/scale)+'px');
    }
    function trainExtent(){
      return Math.max(diagramWidth,...[...root.querySelectorAll('.custody-stack,.custody-context')].map(r=>r.offsetLeft+r.offsetWidth+24));
    }
    function clearTrainStacks(){
      const clearance=8,placed=[];
      const stacks=[...root.querySelectorAll('.custody-stack')].sort((a,b)=>a.offsetLeft-b.offsetLeft);
      for(const row of stacks){
        const node=root.querySelector('[data-custody-node="'+row.dataset.custodyHolder+'"]');
        const down=row.classList.contains('down');
        const base=node.offsetTop+(down?node.offsetHeight+16:-16);
        const left=row.offsetLeft,right=left+row.offsetWidth,h=row.offsetHeight;
        let anchor=base,top=down?anchor:anchor-h;
        // If a long row from the previous node reaches this pole, keep the
        // next flag in its lane but extend its pole until both rows clear.
        const near=placed.filter(p=>left<p.right+clearance&&right>p.left-clearance);
        for(let hit; (hit=near.find(p=>top<p.bottom+clearance&&top+h>p.top-clearance));){
          anchor=down?hit.bottom+clearance:hit.top-clearance;
          top=down?anchor:anchor-h;
        }
        row.style.top=anchor+'px';
        row.style.setProperty('--custody-pole-extension',Math.abs(anchor-base)+'px');
        placed.push({left,right,top,bottom:top+h});
      }
    }
    function clearEditorialFlags(){
      const flags=[...root.querySelectorAll('.custody-editorial-flag')];
      if(!flags.length)return;
      const clearance=4;
      for(const flag of flags)flag.style.removeProperty('--custody-flag-lift');
      const obstacles=[...root.querySelectorAll(badgeSelector+', .custody-debate-support:not(.custody-editorial-flag)')]
        .map(e=>e.getBoundingClientRect()).filter(r=>r.width&&r.height);
      flags.sort((a,b)=>a.getBoundingClientRect().bottom-b.getBoundingClientRect().bottom);
      for(const flag of flags){
        const rect=flag.getBoundingClientRect();
        const scale=rect.height/flag.offsetHeight;
        if(!scale)continue;
        const pad=clearance*scale;
        const near=obstacles.filter(r=>rect.left<r.right+pad&&rect.right>r.left-pad);
        let bottom=rect.bottom;
        for(let hit;(hit=near.find(r=>bottom>r.top-pad&&bottom-rect.height<r.bottom+pad));)
          bottom=hit.top-pad;
        flag.style.setProperty('--custody-flag-lift',Math.ceil((rect.bottom-bottom)/scale)+'px');
        obstacles.push(flag.getBoundingClientRect());
      }
    }
    function sizePanWidth(){
      // The last badge still needs a full viewport of trailing pan room to dock at the left.
      space.style.width=Math.ceil(cameraWidth*zoom+panX+Math.max(panX,edgeLanding?board.clientWidth:0))+'px';
    }
    function sizeTrainWorld(){
      clearTrainStacks();
      clearEditorialFlags();
      cameraWidth=Math.max(trainExtent(),activityReplay?.bounds?.right??0);
      root.style.width=cameraWidth+'px';
      sizePanWidth();
      const bottom=Math.max(diagramHeight,activityReplay?.bounds?.bottom??0,
        ...[...root.querySelectorAll('.custody-stack.down,.custody-labels')].map(el=>el.offsetTop+el.offsetHeight+16));
      root.style.height=bottom+'px';
      space.style.height=Math.ceil(bottom*zoom+2*panY)+'px';
      return bottom;
    }
    function fittedEvidence(ids){
      const marks=[...root.querySelectorAll(badgeSelector)].filter(b=>(ids.has(b.dataset.event)||b.dataset.custodyOptionMembers?.split(' ').some(id=>ids.has(id))));
      if(!marks.length)return;
      const readBounds=()=>{
        const rects=marks.map(b=>b.getBoundingClientRect()).filter(r=>r.width>0);
        if(!rects.length)return null;
        return {
          left:Math.min(...rects.map(r=>r.left)),right:Math.max(...rects.map(r=>r.right)),
          top:Math.min(...rects.map(r=>r.top)),bottom:Math.max(...rects.map(r=>r.bottom)),
        };
      };
      let bounds=readBounds(),view=board.getBoundingClientRect(),note=status.getBoundingClientRect();
      if(!bounds)return;
      const minViewportHeight=board.clientHeight-headerHeight;
      // Some records appear alongside several independent bills. Panning
      // alone cannot fit all those copies if their combined span is wider
      // than the viewport. Keep this correction confined to automatic Fit.
      const floor=Math.min(zoom,Math.max(.012,minimum(false)*.4));
      for(let pass=0;pass<3;pass++){
        const width=Math.max(1,board.clientWidth-16);
        const height=Math.max(1,view.bottom-Math.max(view.top,note.bottom)-12);
        const ratio=Math.min(1,width/Math.max(1,bounds.right-bounds.left),
          height/Math.max(1,bounds.bottom-bounds.top));
        const next=Math.max(floor,zoom*ratio);
        if(next>=zoom-.0001)break;
        paint(next,true,undefined,headerHeight,true,{...liveOverviewBounds(zoom),minViewportHeight});
        bounds=readBounds();
        if(!bounds)return;
        view=board.getBoundingClientRect();note=status.getBoundingClientRect();
      }
      const {left,right,top,bottom}=bounds;
      const contentTop=Math.max(view.top,note.bottom);
      const dx=right>view.right?right-view.right+8:left<view.left?left-view.left-8:0;
      const dy=bottom>view.bottom?bottom-view.bottom+6:top<contentTop?top-contentTop-6:0;
      if(dy>2){
        // A denser historical row can put the active badge below the
        // previous scroll extent. Open just enough room to reveal it.
        const required=Math.ceil(board.scrollTop+dy+board.clientHeight);
        if(required>board.scrollHeight)space.style.height=(space.offsetHeight+required-board.scrollHeight)+'px';
      }
      if(Math.abs(dx)>2)board.scrollLeft+=dx;
      if(Math.abs(dy)>2)board.scrollTop+=dy;
    }
    root.style.width=W+'px';root.style.height=H+'px';
    const status=el('div',null,'custody-note');
    const announcement=el('div',null,'flow-path-text custody-status-announcement');
    // The replay controller already announces stop changes; keep these extra details readable without a second live region.
    announcement.setAttribute('role','group');
    announcement.setAttribute('aria-label','Custody context');
    const actKey=el('aside',null,'custody-act-key');
    actKey.setAttribute('aria-label','Act color key');
    actKey.setAttribute('aria-live','off');
    const keyGuide=btn('Acts’ color coding:','event','act-color-key','custody-act-key-guide');
    keyGuide.setAttribute('aria-haspopup','dialog');
    keyGuide.setAttribute('aria-label','Acts’ color coding: define the Acts and N/A');
    const neutralPill=el('span','N/A','custody-mark bill');
    neutralPill.dataset.actColor='neutral';
    let legendScope=null;
    function syncActKey(){
      const active=activeActs(),scope=active.join(',');
      if(scope===legendScope)return;
      legendScope=scope;
      const pills=active.map(act=>{
        const pill=el('span',act,'custody-mark bill');
        pill.dataset.actColor=act;
        return pill;
      });
      actKey.replaceChildren(keyGuide,...pills,neutralPill);
    }
    const noteDock=el('div',null,'custody-note-dock');
    status.append(announcement,actKey);
    noteDock.append(status);anchor.append(root);space.append(anchor);board.append(noteDock,space);
    const ns='http://www.w3.org/2000/svg';
    const svg=(tag,attrs={})=>{const a=document.createElementNS(ns,tag);for(const [k,v] of Object.entries(attrs))a.setAttribute(k,v);return a;};
    const locate=(e,x,y)=>{e.style.left=x+'px';e.style.top=y+'px';return e;};
    function icon(name){
      const e=el(name==='debate-rules'?'img':'span',null,'replay-icon-face');
      if(name==='debate-rules'){
        e.alt='';
        e.src='icon-debate-rules.svg';
      }
      e.dataset.icon=name;e.setAttribute('aria-hidden','true');
      return e;
    }
    const badgeLabel=badge=>[...badge.childNodes]
      .filter(child=>child.nodeType===3||!child.matches?.('.custody-debate-support,.conduct-exclamation,.custody-attention'))
      .map(child=>child.textContent).join('').trim();
    // The proposal's own disposition, never an unrelated later vote, controls
    // the strike. Replay supplies only the appearances at the selected stop.
    const markProposalDisposition=(badge,events,appearance)=>{
      const states=events.map(event=>event.custodyProposalDisposition).filter(Boolean);
      if(!states.length)return;
      const label=[...badge.childNodes].find(node=>node.nodeType===3&&node.textContent.trim());
      if(label){
        const span=el('span',label.textContent,'custody-proposal-label');
        label.replaceWith(span);
      }
      const disposition=states.find(state=>appearance.has(state.record));
      if(!disposition)return;
      badge.dataset.custodyProposalDisposed=disposition.record;
      badge.setAttribute('aria-label',(badge.getAttribute('aria-label')??badgeLabel(badge))+' · '+disposition.label);
      badge.title=disposition.label;
    };
    const record=(event,label,kind,mark)=>{
      // All v2 record faces use their own evidence date, not the selected
      // replay day. The record metaphor remains first. Forecast/scheduled
      // records keep their existing disposition and date; never invent one.
      if(data.backbone?.nativeVersion){
        const {plain,display:prefix}=compactBadgeDate(event.date,realToday());
        const text=stripMarkup(label);
        let body=text===prefix||text===plain?'':text.startsWith(prefix+' · ')?text.slice(prefix.length+3):text.startsWith(plain+' · ')?text.slice(plain.length+3):text;
        // The original S.1353 edition predates the surveillance splice;
        // retain its Memorial-only namespace between bill ID and title.
        if(event.id==='memorial-s1353-introduced'&&kind==='bill'&&body.startsWith('S. 1353 · ')&&!body.startsWith('S. 1353 · Memorial · '))
          body=body.replace('S. 1353 · ','S. 1353 · Memorial · ');
        const namespace=event.v2ActNamespace;
        label=[prefix,namespace&&!(body===namespace||body.startsWith(namespace+' · '))?namespace:null,body]
          .filter(Boolean).join(' · ');
      }
      const b=btn(stripMarkup(label),'event',event.id,'custody-mark '+kind);
      const state=event.custodyEvidenceState;
      if(state){
        b.dataset.custodyEvidenceState=state;
        if(state==='blocked')b.title='Blocked by objection; no vote';
      }
      if(mark)b.prepend(icon(mark));
      if(event.custodyAttention){
        const alert=el('span','🚨','custody-attention');
        alert.setAttribute('aria-hidden','true');
        alert.title=event.custodyAttention;
        b.prepend(alert);
      }
      if(event.custodyActColor)b.dataset.actColor=event.custodyActColor;
      const inheritedPolicy=byId.get(event.custodyCarryPolicyFrom)?.custodyIsraelPolicy;
      const israelPolicy=event.custodyIsraelPolicy??inheritedPolicy;
      const {qualifying}=actionEvidence(event,data.people,data.campaignSupportSnapshot);
      const contextKind=event.custodyContextMarkClasses?.some(name=>b.classList.contains(name))??true;
      const context=!qualifying&&contextKind&&event.custodyContextActors?
        actionEvidence({verifiedActors:event.custodyContextActors},data.people,data.campaignSupportSnapshot).qualifying:0;
      if(qualifying||context||israelPolicy){
        if(context)b.dataset.custodyContextFlag='true';
        const flag=el('span',null,'custody-debate-support');
        flag.append(el('span','🇮🇱','custody-board-flag-face'));
        flag.setAttribute('aria-hidden','true');
        if(qualifying>=2)flag.append(el('span',String(qualifying),'custody-debate-support-count'));
        b.prepend(flag);
        const funding=qualifying?' · '+qualifying+' verified action'+(qualifying===1?'':'s')+' by people with sourced pro-Israel campaign support':'';
        const policy=israelPolicy?' · '+israelPolicy:'';
        const contextLabel=context&&event.custodyContextLabel?' · '+event.custodyContextLabel:'';
        if(contextLabel)b.title=event.custodyContextLabel;
        b.setAttribute('aria-label',stripMarkup(label)+funding+policy+contextLabel);
      }
      if(event.custodyTrailFlag&&!(qualifying||context||israelPolicy)){
        const note='Israel flag: editorial marker for the House surveillance rewrite trail, not a claim of campaign support or motive for this action';
        const flag=el('span',null,'custody-debate-support custody-trail-flag');
        flag.append(el('span','🇮🇱','custody-board-flag-face'));
        flag.setAttribute('aria-hidden','true');
        flag.title=note;
        b.prepend(flag);
        b.setAttribute('aria-label',stripMarkup(label)+' · '+note);
      }
      if(mark==='vote'&&(event.custodyEditorialMilestone||['senate-ndaa-cloture-failed','ndaa-11244-suspension-failed-dec16','ndaa-1699-rule-rejected','ndaa-11244-rule-rejected','house-ndaa-rule-rejected','iran-withdrawal-house-passed'].includes(event.id))){
        const flag=el('span',null,'custody-debate-support custody-editorial-flag');
        flag.append(el('span','🇺🇸','custody-board-flag-face'));
        flag.setAttribute('aria-hidden','true');
        b.prepend(flag);
        b.dataset.custodyEditorialFlag='';
        b.title='U.S. flag: editorial milestone, not a final legislative outcome';
        b.setAttribute('aria-label',(b.getAttribute('aria-label')??stripMarkup(label))+' · U.S. flag: editorial milestone');
      }
      flagConduct(b,event);
      if(event.custodyPolicyCaution){
        b.prepend(conductIcon());
        b.dataset.custodyPolicyCaution='';
        b.setAttribute('aria-label',(b.getAttribute('aria-label')??stripMarkup(label))+' · Policy caution: '+event.custodyPolicyCaution.text);
      }
      if(state){
        const note={inferred:'placement inferred',missing:'document not publicly verified',
          blocked:'blocked by objection; no vote',verified:'documented; no change in custody'}[state];
        const named=b.getAttribute('aria-label')??stripMarkup(label);
        b.setAttribute('aria-label',named+' · '+note);
      }
      return b;
    };
    const sourceTarget='ndaa-11244-published',sourcePad=5;
    const memorialSenate='memorial-s1353-senate-passed',memorialHouse='fia-s1353-house-text-dec16';
    const morningPrint='fia-11245-house-print-dec16',morningSection=morningPrint+'-sec19',insertedSection=memorialHouse+'-sec2';
    function drawMemorialSources(){
      root.querySelector('.custody-memorial-source-layer')?.remove();
      const version=id=>root.querySelector('[data-custody-version="'+id+'"]');
      const section=id=>root.querySelector('.custody-section[data-event="'+id+'"]');
      const receiver=version(memorialHouse);
      if(!receiver)return;
      const layer=el('div',null,'custody-source-layer custody-memorial-source-layer');
      const wires=svg('svg',{'aria-hidden':'true'});
      layer.setAttribute('aria-label','S. 1353 text sources');
      layer.append(wires);root.append(layer);
      const base=root.getBoundingClientRect();
      const box=element=>{
        const r=element.getBoundingClientRect();
        return {left:(r.left-base.left)/zoom,right:(r.right-base.left)/zoom,y:(r.top+r.height/2-base.top)/zoom};
      };
      const paint=(from,to,fromId,toId,changed)=>{
        if(!from||!to)return;
        const a=box(from),b=box(to),direction=b.left>=a.left?1:-1;
        if(changed)from.dataset.sourceExit=direction>0?'right':'left';
        const sx=(direction>0?a.right:a.left)+direction*3;
        const tx=(direction>0?b.left:b.right)-direction*3;
        const tail=tx-direction*8;
        const elbow=sx+(tail-sx)*.57;
        const d=changed?'M '+sx+' '+a.y+' H '+elbow+' V '+b.y+' H '+tail:
          'M '+sx+' '+a.y+' L '+tail+' '+b.y;
        const group=svg('g',{'data-source-act':'FIA'});
        group.append(svg('path',{d,'data-text-source':fromId,'data-text-target':toId}));
        group.append(svg('path',{d:'M '+tx+' '+b.y+' l '+(-direction*8)+' -4 v 8 Z',class:'custody-source-arrow'}));
        wires.append(group);
      };
      paint(version(memorialSenate),receiver,memorialSenate,memorialHouse,false);
      paint(section(morningSection),section(insertedSection),morningSection,insertedSection,true);
      if(!wires.childElementCount)layer.remove();
    }
    function drawUncertainWarPowers(){
      root.querySelector('.custody-uncertain-source-layer')?.remove();
      const target=root.querySelector('[data-custody-version="iran-withdrawal-house-passed"]');
      const drafts=[...root.querySelectorAll('[data-uncertain-text-draft]')];
      if(!target||!drafts.length)return;
      const layer=el('div',null,'custody-source-layer custody-uncertain-source-layer');
      layer.setAttribute('aria-label','Possible war-powers text relationships; no verified copying or handoff');
      const wires=svg('svg',{'aria-hidden':'true'});
      layer.append(wires);root.append(layer);
      const base=root.getBoundingClientRect();
      const box=e=>{const r=e.getBoundingClientRect();return {
        l:(r.left-base.left)/zoom,r:(r.right-base.left)/zoom,
        t:(r.top-base.top)/zoom,b:(r.bottom-base.top)/zoom
      };};
      const t=box(target),pad=6,port=12;
      const expanded=r=>({l:r.l-pad,r:r.r+pad,t:r.t-pad,b:r.b+pad});
      const obstacles=[...root.querySelectorAll('.custody-card,.custody-labels,.custody-mark,.custody-parked-id,.custody-context-badge,.custody-chamber-title,.v2-expand-control')]
        .filter(e=>e.getBoundingClientRect().width>0).map(e=>expanded(box(e)));
      const overlap=(a,b,c,d)=>Math.min(Math.max(a,b),d)-Math.max(Math.min(a,b),c)>.01;
      const clear=(a,b,rects)=>!rects.some(o=>a.x===b.x?
        a.x>o.l&&a.x<o.r&&overlap(a.y,b.y,o.t,o.b):
        a.y>o.t&&a.y<o.b&&overlap(a.x,b.x,o.l,o.r));
      const intersects=(a,b,c,d)=>a.x===b.x&&c.x===d.x?
        Math.abs(a.x-c.x)<5&&overlap(a.y,b.y,Math.min(c.y,d.y),Math.max(c.y,d.y)):
        a.y===b.y&&c.y===d.y?
          Math.abs(a.y-c.y)<12&&overlap(a.x,b.x,Math.min(c.x,d.x),Math.max(c.x,d.x)):
          a.x===b.x?Math.min(c.x,d.x)<=a.x&&a.x<=Math.max(c.x,d.x)&&Math.min(a.y,b.y)<=c.y&&c.y<=Math.max(a.y,b.y):
            Math.min(a.x,b.x)<=c.x&&c.x<=Math.max(a.x,b.x)&&Math.min(c.y,d.y)<=a.y&&a.y<=Math.max(c.y,d.y);
      const segments=r=>r.slice(1).map((p,i)=>[r[i],p]).filter(([a,b])=>a.x!==b.x||a.y!==b.y);
      const used=[];
      let upperQuestion=null;
      const node=(id)=>root.querySelector('[data-custody-node="'+id+'"]');
      const house=box(node('hc')),senate=box(node('sc')),senateFloor=box(node('sf'));
      const report=root.querySelector('[data-custody-labels="sc:sf"]')??
        [...root.querySelectorAll('.custody-labels')].find(e=>e.textContent.trim()==='Report to the Senate');
      const reportRight=report?box(report).r:senate.r;
      const band={t:house.b+24,b:senate.t-24};
      const within=(r,rects)=>!rects.some(o=>r.l<o.r&&r.r>o.l&&r.t<o.b&&r.b>o.t);
      const sourceBox=draft=>{
        const a=box(draft),expand=draft.nextElementSibling;
        if(expand?.matches('.v2-expand-control')&&expand.getBoundingClientRect().width)
          a.r=Math.max(a.r,box(expand).r);
        return a;
      };
      const railCandidates=(aim,start,dir,rects)=>[...new Set([
        aim,...[-8,-4,-2,-1,1,2,4,8].map(delta=>aim+delta),
        start.x,start.x+dir*5,start.x+dir*10,...rects.flatMap(o=>[o.l-1,o.l-6,o.r+1,o.r+6])
      ])].filter(x=>dir*(x-start.x)>=-.01&&x>=0&&x<=cameraWidth&&clear(start,{x,y:start.y},rects));
      // At the smallest Fit, a marker can sit on either clear vertical
      // leg as well as on the horizontal leg. This keeps the same evidence
      // control accessible even when a platform font narrows the horizontal
      // corridor below one screen-sized marker.
      const pinCandidates=(r,w,h,fractions,compact)=>{
        const x=r[2].x,tx=r[3].x,y=r[2].y,low=Math.min(x,tx),high=Math.max(x,tx);
        const positions=[];
        if(high-low>=w+16)for(const fraction of fractions)
          positions.push({qx:low+8+(high-low-w-16)*fraction,qy:y-h/2,fraction,extra:0});
        if(compact)for(const [a,b] of [[r[1],r[2]],[r[3],r[4]]]){
          const top=Math.min(a.y,b.y),bottom=Math.max(a.y,b.y);
          if(bottom-top<h+16)continue;
          for(const fraction of [.5,.25,.75,0,1])
            positions.push({qx:Math.max(0,Math.min(cameraWidth-w,a.x-w/2)),qy:top+8+(bottom-top-h-16)*fraction,fraction,extra:600});
        }
        return positions;
      };
      // In the roomy layout, choose both nested paths together rather than
      // letting the cheapest first path consume the second path's corridor.
      // The lower route uses its own measured source and the exact badge gap.
      // Extreme Fit needs separated destination ports: the nominal thirds
      // can collapse near one edge of a moved Senate badge as fonts reflow.
      let pairedLower=null;
      const planLower=(first,w,h,spacious)=>{
        if(drafts.length!==2)return null;
        const a=sourceBox(drafts[1]),sy=(a.t+a.b)/2,
          aim=a.r+(house.l-a.r)/3,targetAim=zoom<.05?t.l+(t.r-t.l)*.22:reportRight+(senateFloor.l-reportRight)/3;
        const preferredY=spacious?first.qy+h/2+2*h:band.t+(band.b-band.t)*.74;
        if(spacious&&preferredY>band.b)return null;
        const ys=spacious?[preferredY]:[preferredY,...Array.from({length:19},(_,j)=>band.t+(band.b-band.t)*j/18)];
        const rects=obstacles.concat(expanded({l:first.qx,r:first.qx+w,t:first.qy,b:first.qy+h}));
        const ports=[targetAim,t.l+(t.r-t.l)/3,...Array.from({length:33},(_,j)=>t.l+8+(t.r-t.l-16)*j/32)]
          .filter(x=>x>t.l+5&&x<t.r-5&&(!spacious||x<first.r.at(-1).x-5))
          .sort((x,z)=>Math.abs(x-targetAim)-Math.abs(z-targetAim));
        for(const dir of spacious?[1]:[1,-1]){
          const edge=dir>0?a.r:a.l,start={x:edge+dir*(pad+.15),y:sy},origin={x:edge+dir*3,y:sy};
          const rails=railCandidates(aim,start,dir,rects)
            .filter(x=>!spacious||x<house.l&&x<first.r[1].x-5)
            .sort((x,z)=>Math.abs(x-aim)-Math.abs(z-aim));
          for(const y of ys)for(const x of rails)for(const tx of ports){
            const qy=y-h/2,tip={x:tx,y:t.t-3},approach={x:tx,y:t.t-port};
            const r=[origin,{x,y:sy},{x,y},{x:tx,y},approach,tip],segs=segments(r);
            if(!segs.length||!clear(start,r[1],rects)||!clear(approach,{x:tx,y},rects))continue;
            if(segs.slice(1,-1).some(([p,q])=>!clear(p,q,rects)))continue;
            if(segs.some(([p,q])=>first.segs.some(([u,v])=>intersects(p,q,u,v))))continue;
            for(const {qx,qy} of pinCandidates(r,w,h,spacious?[2/3,.75,.5,1,.25,0]:[.1,.25,.5,.75,.9,0,1],!spacious)){
              const bounds={l:qx-3,r:qx+w+3,t:qy-3,b:qy+h+3};
              if((spacious&&qx<=first.qx)||!within(bounds,rects)||first.segs.some(([p,q])=>!clear(p,q,[bounds])))continue;
              return {r,segs,qx,qy};
            }
          }
        }
        return null;
      };
      // Plan the upper origin first, with its outer route and right-hand
      // destination port. The second route can then nest safely inside.
      drafts.forEach((draft,i)=>{
        const a=sourceBox(draft),sy=(a.t+a.b)/2;
        const id=draft.dataset.uncertainTextDraft;
        const question=btn('?','event',id,'custody-uncertain-pin');
        question.dataset.uncertainQuestion=id;
        // At full-board Fit on a phone the entire diagram may be only a
        // few hundred screen pixels wide. Keep both markers readable while
        // reserving enough of the inter-chamber corridor for separate routes.
        const compact=zoom<.14,smallFit=zoom<.05;
        question.style.setProperty('--uncertain-pin-min',Math.max(32,(smallFit?10:compact?12:20)/zoom)+'px');
        question.style.setProperty('--uncertain-pin-font',Math.max(24,(smallFit?8.5:compact?10:14)/zoom)+'px');
        question.setAttribute('aria-label','Possible text relationship: '+draft.textContent.replace(/^\?\s*/,'')+' and H.Con.Res. 126. Open explanation.');
        question.title='Possible relationship only — no verified text copying or legislative handoff';
        layer.append(question);
        const w=question.offsetWidth,h=question.offsetHeight;
        let chosen=i===1?pairedLower:null;
        const pairedCandidates=[];
        const ratio=(drafts.length-i)/(drafts.length+1);
        const side=t.r>=a.r?1:-1;
        const targetAim=smallFit?t.l+(t.r-t.l)*(i===0?.72:.28):reportRight+(senateFloor.l-reportRight)*(i===0?2/3:1/3);
        const targetPorts=[targetAim,t.l+(t.r-t.l)*ratio,...Array.from({length:33},(_,j)=>t.l+8+(t.r-t.l-16)*j/32)]
          .filter(x=>x>t.l+5&&x<t.r-5);
        // In the readable layout, leave exactly a badge-height of air
        // between the question boxes: two badge heights center-to-center.
        // On tiny Fit, use the safer existing clearance-first fallback.
        const spacious=!compact&&band.b-band.t>=3*h+24;
        const centerY=Math.min(band.b-1.5*h-8,Math.max(band.t+1.5*h+8,band.t+(band.b-band.t)*.75));
        const preferredY=spacious?(i===0?centerY-h:upperQuestion?upperQuestion.y+upperQuestion.h/2+1.5*h:centerY+h):
          band.t+(band.b-band.t)*(compact?(i===0?.26:.74):(1-ratio*.5));
        // Distribute the two vertical runs at the thirds of the gap between
        // the originating row and the next flagpole. Fall back to the nearest
        // clear rail if a real label or mobile expand control blocks a third.
        const railAim=a.r+(house.l-a.r)*(i===0?2/3:1/3);
        const ys=[preferredY,...Array.from({length:13},(_,j)=>band.t+(band.b-band.t)*j/12)];
        if(!chosen)for(const dir of [side,-side]){
          const sx=dir>0?a.r:a.l,origin={x:sx+dir*3,y:sy};
          const start={x:sx+dir*(pad+.15),y:sy};
          const rails=railCandidates(railAim,start,dir,obstacles)
            .sort((x,y)=>Math.abs(x-start.x)-Math.abs(y-start.x));
          for(const x of rails)for(const y of ys)for(const tx of targetPorts){
            const tip={x:tx,y:t.t-3},approach={x:tx,y:t.t-port};
            const r=[origin,{x,y:sy},{x,y},{x:tx,y},approach,tip];
            const segs=segments(r);
            if(!segs.length||!clear(start,r[1],obstacles)||!clear(approach,{x:tx,y},obstacles))continue;
            // Exclude only the endpoint portions outside the respective
            // padded boxes. Interior segments must clear *all* labels.
            if(segs.slice(1,-1).some(([p,q])=>!clear(p,q,obstacles)))continue;
            if(segs.some(([p,q])=>used.some(([u,v])=>intersects(p,q,u,v))))continue;
            const preferred=spacious?(i===0?1/3:2/3):compact?(i===0?.9:.1):.5;
            const length=segs.reduce((n,[p,q])=>n+Math.hypot(q.x-p.x,q.y-p.y),0);
            for(const {qx,qy,fraction,extra} of pinCandidates(r,w,h,[preferred,.75,.25,.5,0,1],smallFit)){
              if(!within({l:qx-3,r:qx+w+3,t:qy-3,b:qy+h+3},obstacles))continue;
              const readingOrderCost=spacious&&upperQuestion&&qx+w/2<=upperQuestion.x?1000+upperQuestion.x-(qx+w/2):0;
              // Keep exact thirds whenever a collision-free route at the preferred
              // horizontal level permits them. A shorter path is not in itself
              // a reason to abandon the thirds in the readable layout.
              const alignmentWeight=spacious?60:9;
              const cost=length+Math.abs(y-preferredY)*(spacious?60:2)+(dir===side?0:500)+Math.abs(tx-targetAim)*alignmentWeight+Math.abs(x-railAim)*alignmentWeight+Math.abs(fraction-preferred)*(spacious?450:100)+readingOrderCost+extra;
              const candidate={r,segs,qx,qy,cost};
              if(i===0&&(compact||spacious&&dir===1&&x<house.l&&y+2*h<=band.b))
                pairedCandidates.push(candidate);
              if(!chosen||cost<chosen.cost)chosen=candidate;
            }
          }
        }
        if(i===0&&(spacious||compact)&&drafts.length===2){
          pairedCandidates.sort((a,b)=>a.cost-b.cost);
          // First try the best from each distinct rail/level/arrival
          // combination, rather than spending the compact budget on
          // several positions along exactly the same obstructing route.
          const unique=new Map();
          if(compact)for(const candidate of pairedCandidates){
            const key=[candidate.r[1].x,candidate.r[2].y,candidate.r[3].x,Math.round(candidate.qy/h),Math.round(candidate.qx/w)].join(':');
            if(!unique.has(key))unique.set(key,candidate);
          }
          const ranked=compact?[...unique.values()]:pairedCandidates;
          for(const candidate of compact?ranked.slice(0,240):ranked){
            const lower=planLower(candidate,w,h,spacious);
            if(lower){chosen=candidate;pairedLower=lower;break;}
          }
        }
        if(!chosen){question.remove();layer.dataset.uncertainRoutingIssue=id;return;}
        locate(question,chosen.qx,chosen.qy);
        if(i===0)upperQuestion={x:chosen.qx+w/2,y:chosen.qy+h/2,h};
        obstacles.push(expanded({l:chosen.qx,r:chosen.qx+w,t:chosen.qy,b:chosen.qy+h}));
        used.push(...chosen.segs);
        const group=svg('g',{'data-uncertain-source':id,'data-uncertain-target':'iran-withdrawal-house-passed'});
        const tip=chosen.r.at(-1),base=tip.y-8;
        group.append(svg('path',{d:chosen.r.slice(0,-1).concat({x:tip.x,y:base}).map((p,j)=>(j?'L ':'M ')+p.x+' '+p.y).join(' '),
          'data-uncertain-route-points':JSON.stringify(chosen.r)}));
        group.append(svg('path',{d:'M '+tip.x+' '+tip.y+' L '+(tip.x-4)+' '+base+' L '+(tip.x+4)+' '+base+' Z',class:'custody-source-arrow'}));
        wires.append(group);
      });
    }
    const sourceApproach=sourcePad*2,sourceArrowGap=2,sourceArrowLength=7,sourceArrowHalfWidth=3.8;
    let sourceEpoch=0;
    const sourceStatus=el('div','Drawing text sources…','text-source-status custody-source-status');
    sourceStatus.hidden=true;
    sourceStatus.setAttribute('role','status');
    if(open)noteDock.append(sourceStatus);
    navAnchor.setAttribute('aria-controls',open?'custody-scroll':'board-text-source-layer');
    function refreshTextSources(previousWires=new Map()){
      const epoch=++sourceEpoch;
      sourceStatus.hidden=true;
      for(const layer of root.querySelectorAll('.custody-source-layer'))layer.remove();
      for(const badge of root.querySelectorAll('[data-source-exit]'))delete badge.dataset.sourceExit;
      // Make the expressly requested possible relationship visible even
      // when verified text correspondence is toggled off. It has separate
      // styling, semantics and metadata; never masquerade as provenance.
      if(open&&!badgeHidden){
        const uncertainty=()=>{
          if(sourceEpoch!==epoch)return;
          if(motionUntil>performance.now()){setTimeout(uncertainty,32);return;}
          drawUncertainWarPowers();
        };
        setTimeout(uncertainty,0);
      }
      const on=open&&!badgeHidden&&navAnchor.getAttribute('aria-pressed')==='true';
      const sources=on&&root.querySelector('[data-custody-version="'+sourceTarget+'"]')
        ?textSourceStates(frame?.frames??[],byId,sourceTarget,recordInScope)
          .filter(({source})=>billInScope(source.billKey)&&!hiddenBillKeys.has(source.billKey)):[];
      const sourceRows=new Set(sources.map(({source})=>root
        .querySelector('[data-custody-version="'+source.record+'-original"]')
        ?.closest('.custody-stack > :is(.custody-train,.custody-parked)')).filter(Boolean));
      let surroundingsChanged=root.classList.contains('custody-source-gap-open')!==on;
      root.classList.toggle('custody-source-gap-open',on);
      for(const row of root.querySelectorAll('.custody-stack > :is(.custody-train,.custody-parked)')){
        const reserve=sourceRows.has(row);
        surroundingsChanged||=row.hasAttribute('data-custody-source-room')!==reserve;
        row.toggleAttribute('data-custody-source-room',reserve);
      }
      if(built&&surroundingsChanged)sizeTrainWorld();
      if(!on)return;
      const memorial=()=>{
        if(sourceEpoch!==epoch)return;
        if(motionUntil>performance.now()){setTimeout(memorial,32);return;}
        drawMemorialSources();
      };
      if(root.querySelector('[data-custody-version="'+memorialHouse+'"]'))setTimeout(memorial,0);
      if(!sources.length)return;
      const settle=()=>{
        if(sourceEpoch!==epoch)return;
        if(motionUntil>performance.now()){setTimeout(settle,32);return;}
        // The desktop note overlays the board without taking a row.
        // Position the short-lived progress message below the visible note.
        const noteBounds=status.getBoundingClientRect(),dockBounds=noteDock.getBoundingClientRect();
        sourceStatus.style.setProperty('--custody-source-note-bottom',Math.max(0,noteBounds.bottom-dockBounds.top)+'px');
        sourceStatus.hidden=false;
        setTimeout(()=>{
          if(sourceEpoch!==epoch)return;
          drawSources(epoch,sources,previousWires).catch(error=>{
            if(sourceEpoch===epoch)console.error('Custody text sources',error);
          }).finally(()=>{if(sourceEpoch===epoch)sourceStatus.hidden=true;});
        },0);
      };
      setTimeout(settle,0);
    }
    async function drawSources(epoch,sources,previousWires,skipped=new Map(),retry=0){
      const receiver=root.querySelector('[data-custody-version="'+sourceTarget+'"]');
      if(!receiver)return;
      const layer=el('div',null,'custody-source-layer');
      layer.setAttribute('aria-label','Verified text correspondence to H.R. 11244');
      const wires=svg('svg',{'aria-hidden':'true'});
      layer.append(wires); root.append(layer);
      const base=root.getBoundingClientRect();
      const bounds=node=>{
        const r=node.getBoundingClientRect();
        return {l:(r.left-base.left)/zoom,r:(r.right-base.left)/zoom,
          t:(r.top-base.top)/zoom,b:(r.bottom-base.top)/zoom};
      };
      const pad=(r,n)=>({l:r.l-n,r:r.r+n,t:r.t-n,b:r.b+n});
      const overlaps=(a,b)=>a.l<b.r&&a.r>b.l&&a.t<b.b&&a.b>b.t;
      const obstacles=[...root.querySelectorAll('.custody-card,.custody-labels,.custody-mark,.custody-parked-id,.custody-context-badge,.custody-chamber-title')]
        .filter(e=>e.getBoundingClientRect().width>0).map(e=>pad(bounds(e),sourcePad));
      const routePoints=[],split={x:[],y:[]};
      const addSegment=(a,b,visuals)=>{
        const axis=a.x===b.x&&a.y!==b.y?'v':a.y===b.y&&a.x!==b.x?'h':null;
        if(!axis)return;
        const v=axis==='v',pos=v?a.x:a.y,key=v?'y':'x';
        const margin=Math.max(24,10/zoom),lo=Math.min(a[key],b[key]),hi=Math.max(a[key],b[key]);
        const projected=visuals.filter(o=>v?o.l<=pos+margin&&o.r>=pos-margin:o.t<=pos+margin&&o.b>=pos-margin)
          .map(o=>v?[o.t,o.b]:[o.l,o.r]);
        // Split the remaining space between elements, with a hard clearance
        // at both ends of a procedure run (ports, bends and arrowheads).
        const gaps=crossingGaps(lo,hi,[[lo,lo+margin],[hi-margin,hi],...projected],Math.max(12,4/zoom));
        routePoints.push([a,b,axis,gaps]);
        for(const gap of gaps)split[key].push(gap.mid,(2*gap.lo+gap.hi)/3,(gap.lo+2*gap.hi)/3);
      };
      for(const e of root.querySelectorAll('.custody-wires polyline[data-custody-edge]')){
        const points=e.getAttribute('points').trim().split(/\s+/).map(pair=>{
          const [x,y]=pair.split(',').map(Number);return {x,y};
        });
        const labels=root.querySelector('[data-custody-labels="'+e.dataset.custodyEdge+'"]');
        const visuals=labels?[bounds(labels)]:[];
        for(let j=1;j<points.length;j++)addSegment(points[j-1],points[j],visuals);
        // Protect both procedure ports. A short bridge should not look like
        // the procedure arrowhead or form a junction at the departure point.
        for(const [end,inside] of [[points[0],points[1]],[points.at(-1),points.at(-2)]]){
          if(!end||!inside)continue;
          const dx=Math.sign(inside.x-end.x),dy=Math.sign(inside.y-end.y);
          const reach=Math.min(Math.max(0,Math.hypot(inside.x-end.x,inside.y-end.y)-1),Math.max(25,8/zoom));
          if(!reach)continue;
          const spread=Math.max(11,4/zoom),x=end.x+reach*dx,y=end.y+reach*dy;
          obstacles.push({l:Math.min(x,end.x)-(dy?spread:0),r:Math.max(x,end.x)+(dy?spread:0),
            t:Math.min(y,end.y)-(dx?spread:0),b:Math.max(y,end.y)+(dx?spread:0)});
        }
      }
      const receiverBounds=bounds(receiver);
      for(const stack of root.querySelectorAll('.custody-stack')){
        const r=bounds(stack),extension=parseFloat(stack.style.getPropertyValue('--custody-pole-extension'))||0;
        const trim=parseFloat(getComputedStyle(stack).getPropertyValue('--custody-stack-top-trim'))||0;
        const y1=stack.classList.contains('down')?r.t-16-extension:r.t+trim;
        const y2=stack.classList.contains('down')?r.b:r.b+16+extension;
        // Treat flag poles as narrow obstacles, not procedure edges.
        const pole={l:r.l-sourcePad,r:r.l+2+sourcePad,t:y1-sourcePad,b:y2+sourcePad,pole:r.l};
        // The receiving badge masks its own pole. Keep the actual pole above
        // and below it as an obstacle, but allow arrows into its left face.
        if(stack.contains(receiver)&&Math.abs(r.l-receiverBounds.l)<.5){
          if(pole.t<receiverBounds.t)obstacles.push({...pole,b:Math.min(pole.b,receiverBounds.t)});
          if(pole.b>receiverBounds.b)obstacles.push({...pole,t:Math.max(pole.t,receiverBounds.b)});
        }else obstacles.push(pole);
      }
      const worldMargin=Math.ceil(28/zoom);
      const lanes={vertical:new Set([-worldMargin/2,cameraWidth+worldMargin/2]),
        horizontal:new Set([-worldMargin/2,root.offsetHeight+worldMargin/2])};
      const reserveAxis=(a,axis)=>lanes[axis==='v'?'vertical':'horizontal'].add(axis==='v'?a.x:a.y);
      for(const [a,,axis] of routePoints)reserveAxis(a,axis);
      const overlap=(a,b,c,d)=>Math.min(Math.max(a,b),Math.max(c,d))-Math.max(Math.min(a,b),Math.min(c,d))>.05;
      const laneClear=(a,b)=>!routePoints.some(([p,q,axis])=>axis==='v'&&a.x===b.x?
        Math.abs(a.x-p.x)<9.95&&overlap(a.y,b.y,p.y,q.y):axis==='h'&&a.y===b.y&&
        Math.abs(a.y-p.y)<9.95&&overlap(a.x,b.x,p.x,q.x));
      const crossing=(a,b)=>routePoints.flatMap(([p,q,axis,gaps])=>{
        const v=a.x===b.x;
        if(v===(axis==='v'))return [];
        const x=v?a.x:p.x,y=v?p.y:a.y;
        return x>=Math.min(a.x,b.x)&&x<=Math.max(a.x,b.x)&&y>=Math.min(a.y,b.y)&&y<=Math.max(a.y,b.y)&&
          x>=Math.min(p.x,q.x)&&x<=Math.max(p.x,q.x)&&y>=Math.min(p.y,q.y)&&y<=Math.max(p.y,q.y)?[{x,y,gaps}]:[];
      });
      const crossingCost=(a,b)=>crossing(a,b).reduce((score,point)=>{
        if(!point.gaps)return score; // Source overlay crossings retain their existing cost.
        const coordinate=a.x===b.x?point.x:point.y;
        const gap=point.gaps.find(({lo,hi})=>coordinate>=lo&&coordinate<=hi);
        return score+(gap?220*Math.abs(coordinate-gap.mid)/(gap.hi-gap.lo):190);
      },0);
      const placements=[];
      for(const [i,{source,removedBy}] of sources.entries()){
        // The reporting/calendar actions and the carried original badge cite
        // the same edition in different GovInfo display formats.
        const packageId=url=>new URL(url).pathname.match(/^\/content\/pkg\/([^/]+)\//)?.[1];
        const exactEdition=source.record+'-original';
        const donorRecord=byId.get(exactEdition);
        const donor=donorRecord?.sources?.some(([,url])=>packageId(url)&&packageId(url)===packageId(source.sourceUrl))?
          root.querySelector('[data-custody-version="'+exactEdition+'"]'):null;
        if(!donor){layer.dataset.sourceRoutingIssue=source.record+':donor';continue;}
        const pin=btn('','event',sourceTarget,'text-source-pin custody-source-pin');
        pin.append(textSourceOperationIcon(source.operation),el('span',source.shortLabel,'custody-source-label'));
        if(removedBy)pin.dataset.sourceRemoved='';
        pin.dataset.sourceEdition=exactEdition;
        pin.dataset.sourceBondSide='bottom';
        pin.dataset.custodySearchText=source.shortLabel;
        pin.dataset.textComparison=source.record;
        pin.dataset.actColor=source.billKey==='intel'?'IAA':'NDAA';
        const removedText=removedBy?' · Removed in later text: '+stripMarkup(removedBy.title??'verified revision'):'';
        pin.setAttribute('aria-label',source.label+' → '+source.destination+removedText);
        pin.title=source.note+removedText;
        layer.append(pin);
        const from=bounds(donor),w=pin.offsetWidth,h=pin.offsetHeight;
        const own=pad(from,sourcePad);
        const ownPole=o=>o.pole!==undefined&&Math.abs(o.pole-from.l)<.2&&o.t<from.t&&o.b>from.t;
        // The flush-left bond overlays the train's own alignment pole.
        // It still must clear every other badge, pole and procedural wire.
        const withoutDonor=obstacles.filter(o=>!ownPole(o)&&!(o.l===own.l&&o.r===own.r&&o.t===own.t&&o.b===own.b));
        let place;
        // Keep the provision chip flush left and bonded to the donor's top.
        // Vary vertical clearance only; the dotted wire still routes independently.
        for(const gap of [12,18,26,38,54,72]){
          const x=from.l,y=from.t-h-gap;
          const at=x+Math.max(4.75,Math.max(2,1.15/zoom)*2.35)/2;
          const a={x:at,y:from.t},b={x:at,y:from.t-gap};
          const crossesObstacle=withoutDonor.some(o=>at>o.l&&at<o.r&&overlap(a.y,b.y,o.t,o.b));
          if(skipped.get(exactEdition)?.has(x+','+y)||y<0||x+w>cameraWidth||crossesObstacle||
            !laneClear(a,b)||crossing(a,b).length||withoutDonor.some(o=>overlaps(o,pad({l:x,r:x+w,t:y,b:y+h},sourcePad))))continue;
          place=[x,y,a,b];break;
        }
        if(!place){layer.dataset.sourceRoutingIssue=source.record+':label';pin.remove();continue;}
        const [x,y,bondStart,bondEnd]=place;locate(pin,x,y);
        const p={l:x,r:x+w,t:y,b:y+h},t=bounds(receiver);
        for(let j=obstacles.length-1;j>=0;j--){
          const o=obstacles[j];
          if(!ownPole(o))continue;
          obstacles.splice(j,1,...[
            {...o,b:Math.min(o.b,p.t-1)},
            {...o,t:Math.max(o.t,bondStart.y+1)}
          ].filter(part=>part.b>part.t));
        }
        // The dashed run cannot cross its own solid bond or a different donor’s bond.
        const bond={l:Math.min(bondStart.x,bondEnd.x)-3,r:Math.max(bondStart.x,bondEnd.x)+3,
          t:Math.min(bondStart.y,bondEnd.y)-3,b:Math.max(bondStart.y,bondEnd.y)+3};
        obstacles.push(pad(p,sourcePad),bond);
        placements.push({i,source,removedBy,exactEdition,pin,p,t,w,h,bondStart,bondEnd});
      }
      // When the source and receiving badges sit on the same left guide,
      // use one compact corridor. The more distant source gets the outer
      // track and the higher port, so its bends do not cross its neighbor.
      const localEntries=placements.filter(e=>!e.removedBy).sort((a,b)=>b.p.t-a.p.t);
      // Phone layouts may split the donor and receiver across horizontal
      // guides. The same compact corridor preserves both connections there.
      const phoneCorridor=phoneViewport.matches&&localEntries.length>1;
      const stackedOnLeft=localEntries.length>0&&localEntries.every(({p,t})=>
        (Math.abs(p.l-t.l)<=8||phoneCorridor)&&p.t>t.b+sourceApproach);
      const arrivalOrder=new Map(localEntries.map(({source},i)=>[source.record,(i+1)/(localEntries.length+1)]));
      const packedRoutes=new Map();
      if(stackedOnLeft){
        const near=Math.min(...localEntries.map(({p,t})=>Math.min(p.l,t.l)));
        const slotCount=localEntries.length+1,minimum=(sourceApproach+sourceArrowGap+10)*slotCount;
        const panels=[...root.querySelectorAll('.custody-card,.custody-labels,.custody-mark,.custody-source-pin')].map(bounds);
        const costOf=(a,b)=>panels.reduce((score,o)=>score+(a.x===b.x
          ?(a.x>o.l&&a.x<o.r?Math.max(0,Math.min(Math.max(a.y,b.y),o.b)-Math.max(Math.min(a.y,b.y),o.t)):0)
          :(a.y>o.t&&a.y<o.b?Math.max(0,Math.min(Math.max(a.x,b.x),o.r)-Math.max(Math.min(a.x,b.x),o.l)):0)),0);
        // Compare a few compact widths as a group. Overlay coverage is a
        // cost, not a veto, so a nearby label can't force a board-wide loop.
        const options=[minimum,minimum+24,minimum+54,minimum+90,minimum+126].filter(span=>span<=near-8)
          .map(span=>{
            let cost=0;
            const routes=localEntries.map(({source,p,t})=>{
              const ratio=arrivalOrder.get(source.record),rail=near-span*(1-ratio);
              const y=(p.t+p.b)/2,Y=t.t+(t.b-t.t)*ratio;
              const route=[{x:p.l,y},{x:rail,y},{x:rail,y:Y},{x:t.l,y:Y}];
              for(let j=1;j<route.length;j++){
                const a=route[j-1],b=route[j];
                if(!laneClear(a,b))cost+=1e6;
                cost+=Math.abs(b.x-a.x)+Math.abs(b.y-a.y)+costOf(a,b)*1.75;
              }
              return [source.record,route];
            });
            return {cost,routes};
          }).sort((a,b)=>a.cost-b.cost);
        if(options[0]?.cost<1e6)for(const [record,route] of options[0].routes)packedRoutes.set(record,route);
      }
      for(const {i,source,removedBy,exactEdition,pin,p,t,w,h,bondStart,bondEnd} of placements){
        const attributes={'data-source-act':source.billKey==='intel'?'IAA':'NDAA'};
        const group=svg('g',attributes);
        const donorBond=svg('path',{d:'M'+bondStart.x+' '+bondStart.y+'L'+bondEnd.x+' '+bondEnd.y,
          class:'custody-source-bond','data-source-bond':exactEdition});
        if(removedBy){
          group.append(donorBond);
          wires.append(group);
          // A step may have a settled old connection to retract. Instant jumps
          // and reduced motion simply render the struck label with no wire.
          const old=previousWires.get(source.record);
          if(old)retract(old,group,p,i);
          continue;
        }
        const clearSegment=(a,b,rs)=>!rs.some(o=>a.x===b.x?
          a.x>o.l&&a.x<o.r&&overlap(a.y,b.y,o.t,o.b):
          a.y>o.t&&a.y<o.b&&overlap(a.x,b.x,o.l,o.r));
        const center={x:(p.l+p.r)/2,y:(p.t+p.b)/2};
        const ratio=stackedOnLeft?arrivalOrder.get(source.record):(i+1)/(sources.length+1);
        const sides=[
          ['left',k=>[t.l,t.t+(t.b-t.t)*k,-1,0]],
          ['right',k=>[t.r,t.t+(t.b-t.t)*k,1,0]],
          ['top',k=>[t.l+(t.r-t.l)*k,t.t,0,-1]],
          ['bottom',k=>[t.l+(t.r-t.l)*k,t.b,0,1]]
        ];
        const preferred=stackedOnLeft?'left':p.r<=t.l?'left':p.l>=t.r?'right':p.b<=t.t?'top':p.t>=t.b?'bottom':null;
        const exits=[
          [p.l,p.t+h/2,-1,0],[p.r,p.t+h/2,1,0],
          [p.l+w/2,p.t,0,-1],[p.l+w/3,p.t,0,-1],[p.l+2*w/3,p.t,0,-1]
        ]; // The bottom face is occupied by the provision's bond.
        const attempts=sides.flatMap(([side,point])=>[ratio,.2,.5,.8].flatMap((k,slot)=>
          exits.map(exit=>{
            const target=point(k),[X,Y,dx,dy]=target,[x,y]=exit;
            const gap=Math.abs(X-x)+Math.abs(Y-y);
            const facing=Math.sign(X-center.x)===exit[2]||Math.sign(Y-center.y)===exit[3];
            return [target,exit,gap+slot*100+(facing?0:12)+(side===preferred?0:40)];
          }))).sort((a,b)=>a[2]-b[2]);
        const boxes=obstacles;
        const attempted=new Set();
        let slice=performance.now(),chosen=null;
        const checkpoint=()=>performance.now()-slice<8?null:new Promise(resolve=>setTimeout(resolve,0)).then(()=>{
          if(epoch!==sourceEpoch)throw Error('Superseded text source route');slice=performance.now();
        });
        const packed=packedRoutes.get(source.record);
        if(packed){
          const Y=packed.at(-1).y,tip={x:t.l-sourceArrowGap,y:Y};
          const arcs=makeBridgePath([...packed.slice(0,-1),tip],true);
          const base=tip.x-sourceArrowLength;
          if(arcs)chosen={route:packed,tip,left:{x:base,y:Y-sourceArrowHalfWidth},
            right:{x:base,y:Y+sourceArrowHalfWidth},...arcs,packed:true};
        }
        for(const [[X,Y,dx,dy],[x,y,dx1,dy1]] of chosen?[]:attempts){
          const key=[X,Y,x,y].join(',');
          if(attempted.has(key))continue;
          attempted.add(key);
          const a={x:x+dx1*sourcePad,y:y+dy1*sourcePad};
          const tip={x:X+dx*sourceArrowGap,y:Y+dy*sourceArrowGap};
          const b={x:tip.x+dx*sourceApproach,y:tip.y+dy*sourceApproach};
          if(boxes.some(o=>(a.x>o.l&&a.x<o.r&&a.y>o.t&&a.y<o.b)||(b.x>o.l&&b.x<o.r&&b.y>o.t&&b.y<o.b)))continue;
          const points=await circuitPath(a,b,boxes,crossing,laneClear,lanes,crossingCost,checkpoint,split);
          if(epoch!==sourceEpoch)return;
          if(points?.every(p=>p.x>=-worldMargin&&p.y>=-worldMargin&&p.x<=cameraWidth+worldMargin&&p.y<=root.offsetHeight+worldMargin)){
            const route=[{x,y},...points,{x:X,y:Y}]
              .filter((p,i,all)=>!i||p.x!==all[i-1].x||p.y!==all[i-1].y)
              .filter((p,i,all)=>!i||i===all.length-1||
                !(all[i-1].x===p.x&&all[i+1].x===p.x||all[i-1].y===p.y&&all[i+1].y===p.y));
            if(!clearSegment(route[0],route[1],boxes.filter(o=>!overlaps(o,pad(p,sourcePad))))||
               !clearSegment(route.at(-2),route.at(-1),obstacles.filter(o=>!overlaps(o,t))))continue;
            const before=route.at(-2);
            const reach=(before.x-tip.x)*dx+(before.y-tip.y)*dy;
            if(reach<sourceApproach-.01||Math.abs((before.x-tip.x)*dy-(before.y-tip.y)*dx)>.01||
               !laneClear(before,tip))continue;
            const base={x:tip.x+dx*sourceArrowLength,y:tip.y+dy*sourceArrowLength};
            const wing=side=>({x:base.x+dy*sourceArrowHalfWidth*side,y:base.y-dx*sourceArrowHalfWidth*side});
            const [left,right]=[wing(-1),wing(1)];
            const arrowBox={l:Math.min(left.x,right.x,tip.x),r:Math.max(left.x,right.x,tip.x),
              t:Math.min(left.y,right.y,tip.y),b:Math.max(left.y,right.y,tip.y)};
            if(boxes.some(o=>!overlaps(o,t)&&overlaps(o,arrowBox))||
               crossing(base,tip).some(p=>Math.hypot(p.x-base.x,p.y-base.y)>.05))continue;
            const arcs=makeBridgePath([...route.slice(0,-1),tip]);
            if(arcs){chosen={route,tip,left,right,...arcs};break;}
          }
        }
        if(!chosen){
          // The closest unobstructed label may still have no clear exit to
          // the receiver. Try another nearby slot before omitting the route.
          if(retry<3){
            const positions=skipped.get(exactEdition)??new Set();
            positions.add(p.l+','+p.t);skipped.set(exactEdition,positions);
            layer.remove();
            return drawSources(epoch,sources,previousWires,skipped,retry+1);
          }
          layer.dataset.sourceRoutingIssue=source.record+':path';pin.remove();continue;
        }
        const {route,d,bridges,tip,left,right}=chosen;
        // Match the icon to the routed exit, not the destination’s direction.
        pin.dataset.sourceExit=route[1].x>route[0].x?'right':route[1].x<route[0].x?'left':
          route[0].x>(p.l+p.r)/2?'right':'left';
        for(let j=1;j<route.length;j++){
          const a=route[j-1],b=route[j],axis=a.x===b.x?'v':'h';
          routePoints.push([a,b,axis]);reserveAxis(a,axis);
        }
        group.append(svg('path',{d,'data-text-source':source.record,'data-text-target':sourceTarget,
          'data-route-points':JSON.stringify(route),...(chosen.packed?{'data-route-layout':'even-corridor'}:{})}));
        for(const arc of bridges)group.append(svg('path',{d:arc,class:'custody-source-bridge'}));
        group.append(svg('path',{class:'custody-source-arrow',
          d:'M'+tip.x+' '+tip.y+' L'+left.x+' '+left.y+' L'+right.x+' '+right.y+'Z'}));
        group.append(donorBond);
        wires.append(group);
      }
      function retract(old,group,pinBounds,index){
        const points=JSON.parse(old.querySelector('[data-route-points]').dataset.routePoints);
        const start=points[0];
        const aligned=start.x>=pinBounds.l-1&&start.x<=pinBounds.r+1&&
          start.y>=pinBounds.t-1&&start.y<=pinBounds.b+1;
        if(!aligned)return;
        old.querySelector('.custody-source-bond')?.remove();
        const line=old.querySelector('[data-text-source]');
        delete line.dataset.textSource;delete line.dataset.textTarget;
        const id='custody-retreat-'+epoch+'-'+index;
        const mask=svg('mask',{id,maskUnits:'userSpaceOnUse',
          x:-worldMargin,y:-worldMargin,width:cameraWidth+worldMargin*2,height:root.offsetHeight+worldMargin*2});
        const trace=svg('path',{d:points.map((p,i)=>(i?'L':'M')+p.x+' '+p.y).join(''),
          pathLength:100,style:'stroke:white;stroke-width:'+Math.max(32,13/zoom)+'px;stroke-dasharray:100 100;stroke-linecap:round'});
        mask.append(trace);wires.prepend(mask);
        old.setAttribute('mask','url(#'+id+')');
        old.dataset.sourceRetreat='';
        group.prepend(old);
        const motion=trace.animate([{strokeDashoffset:0},{strokeDashoffset:100}],
          {delay:100,duration:480,easing:'ease-in-out',fill:'forwards'});
        motion.finished.then(()=>{old.remove();mask.remove();},()=>{old.remove();mask.remove();});
      }
      function makeBridgePath(points,compact=false){
        const radius=Math.max(5,2.1/zoom);
        let d='M'+points[0].x+' '+points[0].y;
        const bridges=[];
        for(let j=1;j<points.length;j++){
          const a=points[j-1],b=points[j],vert=a.x===b.x,len=Math.hypot(b.x-a.x,b.y-a.y);
          if(!len)continue;
          const dx=(b.x-a.x)/len,dy=(b.y-a.y)/len;
          const hits=[...new Set(crossing(a,b).map(p=>Math.hypot(p.x-a.x,p.y-a.y)).map(n=>Math.round(n*100)/100))].sort((m,n)=>m-n);
          for(const [index,at] of hits.entries()){
            const r=compact?Math.min(radius,at-.1,len-at-.1,
              (at-(hits[index-1]??-Infinity))/2-.1,((hits[index+1]??Infinity)-at)/2-.1):radius;
            if(r<=0){if(compact)continue;return null;}
            if(!compact&&(at<r+1||at>len-r-1||(index&&at-hits[index-1]<2*r+1)))return null;
            const x=a.x+dx*at,y=a.y+dy*at,rise=r*1.8;
            const start=(x-dx*r)+' '+(y-dy*r),end=(x+dx*r)+' '+(y+dy*r);
            d+='L'+start+'M'+end;
            bridges.push('M'+start+'Q'+(x+(vert?rise:0))+' '+(y-(vert?0:rise))+' '+end);
          }
          d+='L'+b.x+' '+b.y;
        }
        return {d,bridges};
      }
    }
    function render(animate=false){
      if(!frame||!open)return;
      closeBadgeExpansion();
      const {frames,stop,selectedDate}=frame;
      const frameChanged=displayedStop!==stop;
      const rewind=frames.length<displayedFrameCount;
      cancelMotion();
      const animateStep=animate&&frameChanged&&displayedStop!==null&&!badgeHidden
        &&!matchMedia('(prefers-reduced-motion: reduce)').matches;
      const previousSourceWires=new Map();
      if(animateStep)for(const wire of root.querySelectorAll('.custody-source-layer [data-text-source]'))
        previousSourceWires.set(wire.dataset.textSource,wire.parentElement.cloneNode(true));
      const oldMarks=animateStep?badgeMap(true):new Map();
      const oldCanvas=animateStep?root.getBoundingClientRect():null, oldZoom=zoom;
      const centerInWorld=(rect,canvas,z)=>[(rect.left+rect.width/2-canvas.left)/z,(rect.top+rect.height/2-canvas.top)/z];
      const oldWires=new Map(animateStep?[...root.querySelectorAll('polyline[data-custody-edge]')]
        .map(w=>[w.dataset.custodyEdge,w.cloneNode()]):[]);
      const floorAgendas=[data.custodyFloorAgenda,data.custodySuspensionAgenda].filter(Boolean);
      // Keep today’s agenda visible without replacing the recorded frame.
      const floorAgenda=stop.prediction?.agenda??(frame.showTodayAgenda?
        floorAgendas.find(entry=>{
          const event=byId.get(entry.milestoneRecord);
          return selectedDate===entry.milestoneDate&&(!event.availableAt||Date.parse(event.availableAt)<=Date.now());
        }):null);
      const upcomingAgenda=floorAgenda?byId.get(floorAgenda.milestoneRecord):null;
      const selectedAgendaActs=new Set(upcomingAgenda?activeActs():[]);
      const recordedThrough=new Set(frames.flatMap(step=>step.records??[]));
      const agendaItems=floorAgenda?.items
        .filter(item=>stop.prediction?.agenda||!recordedThrough.has(item.resolvedBy))
        .filter(item=>selectedAgendaActs.has(item.act)||selectedAgendaActs.has(item.carrierAct))??[];
      const carrierContext=(floorAgenda?.items??data.custodySuspensionAgenda?.items??[]).find(item=>item.carrierRecords&&!selectedAgendaActs.has(item.act)&&activeActs().includes(item.carrierAct)
        &&(agendaItems.includes(item)||recordedThrough.has(item.resolvedBy)));
      const {trains,routes,appearance}=model(data,byId,frames,{
        recordInScope:e=>recordInScope(e)||!!carrierContext?.carrierRecords.includes(e.id),
        billInScope:key=>billInScope(key)||carrierContext?.billKey===key,
        hiddenBillKeys
      });
      const indexedRoutes=new Map([...routeInventory,...routes]);
      let geometry=[...routes.keys()].every(id=>knownGeometry.has(id))?knownGeometry:routeLayout(indexedRoutes.values());
      let cardWidth=width,cardHeight=height;
      const currentIds=new Set(stop.records??[]);
      const relevant=new Set([...currentIds].flatMap(id=>[id,...(stepContext[id]??[])]));
      const current=[...currentIds].map(id=>byId.get(id)).filter(e=>e&&recordInScope(e));
      const event=current.find(e=>trains.has(custodyBill(e)))??current[0];
      const focusedTrain=trains.get(event?.custodyCompanion?.key??custodyBill(event));
      const review=defenseStops[event?.id];
      const draftOrigin=draftOrigins[event?.id];
      const focusNode=event?.custodyOversight?.holder||draftOrigin||(focusedTrain&&(review?.focus??review?.local??focusedTrain.at));
      // A later frame may add an independent draft, but cannot erase an
      // earlier publication. Rewind still stops before unpublished drafts.
      const placedDrafts=new Set([...trains.values()].flatMap(train=>
        [...train.evidence?.values()??[]].flatMap(records=>[...records.values()]
          .filter(e=>e.custodyPlacementRecord).map(e=>e.id))));
      const publishedDrafts=Object.entries(draftOrigins).filter(([id])=>appearance.has(id)&&!placedDrafts.has(id));
      const reached=new Set([...trains.values()].map(t=>t.at));
      for(const r of routes.values())if(r.events.length){reached.add(r.from);reached.add(r.to);}
      for(const [,holder] of publishedDrafts)reached.add(holder);
      if(focusNode)reached.add(focusNode);
      root.classList.toggle('custody-fog-off',fogButton.dataset.fogState==='hidden');
      const [headline,legacyContext]=organHeadline[event?.id]??[
        review?.headline??(event?.lane==='organ'?legalLabel(event):event?.title),
        draftOrigin?(event.uncertainTextRelationship?'Published as a prospective 120th Congress draft. No formal filing, bill number, referral or vote is verified.':'Published for consideration in a government funding bill. No formal filing or bill number is verified.'):review?.context??null
      ];
      const context=event?.backboneCustodyContext??legacyContext;
      if(stop.prediction?.agenda)announcement.replaceChildren(el('strong','Possible House floor consideration'));
      else if(stop.prediction)announcement.replaceChildren(el('strong',stop.prediction.scheduled?'Scheduled activity':'Forecast selected'),
        el('span',stop.prediction.scheduled?'Listed on the official schedule. No result or bill movement is recorded.':'Only verified custody is shown.'));
      else if(headline&&event){
        const summary=el('strong',stripMarkup(voteLabel(event,headline)),'custody-current-title');
        summary.dataset.event=event.id;
        announcement.replaceChildren(summary,...(context?[el('span',context)]:[]));
      }
      else if(stop.today)announcement.replaceChildren(el('strong','Today'),el('span','Showing the latest recorded custody. No new activity at this stop.'));
      else announcement.replaceChildren(el('strong','Historical custody'),el('span','Select a badge or edge label to open its record.'));
      syncActKey();
      const titles=event?.custodyCompanion?.titles;
      if(titles&&!stop.prediction){
        const change=el('dl',null,'custody-title-change');
        change.append(el('dt','From'),el('dd',titles.from),el('dt','To'),el('dd',titles.to));
        announcement.append(change);
      }

      const oldBounds=new Map([...root.querySelectorAll('.custody-train.active')].map(row=>{
        const bounds=row.querySelector(':scope > .custody-text-train > .bill').getBoundingClientRect();
        const canvas=root.getBoundingClientRect();
        return [row.dataset.bill,[(bounds.left+bounds.width/2-canvas.left)/zoom,(bounds.top+bounds.height/2-canvas.top)/zoom]];
      }));
      root.style.height=H+'px';root.style.width=W+'px';
      const initialCamera=displayedStop===null;
      if(!built)resizeCamera();
      root.replaceChildren();
      const wires=svg('svg',{class:'custody-wires',viewBox:'0 0 '+W+' '+H,width:W,height:H,'aria-hidden':'true'});
      const defs=svg('defs');
      for(const [key,color] of [['base','#789484'],['route','#356452'],['outcome','#3c7152'],['inferred','#9b7239']]){
        const m=svg('marker',{id:'custody-arr-'+key,markerWidth:9,markerHeight:8,refX:8,refY:4,orient:'auto'});
        m.append(svg('path',{d:'M0 0L9 4L0 8Z',fill:color}));defs.append(m);
      }
      wires.append(defs);root.append(wires);
      const edgeKeys=new Set(), labelAnchors=[];
      const gap=12;
      const intersects=(r,q)=>r.x<q.x+q.w+gap&&r.x+r.w+gap>q.x&&
        r.y<q.y+q.h+gap&&r.y+r.h+gap>q.y;
      function placeLabels(){
        const occupied=Object.values(nodes).map(([x,y])=>({x,y,w:cardWidth,h:cardHeight}));
        // Measure the entire stack; new rows always stay below the background
        // label, and neither the first row nor the last can cover a card.
        for(const {labels,route,pathElement} of labelAnchors){
          const path=geometry.get(route.from+':'+route.to);
          pathElement.setAttribute('points',path.map(a=>a.join(',')).join(' '));
          const {lx,ly,alignment}=labelAnchor(path,route.from,route.to);
          labels.classList.toggle('anchored',!!alignment);
          labels.classList.toggle('horizontal',alignment==='horizontal');
          labels.classList.toggle('vertical',alignment==='vertical');
          labels.style.width='';
          const w=Math.ceil(labels.getBoundingClientRect().width/zoom);
          labels.style.width=w+'px';
          const h=Math.ceil(labels.getBoundingClientRect().height/zoom);
          const baseline=labels.querySelector('.baseline');
          const leadHeight=baseline?baseline.getBoundingClientRect().height/zoom:h;
          const wireClearance=parseFloat(getComputedStyle(labels).getPropertyValue('--custody-wire-clearance'));
          const topOffset=alignment==='vertical'?leadHeight/2:
            alignment==='horizontal'?leadHeight+wireClearance:h;
          const desired={x:Math.round(lx-w/2),y:Math.round(ly-topOffset),w,h};
          const offsets=[0,-24,24,-48,48,-72,72,-104,104,-144,144,-200,200,-280,280];
          const fits=r=>r.x>=16&&r.y>=20&&r.x+r.w<=W-16&&r.y+r.h<=H-16&&
            !occupied.some(q=>intersects(r,q));
          let slot=null,score=Infinity;
          // Slide along a horizontal wire before moving a label across it.
          for(const dx of offsets)for(const dy of offsets){
            const r={...desired,x:desired.x+dx,y:desired.y+dy};
            const cost=Math.abs(dx)*1.12+Math.abs(dy)+(alignment==='horizontal'&&dy?W:0);
            if(cost<score&&fits(r)){slot=r;score=cost;}
          }
          if(!slot){
            for(let y=20;y<=H-h-16&&!slot;y+=24)for(let x=16;x<=W-w-16;x+=24){
              const r={x,y,w,h};if(fits(r)){slot=r;break;}
            }
          }
          // Capacity reserve below the graph, never over a card.
          if(!slot){
            const y=Math.max(H,...occupied.map(r=>r.y+r.h+gap));
            slot={...desired,y};
          }
          locate(labels,slot.x,slot.y);occupied.push(slot);
        }
      }
      for(const [id,route] of routes){
        // An enacted bill keeps the uncertainty of its documented route
        // on later dates; do not turn an undated leg into a solid transfer.
        const rows=route.events.filter(row=>relevant.has(row.event.id)||
          (row.kind==='inferred'&&trains.get(row.billKey)?.enactment?.id===row.event.id));
        if(!route.label&&!rows.length)continue;

        const path=geometry.get(id), kind=rows.at(-1)?.kind??'base';
        const currentRoute=rows.some(row=>currentIds.has(row.event.id)&&row.kind!=='inferred');
        const tone=kind==='routing'?'route':kind;
        const fogged=!route.events.length;
        const pathElement=svg('polyline',{points:path.map(a=>a.join(',')).join(' '),class:'custody-wire '+tone+(currentRoute?' current':rows.length?' history':fogged?' custody-fogged':''),'marker-end':'url(#custody-arr-'+tone+')','data-custody-edge':id});
        wires.append(pathElement);
        if(!route.label&&!rows.length)continue;
        const {lx,ly,alignment}=labelAnchor(path,route.from,route.to);
        const labels=locate(el('div',null,'custody-labels'),lx,ly);
        labels.dataset.custodyLabels=id;
        if(alignment)labels.classList.add('anchored',alignment);
        if(fogged)labels.classList.add('custody-fogged');
        // The House order here bypassed any documented committee report.
        // Do not show the generic report caption as part of that explanation.
        if(route.label&&!rows.some(row=>defenseStops[row.event.id]?.bypassReport||row.event.id==='iran-withdrawal-house-taken-up'))
          labels.append(el('span',route.label,'custody-edge-label baseline'));
        // Hide event badges on connectors as well as on trains; leave the
        // underlying route, its evidence state and ordinary diagram labels.
        if(!badgeHidden)for(const row of rows){
          const routeVote=defenseStops[row.event.id]?.routeVote;
          const b=record(row.event,routeVote?voteLabel(row.event,row.label):row.label,'custody-edge-label '+row.kind,routeVote?'vote':(row.event.boardMarker?.icon==='procedure'||row.event.stageBadge?.kind==='procedure')?'procedure':null);
          const act=billOf(data,row.billKey)?.act;
          if(act)b.dataset.actColor=act;
          if(currentIds.has(row.event.id)&&row.kind!=='inferred')b.dataset.custodyCurrent='';
          else b.dataset.custodyHistory='';
          // An earlier passage vote can establish what was sent, but is
          // not part of the other chamber's receiving action. Only pair a
          // cross-chamber edge with a vote explicitly recorded for that move.
          const crossChamber=/^[hs]/.test(route.from)&&/^[hs]/.test(route.to)&&route.from[0]!==route.to[0];
          const showVote=row.vote&&(!crossChamber||row.event.custodyRoute?.vote===row.vote.id);
          if(showVote){
            const vb=record(row.vote,voteCounts(row.vote)?voteLabel(row.vote,'Vote'):'','custody-edge-vote','vote');
            if(act)vb.dataset.actColor=act;
            if(!currentIds.has(row.event.id))vb.dataset.custodyHistory='';
            vb.setAttribute('aria-label',stripMarkup(voteLabel(row.vote,legalLabel(row.vote))));
            vb.title=stripMarkup(voteLabel(row.vote,legalLabel(row.vote)));
            const pair=el('div',null,'custody-edge-pair');pair.append(vb,b);labels.append(pair);
          }else{if(row.kind==='outcome')b.prepend(icon('law'));labels.append(b);}
          edgeKeys.add(row.event.id);if(showVote)edgeKeys.add(row.vote.id);
        }
        if(labels.childElementCount){root.append(labels);labelAnchors.push({labels,route,pathElement});}
      }
      for(const [lane,y] of [['HOUSE',127],['SENATE',734]]){
        const header=locate(el('div',null,'custody-lane'),laneLeft,y);
        const title=el('span',lane,'custody-chamber-title');
        header.append(title);
        header.dataset.custodyLane=lane;
        header.style.width=(nodes.he[0]+width-laneLeft)+'px';
        root.append(header);
      }
      const executive=locate(el('div','EXECUTIVE','custody-lane custody-executive'),nodes.pr[0],nodes.pr[1]-70);
      executive.style.width=width+'px';
      root.append(executive);
      for(const [id,[x,y,title,subtitle]] of Object.entries(nodes)){
        const n=locate(el('section',null,'flow-step custody-card '+(id==='dead'?'stall':id==='law'?'outcome':'decision')),x,y);
        n.dataset.custodyNode=id;if(id==='cf')n.classList.add('custody-floating');if(!reached.has(id))n.classList.add('custody-fogged');if(id===focusNode)n.classList.add('custody-focus');n.append(el('strong',title),el('span',subtitle));root.append(n);
      }
      if(!trains.size)root.append(locate(el('p','No in-scope bill at this replay stop.','custody-empty'),42,130));
      const appointment=stop.prediction?.scheduled?byId.get(stop.prediction.id):null;
      const scheduledTrains=appointment?.custodyScheduleTrains;
      const stacks=new Map(), nextTrains=new Map(), activeRows=new Map(), badgeOrder=new WeakMap();
      const stack=(id)=>{
        if(stacks.has(id))return stacks.get(id);
        const p=pos(id),down=id[0]==='s', k=locate(el('div',null,'custody-stack '+(down?'down':'up')),p.x,p.y+(down?cardHeight+16:-16));
        k.dataset.flagDirection=down?'down':'up';k.dataset.custodyHolder=id;root.append(k);stacks.set(id,k);return k;
      };
      function insertBadge(row,badge,first){
        badgeOrder.set(badge,first);
        const later=[...row.children].find(b=>(badgeOrder.get(b)??-Infinity)>first);
        row.insertBefore(badge,later??null);
      }
      const arrivals=[];
      // Independent oversight appears at the committee, but does not create
      // a train, transfer, bill badge, or authorization.
      if(!badgeHidden)for(const e of current.filter(e=>e.custodyOversight)){
        const badge=record(e,e.boardMarker.label,'custody-oversight','hearing');
        badge.dataset.custodyCurrent='';badge.dataset.oversight='';stack(e.custodyOversight.holder).append(badge);
      }
      // Neutral, unrelated resolutions remain grouped beneath the tracked
      // amendment trains. Keep the earlier defense source-pin clearances.
      const standaloneArms=key=>/^arms-sale(?:32|138)$/.test(key);
      if(!badgeHidden)for(const train of [...trains.values()].sort((a,b)=>Number(standaloneArms(a.key))-Number(standaloneArms(b.key)))){
        for(const id of new Set([...train.parked.keys(),...(train.evidence?.keys()??[]),...(train.speeches?.keys()??[]),train.at])){
          const here=id===train.at;
          const evidence=train.evidence?.get(id);
          const speeches=[...train.speeches?.get(id)?.values()??[]].filter(event=>here||currentIds.has(event.id));
          const pile=Object.fromEntries(Object.entries(train.parked.get(id)??{decisions:[],procedure:[],finalization:[],text:[]})
            .map(([kind,items])=>[kind,items.filter(e=>{
              // Show disposed amendment groups at the disposition stop, then retire them.
              // The source record and rewind history remain intact.
              if(e.custodyConductWatch&&e.custodyProposalDisposition&&
                 appearance.has(e.custodyProposalDisposition.record)&&
                 !currentIds.has(e.custodyProposalDisposition.record))return false;
              if(e.custodyConductWatch)return true;
              if(e.custodyHistoricalOnly&&!currentIds.has(e.id))return false;
              if(here)return appearance.get(e.id)>=train.heldSince;
              return kind!=='procedure'&&relevant.has(e.id);
            })]));
          if(!here&&!speeches.length&&!evidence?.size&&!Object.values(pile).some(a=>a.length))continue;
          const parent=here&&train.actKey&&trains.get(train.actKey)?.at===id?activeRows.get(train.actKey):null;
          const strip=el('div',null,here?'custody-train active':'custody-parked');
          strip.dataset.actColor=train.editions.at(-1)?.record.custodyActColor??billOf(data,train.actKey??train.key).act;
          strip.dataset.bill=train.key;
          const tail=[];
          const rank=e=>appearance.get(e.id)??Infinity;
          const appendInOrder=(badge,first)=>tail.push({badge,first});
          function editionSections(edition){
            // The memorial comparison joins the two versions directly.
            // Its surveillance splice is the separate, counted section badge.
            if(train.key==='s1353')return null;
            const entries=edition?.record.custodySections??[];
            if(!entries.length)return null;
            const pole=el('div',null,'custody-section-pole');
            pole.dataset.custodySectionOf=edition.record.id;
            pole.setAttribute('role','group');
            pole.setAttribute('aria-label','Provisions in '+edition.label);
            let branch;
            for(const {record:id,label,group} of entries){
              const evidence=byId.get(id);
              if(!evidence||group==='memorial'||!recordInScope(evidence))continue;
              const badge=record(evidence,label,'custody-section','');
              badge.dataset.custodySection=group;
              if(group==='added-surveillance'){
                if(!branch){
                  branch=el('div',null,'custody-section-branch');
                  branch.setAttribute('role','group');
                  branch.setAttribute('aria-label','Three new surveillance provisions');
                  pole.append(branch);
                }
                branch.append(badge);
              }else pole.append(badge);
            }
            return pole.childElementCount?pole:null;
          }
          if(here){
            const docs=el('div',null,'custody-text-train');
            const activeEdition=train.editions.at(-1);
            const origin=train.editions.find(v=>v.stamp.id===train.record.id&&v.record.id===train.record.id);
            const lead=record(train.record,sourceBillLabel(data,train.label,train.key),'bill',origin?.icon??'draft');
            lead.dataset.custodyVersion=train.record.id;
            if(origin)lead.dataset.edition=origin.label;
            if(origin&&origin===activeEdition)lead.dataset.currentEdition='';
            if(activeEdition&&origin!==activeEdition)lead.dataset.custodyStale='version';
            if(currentIds.has(train.record.id))lead.dataset.custodyCurrent='';
            docs.append(lead);
            const originalSections=editionSections(origin);
            if(originalSections)docs.append(originalSections);
            // Text history is append-only. Event relevance prunes procedure,
            // never the original, an earlier edition, or a recorded proposal.
            const revised=train.key==='s1353'&&train.editions.find(v=>v.stamp.id===memorialHouse);
            const sectionWithCount=(id,label,group,edition,count,isTarget)=>{
              const evidence=byId.get(id);
              if(!evidence)return null;
              const tag=el('div',null,'custody-section-tag');
              tag.dataset.actColor='FIA';
              const section=record(evidence,label,'custody-section custody-memorial-inserted','');
              section.dataset.custodySection=group;
              if(!isTarget){
                section.prepend(textSourceOperationIcon('rewritten'));
                section.dataset.textComparison=id;
                section.dataset.sourceBondSide='bottom';
                section.setAttribute('aria-label',label+' · edited wording sourced into S. 1353');
              }
              tag.append(section);
              if(count){
                const bubble=btn(String(count),'event',isTarget?edition:id,'amendment-section-count custody-memorial-insertions');
                if(isTarget)bubble.dataset.custodyInsertions='';
                else bubble.dataset.custodySectionCount='';
                bubble.type='button';
                bubble.setAttribute('aria-label',isTarget?'Open '+count+' stitched-in surveillance components':'Open one source section');
                tag.append(bubble);
              }
              return tag;
            };
            for(const v of train.editions){
              if(v===origin)continue;
              const evidence=v.stamp.id==='organ-house-stopgap-approved'?v.stamp:v.record;
              const car=record(evidence,v.label,'document custody-moving-text',v.icon);
              car.dataset.edition=v.label;
              car.dataset.custodyVersion=v.stamp.id;
              car.setAttribute('aria-label',(car.getAttribute('aria-label')??v.label)+' ('+(v===activeEdition?'current text':'previous text')+')');
              if(v===activeEdition)car.dataset.currentEdition='';
              else car.dataset.custodyStale='version';
              if(currentIds.has(v.stamp.id))car.dataset.custodyCurrent='';
              if(revised&&rank(v.stamp)<rank(revised.stamp)&&v.stamp.id!==memorialSenate)continue;
              if(revised&&v.stamp.id===memorialSenate){
                car.classList.add('custody-memorial-senate-edition');
                appendInOrder(car,rank(v.stamp));
                continue;
              }
              if(v===revised){
                strip.dataset.custodyMemorialAligned='';
                const insertion=v.record.custodySections.find(e=>e.group==='surveillance-heading');
                const count=v.record.custodySections.filter(e=>e.group==='added-surveillance').length;
                const raised=el('div',null,'custody-memorial-raised');
                raised.dataset.custodySectionOf=v.stamp.id;
                const tag=sectionWithCount(insertion.record,insertion.label,insertion.group,v.stamp.id,count,true);
                if(tag){
                  const pole=el('div',null,'custody-memorial-top');
                  pole.append(tag,el('span',null,'custody-memorial-bond'));
                  raised.append(pole);
                }
                raised.append(car);
                appendInOrder(raised,rank(v.stamp));
                continue;
              }
              if(v.stamp.id===morningPrint){
                const group=el('div',null,'custody-memorial-source-badge custody-memorial-raised');
                group.dataset.custodySectionOf=v.stamp.id;
                const tag=sectionWithCount(morningSection,'§19(a) · Surveillance extensions','surveillance-source',v.stamp.id,1,false);
                if(tag){
                  const pole=el('div',null,'custody-memorial-top');
                  pole.append(tag,el('span',null,'custody-memorial-bond'));
                  group.append(pole);
                }
                group.append(car);
                appendInOrder(group,rank(v.stamp));
                continue;
              }
              appendInOrder(car,rank(v.stamp));
              const sections=editionSections(v);
              if(sections)appendInOrder(sections,rank(v.stamp)+.25);
            }
            for(const proposal of train.proposals){
              const label=defenseStops[proposal.id]?.proposal;
              const car=record(proposal,label??'Proposed funding rewrite','custody-proposal custody-moving-text',label?'amendment':'draft');
              car.dataset.custodyVersion=proposal.id;
              if(!label&&activeEdition&&rank(activeEdition.stamp)>rank(proposal))car.dataset.custodyStale='version';
              if(currentIds.has(proposal.id))car.dataset.custodyCurrent='';
              appendInOrder(car,rank(proposal));
            }
            for(const x of train.texts){
              const car=record(x.event,x.label,'document custody-moving-text',x.icon);
              appendInOrder(car,rank(x.event));
            }
            for(const {event,pieces} of train.letters?.values()??[]){
              const queries=data.letterRequests[event.id].boardQueries;
              const subject='Re: Leave out · '+pieces.map(piece=>queries[piece].subject??piece.replace(/^sec/,'§')).join(' + ');
              const car=record(event,subject,'custody-letter','letter');
              car.setAttribute('aria-label','Signed letter for '+train.label+' · '+subject);
              if(currentIds.has(event.id))car.dataset.custodyCurrent='';
              appendInOrder(car,rank(event));
            }
            strip.append(docs);
            const old=lastTrains.get(train.key);
            if(animateStep&&old&&old.at!==id){
              const backward=old.via?.[0]===id&&old.via.at(-1)===old.at;
              const forward=train.via?.[0]===old.at&&train.via.at(-1)===id;
              // Follow observed wire geometry, reversing the precise path on a
              // single rewind. A multi-event jump must not animate a fake edge.
              if(backward||forward){
                const via=forward?train.via:old.via;
                arrivals.push({bill:train.key,docs,strip,oldBounds:oldBounds.get(train.key),via,forward,terminal:via.length>2});
              }
            }
            nextTrains.set(train.key,{at:id,via:train.via?.slice()});
          }
          if(here&&train.actKey&&id==='hf'){
            const consent=record(train.record,'House agreed without objection','custody-consent','consent');
            consent.title='Approval without a vote';
            if(currentIds.has(train.record.id))consent.dataset.custodyCurrent='';
            else consent.dataset.custodyStale='';
            appendInOrder(consent,rank(train.record));
          }
          if(here&&train.agreed){
            const origin=byId.get('organ-house-enrollment-correction')?.boardMarker?.code;
            const label=train.key==='hconres128'&&origin
              ? origin+' · Agreed by unanimous consent · Bill’s title changed'
              : train.label+' · Agreed by unanimous consent';
            const consent=record(train.agreed,label,'custody-consent','consent');
            consent.dataset.custodyCompanion=train.key;
            if(currentIds.has(train.agreed.id))consent.dataset.custodyCurrent='';
            else consent.dataset.custodyStale='';
            if(parent)insertBadge(parent,consent,rank(train.agreed));
            else appendInOrder(consent,rank(train.agreed));
          }
          if(here&&id==='law'&&train.enactment){
            const policySource=train.editions.at(-1)?.record.custodyCarryPolicyFrom;
            const enactment=policySource?{...train.enactment,custodyCarryPolicyFrom:policySource}:train.enactment;
            appendInOrder(record(enactment,'Became law','custody-enacted','law'),rank(train.enactment));
            const implementation=byId.get('fia-s1353-sec2-implementation');
            if(train.key==='s1353'&&implementation&&recordInScope(implementation)){
              const pending=record(implementation,'§2(c) · FISA implementation conditions','custody-section','');
              pending.dataset.custodyImplementation='';
              appendInOrder(pending,rank(train.enactment)-.1);
            }
          }
          for(const sourceEvent of speeches){
            const event=sourceEvent.custodyAttentionUntil&&selectedDate>sourceEvent.custodyAttentionUntil?{...sourceEvent,custodyAttention:null}:sourceEvent;
            const mark=event.custodySpeech?'public-speech':event.boardMarker.icon;
            const {partial,turns,qualifying}=actionEvidence(event,data.people,data.campaignSupportSnapshot);
            const count=event.debateTurns&&turns.length?' · '+turns.length+(partial?' verified so far':''):'';
            const badge=record(event,event.boardMarker.label+count,'custody-speech',mark);
            badge.setAttribute('aria-label',(event.custodySpeech?'Public speech · ':'')+event.title+
              (event.debateTurns&&turns.length?' · '+turns.length+' speaking turn'+(turns.length===1?'':'s')+(partial?' verified so far':''):'')+
              (qualifying?' · '+qualifying+(event.debateTurns?' qualifying speaking turn':' qualifying action')+(qualifying===1?'':'s')+
                ' with sourced pro-Israel campaign support':'')+
              (badge.dataset.custodyContextFlag?' · Opening motion by Rep. Mike Rogers, who has sourced pro-Israel campaign support. No speaking turn counted.':'')+
              (event.custodyIsraelPolicy?' · '+event.custodyIsraelPolicy:'')+
              (event.custodyAttention?' · '+event.custodyAttention:''));
            if(currentIds.has(event.id))badge.dataset.custodyCurrent='';
            else badge.dataset.custodyStale='';
            appendInOrder(badge,rank(event));
          }
          for(const event of evidence?.values()??[]){
            if(!here&&event.custodyRetiresWithTrain)continue;
            const badge=record(event,event.boardMarker.label,'custody-speech',event.boardMarker.icon);
            if(event.custodyPinnedAtEvent)badge.dataset.custodyPinnedAtEvent='';
            if(currentIds.has(event.id)||currentIds.has(event.custodyPlacementRecord))badge.dataset.custodyCurrent='';
            if(event.custodyPlacementRecord)badge.dataset.custodySearchText=event.boardMarker.label;
            appendInOrder(badge,event.custodyPlacementRecord?appearance.get(event.custodyPlacementRecord):rank(event));
          }
          for(const e of pile.decisions.filter(e=>!edgeKeys.has(e.id))){
            const v=record(e,localLabel(e),'decision','vote');
            if(currentIds.has(e.id))v.dataset.custodyCurrent='';
            else v.dataset.custodyStale='';
            appendInOrder(v,rank(e));
          }
          for(const [kind,mark] of [['procedure','procedure'],['finalization','magnifier'],['text','draft']]){
            const senateOptions=train.key==='s1353'&&kind==='procedure'&&id==='sf'
              ? data.s1353SenatePathGuide?.paths.map(([,steps])=>steps
                  .map(([key])=>pile[kind].find(e=>e.id==='fia-s1353-senate-'+key+'-dec17')).filter(Boolean))??[]
              : [];
            for(const e of pile[kind]){
              const option=senateOptions.findIndex(group=>group.includes(e));
              if(option!==-1){
                const members=senateOptions[option];
                if(e!==members[0])continue;
                const active=members.find(v=>currentIds.has(v.id))??e;
                const filings=members.map((member,i)=>i?member.boardMarker.code.split(' ').at(-1):member.boardMarker.code).join(', ');
                const label=option===0?'S. 1353 · Sen. Thune (R–SD) asks Senate to accept House text as-is':
                  'OR '+filings+' · Sen. Thune (R–SD) asks Senate to '+
                    (option===1?'accept House text with a change':'send it to committee');
                const badge=record(active,label,'custody-procedure custody-senate-option',option?'amendment':'procedure');
                flagConduct(badge,members.find(member=>member.custodyConductWatch));
                badge.dataset.custodyOptionMembers=members.map(v=>v.id).join(' ');
                if(members.some(v=>currentIds.has(v.id)))badge.dataset.custodyCurrent='';
                else badge.dataset.custodyStale='';
                if(option){
                  const bubble=el('span',String(members.length),'amendment-section-count');
                  bubble.setAttribute('aria-hidden','true');
                  badge.setAttribute('aria-label',(badge.getAttribute('aria-label')??label)+' · '+members.length+' numbered amendment'+(members.length===1?'':'s'));
                  badge.append(bubble);
                }
                markProposalDisposition(badge,members,appearance);
                appendInOrder(badge,rank(e));
                continue;
              }
              const badge=record(e,localLabel(e),'custody-'+kind,defenseStops[e.id]?.icon??
                (kind==='text'?(e.custodyDocumentKind??e.boardMarker?.icon??mark):
                  kind==='procedure'?procedureIcon(e,mark):mark));
              markProposalDisposition(badge,[e],appearance);
              if(currentIds.has(e.id)||[...currentIds].some(id=>byId.get(id)?.custodyProposalText===e.id))badge.dataset.custodyCurrent='';
              else badge.dataset.custodyStale='';
              appendInOrder(badge,rank(e));
            }
          }
          // When the same action produces a new edition, show the decision
          // before its resulting text. Preserve every earlier car's order.
          const result=entry=>Number(entry.badge.hasAttribute('data-edition'));
          for(const {badge,first} of tail.sort((a,b)=>a.first-b.first||result(a)-result(b))){
            badgeOrder.set(badge,first);strip.append(badge);
          }
          const agendaItem=here&&agendaItems.find(item=>item.billKey===train.key);
          if(agendaItem){
            const carrier=selectedAgendaActs.has(agendaItem.carrierAct);
            const historical=floorAgenda.historical&&selectedDate<realToday();
            const scheduled=agendaItem.scheduledAgenda&&!historical;
            const window=floorAgenda.houseVoteWindow?'House-wide votes expected '+floorAgenda.houseVoteWindow:null;
            const subject=agendaItem.rule??agendaItem.bill;
            const action=historical?'Historical House agenda':agendaItem.route??(scheduled?'Scheduled':'Possible House floor action');
            const label=[subject,action,carrier?'Carries IAA text':null,window].filter(Boolean).join(' · ');
            const badge=record(upcomingAgenda,label,scheduled?'custody-scheduled custody-agenda-scheduled':'custody-agenda-forecast','procedure');
            badge.title=[agendaItem.bill,agendaItem.rule,historical?'Archived agenda; not a vote result':'On the House agenda for possible consideration; vote not confirmed',
              agendaItem.route,carrier?'Carries IAA text':null,window?window+'; not a bill-specific vote time':'No bill-specific vote time'].filter(Boolean).join(' · ');
            badge.setAttribute('aria-label',badge.title);
            strip.append(badge);
          }
          if(here&&scheduledTrains?.includes(train.key)){
            const badge=record(appointment,['Scheduled',appointment.schedule?.startEastern,'House Rules Committee'].filter(Boolean).join(' · '),
              'custody-scheduled','procedure');
            badge.dataset.custodyCurrent='';
            badge.setAttribute('aria-label','Scheduled for '+train.label+' · '+appointment.schedule.startEastern+' · '+appointment.title);
            badge.title=appointment.title+' · Scheduled; no action taken';
            strip.append(badge);
          }
          if(strip.childElementCount){
            // Same holder: dock the independently sourced resolution after the
            // bill's last car, rather than starting a second row.
            if(parent){
              strip.classList.add('custody-companion-tail');
              insertBadge(parent,strip,rank(train.receipt??train.record));
            }else stack(id).append(strip);
            if(here)activeRows.set(train.key,strip);
          }
        }
      }
      if(!badgeHidden)for(const [id,holder] of publishedDrafts){
        const row=el('div',null,'custody-parked custody-draft-origin');
        const draft=byId.get(id);
        const label=draft.boardMarker.label;
        const badge=record(draft,label,'custody-proposal',draft.uncertainTextRelationship?'draft':'amendment');
        if(draft.uncertainTextRelationship){
          const question=el('span','?','uncertain-text-question');
          question.setAttribute('aria-hidden','true');
          badge.prepend(question);
          badge.dataset.uncertainTextDraft=draft.id;
          badge.setAttribute('aria-label',label+' · Possible relationship to H.Con.Res. 126, not verified text transfer');
        }
        badge.dataset.actColor='neutral';
        row.dataset.actColor='neutral';
        badge.dataset.custodySearchText=label;
        if(currentIds.has(id))badge.dataset.custodyCurrent='';
        row.append(badge);stack(holder).append(row);
      }
      const visibleRecordIds=new Set([...root.querySelectorAll('button[data-event]')].map(b=>b.dataset.event));
      const related=current.filter(e=>voteCounts(e)&&!visibleRecordIds.has(e.id));
      const standaloneAppointment=scheduledTrains?null:appointment;
      if(!badgeHidden&&(related.length||standaloneAppointment)){
        const tray=locate(el('div',null,'custody-context'),laneLeft,42);
        tray.append(el('strong',standaloneAppointment?'Upcoming · no action taken':'Related evidence · separate from the bill trains'));
        for(const e of related){
          const badge=record(e,voteLabel(e,e.title),'custody-context-badge','vote');
          const scope=actsForRecord(e);
          if(scope.length===1)badge.dataset.actColor=scope[0];
          tray.append(badge);
        }
        if(standaloneAppointment){
          const schedule=standaloneAppointment.schedule;
          const badge=record(standaloneAppointment,[schedule?.startEastern,standaloneAppointment.title].filter(Boolean).join(' · '),
            'custody-context-badge custody-scheduled','procedure');
          badge.dataset.custodyCurrent='';
          for(const act of new Set(actsForRecord(standaloneAppointment))){
            const swatch=el('span',null,'custody-act-swatch');
            swatch.dataset.actColor=act;swatch.title=act;swatch.setAttribute('aria-label',act);
            badge.append(swatch);
          }
          tray.append(badge);
        }
        root.append(tray);
      }
      // A single editorial bookmark per development, not one marker per
      // representation. Rewinding can bring an earlier flag back into view.
      const watchPicks=new Map();
      const watchDate=stop.prediction?.date??dateOf(stop);
      for(const badge of root.querySelectorAll('button[data-event]')){
        const event=byId.get(badge.dataset.event);
        const focus=data.custodyWatchFocus?.[event?.id];
        const reason=event?.custodyWatchReason??event?.watchReason;
        if(!focus||!reason||badge.dataset.custodyStale==='version'||
           (focus.until&&appearance.has(focus.until))||
           (focus.onDateOnly&&watchDate!==event.date)||
           (focus.onlyEnactment&&!badge.classList.contains('custody-enacted')))continue;
        const bill=badge.closest('[data-bill]')?.dataset.bill;
        const group=focus.group??event.id;
        const priority=(focus.priority??0)*32+Number(!!focus.preferBill&&bill===focus.preferBill)*16+
          Number(badge.hasAttribute('data-custody-current'))*4+
          Number(badge.matches('.decision,.custody-edge-vote'))*2+
          Number(badge.hasAttribute('data-current-edition'));
        if((watchPicks.get(group)?.priority??-1)<priority)watchPicks.set(group,{badge,reason,priority});
      }
      for(const {badge,reason} of watchPicks.values()){
        badge.dataset.custodyWatch='';
        if(!badge.classList.contains('custody-scheduled'))badge.title=stripMarkup(reason);
      }
      // Preserve the atlas action text and compact existing labels. Only
      // overflowing train faces get the mobile expand control; every record
      // face can be enlarged on desktop hover or keyboard focus.
      // A train is read left to right. A year or Act-color transition
      // starts a new labeled run; subsequent cars need only month/day.
      // Standalone and raised provision badges retain their own date rules.
      const trainYears=new WeakMap();
      const today=realToday();
      if(data.backbone?.nativeVersion)for(const row of root.querySelectorAll('.custody-stack > :is(.custody-train,.custody-parked)')){
        let previous=null;
        for(const badge of row.querySelectorAll(badgeSelector)){
          if(badge.matches('.custody-section')||badge.closest('.custody-section-pole,.custody-memorial-top'))continue;
          const date=byId.get(badge.dataset.event)?.date;
          if(!/^\d{4}-\d{2}-\d{2}$/.test(date??''))continue;
          const year=date.slice(0,4),act=badge.closest('[data-act-color]')?.dataset.actColor??'neutral';
          const show=previous?year!==previous.year||act!==previous.act:year!==today.slice(0,4);
          trainYears.set(badge,show);
          previous={year,act};
        }
      }
      if(data.backbone?.nativeVersion)for(const badge of root.querySelectorAll(badgeSelector)){
        const event=byId.get(badge.dataset.event),story=event?.v2MethodStories?.[0];
        const isTrainFace=!!badge.closest('.custody-train,.custody-parked,.custody-context');
        const useStory=story&&isTrainFace&&!badge.matches('.bill,.custody-section,.custody-letter,.custody-scheduled,[data-custody-option-members]');
        const label=[...badge.childNodes].find(n=>(n.nodeType===3&&n.textContent.trim())||n.matches?.('.custody-proposal-label'));
        if(!label)continue;
        const contextualYear=trainYears.get(badge);
        const text=useStory?withBadgeDate(story.text,event.date,today,contextualYear):
          contextualYear===undefined?label.textContent.trim():withBadgeDate(label.textContent.trim(),event.date,today,contextualYear);
        if(!text)continue;
        if(!useStory&&contextualYear!==undefined)label.textContent=text;
        // The enlarged face is the hover disclosure. Suppress native browser
        // title tooltips on this button and its metaphors, even when an
        // ancestor has a title. Keep the original context accessible and in
        // the evidence inspector; this never changes the underlying record.
        const tooltipContext=[badge.getAttribute('aria-description'),badge.getAttribute('title'),
          ...[...badge.querySelectorAll('[title]')].map(node=>node.getAttribute('title'))].filter(Boolean);
        if(tooltipContext.length)badge.setAttribute('aria-description',[...new Set(tooltipContext)].join(' · '));
        badge.setAttribute('title','');
        for(const node of badge.querySelectorAll('[title]'))node.removeAttribute('title');
        let control=null;
        if(isTrainFace&&!badge.matches('.custody-section')){
          const previous=badgeLabel(badge);
          const viewport=el('span',null,'v2-badge-viewport');
          const line=el('span',null,'v2-badge-text');
          viewport.append(line);
          label.replaceWith(viewport);
          if(useStory){
            line.textContent=text;
            if(label.matches?.('.custody-proposal-label'))line.classList.add('custody-proposal-label');
            badge.dataset.v2Story=story.method_id;
            badge.setAttribute('aria-label',text+' · '+previous+' · '+(badge.getAttribute('aria-label')??''));
          }else line.append(label);
          if(viewport.scrollWidth>viewport.clientWidth+1){
            badge.dataset.v2Truncated='';
            control=el('button',null,'v2-expand-control');control.type='button';
            control.setAttribute('aria-label','Expand full badge text');control.setAttribute('aria-expanded','false');
            // Outlined window and inset corner, matching the supplied expand
            // metaphor. Reflect the arrow toward the available screen space.
            const graphic=svg('svg',{viewBox:'0 0 24 24',fill:'none',stroke:'currentColor','stroke-width':'1.8','stroke-linecap':'round','stroke-linejoin':'round','aria-hidden':'true',focusable:'false'});
            graphic.append(svg('path',{d:'M20.5 10V4a2 2 0 0 0-2-2H4a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h5'}),svg('rect',{x:'11',y:'12',width:'11',height:'10',rx:'1.5'}),svg('path',{d:'M9.5 9.5 5 5m0 0h4m-4 0v4'}));
            control.append(graphic);badge.after(control);
            setExpansionDirection(control,badgeExpansionPlacement(control.getBoundingClientRect(),visibleBoardView(),undefined,true));
            control.addEventListener('click',e=>{
              e.preventDefault();e.stopPropagation();
              if(expandedBadge?.badge===badge)closeBadgeExpansion();
              else showBadgeExpansion(badge,control,text);
            });
          }
        }
        const reveal=()=>showBadgeExpansion(badge,control,text);
        const dismiss=()=>{if(expandedBadge?.badge===badge)closeBadgeExpansion();};
        badge.addEventListener('pointerenter',e=>{if(!touchExpansion.matches&&e.pointerType==='mouse'&&!e.buttons)reveal();});
        badge.addEventListener('pointerleave',e=>{
          if(!touchExpansion.matches&&expandedBadge?.badge===badge&&!expandedBadge.face.contains(e.relatedTarget))dismissExpansionSoon(badge);
        });
        badge.addEventListener('focus',()=>{if(!touchExpansion.matches&&badge.matches(':focus-visible'))reveal();});
        badge.addEventListener('blur',e=>{
          if(!touchExpansion.matches&&expandedBadge?.badge===badge&&
             !expandedBadge.face.contains(e.relatedTarget)&&!expandedBadge.face.matches(':hover'))dismiss();
        });
        badge.addEventListener('click',dismiss);
      }
      queueExpansionLayout();
      paintLastVisit();
      reflowDiagram=()=>{
        // Stage slots do not widen, wrap differently, or move with the camera.
        cardWidth=width;
        cardHeight=stageHeight;
        diagramWidth=Math.max(W,nodes.law[0]+cardWidth+16);
        diagramHeight=Math.max(H,nodes.sd[1]+cardHeight+100);
        geometry=cardWidth===width&&cardHeight===height&&[...routes.keys()].every(id=>knownGeometry.has(id))?
          knownGeometry:routeLayout(indexedRoutes.values(),{width:cardWidth,height:cardHeight});
        // Both headings end on the same guide to the left of introduction.
        // The divider begins at its own title, not at the common right guide.
        const lanes=[...root.querySelectorAll('.custody-lane[data-custody-lane]')];
        const titleWidths=lanes.map(lane=>lane.firstElementChild.offsetWidth);
        const right=chamberRight;
        chamberLeft=Math.min(0,right-Math.max(...titleWidths));
        for(const [i,lane] of lanes.entries()){
          const left=right-titleWidths[i];
          lane.style.left=left+'px';
          lane.style.width=(nodes.he[0]+cardWidth-left)+'px';
        }
        placeLabels();
      };
      diagramStrokes(zoom);
      reflowDiagram();
      // The provisional first camera runs before the trains exist.
      if(initialCamera)fitReferenceKey='';
      if(!fitActivityScene(arrivals,geometry))resizeCamera(initialCamera);
      const newMarks=animateStep?badgeMap():new Map();
      // Match the same source badge across the origin and the Organ train.
      // This is an editorial arc, never a legislative route on the board.
      const publicDraft='iran-funding-draft';
      const placementStop='organ-iran-cutoff-public-draft-in-train';
      const draftFrom=[...oldMarks].find(([,snap])=>snap.copy.dataset.event===publicDraft);
      const draftTo=[...newMarks].find(([,badge])=>badge.dataset.event===publicDraft);
      const draftArc=draftFrom&&draftTo&&draftFrom[0]!==draftTo[0]&&
        (currentIds.has(placementStop)||displayedStop?.records?.includes(placementStop));
      const leave=[...oldMarks.keys()].filter(key=>!newMarks.has(key)&&(!draftArc||key!==draftFrom[0])).reverse();
      const enter=[...newMarks.keys()].filter(key=>!oldMarks.has(key)&&(!draftArc||key!==draftTo[0]));
      const boardRect=board.getBoundingClientRect();
      foreground.style.clipPath='inset('+[
        Math.max(0,boardRect.top+headerHeight),Math.max(0,innerWidth-boardRect.right),
        Math.max(0,innerHeight-boardRect.bottom),Math.max(0,boardRect.left)
      ].map(x=>x+'px').join(' ')+')';
      const badgeBeat=110,gateBeat=140;
      const stageSigning=!rewind&&event?.id==='organ-stopgap-signed'
        &&arrivals.some(a=>a.terminal&&a.oldBounds);
      const fogOn=fogButton.dataset.fogState!=='hidden';
      function revealAt(node,at,property,before,after){
        if(node)track(node.animate([{[property]:before},{[property]:after}],
          {duration:at,fill:'backwards',easing:'steps(1, end)'}));
      }
      function activateNode(id,at){
        if(fogOn)revealAt(root.querySelector('[data-custody-node="'+id+'"]'),at,'opacity',.43,1);
      }
      const edgeOf=key=>{const [scope,edge]=JSON.parse(key);return scope==='edge'?edge:null;};
      const leaveEdge=leave.filter(edgeOf),leaveLocal=leave.filter(key=>!edgeOf(key));
      const enterEdge=enter.filter(edgeOf),enterLocal=enter.filter(key=>!edgeOf(key));
      const newWires=new Map([...wires.querySelectorAll('[data-custody-edge]')].map(w=>[w.dataset.custodyEdge,w]));
      let delay=0;
      function holdWire(edge,end){
        const was=oldWires.get(edge),now=newWires.get(edge);
        if(was&&now&&was.getAttribute('class')===now.getAttribute('class'))return;
        if(now)track(now.animate([{visibility:'hidden'},{visibility:'hidden'}],{duration:end}));
        if(was){
          was.removeAttribute('data-custody-edge');
          was.dataset.custodyGatePreview=edge;
          wires.append(was);
          track(was.animate([{visibility:'visible'},{visibility:'visible'}],{duration:end}),
            ()=>was.remove());
        }
      }
      function flyOut(keys){
        const gates=new Map();
        for(const key of keys){
          delay+=badgeBeat;
          retire(key,oldMarks.get(key),delay);
          if(edgeOf(key))gates.set(edgeOf(key),delay);
        }
        if(rewind)for(const [edge,end] of gates)holdWire(edge,end);
      }
      function flyIn(keys){
        const gates=new Map();
        for(const key of keys){
          const badge=newMarks.get(key);
          delay+=badgeBeat;
          badge.dataset.custodyPopScope=JSON.parse(key)[0];
          badge.dataset.custodyPopRecord=JSON.parse(key).at(-2);
          switchAt(badge,delay,true,()=>{
            delete badge.dataset.custodyPopScope;delete badge.dataset.custodyPopRecord;
          });
          if(edgeOf(key))gates.set(edgeOf(key),delay);
        }
        if(!rewind)for(const [edge,end] of gates){
          if(stageSigning&&edge==='pr:law'){
            holdWire(edge,end+gateBeat);
            activateNode('law',end+gateBeat);
          }else holdWire(edge,end);
        }
      }
      // In forward play, the label lands before the train moves.
      // In rewind, the train returns while the gate is still open.
      if(!rewind){
        flyOut(leaveEdge);
        if(stageSigning){
          const inferredEdges=enterEdge.filter(key=>newMarks.get(key).classList.contains('inferred'));
          flyIn(inferredEdges);
          // Inferred enrollment and presentment stay dashed. Reveal the
          // places they connect before showing the verified signing action.
          delay+=gateBeat;
          activateNode('he',delay);
          activateNode('pr',delay);
          delay+=gateBeat;
          flyIn(enterEdge.filter(key=>!inferredEdges.includes(key)));
        }else flyIn(enterEdge);
      }
      // A change of node clears historical context in one beat. Extra
      // evidence on the same train must not make the trip take longer.
      const movingBills=new Set(arrivals.map(({bill})=>bill));
      const historicalContext=(key,badge)=>{
        const [kind,bill,event]=JSON.parse(key);
        return kind==='train'&&bill==='ndaa-compromise'&&movingBills.has(bill)&&!currentIds.has(event)&&
          badge&&!badge.matches('.custody-moving-text,[data-current-edition],[data-custody-pinned-at-event],.custody-section')&&
          !badge.closest('.custody-text-train,.custody-moving-text');
      };
      const departures=leaveLocal.filter(key=>historicalContext(key,oldMarks.get(key)?.copy));
      flyOut(leaveLocal.filter(key=>!departures.includes(key)));
      if(departures.length){
        delay+=badgeBeat;
        for(const key of departures)retire(key,oldMarks.get(key),delay);
      }
      // Non-text cars disappear before a node change, not at their new
      // coordinates while the text is still traveling. A pinned conduct
      // badge explains its own event and never participates in this swap.
      const movingStrips=new Set(arrivals.map(({strip})=>strip));
      const carriedContext=new Map();
      for(const [key,badge] of newMarks){
        const [kind,bill]=JSON.parse(key);
        // A parked row or context stack can contain the same procedure as
        // the old active row. It must not flash at the destination during
        // travel. Gates have their own choreography; conduct stays pinned.
        if(kind!=='train'||!movingBills.has(bill)
          ||badge.matches('.custody-moving-text,[data-current-edition],[data-custody-pinned-at-event],.custody-section')
          ||badge.closest('.custody-text-train,.custody-moving-text'))continue;
        const prior=oldMarks.get(key);
        if(prior)carriedContext.set(key,{badge,prior});
      }
      if(carriedContext.size){
        delay+=badgeBeat;
        for(const [key,{prior}] of carriedContext)retire(key,prior,delay,true);
      }
      // Keep surviving texts together while space closes before departure.
      const canvas=root.getBoundingClientRect();
      const reflowDuration=170;
      let reflowed=false;
      for(const [key,badge] of newMarks){
        const prior=oldMarks.get(key);
        if(!prior||!badge.matches('.custody-moving-text,[data-current-edition]')
          ||[...movingStrips].some(strip=>strip.contains(badge)))continue;
        const a=centerInWorld(prior.view,oldCanvas,oldZoom);
        const b=centerInWorld(badge.getBoundingClientRect(),canvas,zoom);
        const dx=a[0]-b[0],dy=a[1]-b[1];
        if(Math.abs(dx)<1&&Math.abs(dy)<1)continue;
        track(badge.animate([{transform:'translate('+dx+'px,'+dy+'px)'},{transform:'none'}],
          {duration:reflowDuration,delay,easing:'ease-in-out',fill:'backwards'}));
        reflowed=true;
      }
      if(reflowed)delay+=reflowDuration;
      if(!rewind&&enterEdge.length&&arrivals.length)delay+=gateBeat;
      const routeStart=delay;
      let travel=0;
      for(const {docs,strip,oldBounds:prior,via,forward,terminal} of arrivals){
        if(!prior)continue;
        const bounds=docs.querySelector('.bill').getBoundingClientRect(),canvas=root.getBoundingClientRect();
        const next=[(bounds.left+bounds.width/2-canvas.left)/zoom,(bounds.top+bounds.height/2-canvas.top)/zoom];
        const legs=routePoints(via,geometry);
        if(!forward)legs.reverse();
        const frames=motionFrames([prior,...legs,next],next);
        const temporary=[];
        for(const [i,to] of via.slice(1).entries()){
          const from=via[i];
          if(newWires.has(from+':'+to)||rewind&&leaveEdge.some(key=>edgeOf(key)===from+':'+to))continue;
          const trail=svg('polyline',{class:'custody-wire custody-motion-guide',
            points:geometry.get(from+':'+to).map(a=>a.join(',')).join(' ')});
          wires.append(trail);temporary.push(trail);
        }
        const stack=strip.parentElement.closest('.custody-stack');
        const ownsPole=strip.parentElement===stack;
        if(ownsPole)stack.classList.add('custody-in-flight');
        const duration=terminal?1750:850;
        const leadShift=[prior[0]-next[0],prior[1]-next[1]];
        const cars=[{car:docs,shift:leadShift}];
        for(const child of strip.children){
          const text=child.matches('.custody-moving-text')?child:
            child.querySelector(':scope > .custody-moving-text');
          const old=text&&oldMarks.get(stageKey(text));
          if(!old)continue;
          // Some text cars carry a raised section tag. Move the wrapper as
          // one car, so the tag and its text never split during the handoff.
          const start=centerInWorld(old.view,oldCanvas,oldZoom);
          const finish=centerInWorld(text.getBoundingClientRect(),canvas,zoom);
          cars.push({car:child,shift:[start[0]-finish[0],start[1]-finish[1]]});
        }
        const pack=cars.some(({shift})=>Math.hypot(shift[0]-leadShift[0],shift[1]-leadShift[1])>=1)
          ?reflowDuration:0;
        const elapsed=duration+pack;
        travel=Math.max(travel,elapsed);
        for(const {car,shift} of cars){
          // Only the text cars travel. Close any gaps before undocking.
          const keyframes=pack?[{
            offset:0,transform:'translate('+shift[0]+'px,'+shift[1]+'px)',easing:'ease-in-out'
          },...frames.map(k=>({...k,offset:(pack+k.offset*duration)/elapsed}))]:frames;
          const motion=car.animate(keyframes,{duration:elapsed,delay:routeStart,easing:'linear',fill:'backwards'});
          track(motion,car!==docs?undefined:()=>{
            if(ownsPole)stack.classList.remove('custody-in-flight');
            temporary.forEach(x=>x.remove());
          });
        }
      }
      if(draftArc){
        const [,badge]=draftTo;
        const start=centerInWorld(draftFrom[1].view,oldCanvas,oldZoom);
        const end=centerInWorld(badge.getBoundingClientRect(),root.getBoundingClientRect(),zoom);
        const lift=125, duration=680;
        const path=Array.from({length:19},(_,i)=>{
          const t=i/18;
          return [start[0]+(end[0]-start[0])*t,start[1]+(end[1]-start[1])*t-lift*4*t*(1-t)];
        });
        badge.dataset.custodyDraftFlight='';
        track(badge.animate(motionFrames(path,end),{duration,delay:routeStart,easing:'ease-in-out',fill:'backwards'}),
          ()=>delete badge.dataset.custodyDraftFlight);
        travel=Math.max(travel,duration);
      }
      delay+=travel;
      if(rewind&&leaveEdge.length&&travel)delay+=gateBeat;
      // Restore the compacted historical row together after the text
      // docks. Chronological DOM order stays intact; new actions still
      // get their own beat.
      const historicalArrivals=[...new Set([...carriedContext.keys(),
        ...enterLocal.filter(key=>historicalContext(key,newMarks.get(key)))])];
      if(historicalArrivals.length){
        delay+=badgeBeat;
        for(const key of historicalArrivals)
          switchAt(newMarks.get(key),delay,true,undefined,!carriedContext.has(key));
      }
      flyIn(enterLocal.filter(key=>!historicalArrivals.includes(key)));
      if(rewind){flyOut(leaveEdge);flyIn(enterEdge);}
      motionUntil=animateStep&&delay?performance.now()+delay:0;
      lastTrains=nextTrains;
      displayedStop=stop;displayedFrameCount=frames.length;
      // A frame change can move a badge without triggering camera paint.
      // Queue lineage only after this frame has registered its motion.
      refreshTextSources(previousSourceWires);
      onRender();
      // Navigation updates the activity controls and can reflow the viewport.
      // In reduced motion / static Fit, use the finished viewport. Never
      // pull the camera to a badge while the train is still animating.
      if(!animateStep&&!activityReplay&&!replayCameraTaken&&fitMode&&!initialCamera&&!badgeHidden){
        const ids=new Set([...currentIds,appointment?.id]);
        fittedEvidence(ids);
        // One more measurement handles synchronous scrollbar and note reflow.
        fittedEvidence(ids);
      }
      if(initialCamera)settleInitialOverview(frame);
    }
    function settleInitialOverview(landing){
      const input=new AbortController(),cancel=()=>input.abort();
      for(const type of ['pointerdown','touchstart','wheel','keydown','click'])
        addEventListener(type,cancel,{capture:true,passive:true,signal:input.signal});
      const settle=()=>{
        if(!input.signal.aborted&&frame?.stop===landing.stop&&fitMode&&!activityReplay&&!replayCameraTaken)
          fitBoard();
      };
      requestAnimationFrame(()=>requestAnimationFrame(settle));
      setTimeout(()=>{settle();cancel();},120);
    }
    const tools=navAnchor.parentElement;
    const nav=el('span',null,'custody-nav');nav.hidden=!open;
    const zoomLevel=el('output','100%');zoomLevel.setAttribute('aria-live','polite');
    let fitReference=1,fitReferenceKey='',fitBounds=null;
    function manualOverflowFloor(){
      if(badgeHidden||trainExtent()<=diagramWidth+12)return fitReference;
      const extent=Math.max(1,trainExtent()-chamberLeft);
      return Math.min(fitReference,Math.max(.012,Math.min(fitReference*.78,(board.clientWidth-24)/(extent+120))));
    }
    const manualZoom=(value,recenter,point)=>paint(value,recenter,point,headerHeight,false,null,false,true);
    const controls=[['−','Zoom custody board out',-1],['+','Zoom custody board in',1],
      ['Fit','Fit the custody board',null]].map(([label,title,factor])=>{
      const button=el('button',label);button.type='button';button.setAttribute('aria-label',title);
      button.addEventListener('click',()=>{
        if(factor===null){fitBoard();onManualFit();return;}
        const target=zoom+fitReference*.2*factor;
        if(target<=fitReference+1e-6&&activityFitFloor===null)
          return resizeCamera(true);
        paint(target,false);
      });
      nav.append(button);return button;
    });
    controls[2].setAttribute('aria-pressed','true');
    nav.append(zoomLevel);navAnchor.before(nav);
    const phoneViewport=matchMedia('(max-width:760px)');
    const replayLayout=board.closest('.replay');
    const phoneDates=document.querySelector('.replay-mobile-picker');
    const dateArrows=document.querySelector('.replay-arrows');
    const boardTools=document.querySelector('.board-key-strip');
    function phoneBoardLimit(){
      if(!phoneViewport.matches||!dateArrows?.offsetHeight)return Infinity;
      const view=window.visualViewport;
      // Don't resize the chart in response to a browser pinch-zoom gesture.
      const viewportHeight=view&&view.scale===1?view.height:innerHeight;
      const rect=board.getBoundingClientRect();
      // Subtract the actual rows above and below the board, including margins.
      // Use offsets within the replay layout, not scroll position or an
      // external page offset: a reader can intentionally scroll to the board.
      const footer=dateArrows.getBoundingClientRect().bottom-rect.bottom;
      const occupied=rect.top-replayLayout.getBoundingClientRect().top+footer;
      // At extreme heights keep enough board to reach its legend, then
      // let the document scroll rather than clipping either control group.
      return Math.max(104,Math.floor(viewportHeight-occupied-4));
    }
    const cap=()=>{
      const phone=phoneBoardLimit();
      return Number.isFinite(phone)?phone:
        matchMedia('(max-width:620px)').matches?innerHeight*.57:Math.min(innerHeight*.64,650);
    };
    function minimum(includeActivity=true){
      const vw=board.clientWidth;
      return Math.min(1,(vw-1)/Math.max(1,diagramWidth-chamberLeft),
        Math.max(1,cap()-fitHeader-2)/Math.max(H,diagramHeight),
        includeActivity?activityFitFloor??Infinity:Infinity);
    }
    const activityScope=()=>activeActs().join(',');
    function revealActivityBoard(){
      const before=board.getBoundingClientRect();
      if(before.top<0||before.bottom>innerHeight)
        board.scrollIntoView({block:'center',inline:'nearest',behavior:'instant'});
      const view=board.getBoundingClientRect();
      const chartTop=noteDock.getBoundingClientRect().bottom;
      const visibleHeight=Math.min(innerHeight,view.bottom)-Math.max(0,chartTop);
      return visibleHeight<Math.min(200,Math.max(1,board.clientHeight-headerHeight)*.75);
    }
    function manualFitScrollOffset(){
      const rect=board.getBoundingClientRect(),viewport=window.visualViewport;
      const top=viewport?.offsetTop??0,bottom=top+(viewport?.height??innerHeight);
      const edges=[rect.top-top,rect.bottom-bottom];
      // The nearest scroll offset either contains the board, or leaves the
      // whole viewport over it when the board is taller than the viewport.
      return Math.max(Math.min(...edges),Math.min(0,Math.max(...edges)));
    }
    function fitBoard(){
      replayCameraTaken=false;
      // Keep the whole train on a manual Fit of this same replay landing.
      // Other stops and the initial desktop camera keep the ordinary Fit.
      if(activityLanding?.stop===frame?.stop&&activityLanding?.scope===activityScope()&&!badgeHidden){
        // Do not move the page when Fit starts with a visible board, even
        // if fitting changes its height slightly. Ignore subpixel clipping.
        const needsReveal=Math.abs(manualFitScrollOffset())>1;
        fitActivityScene([],null,{bounds:null,manual:true});
        const delta=needsReveal?manualFitScrollOffset():0;
        if(Math.abs(delta)>1)
          window.scrollBy({top:delta<0?Math.floor(delta):Math.ceil(delta),behavior:'instant'});
        return;
      }
      const hadReplayFit=activityFitFloor!==null;
      activityFitFloor=null;
      // Reuse a valid overview so another Fit tap cannot move already
      // visible badges just because Chromium rounds a second measurement
      // differently. Recompute a provisional fit if final layout clipped
      // the board, even when the viewport dimensions did not change.
      const visible=board.getBoundingClientRect(), canvas=root.getBoundingClientRect();
      const bounds=fitMode?liveOverviewBounds(zoom):null;
      if(hadReplayFit||bounds&&(canvas.left+bounds.left*zoom<visible.left+1||
          canvas.left+bounds.right*zoom>visible.right-1))fitReferenceKey='';
      resizeCamera(true);
    }
    function endActivityReplay(session=activityReplay,keepLanding=false){
      if(!session||session!==activityReplay)return;
      if(keepLanding&&!session.input.signal.aborted)activityLanding={stop:frame?.stop,scope:activityScope()};
      session.input.abort();
      activityReplay=null;
    }
    function beginActivityReplay(priorScale=zoom){
      endActivityReplay();
      replayCameraTaken=false;
      activityLanding=null;
      // A replay offered as Zoom out must not zoom in after undo.
      const input=new AbortController(),session={input,bounds:null,maxZoom:priorScale*.97};
      activityReplay=session;
      // Match the recovery's immediate Fit, even when the document scroll
      // has to paint before a newly exposed viewport can play the first frame.
      fitActivityScene([],null,session);
      session.waitForScroll=revealActivityBoard();
      // Yield automatic framing, not the recorded motion, on direct input.
      for(const type of ['pointerdown','touchstart','wheel','gesturestart','keydown'])
        addEventListener(type,()=>{
          replayCameraTaken=true;
          input.abort();
        },{capture:true,passive:true,signal:input.signal});
      return session;
    }
    function fitActivityScene(arrivals,geometry,session=activityReplay){
      if(!session||session.input?.signal.aborted)return false;
      // Rebuild the hull at each measurement scale. Badge padding, icon
      // sizing and scroll geometry are scale-dependent, so a hull measured
      // at an earlier scale cannot safely be reused as world coordinates.
      const newBounds=()=>({left:chamberLeft,right:diagramWidth,top:0,bottom:diagramHeight});
      let bounds=newBounds();
      const include=({left,right,top,bottom})=>{
        bounds.left=Math.min(bounds.left,left);bounds.right=Math.max(bounds.right,right);
        bounds.top=Math.min(bounds.top,top);bounds.bottom=Math.max(bounds.bottom,bottom);
      };
      const oldHeader=headerHeight;
      headerHeight=fitHeader=noteDock.offsetHeight;
      lastWidth=board.clientWidth;lastCap=cap();
      const height=Math.max(1,Math.min(board.clientHeight-headerHeight,innerHeight-headerHeight));
      // A train may be too long to fit at a useful scale. Keep it pannable
      // rather than repeatedly magnifying rounding errors as zoom tends to 0.
      const floor=Math.max(.001,minimum(false)*.4);
      session.bounds=bounds;
      if(session.manual){
        // Start every manual fit from the same geometry. CSS zoom changes
        // badge widths and can otherwise make adjacent trains clear at
        // slightly different scales depending on the previous camera.
        zoom=Math.min(1,Math.max(1,lastWidth-16)/Math.max(1,bounds.right-bounds.left),
          Math.max(1,height-16)/Math.max(1,bounds.bottom-bounds.top));
        root.style.zoom=zoom;
        diagramStrokes(zoom);
        reflowDiagram();
        sizeTrainWorld();
      }
      // Stale edges and badges keep a visible screen stroke at every zoom.
      // Re-measure after scaling so that stroke rounding cannot clip the tail.
      for(let pass=0;pass<4;pass++){
        bounds=newBounds();
        clearTrainStacks();
        const canvas=root.getBoundingClientRect();
        const world=element=>{
          const r=element.getBoundingClientRect();
          // Hidden source badges report a zero rectangle at the viewport origin,
          // not a point in the board. Including it makes each fit pass shrink.
          if(!r.width||!r.height)return null;
          return {left:(r.left-canvas.left)/zoom,right:(r.right-canvas.left)/zoom,
            top:(r.top-canvas.top)/zoom,bottom:(r.bottom-canvas.top)/zoom};
        };
        include({left:chamberLeft,right:diagramWidth,top:0,bottom:diagramHeight});
        for(const element of root.querySelectorAll('.custody-stack,.custody-context,.custody-labels,.custody-mark')){
          const rect=world(element);
          if(rect)include(rect);
        }
        // Attached cars travel with their lead through each corner. Reserve
        // that entire footprint along the route, not just at the endpoints.
        for(const {docs,strip,via,oldBounds:prior} of arrivals){
          if(!prior)continue;
          const train=world(strip),lead=world(docs.querySelector('.bill'));
          if(!train||!lead)continue;
          const x=(lead.left+lead.right)/2,y=(lead.top+lead.bottom)/2;
          for(const [px,py] of [prior,...routePoints(via,geometry)])
            include({left:train.left+px-x,right:train.right+px-x,
              top:train.top+py-y,bottom:train.bottom+py-y});
        }
        const computed=Math.min(1,Math.max(1,lastWidth-16)/Math.max(1,bounds.right-bounds.left),
          Math.max(1,height-16)/Math.max(1,bounds.bottom-bounds.top));
        const next=Math.min(session.maxZoom??Infinity,Number.isFinite(computed)?Math.max(floor,computed):Math.max(floor,minimum(false)));
        const settled=Math.abs(next-zoom)<.0001;
        session.bounds=bounds;
        activityFitFloor=next;
        paint(next,true,undefined,pass?headerHeight:oldHeader,true,bounds);
        if(settled)break;
      }
      return true;
    }
    const horizontalMoat=width=>Math.max(12,width*.04);
    function liveOverviewBounds(scale){
      const canvas=root.getBoundingClientRect();
      const bounds={left:0,right:diagramWidth,top:0,bottom:diagramHeight,
        badgeLeft:Infinity,badgeRight:-Infinity};
      for(const element of root.querySelectorAll('.custody-chamber-title,.custody-stack,.custody-context,.custody-labels,.custody-mark,button[data-event]')){
        const r=element.getBoundingClientRect();
        if(!r.width||!r.height)continue;
        const left=(r.left-canvas.left)/scale,right=(r.right-canvas.left)/scale;
        bounds.left=Math.min(bounds.left,left);
        bounds.right=Math.max(bounds.right,right);
        if(element.matches('button[data-event]')){
          bounds.badgeLeft=Math.min(bounds.badgeLeft,left);
          bounds.badgeRight=Math.max(bounds.badgeRight,right);
        }
        bounds.top=Math.min(bounds.top,(r.top-canvas.top)/scale);
        bounds.bottom=Math.max(bounds.bottom,(r.bottom-canvas.top)/scale);
      }
      if(!Number.isFinite(bounds.badgeLeft)){
        bounds.badgeLeft=bounds.left;bounds.badgeRight=bounds.right;
      }
      return bounds;
    }
    function paint(value,recenter,point,oldHeader=headerHeight,keepFit=false,overview=null,holdReplayCamera=false,manualZoom=false){
      if(!open||!board.clientWidth)return;
      const rect=board.getBoundingClientRect(),vw=board.clientWidth;
      const oldZoom=zoom,oldPanX=panX,oldPanY=panY;
      if(recenter)edgeLanding=false;
      const oldLeft=board.scrollLeft,oldTop=board.scrollTop;
      const x=Number.isFinite(point?.clientX)?Math.max(0,Math.min(vw,point.clientX-rect.left-board.clientLeft)):vw/2;
      const oldH=Math.max(1,board.clientHeight-oldHeader);
      const y=Number.isFinite(point?.clientY)?Math.max(0,Math.min(oldH,point.clientY-rect.top-board.clientTop-oldHeader)):oldH/2;
      const beforeX=(oldLeft+x-panX)/zoom,beforeY=(oldTop+y-panY)/zoom;
      const min=overview?value:minimum();
      // The viewport-dependent padded board is the 100% reference.
      // Replay keeps its own measured full-train framing when available.
      const frameHeight=Number.isFinite(phoneBoardLimit())?Math.max(1,phoneBoardLimit()-headerHeight):
        Math.max(1,Math.ceil(Math.max(H,root.offsetHeight)*minimum(false)));
      const referenceKey=[vw,cap(),fitHeader,frame?.stop,activityScope(),badgeHidden].join(':');
      if(overview){
        fitReference=value;
        fitBounds=overview;
        fitReferenceKey=referenceKey;
      }else if(fitReferenceKey!==referenceKey){
        const moat=horizontalMoat(vw);
        // Reserve a little extra for final font metrics, classic scrollbars,
        // and subpixel layout in the overview rather than crowding either edge.
        const fitSlack=phoneViewport.matches?5:8;
        const fitWidth=Math.max(1,vw-2*moat-2*fitSlack),fitHeight=Math.max(1,frameHeight-2);
        let probe=Math.min(1,fitWidth/Math.max(1,cameraWidth-chamberLeft),
          fitHeight/Math.max(H,root.offsetHeight));
        // The CSS zoom changes the physical badge footprints (including
        // minimum-width text). Measure at the intended camera scale.
        for(let pass=0;pass<5;pass++){
          zoom=probe;
          root.style.zoom=probe;
          diagramStrokes(probe);
          reflowDiagram();
          sizeTrainWorld();
          const bounds=liveOverviewBounds(probe);
          fitBounds=bounds;
          const clearHeading=Math.max(1,vw-moat-4-fitSlack);
          const next=Math.min(1,fitWidth/Math.max(1,bounds.badgeRight-bounds.badgeLeft),
            Math.max(1,vw-8)/Math.max(1,bounds.right-bounds.left),
            clearHeading/Math.max(1,bounds.badgeRight-bounds.left,bounds.right-bounds.badgeLeft),
            fitHeight/Math.max(1,bounds.bottom-bounds.top));
          if(Math.abs(probe-next)<.00005||pass===4)break;
          probe=next;
        }
        fitReference=activityFitFloor??probe;
        fitReferenceKey=referenceKey;
      }
      // Fit is still the established 100% overview. Only manual navigation
      // can go farther, and only while a train extends beyond the diagram.
      const zoomFloor=manualOverflowFloor();
      const floor=manualZoom||oldZoom<fitReference&&!fitMode?zoomFloor:fitReference;
      zoom=holdReplayCamera?oldZoom:recenter?fitReference:Math.max(floor,Math.min(1.6,value));
      fitMode=keepFit||recenter;
      root.style.zoom=zoom;
      diagramStrokes(zoom);
      reflowDiagram();
      const contentHeight=sizeTrainWorld();
      const heightScale=activityFitFloor===null?min:minimum(false);
      const phoneHeight=phoneBoardLimit();
      const height=Number.isFinite(phoneHeight)?Math.max(1,phoneHeight-headerHeight):
        Math.max(1,Math.ceil(Math.max(H,contentHeight)*heightScale),overview?.minViewportHeight??0,
          vw<620?Math.min(300,Math.floor(cap())):0);
      board.style.height=(height+headerHeight)+'px';
      if(Number.isFinite(phoneHeight)){
        // Keep the legend below the Act strip and above the call button.
        const legendTop=Math.max(8,Math.min(headerHeight+8,phoneHeight-104));
        // Open from the toggle's corner. The close button replaces the
        // covered toggle, and the list can scroll within the board.
        const style=board.parentElement.style;
        style.setProperty('--phone-legend-top',legendTop+'px');
        style.setProperty('--phone-legend-room',Math.max(0,phoneHeight-legendTop-8)+'px');
        style.setProperty('--phone-legend-width',Math.max(1,vw-16)+'px');
      }
      if(!holdReplayCamera){
        // A centered padded overview can occupy less than the viewport.
        // Keep the original half-viewport travel available on either side.
        const chartWidth=Math.max(1,(fitBounds?fitBounds.right-fitBounds.left:cameraWidth-chamberLeft)*zoom);
        panX=Math.ceil(vw/2+Math.max(0,(vw-chartWidth)/2)-Math.min(chamberLeft,fitBounds?.left??0)*zoom)+2;
        panY=Math.ceil(height/2-Math.min(0,fitBounds?.top??0)*zoom)+2;
      }
      sizeTrainWorld();
      refreshTextSources();
      anchor.style.left=panX+'px';anchor.style.top=panY+'px';
      zoomLevel.textContent=Math.round(zoom/fitReference*100)+'%';
      queueExpansionLayout();
      controls[0].disabled=zoom<=fitReference+1e-6;controls[1].disabled=zoom>=1.6;
      controls[2].setAttribute('aria-pressed',String(fitMode));
      // At the end of button zoom-out, center the whole board. Gestures
      // retain their pointer/pinch anchor and the board can still be panned.
      const centerOverview=!recenter&&!point&&!holdReplayCamera&&oldZoom>zoom&&zoom===floor;
      const preserveScreen=!recenter&&!point&&oldZoom===zoom;
      // Center the real post-layout extent. Probes establish the scale, but
      // badges can acquire their final widths after the panning frame is set.
      const centered=overview??((recenter||centerOverview)?liveOverviewBounds(zoom):fitBounds);
      let centerX=(centered.left+centered.right)*zoom/2;
      if((recenter||centerOverview)&&!overview&&activityFitFloor===null){
        const badgeMid=(centered.badgeLeft+centered.badgeRight)*zoom/2;
        const moat=horizontalMoat(vw);
        // Center the badges, protecting both their moat and the surrounding diagram.
        const leftLimit=Math.max(centered.right*zoom+4,centered.badgeRight*zoom+moat)-vw/2;
        const rightLimit=Math.min(centered.left*zoom-4,centered.badgeLeft*zoom-moat)+vw/2;
        centerX=Math.max(leftLimit,Math.min(rightLimit,badgeMid));
      }
      if(recenter||centerOverview){
        // New evidence badges can shift the visual center to one side of
        // the chart. Keep the promised reserve from that actual center.
        const offset=centerX-vw/2;
        const reserve=Math.ceil(Math.max(0,vw/2-(panX+offset),
          vw/2-(cameraWidth*zoom+panX-vw-offset)));
        if(reserve){
          panX+=reserve;
          sizePanWidth();
          anchor.style.left=panX+'px';
        }
      }
      board.scrollTo({
        left:recenter||centerOverview?panX+centerX-vw/2:
          preserveScreen?oldLeft+panX-oldPanX:beforeX*zoom+panX-x,
        top:recenter||centerOverview?panY+((centered?centered.top+centered.bottom:contentHeight)*zoom-height)/2:
          preserveScreen?oldTop+panY-oldPanY+headerHeight-oldHeader:beforeY*zoom+panY-y,
        behavior:'instant'
      });
      built=true;
    }
    let lastWidth=0,lastCap=0;
    function resizeCamera(recenter=false){
      if(!open||!board.clientWidth)return;
      const width=board.clientWidth,limit=cap(),head=noteDock.offsetHeight;
      if(!recenter&&built&&head===headerHeight&&width===lastWidth&&limit===lastCap){
        sizeTrainWorld();
        return;
      }
      const resized=width!==lastWidth||limit!==lastCap,oldHeader=headerHeight;
      // Recovery Fit is measured in CSS pixels for one viewport. Keeping
      // a phone's scale as desktop's 100% produces a tiny board even at
      // 160%. Rebaseline settled automatic fits, not an active replay or
      // a camera the reader took over during the motion.
      if(resized&&built&&!activityReplay&&!replayCameraTaken&&activityFitFloor!==null){
        activityFitFloor=null;
        activityLanding=null;
        fitReferenceKey='';
      }
      headerHeight=head;lastWidth=width;lastCap=limit;
      // Use a stable layout for Fit. Long, readable trains can extend into
      // the panning room without shrinking the entire board on each step.
      if(recenter||!built||resized)fitHeader=head;
      // The replay fit was automatic only until the reader took control.
      // Reflow can resize the board late in replay; retain the reader's
      // zoom and pan origin rather than treating that reflow as a new Fit.
      const holdReplayCamera=replayCameraTaken&&built&&!recenter;
      paint(zoom,recenter||!built||resized&&fitMode&&!holdReplayCamera,
        undefined,oldHeader,fitMode,null,holdReplayCamera);
    }
    if('ResizeObserver' in window){
      const observer=new ResizeObserver(()=>resizeCamera());
      for(const target of [board,phoneDates,dateArrows,boardTools])if(target)observer.observe(target);
    }
    window.visualViewport?.addEventListener('resize',()=>{if(phoneViewport.matches&&window.visualViewport.scale===1)resizeCamera();});
    addEventListener('resize',()=>resizeCamera());
    const gestures=bindBoardGestures({viewport:board,panButton,getScale:()=>zoom,zoom:manualZoom,
      zoomIn:()=>controls[1].click()});
    board.hidden=!open;legacy.hidden=open;
    const panOn=panButton.getAttribute('aria-pressed')==='true';
    gestures.setPan(panOn);legacy.classList.toggle('board-panning',panOn);
    for(const control of [panButton,badgeVisibility,fogButton])control.setAttribute('aria-controls',open?'custody-scroll':'flow-scroll');
    tools.classList.toggle('custody-tools',open);
    fogButton.addEventListener('click',()=>root.classList.toggle('custody-fog-off',fogButton.dataset.fogState==='hidden'));
    function currentBadge(billKey){
      const train=[...root.querySelectorAll('.custody-train.active')].find(row=>row.dataset.bill===billKey);
      return train?.querySelector(':scope > [data-current-edition], :scope > .custody-text-train > [data-current-edition]')
        ??train?.querySelector(':scope > .custody-text-train > .bill');
    }
    function staleBadgeInfo(id,trigger){
      if(!open||badgeHidden)return null;
      // The same evidence can back both a document and an action. For an
      // explicit click, use the actual badge rather than guessing from its ID.
      const badge=trigger
        ?(root.contains(trigger)&&trigger.matches('.custody-mark[data-custody-stale]')?trigger:null)
        :[...root.querySelectorAll('.custody-mark[data-custody-stale=version]')].find(b=>b.dataset.event===id);
      if(!badge)return null;
      const billKey=badge.dataset.custodyCompanion??badge.closest('[data-bill]')?.dataset.bill;
      const target=currentBadge(billKey);
      return {billKey,label:target&&target!==badge?badgeLabel(target):null,
        isVersion:badge.dataset.custodyStale==='version'};
    }
    function focusCurrentBadge(billKey,beforeFocus){
      return focusBadge(currentBadge(billKey),beforeFocus);
    }
    function badgeLandingDelta(badge,atLeft){
      const view=board.getBoundingClientRect(),rect=badge.getBoundingClientRect();
      return {
        left:(atLeft?rect.left:(rect.left+rect.right-board.clientWidth)/2)-view.left-board.clientLeft,
        top:(rect.top+rect.bottom-board.clientHeight-(atLeft?0:headerHeight))/2-view.top-board.clientTop
      };
    }
    function positionBadge(badge,atLeft=false){
      if(atLeft&&!edgeLanding){edgeLanding=true;sizePanWidth();}
      board.scrollBy({...badgeLandingDelta(badge,atLeft),behavior:'instant'});
    }
    function recordedActionBadges(){
      const visible=new Map();
      for(const badge of root.querySelectorAll(badgeSelector)){
        if(!badge.getBoundingClientRect().width||
           badge.matches('.custody-scheduled,.custody-agenda-forecast'))continue;
        const id=badge.dataset.custodyVersion??badge.dataset.event;
        const event=byId.get(id);
        // An edition can cite a decision, but it is not the decision badge.
        // Don't land on the text copy when that action no longer has a
        // visible badge on Today. Genuine draft and publication badges still
        // count as actions of their own. Never land on inferred legs.
        if(!event||event.custodyPolicy||badge.matches('.inferred')||
           (badge.matches('.bill,.document')&&(badge.dataset.event!==id||
             ballot(event)||knownDecision.has(id)||event.custodyCompanion)))continue;
        // One event can also have an exact route and a terminal action.
        const priority=badge.matches('.custody-enacted')?3:
          badge.matches('.decision,.custody-edge-vote,.custody-consent,.custody-context-badge')?2:
          badge.matches('.custody-finalization,.custody-procedure,.custody-letter')||
            badge.closest('[data-custody-labels]')?1:0;
        if(!visible.has(id)||visible.get(id).priority<priority)visible.set(id,{badge,priority});
      }
      return visible;
    }
    function focusInitialRecorded(preferredIds){
      if(!open||badgeHidden||!frame)return false;
      const visible=recordedActionBadges();
      function focus(id){
        const event=byId.get(id),badge=visible.get(id)?.badge;
        if(!event||!badge||event.scheduled||event.custodyEvidenceState||event.date>frame.selectedDate||!recordInScope(event))return false;
        function land(){
          // Use badge layout units, not a screen rect at the current zoom.
          const target=Math.min(.85,(board.clientWidth-28)/Math.max(1,badge.offsetWidth));
          if(target<=minimum()+.0005)return;
          if(Math.abs(zoom-target)>.0005)paint(target,false);
          // Position the chart, not the surrounding document or focus.
          positionBadge(badge,true);
        }
        land();
        const landing=frame;
        // WebKit can settle the badge's intrinsic width after the first
        // camera paint. Recompute the zoom as well as the alignment.
        const initialCorrection=new AbortController();
        const cancel=()=>initialCorrection.abort();
        for(const type of ['pointerdown','touchstart','wheel','keydown','click']){
          addEventListener(type,cancel,{capture:true,passive:true,signal:initialCorrection.signal});
        }
        const settle=()=>{
          if(initialCorrection.signal.aborted||frame!==landing||!root.contains(badge)){cancel();return;}
          land();
        };
        requestAnimationFrame(()=>requestAnimationFrame(settle));
        // Some WebKit loads defer the first animation frame. The timed
        // check also covers intrinsic sizes that settle after that paint.
        setTimeout(()=>{settle();cancel();},120);
        return true;
      }
      if(preferredIds)return preferredIds.some(focus);
      for(let i=frame.frames.length-1;i>=0;i--){
        const step=frame.frames[i];
        if(!step.prediction&&!step.today&&[...step.records??[]].reverse().some(focus))return true;
      }
      return false;
    }
    let badgeJump=null;
    function focusRecordedFromMenu(ids){
      const actions=recordedActionBadges();
      for(const id of ids){
        const badge=actions.get(id)?.badge;
        if(badge&&focusBadge(badge,()=>{},true,false))return true;
      }
      return false;
    }
    function focusBadge(badge,beforeFocus,zoomAfterPan=false,moveFocus=true,atLeft=false,allowDesktopZoom=false){
      if(!open||badgeHidden||!badge||!root.contains(badge))return false;
      beforeFocus();
      replayCameraTaken=false;
      cancelMotion();
      board.scrollIntoView({block:'nearest',inline:'nearest'});
      badgeJump?.abort();
      if(atLeft&&!edgeLanding){edgeLanding=true;sizePanWidth();}
      if(zoomAfterPan&&(allowDesktopZoom||atLeft||matchMedia('(max-width:620px)').matches)){
        const from=zoom, width=badge.getBoundingClientRect().width/from;
        const to=Math.max(from,Math.min(.85,(board.clientWidth-28)/Math.max(1,width)));
        if(matchMedia('(prefers-reduced-motion: reduce)').matches){
          paint(to,false);positionBadge(badge,atLeft);
        }else{
          const session=badgeJump=new AbortController(),landing=frame;
          const opts={capture:true,passive:true,signal:session.signal};
          for(const type of ['pointerdown','touchstart','wheel','keydown'])
            addEventListener(type,()=>session.abort(),opts);
          const fromX=board.scrollLeft,fromY=board.scrollTop;
          const delta=badgeLandingDelta(badge,atLeft);
          const toX=Math.max(0,Math.min(board.scrollWidth-board.clientWidth,fromX+delta.left));
          const toY=Math.max(0,Math.min(board.scrollHeight-board.clientHeight,fromY+delta.top));
          const start=performance.now(), ease=t=>1-Math.pow(1-t,3);
          const draw=now=>{
            if(session.signal.aborted||frame!==landing||!root.contains(badge)){
              session.abort();return;
            }
            const elapsed=Math.max(0,now-start);
            if(elapsed<210){
              const t=ease(elapsed/210);
              board.scrollTo({left:fromX+(toX-fromX)*t,top:fromY+(toY-fromY)*t,behavior:'instant'});
            }else{
              const t=ease(Math.min(1,(elapsed-210)/230));
              paint(from+(to-from)*t,false);
              positionBadge(badge,atLeft);
            }
            if(elapsed<440)requestAnimationFrame(draw);
            else session.abort();
          };
          requestAnimationFrame(draw);
        }
      }else positionBadge(badge,atLeft);
      if(moveFocus){
        badge.classList.add('custody-jump-focus');
        badge.addEventListener('blur',()=>badge.classList.remove('custody-jump-focus'),{once:true});
        badge.focus({preventScroll:true});
      }
      return true;
    }
    function searchableBadges(){
      if(!open||badgeHidden)return [];
      return [...root.querySelectorAll(badgeSelector)].flatMap(element=>{
        const sourceBadge=!element.dataset.edition&&(element.dataset.custodySearchText||element.classList.contains('custody-section'));
        if((!sourceBadge&&!element.dataset.edition)||!element.getClientRects().length||element.closest('[aria-hidden="true"]'))return [];
        const record=byId.get(element.dataset.sourceEdition??element.dataset.custodyVersion??element.dataset.event);
        const title=stripMarkup(element.dataset.custodySearchText||badgeLabel(element)||record?.title||'');
        if(!title)return [];
        const stack=element.closest('[data-custody-holder]');
        const node=stack&&nodes[stack.dataset.custodyHolder]?.[2];
        const train=element.closest('[data-bill]')?.dataset.bill;
        const badgeAct=element.closest('[data-act-color]')?.dataset.actColor;
        const acts=[...new Set(record?.lane==='s1353'?actsForRecord(record):
          badgeAct&&badgeAct!=='neutral'?[badgeAct]:actsForRecord(record))]
          .filter(act=>activeActs().includes(act));
        const status=element.matches('.custody-scheduled')?'Scheduled':
          element.matches('.custody-agenda-forecast')?'Forecast':
          element.hasAttribute('data-custody-stale')?'Earlier text':
          element.hasAttribute('data-current-edition')?'Current text':null;
        const location=node??(element.closest('[data-custody-labels]')?'On a connector':null);
        const measure=billOf(data,train)?.label;
        if(!measure&&!sourceBadge)return [];
        const key='source:'+(record?.id??element.dataset.event)+':'+title;
        return [{element,title,record,acts,measure:measure??title,sourceBadge,key,details:[status,location,train&&billOf(data,train)?.label,record?.date]}];
      });
    }
    function badgesOnDay(date){
      if(!open||badgeHidden)return [];
      return [...root.querySelectorAll(badgeSelector)].flatMap((element,i)=>{
        // An edition can link to an older source. Date it by the action
        // that added it, not the publication date of its evidence link.
        const record=byId.get(element.dataset.custodyVersion??element.dataset.event);
        const introduced=record?.firstShownOnBoard??record?.date;
        if(introduced!==date||record.custodyPolicy)return [];
        const {x,y}=element.getBoundingClientRect();
        const act=element.closest('[data-act-color]')?.dataset.actColor;
        return [{id:'custody:'+i,mark:{element,x,y},record,act,
          title:badgeLabel(element)||element.getAttribute('aria-label')||record.title}];
      });
    }
    function activityTargets(ids){
      if(badgeHidden)return [];
      return [...root.querySelectorAll(badgeSelector)].filter(badge=>
        ids.has(badge.dataset.event)||ids.has(badge.dataset.custodyVersion)||
        badge.dataset.custodyOptionMembers?.split(' ').some(id=>ids.has(id))||
        [badge,badge.closest('.custody-moving-text'),badge.closest('.custody-text-train')]
          .some(node=>node?.getAnimations().some(animation=>
            animation.playState==='running'&&animation.effect?.getKeyframes().some(key=>key.transform))));

    }
    return {setBadgesHidden(hidden){
      if(badgeHidden===hidden)return;
      badgeHidden=hidden;
      if(open)render();
    },setFrame(frames,stop,animate,selectedDate,showTodayAgenda=false){
      if(activityLanding&&(activityLanding.stop!==stop||activityLanding.scope!==activityScope()))activityLanding=null;
      frame={frames,stop,selectedDate,showTodayAgenda};render(animate);
    },refresh(){render();},refreshTextSources,activityView:()=>board,activityScale:()=>zoom,activityTargets,
      fit:fitBoard,beginActivityReplay,endActivityReplay,activityReplayIsCurrent:session=>session===activityReplay,staleBadgeInfo,focusCurrentBadge,focusBadge,focusInitialRecorded,focusRecordedFromMenu,badgesOnDay,searchableBadges,rememberVisit,restoreVisit,remainingMotion:()=>Math.max(0,motionUntil-performance.now())};
  }
  window.FlockCustody={compactBadgeDate,withBadgeDate,badgeExpansionPlacement,conductIcon,flagConduct,sourceBillLabel,actionEvidence,debateEvidence:actionEvidence,mount,model,routeLayout,routePoints,motionFrames,bindBoardGestures,textSourceStates,crossingGaps};
})();
