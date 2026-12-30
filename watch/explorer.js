(() => {
  'use strict';
  const footerBox=document.getElementById('about-flock');
  const footerCue=document.querySelector('.project-footer-scroll-cue');
  if(footerBox&&footerCue){
    const syncFooterCue=()=>footerCue.toggleAttribute('data-at-end',
      footerBox.scrollHeight-footerBox.clientHeight-Math.max(0,footerBox.scrollTop)<=1);
    footerBox.addEventListener('scroll',syncFooterCue,{passive:true});
    if(typeof ResizeObserver==='function'){
      const footerResize=new ResizeObserver(syncFooterCue);
      footerResize.observe(footerBox);
      footerResize.observe(footerBox.firstElementChild);
    }else{
      window.addEventListener('resize',syncFooterCue);
    }
    syncFooterCue();
  }
  const data=JSON.parse(document.getElementById('evidence').textContent);
  const all=[...data.events,...data.next];
  const byId=new Map(all.map(e=>[e.id,e]));
  // Native dated records are the editorial view; the archive and disclosed
  // uncertainty remain one click away, rather than filling the board.
  if(data.backbone){
    const box=document.getElementById('backbone-history');
    if(box){
      box.hidden=false;
      const a=document.createElement('a');a.href=data.backbone.archive;a.target='_blank';a.rel='noopener noreferrer';a.textContent='Git Congress · available source history ↗';
      const d=document.createElement('details'),summary=document.createElement('summary');
      summary.textContent='Coverage and evidence gaps';
      d.append(summary);
      const p=document.createElement('p');p.textContent=data.backbone.coverageNote;d.append(p);
      if(data.backbone.methodBadgeCoverage){const b=document.createElement('p');const c=data.backbone.methodBadgeCoverage;
        b.textContent=c.bound+'/'+c.nativeRecords+' native recorded entries have an atlas-linked method story; unmatched entries retain their existing sourced labels pending review. Amounts without a verified coverage period are omitted from v2 badge actor labels.';d.append(b);}

      const g=document.createElement('p');g.textContent=data.backbone.gapCount+' disclosed gaps in '+data.backbone.recordCount+' reviewed records.';d.append(g);
      const list=document.createElement('ul');for(const row of data.backbone.gaps){
        const li=document.createElement('li');li.textContent=(row.date??'Date unknown')+' · '+row.label+' · '+row.missing;
        const src=row.sources[0];if(src){const link=document.createElement('a');link.href=src[1];link.target='_blank';link.rel='noopener noreferrer';link.textContent=' Source ↗';li.append(link)}list.append(li);
      }d.append(list);
      if(data.backbone.pendingSourceRows?.length){
        const pending=document.createElement('details'),h=document.createElement('summary');h.textContent=data.backbone.pendingSourceRows.length+' source actions awaiting method review';pending.append(h);
        const rows=document.createElement('ul');for(const r of data.backbone.pendingSourceRows){const li=document.createElement('li');li.textContent=r.date+' · '+r.label+' · '+r.missing;const link=document.createElement('a');link.href=r.source;link.target='_blank';link.rel='noopener noreferrer';link.textContent=' Source ↗';li.append(link);rows.append(li)}pending.append(rows);d.append(pending);
      }box.append(a,d);
    }
  }

  const amendmentBadgeCode=record=>(byId.get(record?.supersedesBadge)?.amendmentCode??record?.amendmentCode)
    ?.replace(/^(?:[SH]\.Amdt\.|Nos?\.)\s+/,'');
  const packageForecast=data.packageForecast;
  const supportedActs=['NDAA','IAA','FIA','Organ','Ukraine','Memorial'];
  const iranFundingContextActs=['NDAA','IAA','FIA','Ukraine'];
  const scheduledUkraine=data.events.some(event=>event.id==='senate-2913-rescheduled')?'senate-2913-rescheduled':'senate-2913-cloture';
  const iconDefinitions={
    'conduct-watch':data.terms['conduct-watch'].definition,
    draft:'Published text: Proposed wording made public. Not a vote.',
    amendment:'Amendment or proposal: Suggested changes to a measure. Not necessarily filed or adopted.',
    'floor-debate':'Floor debate: On-record speaking turns, not votes.',
    hearing:'Committee hearing: Testimony to a committee or subcommittee, not a vote.',
    'public-speech':'Public speech: Documented remarks, not a vote or change in custody.',
    interview:'Interview / press remarks: An attributed account, not a filing, vote, or change in custody.',
    letter:'Signed letter: A written request, not a legislative vote.',
    procedure:'Procedure: A step such as taking up a bill, filing a motion, or referring a bill. Not a recorded vote.',
    'debate-rules':'Debate rules: How a chamber will consider a measure.',
    'committee-hold':'Awaiting formal committee report: The committee voted, but has not formally filed its recommendation.',
    vote:'Recorded vote: The chamber or committee voted; read the badge for what was decided.',
    signing:'Signed bill: A documented signature on an enrolled bill. A congressional officer signing it is not presidential enactment.',
    law:'Became law: Enactment is documented.',
    frankenstein:'Frankenstein bill: An existing bill number used or proposed to carry text from multiple measures. The icon does not confirm a forecast.',
    'scheduled-vote':'Vote schedule: When a vote was expected, not its result.'
  };
  const carrierIcon=()=>{const icon=el('span',null,'replay-icon-face');icon.dataset.icon='frankenstein';icon.title=iconDefinitions.frankenstein;icon.setAttribute('aria-hidden','true');return icon;};
  const savedFilter=new URLSearchParams(location.search).get('acts');
  const savedActs=(savedFilter??'').split(',');
  const selectedActs=new Set(savedFilter===''?[]:supportedActs.filter(act=>savedActs.includes(act)));
  if(savedFilter!==''&&!selectedActs.size)for(const act of supportedActs)selectedActs.add(act);
  const activeActs=()=>supportedActs.filter(act=>selectedActs.has(act));
  const actForBillColor=key=>data.billColors[key]?.act??(key==='proposal'?'IAA':'NDAA');
  const billInScope=key=>key==='iran-withdrawal'?recordInScope(byId.get('iran-withdrawal-house-introduced')):
    key==='proposal'?selectedActs.has('IAA')||selectedActs.has('NDAA'):
    key===packageForecast.color?selectedActs.has('Ukraine'):selectedActs.has(actForBillColor(key));
  const pieceInScope=id=>id==='sec618'?selectedActs.has('IAA')||selectedActs.has('NDAA'):billInScope(data.replayPieces[id].billColor);
  function recordInScope(e){
    if(!selectedActs.size||e.availableAt&&Date.now()<Date.parse(e.availableAt))return false;
    // Oversight is a neutral standalone committee record, not a bill/Act.
    if(e.custodyOversight)return selectedActs.size===supportedActs.length;
    // Unassigned public drafts are visible context, not attributed to any Act.
    if(e.custodyNeutralDraft)return true;
    // The Organ-only trail excludes unrelated standalone resolutions.
    if(selectedActs.size===1&&selectedActs.has('Organ'))return actsForRecord(e).includes('Organ');
    if(selectedActs.size===1&&selectedActs.has('Memorial'))return actsForRecord(e).includes('Memorial');
    if(e.sharedActs)return e.sharedActs.some(act=>selectedActs.has(act));
    if(e.track?.startsWith('Iran funding'))return iranFundingContextActs.some(act=>selectedActs.has(act)); // Related context, not attached.
    if(e.id==='house-funding-substitute-1520')return selectedActs.has('Organ');
    if(e.id==='funding-cliff')return selectedActs.has('NDAA')||selectedActs.has('Organ')||selectedActs.has('Ukraine');
    if(e.id==='senate-2913-rescheduled')return selectedActs.has('Ukraine');
    if(e.ukraineBadge)return selectedActs.has('Ukraine');
    if(futureIds.has(e.id)||['funding-cliff','review-window','read-technology'].includes(e.id))return selectedActs.has('NDAA');
    if(e.id==='read-intel')return selectedActs.has('IAA');
    if(data.billColors[e.lane])return billInScope(e.lane);
    if(selectedActs.size===1&&selectedActs.has('FIA'))return false;
    const pieces=data.replayEvidence[e.id]?.pieces??[];
    return pieces.length?pieces.some(pieceInScope):true;
  }
  const packageRoutes=new Map([
    ['package-forecast-funding','funding'],
    ['package-forecast-house','defense'],
    ['package-forecast-senate','defense']
  ]);
  // The document an event is about is independent of the provisions it highlights.
  const eventBillScopes={
    'senate-6574':'s4784','senate-6691':'s4784',
    'intel-bill':'s4615','senate-bill':'s4784','house-draft':'hr8800',
    'luna-submitted-1393':'hr8800','luna-submitted-1394':'hr8800','luna-floor-319':'hr8800','luna-floor-320':'hr8800',
    'luna-edits':'hr8800','house-passed':'hr8800','senate-received-house':'hr8800','senate-procedure':'hr2913','senate-2913-cloture':'hr2913','senate-2913-rescheduled':'hr2913'
  };
  for(const event of data.events){
    if(event.boardMarker?.billKey){
      const markerTerm=data.billColors[event.boardMarker.billKey].term;
      // A board color does not override an explicit legislative namespace.
      if(markerTerm)eventBillScopes[event.id]=markerTerm;
    }else if(event.stageBadge?.billKey)eventBillScopes[event.id]=data.billColors[event.stageBadge.billKey].term;
    else if(event.lane==='organ')eventBillScopes[event.id]='hr1520';
    else if(event.ukraineBadge)eventBillScopes[event.id]='hr2913';
    else if(event.stageBadge||event.id.endsWith('-original')||event.id.startsWith('house-ndaa-'))
      eventBillScopes[event.id]={house:'hr8800',senate:'s4784',intel:'s4615'}[event.lane];
  }
  const eventActScopes={
    'read-technology':'ndaa','read-intel':'iaa','funding-cliff':'fundinglaw',
    'iran-funding-draft':'iran-funding','iran-house-cutoff-draft':'iran-funding',
    'house-funding-substitute-1520':'organ','senate-2913-rescheduled':'ukraine',
    'iran-draft-added-to-board':'iran-funding',
    'next-text':'ndaa','next-house':'ndaa','next-senate':'ndaa','next-both':'ndaa','next-president':'ndaa'
  };
  const termBillScopes={amend319:'hr8800',amend320:'hr8800',roll278:'hr8800','sec618-amdt6691':'s4784'};
  const letterInfo='signed-letter-info';
  const letterInfoTitle='Signed letter';
  const letterInfoText='Multiple envelope badges can open the same letter. An Act color identifies the cited bill, not the letter’s author or a confirmed change to the bill.';
  const letterRoute=(event,piece)=>'letter--'+event+'--'+piece;
  const letterReferenceCount=letter=>Object.keys(letter.boardQueries??letter.requests).length;
  const letterInboxCount=letter=>el('span',String(letterReferenceCount(letter)),'letter-inbox-count');
  function scopedLetterSections(letterId,key){
    const letter=data.letterRequests?.[letterId];
    const ids=Object.keys(letter?.requests??{}).filter(id=>data.replayPieces[id]?.billColor===key);
    const featured=letter?.featuredSections??ids;
    const shown=ids.filter(id=>featured.includes(id)),more=ids.filter(id=>!featured.includes(id));
    return {ids,shown,more,codes:shown.map(id=>data.replayPieces[id].label).join(', ')};
  }
  function letterScope(route){
    const match=/^letter--([\w-]+)--([\w-]+)$/.exec(route);
    if(!match)return null;
    const [,id,piece]=match,letter=data.letterRequests?.[id];
    return letter&&Object.hasOwn(letter.requests,piece)?{id,piece,letter}:null;
  }
  // Color identifies the source bill's Act, not the subject of the provision.
  const billKeyByTerm={hr8800:'house',s4784:'senate',s4615:'intel',hr2913:'ukraine',hr1520:'organ',
    ...Object.fromEntries(Object.entries(data.billColors).filter(([,bill])=>bill.term).map(([key,bill])=>[bill.term,key]))};
  const actByTerm={ndaa:'NDAA',iaa:'IAA',organ:'Organ','organ-act':'Organ',ukraine:'Ukraine'};
  const actsForBill=key=>data.billColors[key]?.act?[data.billColors[key].act]:[];
  const actsForLetter=id=>Object.values(data.letterRequests?.[id]?.boardQueries??{})
    .flatMap(query=>query.targets.flatMap(target=>actsForBill(target.billKey)));
  const actsForPiece=id=>id==='sec618'?actsForLetter('removal-letter'):actsForBill(data.replayPieces[id]?.billColor);
  const actsForTerm=id=>actByTerm[id]?[actByTerm[id]]:data.replayPieces[id]?actsForPiece(id):
    actsForBill(billKeyByTerm[termBillScopes[id]??id]);
  function actsForRecord(record){
    if(!record)return [];
    if(record.lane==='s1353')return ['Memorial'];
    if(record.custodyActColor==='neutral')return [];
    if(record.sharedActs)return record.sharedActs;
    if(data.letterRequests?.[record.id])return actsForLetter(record.id);
    const law=enactedPublicLaw(record);
    if(law)return actsForBill(law.billKey);
    return actsForBill(billKeyByTerm[eventBillScopes[record.id]]??record.lane)
      .concat(actsForTerm(eventActScopes[record.id]));
  }
  const actsForPackage=scenario=>scenario==='funding'?['Ukraine']:['NDAA','Ukraine'];
  const uniqueActs=acts=>supportedActs.filter(act=>acts.includes(act));
  // Preserve a record’s source scope; show just its selected Acts in replay controls.
  const activeScope=acts=>uniqueActs(acts).filter(act=>selectedActs.has(act));
  const scopeOf=element=>element?.dataset.actScope?.split(' ').filter(Boolean)??[];
  function tagActs(element,acts){
    const scope=uniqueActs(acts);
    element.dataset.actScope=scope.join(' ');
    element.dataset.actColor=scope.length===1?scope[0]:'neutral';
    return element;
  }
  const combinedMemorial=record=>data.backbone?.nativeVersion?
    record?.v2ActNamespace==='FIA + Memorial':record?.lane==="s1353"&&record.id.startsWith("fia-s1353-");
  const combinedMemorialActs=data.backbone?.nativeVersion?['FIA','Memorial']:['Memorial','FIA'];
  // The carrier filter still owns S. 1353; its displayed identity changes with the verified splice.
  function recordActPills(acts,record){
    if(!combinedMemorial(record))return actPills(acts);
    const row=el("span",null,"act-tags");
    const pill=tagActs(el("span",combinedMemorialActs.join(" + "),"act-pill"),acts);
    pill.dataset.actColor="neutral";
    row.append(pill);
    return row;
  }
  function actPills(acts){
    const row=el('span',null,'act-tags');
    for(const act of uniqueActs(acts))row.append(tagActs(el('span',act,'act-pill'),[act]));
    return row;
  }
  const flowNodes=data.process.nodes.map(node=>({...node}));
  const flowById=new Map(flowNodes.map(n=>[n.id,n]));
  flowById.set('intel-track',flowById.get('senate-floor-access')); // Preserve existing links to the former parking node.
  const billVersions=new Map(data.replay.flatMap(stop=>Object.values(stop.chipStatus??{}))
    .filter(version=>!version.textRecord).map(version=>['bill-version-'+version.record,version]));
  const inspector=document.getElementById('inspector'), evidenceDialog=document.getElementById('evidence-dialog');
  const flowScroll=document.getElementById('flow-scroll');
  const stripMarkup=s=>s.replace(/\[\[([\w-]+)(?:\|([^\]]+))?\]\]/g,(_,id,label)=>label??data.terms[id]?.name??id);
  const {width:fullFlowWidth,height:flowHeight}=data.process;
  let flowWidth=fullFlowWidth,trainWidth=0,trainTop=0,trainBottom=flowHeight;
  const boardWidth=()=>Math.max(flowWidth,trainWidth);
  const boardHeight=()=>trainBottom-trainTop;
  const pretty=s=>new Date(s+'T00:00:00Z').toLocaleDateString('en-US',{month:'short',day:'numeric',timeZone:'UTC'});
  const el=(tag,text,cls)=>{const a=document.createElement(tag);if(text)a.textContent=text;if(cls)a.className=cls;return a;};
  let custodyNavigation;
  function actorInfraction(id){const p=data.people[id];return data.actorInfractions?.[p?.bioguide??id.replace(/^bio-/,'').toUpperCase()]??null;}
  function decorateActor(button,id){if(actorInfraction(id)){button.dataset.actorInfraction='';button.setAttribute('aria-label',button.textContent+' · Editorial red card');}return button;}
  function appendActorInfraction(parent,id){
    const flag=actorInfraction(id);if(!flag)return;
    const box=el('section',null,'actor-infraction-detail');
    box.append(el('h3',flag.label),el('p',flag.reason));
    const list=el('ul');for(const [label,url] of flag.sources){const li=el('li');li.append(link(label+' ↗',url));list.append(li);}
    box.append(list);parent.append(box);
  }
  const btn=(label,key,id,cls)=>{const b=el('button',label,cls);b.type='button';b.dataset[key]=id;if(key==='person'||key==='personFlag')decorateActor(b,id);return b;};
  const link=(label,href)=>{
    const a=el('a',label);a.href=href;
    if(/^https?:$/.test(a.protocol)&&a.origin!==location.origin){
      a.target='_blank';a.rel='noopener noreferrer';
    }
    return a;
  };
  const familyName=p=>p.familyName??(p.name==='Chris Van Hollen'?'Van Hollen':p.name.split(' ').at(-1));
  const personLabel=id=>{const p=data.people[id];return p.hearingWitness?p.officeRole+' '+p.name:(p.officeRole??(p.district?'Representative':'Senator'))+' '+familyName(p)+' ('+p.party+'–'+p.state+')';};
  const personAliases=new Map();
  const ambiguousSurnames=new Set();
  for(const [id,p] of Object.entries(data.people)){
    // Roster-only identities are linked explicitly; avoid ambiguous surname auto-links in narrative copy.
    if(id.startsWith('bio-'))continue;
    const last=familyName(p);
    if(personAliases.has(last))ambiguousSurnames.add(last);
    personAliases.set(last,id);
    personAliases.set(p.name,id);
    personAliases.set((p.officeRole??(p.district?'Representative':'Senator'))+' '+last,id);
    personAliases.set(last+' ('+p.party+'–'+p.state+')',id);
  }
  for(const last of ambiguousSurnames)personAliases.delete(last);
  const personNamePattern=new RegExp('(?<![\\p{L}])(?:(?:Senators?|Representatives?|Sen\\.|Rep\\.) )?('+[...personAliases.keys()]
    .filter(label=>!label.startsWith('Senator ')&&!label.startsWith('Representative ')&&!label.includes(' ('))
    .sort((a,b)=>b.length-a.length).join('|')+'|'+[...ambiguousSurnames].join('|')+')(?: \\(([DRI])[-–]([A-Z]{2})\\))?(?![\\p{L}])','gu');
  function addPersonLinks(root,self=null,scopedNames={}){
    const extra=Object.keys(scopedNames).sort((a,b)=>b.length-a.length);
    const exact=extra.length?new RegExp('(?<![\\p{L}])(?:'+extra.map(name=>
      [...name].map(c=>'.+*?^$()[]{}|\\'.includes(c)?'\\'+c:c).join('')).join('|')+')(?![\\p{L}])','gu'):null;
    for(const button of root.querySelectorAll('button[data-entity]')){
      const id=data.terms[button.dataset.entity]?.person;
      if(!id||!data.people[id])continue;
      delete button.dataset.entity;button.dataset.person=id;button.textContent=personLabel(id);decorateActor(button,id);
    }
    const walker=document.createTreeWalker(root,NodeFilter.SHOW_TEXT),nodes=[];
    while(walker.nextNode()){
      const n=walker.currentNode;
      if(!n.parentElement.closest('a,button,script,style,[data-no-enrichment]'))nodes.push(n);
    }
    for(const n of nodes){
      const frag=document.createDocumentFragment();let offset=0;
      const matches=[...n.data.matchAll(personNamePattern),...(exact?n.data.matchAll(exact):[])];
      matches.sort((a,b)=>a.index-b.index||b[0].length-a[0].length);
      for(const m of matches){
        if(m.index<offset)continue;
        const id=scopedNames[m[0]]??personAliases.get(m[2]?m[1]+' ('+m[2]+'–'+m[3]+')':'')??
          personAliases.get((m[0].startsWith('Rep')?'Representative ':m[0].startsWith('Sen')?'Senator ':'')+m[1])??personAliases.get(m[1]);
        if(!id)continue;
        // Mike Rogers (AL-03), not Harold Rogers (KY-05) or an act named in his honor.
        if(id==='rogers'&&((m[3]&&m[3]!=='AL')||/Harold\s+$/.test(n.data.slice(0,m.index))||
          /Michael D\.\s+$/.test(n.data.slice(0,m.index))))continue;
        frag.append(n.data.slice(offset,m.index),id===self?document.createTextNode(personLabel(id)):btn(personLabel(id),'person',id,'term'));
        offset=m.index+m[0].length;
        if(id==='rogers'){
          const district=n.data.slice(offset).match(/^ \(R[-–]AL[-–]0?3\)/);
          if(district)offset+=district[0].length;
        }
      }
      if(offset){frag.append(n.data.slice(offset));n.replaceWith(frag);}
    }
  }
  function addContact(parent,p){
    const box=el('div',null,'office-links');
    if(p.phone)box.append(link('D.C. '+p.phone,'tel:+1'+p.phone.replace(/\D/g,'')));
    if(p.site)box.append(link('Official office website ↗',p.site));
    if(p.contactSource)box.append(link('Verify contact ↗',p.contactSource));
    if(box.childElementCount)parent.append(box);
  }
  const retiredTiming=e=>e.forecast?.active===false;
  const recordTitle=e=>retiredTiming(e)?e.title.replace('Forecast: ',''):e.title;
  const when=e=>retiredTiming(e)?e.status:e.date?pretty(e.date)+(e.ukraineBadge?', '+e.date.slice(0,4):''):e.start?pretty(e.start)+'–'+pretty(e.end):e.forecast?dateLabel(e.forecast):'No date';
  const actionsByAnchor=new Map(data.actionPlan.items.map(a=>[a.anchor,a]));
  const actionsByDetails=new Map(data.actionPlan.items.map(a=>[a.details,a]));
  const actionNumber=a=>a.step+(a.branch?'.'+a.branch:'')+' of '+data.actionPlan.steps;
  const dateLabel=f=>'Forecast: '+f.caption+' (rough estimate)';
  const futureIds=new Set(data.next.map(e=>e.id));
  const easternDay=new Intl.DateTimeFormat('en-CA',{timeZone:'America/New_York',year:'numeric',month:'2-digit',day:'2-digit'});
  const realToday=()=>{
    const parts=Object.fromEntries(easternDay.formatToParts(new Date()).map(({type,value})=>[type,value]));
    return parts.year+'-'+parts.month+'-'+parts.day;
  };
  const lawOutcomeNodes=new Set(['signed','no-action','override']);
  function enactedPublicLaw(record){
    const law=record.enactment;
    if(!law||futureIds.has(record.id)||record.forecast||record.scheduled||!record.date||record.date>realToday())return null;
    if(!lawOutcomeNodes.has(law.node)||!record.processLink?.nodes.includes(law.node)||!data.billColors[law.billKey])return null;
    const match=/^(\d+)-(\d+)$/.exec(law.publicLaw);
    if(!match)return null;
    const root='https://www.govinfo.gov/content/pkg/PLAW-'+match[1]+'publ'+match[2]+'/';
    return typeof law.source==='string'&&law.source.startsWith(root)?law:null;
  }
  const svgNS='http://www.w3.org/2000/svg';
  const svgEl=(name, attrs)=>{const a=document.createElementNS(svgNS,name);for(const [k,v] of Object.entries(attrs))a.setAttribute(k,v);return a;};
  const textSourceOperationLabels={matching:'Matching text',rewritten:'Rewritten text'};
  function textSourceOperationIcon(operation){
    if(!textSourceOperationLabels[operation])return null;
    const icon=svgEl('svg',{class:'text-source-operation','aria-hidden':'true',focusable:'false',
      'data-text-operation':operation,viewBox:operation==='matching'?'0 0 20 20':'0 0 30 20',
      fill:'none',stroke:'currentColor','stroke-width':'1.8','stroke-linecap':'round','stroke-linejoin':'round'});
    if(operation==='matching'){
      icon.append(svgEl('path',{d:'M6 14H3V2h10v3'}),svgEl('rect',{x:7,y:6,width:10,height:12,rx:1}));
    }else{
      // Rings at the bottom; the two blades open upward.
      icon.append(svgEl('circle',{cx:4,cy:15,r:2.5}),svgEl('circle',{cx:12,cy:15,r:2.5}),
        svgEl('path',{d:'M5.5 13 13.5 2 M10.5 13 2.5 2'}));
      icon.append(svgEl('path',{d:'M18 15.5l1-4 6.5-6.5 3 3-6.5 6.5-4 1z M24 6.5l3 3'}));
    }
    return icon;
  }
  const flow=el('section',null,'approval-flow');
  const boardSpace=el('div',null,'board-space');
  flow.style.width=flowWidth+'px';
  flow.style.height=flowHeight+'px';
  flow.setAttribute('aria-labelledby','approval-title');boardSpace.append(flow);flowScroll.append(boardSpace);
  const wires=svgEl('svg',{class:'approval-wires',width:flowWidth,height:flowHeight,'aria-hidden':'true'});flow.append(wires);
  const defs=svgEl('defs',{});
  for(const kind of ['version','watch','influence','stall','forecast']){
    const marker=svgEl('marker',{id:'arr-'+kind,markerWidth:7,markerHeight:7,refX:6,refY:3.5,orient:'auto-start-reverse'});
    marker.append(svgEl('path',{d:'M0,0 L7,3.5 L0,7 z',class:'arrow-'+kind}));defs.append(marker);
  }
  wires.append(defs);

  for(const act of supportedActs){
    const marker=svgEl('marker',{id:'arr-forecast-'+act,markerWidth:7,markerHeight:7,refX:6,refY:3.5,orient:'auto-start-reverse'});
    marker.append(tagActs(svgEl('path',{d:'M0,0 L7,3.5 L0,7 z',class:'arrow-forecast'}),[act]));
    defs.append(marker);
  }
  const flowLabel=n=>n.displayNumber===false?n.title:n.code+' · '+n.title;
  for(const node of flowNodes){
    const {id,left,top,body,tone}=node;
    const b=btn('','event','process-'+id,'flow-step '+tone);
    b.dataset.flowNode=id;b.id='flow-'+id;b.style.left=left+'px';b.style.top=top+'px';
    b.append(el('strong',flowLabel(node)),el('span',body));flow.append(b);
  }
  const paths=data.process.edges.map(edge=>({...edge})),edgeLabels=new Map(),wirePaths=[];
  const addWire=(d,attrs)=>{
    const wire=svgEl('path',{d,...attrs});
    wires.append(wire);wirePaths.push({wire,d});return wire;
  };
  for(const {from_:from,to,path:d,code,label,left,top,tone:kind,bidirectional,bridge} of paths){
    if(bridge)addWire(d,{class:'decision-bridge'});
    const path=addWire(d,{class:'decision-wire '+kind,'marker-end':'url(#arr-'+(kind==='forward'?'version':kind==='influence'?'influence':kind==='stall'?'stall':'watch')+')','data-from':from,'data-to':to,'data-code':code});
    if(bidirectional)path.setAttribute('marker-start',path.getAttribute('marker-end'));
    if(label){
      const tag=el('span',label,'flow-link '+kind);
      tag.style.left=left+'px';tag.style.top=top+'px';tag.dataset.edgeCode=code;edgeLabels.set(code,tag);flow.append(tag);
    }
  }
  const pathText=el('ul',null,'flow-path-text');pathText.id='approval-paths';
  for(const {from_,to,label,bidirectional} of paths){
    const row=el('li',flowById.get(from_).title+(bidirectional?' ↔ ':' → ')+flowById.get(to).title+': '+label);
    pathText.append(row);
  }
  flow.append(pathText);
  const junctions=data.process.junctions.map(({x,y,color})=>{
    const circle=svgEl('circle',{cx:x,cy:y,r:3,fill:color});
    wires.append(circle);return {circle,x};
  });
  let compactGaps=null;
  function setBoardGeometry(compact){
    if(!compactGaps){
      // Reserve every card and label's full width, even when an act filter hides it.
      // Keep extra clearance at docks for the widest replay labels and signed letters.
      const occupied=[[0,95],[fullFlowWidth-75,fullFlowWidth]];
      for(const node of data.process.nodes){
        const card=document.getElementById('flow-'+node.id);
        occupied.push([node.left-12,node.left+Math.max(255,card.offsetWidth)+12]);
      }
      for(const edge of data.process.edges){
        const tag=edgeLabels.get(edge.code);
        if(!tag)continue;
        const width=tag.offsetWidth;
        const replayWidth=(edge.code==='4S.3'?260:0);
        const hasForecastDock=edge.code==='6H.3'||edge.code==='6S.3';
        const dockOverhang=hasForecastDock?Math.max(0,(170-width)/2):0;
        occupied.push([edge.left-dockOverhang-12,edge.left+Math.max(width+dockOverhang,replayWidth)+12]);
      }
      compactGaps=[];
      let right=0;
      for(const [start,end] of occupied.sort((a,b)=>a[0]-b[0])){
        const length=start-right;
        if(length>40)compactGaps.push({start:right,end:start,trim:length-Math.max(40,length*.35)});
        right=Math.max(right,end);
      }
    }
    // Apply a monotone x-only transform. Protected spans translate rigidly;
    // M/L/H x coordinates follow it, while y coordinates and path commands stay put.
    const x=source=>compact?Math.round(source-compactGaps.reduce((sum,gap)=>
      sum+gap.trim*Math.max(0,Math.min(1,(source-gap.start)/(gap.end-gap.start))),0)):source;
    flowWidth=x(fullFlowWidth);
    flow.style.width=flowWidth+'px';
    wires.setAttribute('width',flowWidth);
    for(const [i,node] of flowNodes.entries()){
      node.left=x(data.process.nodes[i].left);
      document.getElementById('flow-'+node.id).style.left=node.left+'px';
    }
    for(const [i,edge] of paths.entries()){
      if(!edgeLabels.has(edge.code))continue;
      edge.left=x(data.process.edges[i].left);
      edgeLabels.get(edge.code).style.left=edge.left+'px';
    }
    for(const {wire,d} of wirePaths){
      wire.setAttribute('d',compact?d.replace(/([MLH])(-?\d+(?:\.\d+)?)/g,(_,command,left)=>command+x(Number(left))):d);
    }
    for(const {circle,x:originalX} of junctions)circle.setAttribute('cx',x(originalX));
  }
  const minus=document.getElementById('board-minus'),plus=document.getElementById('board-plus');
  const fit=document.getElementById('board-fit'),scaleText=document.getElementById('board-scale');
  let scale=1,fitMode=true,boardPadX=0,boardPadY=0;
  function boardHeightCap(){
    return parseFloat(getComputedStyle(flowScroll).maxHeight)||
      (matchMedia('(max-width:620px)').matches?innerHeight*.57:Math.min(innerHeight*.64,650));
  }
  function panningRoom(){
    // Reserve room from the first render so turning Pan on never changes layout.
    // A half viewport on every side lets even the outermost entity reach the center.
    return [Math.ceil(flowScroll.clientWidth/2)+2,Math.ceil(boardHeightCap()/2)+2];
  }
  function minimumScale(){
    const viewportWidth=flowScroll.clientWidth||boardWidth();
    const viewportHeight=boardHeightCap();
    // Leave a pixel of clearance so fractional scaling cannot clip the last row or column.
    return Math.min(1,(viewportWidth-1)/boardWidth(),(viewportHeight-1)/boardHeight());
  }
  function overviewScale(){
    const width=flowScroll.clientWidth||boardWidth(),moat=Math.max(12,width*.04);
    return Math.min(minimumScale(),Math.max(1,width-2*moat)/boardWidth());
  }
  function zoom(value,isFit,point){
    const frame=flowScroll.getBoundingClientRect();
    const anchorX=Number.isFinite(point?.clientX)?Math.max(0,Math.min(flowScroll.clientWidth,point.clientX-frame.left-flowScroll.clientLeft)):flowScroll.clientWidth/2;
    const anchorY=Number.isFinite(point?.clientY)?Math.max(0,Math.min(flowScroll.clientHeight,point.clientY-frame.top-flowScroll.clientTop)):flowScroll.clientHeight/2;
    const before={x:(flowScroll.scrollLeft+anchorX-boardPadX)/scale,y:(flowScroll.scrollTop+anchorY-boardPadY)/scale};
    const min=minimumScale();
    const floor=overviewScale();
    scale=isFit?floor:Math.max(floor,Math.min(value,1.6));fitMode=isFit;
    flow.style.transform='scale('+scale+')';
    flow.classList.toggle('board-at-fit',fitMode);
    // Keep the markers prominent in an overview, but let the bill text lead when zoomed in.
    const watchSize=Math.max(21,Math.min(26,24*Math.sqrt(.35/scale)));
    flow.style.setProperty('--board-watch-size',(watchSize/scale)+'px');
    flow.style.setProperty('--board-letter-count-min',(fitMode?0:14/scale)+'px');
    flow.style.setProperty('--board-letter-digit-min',(9/scale)+'px');
    const [panX,panY]=panningRoom();
    boardPadX=panX;boardPadY=panY-trainTop*scale;
    flow.style.left=boardPadX+'px';
    flow.style.top=boardPadY+'px';
    boardSpace.classList.toggle('board-padded',boardPadX>0);
    boardSpace.style.width=(boardWidth()*scale+2*boardPadX)+'px';
    boardSpace.style.height=(boardHeight()*scale+2*panY)+'px';
    // Zoom the canvas inside its fitted frame; the page below must not move.
    flowScroll.style.height=Math.ceil(boardHeight()*min)+'px';
    scaleText.textContent=Math.round(scale/floor*100)+'%';
    minus.disabled=scale<=floor;plus.disabled=scale>=1.6;
    fit.setAttribute('aria-pressed',String(fitMode));
    const recenter=isFit||(!point&&scale===floor&&value<=floor);
    flowScroll.scrollLeft=recenter?boardPadX+(boardWidth()*scale-flowScroll.clientWidth)/2:
      before.x*scale+boardPadX-anchorX;
    flowScroll.scrollTop=recenter?panY+(boardHeight()*scale-flowScroll.clientHeight)/2:
      before.y*scale+boardPadY-anchorY;
  }
  minus.addEventListener('click',()=>zoom(scale-overviewScale()*.2,false));
  plus.addEventListener('click',()=>zoom(scale+overviewScale()*.2,false));
  const fitBoardView=()=>zoom(minimumScale(),true);
  fit.addEventListener('click',fitBoardView);
  function resizeBoardViewport(){
    if(!flowScroll.clientWidth)return;
    const [x,y]=panningRoom(),originY=y-trainTop*scale;
    if(fitMode&&(Math.abs(scale-overviewScale())>1e-6||x!==boardPadX||originY!==boardPadY)){
      zoom(minimumScale(),true);
    }else if(x!==boardPadX||originY!==boardPadY)zoom(scale,false);
  }
  new ResizeObserver(resizeBoardViewport).observe(flowScroll);
  addEventListener('resize',resizeBoardViewport);
  zoom(minimumScale(),true);
  const panButton=document.getElementById('board-pan');
  window.FlockCustody.bindBoardGestures({viewport:flowScroll,panButton,getScale:()=>scale,zoom,zoomIn:()=>plus.click()});

  const forecastDays=14;
  // Keep older event gaps compact; from Today onward, every calendar day
  // gets the same width, whether it has an event or not.
  function timelineScale(today,available,dateRow,weekRow,minHistory,futureRoom){
    const gap=(a,b)=>(a.width+b.width)/2+8;
    const history=dateRow.filter(item=>item.day<today);
    const upcoming=dateRow.filter(item=>item.day>today);
    const todayDots='<path d="M-4 20.5h.01M-.5 20.5h.01M24.5 20.5h.01M28 20.5h.01"/>';
        const todayTick=dateRow.find(item=>item.day===today)??{day:today,width:0};
    const past=[...history,todayTick];
    const pastPixels=[0];
    for(let i=1;i<past.length;i++){
      const days=past[i].day-past[i-1].day;
      const extra=Math.min(14,4*Math.log2(1+days));
      pastPixels.push(pastPixels.at(-1)+gap(past[i-1],past[i])+extra);
    }
    let dayWidth=28;
    for(const row of [[todayTick,...upcoming],weekRow]){
      for(let i=1;i<row.length;i++){
        dayWidth=Math.max(dayWidth,gap(row[i-1],row[i])/(row[i].day-row[i-1].day));
      }
    }
    // With no actual tick on Today, still keep labels on both sides apart.
    if(history.length&&upcoming.length){
      const needed=gap(history.at(-1),upcoming[0])-pastPixels.at(-1)+pastPixels.at(-2);
      dayWidth=Math.max(dayWidth,needed/(upcoming[0].day-today));
    }
    const padding=Math.max(0,minHistory-pastPixels.at(-1));
    const split=pastPixels.at(-1)+padding;
    const endDay=Math.max(forecastDays,(upcoming.at(-1)?.day??today)-today);
    const width=Math.max(available,Math.ceil(split+Math.max(futureRoom,endDay*dayWidth)),1);
    dayWidth=(width-split)/endDay;
    const position=day=>{
      if(day>=today)return (split+(day-today)*dayWidth)/width;
      for(let i=1;i<past.length;i++){
        if(day<=past[i].day){
          const t=Math.max(0,(day-past[i-1].day)/(past[i].day-past[i-1].day));
          return (padding+pastPixels[i-1]+t*(pastPixels[i]-pastPixels[i-1]))/width;
        }
      }
      return 0;
    };
    return {position,width};
  }
  function setupReplay(){
    const replay=document.getElementById('bill-replay');
    const slider=document.getElementById('replay-scrubber');
    const status=document.getElementById('replay-announcement');
    const choose=document.getElementById('forecast-select'),choice=document.getElementById('forecast-choice');
    const prev=document.getElementById('replay-prev'),next=document.getElementById('replay-next');
    const firstButton=document.getElementById('replay-first'),lastButton=document.getElementById('replay-last');
    const textForecast=byId.get('next-text').forecast;
    const houseForecast=byId.get('next-house').forecast;
    const senateForecast=byId.get('next-senate').forecast;
    const defenseActCode='FY2027 NDAA';
    const standaloneVotes=[
      {forecast:houseForecast,chamber:'House',id:'next-house',node:'house-edits',edge:'6H.3',replayKey:'separate-house-vote',lead:['4S.1','5S.1']},
      {forecast:senateForecast,chamber:'Senate',id:'next-senate',node:'senate-edits',edge:'6S.3',replayKey:'separate-senate-vote',lead:['4H.1','5H.1']}
    ];
    const standaloneByDate=new Map();
    for(const vote of standaloneVotes){
      const {fallbackStart,fallbackEnd}=vote.forecast;
      const end=Date.parse(fallbackEnd+'T00:00:00Z');
      for(let day=Date.parse(fallbackStart+'T00:00:00Z');day<=end;day+=86400000){
        const date=new Date(day).toISOString().slice(0,10);
        if(!standaloneByDate.has(date))standaloneByDate.set(date,[]);
        standaloneByDate.get(date).push(vote);
      }
    }
    const standaloneStops=[...standaloneByDate].sort(([a],[b])=>a.localeCompare(b)).map(([date,votes])=>{
      const chambers=votes.map(vote=>vote.chamber).join(' + ');
      return {date,votes,node:votes[0].node,
        replayKey:'separate-votes-'+date,
        replayAliases:votes.filter(vote=>vote.forecast.fallbackStart===date).map(vote=>vote.replayKey),
        menuLabel:'Possible '+chambers+(votes.length===1&&votes[0].bill?' · '+votes[0].bill:''),
        label:votes.length>1?'Separate defense bill: House and Senate vote windows overlap. Neither vote is scheduled; either chamber could go first.':
          'Separate defense bill: possible '+chambers+' vote. This date is not scheduled.'};
    });
    const scheduledDocuments=data.events.filter(event=>event.scheduled&&event.schedule?.startEastern)
      .map(event=>({date:event.date,id:event.id,node:event.processLink.nodes[0],icon:event.boardMarker.icon,
        label:event.title,scheduled:true,document:true,billKey:event.boardMarker.billKey,
        act:actForBillColor(event.boardMarker.billKey),acts:event.sharedActs,announced:event.schedule.announced,resolvedBy:event.resolvedBy}));
    const publishedByNow=event=>!event?.availableAt||Date.parse(event.availableAt)<=Date.now();
    const floorAgendas=[data.custodyFloorAgenda,data.custodySuspensionAgenda]
      .filter(agenda=>agenda&&publishedByNow(byId.get(agenda.milestoneRecord)));
    const projectedStops=[
      ...floorAgendas.map(agenda=>({agenda,date:agenda.milestoneDate,id:agenda.milestoneRecord,node:'house-floor-access',
        acts:byId.get(agenda.milestoneRecord).sharedActs,icon:'procedure',label:byId.get(agenda.milestoneRecord).title})),
      {date:textForecast.start,window:textForecast.caption,label:'Watch for a new defense-bill draft',id:'next-text',node:'agreed-text',icon:'draft',lead:['7.1'],
        note:'Start of our watch window, not an expected publication date. Watch for the full wording, not just an announcement.'},
      ...(byId.get(scheduledUkraine).scheduled?[{date:byId.get(scheduledUkraine).date,label:'Vote on limiting debate before taking up H.R. 2913',
        id:scheduledUkraine,node:'senate-floor-access',scheduled:true,lead:['5H.1']}]:[]),
      ...scheduledDocuments,
      {date:houseForecast.start,label:'Funding extension only',id:'next-house',node:'senate-floor-access',
        packageRoute:'package-forecast-funding',lead:['5H.1'],menuLabel:'Funding only'},
      {date:houseForecast.start,label:'Funding extension + defense bill',id:'next-senate',node:'senate-floor-access',
        packageRoute:'package-forecast-house',lead:['5H.1'],replayAliases:['package-forecast-senate'],menuLabel:'Funding + defense bill'},
      ...standaloneStops
    ];
    const sourceHistory=[...data.replay].sort((a,b)=>byId.get(a.records[0]).date.localeCompare(byId.get(b.records[0]).date));
    const historical=sourceHistory.filter(stop=>!stop.displayBefore).flatMap(stop=>[
      ...sourceHistory.filter(step=>step.displayBefore===stop.records[0]),stop
    ]);
    const allStops=[{label:'Start of the replay',records:[]},...historical,
      ...projectedStops.map(prediction=>({label:prediction.label,records:[],prediction}))];
    // URL indexes are stable even when researched history predates our original replay.
    const legacy=allStops.filter(stop=>!stop.ukraineHistory&&!stop.auditNew);
    const provisionStops=[...legacy.filter(stop=>!stop.addedAfterLegacyRoutes),...legacy.filter(stop=>stop.addedAfterLegacyRoutes),...sourceHistory.filter(stop=>stop.ukraineHistory&&!stop.displayBefore),...sourceHistory.filter(stop=>stop.ukraineHistory&&stop.displayBefore),...sourceHistory.filter(stop=>stop.auditNew&&!stop.appendProvisionIndex),...data.replay.filter(stop=>stop.appendProvisionIndex)];
    // Keep index zero reserved for old provision links, but never make it a visible stop.
    const slicesByStop=new Map();
    for(const stop of historical){
      const slices=stop.records.length===1?[stop]:stop.records.map(id=>({
        ...stop, records:[id], label:byId.get(id).title,
        chipStatus:Object.fromEntries(Object.entries(stop.chipStatus??{}).filter(([,move])=>move.record===id)),
        pieceMoves:Object.fromEntries(Object.entries(stop.pieceMoves??{}).filter(([,move])=>move.record===id))
      }));
      slicesByStop.set(stop,slices);
      // Keep the legacy provision URL for the complete original group.
      if(slices.length>1)provisionStops.push(...slices);
    }
    const replayFrames=allStops.flatMap(stop=>slicesByStop.get(stop)??[stop]);
    // Keep schedule evidence on earlier board frames and in legacy indexes, but
    // do not let a superseded appointment become a replay stop after its result.
    const recordedIds=new Set(historical.flatMap(stop=>stop.records));
    const scheduleResults=new Map(scheduledDocuments
      .filter(marker=>recordedIds.has(marker.resolvedBy))
      .map(marker=>[marker.id,marker.resolvedBy]));
    // Board bookkeeping remains in the source data and legacy URL indexes, not the public replay.
    const legacyReplay=new URLSearchParams(location.search).get('board')==='legacy';
    const isPublicReplay=stop=>!stop.records.includes('iran-draft-added-to-board')&&
      (!legacyReplay||stop.records.every(id=>byId.get(id)?.lane!=='s1353'))&&
      stop.records.every(id=>publishedByNow(byId.get(id)))&&
      (stop.prediction?.scheduled?!!byId.get(stop.prediction.id)?.scheduled:
        stop.prediction?.votes?stop.prediction.votes.some(vote=>vote.forecast.active!==false):
        !stop.prediction||byId.get(stop.prediction.id)?.forecast?.active!==false);
    const stops=replayFrames.slice(1).filter(isPublicReplay);
    const historicalFrames=historical.flatMap(stop=>slicesByStop.get(stop)).filter(isPublicReplay);
    const historyEnd=historicalFrames.length-1;
    const todayIndex=stops.length;
    const todayStop={today:true,label:'Today’s board',records:[]};
    stops.push(todayStop);
    const evidenceOrder=new Map(historical.flatMap(stop=>stop.records).map((id,index)=>[id,index]));
    const predictionActs=p=>p.agenda?p.acts:p.scheduled?(p.acts??[p.act??'Ukraine']):p.packageRoute?actsForPackage(packageRoutes.get(p.packageRoute)):['NDAA'];
    const stopActs=stop=>new Set(stop.today?[]:stop.prediction?predictionActs(stop.prediction):stop.records.flatMap(id=>{
      const event=byId.get(id);
      if(event.sharedActs)return event.sharedActs;
      if(event.track?.startsWith('Iran funding'))return iranFundingContextActs;
      if(event.id==='house-funding-substitute-1520')return ['Organ'];
      if(data.billColors[event.lane])return [actForBillColor(event.lane)];
      return (data.replayEvidence[id]?.pieces??[]).flatMap(piece=>piece==='sec618'?['NDAA','IAA']:[actForBillColor(data.replayPieces[piece].billColor)]);
    }));
    const reachedScheduleResult=id=>{
      const result=scheduleResults.get(id);
      return result&&byId.get(result).date<=todayStop.date&&publishedByNow(byId.get(result))?result:null;
    };
    const historicAgenda=prediction=>prediction?.agenda?.historical&&prediction.date<todayStop.date;
    const forecastExpired=stop=>!!stop?.prediction&&!stop.prediction.agenda?.historical&&(stop.prediction.scheduled?
      !!reachedScheduleResult(stop.prediction.id):stop.prediction.date<todayStop.date);
    const stopInScope=stop=>!forecastExpired(stop)&&(stop.today||(stop.prediction?(stop.prediction.acts?predictionActs(stop.prediction).some(act=>selectedActs.has(act)):
        predictionActs(stop.prediction).every(act=>selectedActs.has(act))):
      stop.records.some(id=>recordInScope(byId.get(id)))));
    const stopRoute=stop=>stop.prediction?.packageRoute??stop.prediction?.replayKey??stop.prediction?.id??stop.records[0];
    const chips=new Map(), positions=new Map(), pieces=new Map();
    const dates=new Intl.DateTimeFormat('en-US',{month:'short',day:'numeric',year:'numeric',timeZone:'UTC'});
    const tickRow=document.getElementById('replay-ticks');
    const time=date=>Date.parse(date+'T00:00:00Z')/86400000;
    const start=time(byId.get(stops[0].records[0]).date);
    todayStop.date=realToday();
    const eventDate=stop=>stop.date??stop.prediction?.date??(stop.records.length?byId.get(stop.records[0]).date:null);
    const offsets=stops.map(stop=>eventDate(stop)?time(eventDate(stop))-start:0);
    let scaleDays;
    const todayButton=document.getElementById('replay-today');
    const todayMark=document.getElementById('replay-today-mark');
    const dateBreaks=document.getElementById('replay-date-breaks');

    const futureDots=document.getElementById('replay-future-dots');
    const scheduledBars=document.getElementById('replay-scheduled-bars');
    const mobileDate=document.getElementById('replay-mobile-date');
    const weekStrip=document.getElementById('replay-weekdays');
    const shortWeekdays=['Sun','Mon','Tue','Wed','Thu','Fri','Sat'];
    const weekdaysFull=new Intl.DateTimeFormat('en-US',{weekday:'long',timeZone:'UTC'});
    const weekdays=Array.from({length:forecastDays+1},()=>{
      const label=el('span',null,'replay-weekday-key'),short=el('span',null,'replay-weekday-visible');
      short.setAttribute('aria-hidden','true');
      label.append(short,el('span',null,'replay-weekday-spoken'));
      return label;
    });
    weekStrip.append(...weekdays);
    const quietDateLabels=Array.from({length:forecastDays},()=>el('time',null,'replay-quiet-date'));
    tickRow.append(...quietDateLabels);
    const todayLanding=()=>{
      const first=stops.findIndex(stop=>!stop.today&&(!stop.prediction||stop.prediction.scheduled)&&
        eventDate(stop)===todayStop.date&&stopInScope(stop));
      return first<0?todayIndex:first;
    };
    const orderedStops=(scoped=true,includeArchives=false)=>stops.map((_,index)=>index)
      .filter(i=>!scoped||stopInScope(stops[i])&&(includeArchives||!historicAgenda(stops[i].prediction))&&(i!==todayIndex||todayLanding()===todayIndex)).sort((a,b)=>offsets[a]-offsets[b]||
      Number(!!stops[a].prediction)-Number(!!stops[b].prediction)||a-b);
    const sameAsPreviousForecast=new Set(), forecastSignatures=new Map();
    let previousForecast;
    for(const index of orderedStops(false)){
      const prediction=stops[index].prediction;
      if(!prediction||prediction.scheduled)continue;
      // Compare what the board will show, not the date or the option's wording.
      const signature=JSON.stringify(prediction.votes?
        ['votes',prediction.votes.map(({id,node,edge})=>[id,node,edge].join(':')).sort()]:
        ['forecast',prediction.id,prediction.node,prediction.edge,prediction.icon,prediction.packageRoute]);
      forecastSignatures.set(index,signature);
      if(signature===previousForecast)sameAsPreviousForecast.add(index);
      previousForecast=signature;
    }
    const repeatedForecastNote=index=>sameAsPreviousForecast.has(index)?' - Same events as previous forecast':'';
    function sharedForecastBanner(index){
      const signature=forecastSignatures.get(index);
      if(signature===undefined)return '';
      const dates=[...forecastSignatures].filter(([other,value])=>value===signature&&offsets[other]!==offsets[index]&&stopInScope(stops[other]));
      const match=dates.findLast(([other])=>offsets[other]<offsets[index])??dates[0];
      return match?'Same forecast as '+pretty(eventDate(stops[match[0]]))+'. ':'';
    }
    const sliderPosition=index=>String(scaleDays.position(offsets[index])*10000);
    const timelineViewport=document.getElementById('replay-timeline-scroll');
    // Park Today over the leading edge of Jump to. Extra calendar days and
    // earlier history remain reachable by scrolling this rail, not the page.
    let timelineFollowsSelection=false,timelineInteracted=false;
    const timelineDock=()=>{
      const width=timelineViewport.clientWidth;
      if(!width)return 0;
      const edge=choose.getBoundingClientRect().left-timelineViewport.getBoundingClientRect().left;
      return Math.min(Math.max(0,edge),Math.max(0,width-44));
    };
    const timelinePixel=index=>parseFloat(timelineRail.style.getPropertyValue('--rail-gutter'))+8+
      scaleDays.position(offsets[index])*scaleDays.width;
    const dockToday=()=>{
      if(scaleDays&&timelineViewport.clientWidth)
        timelineViewport.scrollLeft=Math.max(0,timelinePixel(todayIndex)-timelineDock());
    };
    const showInitialTimelineWindow=()=>{
      if(!timelineFollowsSelection&&!timelineInteracted)dockToday();
    };
    for(const type of ['pointerdown','wheel','keydown']){
      timelineViewport.addEventListener(type,()=>{timelineInteracted=true;},{passive:true});
    }
    // Reload can restore the old overflow position after scripts run. Reset
    // after initial paint, but let explicit gestures and back navigation win.
    window.addEventListener('pageshow',event=>{
      if(!event.persisted)requestAnimationFrame(()=>requestAnimationFrame(showInitialTimelineWindow));
    },{once:true});
    const timelineRail=document.getElementById('replay-timeline-inner');
    const scrollHint=document.getElementById('replay-scroll-hint');
    let timelineDrag=null,ignoreTimelineClick=false,timelineRangeClick=false;
    function finishTimelineDrag(event,cancelled=false){
      if(!timelineDrag||event&&event.pointerId!==timelineDrag.id)return;
      const drag=timelineDrag;
      timelineDrag=null;
      ignoreTimelineClick=cancelled||drag.moved||!!event&&event.timeStamp-drag.time>=280;
      if(timelineViewport.hasPointerCapture(drag.id))timelineViewport.releasePointerCapture(drag.id);
      timelineViewport.classList.remove('timeline-pressing','timeline-dragging');
    }
    timelineViewport.addEventListener('pointerdown',event=>{
      if(timelineDrag||event.pointerType!=='mouse'||event.button!==0||
        event.shiftKey||event.metaKey||event.ctrlKey||event.altKey)return;
      ignoreTimelineClick=false;timelineRangeClick=false;
      if(event.target===slider){
        // A mouse tap on the range still seeks; defer it so starting a drag never changes dates.
        event.preventDefault();
        slider.focus({preventScroll:true});
        timelineRangeClick=true;
      }
      if(timelineViewport.scrollWidth<=timelineViewport.clientWidth+1)return;
      timelineDrag={id:event.pointerId,x:event.clientX,left:timelineViewport.scrollLeft,time:event.timeStamp,moved:false};
      timelineViewport.classList.add('timeline-pressing');
    });
    addEventListener('pointermove',event=>{
      if(!timelineDrag||event.pointerId!==timelineDrag.id)return;
      if(!(event.buttons&1)){finishTimelineDrag(event,true);return;}
      const dx=event.clientX-timelineDrag.x;
      if(!timelineDrag.moved){
        if(Math.abs(dx)<5)return;
        timelineDrag.moved=true;
        timelineViewport.setPointerCapture(event.pointerId);
        timelineViewport.classList.add('timeline-dragging');
      }
      if(event.cancelable)event.preventDefault();
      timelineViewport.scrollLeft=timelineDrag.left-dx;
    },{passive:false});
    addEventListener('pointerup',event=>finishTimelineDrag(event));
    addEventListener('pointercancel',event=>finishTimelineDrag(event,true));
    addEventListener('blur',()=>finishTimelineDrag(null,true));
    timelineViewport.addEventListener('lostpointercapture',event=>finishTimelineDrag(event,true));
    timelineViewport.addEventListener('click',event=>{
      if(!event.detail)return; // Keyboard activation still uses the regular date handlers.
      if(ignoreTimelineClick){
        ignoreTimelineClick=false;timelineRangeClick=false;
        event.preventDefault();event.stopImmediatePropagation();
        return;
      }
      if(!timelineRangeClick||event.target!==slider)return;
      timelineRangeClick=false;
      event.preventDefault();event.stopImmediatePropagation();
      // A painted marker is the same target as its date label, not a
      // rounded native range value that can choose a different replay stop.
      const exact=timelineStopAtMarker(event.clientX);
      if(exact!==undefined){selectTimelineDay(exact);return;}
      const rect=slider.getBoundingClientRect();
      const thumb=Number.parseFloat(getComputedStyle(timelineViewport).getPropertyValue('--thumb-size'))||16;
      const position=(event.clientX-rect.left-thumb/2)/Math.max(1,rect.width-thumb);
      slider.value=String(Math.min(1,Math.max(0,position))*Number(slider.max));
      selectTimelineDay(nearestStop());
    },true);
    function measureDateRow(items){
      const groups=new Map();
      for(const [day,el] of items){
        if(!groups.has(day))groups.set(day,[]);
        groups.get(day).push(el);
      }
      return [...groups].sort(([a],[b])=>a-b).map(([day,elements])=>{
        const widths=elements.map(element=>element.offsetWidth);
        return {day,elements,widths,width:widths.reduce((sum,w)=>sum+w,0)+3*(elements.length-1)};
      });
    }
    const todayDots='<path d="M-4 20.5h.01M-.5 20.5h.01M24.5 20.5h.01M28 20.5h.01"/>';
        const todayTick=btn(null,'timelineToday','true','replay-tick replay-today-tick');
    todayTick.hidden=true;
    const todayTickLabel=el('span',pretty(todayStop.date),'replay-tick-label');
    const todayNoticeCount=el('span',null,'replay-event-count');
    todayNoticeCount.hidden=true;
    todayNoticeCount.setAttribute('aria-hidden','true');
    const deadlinesOn=date=>(data.activityDeadlines??[]).filter(record=>record.date===date);
    const chambersOn=date=>(data.chamberNotices??[]).filter(notice=>{
      if(date!==todayStop.date)return date===notice.start.slice(0,10);
      const now=Date.now();
      return Date.parse(notice.start)<=now&&now<Date.parse(notice.scheduledReturn);
    });
    const noticesOn=date=>deadlinesOn(date).length+chambersOn(date).length;
    const noticeTally=count=>count+' schedule '+(count===1?'notice':'notices');
    todayTick.append(todayTickLabel,todayNoticeCount);
    todayTick.addEventListener('click',()=>selectTimelineDay(todayIndex));
    tickRow.append(todayTick);
    let selected=0,rendered=false,boardIndex=0,freeScrub=false,dayReplayTimer=null;
    let previewingLatest=false,deferDaySources=false,mobileReplayRunning=false;
    function layoutTicks(){
      if(!timelineViewport.clientWidth&&scaleDays)return;
      const day=offsets[todayIndex], eventTicks=[...tickButtons,...scheduledMarks,...forecastMarks].filter(([,tick])=>!tick.hidden);
      todayTickLabel.textContent=pretty(todayStop.date);
      const noticeCount=noticesOn(todayStop.date);
      todayTick.setAttribute('aria-label','Jump to today, '+dates.format(new Date(todayStop.date+'T00:00:00Z'))+
        (noticeCount?', '+noticeTally(noticeCount):''));
      todayNoticeCount.textContent=noticeCount;
      todayNoticeCount.hidden=!noticeCount;
      todayTick.hidden=eventTicks.some(([date,tick])=>date===day&&(!noticeCount||!tick.classList.contains('replay-forecast-tick')));
      if(!todayTick.hidden)eventTicks.push([day,todayTick]);
      const eventDays=new Set(eventTicks.map(([date])=>date));
      const quiet=quietDateLabels.flatMap((label,i)=>{
        const date=day+i+1;
        label.hidden=eventDays.has(date);
        weekdays[i+1].classList.toggle('replay-weekday-quiet',!label.hidden);
        return label.hidden?[]:[[date,label]];
      });
      const shownDates=[...new Set([...eventTicks,...quiet].map(([date])=>date))].sort((a,b)=>a-b);
      const dateAt=date=>new Date((start+date)*86400000);
      const gaps=shownDates.slice(1).flatMap((right,i)=>{
        const left=shownDates[i];
        return dateAt(left).getUTCFullYear()!==dateAt(right).getUTCFullYear()?[[left,right]]:[];
      });
      const yearDays=new Set(gaps.flat());
      const [todayYear,todayMonth,todayDay]=todayStop.date.split('-').map(Number);
      const relativeYear=delta=>{
        const year=todayYear+delta;
        const lastDay=new Date(Date.UTC(year,todayMonth,0)).getUTCDate();
        return new Date(Date.UTC(year,todayMonth-1,Math.min(todayDay,lastDay))).toISOString().slice(0,10);
      };
      const yearAgo=relativeYear(-1),yearAhead=relativeYear(1);
      const yearSuffix=(date,iso)=>yearDays.has(date)||iso<yearAgo||iso>yearAhead?" '"+iso.slice(2,4):'';
      for(const [date,tick] of eventTicks){
        const iso=dateAt(date).toISOString().slice(0,10);
        tick.querySelector('.replay-tick-label').textContent=
          date>=day&&yearDays.has(date)?dates.format(dateAt(date)):pretty(iso)+yearSuffix(date,iso);
      }
      for(const [date,label] of quiet){
        const value=dateAt(date);
        label.textContent=yearDays.has(date)?dates.format(value):pretty(value.toISOString().slice(0,10));
      }
      const dateRow=measureDateRow([...eventTicks,...quiet]);
      const weekRow=measureDateRow(weekdays.map((label,i)=>[day+i,label]));
      const rows=[dateRow,weekRow];
      const gutter=Math.max(8,Math.ceil(Math.max(...rows.flat().map(item=>item.width))/2)+4);
      const width=timelineViewport.clientWidth, dock=timelineDock();
      scaleDays=timelineScale(day,Math.max(1,width-2*gutter),dateRow,weekRow,
        Math.max(0,dock-gutter),Math.max(0,width-dock-gutter));
      timelineRail.style.width=(scaleDays.width+2*gutter)+'px';
      timelineRail.style.setProperty('--rail-gutter',(gutter-8)+'px');
      scrollHint.hidden=timelineRail.offsetWidth<=timelineViewport.clientWidth+1;
      const quietDays=[];
      for(const row of rows){
        for(const {day,elements,widths,width} of row){
          const at=scaleDays.position(day)*scaleDays.width;
          if(row===weekRow&&day>offsets[todayIndex]&&!eventDays.has(day))quietDays.push({at,date:elements[0].title});
          let left=at-width/2;
          for(const [i,element] of elements.entries()){
            element.style.left=left+'px';
            element.style.setProperty('--tick-x',at-left+'px');
            left+=widths[i]+3;
          }
        }
      }
      // Adjust the decorative dots between event anchors, not the anchor dots.
      // Each tick's line and center dot share exactly the same --tick-x.
      // Today divides recorded time from forecast time, even during a gap with no recorded activity.
      const pastEnd=day;
      const end=Math.max(day+forecastDays,...eventTicks.map(([date])=>date));
      const pixels=date=>scaleDays.position(date)*scaleDays.width;
      const anchors=[...new Set([pixels(pastEnd),...dateRow.map(item=>item.day).filter(date=>date>pastEnd).map(pixels),
        ...quietDays.map(({at})=>at),pixels(end)])].sort((a,b)=>a-b);
      const dotCount=distance=>Math.max(1,Math.round(distance/8));
      const segments=anchors.slice(1).flatMap((right,i)=>{
        const left=anchors[i];
        const count=dotCount(right-left);
        if(count<2)return [];
        const step=(right-left)/count;
        const segment=el('div',null,'replay-dot-segment');
        segment.style.left=(left+step/2)+'px';
        segment.style.width=(right-left-step)+'px';
        segment.style.setProperty('--dot-step',step+'px');
        return [segment];
      });
      const bars=[];
      for(const [date,tick] of scheduledMarks){
        if(tick.hidden)continue;
        const at=pixels(date),i=anchors.indexOf(at);
        const reach=neighbor=>{
          const distance=Math.abs(neighbor-at);
          return distance?distance/dotCount(distance)+4:0;
        };
        const left=reach(anchors[i-1]??at),right=reach(anchors[i+1]??at);
        // Center on the rail itself, and leave both ends visible beyond the active thumb.
        const radius=Math.min(left||right,right||left)||12;
        const bar=el('i',null,'replay-schedule-bar');
        bar.style.left=at+'px';
        bar.style.setProperty('--schedule-bar-width',(2*radius)+'px');
        bars.push(bar);
      }
      futureDots.replaceChildren(...segments,...quietDays.map(({at,date})=>{
        const mark=el('i',null,'replay-quiet-tick');
        mark.style.left=at+'px';
        mark.dataset.date=date;
        return mark;
      }));
      scheduledBars.replaceChildren(...bars);
      const position=day=>scaleDays.position(day)*100+'%';
      slider.parentElement.style.setProperty('--history-stop',position(pastEnd));
      todayMark.style.left=position(offsets[todayIndex]);
      dateBreaks.replaceChildren(...gaps.map(([left,right])=>{
        const mark=el('i',null,'replay-date-break');
        mark.dataset.fromYear=dateAt(left).getUTCFullYear();
        mark.dataset.toYear=dateAt(right).getUTCFullYear();
        mark.style.left=(50*(scaleDays.position(left)+scaleDays.position(right)))+'%';
        return mark;
      }));
      // Count bubbles affect measured tick widths, including when Act or bill filters change.
      // Align the thumb to the final scale, but do not pull it away from an in-progress drag.
      if(rendered&&!freeScrub)slider.value=sliderPosition(selected);
      updateTodaySelection(stops[selected]);
    }
    function updateTodaySelection(stop){
      const date=offsets[todayIndex];
      const candidates=[scheduledMarks.get(date),tickButtons.get(date),forecastMarks.get(date),todayTick];
      const onToday=eventDate(stop)===todayStop.date;
      const current=stop.prediction?.scheduled?scheduledMarks.get(date):
        stop.prediction?forecastMarks.get(date):stop.today?null:tickButtons.get(date);
      const active=(current&&!current.hidden?current:null)??candidates.find(tick=>tick&&!tick.hidden);
      for(const tick of candidates.filter(Boolean)){
        if(tick===active&&onToday)tick.classList.add('replay-selected-today');
        else tick.classList.remove('replay-selected-today');
      }
      for(const tick of candidates.filter(Boolean)){
        if(onToday&&tick===active)tick.setAttribute('aria-current','date');
        else if(tick===todayTick||onToday)tick.removeAttribute('aria-current');
      }
    }
    const easternClock=new Intl.DateTimeFormat('en-US',{hour:'numeric',minute:'2-digit',hour12:true,timeZone:'America/New_York'});
    const todayClockTime=()=>{
      const parts=Object.fromEntries(easternClock.formatToParts(new Date()).map(({type,value})=>[type,value]));
      return parts.hour+':'+parts.minute+' '+(parts.dayPeriod==='AM'?'a.m.':'p.m.')+' ET';
    };
    function refreshTodayClock(){
      for(const menu of [choose,mobileDate]){
        const option=menu.querySelector('option[data-kind="today"]');
        if(!option)continue;
        option.textContent=option.dataset.todayLabel+' · '+todayClockTime();
        if(option.selected)menu.title=option.textContent;
      }
    }
    function buildJumpDates(index){
      // Both dropdowns list the newest recorded action first, including within a day.
      // Playback keeps its separate, forward chronological order.
      const dateLabel=new Intl.DateTimeFormat('en-US',{weekday:'short',month:'short',day:'numeric',timeZone:'UTC'});
      const datedYear=new Intl.DateTimeFormat('en-US',{weekday:'short',month:'short',day:'numeric',year:'numeric',timeZone:'UTC'});
      const choices=orderedStops(true,true);
      // The phone opens on the calendar snapshot, even when Today also has
      // a separate listed event. A native select needs an option for its value.
      if(index===todayIndex&&!choices.includes(todayIndex))choices.push(todayIndex);
      const order=choices.sort((a,b)=>offsets[b]-offsets[a]||
        Number(!stops[a].today)-Number(!stops[b].today)||
        (!stops[a].prediction&&!stops[b].prediction?b-a:0));
      function jumpOption(i){
        const stop=stops[i],date=eventDate(stop),prediction=stop.prediction;
        const forecast=prediction&&!prediction.scheduled;
        const day=(date.slice(0,4)===todayStop.date.slice(0,4)?dateLabel:datedYear).format(new Date(date+'T00:00:00Z'));
        const schedule=prediction?.scheduled?byId.get(prediction.id)?.schedule:null;
        const scheduledLabel=schedule?.seriesStartEastern?schedule.seriesStartEastern+' series start, '+schedule.eventAfterStart+' follows':prediction?.label;
        const same=forecast?inScopeForecasts(offsets[i]):null;
        const scenario=same?.length>1?' (scenario '+(same.indexOf(i)+1)+' of '+same.length+')':'';
        const event=stop.records.length?byId.get(stop.records[0]):null;
        const combined=!prediction&&stop.records.some(id=>combinedMemorial(byId.get(id)));
        const scope=activeScope(prediction?predictionActs(prediction):stop.records.flatMap(id=>actsForRecord(byId.get(id))));
        const displayScope=combined?[...combinedMemorialActs,...scope.filter(act=>!combinedMemorialActs.includes(act))]:scope;
        const namespace=displayScope.join(' + ')||'No Act';
        const description=stop.today?'':prediction?.scheduled?'Scheduled: '+scheduledLabel:
          prediction?.agenda?prediction.agenda.items
            .filter(item=>selectedActs.has(item.act)||selectedActs.has(item.carrierAct))
            .map(item=>(historicAgenda(prediction)?'Historical House agenda: ':
              item.route?'Possible suspension, vote not confirmed: ':item.scheduledAgenda?'On House agenda, vote not confirmed: ':'Possible House floor action: ')+
              item.bill+(item.carrierAct&&selectedActs.has(item.carrierAct)?' (carries IAA text)':'')).join(' · '):
          forecast?'Forecast: '+(prediction.menuLabel??prediction.label)+scenario+repeatedForecastNote(i):
          historyChoiceLabel(stop);
        const time=event?.timeEastern?event.timeEastern+' ET':schedule?.startEastern;
        const label=[date===todayStop.date?'Today':null,day,stop.today?null:namespace,time,description].filter(Boolean).join(' · ');
        const option=tagActs(el('option',label),scope);
        if(combined)option.dataset.actColor='neutral';
        option.value=String(i);
        option.dataset.kind=stop.today?'today':historicAgenda(prediction)?'archived-agenda':prediction?.scheduled?'scheduled':forecast?'forecast':'recorded';
        if(stop.today){
          option.dataset.todayLabel=label;
          option.textContent=label+' · '+todayClockTime();
        }
        return option;
      }
      for(const menu of [choose,mobileDate])menu.replaceChildren(...order.map(jumpOption));
      syncJumpDate(index);
    }
    function syncJumpDate(index){
      for(const menu of [choose,mobileDate]){
        menu.value=String(index);
        menu.dataset.kind=menu.selectedOptions[0]?.dataset.kind??'recorded';
        const scope=scopeOf(menu.selectedOptions[0]);
        tagActs(menu,scope);
        if(menu.selectedOptions[0]?.dataset.actColor)menu.dataset.actColor=menu.selectedOptions[0].dataset.actColor;
        menu.title=menu.selectedOptions[0]?.textContent??'';
      }
    }
    function historyChoiceLabel(stop){
      const key=stop.records[0];
      const member=id=>{
        const person=data.people[id];
        return (id==='thune'?'Senate Majority Leader':person.officeRole==='Senator'?'Sen.':person.officeRole==='Representative'?'Rep.':person.title??person.officeRole)+' '+familyName(person)+' ('+person.party+'–'+person.state+')';
      };
      if(key==='senate-procedure')return member('thune')+' filed to limit debate on taking up H.R. 2913';
      if(key==='luna-edits')return member('luna')+'’s amendments 319 and 320';
      if(key.startsWith('luna-'))return stop.label+' · '+member('luna');
      if(key==='senate-ndaa-cloture-filed')return member('thune')+' filed to limit debate on taking up S. 4784';
      if(key==='senate-6691')return member('wicker')+' submits S.Amdt. 6691 (§618)';
      if(key==='senate-6574'){
        const people=byId.get(key).people?.flatMap(group=>group.ids)??[];
        const submitters=[...new Set(people)].filter(id=>data.people[id]&&['Cotton','Warner'].includes(familyName(data.people[id])));
        if(submitters.length===2)return submitters.map(member).join(' and ')+' submit S.Amdt. 6574 (§618)';
      }
      return key==='house-passed'?'House passes H.R. 8800 · Roll call 278':stop.label;
    }
    function updateScale(){
      for(const [i,label] of weekdays.entries()){
        const date=new Date((start+offsets[todayIndex]+i)*86400000);
        const fullWeekday=weekdaysFull.format(date);
        label.firstElementChild.textContent=shortWeekdays[date.getUTCDay()];
        label.lastElementChild.textContent=fullWeekday;
        label.title=fullWeekday+', '+dates.format(date)+(i===0?' · Today':'');
        if(i>0){
          const quiet=quietDateLabels[i-1];
          quiet.dateTime=date.toISOString().slice(0,10);
          quiet.textContent=date.getUTCDate();
          quiet.title=fullWeekday+', '+dates.format(date)+' · No event shown';
        }
      }
      layoutTicks();
    }
    // Only an actual replay action can offer recovery. Static date jumps,
    // startup, Fit, filtering and resize must not resurrect an old alert.
    let overflowFrame=0, overflowAction=null, recoveryAction=null;
    function stopOverflowWatch(){
      cancelAnimationFrame(overflowFrame);
      overflowFrame=0;
    }
    function showTimelineFrame(index,options={}){
      show(index,false,{...options,preserveCamera:options.preserveCamera??!fitMode});
      if(options.watchAction)watchBadgeOverflow(options.watchAction,options.animate!==false);
    }
    function selectFromTimeline(index){
      if(index===undefined||index===selected)return;
      if(!flowScroll.hidden){
        timelineFollowsSelection=true;
        showTimelineFrame(index);
        return;
      }
      playNavigationPath([index]);
    }
    function revealTimelineDate(index){
      if(!timelineFollowsSelection){showInitialTimelineWindow();return;}
      if(scrollHint.hidden)return;
      const visibleWidth=timelineViewport.clientWidth;
      if(!visibleWidth)return;
      if(offsets[index]===offsets[todayIndex]){dockToday();return;}
      const location=timelinePixel(index);
      if(location<timelineViewport.scrollLeft+36||location>timelineViewport.scrollLeft+visibleWidth-36)
        timelineViewport.scrollLeft=location-visibleWidth*.66;
    }
    const dayCountBadges=new Map(), projectedCountBadges=new Map();
    const selectedForecastByDay=new Map();
    const forecastPiecesFor=prediction=>prediction?(prediction.votes??[prediction]):[];
    const forecastBillColor=marker=>marker.scheduled?'ukraine':marker.packageRoute?packageForecast.color:'neutral';
    function addProjectedCount(day,tick,index){
      const badge=el('span',null,'replay-event-count');
      badge.setAttribute('aria-hidden','true');
      tick.append(badge);
      projectedCountBadges.set(tick,{day,tick,badge,index,label:tick.getAttribute('aria-label')});
    }
    const tickButtons=new Map(),forecastMarks=new Map(),scheduledMarks=new Map(),sameDay=new Map(),historyByDay=new Map(),scheduledByDay=new Map();
    const inScopeScheduled=day=>(scheduledByDay.get(day)??[]).filter(i=>stopInScope(stops[i]));
    const inScopeHistory=day=>(historyByDay.get(day)??[]).filter(i=>stopInScope(stops[i]));
    const inScopeForecasts=day=>(sameDay.get(day)??[]).filter(i=>stopInScope(stops[i])&&!historicAgenda(stops[i].prediction));
    const inScopeForecast=day=>{const choice=selectedForecastByDay.get(day);const list=inScopeForecasts(day);return list.includes(choice)?choice:list[0];};
    function timelineStopAtMarker(clientX){
      const buckets=[[tickButtons,day=>inScopeHistory(day)[0]],
        [scheduledMarks,day=>inScopeScheduled(day)[0]],[forecastMarks,inScopeForecast],
        [new Map([[offsets[todayIndex],todayTick]]),()=>todayIndex]];
      let closest, gap=9;
      for(const [ticks,target] of buckets)for(const [day,tick] of ticks){
        if(tick.hidden)continue;
        const anchor=Number.parseFloat(tick.style.getPropertyValue('--tick-x'));
        const distance=Math.abs(clientX-(tick.getBoundingClientRect().left+tick.clientLeft+anchor));
        const index=target(day);
        if(index!==undefined&&distance<gap){closest=index;gap=distance;}
      }
      return closest;
    }
    function syncTimelineScope(){
      refreshPlayButton();
      for(const [day,tick] of tickButtons)tick.hidden=!inScopeHistory(day).length;
      for(const [day,tick] of scheduledMarks)tick.hidden=!inScopeScheduled(day).length;
      for(const [day,tick] of forecastMarks){
        const list=inScopeForecasts(day);
        tick.hidden=!list.length||scheduledMarks.has(day)&&!scheduledMarks.get(day).hidden;
        tick.title=pretty(eventDate(stops[list[0]??projectedCountBadges.get(tick).index]))+' · '+(list.length>1?list.length+' forecast scenarios':'Forecast');
      }
    }
    for(let i=0;i<=historyEnd;i++){
      const day=offsets[i];
      if(!historyByDay.has(day))historyByDay.set(day,[]);
      historyByDay.get(day).push(i);
    }
    function selectMenuEvent(menu){
      const index=menu.value===''?-1:Number(menu.value);
      // A mobile native picker can outlive a redraw. Do not let a stale
      // choice reopen a filtered stop and implicitly re-enable an Act.
      if(!stops[index]||!stopInScope(stops[index])){
        buildJumpDates(selected);
        return;
      }
      if(index===todayIndex&&todayLanding()!==todayIndex){
        timelineFollowsSelection=true;
        showTimelineFrame(index,{keepCalendar:true,animate:false});
      }else if(index===todayIndex)selectTimelineDay(index);
      else if(!flowScroll.hidden){
        // The query-only legacy diagram is a separate renderer and retains
        // its direct transitions and Text sources progress display.
        timelineFollowsSelection=true;
        showTimelineFrame(index);
      }else if(playSameDaySelection(index))return;
      else if(menu===mobileDate&&narrowBoard.matches&&flowScroll.hidden&&!stops[index]?.prediction){
        timelineFollowsSelection=true;
        showTimelineFrame(index,{animate:false});
        custody.focusRecordedFromMenu(stops[index]?.records??[]);
      }else{
        timelineFollowsSelection=true;
        // A calendar-day jump is a destination, not a replay of the gap.
        showTimelineFrame(index,{animate:false,staticSources:true});
      }
    }
    mobileDate.addEventListener('change',()=>selectMenuEvent(mobileDate));
    for(let i=historyEnd+1;i<todayIndex;i++){
      const day=offsets[i];
      if(stops[i].prediction.scheduled){
        if(!scheduledByDay.has(day))scheduledByDay.set(day,[]);
        scheduledByDay.get(day).push(i);continue;
      }
      if(!sameDay.has(day))sameDay.set(day,[]);
      sameDay.get(day).push(i);
    }
    for(let i=0;i<todayIndex;i++){
      const day=offsets[i],date=eventDate(stops[i]),forecast=stops[i].prediction;
      if(forecast?.scheduled){
        if(scheduledMarks.has(day))continue;
        const tick=el('button',null,'replay-tick replay-scheduled-tick');
        tick.type='button';
        tick.append(el('span',pretty(date),'replay-tick-label'));
        tick.setAttribute('aria-label','Scheduled for '+pretty(date));
        tick.title='Scheduled congressional activity; no result yet';
        tick.addEventListener('click',()=>{const first=inScopeScheduled(day)[0];if(first!==undefined)selectTimelineDay(first);});
        addProjectedCount(day,tick,i);
        scheduledMarks.set(day,tick);tickRow.append(tick);
      }else if(forecast){
        const same=sameDay.get(day);
        const weekday=shortWeekdays[new Date(date+'T00:00:00Z').getUTCDay()];
        if(!forecastMarks.has(day)){
          const dot=el('button',null,'replay-tick replay-forecast-tick');
          dot.type='button';
          dot.append(el('span',pretty(date),'replay-tick-label'));
          dot.setAttribute('aria-label','Forecast for '+weekday+', '+dates.format(new Date(date+'T00:00:00Z'))+' Eastern'+(same.length>1?', '+same.length+' scenarios':''));
          dot.title=pretty(date)+' · '+(same.length>1?same.length+' forecast scenarios':'Forecast');
          dot.addEventListener('click',()=>{const target=inScopeForecast(day);if(target!==undefined)selectTimelineDay(target);});
          addProjectedCount(day,dot,same[0]);
          forecastMarks.set(day,dot);tickRow.append(dot);
        }
      }else if(!tickButtons.has(day)){
        const tick=el('button',null,'replay-tick');
        tick.append(el('span',pretty(date),'replay-tick-label'));
        tick.type='button';
        const badge=el('span',null,'replay-event-count');
        badge.setAttribute('aria-hidden','true');badge.hidden=true;
        tick.append(badge);dayCountBadges.set(day,badge);
        tick.addEventListener('click',()=>{const target=inScopeHistory(day)[0];if(target!==undefined)selectTimelineDay(target);});
        tickRow.append(tick);tickButtons.set(day,tick);
      }
    }
    syncTimelineScope();
    updateScale();
    new ResizeObserver(()=>{
      layoutTicks();
      slider.value=sliderPosition(selected);
      revealTimelineDate(selected);
    }).observe(timelineViewport);
    choose.addEventListener('change',()=>selectMenuEvent(choose));

    const reducedMotion=matchMedia('(prefers-reduced-motion: reduce)');
    let previousMarks=new Map(),currentMarks=new Map(),trainLead;
    const routePaths=new Map([...wires.querySelectorAll('path[data-code]')].map(path=>[path.dataset.code,path]));
    const receiptFraction=.46;
    function place(key,element,node,x,y,state,via,motionKey=key,entryFrom,cause=state){
      element.style.left=x+'px';element.style.top=y+'px';
      element.classList.toggle('badge-metaphor-in-corner',
        !!element.querySelector(':scope > .replay-icon-face[data-icon="scheduled-vote"]')&&
        !!element.querySelector(':scope > .ukraine-badge-code'));
      if(node.edgeDock)element.dataset.handoffEdge=node.edgeDock;
      else delete element.dataset.handoffEdge;
      if(node.edgeDock)delete element.dataset.boardNode;
      else element.dataset.boardNode=node.id;
      currentMarks.set(key,{element,node:node.id,x,y,state,via,motionKey,entryFrom,cause,edgeDock:node.edgeDock,trainLead,key});
    }
    function registerLetterParts(container,key,node,state){
      const board=flow.getBoundingClientRect();
      // Move the whole letter shell, including punctuation and its count. Its
      // individual buttons remain independent jump targets, not moving pieces.
      const parent=currentMarks.get(key);
      parent.motionOnly=true;
      for(const [index,control] of [...container.querySelectorAll('button')].entries()){
        const box=control.getBoundingClientRect();
        color(control,container.dataset.billColor,scopeOf(container));
        if(node.edgeDock)control.dataset.handoffEdge=node.edgeDock;
        else control.dataset.boardNode=node.id;
        control.dataset.letterPart=control.getAttribute('aria-label')??control.textContent.trim();
        if(container.dataset.edgeDock)control.dataset.edgeDock=container.dataset.edgeDock;
        if(container.dataset.trainEvent)control.dataset.trainEvent=container.dataset.trainEvent;
        currentMarks.set(key+':part-'+index,{element:control,node:node.id,x:(box.left-board.left)/scale,y:(box.top-board.top)/scale,state,motionParent:parent});
      }
    }
    const iconNames={
      draft:'Published text',procedure:'Procedure',hearing:'Committee hearing',letter:'Signed letter',
      amendment:'Amendment/Proposal',frankenstein:'Frankenstein bill','public-speech':'Public speech',interview:'Interview / press remarks',
      'debate-rules':'Debate rules','floor-debate':'Floor debate','conduct-watch':'Flagged for scrutiny',vote:'Recorded vote',signing:'Signed bill',law:'Became law'
    };
    const proposalLabel='Intelligence bill · exact draft not identified';
    function color(element,key,acts=actsForBill(key)){element.dataset.billColor=key;return tagActs(element,acts);}
    const hierarchyGuide=document.getElementById('bill-hierarchy');
    const releaseLogButton=document.getElementById('release-log-open');
    const releaseLogDialog=document.getElementById('release-log-dialog');
    const releaseVersion=releaseLogButton.querySelector('.release-log-label').textContent.trim();
    const releaseNewBadge=releaseLogButton.querySelector('.release-log-new');
    const seenReleaseKey='flock:last-opened-release';
    let seenRelease='';
    try{seenRelease=localStorage.getItem(seenReleaseKey)??'';}catch{}
    const versionParts=value=>/^v\.\d+\.\d+\.\d+$/.test(value)?value.slice(2).split('.').map(Number):[];
    const releaseAlreadySeen=()=>{
      const seen=versionParts(seenRelease),current=versionParts(releaseVersion);
      if(!seen.length||!current.length)return false;
      for(let i=0;i<current.length;i++)if(seen[i]!==current[i])return seen[i]>current[i];
      return true;
    };
    function updateReleaseBadge(){
      releaseNewBadge.hidden=releaseAlreadySeen();
      releaseLogButton.setAttribute('aria-label',
        'Release log, '+releaseVersion+(releaseNewBadge.hidden?'':', new release'));
    }
    updateReleaseBadge();
    window.addEventListener('storage',event=>{
      if(event.key!==seenReleaseKey&&event.key!==null)return;
      seenRelease=event.newValue??'';
      updateReleaseBadge();
    });
    releaseLogButton.addEventListener('click',()=>{
      if(releaseLogButton.hidden||releaseLogDialog.open)return;
      takeOverReplay();
      releaseLogDialog.showModal();
      releaseLogDialog.querySelector('.release-log-scroll').scrollTop=0;
      if(!releaseAlreadySeen()){
        seenRelease=releaseVersion;
        try{localStorage.setItem(seenReleaseKey,seenRelease);}catch{}
        updateReleaseBadge();
      }
    });
    releaseLogDialog.addEventListener('close',()=>releaseLogButton.focus({preventScroll:true}));
    hierarchyGuide.addEventListener('keydown',event=>{
      if(event.key!=='Escape'||!hierarchyGuide.open)return;
      hierarchyGuide.open=false;
      hierarchyGuide.querySelector('summary').focus();
      event.stopPropagation();
    });
    const legend=document.getElementById('board-piece-key');
    const eventLegend=el('div',null,'board-key-events');
    const legendViewport=el('div',null,'board-legend-viewport');
    const legendTrack=el('div',null,'board-legend-track');
    const legendHint=el('p','Click and hold the legend, then drag to pan.','board-legend-hint');
    legendHint.hidden=true;
    legendViewport.append(legendTrack);
    eventLegend.append(legendViewport,legendHint);
    const syncLegendHint=()=>{legendHint.hidden=legendViewport.scrollWidth<=legendViewport.clientWidth+1;};
    const legendResize=new ResizeObserver(syncLegendHint);
    legendResize.observe(legendViewport);
    legendResize.observe(legendTrack);
    let legendDrag=null,suppressLegendClick=false;
    legendViewport.addEventListener('pointerdown',event=>{
      if(event.pointerType!=='mouse'||event.button!==0||!legendTrack.contains(event.target))return;
      suppressLegendClick=false;
      if(legendHint.hidden)return;
      legendDrag={id:event.pointerId,x:event.clientX,left:legendViewport.scrollLeft,moved:false};
    });
    function finishLegendDrag(event){
      if(!legendDrag||event&&event.pointerId!==legendDrag.id)return;
      suppressLegendClick=legendDrag.moved;
      legendDrag=null;
      legendViewport.classList.remove('board-legend-dragging');
    }
    window.addEventListener('pointermove',event=>{
      if(!legendDrag||event.pointerId!==legendDrag.id)return;
      if(!(event.buttons&1)){finishLegendDrag(event);return;}
      const dx=event.clientX-legendDrag.x;
      if(!legendDrag.moved){
        if(Math.abs(dx)<5)return;
        legendDrag.moved=true;
        legendViewport.setPointerCapture(event.pointerId);
        legendViewport.classList.add('board-legend-dragging');
      }
      if(event.cancelable)event.preventDefault();
      legendViewport.scrollLeft=legendDrag.left-dx;
    },{passive:false});
    window.addEventListener('pointerup',finishLegendDrag);
    window.addEventListener('pointercancel',finishLegendDrag);
    window.addEventListener('blur',()=>finishLegendDrag());
    legendViewport.addEventListener('lostpointercapture',finishLegendDrag);
    legendViewport.addEventListener('click',event=>{
      if(!event.detail||!suppressLegendClick)return;
      suppressLegendClick=false;
      event.preventDefault();
      event.stopImmediatePropagation();
    },true);
    const billLegend=el('div',null,'board-key-bills');
    const badgeScroll=el('div',null,'board-key-badge-scroll');
    badgeScroll.setAttribute('role','group');
    badgeScroll.setAttribute('aria-label','Bill badges');
    billLegend.setAttribute('role','group');billLegend.setAttribute('aria-label','Bill filters');
    eventLegend.setAttribute('role','group');eventLegend.setAttribute('aria-label','Event icons');
    legend.append(eventLegend,billLegend);
    const billKeyLabels=new Map(), hiddenBillKeys=new Set();
    const billActGroups=new Map([...supportedActs,'Combined','Other'].map((act,i)=>{
      const section=el('div',null,'board-key-act-group');
      section.dataset.billActGroup=act;
      section.setAttribute('role','group');
      const title=el('strong',act,'board-key-group-title');
      title.id='bill-filter-heading-'+i;
      section.setAttribute('aria-labelledby',title.id);
      const rows=el('div',null,'board-key-group-rows');
      section.append(title,rows);
      section.hidden=true;
      badgeScroll.append(section);
      return [act,{section,rows,title}];
    }));
    const captions={NDAA:'National Defense Authorization Act',IAA:'Intelligence Authorization Act',CR:'Continuing Resolution (temporary government funding)'};
    function legendToggle(label,longestLabel){
      const button=el('button',null,'board-key-toggle-all');
      button.type='button';
      const text=el('span',label);
      const width=el('span',longestLabel,'board-key-toggle-width');
      width.setAttribute('aria-hidden','true');
      button.append(width,text);
      return [button,text];
    }
    const [fogButton,fogText]=legendToggle('Hide fog','Show fog');
    fogButton.id='board-fog';
    fogButton.setAttribute('aria-controls','flow-scroll');
    fogButton.addEventListener('click',()=>{
      const hidden=flow.classList.toggle('replay-fog-hidden');
      fogButton.dataset.fogState=hidden?'hidden':'visible';
      fogText.textContent=hidden?'Show fog':'Hide fog';
    });
    const [filterAll,filterAllText]=legendToggle('Uncheck all','Uncheck all');
    const flagToggle=el('label',null,'board-flag-toggle');
    const flagCheck=el('input',null,'board-key-filter');
    flagCheck.id='board-show-flags';
    flagCheck.type='checkbox';
    flagCheck.autocomplete='off';
    flagCheck.setAttribute('aria-label','Show flags on the board');
    flagToggle.title='Show flags on the board';
    const flagGlyph=el('span',null,'board-flag-glyph');
    flagGlyph.setAttribute('aria-hidden','true');
    flagToggle.append(flagCheck,flagGlyph);
    const syncBoardFlags=()=>{
      const custodyBoard=document.getElementById('custody-scroll');
      flagCheck.setAttribute('aria-controls',flowScroll.hidden?'custody-scroll':'flow-scroll');
      custodyBoard?.classList.toggle('board-flags-hidden',!flagCheck.checked);
    };
    const flagPreference='flock.board.flags';
    try{flagCheck.checked=sessionStorage.getItem(flagPreference)==='on';}catch{}
    flagCheck.addEventListener('change',()=>{
      try{sessionStorage.setItem(flagPreference,flagCheck.checked?'on':'off');}catch{}
      syncBoardFlags();
    });
    window.addEventListener('pageshow',syncBoardFlags);
    syncBoardFlags();
    const watchToggle=el('label',null,'board-watch-toggle');
    const watchCheck=el('input',null,'board-key-filter');
    watchCheck.id='board-watch-visible';
    watchCheck.type='checkbox';
    watchCheck.autocomplete='off';
    watchCheck.setAttribute('aria-label','Show watch eyes on the graph');
    watchCheck.setAttribute('aria-controls','flow-scroll');
    const watchGlyph=el('span','👀');
    watchGlyph.setAttribute('aria-hidden','true');
    watchToggle.title='Show watch eyes on the graph';
    watchToggle.append(watchCheck,watchGlyph);
    const filterControls=el('div',null,'board-filter-controls');
    const syncWatchEyes=()=>{
      flow.classList.toggle('board-watch-hidden',!watchCheck.checked);
      document.getElementById('custody-scroll')?.classList.toggle('board-watch-hidden',!watchCheck.checked);
    };
    watchCheck.addEventListener('change',syncWatchEyes);
    syncWatchEyes();
    window.addEventListener('pageshow',syncWatchEyes);
    const billFilterToggle=el('button','Bill filters','board-badge-toggle');
    billFilterToggle.type='button';
    billFilterToggle.setAttribute('aria-expanded','false');
    billFilterToggle.setAttribute('aria-controls','board-bill-filter-panel');
    const billFilterPanel=el('div',null,'board-badge-panel');
    billFilterPanel.id='board-bill-filter-panel';
    const billFilterHeader=el('div',null,'board-filter-header');
    const billFilterClose=el('button','×','board-filter-close');
    billFilterClose.type='button';
    billFilterClose.id='bill-filter-close';
    billFilterClose.setAttribute('aria-label','Close Bill filters');
    billFilterClose.title='Close Bill filters';
    billFilterHeader.append(filterAll,billFilterClose);
    billFilterPanel.append(billFilterHeader,badgeScroll);
    filterControls.append(flagToggle,watchToggle,billFilterToggle);
    billLegend.append(fogButton,filterControls,billFilterPanel);
    function updateBillFilters({redrawSources=true}={}){
      const available=[...billKeyLabels].filter(([,entry])=>!entry.group.hidden);
      for(const [key,{check}] of billKeyLabels)check.checked=!hiddenBillKeys.has(key);
      for(const mark of flow.querySelectorAll('[data-bill-color]'))mark.classList.toggle('bill-filtered',hiddenBillKeys.has(mark.dataset.billColor));
      filterAll.hidden=!available.length;
      const allVisible=available.every(([key])=>!hiddenBillKeys.has(key));
      filterAllText.textContent=allVisible?'Uncheck all':'Check all';
      filterAll.setAttribute('aria-label',allVisible?'Uncheck all bill badges':'Check all bill badges');
      if(dayHighlight?.classList.contains('bill-filtered'))cancelDayFocus();
      // A filtered badge may keep its reserved row, but cannot extend a visible pole.
      const visibleHeights=new Map();
      for(const mark of currentMarks.values()){
        const {element}=mark, node=flowById.get(mark.node);
        if(!node||mark.edgeDock||mark.motionParent||element.hidden||
           element.hasAttribute('data-connector-marker')||element.classList.contains('bill-filtered'))continue;
        const height=Math.max(0,node.top-mark.y-element.offsetHeight/2);
        visibleHeights.set(mark.node,Math.max(visibleHeights.get(mark.node)??0,height));
      }
      for(const card of flow.querySelectorAll('.flow-step[data-badge-pole]')){
        const height=visibleHeights.get(card.dataset.flowNode)??0;
        card.classList.toggle('badge-pole-filtered',!height);
        const pole=card.querySelector('.board-badge-pole');
        if(pole)pole.style.height=height+'px';
      }
      if(!flowScroll.hidden)syncDayEntities();
      if(redrawSources){queueTextSources();custody.refresh();}
    }
    filterAll.addEventListener('click',()=>{
      const visibleKeys=[...billKeyLabels].filter(([,entry])=>!entry.group.hidden).map(([key])=>key);
      const shouldHide=visibleKeys.every(key=>!hiddenBillKeys.has(key));
      for(const key of visibleKeys)shouldHide?hiddenBillKeys.add(key):hiddenBillKeys.delete(key);
      updateBillFilters();
    });
    const dayEntitySummary=document.getElementById('replay-day-entity');
    const dayActivityCount=document.getElementById('replay-day-entity-count');
    const dayControls=dayEntitySummary.parentElement;
    const dayEntityPicker=dayControls.parentElement;
    const badgeVisibility=document.getElementById('board-badge-visibility');
    // Opening the picker hands control back before the next automatic frame.
    function takeOverReplay(){
      if(dayReplayTimer!==null||previewingLatest)
        showTimelineFrame(selected,{animate:false,repaint:true,keepCalendar:true});
      else custody.endActivityReplay();
    }
    for(const type of ['pointerdown','focus','keydown'])mobileDate.addEventListener(type,takeOverReplay);
    let refreshBadgeSearch=()=>{};
    const custody=window.FlockCustody.mount({
      board:document.getElementById('custody-scroll'), legacy:flowScroll,
      navAnchor:document.getElementById('board-text-sources'), badgeVisibility, fogButton,panButton,
      data, byId, el, btn, stripMarkup, recordInScope, billInScope, hiddenBillKeys,activeActs,realToday,
      textSourceOperationIcon,circuitPath,actsForRecord:e=>uniqueActs(actsForRecord(e)),onRender:()=>syncDayEntities(),
      onManualFit:()=>{
        stopOverflowWatch();
        if(!activityPanel.hidden&&!hasBadgeOverflow())hideOffscreenActivity();
      }
    });
    custodyNavigation=custody;
    if(flowScroll.hidden){billFilterToggle.remove();billFilterPanel.remove();}
    const textSourcesToggle=document.getElementById('board-text-sources');
    const sourceMessages=['Drawing text sources','Congress is a mess','Bear with me',
      'How have they functioned like this','This explains a lot',
      'Use “Save As” next time, Grandpa','“iPhones are weird”',
      'Did you hear they’re eating the cats?',
      'Congressperson, what exactly do you do here?',
      'Checking for billionaires in the backyard',
      '🎵 Two oh two · two two four · three one two one 🎵',
      'What red brick wall?!!!',
      'We the People can see everything.'];
    const sourceStatus=el('div',null,'text-source-status legacy-source-status');
    const sourceStatusText=el('span',sourceMessages[0]);
    sourceStatusText.setAttribute('aria-hidden','true');
    const sourceAnnouncement=el('span',sourceMessages[0],'text-source-announcement');
    const sourceDots=el('span','...','text-source-dots');
    sourceDots.setAttribute('aria-hidden','true');
    sourceStatus.append(sourceStatusText,sourceDots,sourceAnnouncement);
    sourceStatus.setAttribute('role','status');
    sourceStatus.hidden=true;
    flowScroll.closest('.flow-viewport').append(sourceStatus);
    const activityPanel=el('section',null,'offscreen-activity');
    activityPanel.setAttribute('aria-labelledby','offscreen-activity-title');
    const activityStatus=el('strong','Replay happened off-screen');
    activityStatus.id='offscreen-activity-title';
    activityStatus.setAttribute('role','status');
    const activityReplay=el('button','Zoom out and replay','offscreen-activity-replay');
    activityReplay.type='button';
    const activityClose=el('button','×','offscreen-activity-close');
    activityClose.type='button';
    activityClose.setAttribute('aria-label','Dismiss replay alert');
    const activityContinue=el('span','or ','offscreen-activity-continue');
    activityContinue.append(el('strong','keep clicking'),document.createTextNode('.'));
    activityPanel.append(activityStatus,activityReplay,activityContinue,activityClose);
    activityPanel.hidden=true;
    flowScroll.closest('.flow-viewport').append(activityPanel);
    const dismissActivity=()=>{
      stopOverflowWatch();
      if(overflowAction)overflowAction.dismissed=true;
      const hadFocus=activityPanel.contains(document.activeElement);
      hideOffscreenActivity();
      if(hadFocus)(flowScroll.hidden?custody.activityView():flowScroll).focus({preventScroll:true});
    };
    activityClose.addEventListener('click',dismissActivity);
    activityPanel.addEventListener('keydown',event=>{
      if(event.key!=='Escape')return;
      event.preventDefault();event.stopPropagation();dismissActivity();
    });
    let activityPulse=null;
    function hideOffscreenActivity(){
      activityPulse?.cancel();
      activityPulse=null;
      recoveryAction=null;
      activityPanel.hidden=true;
      refreshPlayButton();
    }
    function hasBadgeOverflow(){
      const stop=stops[boardIndex];
      if(!stop?.records.length||stop.prediction||stop.today)return false;
      const view=flowScroll.hidden?custody.activityView():flowScroll;
      if(view.classList.contains('board-dragging')||!view.clientWidth||
         flow.classList.contains('board-badges-hidden'))return false;
      const ids=new Set(stop.records);
      const candidates=flowScroll.hidden?custody.activityTargets(ids):
        [...currentMarks.values()].filter(mark=>!mark.contextOnly&&!mark.element.hidden&&
          !mark.element.classList.contains('bill-filtered')&&(ids.has(mark.state)||ids.has(mark.cause))).map(mark=>mark.element);
      const box=view.getBoundingClientRect();
      const viewLeft=box.left+view.clientLeft,viewTop=box.top+view.clientTop;
      const viewport=window.visualViewport,doc=document.documentElement;
      const vx=viewport?.offsetLeft??0,vy=viewport?.offsetTop??0;
      const left=Math.max(vx,viewLeft),top=Math.max(vy,viewTop);
      const right=Math.min(doc.clientWidth,vx+(viewport?.width??doc.clientWidth),viewLeft+view.clientWidth);
      const bottom=Math.min(doc.clientHeight,vy+(viewport?.height??doc.clientHeight),viewTop+view.clientHeight);
      const note=view.querySelector('.custody-note')?.getBoundingClientRect();
      if(left>=right||top>=bottom)return false;
      const tolerance=1;
      return candidates.some(target=>{
        if(target.nodeType===1){
          const style=getComputedStyle(target);
          // A destination badge can be in layout before its entrance.
          if(style.visibility!=='visible'||Number(style.opacity)===0)return false;
        }
        const r=target.getBoundingClientRect();
        if(!r.width||!r.height)return false;
        const covered=note?.width&&note?.height&&r.left<note.right-tolerance&&
          r.right>note.left+tolerance&&r.top<note.bottom-tolerance&&r.bottom>note.top+tolerance;
        return covered||r.left<left-tolerance||r.right>right+tolerance||
          r.top<top-tolerance||r.bottom>bottom+tolerance;
      });
    }
    function watchBadgeOverflow(action,animated){
      stopOverflowWatch();
      if(action.dismissed)return;
      const stop=boardIndex;
      const until=performance.now()+(animated&&!reducedMotion.matches?boardSettleDelay():0);
      const sample=()=>{
        overflowFrame=0;
        if(boardIndex!==stop||overflowAction!==action||action.dismissed)return;
        if(hasBadgeOverflow()){
          const alreadyVisible=!activityPanel.hidden;
          recoveryAction=action;
          activityPanel.hidden=false;
          if(alreadyVisible&&!reducedMotion.matches){
            activityPulse?.cancel();
            activityPulse=activityPanel.animate(
              [{transform:'scale(1)'},{transform:'scale(1.08)',offset:.45},{transform:'scale(1)'}],
              {duration:340,easing:'ease-in-out'});
          }
          return;
        }
        if(performance.now()<until)overflowFrame=requestAnimationFrame(sample);
      };
      // Reduced motion has no intermediate painted frames.
      if(reducedMotion.matches)sample();
      else overflowFrame=requestAnimationFrame(sample);
    }
    activityReplay.addEventListener('click',()=>{
      const action=recoveryAction;
      if(!action)return;
      stopOverflowWatch();
      cancelDayReplay();
      hideOffscreenActivity();
      mobileReplayRunning=true;
      refreshPlayButton();
      const overview=flowScroll.hidden;
      const priorScale=overview?custody.activityScale():null;
      // Undo the exact action that was missed, then fit that earlier scene,
      // then redo only the original stops, in their original direction.
      showTimelineFrame(action.origin??action.from,{animate:false,dayReplay:true,enforceActs:false,keepCalendar:true,preview:action.preview});
      const session=overview?custody.beginActivityReplay(priorScale):null;
      if(!overview)fitVisibleBoard();
      const frames=[...action.frames];
      const finish=()=>{
        if(action.preview)showTimelineFrame(action.from,{animate:false,dayReplay:true,enforceActs:false,keepCalendar:true});
        if(session)custody.endActivityReplay(session,true);
        endMobileReplayState();
      };
      const redo=()=>{
        dayReplayTimer=null;
        if(session&&!custody.activityReplayIsCurrent(session)){endMobileReplayState();return;}
        if(reducedMotion.matches)frames.splice(0,frames.length-1);
        showTimelineFrame(frames.shift(),{dayReplay:true,enforceActs:false,keepCalendar:true,preview:action.preview});
        afterBoardSettles(frames.length?redo:finish);
      };
      (overview?custody.activityView():todayButton).focus({preventScroll:true});
      if(reducedMotion.matches)redo();
      else{
        // Paint the fitted origin before starting the redo.
        dayReplayTimer=setTimeout(redo,50);
      }
    });
    const sourceOverlay=el('div',null,'text-source-overlay');
    sourceOverlay.id='board-text-source-layer';
    sourceOverlay.hidden=true;
    flow.append(sourceOverlay);
    let sourceFrame=0,sourceRequest=0,sourceDotFrame=0,sourceStatusTimer=0,sourceStatusMotion=null;
    const sourceStatusTransform=size=>'translateX(-50%) scale('+size+')';
    function setSourceStatus(visible){
      visible=visible&&!flowScroll.hidden;
      if(sourceStatus.hidden===!visible)return;
      clearTimeout(sourceStatusTimer);
      sourceStatusMotion?.cancel();
      sourceStatusMotion=null;
      sourceStatus.hidden=!visible;
      cancelAnimationFrame(sourceDotFrame);
      if(!visible)return;
      sourceStatusText.textContent=sourceMessages[0];
      // Load the local display face ahead of its first appearance.
      document.fonts?.load('16px FlockPreamble').catch(()=>{});
      sourceAnnouncement.textContent=sourceMessages[0];
      sourceDots.hidden=false;
      sourceDots.textContent=reducedMotion.matches?'...':'';
      if(reducedMotion.matches)return;
      sourceStatusMotion=sourceStatus.animate([
        {transform:sourceStatusTransform(0)},{transform:sourceStatusTransform(1)}
      ],{duration:190,easing:'cubic-bezier(.2,.8,.25,1)'});
      const dotStepMs=190, messageStepMs=2550;
      let index=0,last=null,dotHeld=0,messageHeld=0,message=0;
      const dots=now=>{
        if(sourceStatus.hidden)return;
        // The dots and the line have separate clocks; neither holds up Done.
        const elapsed=last===null?0:Math.min(now-last,45);
        last=now;
        dotHeld+=elapsed;
        messageHeld+=elapsed;
        if(dotHeld>=dotStepMs){
          dotHeld-=dotStepMs;
          index=(index+1)%4;
          sourceDots.textContent='.'.repeat(index);
        }
        if(messageHeld>=messageStepMs){
          messageHeld-=messageStepMs;
          message=(message+1)%sourceMessages.length;
          const line=sourceMessages[message];
          const emphasis='they’re';
          const at=line.indexOf(emphasis);
          const preamble='We the People';
          sourceDots.hidden=/[.!]$/.test(line);
          if(line.startsWith(preamble)){
            sourceStatusText.replaceChildren(el('span',preamble,'text-source-preamble'),line.slice(preamble.length));
          }else if(at<0)sourceStatusText.textContent=line;
          else sourceStatusText.replaceChildren(line.slice(0,at),el('em',emphasis),line.slice(at+emphasis.length));
        }
        sourceDotFrame=requestAnimationFrame(dots);
      };
      sourceDotFrame=requestAnimationFrame(dots);
    }
    function finishSourceStatus(request){
      if(request!==sourceRequest||sourceStatus.hidden)return;
      cancelAnimationFrame(sourceDotFrame);
      sourceStatusMotion?.cancel();
      sourceStatusText.textContent='Done!';
      sourceAnnouncement.textContent='Done!';
      sourceDots.hidden=true;
      const hide=()=>{if(request===sourceRequest)setSourceStatus(false);};
      if(reducedMotion.matches){
        sourceStatusTimer=setTimeout(hide,420);
        return;
      }
      sourceStatusMotion=sourceStatus.animate([
        {transform:sourceStatusTransform(1),offset:0},
        {transform:sourceStatusTransform(1),offset:.29,easing:'ease-out'},
        {transform:sourceStatusTransform(1.12),offset:.48,easing:'ease-in-out'},
        {transform:sourceStatusTransform(1),offset:.67,easing:'ease-in'},
        {transform:sourceStatusTransform(0),offset:1}
      ],{duration:710,fill:'forwards'});
      sourceStatusMotion.finished.then(hide,()=>{});
    }
    function queueTextSources(animate=true){
      clearTimeout(sourceFrame);
      const request=++sourceRequest;
      const targets=()=>[...currentMarks.values()].filter(({element})=>element.dataset.textSourceRecord&&
        !element.hidden&&!element.classList.contains('bill-filtered'));
      const on=()=>textSourcesToggle.getAttribute('aria-pressed')==='true'&&
        !flow.classList.contains('board-badges-hidden');
      const boardMoving=()=>!reducedMotion.matches&&flow.getAnimations({subtree:true}).some(animation=>
        Number.isFinite(animation.effect?.getComputedTiming().endTime)&&
        (animation.pending||animation.playState==='running'));
      setSourceStatus(false);
      // Custody runs its own board-local notice and routing. The shared replay
      // events also reach this code, but must not wake the hidden legacy board.
      if(flowScroll.hidden)return;
      // Clear the previous routes before the destination moves, but leave pins parked.
      sourceOverlay.querySelector('.text-source-wires')?.remove();
      const visible=on();
      // Temporary replay frames may precede the receiving badge's publication.
      // Keep existing donor pins parked until the settled landing decides scope.
      if(visible&&deferDaySources)return;
      if(!animate){
        sourceOverlay.classList.remove('text-source-pins-replaying');
        for(const pin of sourcePins.values())for(const motion of pin.getAnimations())motion.cancel();
        sourceFrame=setTimeout(()=>renderTextSources(request,undefined,undefined,false).catch(reportSourceError),0);
        return;
      }
      if(!visible||!targets().length){
        sourceFrame=setTimeout(()=>renderTextSources(request).catch(reportSourceError),0);
        return;
      }
      const settle=()=>{
        if(request!==sourceRequest)return;
        if(boardMoving()){
          setSourceStatus(false);
          sourceFrame=setTimeout(settle,32);
          return;
        }
        const replayPins=sourceOverlay.classList.contains('text-source-pins-replaying');
        if(!replayPins)setSourceStatus(true);
        sourceFrame=setTimeout(()=>{
          if(request!==sourceRequest)return;
          if(boardMoving()){settle();return;}
          const hide=()=>{if(request===sourceRequest)setSourceStatus(false);};
          const done=()=>finishSourceStatus(request);
          renderTextSources(request,done,replayPins?()=>setSourceStatus(true):undefined).then(tracing=>{
            if(tracing||request!==sourceRequest)return;
            if(sourceOverlay.querySelector('path[data-text-source]'))done();
            else hide();
          },error=>{hide();reportSourceError(error);});
        },0);
      };
      // Let the replay click schedule all its motion before checking whether it is idle.
      if(reducedMotion.matches)settle();
      else sourceFrame=setTimeout(settle,0);
    }
    textSourcesToggle.addEventListener('click',()=>{
      const on=textSourcesToggle.getAttribute('aria-pressed')!=='true';
      textSourcesToggle.setAttribute('aria-pressed',String(on));
      if(flowScroll.hidden)custody.refreshTextSources();
      else queueTextSources();
    });
    // Use board coordinates; this layer scales with the board and never moves the camera.
    const svgNS='http://www.w3.org/2000/svg';
    const sourceLineGap=10;
    const redrawSuperseded=Symbol('text source redraw superseded');
    function reportSourceError(error){
      if(error!==redrawSuperseded)console.error('Could not draw text sources',error);
    }
    async function circuitPath(a,b,obstacles,crossings,laneClear,lanes,corridorCost,checkpoint,split={}){
      const unique=v=>[...new Set(v)].sort((x,y)=>x-y);
      const offsets=(items,P,Q)=>{
        const ordered=[...items].filter(x=>x>Math.min(P,Q)-140&&x<Math.max(P,Q)+140).sort((a,b)=>a-b);
        return ordered.flatMap((x,i)=>[x-sourceLineGap,x+sourceLineGap,
          ...(ordered[i+1]-x>=2*sourceLineGap?[(x+ordered[i+1])/2]:[])]);
      };
      const cols=unique([a.x,b.x,...obstacles.flatMap(o=>[o.l,o.r]),...offsets(lanes.vertical,a.x,b.x),...(split.x??[])]);
      const rows=unique([a.y,b.y,...obstacles.flatMap(o=>[o.t,o.b]),...offsets(lanes.horizontal,a.y,b.y),...(split.y??[])]);
      const inside=(x,y)=>obstacles.some(o=>x>o.l&&x<o.r&&y>o.t&&y<o.b);
      const overlap=(a,b,c,d)=>Math.min(Math.max(a,b),d)>Math.max(Math.min(a,b),c);
      const clear=(x,y,X,Y)=>!obstacles.some(o=>x===X?x>o.l&&x<o.r&&overlap(y,Y,o.t,o.b):
        y>o.t&&y<o.b&&overlap(x,X,o.l,o.r));
      if(inside(a.x,a.y)||inside(b.x,b.y))return null;
      const states=new Map(),open=[],edgeCosts=new Map();
      const vertex=(i,j)=>i*rows.length+j;
      // The same geometry is reached from both incoming bend states.
      // Cache directed edge checks for this search without changing costs.
      function edgeCost(i,j,I,J){
        const key=vertex(i,j)*cols.length*rows.length+vertex(I,J);
        if(edgeCosts.has(key))return edgeCosts.get(key);
        const x=cols[i],y=rows[j],X=cols[I],Y=rows[J];
        const p={x,y},q={x:X,y:Y};
        const cost=inside(X,Y)||!clear(x,y,X,Y)||!laneClear(p,q)?Infinity:
          Math.abs(X-x)+Math.abs(Y-y)+crossings(p,q).length*38+corridorCost(p,q);
        edgeCosts.set(key,cost);
        return cost;
      }
      let serial=0;
      const before=(a,b)=>a.priority<b.priority||a.priority===b.priority&&a.serial>b.serial;
      const add=(i,j,dir,cost,from)=>{
        const key=(i*rows.length+j)*3+dir+1;
        if((states.get(key)?.cost??Infinity)<=cost)return;
        const state={i,j,dir,cost,from,key,priority:cost+Math.abs(cols[i]-b.x)+Math.abs(rows[j]-b.y),serial:serial++};
        states.set(key,state);
        let n=open.length;open.push(state);
        while(n>0){
          const parent=Math.floor((n-1)/2);
          if(!before(state,open[parent]))break;
          open[n]=open[parent];n=parent;
        }
        open[n]=state;
      };
      add(cols.indexOf(a.x),rows.indexOf(a.y),-1,0,null);
      let expanded=0;
      while(open.length){
        const pause=++expanded%32===0&&checkpoint();
        if(pause)await pause;
        const n=open[0],last=open.pop();
        if(open.length){
          let i=0;
          while(i*2+1<open.length){
            let child=i*2+1;
            if(child+1<open.length&&before(open[child+1],open[child]))child++;
            if(!before(open[child],last))break;
            open[i]=open[child];i=child;
          }
          open[i]=last;
        }
        if(states.get(n.key)!==n)continue;
        const x=cols[n.i],y=rows[n.j];
        if(x===b.x&&y===b.y){
          const points=[];
          for(let p=n;p;p=p.from)points.unshift({x:cols[p.i],y:rows[p.j]});
          return points.filter((p,i)=>!i||i===points.length-1||
            (points[i-1].x!==points[i+1].x&&points[i-1].y!==points[i+1].y));
        }
        for(const [di,dj,dir] of [[0,1,0],[0,-1,0],[1,0,1],[-1,0,1]]){
          const i=n.i+di,j=n.j+dj,X=cols[i],Y=rows[j];
          if(X===undefined||Y===undefined)continue;
          const step=edgeCost(n.i,n.j,i,j);
          if(!Number.isFinite(step))continue;
          add(i,j,dir,n.cost+step+(n.dir<0||n.dir===dir?0:32),n);
        }
      }
      return null;
    }
    const sourcePins=new Map();
    let sourceRevealId=0;
    async function renderTextSources(request,onDrawn,onArrived,animate=true){
      if(request!==sourceRequest)return false;
      const replayPins=sourceOverlay.classList.contains('text-source-pins-replaying');
      let sliceStart=performance.now();
      // Yield to the browser between short batches instead of blocking paints.
      const checkpoint=()=>{
        if(performance.now()-sliceStart<8)return null;
        const pause=typeof globalThis.scheduler?.yield==='function'?
          globalThis.scheduler.yield():new Promise(resolve=>setTimeout(resolve,0));
        return pause.then(()=>{
          if(request!==sourceRequest)throw redrawSuperseded;
          sliceStart=performance.now();
        });
      };
      sourceOverlay.querySelector('.text-source-wires')?.remove();
      if(textSourcesToggle.getAttribute('aria-pressed')!=='true'||flow.classList.contains('board-badges-hidden')){
        sourceOverlay.hidden=true;
        sourceOverlay.classList.remove('text-source-pins-replaying');
        for(const pin of sourcePins.values())pin.remove();
        sourcePins.clear();
        return;
      }
      const visible=element=>!element.hidden&&!element.classList.contains('bill-filtered');
      const targets=new Map();
      for(const mark of currentMarks.values()){
        const id=mark.element.dataset.textSourceRecord;
        if(id&&visible(mark.element)&&(!targets.has(id)||mark.key?.startsWith('bill:')))targets.set(id,mark);
      }
      const seenPins=new Set(),reveals=[];
      const svg=document.createElementNS(svgNS,'svg');
      svg.setAttribute('aria-hidden','true');
      svg.setAttribute('class','text-source-wires');
      svg.style.visibility='hidden';
      if(!replayPins)sourceOverlay.prepend(svg);
      // Do not hide an already visible overlay just to replace its wires.
      if(targets.size)sourceOverlay.hidden=false;
      const pad=9;
      const rect=(x,y,w,h)=>({l:x-pad,r:x+w+pad,t:y-pad,b:y+h+pad});
      const obstacles=[...flow.querySelectorAll('.flow-step,.flow-link,.board-badge-pole')]
        .filter(visible).map(e=>{
          const box=e.getBoundingClientRect(),board=flow.getBoundingClientRect();
          return rect((box.left-board.left)/scale,(box.top-board.top)/scale,e.offsetWidth,e.offsetHeight);
        });
      for(const m of currentMarks.values()){
        if(visible(m.element)&&!m.motionParent)obstacles.push(rect(m.x,m.y,m.element.offsetWidth,m.element.offsetHeight));
      }
      const newPins=[],routes=[];
      for(const [id,target] of targets){
        const visibleSources=byId.get(id).textSources.filter(source=>billInScope(source.billKey)&&!hiddenBillKeys.has(source.billKey));
        for(const [sourceIndex,source] of visibleSources.entries()){
          const node=flowById.get(source.node);
          if(!node)continue;
          // Key to donor evidence, not the current destination or replay index.
          const key=JSON.stringify([source.record,source.node,source.label]);
          const reused=sourcePins.get(key);
          const mark=reused??btn(source.label,'event',source.record,'text-source-pin');
          const alreadyPlaced=seenPins.has(key);
          seenPins.add(key);
          if(!reused){
            const operationLabel=textSourceOperationLabels[source.operation];
            mark.title=[operationLabel,source.note].filter(Boolean).join(' · ');
            mark.setAttribute('aria-label',[operationLabel,source.label].filter(Boolean).join(' · '));
            const label=el('span',source.label);
            const icon=textSourceOperationIcon(source.operation);
            mark.replaceChildren(...(icon?[icon,label]:[label]));
            if(source.billKey!=='organ')mark.dataset.billColor=source.billKey;
            sourcePins.set(key,mark);
            newPins.push(mark);
            sourceOverlay.append(mark);
            const donor=[...currentMarks.values()].find(m=>visible(m.element)&&m.element.dataset.publishedRecord===source.record);
            const free=(x,y)=>!obstacles.some(o=>x<o.r&&x+mark.offsetWidth>o.l&&y<o.b&&y+mark.offsetHeight>o.t);
            let x=node.left,y=node.top-40;
            let joined=false;
            if(donor&&source.shortLabel){
              const train=[...currentMarks.values()].filter(m=>visible(m.element)&&
                (m.key===donor.key||m.trainLead===donor.key)&&m.node===donor.node&&!m.motionParent);
              const tail=train.reduce((right,m)=>Math.max(right,m.x+m.element.offsetWidth),donor.x+donor.element.offsetWidth);
              label.textContent=source.shortLabel;
              const rowY=donor.y+(donor.element.offsetHeight-mark.offsetHeight)/2;
              // The short text stays associated with its verified donor.
              // If the end of the train is crowded, use the nearby fallback
              // below instead of extending an already long row further.
              mark.dataset.sourceTrain=donor.key;
              if(free(tail+13,rowY)){x=tail+13;y=rowY;joined=true;}
            }
            if(!joined&&donor&&source.billKey!=='organ'){
              const w=mark.offsetWidth,h=mark.offsetHeight,dw=donor.element.offsetWidth,dh=donor.element.offsetHeight;
              const near=[[donor.x,donor.y-h-13],[donor.x+dw+13,donor.y],
                [donor.x-w-13,donor.y],[donor.x,donor.y+dh+13]];
              [x,y]=near.find(([x,y])=>x>=0&&y>=0&&free(x,y))??[donor.x,donor.y-h-13];
            }
            while(!free(x,y))y-=mark.offsetHeight+14;
            mark.style.left=x+'px';mark.style.top=y+'px';
          }
          const x=mark.offsetLeft,y=mark.offsetTop,w=mark.offsetWidth,h=mark.offsetHeight;
          if(!alreadyPlaced)obstacles.push(rect(x,y,w,h));
          routes.push({source,sourceIndex,sourceCount:visibleSources.length,target,x,y,w,h});
        }
      }
      for(const [key,mark] of sourcePins){
        if(!seenPins.has(key)){mark.remove();sourcePins.delete(key);}
      }
      sourceOverlay.hidden=!seenPins.size;
      sourceOverlay.classList.remove('text-source-pins-replaying');
      if(animate&&!reducedMotion.matches){
        const center=badgeArrivalCenter();
        const entering=replayPins?[...sourcePins.values()]:newPins;
        entering.forEach((pin,index)=>{
          const frames=badgeArrivalFrames(pin,pin.offsetLeft,pin.offsetTop,center,index,entering.length);
          pin.classList.add('source-pin-arriving');
          const animation=pin.animate(frames,badgeArrivalOptions());
          const landed=()=>pin.classList.remove('source-pin-arriving');
          animation.finished.then(landed,landed);
        });
      }
      const arrivals=[...sourcePins.values()].flatMap(pin=>pin.getAnimations());
      if(replayPins){
        await Promise.allSettled(arrivals.map(animation=>animation.finished));
        if(request!==sourceRequest||!seenPins.size)return false;
        onArrived?.();
        sourceOverlay.prepend(svg);
        if(!reducedMotion.matches)await new Promise(resolve=>requestAnimationFrame(()=>setTimeout(resolve,0)));
      }
      // Yield a paint before route computation. Routing uses the parked coordinates
      // and runs while the new pins fly in, never while blocking the first frame.
      if(arrivals.length&&!replayPins)await new Promise(resolve=>requestAnimationFrame(()=>setTimeout(resolve,0)));
      if(request!==sourceRequest)return false;
      const existing=[];
      for(const wire of routePaths.values()){
        const len=wire.getTotalLength(),steps=Math.max(1,Math.ceil(len/6));
        let last=wire.getPointAtLength(0);
        for(let i=1;i<=steps;i++){
          const pause=i%32===0&&checkpoint();
          if(pause)await pause;
          const p=wire.getPointAtLength(len*i/steps);
          const previous=existing.at(-1);
          if(i>1&&previous&&Math.abs((last.x-previous[0].x)*(p.y-last.y)-(last.y-previous[0].y)*(p.x-last.x))<.001)previous[1]=p;
          else existing.push([last,p]);
          last=p;
        }
      }
      const crossings=(a,b)=>{
        const hits=[];
        for(const [p,q] of existing){
          const dx=b.x-a.x,dy=b.y-a.y,ex=q.x-p.x,ey=q.y-p.y,den=dx*ey-dy*ex;
          if(Math.abs(den)<.01)continue;
          const x=p.x-a.x,y=p.y-a.y,t=(x*ey-y*ex)/den,u=(x*dy-y*dx)/den;
          if(t>=0&&t<=1&&u>=0&&u<=1)hits.push(t);
        }
        return hits.sort((a,b)=>a-b);
      };
      const parallel=(p,q)=>Math.abs(p.x-q.x)<.01?'vertical':Math.abs(p.y-q.y)<.01?'horizontal':null;
      const lanes={vertical:new Set(),horizontal:new Set()};
      const segments={vertical:[],horizontal:[]};
      const along=(point,axis)=>axis==='vertical'?point.y:point.x;
      const across=(point,axis)=>axis==='vertical'?point.x:point.y;
      function reserve(p,q){
        const axis=parallel(p,q);
        if(!axis||Math.abs(along(p,axis)-along(q,axis))<.01)return;
        const cross=across(p,axis),a=along(p,axis),b=along(q,axis);
        lanes[axis].add(cross);
        segments[axis].push([cross,Math.min(a,b),Math.max(a,b)]);
      }
      for(const [p,q] of existing)reserve(p,q);
      function laneClear(p,q){
        const axis=parallel(p,q);
        if(!axis)return true;
        const cross=across(p,axis),a=along(p,axis),b=along(q,axis);
        const lo=Math.min(a,b),hi=Math.max(a,b);
        return !segments[axis].some(([x,m,n])=>Math.abs(x-cross)<sourceLineGap-.01&&Math.min(hi,n)-Math.max(lo,m)>.01);
      }
      function enclosingLane(p,q){
        const axis=parallel(p,q);
        if(!axis)return null;
        const cross=across(p,axis),a=along(p,axis),b=along(q,axis);
        const lo=Math.min(a,b),hi=Math.max(a,b);
        let low=-Infinity,high=Infinity;
        for(const [bound,m,n] of segments[axis]){
          if(Math.min(hi,n)-Math.max(lo,m)<=.01)continue;
          if(bound<cross)low=Math.max(low,bound);
          else if(bound>cross)high=Math.min(high,bound);
        }
        return Number.isFinite(low)&&Number.isFinite(high)&&high-low>=2*sourceLineGap?
          {axis,low,high,coordinate:cross,fraction:(cross-low)/(high-low),length:hi-lo}:null;
      }
      function corridorCost(p,q){
        const lane=enclosingLane(p,q);
        return lane?lane.length*Math.abs(.5-lane.fraction)*1.7:0;
      }
      for(const {source,sourceIndex,sourceCount,target,x,y,w,h} of routes){
          // Exit the donor on the side facing the receiving badge.
          const tw=target.element.offsetWidth,th=target.element.offsetHeight;
          const direction=target.x+tw/2<x+w/2?-1:1;
          const sourceFace={x:direction<0?x:x+w,y:y+h/2};
          const a={x:sourceFace.x+direction*(pad+5),y:sourceFace.y};
          const port=(sourceIndex+1)/(sourceCount+1);
          const faces=[
            [{x:target.x+tw+pad,y:target.y+th*port},{x:1,y:0}],
            [{x:target.x+tw*port,y:target.y-pad},{x:0,y:-1}],
            [{x:target.x-pad,y:target.y+th*port},{x:-1,y:0}],
            [{x:target.x+tw*port,y:target.y+th+pad},{x:0,y:1}]
          ].filter(([p,n])=>laneClear(p,{x:p.x-n.x*pad,y:p.y-n.y*pad}));
          // Prefer one raised lane over the train, then enter the receiving badge from above.
          // A crowded lane is rejected rather than drawing through a node, label, or badge.
          const [top,topNormal]=faces.find(([,n])=>n.y===-1)??[];
          const safe=(p,q)=>!obstacles.some(o=>p.x===q.x?
            p.x>o.l&&p.x<o.r&&Math.max(p.y,q.y)>o.t&&Math.min(p.y,q.y)<o.b:
            p.y>o.t&&p.y<o.b&&Math.max(p.x,q.x)>o.l&&Math.min(p.x,q.x)<o.r);
          const topLane=Math.min(y,target.y)-pad;
          const corridorRows=top?[...new Set(segments.horizontal.filter(([Y,lo,hi])=>
            Y>topLane-170&&Y<topLane+105&&Math.min(hi,Math.max(a.x,top.x))-
              Math.max(lo,Math.min(a.x,top.x))>=Math.min(42,Math.abs(top.x-a.x)/3)).map(([Y])=>Y))].sort((a,b)=>a-b):[];
          const balanced=corridorRows.slice(1).map((high,i)=>[corridorRows[i],high])
            .filter(([low,high])=>high-low>=2*sourceLineGap)
            .flatMap(([low,high])=>[.5,1/3,2/3].map(fraction=>({Y:low+(high-low)*fraction,low,high,fraction})))
            .filter(({Y})=>Y<=topLane-8&&Y>=topLane-145)
            .sort((p,q)=>(p.fraction===.5?0:35)+Math.abs(p.Y-(topLane-42))-
              (q.fraction===.5?0:35)-Math.abs(q.Y-(topLane-42)));
          const over=top&&[...balanced,...[24,38,52,66,80,94,108,122].map(gap=>({Y:topLane-gap}))]
            .map(lane=>({lane,points:[a,{x:a.x,y:lane.Y},{x:top.x,y:lane.Y},top]}))
            .find(({points})=>points.slice(1).every((p,i)=>safe(points[i],p)&&laneClear(points[i],p)));
          // Keep the long span in open space near the donor, then turn toward the receiving port.
          const [side,sideNormal]=faces.find(([,n])=>n.x===-direction)??[];
          const wayAcross=side&&source.billKey!=='organ'&&await (async()=>{
            const loX=Math.min(a.x,side.x),hiX=Math.max(a.x,side.x);
            const rowEdges=[...new Set(segments.horizontal.filter(([Y,l,r])=>
              Y>a.y-365&&Y<a.y+160&&Math.min(hiX,r)-Math.max(loX,l)>30).map(([Y])=>Y))].sort((a,b)=>a-b);
            const laneRows=rowEdges.slice(1).map((high,i)=>[rowEdges[i],high]).filter(([low,high])=>high-low>=2*sourceLineGap)
              .flatMap(([low,high])=>[.5,1/3,2/3].map(fraction=>({Y:low+(high-low)*fraction,low,high,fraction})))
              .filter(({Y})=>Y<a.y-17&&Y>a.y-310)
              .sort((p,q)=>(p.fraction===.5?0:35)+Math.abs(p.Y-(a.y-60))-(q.fraction===.5?0:35)-Math.abs(q.Y-(a.y-60)));
            const xBounds=[...lanes.vertical].filter(X=>Math.abs(X-side.x)<390).sort((a,b)=>a-b);
            const turns=[...new Set([side.x,...xBounds.slice(1).map((X,i)=>(X+xBounds[i])/2),
              ...xBounds.flatMap(X=>[X-sourceLineGap,X+sourceLineGap]),
              ...obstacles.flatMap(o=>[o.l,o.r])])].filter(X=>Math.abs(X-side.x)<450&&
                (direction>0?X<=side.x&&X>a.x:X>=side.x&&X<a.x))
              .sort((x,y)=>Math.abs(x-side.x)-Math.abs(y-side.x));
            const starts=[...new Set([a.x,...Array.from({length:16},(_,i)=>a.x+direction*(i+1)*22),
              ...obstacles.flatMap(o=>[o.l,o.r])])].filter(X=>Math.abs(X-a.x)<380&&direction*(X-a.x)>=0)
              .sort((x,y)=>Math.abs(x-a.x)-Math.abs(y-a.x));
            for(const lane of laneRows)for(const A of starts){
              const pause=checkpoint();
              if(pause)await pause;
              const lift={x:A,y:lane.Y}, kick={x:A,y:a.y};
              if(!safe(a,kick)||!laneClear(a,kick)||!safe(kick,lift)||!laneClear(kick,lift))continue;
              for(const X of turns){
                if(direction*(X-A)<=40)continue;
                const points=[a,kick,lift,{x:X,y:lane.Y},{x:X,y:side.y},side]
                  .filter((p,i,all)=>!i||p.x!==all[i-1].x||p.y!==all[i-1].y);
                if(points.slice(1).every((p,i)=>safe(points[i],p)&&laneClear(points[i],p)))
                  return {b:side,normal:sideNormal,lane,points};
              }
            }
            return null;
          })();
          const choices=wayAcross?[wayAcross]:over?[{b:top,normal:topNormal,...over}]:[];
          if(!choices.length){
            for(const [b,normal] of faces){
              const pause=checkpoint();
              if(pause)await pause;
              const points=await circuitPath(a,b,obstacles,crossings,laneClear,lanes,source.billKey==='organ'?()=>0:corridorCost,checkpoint);
              if(points)choices.push({b,normal,points});
            }
            choices.sort((a,b)=>cost(a.points)-cost(b.points));
          }
          function cost(points){
            return 32*points.length+points.slice(1).reduce((s,p,i)=>s+Math.hypot(p.x-points[i].x,p.y-points[i].y)+38*crossings(points[i],p).length,0);
          }
          // Another day can place a train next to a donor or receiver and block its
          // preferred port. Try the other faces before giving up; don't move either badge.
          let chosen=choices[0];
          if(!chosen){
            const middle={x:x+w/2,y:y+h/2};
            const exits=[[sourceFace,{x:direction,y:0}],
              [{x:middle.x,y},{x:0,y:-1}],[{x:middle.x,y:y+h},{x:0,y:1}],
              [{x:direction<0?x+w:x,y:middle.y},{x:-direction,y:0}]];
            const entrances=[[{x:target.x+tw*port,y:target.y},{x:0,y:-1}],
              [{x:target.x+tw*port,y:target.y+th},{x:0,y:1}],
              [{x:target.x,y:target.y+th*port},{x:-1,y:0}],
              [{x:target.x+tw,y:target.y+th*port},{x:1,y:0}]];
            searchPorts:
            for(const margin of [pad,4]){
              const inset=pad-margin;
              const boxes=obstacles.map(o=>({l:o.l+inset,r:o.r-inset,t:o.t+inset,b:o.b-inset}));
              const stub=(p,n)=>({x:p.x+n.x*margin,y:p.y+n.y*margin});
              const stubClear=(face,end)=>laneClear(face,end)&&!boxes.some(o=>{
                // The center of the short lead may only be inside its own padded badge.
                if(face.x>o.l&&face.x<o.r&&face.y>o.t&&face.y<o.b&&
                  (face.x===o.l+margin||face.x===o.r-margin||face.y===o.t+margin||face.y===o.b-margin))return false;
                return face.x===end.x?face.x>o.l&&face.x<o.r&&Math.max(face.y,end.y)>o.t&&Math.min(face.y,end.y)<o.b:
                  face.y>o.t&&face.y<o.b&&Math.max(face.x,end.x)>o.l&&Math.min(face.x,end.x)<o.r;
              });
              for(const [exit,out] of exits){
                const start=stub(exit,out);
                if(!stubClear(exit,start))continue;
                for(const [enter,normal] of entrances){
                  const b=stub(enter,normal);
                  if(!stubClear(enter,b))continue;
                  const points=await circuitPath(start,b,boxes,crossings,laneClear,lanes,source.billKey==='organ'?()=>0:corridorCost,checkpoint);
                  if(points){chosen={b,normal,points,startFace:exit,endFace:enter};break searchPorts;}
                }
              }
            }
          }
          if(!chosen)continue; // Never draw a wire through a badge to force a connection.
          const {b,normal,points,lane}=chosen;
          points.unshift(chosen.startFace??sourceFace);points.push(chosen.endFace??{x:b.x-normal.x*pad,y:b.y-normal.y*pad});
          const bridges=[];
          let d='M'+points[0].x+','+points[0].y;
          for(let i=1;i<points.length;i++){
            const a=points[i-1],b=points[i],length=Math.hypot(b.x-a.x,b.y-a.y);
            const dx=(b.x-a.x)/length,dy=(b.y-a.y)/length;
            let after=0;
            for(const t of crossings(a,b)){
              const at=t*length,r=5;
              if(at<after+r+1||at>length-r-1)continue;
              const x=a.x+t*(b.x-a.x),y=a.y+t*(b.y-a.y);
              const X=x+r*dx,Y=y+r*dy;
              const start=(x-r*dx)+','+(y-r*dy),end=X+','+Y;
              d+=' L'+start+' M'+end;
              bridges.push('M'+start+' Q'+(x+(dx===0?9:0))+','+(y-(dy===0?9:0))+' '+end);
              after=at+r;
            }
            d+=' L'+b.x+','+b.y;
          }
          for(let i=1;i<points.length;i++){existing.push([points[i-1],points[i]]);reserve(points[i-1],points[i]);}
          const line=document.createElementNS(svgNS,'path');
          line.setAttribute('d',d);
          line.dataset.textSource=source.record;
          line.dataset.routePoints=JSON.stringify(points);
          const balancedLegs=points.slice(1).map((p,i)=>enclosingLane(points[i],p))
            .filter(x=>x&&x.length>45&&x.fraction>=.30&&x.fraction<=.70);
          const measured=balancedLegs.sort((p,q)=>q.length-p.length)[0];
          if(lane?.fraction)line.dataset.corridor=JSON.stringify(lane);
          else if(measured)line.dataset.corridor=JSON.stringify({...measured,Y:measured.coordinate});
          const end=points.at(-1),arrow=document.createElementNS(svgNS,'path');
          const arm=(side)=>(end.x+normal.x*6+side*normal.y*4)+','+(end.y+normal.y*6-side*normal.x*4);
          arrow.setAttribute('d','M'+arm(1)+' L'+end.x+','+end.y+' L'+arm(-1));
          arrow.setAttribute('class','text-source-arrow');
          const ink=svgEl('g',{});
          if(source.billKey!=='organ')ink.dataset.billColor=source.billKey;
          svg.append(ink);
          ink.append(line);
          for(const d of bridges){
            const bridge=document.createElementNS(svgNS,'path');
            bridge.setAttribute('d',d);
            bridge.setAttribute('class','text-source-bridge');
            ink.append(bridge);
          }
          ink.append(arrow);
          if(animate&&!reducedMotion.matches){
            // A moving mask keeps the original dots and bridge arcs intact.
            const id='text-source-reveal-'+(++sourceRevealId);
            const xs=points.map(p=>p.x),ys=points.map(p=>p.y);
            const x=Math.min(...xs)-18,y=Math.min(...ys)-18;
            const mask=svgEl('mask',{id,maskUnits:'userSpaceOnUse',x,y,
              width:Math.max(...xs)-x+18,height:Math.max(...ys)-y+18,'mask-type':'alpha'});
            const trace=svgEl('path',{class:'text-source-trace',d:points.map((p,i)=>(i?'L':'M')+p.x+','+p.y).join(' '),pathLength:100});
            mask.append(trace);
            const defs=svg.querySelector('defs')??svgEl('defs',{});
            if(!defs.parentNode)svg.prepend(defs);
            defs.append(mask);
            ink.setAttribute('mask','url(#'+id+')');
            reveals.push({trace,ink,mask});
          }
      }
      if(arrivals.length)await Promise.allSettled(arrivals.map(animation=>animation.finished));
      if(request!==sourceRequest)return false;
      svg.style.visibility='';
      if(reveals.length){
        // Start after all routes exist. Advance by painted frames so a slow route
        // or busy tab can't jump from the first frame straight to the finished line.
        let last=null,elapsed=0;
        const reveal=now=>{
          if(!svg.isConnected||sourceOverlay.hidden)return;
          if(last!==null)elapsed+=Math.min(now-last,42);
          last=now;
          const progress=Math.min(1,elapsed/760);
          const remaining=100*(1-progress*progress*(3-2*progress));
          for(const {trace,ink,mask} of reveals){
            if(progress===1){ink.removeAttribute('mask');mask.remove();}
            else trace.style.strokeDashoffset=remaining+'px';
          }
          if(progress<1)requestAnimationFrame(reveal);
          else onDrawn?.();
        };
        requestAnimationFrame(reveal);
      }
      return reveals.length>0;
    }
    function setBadgesHidden(hidden){
      flow.classList.toggle('board-badges-hidden',hidden);
      badgeVisibility.firstElementChild.textContent=hidden?'Show badges':'Hide badges';
      custody.setBadgesHidden(hidden);
      if(hidden)sourceOverlay.hidden=true;
      queueTextSources();
      if(hidden){cancelDayFocus();dismissActivity();}
    }
    badgeVisibility.addEventListener('click',()=>setBadgesHidden(!flow.classList.contains('board-badges-hidden')));
    window.addEventListener('pageshow',()=>setBadgesHidden(flow.classList.contains('board-badges-hidden')));
    const dayEntityList=document.getElementById('replay-day-entity-list');
    const dayEntityHeader=el('div',null,'board-day-panel-header');
    const dayEntityClose=el('button','×');
    dayEntityClose.id='replay-day-entity-close';
    dayEntityClose.type='button';
    dayEntityClose.title='Close activity panel';
    dayEntityClose.setAttribute('aria-label',dayEntityClose.title);
    dayEntityHeader.append(el('strong','Click a badge to navigate to it on the map.','board-day-panel-hint'),dayEntityClose);
    const dayEntityStatus=document.getElementById('replay-day-entity-status');
    const dayEntities=new Map();
    let dayFocusFrame=0,dayHighlight=null,dayMarkerDates=new Map(),dayPickerDate='';
    function cancelDayFocus(){
      cancelAnimationFrame(dayFocusFrame);
      dayFocusFrame=0;
      dayHighlight?.classList.remove('board-day-highlight');
      dayHighlight=null;
    }
    const dateClock=new Intl.DateTimeFormat('en-US',{timeZone:'America/New_York',hourCycle:'h23',
      year:'numeric',month:'numeric',day:'numeric',hour:'numeric',minute:'numeric'});
    function recordedTime(record){
      const stamp=record?.occurredAt??record?.publishedAt;
      if(typeof stamp==='string'&&/(?:Z|[+-]\d{2}:\d{2})$/.test(stamp)&&Number.isFinite(Date.parse(stamp)))return Date.parse(stamp);
      const match=/^(\d{1,2}):(\d{2})\s*([ap])\.?m\.?$/i.exec(record?.timeEastern??'');
      if(!match||!record.date)return NaN;
      const [y,m,d]=record.date.split('-').map(Number);
      const target=Date.UTC(y,m-1,d,+match[1]%12+(match[3].toLowerCase()==='p'?12:0),+match[2]);
      let guess=target;
      for(let i=0;i<3;i++){
        const bits=Object.fromEntries(dateClock.formatToParts(new Date(guess)).map(x=>[x.type,+x.value]));
        const change=target-Date.UTC(bits.year,bits.month-1,bits.day,bits.hour,bits.minute);
        if(!change)return guess;
        guess+=change;
      }
      return NaN;
    }
    const boardRecentDate=new Intl.DateTimeFormat('en-US',{
      weekday:'short',month:'short',day:'numeric',timeZone:'UTC'
    });
    const boardDateMonths=['Jan.','Feb.','Mar.','Apr.','May','June','July','Aug.','Sept.','Oct.','Nov.','Dec.'];
    function boardAbsoluteDate(iso,today){
      const days=time(today)-time(iso);
      if(days<=7)return boardRecentDate.format(new Date(iso+'T00:00:00Z'));
      const [year,month,day]=iso.split('-');
      return boardDateMonths[Number(month)-1]+' '+Number(day)+', '+year;
    }
    function relativeBoardAge(days){
      const ago=(amount,unit)=>amount+' '+unit+(amount===1?'':'s')+' ago';
      if(!Number.isFinite(days)||days<0)return '';
      if(days===0)return 'Today';
      if(days<=7)return ago(days,'day');
      if(days<=30)return ago(Math.floor(days/7),'week');
      if(days<365)return ago(Math.min(12,Math.floor(days/30)),'month');
      return (days/365.2425).toFixed(1)+' years ago';
    }
    function refreshDayRecency(){
      const today=realToday();
      for(const label of dayEntityList.querySelectorAll('.board-day-age')){
        const day=label.dataset.date;
        const relative=label.dataset.kind;
        const exact=Number(label.dataset.epoch??NaN);
        const ago=Date.now()-exact;
        const days=Math.round((Date.parse(today)-Date.parse(day))/86400000);
        if(relative==='Scheduled'||relative==='Forecast'){label.textContent=relative+(day?' · '+pretty(day):'');continue;}
        if(Number.isFinite(exact)&&ago>=0&&ago<86400000){
          label.textContent=ago<60000?'Just now':ago<3600000?Math.floor(ago/60000)+'m ago':Math.floor(ago/3600000)+'h ago';
        }else if(!day){label.textContent='Date unavailable';}
        else{label.textContent=relativeBoardAge(days);}
        label.previousSibling.textContent=label.textContent?' · ':'';
      }
    }
    function appendDayHeadline(line,entry){
      const summary=el('div',null,'board-day-headline');
      const record=entry.record;
      if(record?.id==='house-passed'&&record.rollCall){
        const vote=record.rollCall,parties=vote.byParty;
        const total=key=>Object.values(parties).reduce((n,row)=>n+row[key],0);
        summary.append(el('strong','The House passed H.R. 8800. '),
          voteRosterButton(record,'yes',total('yes')+' Yes'), ' · ',voteRosterButton(record,'no',total('no')+' No'), ' · ',
          voteRosterButton(record,'notVoting',total('notVoting')+' did not vote'), '. ',
          'Yes: '+parties.Republican.yes+' Republicans, '+parties.Democratic.yes+' Democrats, '+parties.Independent.yes+' independent. ',
          link('See how your representative voted ↗',vote.source));
        const stakes=el('p',null,'board-day-reason');
        stakes.append(link('§219',data.terms.sec219.url),
          ' would have the Pentagon expand joint military technology work with Israel and identify technology for possible use in U.S. military systems. This was a vote on the whole bill, not on §219 alone.');
        const question=el('p',null,'board-day-reason');
        question.append(el('strong','Ask your representative: '),'Did you support keeping §219 in the bill, and why?');
        line.append(summary,stakes,question);
        return;
      }
      const citedOnly=entry.id==='piece:sec618'&&!record;
      const multi=record?.id==='senate-6574'||citedOnly||record?.id==='iran-funding-draft'||record?.id==='removal-letter';
      const credit=record?.id==='iran-funding-draft'?'duckworth':
        citedOnly||record?.id==='removal-letter'?'vanhollen':record?.authorEntity;
      const kinds={
        'senate-6574':['submitted','S.Amdt. 6574 to the Senate defense bill (S. 4784), including §618 on U.S.–Israel intelligence sharing',0],
        'senate-6691':['submitted','S.Amdt. 6691 to the Senate defense bill (S. 4784), including §618 on U.S.–Israel intelligence sharing',0],
        'iran-funding-draft':['proposed','a draft amendment to cut off Iran war funding',0],
        'intel-bill':['reported','the Senate intelligence bill (S. 4615), including its intelligence-sharing provision',0],
        'senate-bill':['reported','the Senate defense bill (S. 4784)',0],
        'house-draft':['reported','the House defense bill (H.R. 8800)',0],
        'luna-edits':['sponsored','two amendments to the House defense bill',1],
        'luna-submitted-1393':['submitted','amendment 1393 on annual reporting in §219',0],
        'luna-submitted-1394':['submitted','amendment 1394 on integration wording in §219',0],
        'luna-floor-319':['sponsored','amendment 1393 (House report item 319) on annual reporting, which the House adopted in a group',0],
        'luna-floor-320':['sponsored','amendment 1394 (House report item 320) on integration wording, which the House adopted in a group',0],
        'house-passed':['passed','the House defense bill',1],
        'senate-received-house':['recorded','delivery of the House-passed defense bill to the Senate',0],
        'removal-letter':['sent','a letter asking leaders to remove three provisions',1],
        'senate-procedure':['filed','a motion on temporary funding',0],
        'iran-draft-added-to-board':['added','the Iran war funding draft amendment to the board']
      };
      let actor=record?.actor??null,verb='documented',output=entry.headline.trim(),sourceIndex,tail='',datePrefix='';
      if(kinds[record?.id])[verb,output,sourceIndex]=kinds[record.id];
      if(record?.id==='senate-received-house')actor='Congressional Record';
      if(citedOnly){verb='sent';output='a letter asking negotiators to keep §618’s proposed U.S.–Israel intelligence-sharing rules out of the final defense bill (NDAA: H.R. 8800 and S. 4784)';}
      if(['senate-6574','senate-6691'].includes(record?.id))tail=' Adoption not verified.';
        if(record?.ukraineBadge?.verb){
        ({verb,output}=record.ukraineBadge);sourceIndex=0;
      }
      const upcoming=entry.status==='Scheduled'||entry.status==='Forecast';
      if(entry.status==='Scheduled'){
        actor=record?.actor??'U.S. Senate';verb='scheduled';
        output=record?.boardMarker?.icon==='scheduled-vote'?'a vote on ending debate on accepting the House H.R. 1520 text':
          record?.boardMarker?.code?'a committee meeting on '+record.boardMarker.code:
          'a vote on whether to limit debate on taking up H.R. 2913';
        datePrefix='for ';tail=' This is not a vote to pass the bill.';
      }else if(entry.status==='Forecast'){
        actor='Flock Congress';verb='forecasts';datePrefix='for ';
      }
      const named=credit&&data.people[credit]&&!upcoming;
      const institution=credit&&data.terms[credit]&&actor&&actor===record?.actor;
      if(named||institution){
        const who=named?btn(personLabel(credit),'person',credit,'term'):btn(actor,'event','lex-'+credit,'term');
        who.addEventListener('click',()=>setBoardPanel(null));
        summary.append(who);
        if(named&&multi)summary.append(' et al.');
      }else{
        summary.append(actor??'Flock Congress');
        if(!actor){verb='tracks';tail=' Public source not verified.';}
      }
      const sourceRecord=record??(entry.status==='Scheduled'?byId.get(scheduledUkraine):null);
      const documentUrl=record?.id==='removal-letter'?data.letterRequests[record.id].source:citedOnly?data.terms.sec618.url:
        entry.status==='Scheduled'?sourceRecord?.sources?.[0]?.[1]:
        sourceRecord?.sources?.[sourceIndex??0]?.[1];
      const headlineLink=documentUrl?link(output,documentUrl):document.createTextNode(output);
      if(documentUrl)headlineLink.className='board-day-source';
      summary.append(' '+verb+' ',headlineLink);
      const date=el('time',null,'board-day-absolute');
      if(entry.date){
        const [year]=entry.date.split('-');
        date.dateTime=entry.date;
        date.textContent=boardAbsoluteDate(entry.date,realToday())+
          (entry.status==='Scheduled'&&record?.timeEastern?' at '+record.timeEastern+' ET':'');
        date.title=pretty(entry.date)+', '+year+' Eastern';
      }else date.textContent='(date not verified)';
      if(upcoming){
        summary.append(' '+datePrefix,date,'.',tail);
      }else{
        summary.append(/[.!?]$/.test(output)?'':'.',tail);
        if(citedOnly){
          const match=link('The July amendment to S. 4784',byId.get('senate-6574').sources[0][1]);
          match.className='board-day-source';
          summary.append(' ',match,' contains matching §618 language. The letter doesn’t say which version it used.');
        }
        summary.append(' ',date);
      }
      if(entry.status==='Scheduled'&&sourceRecord?.id===scheduledUkraine){
        const billTitle=link('An Act To authorize support for Ukraine, and for other purposes.',
          'https://www.govinfo.gov/content/pkg/BILLS-119hr2913pcs/html/BILLS-119hr2913pcs.htm');
        billTitle.className='board-day-source';
        summary.append(' Full bill title: ',billTitle);
      }
      if(!upcoming&&entry.date){
        const age=el('time',null,'board-day-age'),exact=recordedTime(record);
        age.dataset.date=entry.date;
        age.dataset.kind=entry.status;
        if(Number.isFinite(exact)&&record.date===entry.date)age.dataset.epoch=String(exact);
        age.dateTime=age.dataset.epoch?new Date(exact).toISOString():entry.date;
        age.title=date.title+(record?.timeEastern&&age.dataset.epoch?' · '+record.timeEastern:'');
        summary.append(' · ',age);
      }
      line.append(summary);
      const activityWhy=record?.activityWhy??record?.why;
      if(activityWhy&&!upcoming){
        const context=rich(el('p',null,'board-day-reason'),activityWhy);
        context.prepend(el('strong','Why it matters: '));
        line.append(context);
      }
    }
    function activitiesOnDay(day){
      const activities=new Map();
      for(const index of historyByDay.get(day)??[]){
        for(const id of stops[index].records){
          const record=byId.get(id);
          // Internal board updates are not actions by lawmakers.
          if(id==='iran-draft-added-to-board'||!recordInScope(record)||hiddenBillKeys.has(record.boardMarker?.billKey??record.lane))continue;
          activities.set(id,{record,index});
        }
      }
      return activities;
    }
    function refreshTimelineActivityCounts(){
      for(const [day,badge] of dayCountBadges){
        const count=activitiesOnDay(day).size;
        const date=eventDate(stops[historyByDay.get(day)[0]]),notices=noticesOn(date);
        badge.textContent=count+notices;badge.hidden=!(count+notices);
        tickButtons.get(day).setAttribute('aria-label','Jump to '+dates.format(new Date(date+'T00:00:00Z'))+
          (count?', '+count+' new '+(count===1?'activity':'activities'):'')+(notices?', '+noticeTally(notices):''));
      }
      for(const {day,tick,badge,index,label} of projectedCountBadges.values()){
        if(tick.hidden){badge.hidden=true;continue;}
        const scheduled=stops[index].prediction.scheduled;
        const active=stops[selected].prediction&&offsets[selected]===day&&!!stops[selected].prediction.scheduled===!!scheduled;
        const scheduledStops=scheduled?inScopeScheduled(day):[];
        const prediction=stops[active?selected:scheduled?scheduledStops[0]??index:inScopeForecast(day)??index].prediction;
        const count=scheduled?scheduledStops.length:forecastPiecesFor(prediction)
          .filter(marker=>!hiddenBillKeys.has(forecastBillColor(marker))).length;
        const notices=scheduled&&(!tickButtons.has(day)||tickButtons.get(day).hidden)?noticesOn(eventDate(stops[index])):0;
        badge.textContent=count+notices;badge.hidden=!(count+notices);
        tagActs(tick,activeScope(scheduled?scheduledStops.flatMap(i=>predictionActs(stops[i].prediction)):predictionActs(prediction)));
        const scopedLabel=scheduled?label:label.replace(/, \d+ scenarios$/,'')+(inScopeForecasts(day).length>1?', '+inScopeForecasts(day).length+' scenarios':'');
        tick.setAttribute('aria-label',scopedLabel+(count?', '+activityTally(count,prediction.scheduled?'scheduled':'forecast'):'')+(notices?', '+noticeTally(notices):''));
      }
      layoutTicks();
    }
    function activityTally(count,kind){
      return count+' '+kind+' '+(count===1?'activity':'activities');
    }
    function documentBadge(record,tag='button',scheduled=false){
      const {label,code,codeOnly}=record.boardMarker;
      const icon=record.textSources?.length?'frankenstein':record.boardMarker.icon;
      const style=codeOnly?'replay-icon replay-chip replay-published-bill replay-stable-measure':
        'replay-icon replay-ukraine-action replay-coded-document';
      const badge=tagActs(tag==='button'?btn(null,'event',record.id,style):el(tag,null,style),actsForRecord(record));
      if(codeOnly)codedIcon(badge,icon,code,'bill-code');
      else badge.append(iconFace(icon),el('span',code,'ukraine-badge-code'),el('span',label,'ukraine-badge-label'));
      window.FlockCustody.flagConduct(badge,record);
      if(record.boardMarker.omission){
        badge.classList.add('replay-text-omission');
        const text=badge.querySelector('.ukraine-badge-code');
        const strike=el('s','§219');
        text.replaceChildren(document.createTextNode(code.replace(/§219$/,'')),strike);
      }
      if(record.boardMarker.width)badge.style.width=record.boardMarker.width+'px';
      if(scheduled)badge.firstElementChild.title=icon==='scheduled-vote'?iconDefinitions['scheduled-vote']:
        'Scheduled committee meeting: The committee plans to meet. This is not a floor vote.';
      badge.dataset.documentCode=code;
      if(record.textSources?.length)badge.dataset.textSourceRecord=record.id;
      const billKey=record.boardMarker.billKey??(record.lane==='organ'?'organ':null);
      if(billKey)badge.dataset.billColor=billKey;
      badge.title=(scheduled?'Scheduled · ':'')+record.title;
      badge.setAttribute('aria-label',badge.title);
      if(tag==='button'){
        badge.setAttribute('aria-haspopup','dialog');
        flagWatchReason(badge,record.watchReason);
      }
      return badge;
    }
    function publishedVersionIcon(version){
      return byId.get(version.textRecord??version.record)?.boardMarker?.icon==='frankenstein'||byId.get(version.textRecord??version.record)?.textSources?.length?'frankenstein':'draft';
    }
    function archivedActivity(record,index){
      const stop=stops[index],meta=data.replayEvidence[record.id],piece=meta?.pieces?.find(pieceInScope);
      const version=Object.values(stop.chipStatus??{}).find(version=>version.record===record.id);
      let element;
      if(record.ukraineBadge||record.stageBadge)element=ukraineActionBadge(record,'span');
      else if(record.boardMarker?.code)element=documentBadge(record,'span');
      else if(version&&meta?.icon!=='vote'){
        element=color(el('span',null,'replay-chip replay-published-bill'),record.lane);
        codedIcon(element,publishedVersionIcon(version),window.FlockCustody.sourceBillLabel(data,version.label),'bill-code');
      }else if(piece)element=eventIcon(record,meta.icon,piece,meta.actorLabel);
      else{
        element=tagActs(el('span',null,'replay-icon'),actsForRecord(record));
        const kind=meta?.icon??record.boardMarker?.icon??'draft';
        const bill=eventBillScopes[record.id];
        if(kind==='vote'&&bill){
          element.classList.add('replay-vote-bill');
          codedIcon(element,'vote',data.terms[bill].name,'vote-bill-code');
        }else element.append(iconFace(kind));
      }
      window.FlockCustody.flagConduct(element,record);
      return {id:'archive:'+record.id,index,mark:{element,x:0,y:0},title:record.title,
        status:'New this day',group:'From another replay step on this day',date:record.date,
        headline:stripMarkup(record.title),record};
    }
    function custodyDayGroups(){
      const groups=new Map();
      for(const badge of custody.badgesOnDay(dayPickerDate)){
        const {record}=badge;
        if(!groups.has(record.id))groups.set(record.id,[]);
        groups.get(record.id).push({...badge,group:'Custody board',date:dayPickerDate,
          status:record.scheduled?'Scheduled':'New this day',headline:stripMarkup(record.title)});
      }
      return groups;
    }
    function legacyDayGroups(forecastOnly){
      const groups=new Map();
      for(const [id,mark] of currentMarks){
        if(mark.motionOnly)continue;
        const element=mark.element,key=element.dataset.billColor;
        element.dataset.boardMarkId=id;
        element.classList.remove('board-on-selected-date');
        if(element.hidden||hiddenBillKeys.has(key))continue;
        const bill=data.billColors[key],isForecast=element.classList.contains('replay-forecast-piece');
        if(forecastOnly&&!isForecast)continue;
        const group=element.dataset.documentCode??(element.dataset.letterPart?'Signed letter to defense bill negotiators':id==='piece:sec618'?'Signed letter to defense bill negotiators':bill?bill.act+' › '+bill.label:key===packageForecast.color?
          packageForecast.bill+' › '+packageForecast.originalTitle:key==='proposal'?
          'Signed letter › Exact amendment not specified':isForecast?'Forecast › No bill number confirmed':'No bill attached');
        const section=element.dataset.piece??(id.startsWith('event:')?id.split(':')[2]:null);
        const part=data.replayPieces[section];
        const record=byId.get(mark.state)??byId.get(pieces.get(section)?.record);
        const title=element.dataset.letterPart??(isForecast?(element.textContent.trim()&&key!==packageForecast.color?
          element.textContent.trim():key===packageForecast.color?
          (element.classList.contains('replay-package-scheduled')?'Scheduled procedural vote':
            stops[boardIndex].prediction?.menuLabel==='Funding only'?'a temporary funding extension without the defense bill':
            'a package combining temporary funding and the defense bill'):element.title):
          id.startsWith('bill:')?'Bill · '+(positions.get(key)?.version??''):
          id.startsWith('piece:')?part.label+' · '+part.title:
          (part?part.label+' › ':'')+(record?.boardMarker?.label??record?.title??element.title));
        const date=isForecast&&!record?.scheduled?dayPickerDate:record?.date??dayMarkerDates.get(id)??'';
        if(!title||date!==dayPickerDate)continue;
        const status=isForecast?(element.classList.contains('replay-package-scheduled')?'Scheduled':'Forecast'):
          'New this day';
        element.classList.toggle('board-on-selected-date',status==='New this day');
        const headline=status==='Scheduled'?(record?.title??byId.get(scheduledUkraine)?.title??title):
          status==='Forecast'?title:(record?.title??(id.startsWith('piece:')?part?.title:null)??title);
        const activity=isForecast?'prediction:'+id:record?.id??id;
        if(!groups.has(activity))groups.set(activity,[]);
        groups.get(activity).push({id,mark,title,status,group,date,headline:stripMarkup(headline),record});
      }
      const day=time(dayPickerDate)-start;
      if(!forecastOnly)for(const [id,{record,index}] of activitiesOnDay(day)){
        if(!groups.has(id))groups.set(id,[archivedActivity(record,index)]);
      }
      return groups;
    }
    function syncDayEntities(){
      refreshBadgeSearch();
      dayEntities.clear();
      const custodyView=flowScroll.hidden;
      const forecastOnly=stops[boardIndex].prediction&&!stops[boardIndex].prediction.scheduled;
      const groups=custodyView?custodyDayGroups():legacyDayGroups(forecastOnly);
      refreshTimelineActivityCounts();
      dayEntityList.replaceChildren(dayEntityHeader);
      // A hypothetical package is not the chamber's daily activity.
      const deadlines=forecastOnly?[]:deadlinesOn(dayPickerDate);
      const chambers=forecastOnly?[]:chambersOn(dayPickerDate);
      for(const record of deadlines){
        const line=el('div',null,'board-day-headline');
        line.dataset.activityDeadline=record.date;
        let when;
        if(record.at){
          const scheduled=new Intl.DateTimeFormat('en-US',{hour:'numeric',minute:'2-digit',timeZone:'America/New_York'}).format(new Date(record.at));
          when=el('time','Scheduled for '+scheduled+' ET');
          when.dateTime=record.at;
        }else when=el('span',record.when??'Time not announced');
        const source=el('a',record.sourceLabel??'Senate floor schedule','board-day-source');
        Object.assign(source,{href:record.source,target:'_blank',rel:'noopener noreferrer'});
        line.append(el('strong',record.title),' · ',when,
          el('div',record.detail),source);
        dayEntityList.append(line);
      }
      // Notices contribute to the counters without adding board badges or rail marks.
      if(chambers.length){
        const returnFormat=new Intl.DateTimeFormat('en-US',{
          weekday:'short',month:'short',day:'numeric',hour:'numeric',minute:'2-digit',timeZone:'America/New_York'
        });
        for(const notice of chambers){
          const end=Date.parse(notice.scheduledReturn);
          const row=el('div',null,'board-day-headline');
          row.dataset.chamberNotice=notice.chamber;
          const until=el('time','scheduled to return '+returnFormat.format(end)+' ET');
          until.dateTime=notice.scheduledReturn;
          const source=el('a','Official schedule','board-day-source');
          Object.assign(source,{href:notice.source,target:'_blank',rel:'noopener noreferrer'});
          row.append(el('strong',notice.chamber+' '+notice.status),' · ',until,' · ',source);
          if(notice.detail)row.append(el('div',notice.detail));
          dayEntityList.append(row);
        }
      }
      // Each record is one activity even when the map shows several related badges.
      const count=groups.size;
      dayEntitySummary.firstElementChild.textContent=forecastOnly?'Forecast':'New activity on this day';
      dayActivityCount.dataset.kind=forecastOnly?'forecast':'recorded';
      tagActs(dayActivityCount,forecastOnly?activeScope(predictionActs(stops[boardIndex].prediction)):[]);
      const noticeCount=deadlines.length+chambers.length;
      dayActivityCount.textContent=count+noticeCount;
      dayActivityCount.hidden=!(count+noticeCount);
      const hasAttention=!forecastOnly&&[...groups.values()].some(row=>row.some(entry=>entry.record?.custodyAttention));
      document.getElementById('replay-day-alert').hidden=!hasAttention;
      const activityLabel=forecastOnly?activityTally(count,'forecast')+' on the selected day; not recorded activity':
        'New activity: '+count+(count===1?' event':' events')+' on the selected day';
      dayEntitySummary.setAttribute('aria-label',activityLabel+(noticeCount?'; '+noticeTally(noticeCount):'')+(hasAttention?'; time-sensitive public statement':''));
      if(!count&&!noticeCount)dayEntityList.append(el('small',custodyView?'No new badges at this replay stop.':'No new activity on this date.'));
      // One headline and count per record. Each newly appearing mark remains independently navigable.
      const rows=[...groups].sort(([,a],[,b])=>(evidenceOrder.get(a[0].record?.id)??Infinity)-
        (evidenceOrder.get(b[0].record?.id)??Infinity));
      for(const [activity,row] of rows){
        row.sort((a,b)=>a.mark.y-b.mark.y||a.mark.x-b.mark.x);
        const line=el('div',null,'board-day-chain-row'),badges=el('div',null,'board-day-chain-badges');
        line.dataset.activity=activity;
        line.append(badges);
        const rowActs=activeScope(row.flatMap(entry=>entry.act?[entry.act]:custodyView?actsForRecord(entry.record):scopeOf(entry.mark.element)));
        const combined=row.find(entry=>combinedMemorial(entry.record));
        if(rowActs.length||combined){
          badges.dataset.floatingAct='';
          const tags=recordActPills(rowActs,combined?.record);
          tags.classList.add('board-day-act-float');
          badges.append(tags);
        }
        dayEntityList.append(line);
        const main=row.find(entry=>entry.id==='piece:sec618')??row.find(entry=>entry.id.startsWith('bill:'))??row[0];
        for(const entry of row){
          const badge=el('button',null,'board-day-badge');
          badge.type='button';
          badge.dataset.entity=entry.id;
          badge.dataset.appearance=entry.status==='New this day'?'new':entry.status.toLowerCase();
          if(entry===main)badge.dataset.headlineTarget='true';
          const locationLabel=(entry.mark.element.dataset.handoffEdge||entry.mark.element.dataset.edgeDock)?' · On a connector':
            entry.mark.element.dataset.trainEvent?' · On the bill trail':'';
          const rankHint=entry.mark.element.dataset.watchRank?' · Section priority '+entry.mark.element.dataset.watchRank:'';
          badge.setAttribute('aria-label',entry.group+' · '+entry.title+locationLabel+' · '+entry.status+rankHint+(entry.record?.custodyAttention?' · '+entry.record.custodyAttention:''));
          badge.setAttribute('aria-controls',custodyView?'custody-scroll':'flow-scroll');
          badge.title=data.replayPieces[entry.mark.element.dataset.piece]?.watchReason??entry.title;
          // Use the original board badge's children, colors, and classes. The wrapper only jumps.
          const source=entry.mark.element;
          const face=el('span',null,source.className);
          face.classList.remove('replay-in-flight','replay-static-change','board-day-highlight','board-on-selected-date');
          face.classList.add('board-day-face');
          if(custodyView){
            const style=getComputedStyle(source);
            for(const property of ['background-color','color','border-color','border-style','border-width','border-radius'])
              face.style.setProperty(property,style.getPropertyValue(property));
            // The map compensates all strokes for zoom. The menu is unscaled:
            // preserve the stroke style and color, not the zoom-inflated width.
            face.style.borderWidth=Math.min(2,parseFloat(style.borderTopWidth))+'px';
          }
          if((source.classList.contains('replay-amendment-section')||source.dataset.clotureScope)&&source.style.width)
            face.style.width=source.style.width;
          if(source.dataset.clotureScope)face.dataset.clotureScope=source.dataset.clotureScope;
          for(const key of ['billColor','actColor','actScope','edgeDock','packageNode'])
            if(source.dataset[key])face.dataset[key]=source.dataset[key];
          face.setAttribute('aria-hidden','true');
          face.append(...[...source.childNodes].map(node=>node.cloneNode(true)));
          for(const control of face.querySelectorAll('button')){
            const copy=el('span',null,control.className);
            if(control.dataset.letterBill)copy.dataset.letterBill=control.dataset.letterBill;
            if(control.dataset.actColor)tagActs(copy,scopeOf(control));
            copy.append(...control.childNodes);
            control.replaceWith(copy);
          }
          badge.append(face);
          badges.insertBefore(badge,badges.querySelector('.board-day-act-float'));
          dayEntities.set(entry.id,entry);
        }
        appendDayHeadline(line,main);
      }
      refreshDayRecency();
    }
    dayEntityList.addEventListener('click',event=>{
      if(event.target.closest('.vote-roster-link'))setBoardPanel(null);
      const entry=dayEntities.get(event.target.closest('button')?.dataset.entity);
      if(!entry)return;
      if(entry.id.startsWith('custody:')){
        if(custody.focusBadge(entry.mark.element,()=>{setBoardPanel(null);hideOffscreenActivity();},true,true,narrowBoard.matches))
          dayEntityStatus.textContent='Showing '+entry.title;
        return;
      }
      if(entry.index===undefined){centerBoardBadge(entry.mark,entry.title);return;}
      // This badge belongs to another step on the same day. Do not jump to another date.
      show(entry.index,false);
      const mark=currentMarks.get('event:'+entry.record.id)??[...currentMarks.values()].find(mark=>(mark.state===entry.record.id||mark.cause===entry.record.id)&&
        mark.element.tagName==='BUTTON'&&!mark.element.hidden);
      if(mark)centerBoardBadge(mark,entry.title,true);
      else{
        // Text links remain available for archival records without a drawable mark.
        setBoardPanel(null);
        navigate(entry.record.id);
      }
    });
    function centerBoardBadge(mark,title,focusTarget=false){
      setBadgesHidden(false);
      cancelDayFocus();
      setBoardPanel(null);
      const movingElement=(mark.motionParent??mark).element;
      movingElement.getAnimations().forEach(animation=>animation.cancel());
      movingElement.classList.remove('replay-in-flight');
      (focusTarget?mark.element:dayEntitySummary).focus({preventScroll:true});
      dayHighlight=mark.element;
      dayHighlight.classList.add('board-day-highlight');
      dayEntityStatus.textContent='Centered on '+title;
      const from=scale;
      // A badge jump should be legible, but must not zoom out if the reader is already closer.
      const to=Math.max(from,narrowBoard.matches?.72:.9);
      const start=performance.now(),duration=reducedMotion.matches?0:360;
      const vw=flowScroll.clientWidth,vh=flowScroll.clientHeight;
      const fromX=(flowScroll.scrollLeft+vw/2-boardPadX)/from,fromY=(flowScroll.scrollTop+vh/2-boardPadY)/from;
      const boardRect=flow.getBoundingClientRect(),badgeRect=mark.element.getBoundingClientRect();
      const toX=(badgeRect.left+badgeRect.width/2-boardRect.left)/from;
      const toY=(badgeRect.top+badgeRect.height/2-boardRect.top)/from;
      const pageStart=window.scrollY;
      const draw=now=>{
        const t=duration?Math.min(1,Math.max(0,(now-start)/duration)):1;
        const ease=1-Math.pow(1-t,3);
        const next=from+(to-from)*ease;
        zoom(next,false);
        // Ease page scrolling along with graph motion instead of jumping to the canvas.
        const viewport=window.visualViewport;
        const beforePage=flowScroll.getBoundingClientRect();
        const pageGoal=Math.max(0,window.scrollY+beforePage.top-(viewport?.offsetTop??0)-
          Math.max(0,((viewport?.height??innerHeight)-beforePage.height)/2));
        window.scrollTo({top:pageStart+(pageGoal-pageStart)*ease,left:window.scrollX,behavior:'instant'});
        const frame=flowScroll.getBoundingClientRect();
        const top=viewport?.offsetTop??0,bottom=top+(viewport?.height??innerHeight);
        const visibleTop=Math.max(frame.top,top),visibleBottom=Math.min(frame.bottom,bottom);
        const anchorY=visibleBottom>visibleTop?(visibleTop+visibleBottom)/2-frame.top:flowScroll.clientHeight/2;
        // Re-measure on the last frame: remapped badges can change size as they zoom.
        const landed=mark.element.getBoundingClientRect();
        flowScroll.scrollTo({
          left:t===1?flowScroll.scrollLeft+landed.left+landed.width/2-frame.left-flowScroll.clientLeft-flowScroll.clientWidth/2:
            (fromX+(toX-fromX)*ease)*next+boardPadX-flowScroll.clientWidth/2,
          top:t===1?flowScroll.scrollTop+landed.top+landed.height/2-frame.top-anchorY:
            (fromY+(toY-fromY)*ease)*next+boardPadY-anchorY,
          behavior:'instant'
        });
        dayFocusFrame=t<1?requestAnimationFrame(draw):0;
      };
      if(duration)dayFocusFrame=requestAnimationFrame(draw);
      else draw(start);
    }
    for(const control of [minus,plus,fit])control.addEventListener('click',cancelDayFocus);
    flowScroll.addEventListener('pointerdown',cancelDayFocus);
    flowScroll.addEventListener('wheel',cancelDayFocus,{passive:true});
    function addWatchFlag(badge){
      const flag=el('span','👀','bill-watch-flag');
      flag.setAttribute('aria-hidden','true');
      badge.append(flag);
    }
    function flagWatchReason(badge,reason){
      if(!reason)return;
      addWatchFlag(badge);
      const label=badge.getAttribute('aria-label')??badge.title;
      badge.title=(badge.title?badge.title+' · ':'')+reason;
      badge.setAttribute('aria-label',label+' · On the watch list');
    }
    function addBillKey(key,label,act,caption,projected=false){
      const group=el('span',null,'board-key-bill');
      const check=el('input',null,'board-key-filter');
      check.type='checkbox';check.checked=true;
      check.setAttribute('aria-label','Show '+label+' on the board');
      check.addEventListener('change',()=>{
        if(check.checked)hiddenBillKeys.delete(key);
        else hiddenBillKeys.add(key);
        updateBillFilters();
      });
      const item=color(el('button',null,'board-key-label'+(projected?' board-key-projected':'')),key,key==='proposal'?actsForPiece('sec618'):actsForBill(key));
      item.type='button';
      item.append(el('small',act,'board-key-act'),el('span',label));
      const title=captions[act]?captions[act]+': '+caption:caption;
      item.setAttribute('aria-label','Find '+label+' on the board');
      item.addEventListener('click',()=>{
        const target=billKeyMark(key);
        if(!target)return;
        if(hiddenBillKeys.delete(key))updateBillFilters();
        centerBoardBadge(target,label,true);
      });
      group.append(check,item);
      group.hidden=true;billKeyLabels.set(key,{group,item,check,title});
    }
    // Move the actual controls so keyboard order matches the narrow visual layout.
    const narrowBoard=matchMedia('(max-width:760px)');
    const tools=document.querySelector('.board-tools');
    const mobileEvents=el('div',null,'board-mobile-events');
    const zoomTools=tools.querySelector('.board-zoom');
    const strip=tools.parentElement;
    const actControl=document.getElementById('act-filter');
    const actHome=actControl.parentElement;
    const replayClock=actHome.querySelector('.replay-clock');
    const dateArrows=choice.querySelector('.replay-arrows');
    const mobilePicker=mobileDate.parentElement;
    const calendar=document.querySelector('.replay-controls');
    const viewport=document.querySelector('.flow-viewport');
    const calendarHome=document.createComment('desktop calendar');
    calendar.before(calendarHome);
    const accessoryHome=document.createComment('desktop badge control');
    badgeVisibility.before(accessoryHome);
    const mobileLegend=el('details',null,'board-mobile-legend');
    const legendButton=el('summary','ℒ');
    legendButton.setAttribute('aria-label','Board legend and options');
    const legendPanel=el('div',null,'board-mobile-legend-panel');
    const accessoryControls=el('div',null,'board-mobile-legend-options');
    const legendClose=el('button','×','board-mobile-legend-close');
    legendClose.type='button';
    legendClose.setAttribute('aria-label','Close board legend');
    const closeLegend=()=>{mobileLegend.open=false;legendButton.focus();};
    legendClose.addEventListener('click',closeLegend);
    const legendHeader=el('div',null,'board-mobile-legend-header');
    legendHeader.append(legendClose,accessoryControls);
    legendPanel.append(legendHeader,mobileEvents);
    const legendTray=el('div',null,'board-mobile-legend-tray');
    legendTray.append(legendPanel);
    mobileLegend.append(legendButton,legendTray);
    mobileLegend.addEventListener('keydown',e=>{
      if(e.key!=='Escape'||!mobileLegend.open)return;
      closeLegend();e.stopPropagation();
    });
    const badgeSearch=el('section',null,'board-badge-search');
    const searchToggle=el('button',null,'board-badge-search-toggle');
    searchToggle.type='button';
    searchToggle.setAttribute('aria-label','Find a board badge');
    searchToggle.setAttribute('aria-expanded','false');
    searchToggle.setAttribute('aria-controls','board-badge-search-panel');
    const searchIcon=document.createElementNS('http://www.w3.org/2000/svg','svg');
    searchIcon.setAttribute('viewBox','0 0 24 24');
    searchIcon.setAttribute('aria-hidden','true');
    const searchLens=document.createElementNS(searchIcon.namespaceURI,'path');
    searchLens.setAttribute('d','M16 10a6 6 0 1 1-12 0 6 6 0 0 1 12 0zm-1.5 4.5L21 21');
    searchIcon.append(searchLens);
    searchToggle.append(searchIcon);
    const searchPanel=el('div',null,'board-badge-search-panel');
    searchPanel.id='board-badge-search-panel';
    searchPanel.hidden=true;
    const searchHeader=el('div',null,'board-badge-search-header');
    const searchInput=el('input');
    searchInput.type='search';
    searchInput.placeholder='Search latest bill text';
    searchInput.autocomplete='off';
    searchInput.setAttribute('aria-label','Search latest bill text');
    searchInput.setAttribute('role','combobox');
    searchInput.setAttribute('aria-autocomplete','list');
    searchInput.setAttribute('aria-expanded','false');
    searchInput.setAttribute('aria-controls','board-badge-results');
    const searchClose=el('button','×');
    searchClose.type='button';
    searchClose.setAttribute('aria-label','Close badge search');
    const searchHelp=el('p','','board-badge-search-help');
    searchHelp.setAttribute('role','status');
    const searchResults=el('ul');
    searchResults.id='board-badge-results';
    searchResults.setAttribute('role','listbox');
    searchResults.setAttribute('aria-label','Matching badges');
    searchHeader.append(searchClose,searchInput);
    searchPanel.append(searchHeader,searchHelp,searchResults);
    badgeSearch.append(searchToggle,searchPanel);
    viewport.append(badgeSearch);
    const boardNote=viewport.querySelector('.custody-note');
    if(boardNote)new ResizeObserver(()=>{
      badgeSearch.style.setProperty('--badge-search-note-height',boardNote.offsetHeight+'px');
    }).observe(boardNote);
    let searchChoices=[],searchIndex=-1;
    function fitBadgeSearchToKeyboard(){
      const visual=window.visualViewport;
      // The board can shrink far below one result row. The tray is outside
      // the scrollable board; size it against the visible screen instead.
      if(!visual||!narrowBoard.matches||searchPanel.hidden||visual.scale!==1||
         document.documentElement.clientHeight-visual.height<110){
        searchPanel.style.removeProperty('--badge-search-shift');
        searchPanel.style.removeProperty('--badge-search-room');
        return;
      }
      const top=visual.offsetTop,bottom=top+visual.height;
      const origin=badgeSearch.getBoundingClientRect().top;
      const height=Math.max(112,Math.min(280,Math.floor(visual.height-16)));
      const visibleOrigin=Math.max(top+8,Math.min(origin,bottom-8-height));
      searchPanel.style.setProperty('--badge-search-room',height+'px');
      searchPanel.style.setProperty('--badge-search-shift',(visibleOrigin-origin)+'px');
    }
    for(const event of ['resize','scroll'])
      window.visualViewport?.addEventListener(event,fitBadgeSearchToKeyboard);

    const badgesInFrame=()=>flowScroll.hidden?custody.searchableBadges():
      flow.classList.contains('board-badges-hidden')?[]:[...currentMarks.values()].flatMap(mark=>{
        const {element}=mark;
        if(!element.dataset.publishedRecord||mark.motionOnly||element.tagName!=='BUTTON'||element.hidden||!element.getClientRects().length||
           element.classList.contains('bill-filtered'))return [];
        const title=stripMarkup(element.getAttribute('aria-label')||element.innerText.trim()||element.title);
        const record=byId.get(element.dataset.publishedRecord);
        const measure=data.billColors[element.dataset.billColor]?.label;
        return title&&measure?[{element,mark,title,record,measure,acts:activeScope(scopeOf(element)),details:[
          element.matches('.replay-package-scheduled')?'Scheduled':
            element.matches('.replay-forecast-piece')?'Forecast':null,
          flowById.get(mark.node)?.title,element.dataset.documentCode,record?.date]}]:[];
      });
    const normalizedMeasure=text=>text.toLowerCase().replace(/[.\s]/g,'');
    const measurePattern=/^(?:hr|hres|hconres|hjres|s|sres|sconres|sjres)(\d+)$/;
    const measureKeys=measure=>{
      const key=normalizedMeasure(measure);
      const digits=key.match(measurePattern)?.[1];
      return digits?[key,digits]:[];
    };
    function highlightSearchChoice(index){
      searchIndex=index;
      for(const [i,item] of [...searchResults.children].entries())
        item.setAttribute('aria-selected',String(i===index));
      const active=searchResults.children[index];
      if(active){
        searchInput.setAttribute('aria-activedescendant',active.id);
        const itemTop=active.offsetTop;
        if(itemTop<searchResults.scrollTop)searchResults.scrollTop=itemTop;
        else if(itemTop+active.offsetHeight>searchResults.scrollTop+searchResults.clientHeight)
          searchResults.scrollTop=itemTop+active.offsetHeight-searchResults.clientHeight;
      }else searchInput.removeAttribute('aria-activedescendant');
    }
    const badgeSearchReplayOrder=new Map();
    stops.forEach((stop,index)=>stop.records.forEach(id=>badgeSearchReplayOrder.set(id,index)));
    function badgeSearchFace(element,measure){
      const face=el('span',null,'board-badge-search-face');
      face.setAttribute('aria-hidden','true');
      const color=element.closest('[data-act-color]')?.dataset.actColor??'neutral';
      face.dataset.actColor=color;
      if(element.matches('.custody-agenda-forecast,.replay-forecast-piece'))face.dataset.forecast='';
      if(element.querySelector('.custody-board-flag-face,.bill-watch-flag'))
        face.append(el('span','🇮🇱','custody-board-flag-face'));
      face.append(document.createTextNode(measure));
      return face;
    }
    function badgeSearchFullName(measure,record){
      const key=normalizedMeasure(measure);
      if(key==='s1353')return 'To extend the authority for modifications to the Second Division Memorial in the District of Columbia';
      if(key==='hr1520'&&record?.date>='2026-12-09')return measureTitles.hr1520funding[1];
      return measureTitles[key]?.[1]??measure;
    }
    const searchActNames={
      NDAA:'National Defense Authorization Act defense bill',
      IAA:'Intelligence Authorization Act intelligence bill',
      FIA:'Foreign Intelligence Accountability Act FISA surveillance bill',
      Organ:'Charlotte Woodward Organ Transplant Discrimination Prevention Act organ transplant',
      Ukraine:'Ukraine Support Act',
      Memorial:'Second Division Memorial Act Memorial bill'
    };
    const searchWords=value=>value.toLowerCase().match(/[a-z0-9]+/g)??[];
    function matchesBadgeSearch(choice,query,words){
      if(!choice.sourceBadge&&measureKeys(choice.measure).some(key=>key.startsWith(query)))return true;
      if(/^\d+$/.test(query))return false;
      const names=searchWords(choice.sourceBadge?choice.title:[badgeSearchFullName(choice.measure,choice.record),...choice.acts,
        ...choice.acts.map(act=>searchActNames[act]??'')].join(' '));
      return words.length>0&&words.every(term=>names.some(name=>name.startsWith(term)));
    }
    refreshBadgeSearch=()=>{
      if(searchPanel.hidden)return;
      const query=normalizedMeasure(searchInput.value),words=searchWords(searchInput.value);
      const ordered=words.length?badgesInFrame().filter(choice=>
        matchesBadgeSearch(choice,query,words)).sort((a,b)=>
          (b.record?.date??'').localeCompare(a.record?.date??'')||
          (badgeSearchReplayOrder.get(b.record?.id)??-1)-(badgeSearchReplayOrder.get(a.record?.id)??-1)||
          Number(b.element.hasAttribute('data-current-edition'))-Number(a.element.hasAttribute('data-current-edition'))):[];
      const seen=new Set();
      searchChoices=ordered.filter(choice=>{
        const code=choice.sourceBadge?choice.key:normalizedMeasure(choice.measure);
        if(seen.has(code))return false;
        seen.add(code);
        return true;
      });
      const options=searchChoices.map(({element,measure,record,acts,sourceBadge,title},i)=>{
        const item=el('li');
        item.id='board-badge-result-'+i;
        item.setAttribute('role','option');
        item.dataset.choice=i;
        item.dataset.searchRecord=record?.id??'';
        item.dataset.searchDate=record?.date??'';
        const badges=el('span',null,'board-badge-search-labels');
        if(acts.length||combinedMemorial(record))badges.append(recordActPills(acts,record));
        badges.append(badgeSearchFace(element,sourceBadge?title:element.matches('.custody-text-train > .bill,.replay-published-bill')?window.FlockCustody.sourceBillLabel(data,measure):measure));
        const name=el('span',null,'board-badge-search-name');
        const separator=el('span',': : ','board-badge-search-separator');
        separator.setAttribute('aria-hidden','true');
        name.append(separator,el('strong',sourceBadge?(record?.title?stripMarkup(record.title):title):badgeSearchFullName(measure,record)));
        item.append(badges,name);
        return item;
      });
      searchResults.replaceChildren(...options);
      searchResults.hidden=!options.length;
      searchInput.setAttribute('aria-expanded',String(!!options.length));
      searchHelp.hidden=!words.length;
      searchHelp.textContent=!words.length?'':!options.length?
        'No matching badges in this view.':options.length+' matching source '+(options.length===1?'text':'texts')+' on this board today';
      highlightSearchChoice(-1);
    };
    function closeBadgeSearch(returnFocus=true){
      searchPanel.hidden=true;
      searchToggle.setAttribute('aria-expanded','false');
      searchInput.setAttribute('aria-expanded','false');
      searchInput.removeAttribute('aria-activedescendant');
      searchInput.value='';
      searchResults.replaceChildren();
      searchChoices=[];
      if(returnFocus)searchToggle.focus({preventScroll:true});
    }
    function landSearchChoice(index){
      const result=searchChoices[index];
      if(!result||!badgesInFrame().some(({element})=>element===result.element)){
        refreshBadgeSearch();return;
      }
      if(result.mark){
        closeBadgeSearch(false);
        centerBoardBadge(result.mark,result.title,true);
      }else custody.focusBadge(result.element,()=>{
        closeBadgeSearch(false);
        setBoardPanel(null);
        hideOffscreenActivity();
      },true,true,false,true);
    }
    searchToggle.addEventListener('click',()=>{
      if(!searchPanel.hidden){closeBadgeSearch();return;}
      searchPanel.hidden=false;
      searchToggle.setAttribute('aria-expanded','true');
      refreshBadgeSearch();
      searchInput.focus({preventScroll:true});
      fitBadgeSearchToKeyboard();
    });
    searchClose.addEventListener('click',()=>closeBadgeSearch());
    searchInput.addEventListener('input',refreshBadgeSearch);
    searchResults.addEventListener('click',event=>landSearchChoice(event.target.closest('[data-choice]')?.dataset.choice));
    badgeSearch.addEventListener('keydown',event=>{
      if(searchPanel.hidden)return;
      if(event.key==='Escape'){
        event.preventDefault();event.stopPropagation();closeBadgeSearch();
      }else if(event.target===searchInput&&searchChoices.length){
        const count=searchChoices.length;
        if(event.key==='ArrowDown'||event.key==='ArrowUp'){
          event.preventDefault();
          highlightSearchChoice(searchIndex<0?(event.key==='ArrowDown'?0:count-1):
            (searchIndex+(event.key==='ArrowDown'?1:count-1))%count);
        }else if(event.key==='Enter'&&(searchIndex>=0||count===1)){
          event.preventDefault();landSearchChoice(Math.max(0,searchIndex));
        }
      }
    });
    const controls=[[billFilterToggle,billFilterPanel],[dayEntitySummary,dayEntityList]];
    function setBoardPanel(open){
      for(const [toggle,panel] of controls){
        toggle.setAttribute('aria-expanded',String(toggle===open));
        panel.hidden=toggle!==open;
      }
    }
    for(const [toggle] of controls)toggle.addEventListener('click',()=>
      setBoardPanel(toggle.getAttribute('aria-expanded')==='true'?null:toggle));
    for(const [close,toggle] of [[billFilterClose,billFilterToggle],[dayEntityClose,dayEntitySummary]]){
      close.addEventListener('click',()=>{
        setBoardPanel(null);
        toggle.focus();
      });
    }
    strip.addEventListener('keydown',event=>{
      const active=controls.find(([toggle])=>toggle.getAttribute('aria-expanded')==='true')?.[0];
      if(event.key!=='Escape'||!active)return;
      setBoardPanel(null);
      active.focus();
    });
    const switchboard=document.getElementById('capitol-switchboard');
    const civicToolbar=document.getElementById('board-civic-actions');
    const switchboardHome=document.createComment('desktop Capitol switchboard');
    switchboard.before(switchboardHome);
    let arrangedNarrow;
    const arrangeBoardControls=()=>{
      const narrow=narrowBoard.matches;
      if(arrangedNarrow===narrow)return;
      arrangedNarrow=narrow;
      if(narrow){
        strip.prepend(releaseLogButton,hierarchyGuide);
        hierarchyGuide.after(actControl);
        viewport.after(mobilePicker,dateArrows,calendar);
        dateArrows.insertBefore(replayClock,next);
        dayEntityPicker.prepend(dayControls);
        dayControls.prepend(flagToggle,watchToggle);
        tools.after(dayEntityPicker);
        dayEntityPicker.append(dayEntityList,dayEntityStatus);
        if(!flowScroll.hidden){flagToggle.before(billFilterToggle);dayEntityPicker.append(billFilterPanel);}
        zoomTools.append(panButton,textSourcesToggle);
        mobileEvents.append(eventLegend);
        accessoryControls.append(badgeVisibility,fogButton);
        viewport.append(mobileLegend,civicToolbar);
        switchboard.hidden=true;
        civicToolbar.hidden=false;
      }else{
        switchboardHome.after(switchboard);
        switchboard.hidden=false;
        civicToolbar.hidden=true;
        actHome.append(releaseLogButton,hierarchyGuide,actControl);
        calendarHome.after(mobilePicker,calendar);
        choice.append(replayClock,dateArrows);
        dayEntityPicker.append(dayControls,dayEntityList,dayEntityStatus);
        accessoryHome.after(badgeVisibility,panButton);
        accessoryHome.parentElement.insertBefore(textSourcesToggle,accessoryHome);
        zoomTools.append(fogButton);
        filterControls.prepend(flagToggle,watchToggle);
        if(!flowScroll.hidden){filterControls.append(billFilterToggle);billLegend.append(billFilterPanel);}
        mobileLegend.remove();
        billLegend.append(dayEntityPicker);
        legend.prepend(eventLegend);
      }
      refreshPlayButton();
      setBoardPanel(null);
    };
    narrowBoard.addEventListener('change',arrangeBoardControls);
    addEventListener('resize',arrangeBoardControls);
    new ResizeObserver(arrangeBoardControls).observe(document.documentElement);
    arrangeBoardControls();
    for(const [key,{label,act,caption}] of Object.entries(data.billColors))addBillKey(key,label,act,caption);
    addBillKey(packageForecast.color,packageForecast.bill,packageForecast.destinationAct,'Possible bill for the combined package, not confirmed',true);
    addBillKey('proposal','§618','NDAA · LETTER REFERENCE','Nov. 10 signed letter; exact Senate amendment not specified');
    for(const [key,name] of Object.entries(iconNames)){
      const item=el('span',null,'board-key-event');
      const definition={draft:'published-draft',letter:'signed-letter','public-speech':'public-speech',interview:'interview','floor-debate':'floor-debate',hearing:'hearing',amendment:'amendment',procedure:'procedure','debate-rules':'debate-rules',vote:'recorded-vote','committee-hold':'committee-hold','conduct-watch':'conduct-watch',signing:'signed-bill',law:'public-law',frankenstein:'frankenstein'}[key];
      const action=btn(null,'event','lex-'+definition,'board-key-action');
      action.setAttribute('aria-haspopup','dialog');
      action.append(iconFace(key),document.createTextNode(name));
      action.title=iconDefinitions[key]+(key==='amendment'?' Dotted border: public proposal, not formally filed.':'');
      if(legendTrack.childElementCount){
        const separator=el('span','·','board-key-separator');
        separator.setAttribute('aria-hidden','true');
        item.append(separator);
      }
      item.append(action);
      if(key==='letter'){
        const info=btn('ⓘ','event',letterInfo,'board-key-info');
        info.setAttribute('aria-label','Why can multiple envelopes open the same letter?');
        info.setAttribute('aria-haspopup','dialog');
        item.append(info);
      }
      legendTrack.append(item);
    }
    function billKeyMark(key){
      const exact=currentMarks.get(key==='proposal'?'piece:sec618':
        key===packageForecast.color?'funding:vehicle':'bill:'+key);
      if(exact&&!exact.element.hidden&&exact.element.dataset.billColor===key)return exact;
      const code=data.billColors[key]?.label;
      if(!code)return null;
      return [...currentMarks.values()].reverse().find(({element})=>
        !element.hidden&&element.dataset.billColor===key&&element.dataset.documentCode===code);
    }
    function orderBillLegend(){
      const placements=new Map();
      for(const [key,{item,title}] of billKeyLabels){
        const mark=billKeyMark(key);
        item.disabled=!mark;
        item.title=mark?'Find on the board · '+title:'Not on the board at this point in replay · '+title;
        if(mark)placements.set(key,[flowById.get(mark.node).left,mark.y,mark.x]);
      }
      const absent=[Infinity,Infinity,Infinity];
      const ordered=[...billKeyLabels].sort(([a],[b])=>{
        const [ax,ay,ap]=placements.get(a)??absent,[bx,by,bp]=placements.get(b)??absent;
        return ax-bx||ay-by||ap-bp||0;
      });
      const byAct=new Map([...billActGroups].map(([act])=>[act,[]]));
      const combinedActs=new Set();
      for(const [,entry] of ordered){
        const scope=scopeOf(entry.item);
        const act=scope.length>1?'Combined':scope[0]??'Other';
        byAct.get(act).push(entry);
        if(act==='Combined'&&!entry.group.hidden)for(const member of scope)combinedActs.add(member);
      }
      const scrollLeft=badgeScroll.scrollLeft;
      for(const [act,{section,rows,title}] of billActGroups){
        const entries=byAct.get(act);
        section.hidden=!entries.some(entry=>!entry.group.hidden);
        if(act==='Combined'){
          const label=uniqueActs([...combinedActs]).join(' + ')||'Combined';
          if(title.textContent!==label)title.textContent=label;
        }
        for(const [i,entry] of entries.entries()){
          if(rows.children[i]!==entry.group)rows.insertBefore(entry.group,rows.children[i]??null);
        }
      }
      badgeScroll.scrollLeft=scrollLeft;
    }
    // Keep the system emoji's outline and sound lines, but use only its alpha.
    // The same currentColor fill as every other badge supplies the visible ink.
    function iconFace(key){
      if(key==='conduct-watch')return window.FlockCustody.conductIcon();
      const icon=el(key==='debate-rules'?'img':'span',null,'replay-icon-face');
      if(key==='debate-rules'){
        icon.alt='';
        icon.src='icon-debate-rules.svg';
      }
      icon.dataset.icon=key;icon.title=iconDefinitions[key]??'Legislative record';icon.setAttribute('aria-hidden','true');
      return icon;
    }
    function codedIcon(badge,kind,code,className){
      badge.replaceChildren(iconFace(kind),el('span',code,className));
    }
    const isDebateRule=kind=>kind==='debate-rules';
    const isInlineHouseRule=stage=>stage?.dock==='house-floor-access'&&!stage.edge&&
      (isDebateRule(stage.kind)||stage.kind==='vote'&&stage.ruleOutcome==='rejected');
    const ukraineBadgeWidth=record=>{
      const {kind,label,clotureScope}=record.ukraineBadge??record.stageBadge;
      return clotureScope?Math.ceil(42+label.length*6.1):isDebateRule(kind)?104:record.id==='senate-2913-cloture'&&!record.scheduled?150:134;
    };
    function committeeHoldHand(){
      const hand=iconFace('committee-hold');
      hand.classList.add('committee-hold-hand');
      return hand;
    }
    function ukraineActionBadge(record,tag='button',showWatch=false){
      const {kind,code,label,clotureScope}=record.ukraineBadge??record.stageBadge;
      const badge=color(tag==='button'?btn(null,'event',record.id,'replay-icon replay-ukraine-action'):el(tag,null,'replay-icon replay-ukraine-action'),record.stageBadge?(record.stageBadge.billKey??record.lane):'ukraine');
      codedIcon(badge,kind,code,'ukraine-badge-code');
      if(clotureScope){
        badge.style.width=ukraineBadgeWidth(record)+'px';
        badge.dataset.clotureScope=clotureScope;
      }
      badge.classList.toggle('replay-postponed-vote',record.id==='senate-2913-cloture'&&!record.scheduled);
      if(isDebateRule(kind)){
        badge.classList.add('replay-debate-rule');
      }else badge.append(el('span',label,'ukraine-badge-label'));
      badge.title=isDebateRule(kind)?label+' · '+code:record.title;
      if(tag==='button'){badge.setAttribute('aria-label',badge.title);badge.setAttribute('aria-haspopup','dialog');}
      if(showWatch)flagWatchReason(badge,record.watchReason);
      return badge;
    }
    function chip(key,node,version,x,y){
      if(!chips.has(key)){
        const token=btn(null,'event','','replay-chip');
        chips.set(key,token);flow.append(token);
      }
      const token=chips.get(key);
      const title=version.label+' · '+version.version;
      token.hidden=false;
      const versionId=version.textRecord??version.record;
      token.dataset.publishedRecord=versionId;
      const hasSources=!!byId.get(versionId)?.textSources?.length;
      if(hasSources)token.dataset.textSourceRecord=versionId;
      else delete token.dataset.textSourceRecord;
      codedIcon(token,publishedVersionIcon(version),window.FlockCustody.sourceBillLabel(data,version.label,key),'bill-code');
      token.classList.add('replay-published-bill');
      color(token,key);
      const referralEvent=byId.get(version.record)??byId.get(version.textRecord);
      const referralChamber=node.id==='house-committee'?'House':node.id==='senate-committee'?'Senate':null;
      const referralKey=referralChamber?.toLowerCase()+'CommitteeReferrals';
      const referral=referralChamber&&(referralEvent?.[referralKey]??byId.get(version.textRecord)?.[referralKey]);
      const count=referral?.committees.length??0;
      const referralLabel=count?' · Referred to '+count+' '+referralChamber+' committee'+(count===1?'':'s'):'';
      if(count){
        const bubble=el('span',String(count),'committee-referral-count');
        bubble.setAttribute('aria-hidden','true');
        token.append(bubble);
      }
      const receiptLabel=version.edgeDock?' · Received by Senate; floor setup not recorded':'';
      token.title=(hasSources?'Published text with confirmed stitching · ':'Published text · ')+title+referralLabel+receiptLabel;
      token.setAttribute('aria-label','Open '+token.title);
      const versionRoute='bill-version-'+(version.textRecord??version.record);
      token.dataset.event=billVersions.has(versionRoute)?versionRoute:(version.textRecord??versionRoute);
      token.setAttribute('aria-haspopup','dialog');
      flagWatchReason(token,version.motionKey?byId.get(version.textRecord)?.watchReason:null);
      place('bill:'+key,token,node,x,y,version.record,version.via,version.motionKey,version.entryFrom);
    }
    function route(old,mark){
      // The same badge can pause on a wire without borrowing the destination node.
      const edgeDock=old.edgeDock??mark.edgeDock;
      if(edgeDock&&old.edgeDock!==mark.edgeDock){
        const path=routePaths.get(edgeDock);
        const position=entry=>entry.edgeDock===edgeDock?receiptFraction:
          entry.node===path?.dataset.from?0:entry.node===path?.dataset.to?1:null;
        const start=position(old),end=position(mark);
        if(path&&start!==null&&end!==null)return [{path,start,end}];
      }
      if(old.node===mark.node)return [];
      const noRoute=(from,to)=>byId.get(to.cause)?.processLink?.noRouteFrom?.includes(from.node);
      if(noRoute(old,mark)||noRoute(mark,old))return [];
      function traced(from,to){
        if(!to.via?.length)return null;
        const first=routePaths.get(to.via[0]);
        // A completed bypass can reach the shared wire without lighting the untraveled committee exit.
        let node=to.entryFrom===from.node?first?.dataset.from:from.node;
        const segments=[];
        for(const code of to.via){
          const p=routePaths.get(code);
          if(!p)return null;
          const backwards=p.dataset.to===node;
          if(!backwards&&p.dataset.from!==node)return null;
          segments.push({path:p,backwards});
          node=backwards?p.dataset.from:p.dataset.to;
        }
        if(node===to.node)return segments;
        const arc=byId.get(to.cause)?.processLink?.arcLanding;
        return arc?.from===node&&arc.to===to.node?[...segments,{arc}]:null;
      }
      const forward=traced(old,mark),back=forward?null:traced(mark,old);
      if(forward)return forward;
      if(back)return back.reverse().map(segment=>({...segment,backwards:!segment.backwards}));
      // Only draw a journey on a known edge; never invent intervening legislative actions.
      const explicitArc=byId.get(mark.cause)?.processLink?.arcLanding;
      const reverseArc=byId.get(old.cause)?.processLink?.arcLanding;
      if(explicitArc?.from===old.node&&explicitArc.to===mark.node)return [{arc:explicitArc}];
      if(reverseArc?.from===mark.node&&reverseArc.to===old.node)return [{arc:reverseArc,backwards:true}];
      const direct=paths.find(e=>!['influence','coordination'].includes(e.tone)&&e.from_===old.node&&e.to===mark.node);
      const reverse=direct?null:paths.find(e=>!['influence','coordination'].includes(e.tone)&&e.from_===mark.node&&e.to===old.node);
      return direct||reverse?[{path:routePaths.get((direct??reverse).code),backwards:!!reverse}]:[];
    }
    function badgeArrivalCenter(){
      const viewport=flowScroll.getBoundingClientRect();
      const board=flow.getBoundingClientRect();
      const center={
        x:(viewport.left+flowScroll.clientWidth/2-board.left)/scale,
        y:((Math.max(0,viewport.top)+Math.min(innerHeight,viewport.bottom))/2-board.top)/scale
      };
      if(viewport.top>=innerHeight||viewport.bottom<=0)center.y=(flowScroll.scrollTop+flowScroll.clientHeight/2-boardPadY)/scale;
      return center;
    }
    function badgeArrivalFrames(element,left,top,center,index,count){
      const cols=Math.min(count,4),rows=Math.ceil(count/cols);
      const step=Math.min(48,flowScroll.clientWidth/(cols+1));
      const x=center.x+((index%cols)-(cols-1)/2)*step/scale-element.offsetWidth/2;
      const y=center.y+(Math.floor(index/cols)-(rows-1)/2)*step/scale-element.offsetHeight/2;
      const size=Math.max(2.4,Math.min(6,44/(scale*element.offsetHeight)));
      const foreground='translate('+(x-left)+'px,'+(y-top)+'px) scale('+size+')';
      return [{transform:foreground,offset:0},{transform:foreground,offset:.23},
        {transform:'translate(0px,0px) scale(1)',offset:1}];
    }
    const badgeArrivalOptions=()=>({duration:790,easing:'cubic-bezier(.35,0,.24,1)'});
    let transitFogAnimations=[];
    function animateMarks(origin,{animate=true,exitBadges=false}={}){
      transitFogAnimations.forEach(animation=>animation.cancel());
      transitFogAnimations=[];
      const motionEnabled=animate&&!reducedMotion.matches;
      const center=badgeArrivalCenter();
      const originsByIdentity=new Map([...origin].map(([key,mark])=>[mark.motionKey??key,mark]));
      const arrivals=[...currentMarks].filter(([key,mark])=>!mark.motionParent&&!mark.contextOnly&&!originsByIdentity.has(mark.motionKey??key)).map(([key])=>key);
      const trains=new Map(), dockMotions=new Map(), motions=[], reflows=[], voteEnds=new Map();
      for(const temporary of flow.querySelectorAll('[data-hold-release],[data-badge-exit],[data-badge-burst-effect]'))temporary.remove();
      if(motionEnabled){
        for(const [key,mark] of currentMarks){
          const release=mark.element.dataset.holdUntil;
          const bill=currentMarks.get('bill:'+byId.get(mark.state)?.lane);
          const prior=origin.get(key);
          if(!release||mark.element.querySelector('[data-committee-hold]')||
             !prior?.element.querySelector('[data-committee-hold]')||bill?.cause!==release)continue;
          const hand=committeeHoldHand();
          hand.dataset.holdRelease='';
          mark.element.append(hand);
          const duration=260;
          hand.animate([{opacity:1,transform:'translateY(0) scale(1)'},{opacity:0,transform:'translateY(-8px) scale(.65)'}],
            {duration,easing:'ease-in',fill:'forwards'}).onfinish=()=>hand.remove();
          voteEnds.set(release,duration);
        }
      }

      let exitEnd=0;
      const retired=new Set();
      function retireBadge(key,mark,delay=0,rule=false){
        const badge=mark.element;
        if(flow.classList.contains('board-badges-hidden')||mark.motionParent||
           badge.classList.contains('bill-filtered')||hiddenBillKeys.has(badge.dataset.billColor))return;
        const ghost=badge.cloneNode(true);
        for(const face of [ghost,...ghost.querySelectorAll('*')]){
          for(const attr of ['id','data-board-mark-id','data-event','data-replay-step-focus','data-rule-for','data-board-node'])
            face.removeAttribute(attr);
        }
        ghost.hidden=false;
        ghost.dataset.badgeExit=key;
        if(rule)ghost.dataset.retiringRule='';
        ghost.setAttribute('aria-hidden','true');
        ghost.inert=true;
        ghost.tabIndex=-1;
        ghost.classList.remove('replay-in-flight','board-day-highlight');
        Object.assign(ghost.style,{position:'absolute',left:mark.x+'px',top:mark.y+'px',
          pointerEvents:'none',transformOrigin:'center',zIndex:'9'});
        flow.append(ghost);
        const shrinkEnd=380,burstDuration=300;
        ghost.animate([
          {transform:'scale(1)',opacity:1,offset:0,easing:'ease-out'},
          {transform:'scale(2)',opacity:1,offset:.42,easing:'ease-in'},
          {transform:'scale(.06)',opacity:1,offset:1}
        ],{delay,duration:shrinkEnd,fill:'both'}).onfinish=()=>ghost.remove();
        const width=mark.width??badge.offsetWidth;
        const height=mark.height??badge.offsetHeight;
        const size=Math.min(160,Math.max(110,width));
        const puff=el('img',null,'badge-exit-puff');
        puff.src=document.querySelector('link[data-badge-burst]').href;
        puff.alt='';
        puff.dataset.badgeBurstEffect=key;
        puff.setAttribute('aria-hidden','true');
        Object.assign(puff.style,{left:(mark.x+(width-size)/2)+'px',top:(mark.y+(height-size)/2)+'px',
          width:size+'px',height:size+'px'});
        flow.append(puff);
        puff.animate([
          {transform:'scale(.16)',opacity:0,offset:0},
          {transform:'scale(.7)',opacity:1,offset:.13,easing:'ease-out'},
          {transform:'scale(1.15)',opacity:1,offset:.4,easing:'ease-in'},
          {transform:'scale(1.45)',opacity:0,offset:1}
        ],{delay:delay+shrinkEnd,duration:burstDuration,fill:'both'}).onfinish=()=>puff.remove();
        retired.add(key);
        exitEnd=Math.max(exitEnd,delay+shrinkEnd+burstDuration);
      }
      for(const pole of flow.querySelectorAll('.board-badge-pole'))
        pole.getAnimations().forEach(animation=>animation.cancel());
      function trackDock(mark,duration=0){
        if(mark.element.hidden||hiddenBillKeys.has(mark.element.dataset.billColor)||mark.edgeDock||
          mark.element.hasAttribute('data-connector-marker'))return;
        const node=flowById.get(mark.node), card=document.getElementById('flow-'+mark.node);
        const pole=card?.querySelector('.board-badge-pole');
        if(!pole)return;
        if(!dockMotions.has(pole))dockMotions.set(pole,[]);
        const referral=mark.element.querySelector('.committee-referral-count');
        dockMotions.get(pole).push({height:Math.max(0,node.top-mark.y-mark.element.offsetHeight/2),duration,referral});
      }
      const transformFrame=(mark,x,y,size,offset)=>({
        transform:'translate('+(x-mark.x)+'px,'+(y-mark.y)+'px) scale('+size+')',offset
      });
      for(const [key,mark] of currentMarks){
        if(mark.motionParent)continue;
        mark.element.getAnimations().forEach(animation=>animation.cancel());
        mark.element.querySelector('.committee-referral-count')?.getAnimations().forEach(animation=>animation.cancel());
        delete mark.element.dataset.motion;
        mark.element.classList.remove('replay-in-flight');
        const old=originsByIdentity.get(mark.motionKey??key);
        // An upcoming appointment can sit on the board as context. It is
        // not a new badge for the recorded action selected in Jump to.
        if(mark.contextOnly){trackDock(mark);continue;}
        if(old?.node===mark.node&&old.edgeDock===mark.edgeDock){
          const parked=!mark.edgeDock&&!mark.element.hasAttribute('data-connector-marker');
          const shifted=Math.abs(old.x-mark.x)>.5||Math.abs(old.y-mark.y)>.5;
          if(parked&&shifted&&!mark.element.hidden&&!hiddenBillKeys.has(mark.element.dataset.billColor)){
            reflows.push({mark,old});
            trackDock(mark);
            continue;
          }
          if(old.state===mark.state){trackDock(mark);continue;}
        }
        const frame=(x,y,size=1,offset)=>transformFrame(mark,x,y,size,offset);
        let frames,options,kind,routeFrames,transit,sweepFog;
        if(!old){
          frames=badgeArrivalFrames(mark.element,mark.x,mark.y,center,arrivals.indexOf(key),arrivals.length);
          options=badgeArrivalOptions();
          kind='arrival';
        }else{
          const segments=route(old,mark);
          if(segments.length){
            const halfWidth=mark.element.offsetWidth/2,halfHeight=mark.element.offsetHeight/2;
            const start={x:old.x+halfWidth,y:old.y+halfHeight};
            const finish={x:mark.x+halfWidth,y:mark.y+halfHeight};
            const track=[start], spans=[];
            const usesArc=(from,to,code)=>to.entryFrom===from.node&&to.via?.[0]===code;
            const takeUp=usesArc(old,mark,'3H.1')||usesArc(mark,old,'3H.1');
            // Sweep over the junction, rather than jumping down to the start of a permanent wire.
            function appendHandoffArc(from,to,wide=false){
              const dx=to.x-from.x,top=Math.min(from.y,to.y);
              const lift=Math.max(78,Math.min(wide?540:270,Math.abs(dx)*.31+Math.abs(to.y-from.y)*.15));
              const [a,b]=dx>=0?[.18,.86]:[.14,.82];
              const first={x:from.x+dx*a,y:top-lift},second={x:from.x+dx*b,y:top-lift};
              for(let i=1;i<40;i++){
                const t=i/40,u=1-t;
                track.push({x:u**3*from.x+3*u*u*t*first.x+3*u*t*t*second.x+t**3*to.x,
                  y:u**3*from.y+3*u*u*t*first.y+3*u*t*t*second.y+t**3*to.y});
              }
            }
            if(takeUp)appendHandoffArc(start,finish);
            else if(usesArc(old,mark,'2B.1')){
              const {path,backwards}=segments[0];
              appendHandoffArc(start,path.getPointAtLength(backwards?path.getTotalLength():0));
            }
            for(const {arc,path,backwards,start:from=backwards?1:0,end:to=backwards?0:1} of takeUp?[]:segments){
              if(arc){
                const senate=flowById.get(arc.from);
                const shoulder={x:senate.left+halfWidth,y:senate.top-23};
                if(backwards){appendHandoffArc(track.at(-1),shoulder,true);track.push(shoulder);}
                else{track.push(shoulder);appendHandoffArc(shoulder,finish,true);}
                if(!backwards&&mark.key===mark.trainLead)sweepFog=true;
                continue;
              }
              const length=path.getTotalLength(),steps=Math.max(2,Math.ceil(length*Math.abs(to-from)/10));
              const startIndex=track.length;
              for(let i=0;i<=steps;i++)track.push(path.getPointAtLength(length*(from+(to-from)*i/steps)));
              spans.push({path,backwards,startIndex,endIndex:track.length-1});
            }
            if(usesArc(mark,old,'2B.1'))appendHandoffArc(track.at(-1),finish);
            track.push(finish);
            let travel=0;
            const distance=track.map((p,i)=>i?(travel+=Math.hypot(p.x-track[i-1].x,p.y-track[i-1].y)):0);
            routeFrames=[[old.x,old.y,1,0],[old.x,old.y,1.38,.14],[old.x,old.y,1,.25],
              ...track.slice(1,-1).map((p,i)=>[p.x-halfWidth,p.y-halfHeight,1,.25+.74*distance[i+1]/travel]),
              [mark.x,mark.y,1,1]];
            frames=routeFrames.map(point=>frame(...point));
            const traversal=byId.get(mark.cause)?.boardMarker?.connector||byId.get(old.cause)?.boardMarker?.connector;
            if(traversal&&mark.key===mark.trainLead&&travel>0){
              const at=i=>.25+.74*distance[i]/travel;
              transit=spans.map(({path,backwards,startIndex,endIndex})=>({
                path, target:backwards?path.dataset.from:path.dataset.to,
                start:at(startIndex), end:at(endIndex)
              }));
            }
            const line=old.node+'>'+mark.node;
            const carriage=trains.get(line)??0;
            trains.set(line,carriage+1);
            options={duration:Math.max(820,Math.min(1500,460+travel*scale*2))+carriage*180,easing:'linear'};
            kind='route';
          }else if(old.node===mark.node){
            // A changed status at the same node is not a transfer.
            frames=[frame(mark.x,mark.y,1,0),frame(mark.x,mark.y,1.38,.38),frame(mark.x,mark.y,1,1)];
            options={duration:390,easing:'ease-in-out'};
            kind='in-place';
          }else if(mark.entryFrom===old.node||old.entryFrom===mark.node){
            // A documented move between non-adjacent stages is a visual transfer,
            // not evidence that the bill traveled along any intervening wire.
            const lift=Math.min(105,Math.abs(old.x-mark.x)/7+32);
            routeFrames=[[old.x,old.y,1,0],[old.x*.76+mark.x*.24,Math.min(old.y,mark.y)-lift,1,.27],
              [old.x*.22+mark.x*.78,Math.min(old.y,mark.y)-lift,1,.73],[mark.x,mark.y,1,1]];
            frames=routeFrames.map(point=>frame(...point));
            options={duration:820,easing:'ease-in-out'};
            kind='route';
          }else{trackDock(mark);continue;}
        }
        const visible=!mark.element.hidden&&!hiddenBillKeys.has(mark.element.dataset.billColor);
        const isBallot=!!mark.element.querySelector(':scope > [data-icon="vote"]');
        const event=byId.get(mark.cause);
        const voteFirst=visible&&!!(event?.rollCall||event?.recordedVote||event?.voteMethod==='voice')&&isBallot;
        if(voteFirst)voteEnds.set(mark.cause,Math.max(voteEnds.get(mark.cause)??0,options.duration));
        motions.push({mark,old,frames,routeFrames,options,kind,voteFirst,visible,transit,sweepFog});
      }
      const gateNode='house-floor-access';
      const takeover=motions.find(({mark,visible,kind})=>visible&&kind==='route'&&mark.node==='house'&&
        mark.element.classList.contains('replay-published-bill')&&mark.via?.includes('3H.1')&&voteEnds.has(mark.cause));
      if(motionEnabled){
        if(takeover){
          // Keep the departing rule history until the vote, then let it finish
          // retiring before the released bill train leaves.
          const {mark}=takeover, ballotEnd=voteEnds.get(mark.cause), bill=mark.element.dataset.billColor;
          for(const [key,old] of origin)
            if(old.node===gateNode&&old.element.dataset.ruleFor===bill&&!currentMarks.has(key))
              retireBadge(key,old,ballotEnd,true);
        }
        if(exitBadges){
          const continuing=new Set([...currentMarks].map(([key,mark])=>mark.motionKey??key));
          for(const [key,old] of origin){
            if(retired.has(key)||continuing.has(old.motionKey??key))continue;
            const edge=old.element.dataset.retireBeforeEdge,prior=origin.get(old.trainLead),next=currentMarks.get(old.trainLead);
            const movingToRetire=edge&&prior&&next&&route(prior,next).some(segment=>
              segment.path?.dataset.code===edge&&!segment.backwards);
            const delay=movingToRetire?voteEnds.get(next.cause)??0:0;
            retireBadge(key,old,delay);
          }
        }
      }
      const leaders=new Set(motions.filter(({mark,visible})=>visible&&mark.key===mark.trainLead)
        .map(({mark})=>mark.trainLead));
      const endOf=({options})=>(options.delay??0)+options.duration;
      const wait=(options,delay)=>{if(delay)Object.assign(options,{delay,fill:'backwards'});};
      function synchronizeRoutes(batch){
        const groups=new Map();
        const at=({mark,options})=>JSON.stringify([mark.node,options.delay??0]);
        for(const motion of batch){
          if(motion.visible&&!motion.voteFirst&&motion.kind==='route')
            groups.set(at(motion),Math.max(groups.get(at(motion))??0,motion.options.duration));
        }
        for(const motion of batch){
          if(!motion.voteFirst&&motion.kind!=='in-place'&&groups.has(at(motion)))
            motion.options.duration=groups.get(at(motion));
        }
      }
      for(const motion of motions){
        const {mark,options,kind,voteFirst,visible}=motion;
        wait(options,voteFirst?0:voteEnds.get(mark.cause)??0);
        motion.afterTrain=visible&&!voteFirst&&kind==='arrival'&&mark.key!==mark.trainLead&&leaders.has(mark.trainLead);
        motion.movingTrain=visible&&!voteFirst&&kind==='route'&&leaders.has(mark.trainLead);
      }
      const before=motions.filter(m=>!m.movingTrain&&!m.afterTrain);
      const moving=motions.filter(m=>m.movingTrain);
      synchronizeRoutes(before);
      const ready=Math.max(exitEnd,0,...voteEnds.values(),...before.filter(m=>m.visible).map(endOf));
      const oldHeights=new Map();
      for(const mark of origin.values()){
        const node=flowById.get(mark.node);
        if(!node||mark.edgeDock||mark.motionParent||mark.element.hasAttribute('data-connector-marker')||
           hiddenBillKeys.has(mark.element.dataset.billColor)||
           mark.element.dataset.actScope&&!mark.element.dataset.actScope.split(' ').some(act=>selectedActs.has(act)))continue;
        const height=Math.max(0,node.top-mark.y-(mark.height??0)/2);
        oldHeights.set(mark.node,Math.max(oldHeights.get(mark.node)??0,height));
      }
      const settleDuration=230,easing='ease-out';
      const incoming=new Set(moving.filter(({mark})=>!mark.edgeDock).map(({mark})=>mark.node));
      const parkedHeights=new Map();
      for(const [key,mark] of currentMarks){
        const old=originsByIdentity.get(mark.motionKey??key),node=flowById.get(mark.node);
        if(!incoming.has(mark.node)||old?.node!==mark.node||!node||mark.edgeDock||mark.motionParent||
           mark.element.hidden||mark.element.hasAttribute('data-connector-marker')||
           hiddenBillKeys.has(mark.element.dataset.billColor))continue;
        const height=Math.max(0,node.top-mark.y-mark.element.offsetHeight/2);
        parkedHeights.set(mark.node,Math.max(parkedHeights.get(mark.node)??0,height));
      }
      const poleChanges=new Map();
      for(const node of flowNodes){
        const pole=document.getElementById('flow-'+node.id)?.querySelector('.board-badge-pole');
        if(!pole||pole.parentElement.classList.contains('badge-pole-filtered')||
           flow.classList.contains('board-badges-hidden'))continue;
        const full=pole.offsetHeight,oldHeight=oldHeights.get(node.id)??0;
        // The preflight pole reaches only the rearranged parked badges, never
        // the empty slot for an incoming badge.
        const parkedHeight=incoming.has(node.id)?Math.min(full,parkedHeights.get(node.id)??oldHeight):oldHeight;
        const pre=Math.abs(parkedHeight-oldHeight)>1;
        const post=Math.abs(full-parkedHeight)>1;
        if(full&&(pre||post))poleChanges.set(node.id,{pole,full,oldHeight,parkedHeight,pre,post});
      }
      // An occupied receiving node makes room while the incoming train is
      // still parked. Empty destinations have no rows to rearrange.
      const prepare=new Set([...incoming].filter(node=>
        reflows.some(({mark})=>mark.node===node)||poleChanges.get(node)?.pre));
      const depart=ready+(motionEnabled&&prepare.size?settleDuration:0);
      for(const motion of moving)wait(motion.options,Math.max(depart,motion.options.delay??0));
      synchronizeRoutes(moving);
      const movingLeads=new Map(moving.filter(({mark})=>mark.key===mark.trainLead).map(m=>[m.mark.key,m]));
      // Cars follow their lead's curve, including its pulse, not independent
      // copies of the centerline. A shared duration alone lets cars overlap at bends.
      for(const motion of moving){
        const {mark,old}=motion,leader=movingLeads.get(mark.trainLead);
        if(!leader?.routeFrames||leader===motion||leader.old.node!==old.node||leader.mark.node!==mark.node||
           leader.old.edgeDock!==old.edgeDock||leader.mark.edgeDock!==mark.edgeDock)continue;
        const lead=leader.mark,prior=leader.old;
        const ox=(mark.element.offsetWidth-lead.element.offsetWidth)/2;
        const oy=(mark.element.offsetHeight-lead.element.offsetHeight)/2;
        const sx=old.x-prior.x+ox,sy=old.y-prior.y+oy;
        const dx=mark.x-lead.x+ox,dy=mark.y-lead.y+oy;
        motion.frames=leader.routeFrames.map(([x,y,size,offset])=>{
          const progress=offset===1?1:leader.routeFrames.length>4?Math.max(0,(offset-.25)/.75):offset;
          return transformFrame(mark,x+(sx+(dx-sx)*progress)*size-ox,
            y+(sy+(dy-sy)*progress)*size-oy,size,offset);
        });
        motion.options={...leader.options};
      }
      const trainEnds=new Map();
      for(const motion of motions){
        const {mark,visible,voteFirst,afterTrain}=motion;
        if(visible&&mark.trainLead&&!voteFirst&&!afterTrain)
          trainEnds.set(mark.trainLead,Math.max(trainEnds.get(mark.trainLead)??0,endOf(motion)));
      }
      for(const {mark,frames,options,kind,afterTrain,transit,visible,sweepFog} of motions){
        if(afterTrain)wait(options,Math.max(options.delay??0,trainEnds.get(mark.trainLead)??0));
        // A delayed arrival must not float at screen center before its turn.
        if(kind==='arrival'&&options.delay){
          frames.splice(0,1,{...frames[0],opacity:0},{...frames[0],offset:.001,opacity:1});
          for(const frame of frames.slice(2))frame.opacity=1;
        }
        trackDock(mark,kind==='in-place'?0:(options.delay??0)+options.duration);
        mark.element.dataset.motion=kind;
        if(motionEnabled){
          const animation=mark.element.animate(frames,options);
          mark.element.classList.add('replay-in-flight');
          animation.onfinish=()=>mark.element.classList.remove('replay-in-flight');
          if(visible&&sweepFog&&!flow.classList.contains('replay-fog-hidden')){
            const sweep=options.duration;
            for(const element of flow.querySelectorAll('.flow-step,.flow-link,.decision-wire,.decision-bridge')){
              if(element.matches('.replay-trail,.replay-active,.replay-projected,.replay-forecast-edge,.replay-forecast-lead'))continue;
              const wire=element.matches('.decision-wire,.decision-bridge');
              const x=wire?element.getBBox().x:element.offsetLeft;
              const position=Math.max(0,Math.min(1,x/data.process.width));
              const opacity=wire ? .19 : element.matches('.flow-link') ? .43 : .36;
              transitFogAnimations.push(element.animate([{opacity},{opacity:1}],
                {delay:(options.delay??0)+position*Math.max(0,sweep-240),duration:240,fill:'backwards',easing:'ease-out'}));
            }
          }
          if(visible&&transit&&!flow.matches('.replay-fog-hidden,.replay-organ-agreement-revealed')){
            // Reveal transit only as the train approaches. Never give
            // an inferred wire or node the persistent verified styling.
            const reveal=(element,at)=>{
              if(!element||element.matches('.replay-trail,.replay-active'))return;
              const opacity=Number(getComputedStyle(element).opacity);
              if(opacity>=1)return;
              const approach=Math.max(0,(at-.1)*options.duration);
              const duration=Math.max(220,options.duration-approach+220);
              transitFogAnimations.push(element.animate(
                [{opacity},{opacity:1,offset:Math.min(.4,150/duration)},
                  {opacity:1,offset:Math.max(.6,1-150/duration)},{opacity}],
                {delay:(options.delay??0)+approach,duration,easing:'linear'}));
            };
            for(const {path,target,start,end} of transit){
              reveal(path,start);
              reveal(edgeLabels.get(path.dataset.code),start);
              reveal(document.getElementById('flow-'+target),end);
            }
          }
        }else mark.element.classList.add('replay-static-change');
      }
      if(motionEnabled){
        // Receiving rows may move before departure; all other rearrangement
        // still waits for the last arriving or attached badge.
        const settleAt=Math.max(ready,...motions.filter(m=>m.visible).map(endOf));
        for(const {mark,old} of reflows){
          mark.element.animate([{transform:'translate('+(old.x-mark.x)+'px,'+(old.y-mark.y)+'px)'},{transform:'none'}],
            {delay:prepare.has(mark.node)?ready:settleAt,duration:settleDuration,fill:'backwards',easing});
        }
        for(const {pole,full,oldHeight,parkedHeight,pre,post} of poleChanges.values()){
          const before={height:oldHeight+'px'},parked={height:parkedHeight+'px'},docked={height:full+'px'};
          if(pre&&post){
            // One animation holds the parked height throughout flight, then
            // extends only after the last incoming badge has landed.
            const duration=settleAt-ready+settleDuration;
            pole.animate([{...before,offset:0,easing},{...parked,offset:settleDuration/duration},
              {...parked,offset:(settleAt-ready)/duration,easing},{...docked,offset:1}],
              {delay:ready,duration,fill:'backwards'});
          }else if(pre)pole.animate([before,docked],{delay:ready,duration:settleDuration,fill:'backwards',easing});
          else pole.animate([before,docked],{delay:settleAt,duration:settleDuration,fill:'backwards',easing});
        }
        for(const [pole,docks] of dockMotions){
          const node=pole.parentElement.id.slice('flow-'.length);
          const poleDuration=poleChanges.get(node)?.post?settleDuration:0;
          for(const {referral,duration} of docks){
            if(referral&&duration){
              // The referral count belongs to the docked state, not the traveling badge.
              referral.animate([{opacity:0},{opacity:1}],
                {delay:settleAt+poleDuration,duration:1,fill:'backwards',easing:'steps(1,end)'});
            }
          }
        }
      }
    }
    function amendmentFace(badge,section,record){
      badge.classList.add('replay-amendment-section');
      const id=amendmentBadgeCode(record);
      const label=id?id+' · '+section:section;
      codedIcon(badge,'amendment',label,'amendment-section-code');
      badge.style.width=Math.max(68,29+label.length*6.35)+'px';
    }
    function appendLetterCount(target,recordId,scope){
      if(!scope.more.length)return;
      const badge=el('span',String(scope.more.length),'amendment-section-count letter-more-count');
      badge.dataset.moreLetterScope=letterRoute(recordId,scope.ids[0]);
      badge.title='Show '+scope.more.length+' additional references in this bill';
      badge.setAttribute('aria-hidden','true');
      target.append(badge);
    }
    function eventIcon(record,kind,pieceId,actorLabel,carried=false){
      const piece=data.replayPieces[pieceId],key=piece.billColor;
      const family=data.billColors[key]?.label??proposalLabel;
      const version=kind==='draft'?billVersions.get('bill-version-'+record.id):null;
      const route=version?'bill-version-'+record.id:Object.hasOwn(data.letterRequests?.[record.id]?.requests??{},pieceId)?letterRoute(record.id,pieceId):record.id;
      const scoped=kind==='letter'?scopedLetterSections(record.id,key):null;
      const icon=color(scoped?.codes?el('div',null,'replay-icon replay-scoped-letter'):btn(null,'event',route,'replay-icon'),key,actsForPiece(pieceId));
      const bill=eventBillScopes[record.id];
      const subject=version?version.label+' · '+version.version:
        bill?data.terms[bill].name+' · '+record.title:family+' '+piece.label+' · '+record.title;
      const label=(carried?'Earlier record · ':'')+(actorLabel??iconNames[kind])+' · '+subject;
      if(kind==='amendment'&&piece.label.startsWith('§'))amendmentFace(icon,piece.label,record);
      else if(kind==='letter'){
        if(scoped.codes){
          const envelope=btn(null,'event',route,'letter-subject');
          envelope.setAttribute('aria-label','Open signed letter for '+family);
          envelope.append(iconFace(kind));
          icon.append(envelope);
          for(const [index,id] of scoped.shown.entries()){
            if(index)icon.append(',');
            const section=btn(data.replayPieces[id].label,'event','lex-'+id,'letter-trail-sections');
            section.dataset.letterProvision=id;
            icon.append(section);
            if(index===scoped.shown.length-1)appendLetterCount(section,record.id,scoped);
          }
          icon.style.width=(32+scoped.codes.length*7)+'px';
          icon.setAttribute('role','group');
          for(const control of icon.querySelectorAll('button'))control.setAttribute('aria-haspopup','dialog');
        }else icon.append(iconFace(kind));
      }else if(kind==='vote'&&bill){
        icon.classList.add('replay-vote-bill');
        codedIcon(icon,'vote',data.terms[bill].name,'vote-bill-code');
      }else icon.append(iconFace(kind));
      icon.title=label;icon.setAttribute('aria-label',label);if(icon.tagName==='BUTTON')icon.setAttribute('aria-haspopup','dialog');
      if(kind!=='letter'&&!carried)flagWatchReason(icon,record.watchReason);
      return icon;
    }
    function groupEdgeLetters(entries){
      const letters=new Map();
      for(const entry of entries){
        if(entry.meta.icon!=='letter')continue;
        const document=data.letterRequests?.[entry.record.id]?.source??entry.record.id;
        if(!letters.has(document))letters.set(document,[]);
        letters.get(document).push(entry);
      }
      return [...letters.values()];
    }
    function showEdgeLetters(edge,letters,dockRow){
      const row=el('span',null,'edge-letter-groups');
      const marks=[];
      for(const [index,entries] of letters.entries()){
        const group=el('span',null,'edge-letter-group');
        group.setAttribute('role','group');
        group.setAttribute('aria-label',letters.length>1?'Signed letter '+(index+1)+' of '+letters.length:'One signed letter');
        if(letters.length>1)group.append(el('span',String(index+1),'edge-letter-index'));
        for(const {record,meta,piece} of entries){
          const icon=eventIcon(record,meta.icon,piece,meta.actorLabel);
          icon.classList.add('replay-edge-icon');
          icon.dataset.edgeDock=edge.code;
          group.append(icon);marks.push({record,piece,icon});
        }
        row.append(group);
      }
      const node=flowById.get(edge.to);
      row.dataset.boardNode=node.id;
      flow.append(row);
      const {x,y}=dockRow(node,row.offsetWidth,row.offsetHeight);
      Object.assign(row.style,{left:x+'px',top:y+'px'});
      const board=flow.getBoundingClientRect();
      for(const {record,piece,icon} of marks){
        const rect=icon.getBoundingClientRect();
        icon.dataset.boardNode=node.id;
        const id='event:'+record.id+':'+piece;
        currentMarks.set(id,{element:icon,node:edge.to,x:(rect.left-board.left)/scale,y:(rect.top-board.top)/scale,state:record.id});
        if(icon.classList.contains('replay-scoped-letter'))registerLetterParts(icon,id,flowById.get(edge.to),record.id);
      }
    }
    function show(index,pan,{snap=true,repaint=false,enforceActs=true,animate=true,dayReplay=false,preview=false,preserveCamera=false,staticSources=false,keepCalendar=false}={}){
      const camera=preserveCamera?{left:flowScroll.scrollLeft,top:flowScroll.scrollTop,
        width:parseFloat(boardSpace.style.width)||0,height:parseFloat(boardSpace.style.height)||0}:null;
      const cancelledReplay=!dayReplay&&cancelDayReplay();
      if(!dayReplay){stopOverflowWatch();hideOffscreenActivity();}
      if((index===todayIndex&&!keepCalendar)||forecastExpired(stops[index]))index=todayLanding();
      if(!preview){
        freeScrub=!snap;
        if(snap){slider.value=sliderPosition(index);revealTimelineDate(index);}
      }
      const stop=stops[index];
      const missing=enforceActs&&!stopInScope(stop)?[...stopActs(stop)].filter(act=>!selectedActs.has(act)):[];
      if(missing.length){
        for(const act of missing)selectedActs.add(act);
        reflectActSelection(stopRoute(stop));
        syncTimelineScope();buildJumpDates(index);layoutTicks();
        if(snap)slider.value=sliderPosition(index);
      }
      const sameStopRepaint=rendered&&index===boardIndex;
      if(sameStopRepaint&&index===selected&&!preview&&!repaint&&!missing.length){
        if(cancelledReplay)queueTextSources(!staticSources);
        return;
      }
      const previousSignature=forecastSignatures.get(boardIndex);
      const repeatForecast=rendered&&offsets[index]!==offsets[boardIndex]&&previousSignature!==undefined&&
        forecastSignatures.get(index)===previousSignature;
      const exitBadges=rendered&&!sameStopRepaint&&!stop.prediction&&!stops[boardIndex].prediction;
      cancelDayFocus();
      for(const item of flow.querySelectorAll('[data-replay-step-focus]'))delete item.dataset.replayStepFocus;
      dayEntityStatus.textContent='';
      dayMarkerDates=new Map();
      currentMarks=new Map();
      boardIndex=index;
      if(!preview){selected=index;syncJumpDate(index);}
      rendered=true;
      const records=stop.records.map(id=>byId.get(id)).filter(recordInScope);
      const prediction=stop.prediction;
      if(prediction&&!prediction.scheduled)selectedForecastByDay.set(offsets[index],index);
      const currentDate=eventDate(stop);
      dayPickerDate=currentDate;
      const dayEvents=prediction||stop.today?[]:inScopeHistory(offsets[index]);
      const multiple=dayEvents.length>1;
      const description=(prediction?.scheduled?'Scheduled for ':prediction?'Forecast for ':stop.today?'Today · ':'')+dates.format(new Date(currentDate+'T00:00:00Z'))+' Eastern'+
        (multiple?', event '+(dayEvents.indexOf(index)+1)+' of '+dayEvents.length:'') +': '+(prediction||stop.today?stop.label:historyChoiceLabel(stop))+
        (stop.today&&recordInScope(byId.get('iran-funding-draft'))&&byId.get('iran-funding-draft').firstShownOnBoard===currentDate?
          ' · Added to the board today: Iran war funding draft amendment (published '+pretty(byId.get('iran-funding-draft').date)+').':'');
      if(!preview){
        for(const [day,tick] of tickButtons){
          if(!prediction&&day===offsets[index])tick.setAttribute('aria-current','date');
          else tick.removeAttribute('aria-current');
        }
        for(const [day,dot] of forecastMarks){
          if(prediction&&!prediction.scheduled&&!historicAgenda(prediction)&&day===offsets[index])dot.setAttribute('aria-current','date');
          else dot.removeAttribute('aria-current');
        }
        for(const [day,tick] of scheduledMarks){
          if(prediction?.scheduled&&day===offsets[index])tick.setAttribute('aria-current','date');
          else tick.removeAttribute('aria-current');
        }
        slider.setAttribute('aria-valuetext',description);
        const order=orderedStops();
        firstButton.disabled=prev.disabled=index===order[0];
        lastButton.disabled=next.disabled=index===order.at(-1);
        todayButton.setAttribute('aria-pressed',String(currentDate===todayStop.date));
        updateTodaySelection(stop);
        refreshPlayButton();
      }

      status.textContent=preview?'Playing latest activity · '+description:description+repeatedForecastNote(index);
      const forecastNote=tagActs(document.getElementById('forecast-date-note'),prediction?activeScope(predictionActs(prediction)):[]);
      forecastNote.hidden=!prediction||!!prediction.scheduled;
      document.getElementById('forecast-date-disclaimer').textContent=sharedForecastBanner(index)+(!prediction?'':
        prediction.agenda?'On the House agenda for possible consideration. No vote or individual time confirmed.':
        prediction.votes?.length>1?'Both chambers could vote. Neither vote is scheduled, and either could go first.':
        prediction.votes?'This is a possible vote date, not a scheduled vote.':
        prediction.packageRoute?'Possible funding package. No replacement text or passage vote is confirmed.':
        'FY2027 NDAA: '+textForecast.caption+' is a watch window, not a release date. '+textForecast.recheck);
      for(const row of flow.querySelectorAll('.edge-letter-groups'))row.remove();
      const dockedRows=[];
      const cards=flowNodes.map(node=>{
        const card=document.getElementById('flow-'+node.id);
        delete card.dataset.badgePole;
        card.querySelector('.board-badge-pole')?.remove();
        return {node,card,x:node.left,y:node.top,w:card.offsetWidth,h:card.offsetHeight};
      });
      const nextDock=new Map();
      const receiptDocks=new Map();
      function receiptDock(code){
        if(!receiptDocks.has(code)){
          const wire=routePaths.get(code),point=wire.getPointAtLength(wire.getTotalLength()*receiptFraction);
          receiptDocks.set(code,{id:wire.dataset.to,left:point.x,top:point.y,edgeDock:code});
        }
        return receiptDocks.get(code);
      }
      function dockRow(node,width,height){
        if(node.edgeDock){
          const bottom=nextDock.get(node.edgeDock)??node.top-7;
          const y=bottom-height;
          nextDock.set(node.edgeDock,y-12);
          return {x:node.left,y};
        }
        const x=node.left,isHouseCommittee=node.id==='house-committee',isSenateCommittee=node.id==='senate-committee',
          gap=isHouseCommittee||isSenateCommittee?8:12,rowGap=isSenateCommittee?4:isHouseCommittee?8:18;
        let bottom=nextDock.get(node.id)??node.top-gap;
        let y=bottom-height;
        const obstacles=[...cards,...dockedRows].filter(o=>x<o.x+o.w+4&&x+width+4>o.x);
        for(;;){
          const blocking=obstacles.filter(o=>y<o.y+o.h+4&&bottom>o.y-4);
          if(!blocking.length)break;
          bottom=Math.min(...blocking.map(o=>o.y))-rowGap;
          y=bottom-height;
        }
        const card=document.getElementById('flow-'+node.id);
        card.dataset.badgePole='';
        let pole=card.querySelector('.board-badge-pole');
        if(!pole){
          pole=el('span',null,'board-badge-pole');
          pole.setAttribute('aria-hidden','true');
          card.append(pole);
        }
        pole.style.height=(node.top-y-height/2)+'px';
        nextDock.set(node.id,y-rowGap);
        dockedRows.push({x,y,w:width,h:height});
        return {x,y};
      }
      function dockBadge(key,badge,node,state,{via,motionKey}={}){
        flow.append(badge);
        const {x,y}=dockRow(node,badge.offsetWidth,badge.offsetHeight);
        place(key,badge,node,x,y,state,via,motionKey);
      }
      const gateSlots=new Map();
      function dockGateVote(key,badge,node,state,code,belowLabel=false,{via,motionKey}={}){
        const label=edgeLabels.get(code),wire=routePaths.get(code);
        if(!label||!wire)return false;
        const x=label.offsetLeft+label.offsetWidth/2,y=label.offsetTop+label.offsetHeight/2;
        const length=wire.getTotalLength(),steps=Math.max(1,Math.ceil(length/6));
        let best=null;
        for(let i=0;i<steps;i++){
          const a=wire.getPointAtLength(length*i/steps),b=wire.getPointAtLength(length*(i+1)/steps);
          if(Math.abs(a.y-b.y)>.05||Math.abs(a.x-b.x)<.1)continue;
          const distance=Math.hypot(x-(a.x+b.x)/2,y-a.y);
          if(!best||distance<best.distance)best={y:a.y,distance};
        }
        if(!best)return false; // Diagonal-only connectors keep their recorded display treatment.
        const above=y<best.y;
        const gap=Math.abs(y-best.y)-label.offsetHeight/2;
        if(gap<0)return false;
        badge.dataset.edgeDock=code;
        badge.dataset.connectorMarker='';
        badge.dataset.gateAxisY=best.y;
        flow.append(badge);
        const slot=gateSlots.get(code)??{count:0,depth:0};
        badge.dataset.gateSlot=slot.count;
        const top=belowLabel&&!above?label.offsetTop+label.offsetHeight+gap+slot.depth:
          above?best.y+gap+slot.depth:best.y-gap-slot.depth-badge.offsetHeight;
        place(key,badge,node,x-badge.offsetWidth/2,top,state,via,motionKey);
        gateSlots.set(code,{count:slot.count+1,depth:slot.depth+badge.offsetHeight+12});
        return true;
      }
      for(const icon of flow.querySelectorAll('.replay-icon'))icon.remove();
      for(const active of flow.querySelectorAll('.replay-active,.replay-projected,.replay-trail,.replay-forecast-edge,.replay-forecast-lead')){
        active.classList.remove('replay-active','replay-projected','replay-trail','replay-forecast-edge','replay-forecast-lead');
        if(active.matches('.decision-wire,.flow-link')){
          delete active.dataset.actColor;delete active.dataset.actScope;
          active.style.removeProperty('--forecast-arrow');
        }
      }
      for(const overlay of wires.querySelectorAll('.replay-receipt-trace'))overlay.remove();
      const markTrailEdge=code=>{
        if(!code)return;
        routePaths.get(code)?.classList.add('replay-trail');
        edgeLabels.get(code)?.classList.add('replay-trail');
      };
      flow.classList.add('replay-has-path');
      positions.clear();pieces.clear();
      const carriedRecords=new Set(), standaloneMarkers=new Map(), trainEvidence=new Map(), publicLaws=new Map();
      // A dated schedule replay must not apply actual actions from later days.
      const datedAgenda=stop.prediction?.agenda||stop.prediction?.scheduled;
      const through=stop.today||datedAgenda?historicalFrames.filter(entry=>eventDate(entry)<=currentDate):stops.slice(0,index+1);
      const ukraineActions=[], gateVotes=[], stages=[], trainStages=[], houseRules=new Map(), signingConnectors=new Map();
      const completedRecords=new Set(through.flatMap(entry=>entry.records));
      flow.classList.toggle('replay-organ-agreement-revealed',
        completedRecords.has('organ-senate-stopgap-concurred')&&billInScope('organ'));
      const recordSteps=new Map(),billEdgeSteps=new Map();
      const retiresOn=(record,meta,key)=>meta?.retireBeforeEdge&&
        (billEdgeSteps.get(key+':'+meta.retireBeforeEdge)??-1)>(recordSteps.get(record.id)??Infinity);
      let liveRule=null;
      const scopeStop=stop.today?through.at(-1):stop;
      for(const [step,earlier] of through.entries()){
        // Confirmed evidence has its own styling, separate from forecast context.
        for(const id of earlier.records){
          recordSteps.set(id,step);
          const event=byId.get(id),meta=data.replayEvidence[id];
          // Custody owns this proposal evidence and the S. 1353
          // train. Neither belongs on the older comparison diagram.
          if(!recordInScope(event)||event.custodySpeech||event.custodyEvidenceState||
             event.custodyOnly||event.lane==='s1353')continue;
          const law=enactedPublicLaw(event);
          if(law&&billInScope(law.billKey))publicLaws.set(law.publicLaw,{record:event,law});
          // Carry notes that remain relevant; event-day-only markers stay off the bill train.
          // The letter's §618 reference has its own dotted badge, not a confirmed numbered bill.
          if(meta?.edge&&!meta.eventDayOnly&&meta.showIcon!==false&&['vote','letter'].includes(meta.icon)){
            for(const piece of meta.pieces??[]){
              if(piece==='sec618'||!pieceInScope(piece))continue;
              if(!trainEvidence.has(piece))trainEvidence.set(piece,[]);
              trainEvidence.get(piece).push({record:event,icon:meta.icon,trainCopy:true});
            }
          }
          if(meta?.icon==='letter')continue;
          if(meta?.carryWithPiece)carriedRecords.add(id);
          if(event.boardMarker&&!completedRecords.has(event.boardMarker.retireAt)&&(!event.boardMarker.eventDayOnly||records.some(r=>r.id===id))&&
            !(event.lane==='organ'&&hiddenBillKeys.has('organ')))standaloneMarkers.set(event.track,event);
          const companion=byId.get(event.companionRecord);
          if(companion?.boardMarker?.appendTo===event.id)standaloneMarkers.set(companion.track,companion);
          if(event.boardMarker?.connector&&event.boardMarker.icon==='law'&&
             billInScope(event.boardMarker.billKey)) signingConnectors.set(event.id,event);
          const stage=event.stageBadge;
          if(isInlineHouseRule(stage)){
            const key=stage.billKey??event.lane;
            if(!houseRules.has(key))houseRules.set(key,new Map());
            houseRules.get(key).set(event.id,event);
          }else if(stage?.keepInTrain&&(!stage.eventDayOnly||event.date===dayPickerDate)){
            trainStages.push(event);
          }
          // An earlier gate vote stays with the connector, not with the moving bill.
          if(stage?.keepAtGate&&stage.kind==='vote'&&stage.edge&&!hiddenBillKeys.has(event.lane))
            gateVotes.push({record:event,node:stage.dock});
          if(event.ukraineBadge){
            markTrailEdge(event.ukraineBadge.edge);
            if(isDebateRule(event.ukraineBadge.kind)){
              liveRule={record:event,node:event.ukraineBadge.dock,via:event.ukraineBadge.via};
            }else if(!['ukraine-bill-introduced','ukraine-introduced','ukraine-senate-received'].includes(id)){
              // The bill chip itself shows these steps; keep the records in replay and history, not as duplicate marks.
              const action={record:event,node:event.ukraineBadge.dock};
              if((event.rollCall||event.recordedVote)&&event.ukraineBadge.edge&&event.ukraineBadge.kind==='vote')gateVotes.push(action);
              else ukraineActions.push(action);
              if(id==='ukraine-discharge-vote'&&liveRule){
                liveRule={...liveRule,node:'house-floor-access',via:['2B.1'],entryFrom:'house-committee',state:id};
              }
            }
          }
          if(!event.processLink.handoff){
            for(const node of event.processLink.nodes)document.getElementById('flow-'+node)?.classList.add('replay-trail');
            markTrailEdge(meta?.edge);
          }
          for(const edge of event.processLink.edges??[])markTrailEdge(edge);
        }
        for(const [key,value] of Object.entries(earlier.chipStatus??{}))if(billInScope(key)){
          const old=positions.get(key);
          if(old&&old.node!==value.node){
            const direct=paths.find(edge=>edge.tone==='forward'&&edge.from_===old.node&&edge.to===value.node);
            for(const code of value.via?.length?value.via:direct?[direct.code]:[])billEdgeSteps.set(key+':'+code,step);
          }
          positions.set(key,value);
          if(!dayMarkerDates.has('bill:'+key))dayMarkerDates.set('bill:'+key,eventDate(earlier));
        }
        for(const [id,move] of Object.entries(earlier.pieceMoves??{})){
          if(!pieceInScope(id))continue;
          pieces.set(id,{...pieces.get(id),...move,changes:{...pieces.get(id)?.changes,...move.changes}});
          if(!dayMarkerDates.has('piece:'+id))dayMarkerDates.set('piece:'+id,eventDate(earlier));
        }
      }
      function chipNode(key){
        return positions.get(key)?.node??key;
      }
      // A reference can sit beside a provision without moving it or relocating the official event.
      const clusters=new Map();
      function cluster(node,key){
        if(!clusters.has(node))clusters.set(node,new Map());
        const groups=clusters.get(node);
        if(!groups.has(key))groups.set(key,{pieces:[]});
        return groups.get(key);
      }
      for(const [key,position] of positions)cluster(position.edgeDock?'@'+position.edgeDock:chipNode(key),key).version=position;
      for(const [track,event] of standaloneMarkers){
        const key=event.boardMarker.billKey??event.lane,bill=positions.get(key);
        if(retiresOn(event,event.boardMarker,key)){standaloneMarkers.delete(track);continue;}
        const carrying=completedRecords.has(event.boardMarker.carryAfter);
        const follows=carrying||!!event.boardMarker.dockWithBill||!!event.boardMarker.retireBeforeEdge||!!(event.boardMarker.appendTo&&bill);
        const node=follows?bill?.node??event.processLink.nodes[0]:event.processLink.nodes[0];
        if(event.boardMarker.inlineWithBill&&bill?.node===node&&!bill.edgeDock){
          const group=cluster(node,key);
          (group.inlineDocuments??=[]).push({record:event,carrying,follows});
          standaloneMarkers.delete(track);
        }
      }

      // Keep every dated rule action alongside its own bill, never a second pole.
      for(const [billKey,rules] of houseRules){
        const bill=positions.get(billKey);
        if(bill?.node==='house-floor-access'&&!bill.edgeDock)
          cluster(bill.node,billKey).houseRules=[...rules.values()];
        else for(const record of rules.values())
          if(record.sharedActs?.some(act=>selectedActs.has(act)))stages.push(record);
      }
      // Legacy Ukraine floor-access records stay on their own node after passage to the chamber.
      for(const action of [...(liveRule?[liveRule]:[]),...ukraineActions]){
        const lifecycle=action.record.ukraineBadge.retireBeforeEdge;
        if(retiresOn(action.record,action.record.ukraineBadge,'ukraine'))continue;
        const bill=positions.get('ukraine');
        const group=cluster(lifecycle?bill?.node??action.node:action.node??chipNode('ukraine'),'ukraine');
        (group.ukraineActions??=[]).push(lifecycle&&bill?{...action,via:bill.via,entryFrom:bill.entryFrom,cause:bill.record}:action);
      }
      for(const record of trainStages){
        const stage=record.stageBadge,group=cluster(stage.dock,record.lane);
        (group.stages??=[]).push(record);
      }
      for(const [key,token] of chips)token.hidden=!positions.has(key);
      const references=new Map(),edgeEvents=new Map();
      const activeRecordIds=new Set(records.map(record=>record.id));
      const shownEvidence=new Set([...carriedRecords,...activeRecordIds]);
      if(stop.today)for(const id of through.flatMap(step=>step.records)){
        if(data.replayEvidence[id]?.eventDayOnly&&byId.get(id)?.date===currentDate)shownEvidence.add(id);
      }
      for(const id of shownEvidence){
        const prior=byId.get(id)?.supersedesBadge;
        if(prior)shownEvidence.delete(prior);
      }
      const evidenceIds=[...shownEvidence].sort((a,b)=>evidenceOrder.get(a)-evidenceOrder.get(b));
      for(const id of evidenceIds){
        const record=byId.get(id),meta=data.replayEvidence[id];
        if(meta?.eventDayOnly&&record.date!==currentDate)continue;
        for(const piece of (meta?.showIcon===false?[]:meta?.pieces??[])){
          if(!pieceInScope(piece))continue;
          // A past-step contribution can still be in the text without being another current badge.
          if(meta.carryOnlyAtBillNode&&chipNode(data.replayPieces[piece].billColor)!==meta.carryOnlyAtBillNode)continue;
          if(meta.edge){
            // The inbox is the document; bill-trail copies identify what it references.
            // Do not draw another stack for those same references at the inbox node.
            if(meta.icon==='letter'&&pieces.get('sec618')?.record===id)continue;
            if(!edgeEvents.has(meta.edge))edgeEvents.set(meta.edge,[]);
            edgeEvents.get(meta.edge).push({record,meta,piece});
          }else{
            if(!references.has(piece))references.set(piece,[]);
            references.get(piece).push({record,icon:meta.icon,carried:!activeRecordIds.has(id)});
          }
        }
      }
      for(const record of records.filter(event=>event.processLink&&!event.processLink.handoff))for(const node of record.processLink.nodes){
        document.getElementById('flow-'+node).classList.add('replay-active');
      }
      for(const {record,law} of publicLaws.values()){
        const node=flowById.get(law.node);
        const badge=color(btn(null,'event',record.id,'replay-icon replay-enacted-law'),law.billKey);
        const code='Pub. L. '+law.publicLaw;
        codedIcon(badge,'law',code,'public-law-code');
        badge.setAttribute('aria-label','Became law · '+code);
        badge.setAttribute('aria-haspopup','dialog');
        badge.title='Became law · '+code;
        dockBadge('law:'+law.publicLaw,badge,node,record.id);
      }
      for(const event of signingConnectors.values()){
        const code=event.boardMarker.connector,node=flowById.get(event.processLink.nodes[0]);
        const badge=color(btn(null,'event',event.id,'replay-icon replay-signing-connector'),event.boardMarker.billKey);
        badge.append(iconFace('signing'));
        badge.title='Signs · '+event.boardMarker.code;
        badge.setAttribute('aria-label',badge.title);
        badge.setAttribute('aria-haspopup','dialog');
        dockGateVote('signing-connector:'+event.id,badge,node,event.id,code);
      }
      const standaloneGateVotes=[];
      const appended=new Map([...standaloneMarkers.values()].filter(event=>event.boardMarker.appendTo)
        .map(event=>[event.boardMarker.appendTo,event]));
      for(const event of standaloneMarkers.values()){
        if(event.boardMarker.appendTo&&[...standaloneMarkers.values()].some(parent=>parent.id===event.boardMarker.appendTo))continue;
        const node=flowById.get(event.processLink.nodes[0]);
        const {icon,label}=event.boardMarker;
        if(event.boardMarker.code){
          const badge=documentBadge(event);
          const options={via:event.processLink.edges,motionKey:event.boardMarker.motionKey};
          const {codeOnly,edge,voteLabel}=event.boardMarker;
          const companion=appended.get(event.id);
          if(companion){
            const note=documentBadge(companion);
            flow.append(badge,note);
            const {x,y}=dockRow(node,badge.offsetWidth+5+note.offsetWidth,Math.max(badge.offsetHeight,note.offsetHeight));
            place('event:'+event.id,badge,node,x,y,event.id,options.via,options.motionKey);
            place('event:'+companion.id,note,node,x+badge.offsetWidth+5,y,companion.id);
          }else if(edge&&event.recordedVote&&codeOnly&&voteLabel){
            // The measure stays a document. The recorded vote is separate evidence on the wire.
            dockBadge('document:'+event.id,badge,node,event.id,options);
            const ballot=documentBadge({...event,boardMarker:{...event.boardMarker,icon:'vote',label:voteLabel,codeOnly:false}});
            standaloneGateVotes.push({event,badge:ballot,node,edge,options:{}});
          }else if(edge&&event.recordedVote)standaloneGateVotes.push({event,badge,node,edge,options});
          else dockBadge('event:'+event.id,badge,node,event.id,options);
          continue;
        }
        const marker=tagActs(btn(null,'event',event.id,'replay-icon replay-draft-amendment'),actsForRecord(event));
        marker.append(iconFace(icon));
        window.FlockCustody.flagConduct(marker,event);
        if(event.boardMarker.watch)addWatchFlag(marker);
        marker.title=label+' · No bill or formal amendment number verified'+(event.boardMarker.watch?' · On the watch list':'');
        marker.setAttribute('aria-label',marker.title);
        marker.setAttribute('aria-haspopup','dialog');
        dockBadge('event:'+event.id,marker,node,event.id);
      }
      const forecastPieces=[...forecastPiecesFor(prediction)];
      for(const marker of scheduledDocuments){
        if(!completedRecords.has(marker.resolvedBy)&&!reachedScheduleResult(marker.id)&&
           marker.announced&&marker.announced<=currentDate&&currentDate<=marker.date&&
           predictionActs(marker).some(act=>selectedActs.has(act))&&!forecastPieces.some(item=>item.id===marker.id))
          forecastPieces.push(marker);
      }
      for(const marker of forecastPieces){
        const stage=document.getElementById('flow-'+marker.node);
        stage.classList.add('replay-projected');
        const node=flowById.get(marker.node);
        if(marker.agenda){
          const badge=tagActs(btn(null,'event',marker.id,'replay-icon replay-forecast-piece'),predictionActs(marker));
          badge.append(iconFace(marker.icon),el('span',marker.label));
          badge.title=marker.label+' · Vote not confirmed';
          badge.setAttribute('aria-haspopup','dialog');
          dockBadge('event:'+marker.id,badge,node,marker.id);
          continue;
        }
        if(marker.document){
          const record=byId.get(marker.id);
          const badge=documentBadge(record,'button',true);
          badge.classList.add('replay-forecast-piece','replay-package-scheduled');
          const key=record.boardMarker.billKey,bill=positions.get(key);
          if(record.boardMarker.trainPosition==='tail'&&bill?.node===node.id&&!bill.edgeDock){
            const group=cluster(node.id,key);
            (group.scheduledTail??=[]).push({record,badge});
          }else dockBadge('event:'+marker.id,badge,node,marker.id);
          continue;
        }
        const kind=marker.icon??'vote';
        const vehicle=marker.packageRoute||marker.scheduled?packageForecast:null;
        const markerActs=predictionActs(marker);
        const piece=color(btn(null,'event',marker.packageRoute??marker.id,'replay-icon replay-forecast-piece'),forecastBillColor(marker),markerActs);
        if(vehicle){
          piece.classList.add('replay-package');
          const caption=marker.scheduled?'Scheduled · Procedural vote':'Forecast · '+prediction.label;
          const bill=el('strong',vehicle.bill,'replay-package-bill');
          if(marker.scheduled){
            const vote=el('span',null,'replay-package-caption replay-vote-bill');
            vote.append(iconFace('vote'),bill);
            vote.firstElementChild.title=iconDefinitions['scheduled-vote'];
            piece.append(vote,el('span',caption,'replay-package-caption'));
          }else piece.append(el('span',caption,'replay-package-caption'),bill);
          piece.append(
            el('span',marker.scheduled?'A vote on limiting debate before taking up the bill, not on bill passage.':
              marker.packageRoute==='package-forecast-funding'?'Temporary funding extension without the defense bill in this scenario.':
              'Temporary funding plus the defense bill, if Congress combines them.','replay-package-context'));
          piece.classList.toggle('replay-package-scheduled',!!marker.scheduled);
          if(vehicle.watch)addWatchFlag(piece);
          if(markerActs.length>1)piece.append(actPills(markerActs));
        }else piece.append(iconFace(kind));
        if(kind==='draft'){
          piece.classList.add('replay-forecast-text');
          piece.append(el('span',defenseActCode,'forecast-act-code'),el('span','·'),
            el('span','Watch for a new draft'));
        }
        if(kind==='vote'&&!vehicle){
          piece.classList.add('replay-forecast-ballot');
          const namespace=marker.bill??defenseActCode;
          piece.append(el('span',namespace,marker.bill?'vote-bill-code':'vote-act-code'),el('span','·','vote-bill-divider'));
          piece.append(el('span','Forecast: '+(marker.id==='next-house'?'House':'Senate')+(marker.first?' votes first':' vote')));
        }
        piece.title=vehicle?(marker.scheduled?'Scheduled Senate procedural vote on '+vehicle.bill+'; not a passage vote. The bill could carry a government funding extension or other provisions.':
          'Forecast for '+vehicle.bill+' · '+prediction.label+'. No replacement text confirmed.'):
          'Forecast, not scheduled: '+(marker.first?marker.chamber+' votes first in this scenario':
            marker.chamber?'Possible '+marker.chamber+' vote on '+(marker.bill??defenseActCode)+' on '+pretty(currentDate)+'. '+
              (marker.bill?'':'No bill number confirmed for this scenario. ')+prediction.label:prediction.label);
        if(kind==='draft'){
          piece.title=defenseActCode+' · Watch for a new compromise draft. No bill number or release date confirmed.';
          flagWatchReason(piece,byId.get(marker.id)?.watchReason);
        }
        piece.setAttribute('aria-label',piece.title+(piece.querySelector('.bill-watch-flag')?' · On the watch list':''));
        piece.setAttribute('aria-haspopup','dialog');
        // Expose the procedural lead-up without changing any wire or implying
        // that the projected steps occurred. Documented steps keep their style.
        const colorForecastEdge=element=>{
          if(!element)return;
          tagActs(element,[...scopeOf(element),...markerActs]);
          if(element.matches('.decision-wire')){
            const color=element.dataset.actColor;
            element.style.setProperty('--forecast-arrow','url(#arr-forecast'+(color==='neutral'?'':'-'+color)+')');
          }
        };
        for(const code of marker.lead??[]){
          const wire=routePaths.get(code);
          if(!wire)continue;
          wire.classList.add('replay-forecast-lead');
          edgeLabels.get(code)?.classList.add('replay-forecast-lead');
          colorForecastEdge(wire);colorForecastEdge(edgeLabels.get(code));
          for(const id of [wire.dataset.from,wire.dataset.to])
            document.getElementById('flow-'+id)?.classList.add('replay-projected');
        }
        // Forecast tokens are hypothetical. They never alter or replace a documented chip.
        if(marker.edge&&edgeLabels.has(marker.edge)){
          routePaths.get(marker.edge)?.classList.add('replay-forecast-edge');
          edgeLabels.get(marker.edge).classList.add('replay-forecast-edge');
          colorForecastEdge(routePaths.get(marker.edge));colorForecastEdge(edgeLabels.get(marker.edge));
          piece.dataset.edgeDock=marker.edge;
        }
        if(marker.packageRoute)piece.dataset.packageNode=node.id;
        const key=vehicle?'funding:vehicle':'forecast:'+(prediction.votes?marker.id:index);
        dockBadge(key,piece,node,vehicle?'funding-vehicle':prediction.label);
      }
      for(const old of flow.querySelectorAll('.replay-piece'))old.remove();
      for(const [id,move] of pieces){
        const piece=data.replayPieces[id];
        const anchored=piece.filedAmendment?(positions.get(piece.billColor)?.node??move.node):move.node;
        cluster(move.edgeDock?'@'+move.edgeDock:anchored,piece.billColor).pieces.push({id,move,piece});
      }
      for(const [nodeId,groups] of clusters){
        const node=nodeId.startsWith('@')?receiptDock(nodeId.slice(1)):flowById.get(nodeId);
        // Dock from the bottom up, so the oldest bill is highest on the shared 2S pole.
        const orderedGroups=nodeId==='senate-committee'?[...groups].reverse():groups;
        for(const [key,group] of orderedGroups){
          const layout=[];
          function drawCell(item,...args){
            trainLead=group.version?'bill:'+key:undefined;
            try{item.draw(...args);}finally{trainLead=undefined;}
          }
          const representedText=group.version&&(group.version.textRecord??group.version.record);
          if(group.version)layout.push({width:98,draw:(x,top)=>chip(key,node,group.version,x,top)});
          for(const {id,move,piece} of group.pieces){
            const letterRef=id==='sec618',filedAmendment=!!piece.filedAmendment;
            const filing=filedAmendment?byId.get(move.record):null;
            const badge=color(btn(letterRef||filedAmendment?null:move.proposal?'Proposal · '+piece.label:piece.label,'event',
              letterRef?move.record:filedAmendment?filing.id:'provision-'+provisionStops.indexOf(scopeStop)+'-'+id,
              'replay-piece'+(letterRef?' replay-letter-inbox':filedAmendment?' replay-filed-amendment':move.proposal?' proposed':'')),key,actsForPiece(id));
            if(letterRef){
              const letter=data.letterRequests[move.record],count=letterReferenceCount(letter);
              const bubble=letterInboxCount(letter);
              bubble.setAttribute('aria-hidden','true');
              badge.append(iconFace('letter'),bubble);
              badge.style.width='36px';
              badge.title='Open signed letter · '+count+' references';
            }
            if(filedAmendment){
              amendmentFace(badge,piece.label,filing);
              const count=otherAmendmentSections(filing).reduce((n,g)=>n+g.codes.length,0);
              if(count){
                const more=el('span',String(count),'amendment-section-count');
                more.dataset.moreAmendmentSections='';
                more.title='Show '+count+' other sections of '+filing.amendmentCode;
                more.setAttribute('aria-hidden','true');
                badge.append(more);
              }
            }
            const family=data.billColors[key]?.label??proposalLabel;
            badge.dataset.piece=id;
            badge.setAttribute('aria-label',(letterRef?'Signed letter · ':'')+piece.label+' · '+family+' · '+piece.title);
            if(piece.watchReason){
              addWatchFlag(badge);
              badge.title=piece.watchReason;
              badge.setAttribute('aria-label',badge.getAttribute('aria-label')+' · On the watch list');
            }
            if(letterRef){
              badge.setAttribute('aria-label',badge.title);
              flagWatchReason(badge,byId.get(move.record)?.watchReason);
            }
            badge.setAttribute('aria-haspopup','dialog');
            layout.push({width:letterRef||filedAmendment?parseFloat(badge.style.width):move.proposal?112:54,evidenceDate:filing?.date,
              watchPriority:!letterRef&&!filedAmendment&&!move.proposal&&Number.isInteger(piece.billWatchPriority)&&piece.billWatchPriority>0?piece.billWatchPriority:null,
              draw:(x,rowTop,linked,rank)=>{
              if(linked)badge.classList.add('board-linked-provision');
              if(rank){
                badge.dataset.watchRank=String(rank);
                const bubble=el('span',String(rank),'board-section-rank');
                bubble.setAttribute('aria-hidden','true');
                badge.append(bubble);
                badge.setAttribute('aria-label',badge.getAttribute('aria-label')+' · Section priority '+rank);
              }
              flow.append(badge);
              place('piece:'+id,badge,node,x,rowTop,letterRef||filedAmendment?move.record:JSON.stringify(move),move.via,undefined,move.entryFrom,move.record);
            }});
          }
          // Keep one letter per record and bill trail, even when it cites several sections there.
          const placedScopedLetters=new Set();
          for(const {id} of group.pieces){
            const timeline=[...(references.get(id)??[]),...(trainEvidence.get(id)??[])]
              .sort((a,b)=>evidenceOrder.get(a.record.id)-evidenceOrder.get(b.record.id));
            for(const {record,icon:kind,carried,trainCopy} of timeline){
              // The current book-and-code badge represents this published version.
              // Earlier releases remain in their own timeline stops and source records.
              if(kind==='draft'&&record.id===representedText)continue;
              if(kind==='letter'){
                if(placedScopedLetters.has(record.id))continue;
                placedScopedLetters.add(record.id);
              }
              const icon=eventIcon(record,kind,id,null,carried);
              const key='event:'+record.id+':'+id;
              if(trainCopy)icon.dataset.trainEvent=key;
              layout.push({width:parseFloat(icon.style.width)||(icon.classList.contains('replay-amendment-section')?68:32),
                evidenceDate:record.date,draw:(x,top)=>{
                const markKey=trainCopy?'train-'+key+':'+id:key;
                place(markKey,icon,node,x,top,record.id);
                icon.dataset.piece=id;
                flow.append(icon);
                if(icon.classList.contains('replay-scoped-letter'))registerLetterParts(icon,markKey,node,record.id);
              }});
            }
          }
          for(const record of group.stages??[]){
            layout.push({width:ukraineBadgeWidth(record),evidenceDate:record.date,eventOrder:evidenceOrder.get(record.id),draw:(x,y)=>{
              const badge=ukraineActionBadge(record);
              flow.append(badge);
              place('event:'+record.id,badge,node,x,y,record.id);
            }});
          }
          const otherChanges=byId.get(representedText)?.verifiedOtherChanges;
          if(otherChanges?.length){
            const more=color(btn('Other changes','event','bill-version-'+representedText,'replay-piece replay-other-changes'),key);
            const count=el('span',String(otherChanges.length),'amendment-section-count');
            more.dataset.moreAmendmentSections='';
            more.append(count);
            more.title='Open '+otherChanges.length+' other verified changes in this version';
            layout.push({width:96,draw:(x,top)=>{
              place('more-changes:'+key,more,node,x,top,representedText);
              flow.append(more);
            }});
          }
          const gap=5;
          // Keep the bill and its provision labels first, then show dated records in order of appearance.
          const ranked=group.version?layout.slice(1).filter(item=>item.watchPriority!==null&&item.watchPriority!==undefined)
            .sort((a,b)=>a.watchPriority-b.watchPriority):[];
          const ranks=new Map(ranked.map((item,index)=>[item,index+1]));
          const documents=(group.inlineDocuments??[]).map(({record,carrying,follows})=>({
            tail:record.boardMarker.trainPosition==='tail',chronological:!!record.boardMarker.dockWithBill,
            evidenceDate:record.date,eventOrder:evidenceOrder.get(record.id),width:record.boardMarker.width??134,draw:(x,y)=>{
            const badge=documentBadge(record);
            const version=group.version;
            if(carrying){
              badge.querySelector('.ukraine-badge-label').textContent=record.boardMarker.carriedLabel;
              badge.dataset.event=record.boardMarker.carryAfter;
              badge.title='House-approved funding text · H.R. 1520';
              badge.setAttribute('aria-label',badge.title);
            }
            flow.append(badge);
            const bill=chips.get(key);
            if(record.boardMarker.retireBeforeEdge)badge.dataset.retireBeforeEdge=record.boardMarker.retireBeforeEdge;
            place('event:'+record.id,badge,node,x,y+(bill.offsetHeight-badge.offsetHeight)/2,
              record.id,follows?version.via:undefined,undefined,follows?version.entryFrom:undefined,
              follows?version.record:record.id);
          }}));
          const rest=[...layout.filter((item,index)=>!(group.version&&index===0)&&!ranks.has(item)),
            ...documents.filter(cell=>cell.chronological)]
            .sort((a,b)=>(a.evidenceDate??'').localeCompare(b.evidenceDate??'')||
              (a.eventOrder??-1)-(b.eventOrder??-1));
          const inline=documents.filter(cell=>!cell.chronological&&!cell.tail);
          const tail=documents.filter(cell=>!cell.chronological&&cell.tail);
          // A companion stays directly after its own rule, ahead of later
          // outcomes. For a retained proposal, change its status, not its slot.
          const ruleCells=(group.houseRules??[]).flatMap(record=>{
            const cells=[{
              width:ukraineBadgeWidth(record),draw:(x,y)=>{
                const badge=ukraineActionBadge(record,'button',record.date===currentDate);
                badge.dataset.ruleFor=key;
                flow.append(badge);
                place('event:'+record.id,badge,node,x,y,record.id);
              }
            }];
            const companion=byId.get(record.companionRecord);
            if(!companion)return cells;
            const marker=companion.boardMarker;
            const resolved=completedRecords.has(companion.retireAfter);
            if(resolved&&!marker.keepWhenResolved)return cells;
            cells.push({width:134,draw:(x,y)=>{
              const badge=documentBadge(companion);
              badge.classList.add('replay-conditional-document');
              badge.classList.toggle('replay-attachment-blocked',resolved);
              if(resolved){
                badge.querySelector('.ukraine-badge-label').textContent=marker.resolvedLabel;
                badge.title=marker.resolvedTitle;
                badge.setAttribute('aria-label',badge.title);
              }
              const arrow=svgEl('svg',{class:'replay-conditional-arrow',viewBox:'0 0 36 20','aria-hidden':'true'});
              arrow.append(svgEl('path',{d:'M 3 17 C 6 2, 27 2, 32 17','stroke-dasharray':'2 3'}),
                svgEl('path',{d:resolved?'M 28 13 L 35 19 M 35 13 L 28 19':'M 27 14 L 32 17 L 35 12'}));
              badge.append(arrow);
              flow.append(badge);
              place('event:'+companion.id,badge,node,x,y,record.id);
            }});
            return cells;
          });
          const ordered=group.version?[layout[0],...inline,...ranked,...rest,...ruleCells]:rest;
          if(key==='ukraine'){
            // A bill-led train stays on one row, regardless of length.
            const rows=[ordered],keepSetupTogether=!!group.version||node.id==='senate-floor-access';
            for(const {record,via,state,entryFrom,cause} of group.ukraineActions??[]){
              let row=rows.at(-1);
              const cell={width:ukraineBadgeWidth(record),draw:(x,y)=>{
                const badge=ukraineActionBadge(record,'button',record.date===currentDate);
                const rule=isDebateRule(record.ukraineBadge.kind);
                flow.append(badge);
                if(record.ukraineBadge.retireBeforeEdge)badge.dataset.retireBeforeEdge=record.ukraineBadge.retireBeforeEdge;
                place('event:'+record.id,badge,node,x,y,state??record.id,via,rule?'document:hres518':undefined,entryFrom,cause??state??record.id);
              }};
              if(!keepSetupTogether&&row.length>=3){row=[];rows.push(row);}
              row.push(cell);
            }
            rows.at(-1).push(...tail);
            // dockRow grows upwards; place the last visual row first.
            for(const row of rows.reverse()){
              const rowWidth=row.reduce((sum,item)=>sum+item.width,0)+gap*(row.length-1);
              const dock=dockRow(node,rowWidth,34);
              let x=dock.x;
              for(const item of row){drawCell(item,x,dock.y);x+=item.width+gap;}
            }
            continue;
          }
          ordered.push(...tail,...(group.scheduledTail??[]).map(({record,badge})=>({
            width:134,draw:(x,y)=>{
              flow.append(badge);
              place('event:'+record.id,badge,node,x,y,record.id);
            }
          })));
          if(!ordered.length)continue;
          const width=ordered.reduce((sum,item)=>sum+item.width,0)+gap*Math.max(0,ordered.length-1);
          const {x,y}=dockRow(node,width,nodeId==='senate-committee'?31:34);
          // Every train starts at its card's left edge, including standalone evidence.
          let left=x;
          for(const item of ordered){
            const rank=ranks.get(item);
            drawCell(item,left,y,rank===1,ranked.length>1?rank:null);
            left+=item.width+gap;
          }
        }
      }
      for(const record of records){
        if(!record.stageBadge||isInlineHouseRule(record.stageBadge)||record.stageBadge.keepInTrain||record.stageBadge.keepAtGate)continue;
        const stage=record.stageBadge;
        if(stage.kind==='vote'&&stage.edge)gateVotes.push({record,node:stage.dock});
        else stages.push(record);
      }
      for(const record of stages){
        const badge=ukraineActionBadge(record);
        dockBadge('event:'+record.id,badge,flowById.get(record.stageBadge.dock),record.id);
      }
      for(const {record,node} of gateVotes){
        const code=(record.ukraineBadge??record.stageBadge).edge,wire=routePaths.get(code);
        const owner=flowById.get(node??wire?.dataset.from??chipNode('ukraine'));
        const badge=ukraineActionBadge(record,'button',record.date===currentDate);
        const stage=record.stageBadge;
        if(stage?.holdUntil){
          badge.dataset.holdUntil=stage.holdUntil;
          if(!completedRecords.has(stage.holdUntil)){
            const hand=committeeHoldHand();
            hand.dataset.committeeHold='';
            badge.append(hand);
            badge.title+=' · '+hand.title;
            badge.setAttribute('aria-label',badge.title);
          }
        }
        if(!dockGateVote('event:'+record.id,badge,owner,record.id,code,stage?.gateBelowLabel))
          dockBadge('event:'+record.id,badge,owner,record.id);
      }
      for(const {event,badge,node,edge,options} of standaloneGateVotes)
        if(!dockGateVote('event:'+event.id,badge,node,event.id,edge,true,options))
          dockBadge('event:'+event.id,badge,node,event.id,options);
      for(const [code,entries] of edgeEvents){
        const edge=paths.find(e=>e.code===code),label=edgeLabels.get(code);
        if(!edge||!label)continue;
        markTrailEdge(code);
        const letters=groupEdgeLetters(entries);
        if(letters.length)showEdgeLetters(edge,letters,dockRow);
        const loose=entries.filter(({meta})=>meta.icon!=='letter');
        for(const {record,meta,piece} of loose){
          const icon=eventIcon(record,meta.icon,piece,meta.actorLabel);
          icon.classList.add('replay-edge-icon');
          const key='event:'+record.id+':'+piece,node=flowById.get(edge.to);
          icon.dataset.edgeDock=code;
          if(meta.icon!=='vote'||!record.rollCall||!dockGateVote(key,icon,node,record.id,code))dockBadge(key,icon,node,record.id);
        }
      }
      // Numbered published documents count too, even when they are not moving bill chips.
      const liveDocuments=new Set([...currentMarks.values()].flatMap(({element})=>{
        const key=element.dataset.billColor;
        return element.dataset.documentCode&&element.dataset.documentCode===data.billColors[key]?.label?[key]:[];
      }));
      for(const [key,{group,item}] of billKeyLabels){
        const token=chips.get(key);
        if(key===packageForecast.color&&prediction?.packageRoute){
          const scope=predictionActs(prediction);
          tagActs(item,scope);
          item.querySelector('.board-key-act').replaceChildren(actPills(scope));
        }
        group.hidden=!billInScope(key)||(key==='proposal'?false:key===packageForecast.color?!prediction?.packageRoute:!liveDocuments.has(key)&&(!token||token.hidden||token.dataset.billColor!==key));
      }
      for(const id of clusters.keys())document.getElementById('flow-'+id)?.classList.add('replay-trail');
      for(const [code] of receiptDocks){
        const wire=routePaths.get(code);
        if(wire.classList.contains('replay-trail'))continue;
        const length=wire.getTotalLength();
        const trace=svgEl('path',{d:wire.getAttribute('d'),class:'decision-wire replay-receipt-trace replay-trail'});
        trace.style.strokeDasharray=(length*receiptFraction)+' '+length;
        wires.append(trace);
      }
      // Editorial attention changes independently of the recorded legislative path.
      // Replay the watch decisions for this date, without rewriting previous stops.
      const watchDecisions=new Map();
      for(const review of data.watchReviews??[]){
        if(review.from>currentDate)continue;
        for(const id of review.retire??[])watchDecisions.set(id,null);
        for(const [id,reason] of Object.entries(review.add??{}))watchDecisions.set(id,reason);
      }
      for(const [id,reason] of watchDecisions){
        const badge=currentMarks.get(id)?.element;
        if(!badge)continue;
        const existing=badge.querySelector(':scope > .bill-watch-flag');
        if(!reason&&existing){
          existing.remove();
          const label=badge.getAttribute('aria-label')?.replace(/ · On the watch list$/,'');
          if(label){badge.setAttribute('aria-label',label);badge.title=label;}
        }else if(reason&&!existing)flagWatchReason(badge,reason);
      }
      if(!flowScroll.hidden)orderBillLegend();
      updateBillFilters({redrawSources:false});
      const oldWidth=boardWidth(),oldTop=trainTop,oldBottom=trainBottom;
      trainWidth=Math.max(0,...dockedRows.map(row=>row.x+row.w+24));
      // Tall badge stacks can extend above the authored SVG's zero.
      // Fit the real contents, not only the background diagram.
      trainTop=Math.min(0,...dockedRows.map(row=>row.y-12));
      trainBottom=Math.max(flowHeight,...dockedRows.map(row=>row.y+row.h+12));
      flow.style.width=boardWidth()+'px';
      if(camera){
        // An Act toggle can shorten the longest train. Keep the previous
        // scroll extent so the browser cannot clamp the reader's view.
        boardSpace.style.width=Math.max(camera.width,boardWidth()*scale+2*boardPadX)+'px';
        boardSpace.style.height=Math.max(camera.height,boardPadY+trainBottom*scale+panningRoom()[1])+'px';
        flowScroll.scrollLeft=camera.left;
        flowScroll.scrollTop=camera.top;
      }else if(boardWidth()!==oldWidth||trainTop!==oldTop||trainBottom!==oldBottom){
        zoom(fitMode?minimumScale():scale,fitMode);
      }
      if(snap&&!preview)revealTimelineDate(index);
      const active=flowById.get(prediction?.node??records[0]?.processLink?.nodes.at(-1)??'draft');
      const forecastDocks=prediction?[...currentMarks.values()].map(mark=>mark.element)
        .filter(element=>element.classList.contains('replay-forecast-piece')):[];
      const centerX=forecastDocks.length?forecastDocks.reduce((sum,dock)=>sum+dock.offsetLeft+dock.offsetWidth/2,0)/forecastDocks.length:active.left+128;
      const centerY=forecastDocks.length?forecastDocks.reduce((sum,dock)=>sum+dock.offsetTop+dock.offsetHeight/2,0)/forecastDocks.length:active.top+50;
      if(pan&&!fitMode&&!stop.today)flowScroll.scrollTo({
        left:Math.max(0,centerX*scale+boardPadX-flowScroll.clientWidth/2),
        top:Math.max(0,centerY*scale+boardPadY-flowScroll.clientHeight/2),
        behavior:'instant'
      });
      for(const token of chips.values())token.classList.remove('replay-static-change');
      let lastOrigin=sameStopRepaint?currentMarks:previousMarks;
      if(repeatForecast){
        // A separate date deserves a fresh arrival for its forecast badges,
        // not a replay of historical records still sitting on the board.
        lastOrigin=new Map(previousMarks);
        for(const [key,mark] of currentMarks)
          if(mark.element.classList.contains('replay-forecast-piece'))lastOrigin.delete(key);
      }
      for(const marker of scheduledDocuments){
        const mark=currentMarks.get('event:'+marker.id);
        if(mark&&prediction?.id!==marker.id)mark.contextOnly=true;
      }
      animateMarks(lastOrigin,{animate,exitBadges});
      for(const mark of currentMarks.values()){mark.height=mark.element.offsetHeight;mark.width=mark.element.offsetWidth;}
      previousMarks=currentMarks;
      const showTodayAgenda=stop.today||(!preview&&!prediction&&currentDate===todayStop.date&&
        index===inScopeHistory(offsets[todayIndex]).at(-1));
      custody.setFrame(through, stop, animate, currentDate, showTodayAgenda);
      queueTextSources(!staticSources);
    }
    function nearestStop(){
      const at=Number(slider.value),visible=orderedStops();
      let nearest=visible.includes(selected)?selected:todayLanding();
      for(const i of visible)
        if(Math.abs(at-Number(sliderPosition(i)))<Math.abs(at-Number(sliderPosition(nearest))))nearest=i;
      return nearest;
    }
    slider.addEventListener('input',()=>{
      const index=nearestStop();
      if(index!==boardIndex||index!==selected)showTimelineFrame(index,{snap:false,animate:false,staticSources:true});
    });
    slider.addEventListener('change',()=>{
      selectTimelineDay(nearestStop());
    });
    slider.addEventListener('keydown',event=>{
      const direction={ArrowLeft:-1,ArrowDown:-1,ArrowRight:1,ArrowUp:1};
      if(event.key==='Home'||event.key==='End'){
        event.preventDefault();jumpTimelineBoundary(event.key==='End');
      }else if(event.key in direction){
        event.preventDefault();selectFromTimeline(relativeStop(direction[event.key]));
      }
    });
    function relativeStop(direction){
      const order=orderedStops(true,historicAgenda(stops[selected]?.prediction));
      const current=order.indexOf(selected);
      if(current>=0)return order[Math.max(0,Math.min(order.length-1,current+direction))];
      // The phone can keep the calendar-only Today row selected even when
      // a recorded Today stop replaced it in the normal arrow order.
      const day=offsets[selected];
      return direction<0?order.findLast(i=>offsets[i]<=day):order.find(i=>offsets[i]>day);
    }
    function endMobileReplayState(){
      if(!mobileReplayRunning)return;
      mobileReplayRunning=false;
      refreshPlayButton();
    }
    function cancelDayReplay(){
      endMobileReplayState();
      stopOverflowWatch();
      overflowAction=null;
      if(dayReplayTimer!==null)clearTimeout(dayReplayTimer);
      dayReplayTimer=null;
      custody.endActivityReplay();
      previewingLatest=false;
      const deferred=deferDaySources;
      deferDaySources=false;
      return deferred;
    }
    function boardSettleDelay(){
      // Wait for the full visible board sequence, including dock and pole phases.
      if(flowScroll.hidden)return Math.max(50,custody.remainingMotion()+24);
      const motion=flow.getAnimations({subtree:true}).reduce((longest,animation)=>{
        const end=animation.effect?.getComputedTiming().endTime;
        return Number.isFinite(end)?Math.max(longest,end-(animation.currentTime??0)):longest;
      },0);
      return Math.max(50,motion+24);
    }
    function fitVisibleBoard(){
      if(flowScroll.hidden)custody.fit();
      else fitBoardView();
    }
    function afterBoardSettles(done,extra=0){
      if(!extra&&reducedMotion.matches){done();return;}
      dayReplayTimer=setTimeout(()=>{
        dayReplayTimer=null;
        done();
      },boardSettleDelay()+extra);
    }
    // Use exactly the same adjacent recorded stops as the arrows. Do not
    // interpolate between two distant same-day snapshots: that loses the
    // intermediate badge, gate, and train phases, especially in rewind.
    function playNavigationPath(frames){
      const action={from:selected,frames:[...frames]};
      cancelDayReplay();
      hideOffscreenActivity();
      overflowAction=action;
      timelineFollowsSelection=true;
      const advance=()=>{
        dayReplayTimer=null;
        const next=frames.shift();
        showTimelineFrame(next,{dayReplay:true,enforceActs:false,watchAction:action});
        if(frames.length)afterBoardSettles(advance);
        else focusReplayStep();
      };
      advance();
    }
    function playSameDaySelection(target){
      if(offsets[target]!==offsets[selected])return false;
      const order=inScopeHistory(offsets[target]);
      const from=order.indexOf(selected),to=order.indexOf(target);
      if(from<0||to<0||from===to)return false;
      const path=to>from?order.slice(from+1,to+1):order.slice(to,from).reverse();
      playNavigationPath(reducedMotion.matches?[target]:path);
      return true;
    }
    function playFrames(frames,{before,openingSpread=false,preview=false,replaySources=false,fitOnFinish=false,userReplay=false}={}){
      cancelDayReplay();
      const action=userReplay?{from:selected,origin:before,frames:[...frames],preview}:null;
      if(action)overflowAction=action;
      const finish=()=>{
        if(!recoveryAction)fitVisibleBoard();
        endMobileReplayState();
      };
      mobileReplayRunning=true;
      refreshPlayButton();
      previewingLatest=preview;
      deferDaySources=true;
      if(replaySources&&textSourcesToggle.getAttribute('aria-pressed')==='true'){
        sourceOverlay.classList.add('text-source-pins-replaying');
        for(const pin of sourcePins.values())for(const motion of pin.getAnimations())motion.cancel();
      }
      queueTextSources();
      const frame=()=>{
        dayReplayTimer=null;
        const last=frames.length===1;
        if(last&&!preview)deferDaySources=false;
        showTimelineFrame(frames.shift(),{enforceActs:false,dayReplay:true,preview,
          repaint:last&&!preview,watchAction:action});
        if(!frames.length){
          if(preview)afterBoardSettles(()=>{
            stopOverflowWatch();
            previewingLatest=false;
            deferDaySources=false;
            showTimelineFrame(selected,{repaint:true,enforceActs:false,animate:false,dayReplay:true,keepCalendar:true});
            if(fitOnFinish)finish();else endMobileReplayState();
          },650);
          else afterBoardSettles(fitOnFinish?finish:endMobileReplayState);
          return;
        }
        if(reducedMotion.matches)frames=[frames.at(-1)];
        dayReplayTimer=setTimeout(frame,boardSettleDelay());
      };
      const begin=()=>{
        if(before!==undefined&&!reducedMotion.matches)
          showTimelineFrame(before,{animate:openingSpread,enforceActs:false,dayReplay:true,preview});
        if(reducedMotion.matches){frames=[frames.at(-1)];frame();}
        else if(openingSpread&&before!==undefined)dayReplayTimer=setTimeout(frame,boardSettleDelay());
        else frame();
      };
      begin();
    }
    function playRecordedDay(events,{openingSpread=false,preview=false,replaySources=false,fitOnFinish=false,userReplay=false}={}){
      const day=offsets[events[0]];
      const before=orderedStops().findLast(i=>!stops[i].prediction&&!stops[i].today&&offsets[i]<day);
      playFrames([...events],{before,openingSpread,preview,replaySources,fitOnFinish,userReplay});
    }
    function playableDay(){
      const today=offsets[todayIndex];
      if(data.backbone?.nativeVersion)
        return activitiesOnDay(today).size?inScopeHistory(today):[];
      const date=[...historyByDay.keys()].reverse().find(day=>day<=today&&inScopeHistory(day).length);
      return date===undefined?[]:inScopeHistory(date);
    }
    function refreshPlayButton(){
      const isToday=offsets[selected]===offsets[todayIndex];
      const events=playableDay();
      const latest=events.length?offsets[events[0]]:null;
      const quietToday=!!data.backbone?.nativeVersion&&isToday&&!events.length;
      if(matchMedia('(max-width:760px)').matches){
        const direction=offsets[selected]<offsets[todayIndex]?'future':'past';
        const state=mobileReplayRunning?'pause':isToday?'replay':direction;
        const label=state==='pause'?'Pause replay':state==='replay'?(quietToday?'No recorded activity today':'Replay day'):'Jump to today';
        todayButton.setAttribute('aria-label',label);
        todayButton.dataset.mobileAction=state;
        const todayTurn='M-4 15v-4a8 8 0 0 1 16 0v4m-3-3 3 3 3-3';
        const todayDots='<path d="M-4 20.5h.01M-.5 20.5h.01M24.5 20.5h.01M28 20.5h.01"/>';
        const todayTick='<path d="M3 20.5h18m-9-2.5v5"/>';
        const shape={
          replay:'<path d="M19.5 8a8 8 0 1 0 .1 8M19.5 3v5h-5"/>',
          pause:'<path d="M9 5v14m6-14v14"/>',
          future:'<path d="'+todayTurn+'"/>'+todayTick+todayDots,
          past:'<path d="'+todayTurn+'" transform="translate(24 0) scale(-1 1)"/>'+todayTick+todayDots,
        }[state];
        // Widen the jump SVG's box, not its scaling: the arc remains the
        // same eight-unit radius as Replay while the landing tick stays centered.
        const jump=state==='future'||state==='past';
        todayButton.innerHTML='<svg viewBox="'+(jump?'-6 0 36 24':'0 0 24 24')+'"'+(jump?' style="width:27px"':'')+
          ' aria-hidden="true" focusable="false">'+shape+'</svg>';
        todayButton.append(el('span',label,'flow-path-text'));
        todayButton.disabled=state==='replay'&&!events.length;
        todayButton.title=todayButton.disabled?'No recorded activity to replay on this day.':label;
      }else{
        todayButton.removeAttribute('aria-label');
        delete todayButton.dataset.mobileAction;
        if(mobileReplayRunning){
          todayButton.textContent='Pause replay';
          todayButton.title='Pause replay';
          todayButton.disabled=false;
          return;
        }
        todayButton.textContent=isToday?(quietToday?'No activity today':'Replay day'):'Jump to today';
        todayButton.disabled=isToday&&latest===null;
        todayButton.title=!isToday?'Jump to today, Eastern time':quietToday?'No recorded activity to replay today.':latest===null?
          'No recorded activity matches these Act filters.':latest===offsets[todayIndex]?
          'Replay today’s recorded activity': 'No recorded activity today. Replay the latest recorded day, '+pretty(eventDate(stops[events[0]]))+'.';
      }
    }
    function playOnLoad(){
      const events=inScopeHistory(offsets[todayIndex]);
      if(!events.length){
        showTimelineFrame(todayIndex);
        if(!narrowBoard.matches)fitVisibleBoard();
        return;
      }
      // Desktop starts with the same whole-board view as the Fit control,
      // once the opening sequence has laid out the final train.
      playRecordedDay(events,{openingSpread:true,fitOnFinish:!narrowBoard.matches});
    }
    function selectTimelineDay(index){
      if(index===undefined)return;
      timelineFollowsSelection=true;
      const day=offsets[index],stop=stops[index];
      // A forecast marker selects that scenario, not the other scenarios beside it.
      const candidates=stop.prediction&&!stop.prediction.scheduled?[]:
        stop.prediction?.scheduled?inScopeScheduled(day):inScopeHistory(day);
      const target=candidates.at(-1)??(index===todayIndex?todayLanding():index);
      // Repaint even on the same stop to clear any in-flight replay effects.
      showTimelineFrame(target,{animate:false,repaint:true,staticSources:true});
      if(day===offsets[todayIndex])fitVisibleBoard();
    }
    function jumpTimelineBoundary(end){
      const index=orderedStops().at(end?-1:0);
      if(index===undefined){dismissActivity();return;}
      timelineFollowsSelection=true;
      showTimelineFrame(index,{animate:false,repaint:true,staticSources:true});
    }
    function stepReplay(direction){
      const index=relativeStop(direction);
      // A manual arrow click takes over from Today playback and moves exactly one stop.
      if(index===undefined||index===selected&&index===boardIndex){
        dismissActivity();
        if(cancelDayReplay())queueTextSources();
        return;
      }
      selectFromTimeline(index);
    }
    function focusReplayStep(){
      const stop=stops[selected],id=stop.records[0]??stop.prediction?.id;
      if(!id)return;
      const record=byId.get(id);
      const marks=[...currentMarks.values()].filter(mark=>!mark.element.hidden&&
        !mark.element.classList.contains('bill-filtered')&&(mark.state===id||mark.cause===id));
      const match=currentMarks.get('event:'+id);
      const mark=marks.includes(match)?match:marks[0];
      const node=flowById.get(mark?.node??record?.processLink?.nodes.at(-1)??stop.prediction?.node);
      const target=mark?.element??(node&&document.getElementById('flow-'+node.id));
      if(!target)return;
      target.dataset.replayStepFocus='';
      dayEntityStatus.textContent='Showing '+(record?.title??stop.label);
      if(!fitMode)return;
      // At fit size the target still needs a visible cue; do not cancel its replay.
      // Only adjust the board viewport if the destination is outside it.
      const x=mark?mark.x+target.offsetWidth/2:node.left+128;
      const y=mark?mark.y+target.offsetHeight/2:node.top+38;
      const px=x*scale+boardPadX,py=y*scale+boardPadY;
      if(px<flowScroll.scrollLeft+24||px>flowScroll.scrollLeft+flowScroll.clientWidth-24||
         py<flowScroll.scrollTop+24||py>flowScroll.scrollTop+flowScroll.clientHeight-24){
        flowScroll.scrollTo({left:Math.max(0,px-flowScroll.clientWidth/2),
          top:Math.max(0,py-flowScroll.clientHeight/2),behavior:'instant'});
      }
    }
    prev.addEventListener('click',()=>stepReplay(-1));
    next.addEventListener('click',()=>stepReplay(1));
    firstButton.addEventListener('click',()=>jumpTimelineBoundary(false));
    lastButton.addEventListener('click',()=>jumpTimelineBoundary(true));
    todayButton.addEventListener('click',()=>{
      const isToday=offsets[selected]===offsets[todayIndex];
      if(mobileReplayRunning){takeOverReplay();endMobileReplayState();return;}
      if(!isToday){selectTimelineDay(todayIndex);return;}
      const events=playableDay();
      if(!events.length)return;
      // The site-wide header can place a desktop board partly below the
      // viewport. Reveal only a materially clipped, otherwise fitting board
      // on an explicit Replay day command. This is page clipping, not a
      // hidden train within the camera; preserve that off-screen recovery.
      const view=flowScroll.hidden?custody.activityView():flowScroll;
      const rect=view.getBoundingClientRect(),visual=window.visualViewport;
      const top=visual?.offsetTop??0;
      const bottom=top+(visual?.height??document.documentElement.clientHeight);
      if(rect.height<=bottom-top){
        const delta=rect.bottom>bottom+1?rect.bottom-bottom:rect.top<top-1?rect.top-top:0;
        if(Math.abs(delta)>1)window.scrollBy({top:delta<0?Math.floor(delta):Math.ceil(delta),behavior:'instant'});
      }
      hideOffscreenActivity();
      playRecordedDay(events,{preview:offsets[events[0]]!==offsets[todayIndex],replaySources:true,fitOnFinish:true,userReplay:true});
    });
    function refreshToday(){
      refreshDayRecency();
      const date=realToday();
      refreshCarrierForecasts(date);
      if(date===todayStop.date){refreshTodayClock();return;}
      todayStop.date=date;
      offsets[todayIndex]=time(date)-start;
      const nextSelection=selected===todayIndex||forecastExpired(stops[selected])?todayLanding():selected;
      syncTimelineScope();
      updateScale();
      buildJumpDates(nextSelection);
      showTimelineFrame(nextSelection,{repaint:true,enforceActs:false});
    }
    setInterval(refreshToday,60000);
    document.addEventListener('visibilitychange',()=>{if(!document.hidden)refreshToday();});
    function findRecord(id){
      if(!id)return -1;
      id=reachedScheduleResult(id)??id;
      if(!forecastExpired(stops[selected])&&(stops[selected].prediction?.id===id||stops[selected].prediction?.votes?.some(vote=>vote.id===id)))return selected;
      return stops.findIndex(stop=>!forecastExpired(stop)&&(stop.records.includes(id)||stop.records.some(record=>byId.get(record)?.companionRecord===id)||stop.prediction?.packageRoute===id||stop.prediction?.replayKey===id||stop.prediction?.replayAliases?.includes(id)||stop.prediction?.id===id));
    }
    function focusSlider(){
      const control=mobileDate.clientWidth?mobileDate:slider;
      control.focus({preventScroll:true});
      control.scrollIntoView({block:'start'});
    }
    const requested=new URLSearchParams(location.search).get('replay');
    const requestedIndex=findRecord(requested);
    const exact=requestedIndex>=0&&(savedFilter===null||stopInScope(stops[requestedIndex]));
    const autoFocusOnLoad=!exact&&narrowBoard.matches&&flowScroll.hidden;
    const first=exact?requestedIndex:autoFocusOnLoad?todayIndex:todayLanding();
    replay.hidden=false;
    const intro=document.getElementById('phone-page-intro');
    const introMedia=matchMedia('(max-width:760px) and (prefers-reduced-motion:no-preference)');
    if(introMedia.matches){
      const introEvents=new AbortController();
      const {signal}=introEvents;
      const dismissIntro=()=>{intro.hidden=true;introEvents.abort();};
      for(const type of ['pointerdown','keydown','wheel','pagehide'])
        window.addEventListener(type,dismissIntro,{signal,once:true,capture:true,passive:true});
      introMedia.addEventListener('change',dismissIntro,{signal,once:true});
      intro.addEventListener('animationend',dismissIntro,{signal,once:true});
      // The image is inline on built pages. If decoding itself stalls for
      // too long, leave the board usable rather than flashing a late logo.
      const cutoff=setTimeout(dismissIntro,800);
      intro.querySelector('img').decode().then(()=>{
        clearTimeout(cutoff);
        if(!signal.aborted)intro.hidden=false;
      },()=>{clearTimeout(cutoff);dismissIntro();});
    }
    setBoardGeometry(narrowBoard.matches);
    narrowBoard.addEventListener('change',()=>{
      setBoardGeometry(narrowBoard.matches);
      zoom(fitMode?minimumScale():scale,fitMode);
      previousMarks=new Map();
      // Resizing the preview is not manual navigation and must not cancel
      // any remaining Today frames.
      showTimelineFrame(boardIndex,{repaint:true,enforceActs:false,animate:false,dayReplay:dayReplayTimer!==null,preview:previewingLatest});
    });
    buildJumpDates(first>=0?first:todayIndex);
    updateScale();
    zoom(minimumScale(),true);
    if(exact)show(first,false);
    else if(autoFocusOnLoad){
      // Prefer the day's first recorded badge on phones. Keep the Today
      // board unless that badge needs its own (same-day) replay stop.
      const showCalendar=()=>show(todayIndex,false,{animate:false,keepCalendar:true});
      showCalendar();
      let landed=false;
      for(const i of inScopeHistory(offsets[todayIndex])){
        const ids=stops[i].records;
        if(custody.focusInitialRecorded(ids)){landed=true;break;}
        show(i,false,{animate:false,enforceActs:false});
        if(custody.focusInitialRecorded(ids)){landed=true;break;}
        showCalendar();
      }
      // On a quiet day, keep Today selected and use the latest past badge.
      if(!landed)custody.focusInitialRecorded();
    }else playOnLoad();
    if(first!==todayIndex&&location.hash==='#replay-scrubber')requestAnimationFrame(focusSlider);
    return {
      selectedDay:()=>eventDate(stops[selected])??realToday(),
      hasRecord:id=>findRecord(id)>=0,
      icon:iconFace,
      applyActs(acts){
        selectedActs.clear();
        for(const act of acts)selectedActs.add(act);
        const index=selected===todayIndex?todayLanding():stopInScope(stops[selected])?selected:
          orderedStops().find(i=>offsets[i]===offsets[selected])??todayLanding();
        reflectActSelection(stops[index].today?null:stopRoute(stops[index]));
        syncTimelineScope();buildJumpDates(index);layoutTicks();
        show(index,false,{repaint:true,enforceActs:false,animate:false,preserveCamera:true});
      },
      provisionRoute(id,record){
        if(!data.replayPieces[id])return null;
        const preferred=record?replayFrames.findIndex(stop=>stop.records.includes(record)||stop.prediction?.id===record):replayFrames.indexOf(stops[Math.min(selected,historyEnd)]);
        const introduced=replayFrames.findIndex(stop=>stop.pieceMoves?.[id]?.node);
        if(introduced<0)return null;
        return 'provision-'+provisionStops.indexOf(replayFrames[Math.max(introduced,preferred)])+'-'+id;
      },
      provision(route){
        const match=/^provision-(\d+)-([\w-]+)$/.exec(route);
        if(!match||!data.replayPieces[match[2]]||!provisionStops[+match[1]])return null;
        const id=match[2];
        let move;
        const address=provisionStops[+match[1]];
        const frame=slicesByStop.get(address)?.at(-1)??address;
        for(const step of replayFrames.slice(0,replayFrames.indexOf(frame)+1)){
          const next=step.pieceMoves?.[id];
          if(next)move={...move,...next,changes:{...move?.changes,...next.changes}};
        }
        return move?{id,move,piece:data.replayPieces[id]}:null;
      },
      jumpBadgeOnSelectedDay(markId,close){
        // Resolve against what the selected date actually renders; never call show() here.
        const mark=currentMarks.get(markId);
        if(!mark||mark.element.hidden)return false;
        const bill=mark.element.dataset.billColor;
        if(hiddenBillKeys.delete(bill))updateBillFilters();
        close();
        centerBoardBadge(mark,dayEntities.get(markId)?.title??mark.element.getAttribute('aria-label')??markId,true);
        return true;
      },
      jumpHistory(id,markId,close){
        const index=stops.findIndex(stop=>stop.records.includes(id));
        if(index<0)return;
        selectFromTimeline(index);
        if(byId.get(id)?.lane==='s1353'&&flowScroll.hidden){
          close();
          if(!custody.focusRecordedFromMenu([id]))focusSlider();
          return;
        }
        // Prefer the exact mark, then the explicit version or record button on this stop.
        const mark=currentMarks.get(markId)??[...currentMarks.values()].find(mark=>
          mark.cause===id&&mark.element.tagName==='BUTTON'&&!mark.element.hidden);
        close();
        if(mark){
          if(hiddenBillKeys.delete(mark.element.dataset.billColor))updateBillFilters();
          centerBoardBadge(mark,mark.element.getAttribute('aria-label')??byId.get(id).title,true);
        }else focusSlider();
      },
      jump(id){
        const stop=findRecord(id);
        if(stop<0)return;
        timelineFollowsSelection=true;
        show(stop,true);
        focusSlider();
      }
    };
  }
  const actForm=document.querySelector('#act-filter form');
  const actInputs=[...actForm.querySelectorAll('input')];
  for(const input of actInputs)tagActs(input.closest('label'),[input.value]);
  const chosenActs=()=>actInputs.filter(input=>input.checked).map(input=>input.value);
  const actDetails=actForm.closest('details');
  for(const label of actForm.querySelectorAll('[data-carrier-label]'))label.prepend(carrierIcon());
  for(const section of actForm.querySelectorAll('[data-carrier-forecast]')){
    const forecast=data.carrierForecasts[section.dataset.carrierForecast];
    const list=el('ul',null,'act-carrier-items');
    const pinned=['Extending government funding','National Defense Authorization Act (NDAA)','Intelligence Authorization Act (IAA) provisions'];
    const priority=component=>pinned.includes(component.label)?pinned.indexOf(component.label):pinned.length;
    // Keep the old list available to historical replay; refreshCarrierForecasts
    // hides its estimates after the recorded funding window ends.
    const archive=forecast.retiredEstimates?.components??[];
    const components=[...forecast.components,...archive].sort((a,b)=>Number(!a.status)-Number(!b.status)||
      priority(a)-priority(b)||(b.percent??-1)-(a.percent??-1));
    for(const component of components){
      const bullet=el('li');
      bullet.title=component.why;
      if(component.percent!==undefined)bullet.dataset.carrierEstimate='';
      const source=link(component.label,component.source);
      const fundingConsequences=component.label==='Extending government funding'&&section.dataset.carrierForecast!=='NDAA';
      if(fundingConsequences)source.classList.add('act-funding-highlight');
      const punctuation=fundingConsequences&&!component.showReason?':':'.';
      bullet.append(source,document.createTextNode(' ('+(component.status??component.percent+'% chance of having some of its text stitched in')+')'+punctuation));
      if(component.showReason)bullet.append(el('span',' '+component.why,'act-carrier-reason'));
      if(fundingConsequences&&!forecast.postAgreement){
        bullet.append(document.createTextNode(' If Congress doesn’t extend funding by Dec. 11 through this bill or another, some federal agencies would shut down and federal workers could see their paychecks delayed right before the holidays. The '),
          link('2018–19 holiday shutdown','https://www.gao.gov/federal-budgeting'),document.createTextNode(' affected about 800,000 federal employees. See why we need to pay attention to what our employees in Congress are doing?'));
      }
      list.append(bullet);
    }
    if(forecast.resolved?.length){
      const resolved=el('ul',null,'act-carrier-items act-carrier-resolved');
      for(const item of forecast.resolved){
        const note=el('li');
        note.append(link(item.label,item.source),document.createTextNode(': '+item.reason));
        resolved.append(note);
      }
      section.append(resolved);
    }
    section.append(el('p',forecast.lead??'This bill will likely be Frankensteined to be the carrier of text from the following act(s):','act-carrier-lead'),list);
  }
  const forecastScope=data.carrierForecasts;
  function refreshCarrierForecasts(date=realToday()){
    const expired=date>forecastScope.expiresAfter;
    const outcome=forecastScope.fundingOutcome;
    const signed=!!outcome&&date>=outcome.date;
    for(const section of actForm.querySelectorAll('[data-carrier-forecast]')){
      const summary=signed?outcome[section.dataset.carrierForecast]:null;
      let line=section.querySelector('.act-carrier-outcome');
      if(!line){
        line=el('p',null,'act-carrier-outcome');
        section.append(line);
      }
      line.hidden=!summary;
      if(summary&&!line.hasChildNodes())line.append(document.createTextNode(summary+' '),link('Signing notice',outcome.source));
      for(const list of section.querySelectorAll('.act-carrier-items'))list.hidden=!!summary;
    }
    for(const item of actForm.querySelectorAll('[data-carrier-estimate]'))item.hidden=expired;
    for(const lead of actForm.querySelectorAll('[data-carrier-forecast] .act-carrier-lead'))
      lead.hidden=(signed&&!!outcome[lead.closest('[data-carrier-forecast]').dataset.carrierForecast])||
        (expired&&!forecastScope[lead.closest('[data-carrier-forecast]').dataset.carrierForecast]?.postAgreement);
    document.getElementById('act-forecast-scope').textContent=signed?
      'The Dec. 11 funding forecast has ended. See the dated records for the actual outcomes.':expired?
      'The Dec. 11 forecast window has ended. The listed provisions describe published or chamber-approved text, not whether it became law. Check the dated records for outcomes.':
      'Flock editorial estimates, not a statistical model, as of '+forecastScope.asOf+
      '. Each forecast percentage is our estimate that some wording shows up in published text under that bill number '+forecastScope.horizon+
      '. These aren’t passage odds. Items can appear together, so the odds don’t add to 100%. The 100% and 0% in Division F describe the posted draft only.';
  }
  refreshCarrierForecasts();
  function syncActPicker(){
    const choice=chosenActs();
    const note=choice.length?'':'No acts selected. Check an act to show its activity.';
    document.getElementById('act-filter-note').textContent=note;
    document.getElementById('act-selection-status').textContent=note||(choice.length===actInputs.length?
      'All '+actInputs.length+' acts selected.':choice.length+' of '+actInputs.length+' acts selected: '+choice.join(', ')+'.');
  }
  function reflectActSelection(route,writeURL=true){
    const active=activeActs();
    for(const input of actInputs)input.checked=selectedActs.has(input.value);
    syncActPicker();
    renderDatedRecords();
    if(!writeURL)return;
    const url=new URL(location.href);
    if(active.length===supportedActs.length)url.searchParams.delete('acts');
    else url.searchParams.set('acts',active.join(','));
    if(route)url.searchParams.set('replay',route);
    else url.searchParams.delete('replay');
    window.history.replaceState(window.history.state,'',url);
  }
  actForm.addEventListener('click',event=>{
    const toggle=event.target.closest('[data-act-detail]');
    if(!toggle)return;
    const expanded=toggle.getAttribute('aria-expanded')!=='true';
    toggle.setAttribute('aria-expanded',String(expanded));
    document.getElementById(toggle.getAttribute('aria-controls')).classList.toggle('act-detail-open',expanded);
  });
  actForm.addEventListener('change',()=>replayNavigation.applyActs(chosenActs()));
  actForm.addEventListener('submit',event=>event.preventDefault());
  const replayNavigation=setupReplay();
  document.getElementById('replay-reload').addEventListener('click',()=>window.location.reload());


  function paneWhy(parent,why,committeeHold=false){
    const text=rich(el('p'),why);
    if(committeeHold){
      const icon=el('span',null,'replay-icon-face committee-hold-prefix');
      icon.dataset.icon='committee-hold';
      icon.title=iconDefinitions['committee-hold'];
      icon.setAttribute('aria-hidden','true');
      text.prepend(icon);
    }
    parent.append(el('h3','Why it matters'),text);
  }
  function paneBrief(parent,...details){
    parent.append(el('h3','Cheat sheet'),...details);
  }
  function association(index){
    const row=data.edges[index];if(!row)return;
    const [from,to,type,name,short]=row;
    inspector.replaceChildren(el('p','CONNECTION BETWEEN RECORDS','eyebrow'),el('h2',short));
    paneWhy(inspector,name);
    const list=el('ul');for(const id of [from,to]){
      const item=el('li');item.append(btn(byId.get(id).title,'event',id,'plain'));list.append(item);
    }inspector.append(el('h3','Inspect either record'),list);
  }
  function rich(parent,txt){
    const re=/\[\[([\w-]+)(?:\|([^\]]+))?\]\]/g;
    let m,pos=0;
    while((m=re.exec(txt))){parent.append(document.createTextNode(txt.slice(pos,m.index)));
      const def=data.terms[m[1]],person=data.people[m[1]];
      parent.append(person?btn(personLabel(m[1]),'person',m[1],'term'):
        def?btn(m[2]||def.name,'entity',m[1],'term'):document.createTextNode(m[2]||m[1]));pos=re.lastIndex;}
    parent.append(document.createTextNode(txt.slice(pos)));return parent;
  }
  const legislativeAliases=new Map();
  function addAliases(id,...labels){for(const label of labels)legislativeAliases.set(label.toLowerCase(),id);}
  addAliases('ndaa','FY2027 National Defense Authorization Act (NDAA)','FY2027 National Defense Authorization Act','National Defense Authorization Act','FY2027 defense authorization bill','FY2027 defense bill','FY2027 defense package','NDAA');
  addAliases('iaa','FY2027 Intelligence Authorization Act (bill number and draft unverified)','FY2027 Intelligence Authorization Act','Intelligence Authorization Act (IAA)','Intelligence Authorization Act','FY2027 intelligence authorization bill','IAA');
  addAliases('cr','continuing resolution (CR)','continuing resolution','temporary government funding bill','temporary government funding','temporary funding extension','CR');
  addAliases('stopgap','stopgap funding bill','temporary funding law','funding law');
  addAliases('fundinglaw','Public Law 119-103','P.L. 119-103','119-103');
  addAliases('ukraine-support','Ukraine Support Act');
  addAliases('hr1520','H.R. 1520');
  addAliases('organ-act','Charlotte Woodward Organ Transplant Discrimination Prevention Act');
  for(const key of ['hr8800','s4784','s4615','hr2913','hr11244'])addAliases(key,data.terms[key].name);
  addAliases('hr11245','H.R. 11245','Foreign Intelligence Accountability Act');
  addAliases('s1353','S. 1353','Second Division Memorial bill');
  addAliases('hr8800','House version of the FY2027 defense bill','House-passed defense bill','House defense bill');
  addAliases('s4784','Senate defense bill','Senate version of the defense bill');
  addAliases('s4615','separate Senate intelligence bill','separate intelligence bill','Senate intelligence bill');
  for(const n of [219,1217,618,622,106])addAliases('sec'+n,'§'+n,'Section '+n,'Sec. '+n);
  addAliases('sec618','§618?','§618');
  addAliases('sec219-a','§219(a)','Section 219(a)','§219 → (a)');
  addAliases('sec219-a1','§219(a)(1)','Section 219(a)(1)','§219 → (a) → (1)');
  addAliases('amend319','Amendment 319','Amendments 319');
  addAliases('amend320','Amendment 320');
  addAliases('unverified-proposal','unverified draft');
  addAliases('published-draft','published draft');
  addAliases('signed-letter','signed letter');
  addAliases('recorded-vote','recorded vote');
  addAliases('procedure','legislative procedure');
  addAliases('debate-rules','debate rules');
  addAliases('signed-bill','signed bill');
  addAliases('public-law','became law');
  addAliases('amendment','amendment','amendments','proposed amendment');
  addAliases('iran-funding','Iran war funding');
  addAliases('substitute','substitute amendment','amendment in the nature of a substitute');
  addAliases('roll278','roll call 278','roll-call vote 278');
  addAliases('article1-sec7','U.S. Constitution, Article I, Section 7','Article I, Section 7','Section 7');
  for(const [level,example] of [['division','A'],['title','II'],['subtitle','B'],['chapter','1'],['subchapter','A'],['part','I'],['subpart','1']]){
    addAliases(level+'-level',level+' '+example);
  }
  addAliases('title-level','Title VI','Title XII','Title unverified');
  addAliases('bill-level','H.R. #','S. #');
  for(const group of Object.keys(data.groupRosters??{}))addAliases(group,data.terms[group].name);
  addAliases('ssci','Senate Select Committee on Intelligence');
  const draftTermIds=Object.keys(data.terms).filter(id=>data.terms[id].draftParts||data.terms[id].draftParent);
  const legislativeTermIds=new Set([...draftTermIds,...legislativeAliases.values(),...Object.keys(data.replayPieces),'sec618-published','hres518','frankenstein','scheduled-vote','hearing','conduct-watch',...Object.keys(termBillScopes),...['act','subsection','paragraph','subparagraph','clause','subclause','section'].map(key=>key+'-level')]);
  const escapedAlias=label=>label.replace(/[.*+?{}\u0024()|[\]\\]/g,'\\$&');
  const legislativePattern=new RegExp(
    '(?<![\\p{L}\\p{N}-])(?:'+[...legislativeAliases.keys()].sort((a,b)=>b.length-a.length).map(escapedAlias).join('|')+'|(?<=amendments 319 and )320)(?![\\p{L}\\p{N}-])','giu');
  function legacyContext(route){
    return letterScope(route)?.id??billVersions.get(route)?.record??replayNavigation.provision(route)?.move.record??route;
  }
  function hierarchyReference(label,scope){
    const piece=scope&&data.replayPieces[scope];
    const at=piece?.hierarchy.findIndex(([key])=>key.toLowerCase()===label.toLowerCase())??-1;
    return at>0&&/^(division|title|subtitle|chapter|subchapter|part|subpart)\b/i.test(label)?'hierarchy-'+scope+'-'+at:null;
  }
  function addLegislativeLinks(root,route='',scope=null){
    const walker=document.createTreeWalker(root,NodeFilter.SHOW_TEXT);
    const nodes=[];
    while(walker.nextNode()){
      const node=walker.currentNode;
      if(!node.parentElement.closest('a,button,script,style,[data-no-enrichment]'))nodes.push(node);
    }
    for(const node of nodes){
      const text=node.data,frag=document.createDocumentFragment();
      let offset=0;
      for(const m of text.matchAll(legislativePattern)){
        const label=m[0];
        const id=legislativeAliases.get(label.toLowerCase())??'amend320';
        const routeId=hierarchyReference(label,scope)??legislativeRoute(id,route);
        if(!routeId||routeId===route)continue;
        frag.append(text.slice(offset,m.index),btn(label,'event',routeId,'term legislative-link'));
        offset=m.index+label.length;
      }
      if(offset){frag.append(text.slice(offset));node.replaceWith(frag);}
    }
  }
  function legislativeRoute(id,context){
    return legislativeTermIds.has(id)?replayNavigation.provisionRoute(id,legacyContext(context))??'lex-'+id:null;
  }
  function hierarchyScope(route){
    const m=/^hierarchy-([\w-]+)-(\d+)$/.exec(route);
    const piece=m&&data.replayPieces[m[1]];
    const item=piece?.hierarchy[+m[2]];
    return item?{id:m[1],at:+m[2],piece,item}:null;
  }
  function draftPartsList(section){
    const list=el('ul',null,'draft-section-parts');
    for(const id of section.draftParts){
      const part=data.terms[id],item=el('li');
      item.append(btn(part.name,'event','lex-'+id,'term'),document.createTextNode(' '+part.summary));
      list.append(item);
    }
    return list;
  }
  function draftStructure(sectionId){
    const section=data.terms[sectionId];
    const block=el('section',null,'process-context');
    block.append(el('h3','What’s in the draft'));
    const note=el('p');
    note.append(link('The eight-page draft ↗',section.url),document.createTextNode(' names no specific act, bill, or existing section. The bill title and number are blank.'));
    const insert=el('p');
    insert.append(document.createTextNode('It proposes adding a new section titled '),btn(section.name,'event','lex-'+sectionId,'term'),document.createTextNode('. The section number is blank.'));
    block.append(note,insert,draftPartsList(section),el('p','These labels refer to parts of the draft itself, not to the defense bill (NDAA) or intelligence bill (IAA).'));
    return block;
  }
  const billConcerns={
    hr8800:{provision:'sec219',label:'House §219',
      concern:'It would set up a pipeline for U.S.–Israel defense technology to be developed for possible use in U.S. military systems. If adopted and used, that could make those systems more dependent on the partnership. It does not merge the two militaries.'},
    s4784:{provision:'sec1217',label:'Senate §1217',
      concern:'The Senate’s defense bill has its own U.S.–Israel technology and defense cooperation language. If lawmakers drop the House version, a related policy could still survive through this version. The two provisions are not identical.'},
    s4615:{provision:'sec622',label:'Intelligence bill §622',
      concern:'It would expand intelligence sharing with Israel and require a written national-security justification to materially restrict it. That could make it harder for a future administration to scale sharing back.'}
  };
  function billConcern(key,heading='Why it matters'){
    const {provision,label,concern}=billConcerns[key],box=el('section',null,'process-context vehicle-watch-note');
    const sources=el('p');
    sources.append(btn(label,'event','lex-'+provision,'term'),document.createTextNode(' · '),
      link('Read the official wording ↗',data.terms[provision].url));
    const copy=el('p');
    if(key==='s4615'){
      const flag=()=>{const f=el('span','🇮🇱','profile-campaign-flag');f.setAttribute('aria-hidden','true');return f;};
      const topic=el('span',null,'israel-policy-inline');
      topic.append(flag(),document.createTextNode(' Israel '),flag());
      const [before,after]=concern.split('Israel');
      copy.append(document.createTextNode(before),topic,document.createTextNode(after));
    }else copy.textContent=concern;
    box.append(el('h3',heading),copy,sources);
    return box;
  }
  function addGroupRoster(root,id,{asOf,source}={}){
    const roster=data.groupRosters?.[id];
    if(!roster)return;
    const box=el('section',null,'group-roster');
    box.dataset.groupRoster=id;
    box.append(el('h3',roster.unverified?'Membership':'Members ('+roster.members.length+')'));
    box.append(el('p',roster.note));
    const rosterDate=asOf??roster.asOf;
    const rosterSource=source??roster.source;
    if(rosterSource)box.append(el('p','Roster as of '+pretty(rosterDate)+', '+rosterDate.slice(0,4),'card-meta'),link('Check the official roster ↗',rosterSource));
    if(roster.showCampaignSupport){
      const disclosure=el('p','The totals can include contributions and independent spending. The source does not publish a split on these profiles; the amounts are not direct donations or evidence of motive. ');
      disclosure.append(link('Track AIPAC methodology ↗',data.campaignSupportSnapshot.methodology));
      box.append(disclosure);
    }
    if(roster.members.length){
      const label=el('label','Find a member','group-roster-search');
      const input=el('input');input.type='search';input.placeholder='Name, state, party, or role';
      label.append(input);
      const count=el('p',null,'card-meta');count.setAttribute('role','status');
      const list=el('ul',null,roster.showCampaignSupport?'person-list':'group-member-list');
      const rows=roster.members.map(member=>{
        const person=data.people[member.id],item=el('li',null,roster.showCampaignSupport?'person-card':undefined);
        const label=roster.showCampaignSupport?
          'Rep. '+person.name+' ('+person.party+'–'+person.state+'-'+person.district.padStart(2,'0')+')':personLabel(member.id);
        item.append(btn(label,'person',member.id,'term'));
        if(member.role)item.append(el('small',member.role));
        if(roster.showCampaignSupport){
          addContact(item,person);
          const support=person.campaignSupport;
          if(support)item.append(link('Tracked pro-Israel support: '+formatSupport(support.amountUsd),support.source),
            el('small','Track AIPAC · checked '+pretty(support.checkedOn)+', '+support.checkedOn.slice(0,4)));
        }
        list.append(item);
        return {item,search:[person.name,familyName(person),person.state,person.party,person.officeRole,member.role].join(' ').toLowerCase()};
      });
      const filter=()=>{
        const query=input.value.toLowerCase().trim().split(/\s+/).filter(Boolean);
        for(const row of rows)row.item.hidden=!query.every(word=>row.search.includes(word));
        count.textContent=input.value?rows.filter(row=>!row.item.hidden).length+' shown':'';
      };
      input.addEventListener('input',filter);box.append(label,count,list);
    }
    root.append(box);
  }
  function showLegislativeTerm(id){
    const d=data.terms[id];
    const billRecords={hr8800:['House-passed version','house-passed'],s4784:['Senate committee version','senate-bill'],s4615:['Senate intelligence committee version','intel-bill']};
    inspector.replaceChildren(el('p','LEGISLATIVE REFERENCE','eyebrow'),el('h2',actNames[id]??(id==='hr11245'?'H.R. 11245: Foreign Intelligence Accountability Act':d.name)));
    if(id==='hr2913'){
      inspector.append(fundingHeadsUp());
      paneBrief(inspector,rich(el('p'),d.definition));
    }else if(billConcerns[id]){
      inspector.append(billConcern(id));
      paneBrief(inspector,rich(el('p'),d.definition));
    }else paneWhy(inspector,d.definition);
    inspector.querySelector('h2').dataset.noEnrichment='';
    if(d.draftParts)inspector.append(draftPartsList(d));
    addGroupRoster(inspector,id);
    if(billRecords[id]){
      const [label,record]=billRecords[id];
      const row=el('p');row.append(btn('Open the '+label,'event','bill-version-'+record,'plain'));inspector.append(row);
    }else if(id==='hr11245'){
      const sponsor=el('p','Introduced by ');
      sponsor.append(btn('U.S. Representative Eric A. “Rick” Crawford (R–AR-01)','person','bio-c001087','term'),
        document.createTextNode('. Referred to House Judiciary and House Intelligence.'));
      paneBrief(inspector,sponsor,rich(el('p'),'This is a separate surveillance bill, not the [[iaa|Intelligence Authorization Act (IAA)]] in Division F of [[hr11244]]. The proposed House rule would attach H.R. 11245 to the defense bill only if the House adopts the rule and passes both bills under it.'));
      inspector.append(btn('Show the standalone introduction on the board','replayRecord','fia-house-introduced','plain'),
        btn('Open the proposed attachment record','event','fia-conditional-attachment','plain'),
        link('House Rules docket ↗','https://rules.house.gov/bill/119/hr-11245'));
    }else if(id==='s1353'){
      inspector.append(btn('Replay the memorial bill’s introduction','replayRecord','memorial-s1353-introduced','plain'),
        btn('Open the House surveillance print record','event','fia-s1353-house-text-dec16','plain'));
    }else if(id==='hr11244'){
      inspector.append(btn('Open the House-published draft record','event','ndaa-11244-published','plain'));
    }else if(id==='hr2913'){
      const row=el('p');row.append(btn('Open the documented Dec. 3 Senate filing','event',packageForecast.procedureRecord,'plain'));inspector.append(row);
      const bill=el('p');bill.append(link('Read the original House-passed bill ↗',packageForecast.officialText));inspector.append(bill);
    }
    if(d.url){const source=el('p');source.append(link('Jump to the official source ↗',d.url));inspector.append(source);}
  }
  function showHierarchyReference({id,item}){
    inspector.replaceChildren(el('p','BILL HIERARCHY','eyebrow'),el('h2',item[0]));
    paneWhy(inspector,item[1]);
    inspector.append(link('Jump to the source text for this provision ↗',data.terms[id].url));
    inspector.querySelector('h2').dataset.noEnrichment='';
  }
  const glossaryRoute='glossary';
  const actColorRoute='act-color-key';
  function actGuideBillList(act){
    // Use bill identities, never individual text editions. The same bill may
    // legitimately appear in two tracks, but only with a documented role.
    const catalog=Object.values(data.billColors),seen=new Set();
    const direct=catalog.filter(bill=>bill.act===act)
      .map(bill=>({bill,kind:'direct',role:bill.actGuide?.role??bill.caption,source:bill.actGuide?.source}));
    const related=catalog.flatMap(bill=>(bill.actGuide?.related??[])
      .filter(entry=>entry.act===act&&entry.kind==='incorporated'&&byId.has(entry.record))
      .map(({kind,role,source})=>({bill,kind,role,source})));
    const list=el('ul',null,'act-key-bills');
    list.dataset.actGuideBills=act;
    list.setAttribute('aria-label','Tracked bills and text roles for '+act);
    for(const {bill,kind,role,source} of [...direct,...related]){
      const normalized=bill.label.replace(/[^a-z0-9]/gi,'').toUpperCase();
      if(!normalized||seen.has(normalized))continue;
      seen.add(normalized);
      const item=el('li');
      item.dataset.billIdentity=bill.label;
      item.dataset.billRelationship=kind;
      if(bill.actGuide?.carrier)item.append(carrierIcon());
      const id=source?link(bill.label,source):el('span',bill.label);
      id.classList.add('act-key-bill-code');
      if(source)id.setAttribute('aria-label',bill.label+': '+(role??'tracked bill')+' (official source)');
      item.append(id);
      if(role)item.append(document.createTextNode(' · '+role));
      if(bill.actGuide?.carrier)item.append(el('span','. '+bill.actGuide.carrier,'act-reader-note'));
      list.append(item);
    }
    return list;
  }
  function showActColorKey(){
    const entries={
      NDAA:['National Defense Authorization Act for Fiscal Year 2027','Sets defense policy and authorizes programs and spending. The board tracks separate House, Senate, and compromise bills.'],
      IAA:['Intelligence Authorization Act for Fiscal Year 2027','Sets policy and authorizes intelligence programs. The board distinguishes the standalone Senate bill from intelligence text included in the defense package.'],
      FIA:['Foreign Intelligence Accountability Act','The standalone surveillance bill, H.R. 11245. It addresses authorities under the Foreign Intelligence Surveillance Act; it is not the IAA.'],
      Organ:['Charlotte Woodward Organ Transplant Discrimination Prevention Act','The original H.R. 1520. Congress later reused its bill number for a government funding measure. The same color follows that bill number across versions.'],
      Ukraine:['Ukraine Support Act','The original H.R. 2913 provides for support to Ukraine. A procedural vote on taking up the bill does not change its text.'],
      Memorial:['Second Division Memorial Act','S. 1353 began as a memorial-only bill. This track follows it through the House’s addition of surveillance language. H.R. 11245 remains a separate bill under FIA.']
    };
    const list=el('dl',null,'act-key-definitions');
    for(const act of activeActs()){
      const [name,description]=entries[act];
      const term=el('dt');
      term.append(...actPills([act]).childNodes,document.createTextNode(name));
      const definition=el('dd');
      definition.append(el('p',description),actGuideBillList(act));
      list.append(term,definition);
    }
    const neutral=el('span','N/A','act-pill');
    neutral.dataset.actColor='neutral';
    const other=el('dt');
    other.append(neutral,document.createTextNode('No single Act color applies'));
    list.append(other,el('dd','Neutral covers standalone measures without an Act grouping and shared activity that spans more than one Act.'));
    inspector.replaceChildren(el('h2','Acts’ color coding'),el('p','Colors identify legislative tracks, not passage or approval. The same bill number can appear in two tracks when it carries text from both.'),list);
  }
  const houseProcedure='https://www.house.gov/the-house-explained/the-legislative-process/house-floor';
  const senateGlossary='https://www.senate.gov/glossary/';
  const paneGlossary={
    cloture:['Cloture','A Senate vote to put a time limit on debate. Filing for cloture requests that vote; it doesn’t end debate by itself. On a proposal to take up a bill, this is not a vote to take up or pass the bill.',senateGlossary],
    'discharge-petition':['Discharge petition','A request House members can sign to bring a bill or rule to the floor without waiting for its committee to advance it. Reaching 218 signatures opens that route; it does not pass the measure.',houseProcedure],
    'discharge-vote':['Discharge vote','A House vote on taking a bill or rule out of a committee’s hands. It is not a vote to pass the bill or adopt the rule.',houseProcedure],
    'first-reading':['First reading','A formal step in which the bill’s title is read. It does not mean the Senate debated, voted on, or approved the bill.',senateGlossary],
    'senate-calendar':['Senate calendar number','The bill’s place on the Senate’s list of measures available for consideration. It is not a scheduled vote date.',senateGlossary],
    'motion-to-proceed':['Motion to proceed','A proposal to start considering a bill or other measure on the Senate floor. Agreeing to it is not passing the bill.',senateGlossary],
    'unanimous-consent':['Unanimous consent','The chamber agrees to do something because no one objects. That is not the same as a recorded yes vote by every member.',senateGlossary],
    'roll-call':['Roll call','A vote that records how each lawmaker voted.',senateGlossary],
    'motion-to-recommit':['Motion to recommit','A proposal to send a measure back to committee. In the House, it can come just before the final vote.',houseProcedure],
    'previous-question':['Previous question','In the House, ordering the previous question ends debate and moves toward a vote on the matter before it. It does not itself pass the bill.',houseProcedure],
    filibuster:['Filibuster','A filibuster prolongs debate to delay or block a vote; cloture is the procedure to limit that debate and force a vote.','https://www.senate.gov/about/powers-procedures/filibusters-cloture.htm']
  };
  const paneTermPattern=/\b(cloture|discharge petitions?|discharge votes?|first reading|calendar no\.(?=\s*\d)|motion to proceed|unanimous consent|roll[ -]calls?|motion to recommit|previous question)(?![\w-])/gi;
  function glossaryKey(label){
    const key=label.toLowerCase().replaceAll(' ','-');
    return key==='calendar-no.'?'senate-calendar':key.replace(/s$/,'');
  }
  function addPaneNotes(parent){
    const walker=document.createTreeWalker(parent,NodeFilter.SHOW_TEXT);
    const nodes=[];
    while(walker.nextNode()){
      const node=walker.currentNode;
      if(!node.parentElement.closest('a,button,script,style'))nodes.push(node);
    }
    const notes=new Map();
    for(const node of nodes){
      const frag=document.createDocumentFragment();
      let offset=0;
      for(const match of node.data.matchAll(paneTermPattern)){
        const key=glossaryKey(match[0]);
        if(!paneGlossary[key])continue;
        if(!notes.has(key))notes.set(key,notes.size+1);
        const n=notes.get(key);
        const ref=btn(String(n),'paneNote',key,'pane-note-ref');
        ref.setAttribute('aria-label','Note '+n+': '+paneGlossary[key][0]);
        const sup=el('sup');
        sup.append(ref);
        frag.append(node.data.slice(offset,match.index+match[0].length),sup);
        offset=match.index+match[0].length;
      }
      if(offset){frag.append(node.data.slice(offset));node.replaceWith(frag);}
    }
    if(!notes.size)return;
    const footer=el('footer',null,'pane-glossary-notes');
    footer.append(el('h3','Terms in this pane'));
    const list=el('ol');
    for(const key of notes.keys()){
      const [term,definition]=paneGlossary[key], row=el('li');
      row.id='pane-note-'+key;
      row.tabIndex=-1;
      row.append(el('strong',term+': '),definition);
      list.append(row);
    }
    footer.append(list,btn('Open the full glossary','event',glossaryRoute,'term'));
    parent.append(footer);
  }
  function showGlossary(){
    inspector.replaceChildren(el('p','HOW CONGRESS WORKS','eyebrow'),el('h2','Legislative glossary'));
    inspector.append(el('p','Plain-English definitions for the terms used on the board.'));
    const terms=el('dl',null,'legislative-glossary');
    const ending=['cloture','filibuster'];
    const ordered=Object.keys(paneGlossary).filter(key=>!ending.includes(key))
      .sort((a,b)=>paneGlossary[a][0].localeCompare(paneGlossary[b][0])).concat(ending);
    for(const key of ordered){
      const [term,definition,source]=paneGlossary[key];
      const meaning=el('dd',definition+' ');
      if(key==='filibuster'){
        const example=el('p');
        example.append(el('strong','Toy example: '),'Assume 55 senators support a bill and 45 oppose it.');
        meaning.append(example,el('p','Bill status tells you where the bill stands in the Senate’s legislative process after each step, including whether the Senate has taken it up for debate or passed it.'));
        const steps=el('ol');
        const textSteps=[
          [
            "The majority leader moves to take up the bill.",
            "Bill status: waiting to be taken up. The request is before the Senate, not the bill itself."
          ],
          [
            "Opponents filibuster the request. For example, they could deliver lengthy speeches about why the Senate should not take up the bill, refuse to yield the floor, make permissible procedural motions to delay a vote, or object to unanimous consent to end debate. They do not necessarily need to speak continuously to sustain a filibuster.",
            "From those that support the bill, at least 16 senators sign a cloture petition to try to overcome the filibuster by limiting debate on the request.",
            "Bill status: still waiting to be taken up."
          ],
          [
            "The Senate votes on cloture (60 YES votes needed).",
            "• 55 YES: cloture fails; the filibuster remains unbroken.",
            "• 60 YES: cloture succeeds; up to 30 more hours of consideration of the request remain. This means senators can continue debating whether to take up the bill, but they can no longer prolong consideration indefinitely. The 30 hours include debate and other Senate proceedings on the pending question of whether to take up the bill. If no senator seeks further debate, the Senate can vote sooner.",
            "Bill status: still waiting to be taken up in either case."
          ],
          [
            "If debate on the request ends, the Senate votes on the original motion to take up the bill (simple majority).",
            "Bill status: if YES, the bill itself is now before the Senate for substantive debate and amendments."
          ],
          [
            "Opponents can filibuster the bill itself. Supporters may need another cloture petition and another 60-vote cloture vote to overcome that filibuster.",
            "Bill status: before the Senate, but not yet passed."
          ],
          [
            "Once debate ends, the Senate votes on final passage (normally a simple majority).",
            "Bill status: Senate-passed if approved."
          ]
        ];
        for(const lines of textSteps){
          const step=el('li');
          for(const line of lines){
            if(step.childNodes.length)step.append(el('br'));
            step.append(document.createTextNode(line));
          }
          steps.append(step);
        }
        meaning.append(steps);
      }
      meaning.append(link('Source',source));
      terms.append(el('dt',term),meaning);
    }
    inspector.append(terms);
  }
  function recordTimestamp(record){
    const date=record.date??record.start,today=realToday();
    const label=day=>new Intl.DateTimeFormat('en-US',{
      weekday:'short',month:'short',day:'numeric',timeZone:'UTC',
      ...(day.slice(0,4)!==today.slice(0,4)?{year:'numeric'}:{})
    }).format(new Date(day+'T00:00:00Z'));
    const time=el('time',null,'evidence-timestamp');
    const prefix=[date===today?'Today':null,record.timeEastern?record.timeEastern+' ET':null].filter(Boolean);
    if(prefix.length)time.append(document.createTextNode(prefix.join(' · ')+' · '));
    time.append(el('span',label(date),'evidence-date-part'));
    time.dateTime=date;
    if(record.start&&record.end&&record.end!==date&&!record.date){
      const range=el('span',null,'evidence-timestamp');
      const end=el('time',label(record.end));end.dateTime=record.end;
      range.append(time,document.createTextNode(' to '),end);
      return range;
    }
    return time;
  }
  function incorporatedHistory(ids){
    if(!ids?.length)return null;
    const panel=el('section',null,'process-context');
    panel.append(el('h3','Earlier changes still in this text'));
    const list=el('ul');
    for(const id of ids){
      const event=byId.get(id),row=el('li');
      row.append(btn(event.title,'event',id,'term'));
      list.append(row);
    }
    panel.append(list);
    return panel;
  }
  function showProvision({id,move,piece}){
    inspector.replaceChildren(el('p','PROVISION','eyebrow'),
      el('h2',piece.label+' · '+piece.title));
    paneWhy(inspector,piece.watchReason??piece.why??(replayNavigation.hasRecord(move.record)?byId.get(move.record)?.why??piece.title:piece.title));
    paneBrief(inspector,el('p',move.status));
    if(move.notice)inspector.append(el('p',move.notice,'piece-notice'));
    const parts=el('dl',null,'provision-parts');
    for(const [name,description] of piece.parts)parts.append(el('dt',name),el('dd',move.changes[name]??description));
    if(piece.namespaceNote){
      const note=rich(el('p',null,'piece-notice'),piece.namespaceNote);
      if(piece.relatedPiece){
        const related=piece.relatedPiece;
        note.append(document.createTextNode(' '),btn(piece.relatedLabel??('Compare '+namespaceText(related)),'event',replayNavigation.provisionRoute(related,move.record),'term'));
      }
      inspector.append(note);
    }
    inspector.append(parts,link(piece.sourceLabel??'Read the provision ↗',data.terms[id].url));
    const history=incorporatedHistory(move.incorporatedRecords);
    if(history)inspector.append(history);
  }
  function fundingHeadsUp(voteWhy=null){
    const box=el('section',null,'process-context vehicle-watch-note');
    box.append(el('h3','Why it matters'));
    if(voteWhy)box.append(rich(el('p'),voteWhy));
    else box.append(el('p','The Senate could use H.R. 2913 to keep the government open and add other provisions at the same time.'));
    box.append(el('p','No published Senate replacement text has been verified. These are provisions to look for, not confirmed additions to H.R. 2913.'));
    const list=el('ul');
    const item=(label,links,note)=>{
      const line=el('li');
      line.append(el('strong',label+': '));
      links.forEach(([text,route],i)=>{
        if(i)line.append(document.createTextNode(' · '));
        line.append(btn(text,'event',route,'term'));
      });
      if(note)line.append(document.createTextNode('. '+note));
      return line;
    };
    list.append(
      item('NDAA: U.S.–Israel defense technology cooperation',[
        ['House §219','lex-sec219'],['Senate §1217','lex-sec1217']
      ],'Compare what each version would do'),
      item('IAA: U.S.–Israel intelligence sharing',[
        ['Intelligence bill §622','lex-sec622'],['Section 618 in the signed letter','lex-sec618']
      ],'Check the wording even if the intelligence bill stays separate'),
      item('Iran war funding cutoff',[
        ['Kaine–Duckworth draft amendment','iran-funding-draft']
      ],'Would cut off funding for offensive U.S. operations against Iran, with exceptions. The draft does not name a bill')
    );
    box.append(list,el('p','Look for the same wording or requirements, even if a section gets a new number.'));
    return box;
  }
  function showPackageForecast(scenario){
    const defense=scenario==='defense';
    const heading=defense?'Funding + defense bill':'Funding extension only';
    inspector.replaceChildren(
      el('p','FORECAST ONLY · NO REPLACEMENT TEXT CONFIRMED','eyebrow'),
      el('h2',packageForecast.bill+' · '+heading),
      fundingHeadsUp(),
      el('h3','Cheat sheet'),
      el('p',defense?'Negotiators could put agreed NDAA wording in the same bill as temporary government funding. No section is shown as transferred until a published draft identifies it.':
        'The Senate could use this bill for a temporary funding extension without folding in the defense bill. The defense and intelligence bills would remain separate.'),
      el('p','Dec. 9 is an illustrative date, not a scheduled vote. The IAA and the Iran funding cutoff are not confirmed in this bill.'),
      el('h3','What actually happened'),
      el('p',packageForecast.bill+' passed the House as the '+packageForecast.originalTitle+'. The Senate can consider replacement wording without first passing the original. If the Senate passes different wording, the House still has to approve that wording, or the chambers can negotiate further.'),
      btn('Open the Dec. 7 Senate step','event','senate-2913-cloture','term'),
      link('Read the original House-passed text ↗',packageForecast.officialText)
    );
  }
  function showJumpInfo(e){
    const nodes=e.processLink?.nodes.map(id=>flowById.get(id))??[];
    const destination=e.date?when(e):e.forecast?'the matching forecast':'the matching stop';
    const explanation='Closes this pane and selects '+destination+' in the replay scrubber above the flowchart.'+
      (nodes.length?' Look for '+(nodes.length===1?'node ':'nodes ')+nodes.map(n=>n.displayNumber===false?n.title:n.code+' ('+n.title+')').join(', ')+'.':'');
    inspector.replaceChildren(el('p','TIMELINE HELP','eyebrow'),el('h2','Jump to scrubber'));
    paneWhy(inspector,explanation);
    const url=new URL(location.href);url.searchParams.set('replay',e.id);url.hash='replay-scrubber';
    const jump=link('Jump to scrubber →',url.href);jump.dataset.replayRecord=e.id;
    inspector.append(jump);
  }
  function namespaceText(id){
    const piece=data.replayPieces[id];
    return [...piece.hierarchy.map(([label])=>label),piece.label].join(' / ');
  }
  function requestList(id,selected){
    const {source,requests,boardQueries}=data.letterRequests[id];
    const event=byId.get(id),panel=el('section',null,'letter-requests letter-email');
    const from=el('p',null,'letter-from');
    from.append(el('strong','From: '));
    const signers=event.people.find(group=>group.label.includes('signers'))?.ids??[];
    for(const [index,id] of signers.entries()){
      if(index)from.append(', ');
      const p=data.people[id],name=(p.district?'Rep. ':'Sen. ')+familyName(p)+' ('+p.party+'–'+p.state+')';
      from.append(btn(name,'person',id,'term'));
    }
    panel.append(from,el('p','Signers are shown; who drafted the letter is unknown.','fine'),el('h3','Re:'));
    const key=el('div',null,'letter-act-key');
    for(const input of actInputs){
      const label=input.closest('label').textContent.trim();
      const row=el('p');
      row.append(btn(label,'entity',input.value.toLowerCase(),'term'));
      key.append(row);
    }
    panel.append(key);
    function jumpFace(token,kind,code,markId){
      const badge=btn(null,'jumpBadge',markId,'letter-jump-badge');
      badge.dataset.billColor=token.billKey;
      tagActs(badge,actsForBill(token.billKey));
      badge.setAttribute('aria-label','Find '+code+' on the graph for the selected day');
      if(kind)badge.append(replayNavigation.icon(kind));
      badge.append(el('span',code));
      return badge;
    }
    const topics=el('ul',null,'letter-query-list');
    for(const [piece,query] of Object.entries(boardQueries??{})){
      const row=el('li');
      if(piece===selected)row.classList.add('letter-query-selected');
      const choices=el('div',null,'letter-query-choices');
      for(const [i,token] of query.targets.entries()){
        if(i)choices.append(el('span','or','letter-candidate-or'));
        const pair=el('span',null,'letter-query-pair');
        const text=data.billColors[token.billKey].label,section=data.replayPieces[token.piece].label;
        const amendment=byId.get(token.record).amendmentCode?.replace(/^[SH]\.Amdt\.\s+/,'');
        pair.append(jumpFace(token,'draft',text,'bill:'+token.billKey),el('span',amendment?' + ':'','letter-query-join'),
          jumpFace(token,amendment?'amendment':null,amendment?amendment+' · '+section:section,'piece:'+token.piece));
        choices.append(pair);
      }
      if(query.status==='ambiguous'){
        const identical=query.wordingComparison?.result==='identical';
        const note=el('span',identical?
          '(Both amendments have identical §618 wording. The signers didn’t say which one they meant.)':
          '(The signers didn’t say which amendment they meant.)','fine letter-query-ambiguity');
        if(identical)note.title='Compared the full text of §618, ignoring whitespace and page markers. This does not compare the rest of either amendment.';
        choices.append(note);
      }
      row.append(choices,rich(el('p'),requests[piece]));
      topics.append(row);
    }
    const recipients=event.people.find(group=>group.label.includes('recipients'));
    const status=el('p',null,'letter-jump-status fine');
    status.setAttribute('role','status');
    if(topics.children.length){
      const lead=tagActs(el('h3',null,'letter-line-items'),actsForPiece('sec618'));
      lead.dataset.billColor=data.replayPieces.sec618.billColor;
      const letter=data.letterRequests[id],count=letterReferenceCount(letter);
      lead.append(letterInboxCount(letter),document.createTextNode(
        count===1?' line item is important in this email:':' line items are important in this email:'));
      panel.append(lead,topics);
    }
    panel.append(status,link('Read the signed letter ↗',source));
    if(recipients){
      const detail=el('details'),list=el('p');
      detail.append(el('summary','Recipients (not signers)'));
      for(const [index,id] of recipients.ids.entries()){
        if(index)list.append(', ');
        list.append(btn(personLabel(id),'person',id,'term'));
      }
      detail.append(list);panel.append(detail);
    }
    return panel;
  }
  const rosterOutcomes={yes:'Voted yes',no:'Voted no',present:'Voted present',notVoting:'Did not vote'};
  const partyShort={R:'Republicans',D:'Democrats',I:'Independents'};
  function voteRosterRoute(route){
    const match=/^vote-roster--([\w-]+)--(yes|no|present|notVoting)$/.exec(route);
    const event=match&&byId.get(match[1]),outcome=match?.[2];
    return event?.rollCall?.roster?.[outcome]?.length?{event,outcome}:null;
  }
  function voteRosterButton(event,outcome,label){
    const route='vote-roster--'+event.id+'--'+outcome;
    if(!voteRosterRoute(route))return el('strong',label);
    return btn(label,'event',route,'term vote-roster-link');
  }
  function showVoteRoster({event,outcome}){
    const vote=event.rollCall,ids=vote.roster[outcome];
    inspector.replaceChildren(el('p','HOUSE ROLL CALL '+vote.number+' · '+when(event),'eyebrow'),
      el('h2',rosterOutcomes[outcome]+' ('+ids.length+')'));
    paneWhy(inspector,event.ukraineBadge?event.why:'This was the vote on the whole House defense bill, H.R. 8800. It was not a separate vote on §219.');
    const navigation=el('p',null,'vote-roster-navigation');
    for(const [key,group] of Object.entries(vote.roster)){
      if(key!==outcome&&group.length)navigation.append(voteRosterButton(event,key,rosterOutcomes[key]+' ('+group.length+')'));
    }
    inspector.append(navigation,link('Check the official named roll call ↗',vote.source));
    const label=el('label','Find a representative','group-roster-search');
    const input=el('input');input.type='search';input.placeholder='Last name, state or party';
    label.append(input);
    const count=el('p',null,'card-meta');count.setAttribute('role','status');
    inspector.append(label,count);
    const sections=[];
    for(const [party,name] of Object.entries(partyShort)){
      const members=ids.filter(id=>data.people[id].party===party);
      if(!members.length)continue;
      const section=el('section',null,'vote-party-roster'),list=el('ul',null,'group-member-list');
      section.dataset.voteParty=party;
      section.append(el('h3',name+' ('+members.length+')'),list);
      const rows=members.map(id=>{
        const p=data.people[id],row=el('li');
        row.append(btn(personLabel(id),'person',id,'term'));
        list.append(row);
        return {row,search:[p.name,p.state,party,name,p.district].join(' ').toLowerCase()};
      });
      sections.push({section,rows});inspector.append(section);
    }
    input.addEventListener('input',()=>{
      const words=input.value.toLowerCase().trim().split(/\s+/).filter(Boolean);
      let shown=0;
      for(const {section,rows} of sections){
        for(const {row,search} of rows)row.hidden=!words.every(word=>search.includes(word));
        const visible=rows.filter(({row})=>!row.hidden).length;
        section.hidden=!visible;shown+=visible;
      }
      count.textContent=words.length?shown+' of '+ids.length+' shown':'';
    });
  }
  function rollCallSummary(event){
    const vote=event.rollCall;
    const box=el('section',null,'vote-summary');
    box.setAttribute('aria-label','Recorded vote breakdown');
    const parties=Object.entries(vote.byParty);
    const categories=[['yes','Yes'],['no','No'],['present','Present'],['notVoting','Didn’t vote']];
    const total=key=>parties.reduce((count,[,votes])=>count+votes[key],0);
    const partyLabels={
      Republican:['Republican','Republicans'],
      Democratic:['Democrat','Democrats'],
      Independent:['independent','independents']
    };
    box.append(el('strong',total('yes')+' yes, '+total('no')+' no · '+(total('yes')+total('no'))+' yes/no votes cast'));
    const list=el('ul');
    for(const [key,label] of categories){
      const counts=parties.filter(([,votes])=>votes[key]>0).sort((a,b)=>b[1][key]-a[1][key]);
      if(!counts.length&&key==='present')continue;
      const breakdown=counts.map(([party,votes])=>votes[key]+' '+(partyLabels[party]?.[votes[key]===1?0:1]??party)).join(', ');
      const row=el('li');
      row.append(voteRosterButton(event,key,label+' ('+total(key)+'):'),document.createTextNode(breakdown?' '+breakdown:' None'));
      list.append(row);
    }
    box.append(list,link('House Clerk · Roll call no. '+vote.number,vote.source));
    return box;
  }
  function otherAmendmentSections(e){
    return (e?.amendmentContents??[]).map(g=>({...g,codes:g.codes.filter(code=>!(e.featuredSectionCodes??[]).includes(code))})).filter(g=>g.codes.length);
  }
  function amendmentContents(e){
    const groups=otherAmendmentSections(e),count=groups.reduce((n,g)=>n+g.codes.length,0);
    const disclosure=el('details',null,'amendment-contents');
    const summary=el('summary');
    summary.append(tagActs(el('span',String(count),'amendment-section-count pane-section-count'),actsForRecord(e)),
      document.createTextNode(' other sections in this amendment'));
    disclosure.append(summary);
    const list=el('ul');
    for(const g of groups){
      const li=el('li');li.append(el('strong',g.label),document.createTextNode(' · '+g.codes.map(n=>'§'+n).join(', ')));list.append(li);
    }
    disclosure.append(list,link('Read the official table of contents ↗',e.sources[1][1]+'#:~:text=Table%20of%20Contents.%2D%2DThe%20table%20of%20contents'));
    return disclosure;
  }
  function procedureReadout(event){
    const match=data.procedureByRecord?.[event.id];
    const rule=match&&data.houseProcedures?.[match[0]];
    if(!rule)return null;
    const panel=el('section',null,'process-context rule-readout');
    panel.append(el('h3',rule.heading));
    const terms=el('dl');
    for(const [label,details] of rule.details)terms.append(el('dt',label),rich(el('dd'),details));
    const disposition=el('p');
    disposition.append(el('strong','What happened at this step: '),document.createTextNode(match[1]));
    const sources=el('ul');
    for(const [label,url] of rule.links){const item=el('li');item.append(link(label+' ↗',url));sources.append(item);}
    panel.append(terms,disposition,sources);
    return panel;
  }
  function evidenceTrailReadout(event){
    const trail=event.evidenceTrail;
    if(!trail)return null;
    const panel=el('section',null,'process-context evidence-trail-readout');
    panel.append(el('h3',trail.heading??'Follow the evidence'));
    for(const [heading,copy,sources] of trail.sections??[]){
      const part=el('section'),paragraph=el('p');
      let remaining=copy;
      for(const [address,url] of trail.contactsBySection?.[heading]??[]){
        const index=remaining.indexOf(address);
        if(index<0)continue;
        rich(paragraph,remaining.slice(0,index));
        paragraph.append(link(address,url));
        remaining=remaining.slice(index+address.length);
      }
      rich(paragraph,remaining);
      part.append(el('h4',heading),paragraph);
      const links=el('ul',null,'organ-funding-sources');
      for(const [label,url] of sources){
        const row=el('li');row.append(link(label+' ↗',url));links.append(row);
      }
      part.append(links);panel.append(part);
    }
    if(trail.related?.length){
      const links=el('ul',null,'organ-funding-sources');
      for(const [label,id] of trail.related){
        const row=el('li');row.append(btn(label,'event',id,'term'));links.append(row);
      }
      panel.append(links);
    }
    return panel;
  }
  function organFundingReadout(event){
    const guide=data.organFundingGuide, step=guide?.records[event.id];
    if(!step)return null;
    const panel=el('section',null,'process-context organ-funding-readout');
    panel.append(el('h3','How the stopgap changed the Iran negotiations'),
      rich(el('p'),step),link('Watch Julian Andreone’s Breaking Points interview ↗',guide.interview));
    for(const [heading,copy,sources] of guide.sections){
      const item=el('section'), citations=el('ul',null,'organ-funding-sources');
      for(const [label,url] of sources){const li=el('li');li.append(link(label+' ↗',url));citations.append(li);}
      item.append(el('h4',heading),rich(el('p'),copy),citations);panel.append(item);
    }
    return panel;
  }
  function recordedPartyVote(vote){
    const box=el('section',null,'vote-summary recorded-party-vote');
    const table=el('table'),head=el('thead'),headRow=el('tr'),body=el('tbody'),foot=el('tfoot');
    table.append(el('caption','Recorded vote by party · yes and no only'),head,body,foot);
    head.append(headRow);
    for(const label of ['Party','Yes','No']){
      const header=el('th',label);header.scope='col';headRow.append(header);
    }
    const row=(parent,label,yes,no)=>{
      const tr=el('tr'),header=el('th',label);header.scope='row';
      tr.append(header,el('td',String(yes)),el('td',String(no)));parent.append(tr);
    };
    const parties=Object.entries(vote.byParty);
    for(const [party,{yes,no}] of parties)row(body,party,yes,no);
    row(foot,'Total',...['yes','no'].map(k=>parties.reduce((n,[,counts])=>n+counts[k],0)));
    box.append(el('strong',vote.tally),table,link(vote.sourceLabel??'Official roll call and named voters',vote.source));
    return box;
  }
  function s1353SenatePathGuide(event){
    const guide=data.s1353SenatePathGuide;
    if(!guide||event.lane!=='s1353'||!event.id.startsWith('fia-s1353-'))return null;
    const panel=el('section',null,'process-context s1353-path-guide');
    panel.append(el('h3','Three options before the Senate'),
      el('p','These were alternatives before the Senate early Dec. 17, not three actions the bill took. The board’s count bubbles count numbered proposals, not versions adopted.'));
    panel.append(
      el('h4','Why five tiny timing edits mattered'),
      rich(el('p'),'[[thune]] first asked the Senate to accept the House’s surveillance text as-is and filed for a vote to limit debate on that motion. The five numbered proposals only change when the bill would take effect. The Senate Press Gallery calls that “filling the tree”: occupying the available amendment slots.'),
      el('p','A slot is a place for a proposal to be officially pending, not a limit on what senators can write or file. Think of a shared document: there is room for one proposed edit and one edit to that edit. The one-day proposal and the two-day edit occupied both places on the accept-with-a-change path. The three-to-five-day proposals filled positions on the separate committee-referral path.'),
      el('p','Treating the timing edits as placeholders is an inference, not a finding about Thune’s motive.'));
    const occupancy=el('p','All five slots were occupied starting around 12:45 a.m. Eastern on Dec. 17. The Senate withdrew both branches by unanimous consent before it began voting on the unchanged House text at 3:01 a.m. Eastern on Dec. 20, about 74 hours later. This was elapsed time, not time spent debating. ');
    occupancy.append(link('Withdrawals and final vote','https://www.senate.gov/legislative/LIS/floor_activity/12_19_2026_Senate_Floor.htm'));
    const filed=el('p','Senators could still file proposals in writing. On Dec. 18, Sen. Rand Paul submitted S.Amdt. 7137, which would require a warrant for certain searches of Americans’ communications. It was printed, ordered to lie on the table, and did not get a floor vote. Filing it did not open a slot. ');
    filed.append(link('Paul’s printed warrant amendment','https://www.govinfo.gov/content/pkg/CREC-2026-12-18/pdf/CREC-2026-12-18.pdf#page=52'));
    panel.append(occupancy,filed);
    for(const [title,steps] of guide.paths){
      const list=el('ul');
      for(const [key,copy] of steps){
        const id='fia-s1353-senate-'+key+'-dec17';
        const label=byId.get(id).boardMarker.label;
        const item=el('li'),current=id===event.id;
        const heading=current?el('strong',label):btn(label,'event',id,'term');
        if(current){item.dataset.currentPathStep='';heading.setAttribute('aria-current','step');}
        if(byId.get(id).custodyConductWatch){
          heading.classList.add('conduct-path-label');
          heading.prepend(window.FlockCustody.conductIcon(),replayNavigation.icon('amendment'));
        }
        item.append(heading,rich(el('p'),copy));list.append(item);
      }
      panel.append(el('h4',title),list);
    }
    const analogy=el('p');
    analogy.append('Think of them as ',el('strong','pending suggestions in a shared document'),
      '. Some suggestions edit other suggestions. The printed amendments change when the bill would take effect, not what the surveillance rules say. The floor record does not show that any were adopted.');
    const resolved=['fia-s1353-senate-concurred-dec20','fia-s1353-house-notice-dec21','fia-s1353-enrolled-dec22'].includes(event.id);
    if(resolved)
      panel.append(el('h4','What the Senate chose'),
        el('p','The Senate accepted the House text unchanged. The numbered timing proposals did not change the text the two chambers approved.'));
    panel.append(analogy,
      el('h4',resolved?'How the choices worked':'What happens next'),
      el('p','There is no three-way vote. If the Senate votes to limit debate on the motion to accept the House text, and that vote succeeds, the pending committee-referral motion falls. The two accept-with-a-change proposals can remain pending. Limiting debate is not passage: accepting the House text unchanged avoids another House vote; changing it requires the House to agree again.'),
      link('Senate floor record',guide.source),' · ',link('Printed amendments · p. S6628',guide.textSource),' · ',
      link('Senate Press Gallery · amendment tree','https://www.dailypress.senate.gov/wednesday-december-16-2026/'),' · ',
      link('Congressional Research Service · procedural rules','https://www.everycrsreport.com/reports/R41003.html'));
    return panel;
  }
  function record(e,bill,scope){
    if(!e)return;
    const heading=el('div',null,'record-pane-heading');
    if(e.id==='senate-6574')heading.append(rich(el('h2'),'[[sec618-amdt6574|S.Amdt. 6574]] · U.S.–Israel intelligence sharing ([[sec618-amdt6574|§618]])'));
    else heading.append(el('h2',scope?'Signed letter · '+data.replayPieces[scope.piece].label:bill?bill.label+' · '+bill.version:recordTitle(e)));
    const nodes=e.processLink?.nodes.map(id=>flowById.get(id))??[];
    const numbered=nodes.filter(n=>n.displayNumber!==false);
    if(replayNavigation.hasRecord(e.id)&&numbered.length){
      const numbers=numbered.map(n=>n.code);
      const location=el('span',(numbers.length===1?'Node ':'Nodes ')+numbers.join(', '),'record-node-code');
      location.title=numbered.map(flowLabel).join('; ');
      const actions=el('div',null,'record-pane-actions');
      actions.append(location);heading.append(actions);
    }
    inspector.replaceChildren(el('p',(bill?'BILL VERSION / ':'')+e.status,'eyebrow'),heading);
    if(e.v2MethodStories?.length){
      const story=el('section',null,'v2-method-panel process-context');
      // Preserve the source-verified actor and party/state once. Generic
      // narrative person linking can otherwise rewrite or duplicate these.
      story.setAttribute('data-no-enrichment','');
      story.append(el('p',e.v2MethodStories[0].text,'v2-method-full-text'));
      if(e.v2MethodStories.length>1){
        const detail=el('details'),list=el('ul');
        detail.append(el('summary','Other documented actions at this stop'));
        for(const item of e.v2MethodStories.slice(1)){
          const li=el('li',item.text);li.append(' ',link('Source ↗',item.source));list.append(li);
        }
        detail.append(list);story.append(detail);
      }
      inspector.append(story);
    }
    const links=el('ul',null,'sources');
    for(const [name,url] of e.sources){const li=el('li');li.append(link(name,url));links.append(li);}
    if(e.evidenceDisclosure){
      const [label,copy]=e.evidenceDisclosure;
      const notice=el('p',null,'piece-notice evidence-disclosure');
      notice.append(el('strong',label+': '),document.createTextNode(copy));
      inspector.append(notice,el('h3','What the evidence shows'),links);
    }
    const billKey=eventBillScopes[e.id]??(bill&&billTerms[bill.label]);
    // Keep one instance of each explanation, whether it came from the
    // lead, the reader brief, or the linked process node.
    const shownCopy=new Set();
    function newCopy(text,keep=true){
      const key=text?.trim().replace(/\s+/g,' ');
      if(!key||shownCopy.has(key)||!keep)return false;
      shownCopy.add(key);
      return true;
    }
    newCopy(e.title);
    const organGuide=organFundingReadout(e);
    if(organGuide){
      if(newCopy(e.why))paneWhy(inspector,e.why);
      if(e.recordedVote?.byParty)inspector.append(recordedPartyVote(e.recordedVote));
      inspector.append(organGuide);
    }
    const rule=procedureReadout(e);
    if(rule)inspector.append(rule);
    if(e.debateTurns||e.verifiedActors){
      const speakers=el('section',null,'agenda-brief');
      const heading=el('h3',e.verifiedActors?'Verified actors':e.custodySpeech?'Documented remarks':'Speaking turns');
      const evidence=window.FlockCustody.actionEvidence(e,data.people,data.campaignSupportSnapshot);
      if(e.verifiedActors&&evidence.bySpeaker.size&&!e.campaignSupportReferences){
        const count=el('span',String(evidence.bySpeaker.size),'custody-debate-support-count pane-actor-support-count');
        count.setAttribute('aria-label',evidence.bySpeaker.size+' verified actors with sourced pro-Israel campaign support');
        heading.prepend(count,' ');
      }
      speakers.append(heading);
      if(evidence.partial)speakers.append(el('p','Partial coverage: only verified speaking turns are shown. This is not a complete debate count.'));
      if(evidence.turns.length){
        const turns=el('ol');
        const shown=new Set();
        for(const [index,turn] of evidence.turns.entries()){
          const item=el('li');
          const isRogers=turn.personId==='rogers'&&turn.speaker===data.people.rogers?.name;
          if(isRogers){
            item.append(btn(personLabel('rogers'),'person','rogers','term'));
            if(turn.source)item.append(' ',link('Source ↗',turn.source));
          }else if((e.custodyNegotiation||e.campaignSupportReferences)&&data.people[turn.personId]){
            const p=data.people[turn.personId];
            const district=p.district?'–'+p.district:'';
            item.append(btn(turn.speaker+' ('+p.party+'–'+p.state+district+')','personFlag',turn.personId,'term'));
            if(turn.source&&!e.campaignSupportReferences)item.append(' ',link('Source ↗',turn.source));
          }else item.append(turn.source?link(turn.speaker,turn.source):document.createTextNode(turn.speaker));
          if(turn.action)item.append(document.createTextNode(' · '+turn.action));
          const support=evidence.bySpeaker.get(turn.personId);
          if(support&&!e.campaignSupportReferences&&!isRogers){
            const flag=btn('🇮🇱','personFlag',turn.personId,'term custody-debate-support');
            flag.dataset.debateTurnFlag=String(index);
            flag.setAttribute('aria-label','Open '+turn.speaker+' profile: sourced pro-Israel campaign support reported');
            item.append(document.createTextNode(' '),flag);
          }
          if(support&&!e.campaignSupportReferences&&!isRogers&&!shown.has(turn.personId)){
            shown.add(turn.personId);
            item.append(document.createTextNode(' · '),link('Track AIPAC: '+formatSupport(support.amount)+' ('+support.period+')',support.source));
            if(support.methodology)item.append(document.createTextNode(' · '+support.methodology));
            if(support.methodologySource)item.append(document.createTextNode(' '),link('Methodology',support.methodologySource));
          }
          turns.append(item);
        }
        speakers.append(turns);
      }else speakers.append(el('p','An official turn-by-turn source has not been verified. No count is shown.'));
      inspector.append(speakers);
    }
    const stitched=(e.custodySections??[]).filter(entry=>entry.group==='added-surveillance');
    if(stitched.length){
      const header=el('h3',null,'custody-stitched-heading');
      const count=el('span',String(stitched.length),'amendment-section-count pane-section-count');
      count.setAttribute('aria-label',stitched.length+' components');
      header.append(count,' The following surveillance components were stitched in:');
      const list=el('ul',null,'process-context custody-stitched-list');
      for(const {record,label} of stitched){
        const item=el('li');
        item.append(btn(label,'event',record,'plain'));
        const fact=byId.get(record)?.fact;
        if(fact)item.append(el('p',fact));
        list.append(item);
      }
      const note=el('p','These are three components of one new statutory section (§2). Retained separately: ','card-meta');
      const memorial=e.custodySections.find(entry=>entry.group==='memorial');
      if(memorial)note.append(btn(memorial.label,'event',memorial.record,'plain'));
      inspector.append(header,list,note);
      const archiveDiff=e.custodyArchiveDiff??byId.get('fia-s1353-house-text-dec16-sec2')?.custodyArchiveDiff;
      if(archiveDiff){
        const details=el('details',null,'amendment-contents custody-archive-diff');
        const editions=el('ul',null,'custody-archive-editions');
        for(const entry of [archiveDiff.before,archiveDiff.after]){
          const li=el('li');
          li.append(document.createTextNode(entry.label+' · '),link(entry.url,entry.url));
          editions.append(li);
        }
        const pre=el('pre',null,'custody-archive-patch');
        const code=el('code');
        for(const [i,line] of archiveDiff.lines.entries()){
          const kind=i>2&&line.startsWith('+')?' addition':i>2&&line.startsWith('-')?' removal':'';
          code.append(el('span',line+'\n','custody-archive-line'+kind));
        }
        pre.append(code);
        details.append(el('summary','Git diff: what was stitched in'),el('p','Compared the two Git Congress editions. Print headers and line numbers are omitted; §1 is unchanged and §2 is added.'),editions,pre);
        const credit=el('p',null,'custody-archive-credit');
        credit.append(link('git diff from git_congress','https://github.com/angry-citizens-brigade/git_congress/blob/main/README.md'));
        inspector.append(credit,details);
      }
    }
    if(e.agendaBrief){
      const brief=el('div',null,'agenda-brief');
      for(const [label,copy] of e.agendaBrief){
        const section=el('section');
        section.append(el('h3',label),rich(el('p'),copy));
        brief.append(section);
      }
      inspector.append(brief);
    }
    if(newCopy(e.why,!rule&&!e.agendaBrief)){
      if(e.id==='senate-2913-cloture')inspector.append(fundingHeadsUp(e.why));
      else paneWhy(inspector,e.why,!!e.stageBadge?.holdUntil);
    }
    const brief=[];
    if(newCopy(e.means,!rule&&!e.agendaBrief))brief.push(rich(el('p'),e.means));
    if(newCopy(e.fact,!rule&&!e.agendaBrief&&!data.letterRequests?.[e.id])){
      const facts=rich(el('p'),e.fact);
      if(e.campaignSupportReferences&&e.verifiedActors?.[0]?.source)
        facts.append(' ',link('Congressional Record ↗',e.verifiedActors[0].source));
      brief.push(facts);
    }
    if(brief.length)paneBrief(inspector,...brief);
    const paths=s1353SenatePathGuide(e);
    if(paths)inspector.append(paths);
    if(e.possibleBill){
      const scopeNote=el('section',null,'process-context vehicle-watch-note');
      scopeNote.append(el('h3','Which bill number?'),rich(el('p'),e.possibleBill));
      inspector.append(scopeNote);
    }
    if(e.id==='senate-procedure')inspector.append(fundingHeadsUp());
    else if(['senate-6574','senate-6691'].includes(e.id)){
      const watch=el('section',null,'process-context vehicle-watch-note');
      watch.append(el('h3','What to watch'),rich(el('p'),'Check whether the wording in [['+(e.id==='senate-6691'?'sec618-amdt6691':'sec618-amdt6574')+'|§618]] appears in a later [[s4784|defense bill]] or [[s4615|intelligence bill]]. Submitting this amendment did not change either bill.'));
      inspector.append(watch);
    }else if(!rule&&billConcerns[billKey])inspector.append(billConcern(billKey,'What to watch'));
    if(e.draftSection&&!scope){
      const note=el('section',null,'process-context vehicle-watch-note');
      note.append(el('h3','Why we’re watching'),el('p','Senators released the wording publicly, but the draft has no identified bill or formal amendment number. Until it is filed or appears in a published bill, we can’t verify where it would go or whether senators will vote on it.'));
      inspector.append(note,draftStructure(e.draftSection));
    }
    if(e.supersedesBadge&&e.amendmentCode){
      inspector.append(el('p','House Rules submission '+amendmentBadgeCode(e)+' is listed as item '+e.amendmentCode.replace('No. ','')+' in the House report. These are two numbers for the same amendment.','card-meta'));
    }
    if(e.amendmentContents)inspector.append(amendmentContents(e));
    if(e.verifiedOtherChanges?.length){
      const more=el('details',null,'amendment-contents'),list=el('ul');
      more.append(el('summary',e.verifiedOtherChanges.length+' other verified changes'));
      for(const change of e.verifiedOtherChanges){
        const li=el('li');
        li.append(link(change.label,change.source),document.createTextNode(' · '+change.summary));
        list.append(li);
      }
      more.append(list); inspector.append(more);
    }
    for(const [chamber,referral] of [['House',e.houseCommitteeReferrals],['Senate',e.senateCommitteeReferrals]]){
      if(!referral)continue;
      const {date,source,committees}=referral;
      const referrals=el('section',null,'process-context committee-referrals'),list=el('ol');
      for(const name of committees)list.append(el('li',name));
      referrals.append(el('h3',chamber+' committee referrals ('+committees.length+')'),
        el('p','Referred '+date.slice(0,4)+' · '+pretty(date)+'. This counts referrals, not approvals.'),
        list,link('See the original referral ↗',source));
      inspector.append(referrals);
    }
    if(e.rollCall)inspector.append(rollCallSummary(e));
    if(e.custodySections?.length&&!stitched.length){
      const sections=el('ul',null,'process-context');
      const insertionCount=e.custodySections.filter(entry=>entry.group==='surveillance-heading'||entry.group==='extension-source').length;
      for(const {record,label} of e.custodySections){
        const item=el('li');
        item.append(record===e.id?el('strong',label):btn(label,'event',record,'plain'));
        const summary=insertionCount&&byId.get(record)?.fact;
        if(summary)item.append(el('p',summary));
        sections.append(item);
      }
      const heading=el('h3','Provisions in this edition');
      if(insertionCount){
        const count=el('span',String(insertionCount),'status');
        count.setAttribute('aria-hidden','true');
        heading.append(' ',count);
      }
      inspector.append(heading);
      if(insertionCount)inspector.append(el('p',e.custodySections.some(entry=>entry.group==='extension-source')?'1 source section for this comparison: §19. The count does not include the rest of H.R. 11245.':insertionCount+' inserted section: §2. Its three subsections are listed below. §1 is the retained memorial text.'));
      inspector.append(sections);
    }
    if(e.custodyTextRecord)inspector.append(btn('Read the exact House text approved in this vote','event',e.custodyTextRecord,'plain'));
    if(e.recordedVote?.byParty&&!organGuide)inspector.append(recordedPartyVote(e.recordedVote));
    if(e.recordedVote&&!e.recordedVote.byParty){const result=el('p',null,'vote-summary');result.append(el('strong',e.recordedVote.tally),' ',link(e.recordedVote.sourceLabel??'Official roll call',e.recordedVote.source));inspector.append(result);}
    const history=incorporatedHistory(e.incorporatedRecords);
    if(history)inspector.append(history);
    const law=enactedPublicLaw(e);
    if(law)inspector.append(link('Read Public Law '+law.publicLaw+' ↗',law.source));
    if(data.letterRequests?.[e.id])inspector.append(requestList(e.id,scope?.piece));
    if(retiredTiming(e)){
      inspector.append(el('p','Earlier timing forecast retired. Reason recorded at the time: '+e.forecast.retiredReason,'forecast-note'));
    }else if(e.forecast){const box=el('p',null,'forecast-note');box.append(el('strong',dateLabel(e.forecast)+(e.forecast.condition?' · '+e.forecast.condition:'')+'. '),document.createTextNode(e.forecast.recheck));inspector.append(box);}
    if(['next-text','next-house','next-senate','ndaa-11244-published'].includes(e.id))inspector.append(defenseTiming());
    if(e.processLink&&!scope){
      const panel=el('div',null,'process-context');
      if(newCopy(e.processLink.caption))panel.append(el('strong',e.processLink.caption));
      if(newCopy(e.processLink.explanation,!rule))panel.append(rich(el('p'),e.processLink.explanation));
      for(const id of e.processLink.nodes){const n=flowById.get(id);panel.append(btn(n.displayNumber===false?'Open '+n.title:'Flow '+n.code+': '+n.title,'event','process-'+id,'plain'));}
      inspector.append(panel);
    }
    const role=el('div',null,'attribution');
    for(const [label,val,person] of [['Public actor',e.actor,e.authorEntity??(e.campaignSupportReferences?e.panelPersonAliases?.[e.actor]:null)],[e.custodySpeech?'Speech attribution':'Draft authorship',e.authorship,null]]){
      if(!val)continue;
      const box=el('div');box.append(el('small',label),person?btn(val,data.people[person]?'person':'entity',person,'term'):rich(el('strong'),val));role.append(box);
    }inspector.append(role);
    const rulesSource=data.groupRosters?.houseRules?.eventSources?.[e.id];
    if(rulesSource)addGroupRoster(inspector,'houseRules',{asOf:e.date,source:rulesSource});
    if(e.firstShownOnBoard)inspector.append(el('p','Published '+pretty(e.date)+' · Added to the staging board '+pretty(e.firstShownOnBoard),'card-meta'));
    if(e.oversightHighlights?.length){
      inspector.append(el('h3','Highlights from the hearing'));
      const notes=el('ul');for(const [name,summary,source] of e.oversightHighlights){const row=el('li');row.append(el('strong',name+': '),document.createTextNode(summary+' '),link('Source ↗',source));notes.append(row);}inspector.append(notes);
      inspector.append(el('h3','What came out of the hearing'),el('p',e.means),el('h3','What to watch · verified through Dec. 28'),el('p',e.oversightNext));
      const fundingBlock=el('section');fundingBlock.dataset.hearingFundingList='';fundingBlock.append(el('h3','Campaign support · source snapshot Dec. 29, 2026'),el('p','Track AIPAC reports career pro-Israel PAC and large-donor support, including independent expenditures. Bribery Is Legal reports career defense-associated campaign support; amounts may overlap, are not personal income, and do not establish motive. Not verified is not zero. A prior total is labelled with its older check date.'));const methods=el('p');methods.append(link('Track AIPAC methodology ↗',data.campaignSupportSnapshot.methodology),' · ',link('Bribery Is Legal career data ↗','https://www.briberyislegal.org/api/members.json'));fundingBlock.append(methods);inspector.append(fundingBlock);
      const related=el('ul');for(const id of e.oversightRelated??[]){const row=el('li');row.append(btn(byId.get(id).title,'event',id,'plain'));related.append(row);}inspector.append(el('h3','Related Flock records · not hearing handoffs'),related);
    }
    for(const group of (data.letterRequests?.[e.id]?[]:e.people??[])){
      const list=el('ul',null,'person-list');
      for(const id of group.ids){
        const p=data.people[id],card=el('li',null,'person-card');
        card.append(btn(personLabel(id),'person',id,'term'));addContact(card,p);list.append(card);
      }
      inspector.append(el('h3',group.label),list);
    }
    if(e.textSources?.length){
      const list=el('ul');
      for(const source of e.textSources){
        const item=el('li');
        item.dataset.textComparison=source.record;item.tabIndex=-1;
        const icon=textSourceOperationIcon(source.operation);
        if(icon){
          const key=el('strong',null,'text-source-operation-key');
          key.append(icon,document.createTextNode(textSourceOperationLabels[source.operation]+':'));
          item.append(key,document.createTextNode(' '));
        }
        item.append(link(source.label,source.sourceUrl),document.createTextNode(' → '),link(source.destination,source.targetUrl),el('p',source.note));
        list.append(item);
      }
      inspector.append(el('h3','Text sources'),list);
    }
    if(e.terms.length&&!scope){const wrap=el('div',null,'terms');wrap.append(el('span','Explain:'),...e.terms.map(t=>btn(data.terms[t].name,'entity',t,'term')));inspector.append(wrap);}
    if(!e.evidenceDisclosure)inspector.append(el('h3','Check the record'),links);
    const trail=evidenceTrailReadout(e);
    if(trail)inspector.append(trail);
  }
  function showProcess(n){
    inspector.replaceChildren(el('p',n.displayNumber===false?'PROPOSALS':'FLOW NODE '+n.code,'eyebrow'),el('h2',n.title));
    paneWhy(inspector,n.body);
    if(n.id===data.process.current)inspector.append(el('p',data.process.position));
    const dated=all.filter(e=>recordInScope(e)&&e.processLink?.nodes.includes(n.id));
    if(dated.length){
      const ul=el('ul');for(const e of dated){
        const li=el('li');li.append(btn(when(e)+' · '+recordTitle(e),'event',e.id,'plain'),el('small',' · '+e.processLink.caption));
        ul.append(li);
      }
      inspector.append(el('h3','Related dated records'),ul);
    }
    if(n.id==='agreed-text')inspector.append(defenseTiming());
    for(const e of dated){const a=actionsByAnchor.get(e.id);if(a)inspector.append(btn('📝 '+actionNumber(a)+' · '+a.label,'event',a.details,'plain'));}
    if(n.context)inspector.append(el('p',n.context));
    if(['house','senate','revise'].includes(n.id)){
      const group=n.id==='revise'?'negotiators':n.id;
      const row=el('p');row.append(btn('Open '+data.terms[group].name,'event','lex-'+group,'term'));inspector.append(row);
    }
    if(n.related?.length){
      const list=el('ul');for(const id of n.related){
        const related=flowById.get(id),item=el('li'),b=btn('Flow '+related.code+' · '+related.title,'event','process-'+id,'plain');
        item.append(b);list.append(item);
      }inspector.append(el('h3','Related formal steps'),list);
    }
    if(n.sources?.length){
      const list=el('ul');for(const [name,url] of n.sources){const item=el('li');item.append(link(name,url));list.append(item);}
      inspector.append(list);
    }
    inspector.append(btn(n.displayNumber===false?'Show on the board ↓':'Show node '+n.code+' in the flow ↓','flowJump',n.id,'plain'));
    if(n.tone!=='influence')inspector.append(document.createTextNode(' · '),btn(n.id==='senate-pass-version'?'Open the Senate vote forecast':'Open supporting record','event',n.event,'plain'));
  }
  function focusFlowItem(target){
    if(!target)return;
    closeEvidence();
    const r=target.getBoundingClientRect(),frame=flowScroll.getBoundingClientRect();
    flowScroll.scrollLeft+=r.left-frame.left-Math.min(230,flowScroll.clientWidth*.4);
    target.scrollIntoView({block:'center',inline:'nearest'});
    target.focus({preventScroll:true});
  }
  function showAction(a){
    inspector.replaceChildren(el('p','📝 '+actionNumber(a),'eyebrow'),el('h2',a.label));
    paneWhy(inspector,a.summary);
    if(a.sources?.length){
      const sourceList=el('ul',null,'sources');
      for(const [title,url] of a.sources){const li=el('li');li.append(link(title,url));sourceList.append(li);}
      inspector.append(sourceList);
    }
    const next=data.actionPlan.items.filter(item=>item.step===a.step+1);
    if(next.length){
      const list=el('ul',null,'action-links');
      for(const item of next){const li=el('li');li.append(btn('📝 '+actionNumber(item)+' · '+item.label,'event',item.details,'plain'));list.append(li);}
      inspector.append(el('h3','Read the older drafts now; compare in either order once the new wording is out'),list);
    }
  }
  const formatSupport=value=>new Intl.NumberFormat('en-US',{style:'currency',currency:'USD',maximumFractionDigits:0}).format(value);
  const hearingFinance=id=>data.hearingCampaignSupport?.[data.people[id]?.bioguide??id];
  const positiveHearingSupport=id=>{const a=hearingFinance(id)?.aipac;return !!((a?.amountUsd>0&&a.source&&a.checkedOn)||(a?.prior?.amountUsd>0&&a.prior.source&&a.prior.checkedOn));};
  function hearingFundingValues(id){
    const finance=hearingFinance(id),line=el('span',null,'hearing-funding-inline');line.dataset.hearingFunding=id;
    if(!finance)return line;
    const a=finance.aipac,b=finance.defense;
    const money=x=>x.amountUsd===null?'Not verified':new Intl.NumberFormat('en-US',{style:'currency',currency:'USD',minimumFractionDigits:0,maximumFractionDigits:2}).format(x.amountUsd);
    const value=(label,x)=>link(label+': '+money(x),x.source);
    line.append(' (',value('Track AIPAC',a));
    if(a.prior)line.append('; ',link('prior '+money(a.prior)+' · '+a.prior.checkedOn,a.prior.source),'; current tracker says rejects AIPAC, no numeric total displayed');
    if(a.note)line.title=a.note;
    line.append(' · ',value('Bribery Is Legal / defense',b),')');return line;
  }
  function markHearingActor(name,id){
    if(!positiveHearingSupport(id))return;
    const adjacent=name.nextElementSibling;
    if(adjacent?.classList.contains('custody-debate-support')||adjacent?.nextElementSibling?.classList.contains('custody-debate-support'))return;
    const flag=btn('🇮🇱','personFlag',id,'term custody-debate-support');flag.dataset.hearingSupportFlag='';
    flag.setAttribute('aria-label','Open '+data.people[id].name+' profile: sourced pro-Israel campaign support reported');
    name.after(document.createTextNode(' '),flag);
  }
  function addHearingFundingReferences(root,subject){
    const block=root.querySelector('[data-hearing-funding-list]');if(!block)return;
    const ids=[...new Set(subject.people.flatMap(g=>g.ids))];
    const key=id=>data.people[id]?.bioguide??id,eligible=new Set(ids.map(key)),seen=new Set();
    for(const name of root.querySelectorAll('button[data-person]:not(.custody-debate-support)')){
      const id=name.dataset.person;if(!eligible.has(key(id)))continue;markHearingActor(name,id);
      if(name.closest('.person-card,h1,h2,h3,[data-hearing-funding-list]')||seen.has(key(id)))continue;
      seen.add(key(id));const anchor=name.nextElementSibling?.classList.contains('custody-debate-support')?name.nextElementSibling:name;
      anchor.after(hearingFundingValues(id));
    }
    const remaining=ids.filter(id=>!seen.has(key(id))),list=el('ul');
    for(const id of remaining){const row=el('li'),name=btn(personLabel(id),'person',id,'term');row.append(name,hearingFundingValues(id));markHearingActor(name,id);list.append(row);}
    const details=el('details',null,'hearing-funding-list');details.append(el('summary','Other hearing participants · campaign support ('+remaining.length+')'),list);
    block.append(details);
  }
  function addCampaignSupport(parent,p){
    const support=p.campaignSupport;
    const snapshot=data.campaignSupportSnapshot;
    const financeId=p.bioguide??(p.hearingWitness?'rubio-witness':null);
    if(financeId&&data.hearingCampaignSupport?.[financeId]){const id=Object.keys(data.people).find(id=>data.people[id]===p);if(id){const note=el('p','Hearing campaign-support snapshot · Dec. 29, 2026');note.append(hearingFundingValues(id));parent.append(note);}}
    if(!support||!snapshot)return;
    const amount=formatSupport(support.amountUsd),checkedOn=support.checkedOn??snapshot.checkedOn;
    const caveat=el('p','Track AIPAC’s total can include campaign contributions and ');
    caveat.append(link('independent spending',snapshot.independentSpending),
      document.createTextNode('. This total is not a direct AIPAC donation amount. '),
      link('How the tracker counts it',snapshot.methodology),document.createTextNode('.'));
    const source=link('Tracked pro-Israel campaign support: '+amount,support.source);
    const line=el('div',null,'profile-campaign-support');
    if(support.amountUsd>0&&/^https:\/\//.test(support.source??'')&&checkedOn){
      const flag=()=>{const f=el('span','🇮🇱','profile-campaign-flag');f.setAttribute('aria-hidden','true');return f;};
      line.append(flag(),document.createTextNode(' '),source,document.createTextNode(' '),flag());
    }else line.append(source);
    parent.append(el('h3','Campaign finance'),line,
      el('p','Track AIPAC profile snapshot · checked '+pretty(checkedOn)+', '+checkedOn.slice(0,4),'card-meta'),
      caveat);
  }
  // Inline, source-linked metadata is keyed to the verified member ID, not a surname,
  // the policy flag, ethnicity, religion, or any inferred motive.
  function addRogersCampaignMetadata(root){
    const person=data.people.rogers,support=person?.campaignSupport,snapshot=data.campaignSupportSnapshot;
    if(!support||!snapshot||person.bioguide!=='R000575'||!support.amountUsd||!support.checkedOn||
      !/^https:\/\//.test(support.source??''))return;
    const names=[...root.querySelectorAll('button[data-person="rogers"],button[data-person-flag="rogers"]:not(.custody-debate-support)')];
    const needs=names.filter(name=>!name.nextElementSibling?.classList.contains('campaign-inline-attribution'));
    if(!needs.length)return;
    let section=root.querySelector('.campaign-source-references');
    if(!section){
      section=el('section',null,'campaign-source-references');section.dataset.noEnrichment='';
      section.append(el('h3','References'),el('ol'));root.append(section);
    }
    const list=section.querySelector('ol');
    let entry=list.querySelector('[data-campaign-reference-entry="rogers"]');
    if(!entry){
      entry=el('li');entry.tabIndex=-1;entry.dataset.campaignReferenceEntry='rogers';
      entry.append(document.createTextNode('Rep. Mike Rogers (R–AL-03): '),
        link('Track AIPAC: '+formatSupport(support.amountUsd),support.source),
        document.createTextNode(' (federal career aggregate; checked '+pretty(support.checkedOn)+', '+support.checkedOn.slice(0,4)+'). The advocacy tracker combines reported campaign contributions and '),
        link('independent expenditures',snapshot.independentSpending),
        document.createTextNode('; it does not show the split on this profile. This is not a direct AIPAC donation total, an independently reconciled FEC total, or evidence of motive, nationality or allegiance. '),
        link('Tracker methodology',snapshot.methodology),document.createTextNode(' · '),
        link('Official House Clerk profile',person.contactSource));
      list.append(entry);
    }
    const number=[...list.children].indexOf(entry)+1;
    const superscript=String(number).replace(/[0-9]/g,n=>'⁰¹²³⁴⁵⁶⁷⁸⁹'[Number(n)]);
    for(const name of needs){
      name.textContent='Rep. Mike Rogers';
      const citation=el('span',null,'campaign-inline-attribution');citation.dataset.rogersCampaignMeta='';
      const ref=btn(superscript,'campaignReference','rogers','pane-note-ref campaign-note-ref');
      ref.setAttribute('aria-label','Reference '+number+': Mike Rogers campaign support');
      ref.addEventListener('click',()=>{entry.scrollIntoView({block:'nearest'});entry.focus({preventScroll:true});});
      citation.append(' (R–AL-03; ',link('Track AIPAC: '+formatSupport(support.amountUsd),support.source),ref,')');
      name.after(citation);
    }
  }
  function showPerson(id){
    const p=data.people[id];if(!p)return;
    const party={D:'Democratic',R:'Republican',I:'Independent'}[p.party];
    const heading=personLabel(id);
    const district=p.district?(p.district==='At large'?' · At large':' · District '+p.district):'';
    inspector.replaceChildren(el('p','PUBLIC OFFICE PROFILE','eyebrow'),el('h2',heading));
    if(actorInfraction(id))inspector.querySelector('h2').dataset.actorInfraction='';
    if(positiveHearingSupport(id)){const flag=el('span',' 🇮🇱','profile-campaign-flag');flag.setAttribute('role','img');flag.setAttribute('aria-label','Sourced pro-Israel campaign support reported');inspector.querySelector('h2').append(flag);}
    paneWhy(inspector,p.leftOffice?'This profile preserves '+p.name+'’s record as a representative. They left office on '+pretty(p.leftOffice)+', '+p.leftOffice.slice(0,4)+'.':id.startsWith('bio-')?'This official roster profile identifies '+p.name+' and their public office. Any recorded votes tracked here are listed below.':'This profile connects '+p.name+' to documented actions in this tracker and gives you sources to check their record.');
    paneBrief(inspector,el('p',p.hearingWitness?'Executive branch witness at the June 2026 hearings':party+' · '+p.state+district));
    appendActorInfraction(inspector,id);
    if(p.leftOffice)inspector.append(link('Official House Clerk profile ↗',p.contactSource));
    else{inspector.append(el('h3','Official office contacts'));addContact(inspector,p);}
    addCampaignSupport(inspector,p);
    if(p.reportCard){
      const c=p.reportCard;
      inspector.append(el('h3','Report card'),
        link('Projected seat primary: '+c.seatPrimary,c.primarySource),
        el('p','Projected under current law, not an announced candidacy.'));
    }
    if(p.profile)inspector.append(link('Open full profile →',p.profile+'?from='+encodeURIComponent(path.at(-2)??timeline)));
    const list=el('ul');
    for(const e of all)for(const participation of e.people??[])if(participation.ids.some(other=>other===id||p.bioguide&&data.people[other]?.bioguide===p.bioguide)){
      const li=el('li');li.append(btn(e.title,'event',e.id,'plain'),document.createTextNode(' · '+participation.label));
      list.append(li);
    }
    for(const event of all){
      const votes=event.rollCall?.roster;
      const outcome=Object.keys(votes??{}).find(key=>votes[key].includes(id));
      if(!outcome)continue;
      const row=el('li');
      row.append(btn(rosterOutcomes[outcome]+' · '+event.title,'event',event.id,'plain'));
      list.append(row);
    }
    if(list.childNodes.length)inspector.append(el('h3','Where they appear in the record'),list);
    const memberships=Object.entries(data.groupRosters??{}).flatMap(([key,roster])=>
      roster.members.filter(member=>member.id===id).map(member=>({key,role:member.role})));
    if(memberships.length){
      const groups=el('ul');
      for(const group of memberships){
        const li=el('li');li.append(btn(data.terms[group.key].name,'event','lex-'+group.key,'term'));
        if(group.role)li.append(' · '+group.role);
        groups.append(li);
      }
      inspector.append(el('h3','Listed memberships'),groups);
    }
  }
  let origin=null;
  const timeline='timeline', startHash=location.hash.slice(1);
  const validRoute=id=>id===actColorRoute||id===glossaryRoute||id===timeline||!!voteRosterRoute(id)||(id.startsWith('lex-')&&legislativeTermIds.has(id.slice(4)))||!!hierarchyScope(id)||packageRoutes.has(id)||id===letterInfo||billVersions.has(id)||byId.has(id)||(id.startsWith('process-')&&flowById.has(id.slice(8)))||(id.startsWith('person-')&&!!data.people[id.slice(7)])||(/^edge-\d+$/.test(id)&&!!data.edges[+id.slice(5)])||!!replayNavigation.provision(id)||!!letterScope(id)||(id.startsWith('jump-info-')&&replayNavigation.hasRecord(id.slice(10)));
  const routeName=id=>id===glossaryRoute?'Legislative glossary':voteRosterRoute(id)?rosterOutcomes[voteRosterRoute(id).outcome]:id.startsWith('lex-')?data.terms[id.slice(4)].name:hierarchyScope(id)?hierarchyScope(id).item[0]:packageRoutes.has(id)?packageForecast.bill+' forecast':id===letterInfo?letterInfoTitle:letterScope(id)?'Signed letter · '+data.replayPieces[letterScope(id).piece].label:id===timeline?'Timeline':billVersions.has(id)?billVersions.get(id).label:id.startsWith('jump-info-')?'Jump to scrubber':id.startsWith('provision-')?replayNavigation.provision(id)?.piece.label:id.startsWith('process-')?flowLabel(flowById.get(id.slice(8))):actionsByDetails.has(id)?'Action '+actionNumber(actionsByDetails.get(id)):id.startsWith('person-')?personLabel(id.slice(7)):byId.has(id)?recordTitle(byId.get(id)):data.edges[+id.slice(5)]?.[4]??'Connection';
  const routeURL=id=>id===timeline?location.pathname+location.search:'#'+id;
  const logged=history.state?.flockPath;
  let path=Array.isArray(logged)&&logged.every(validRoute)?logged:
    validRoute(startHash)&&startHash!==timeline?[timeline,startHash]:[timeline];
  let depth=Number(history.state?.flockDepth)||0;
  const actNames={
    ndaa:'FY2027 National Defense Authorization Act (NDAA)',
    iaa:'FY2027 Intelligence Authorization Act (IAA)',
    cr:'Continuing Resolution (CR)',
    'ukraine-support':'Ukraine Support Act'
  };
  const billTerms={'H.R. 11245':'hr11245','H.R. 11244':'hr11244','H.R. 8800':'hr8800','S. 4784':'s4784','S. 4615':'s4615','H.R. 2913':'hr2913','H.R. 1520':'hr1520','S. 1353':'s1353'};
  const actByBill={hr11244:'ndaa',hr8800:'ndaa',s4784:'ndaa',s4615:'iaa',hr2913:'ukraine-support',hr1520:'organ-act'};
  const measureTitles={
    hr11245:['H.R. 11245','Foreign Intelligence Accountability Act','BILLS-119hr11245ih'],
    hr11244:['H.R. 11244','Michael D. Rogers National Defense Authorization Act for Fiscal Year 2027','BILLS-119hr11244ih'],
    hr8800:['H.R. 8800','National Defense Authorization Act for Fiscal Year 2027','BILLS-119hr8800ih'],
    s4784:['S. 4784','National Defense Authorization Act for Fiscal Year 2027','BILLS-119s4784rs'],
    s4615:['S. 4615','Intelligence Authorization Act for Fiscal Year 2027','BILLS-119s4615pcs'],
    hr2913:['H.R. 2913','Ukraine Support Act','BILLS-119hr2913ih'],
    hr1520:['H.R. 1520','Charlotte Woodward Organ Transplant Discrimination Prevention Act','BILLS-119hr1520ih'],
    hr1520funding:['H.R. 1520','Further Continuing Appropriations, Legislative Branch, Military Construction and Veterans Affairs, and Extensions Act, 2027','BILLS-119hr1520eah'],
    hconres126:['H.Con.Res. 126','Directing the President, pursuant to section 5(c) of the War Powers Resolution, to remove United States Armed Forces from hostilities with Iran','BILLS-119hconres126ih'],
    hconres128:['H.Con.Res. 128','Providing for corrections in the enrollment of H.R. 1520','BILLS-119hconres128eh']
  };
  const defenseFullTitle='To authorize appropriations for fiscal year 2027 for military activities of the Department of Defense, for military construction, and for defense activities of the Department of Energy, to prescribe military personnel strengths for such fiscal year, and for other purposes.';
  const organFullTitle='To prohibit discrimination on the basis of mental or physical disability in cases of organ transplants.';
  const ukraineFullTitle='To authorize support for Ukraine, and for other purposes.';
  // These are the Full Title fields of the exact GovInfo editions, not
  // current nicknames reused across the replay.
  const publishedFullTitles={
    hr11245ih:'To reauthorize title VII of the Foreign Intelligence Surveillance Act of 1978, and for other purposes.',
    hr11244ih:defenseFullTitle,hr8800ih:defenseFullTitle,hr8800rh:defenseFullTitle,hr8800eh:'An Act '+defenseFullTitle,
    s4784rs:defenseFullTitle,
    s4615pcs:'To authorize appropriations for fiscal year 2027 for intelligence and intelligence-related activities of the United States Government, the Intelligence Community Management Account, and the Central Intelligence Agency Retirement and Disability System, and for other purposes.',
    hr2913ih:ukraineFullTitle,hr2913eh:'An Act '+ukraineFullTitle,hr2913pcs:'An Act '+ukraineFullTitle,
    hr1520ih:organFullTitle,hr1520eh:'An Act '+organFullTitle,hr1520rfs:'An Act '+organFullTitle,
    hr1520eas:'An Act '+organFullTitle.replace(/^To/,'to'),hr1520eah:'An Act '+organFullTitle.replace(/^To/,'to'),
    hr1520enr:'An Act Making continuing appropriations and extensions for fiscal year 2027, and for other purposes.'
  };
  function showMeasureTitles(route,record,piece,heading){
    if(!heading)return;
    const docket=route.startsWith('lex-')?route.slice(4):null;
    const key=record?.custodyCompanion?.key==='hconres128'?'hconres128':
      record?.id.startsWith('iran-withdrawal-')?'hconres126':
      record?.id==='house-funding-substitute-1520'?'hr1520funding':
      eventBillScopes[record?.id]??(measureTitles[docket]?docket:termBillScopes[docket])??
      billTerms[data.replayPieces[piece]?.hierarchy[0]?.[0]];
    const keys=[...new Set([key,...(record?.relatedBills??[]),...(key==='hconres128'?['hr1520']:[]),
      ...(record?.id==='ndaa-11244-new-rules-meeting'?['hr11244']:[])])];
    const list=el('div',null,'pane-measure-titles');
    for(let billKey of keys){
      if(billKey==='hr1520'&&record?.date>='2026-12-09')billKey='hr1520funding';
      const entry=measureTitles[billKey];
      if(!entry)continue;
      const [code,title,edition]=entry;
      const date=record?.date??'';
      let source=edition;
      if(billKey==='hr2913'&&date>='2026-07-20')source='BILLS-119hr2913pcs';
      else if(billKey==='hr2913'&&date>='2026-06-04'&&record.id!=='ukraine-rule-vote')source='BILLS-119hr2913eh';
      if(billKey==='hr8800'&&date>='2026-07-22'&&['house-passed','senate-received-house'].includes(record?.id))source='BILLS-119hr8800eh';
      if(billKey==='hr8800'&&date>='2026-06-15'&&source===edition)source='BILLS-119hr8800rh';
      if(billKey==='hr1520'&&date>='2026-11-19'&&record?.id!=='organ-senate-take-up')source='BILLS-119hr1520eas';
      else if(billKey==='hr1520'&&record?.id==='organ-senate-referral')source='BILLS-119hr1520rfs';
      else if(billKey==='hr1520'&&date>='2025-06-23')source='BILLS-119hr1520eh';
      if(billKey==='hconres126'&&['iran-withdrawal-house-passed','iran-withdrawal-senate-referred'].includes(record?.id))source='BILLS-119hconres126eh';
      if(record?.id==='organ-stopgap-signed'&&billKey==='hr1520funding')source='BILLS-119hr1520enr';
      const url=record?.id==='house-funding-substitute-1520'?record.sources[0][1]:'https://www.govinfo.gov/app/details/'+source;
      const line=el('p');
      line.append(el('strong',code+' · '),link(title,url));
      list.append(line);
      const formal=publishedFullTitles[source.replace('BILLS-119','')];
      if(!formal)continue; // For the resolutions, the linked title above is already their full title.
      const sharesFundingTitle=billKey==='hr1520funding';
      const draft=record?.id==='house-funding-substitute-1520';
      const corrected=sharesFundingTitle&&['organ-correction-senate-agreed','organ-senate-stopgap-concurred'].includes(record?.id);
      const full=el('p',null,'pane-formal-title');
      if(draft)full.textContent='Formal title not verified in this draft.';
      else if(source==='BILLS-119hr1520enr')full.append(el('strong','Full title of the enrolled bill: '),document.createTextNode(formal));
      else if(corrected){
        const correction=byId.get('organ-house-enrollment-correction').custodyCompanion.titles.to;
        full.append(el('strong','Full title as directed for enrollment: '),
          link(correction,'https://www.govinfo.gov/app/details/BILLS-119hconres128eh'),
          document.createTextNode(' (enrolled print not verified).'));
      }else full.append(el('strong','Full title: '),document.createTextNode(formal));
      list.append(full);
    }
    if(list.childElementCount)heading.after(list);
  }
  function termCrumb(key,label){
    return {label:label??actNames[key]??data.terms[key].name,route:'lex-'+key};
  }
  function numberedBillCrumbs(key){
    if(!data.terms[key])return [];
    const parent=actByBill[key];
    return parent?[termCrumb(parent),termCrumb(key)]:[termCrumb(key,key==='hr11245'?'Foreign Intelligence Accountability Act (H.R. 11245)':undefined)];
  }
  function provisionCrumbs(id,at,route){
    const piece=data.replayPieces[id];
    // The letter names the intelligence act, but does not identify the bill or draft for its §618.
    const chain=id==='sec618'?[termCrumb('iaa')]:numberedBillCrumbs(billTerms[piece.hierarchy[0][0]]);
    if(id==='sec618')chain.push({label:'Bill and draft unverified'});
    for(const [index,[label,meaning]] of piece.hierarchy.entries()){
      if(index===0||index>at)continue;
      chain.push({label,meaning,route:hierarchyReference(label,id)});
    }
    if(at===Infinity)chain.push({label:piece.label,route});
    return chain;
  }
  function breadcrumbItems(id,event,bill){
    if(id===timeline||id===letterInfo)return [];
    if(id===actColorRoute)return [{label:'Acts’ color coding'}];
    const voteRoster=voteRosterRoute(id);
    if(voteRoster)return [...numberedBillCrumbs(eventBillScopes[voteRoster.event.id]),
      {label:voteRoster.event.title,route:voteRoster.event.id},{label:rosterOutcomes[voteRoster.outcome]}];
    if(packageRoutes.has(id))return [termCrumb('cr'),{label:packageForecast.bill+' · Forecast'}];
    const hierarchy=hierarchyScope(id);
    if(hierarchy)return provisionCrumbs(hierarchy.id,hierarchy.at);
    const direct=replayNavigation.provision(id);
    if(direct)return provisionCrumbs(direct.id,Infinity,id);
    const scope=letterScope(id);
    if(scope){
      // The letter recipe groups requests by bill; the section badges are links, not parents.
      const chain=scope.piece==='sec618'?[termCrumb('iaa'),{label:'Bill and draft unverified'}]:
        numberedBillCrumbs(billTerms[data.replayPieces[scope.piece].hierarchy[0][0]]);
      return [...chain,{label:'Signed letter'}];
    }
    if(bill&&billTerms[bill.label])return [...numberedBillCrumbs(billTerms[bill.label]),{label:bill.version}];
    const eventBill=event&&eventBillScopes[event.id];
    if(event?.id==='fia-conditional-attachment')return [termCrumb('hr11245'),{label:'Proposed attachment to H.R. 11244'}];
    if(eventBill)return [...numberedBillCrumbs(eventBill),{label:event.title}];
    const eventAct=event&&eventActScopes[event.id];
    if(eventAct&&data.terms[eventAct])return [termCrumb(eventAct),{label:recordTitle(event)}];
    if(id.startsWith('lex-')){
      const key=id.slice(4);
      const draftTerm=data.terms[key];
      if(draftTerm.draftParent)return [termCrumb(draftTerm.draftParent),termCrumb(key)];
      if(actByBill[key])return numberedBillCrumbs(key);
      if(termBillScopes[key])return [...numberedBillCrumbs(termBillScopes[key]),termCrumb(key)];
      if(key==='sec219-a'||key==='sec219-a1'){
        const chain=provisionCrumbs('sec219',Infinity,replayNavigation.provisionRoute('sec219'));
        chain.push(termCrumb('sec219-a','(a)'));
        if(key==='sec219-a1')chain.push(termCrumb(key,'(1)'));
        return chain;
      }
      if(key==='sec618-published')return [...numberedBillCrumbs('s4615'),{label:'Title VI'},termCrumb(key,'§618')];
      if(key==='sec106')return [termCrumb('fundinglaw'),termCrumb(key,'§106')];
      if(data.replayPieces[key])return provisionCrumbs(key,Infinity,id);
      return [termCrumb(key)];
    }
    return [{label:routeName(id)}];
  }
  function drawCrumbs(nav,items){
    const list=el('ol');
    for(const [i,{label,route,meaning}] of items.entries()){
      const li=el('li'),current=i===items.length-1;
      const entry=current?el('span',label,'current-pane-crumb'):
        route?btn(label,'event',route,'namespace-ancestor'):el('span',label);
      if(current)entry.setAttribute('aria-current','page');
      if(meaning)entry.title=meaning;
      li.append(entry);list.append(li);
    }
    nav.replaceChildren(list);
  }
  function refreshNavigation(){
    const nav=document.getElementById('inspect-crumbs'),id=path.at(-1);
    const scope=letterScope(id),bill=billVersions.get(id),event=byId.get(scope?.id??id)??byId.get(bill?.record);
    drawCrumbs(nav,breadcrumbItems(id,event,bill));
    const stage=document.getElementById('inspect-stage');
    const processId=id.startsWith('process-')?id.slice(8):null;
    const fallback=packageRoutes.has(id)?'senate':(event?.processLink?.nodes?.length===1?event.processLink.nodes[0]:null);
    const directProvision=replayNavigation.provision(id);
    const node=flowById.get(directProvision?.move.node??bill?.node??processId??fallback);
    stage.hidden=!node||node.displayNumber===false;
    // This is an evidence label, not a determination that both chambers agreed.
    const action=event?.processLink?.displayLabel;
    stage.textContent=stage.hidden?'':action?'Node '+node.code+' · '+action:'Node '+flowLabel(node);
    const back=inspector.previousElementSibling.querySelector('[data-back]');
    back.disabled=path.length===1;
    back.hidden=id===letterInfo&&path.length===2;
    back.title=path.length>1?'Back to '+routeName(path[path.length-2]):'You’re at the timeline';
  }
  function closeEvidence(){
    path=[timeline];depth=0;save('replaceState');showRoute(false);
  }
  evidenceDialog.addEventListener('cancel',event=>{event.preventDefault();closeEvidence();});
  function showRoute(focus=false,trigger){
    const id=path[path.length-1];
    if(id===timeline){
      evidenceDialog.close();inspector.replaceChildren();refreshNavigation();
      custodyNavigation?.restoreVisit();
      for(const b of flow.querySelectorAll('[data-event]'))b.setAttribute('aria-pressed','false');
      return;
    }
    if(id===actColorRoute)showActColorKey();
    else if(id===glossaryRoute)showGlossary();
    else if(id.startsWith('edge-')){
      association(+id.slice(5));
    }else if(voteRosterRoute(id))showVoteRoster(voteRosterRoute(id));
    else if(id.startsWith('lex-'))showLegislativeTerm(id.slice(4));
    else if(hierarchyScope(id))showHierarchyReference(hierarchyScope(id));
    else if(packageRoutes.has(id))showPackageForecast(packageRoutes.get(id));
    else if(id===letterInfo){inspector.replaceChildren(el('h2',letterInfoTitle));paneWhy(inspector,letterInfoText);}
    else if(id.startsWith('person-'))showPerson(id.slice(7));
    else if(id.startsWith('process-'))showProcess(flowById.get(id.slice(8)));
    else if(letterScope(id)){const scope=letterScope(id);record(byId.get(scope.id),null,scope);}
    else if(billVersions.has(id)){const bill=billVersions.get(id);record(byId.get(bill.record),bill);}
    else if(id.startsWith('provision-'))showProvision(replayNavigation.provision(id));
    else if(id.startsWith('jump-info-'))showJumpInfo(byId.get(id.slice(10)));
    else if(actionsByDetails.has(id))showAction(actionsByDetails.get(id));
    else record(byId.get(id)||byId.get('next-text'));
    for(const b of flow.querySelectorAll('[data-event]'))b.setAttribute('aria-pressed',String(b.dataset.event===id));
    const directProvision=replayNavigation.provision(id);
    const scope=directProvision?.id??letterScope(id)?.piece??hierarchyScope(id)?.id;
    const roster=voteRosterRoute(id);
    const subject=byId.get(letterScope(id)?.id??billVersions.get(id)?.record??roster?.event?.id??id.replace(/^jump-info-/,''));
    const dateRecord=subject??byId.get(directProvision?.move.record)??
      (id==='lex-hr11244'?byId.get('ndaa-11244-published'):id.startsWith('lex-')?data.terms[id.slice(4)]:null);
    if(dateRecord?.date||dateRecord?.start)inspector.prepend(recordTimestamp(dateRecord));
    const paneActs=uniqueActs(packageRoutes.has(id)?actsForPackage(packageRoutes.get(id)):
      scope?actsForPiece(scope):id.startsWith('lex-')?actsForTerm(id.slice(4)):actsForRecord(subject));
    const paneTitle=inspector.querySelector('h2');
    if(paneActs.length&&paneTitle){
      const chips=recordActPills(paneActs,subject);chips.classList.add('pane-act-tags');
      (paneTitle.closest('.record-pane-heading')??paneTitle).after(chips);
    }
    showMeasureTitles(id,subject??byId.get(directProvision?.move.record),scope,
      inspector.querySelector('.pane-act-tags')??paneTitle?.closest('.record-pane-heading')??paneTitle);
    const watchReason=subject?.custodyWatchReason??subject?.watchReason;
    const onCustody=flowScroll.hidden;
    const watchMarker=trigger?trigger.hasAttribute('data-custody-watch'):
      [...document.querySelectorAll('.custody-canvas [data-custody-watch]')].some(b=>b.dataset.event===subject?.id);
    if(watchReason&&(!onCustody||watchMarker)){
      const watch=el('section',null,'pane-watch-reason');
      watch.append(el('h3','Why this is flagged'),el('p',watchReason));
      if(subject.watchSource)watch.append(link('Official committee record ↗',subject.watchSource));
      inspector.append(watch);
    }
    const marks=[];
    if(subject?.boardMarker?.icon==='scheduled-vote'||subject?.scheduled&&subject.scheduleVehicle==='ukraine')
      marks.push('scheduled-vote');
    if(subject?.stageBadge?.holdUntil)marks.push('committee-hold');
    if(subject?.custodyConductWatch)marks.push('conduct-watch');
    if(subject?.custodyPolicyCaution)marks.push('policy-caution');
    if(subject?.custodyAttention)marks.push('time-sensitive-statement');
    if(subject?.custodyIsraelPolicy&&['ndaa-11244-published','ndaa-rogers-recall-request-dec22'].includes(subject.id))marks.push('israel-policy-context');
    if(subject?.custodyEditorialMilestone&&subject.custodyEditorialReason)marks.push('editorial-win');
    if(marks.length){
      const definitions=el('section',null,'pane-metaphor-list');
      definitions.append(el('h3','What the badge means'));
      for(const kind of marks){
        const row=el('p',null,'pane-metaphor');
        row.dataset.metaphor=kind;
        if(kind==='editorial-win'){
          const flag=el('span','🇺🇸','replay-icon-face');
          flag.setAttribute('aria-label','United States flag');
          row.append(flag,rich(el('span'),subject.custodyEditorialReason));
        }else if(kind==='israel-policy-context'){
          const flag=el('span','🇮🇱','replay-icon-face');flag.setAttribute('aria-hidden','true');
          row.append(flag,document.createTextNode(subject.custodyIsraelPolicy));
        }else if(kind==='time-sensitive-statement'){
          const alert=el('span','🚨','custody-attention');
          alert.setAttribute('aria-hidden','true');
          row.append(alert,document.createTextNode(subject.custodyAttention+' This is an editorial attention marker, not a legislative action.'));
        }else if(kind==='policy-caution'){
          row.append(replayNavigation.icon('conduct-watch'),document.createTextNode('Flagged for scrutiny: '+subject.custodyPolicyCaution.text+' This is Flock’s editorial caution, not a legislative action. '),link('Official §6612 text ↗',subject.custodyPolicyCaution.source));
        }else row.append(replayNavigation.icon(kind),document.createTextNode(kind==='conduct-watch'
          ?'Flagged for scrutiny: '+subject.custodyConductWatch+' This is Flock’s editorial mark, not an official finding.'
          :iconDefinitions[kind]));
        definitions.append(row);
      }
      inspector.append(definitions);
    }
    custodyNavigation?.rememberVisit(trigger);
    const stale=custodyNavigation?.staleBadgeInfo(id,trigger);
    if(stale){
      const banner=el('aside',null,'custody-stale-banner');
      banner.setAttribute('aria-label','Badge status');
      banner.append(el('strong',stale.isVersion?'Version out of date':'Earlier action'));
      if(stale.label){
        const target=btn(stale.label+' on the board','custodyJump',stale.billKey,'plain');
        banner.append(document.createTextNode('See '),target);
      }
      inspector.prepend(banner);
    }
    if(id!==letterInfo)addLegislativeLinks(inspector,id,scope);
    addPersonLinks(inspector,id.startsWith('person-')?id.slice(7):null,subject?.panelPersonAliases);
    if(subject?.custodyOversight)addHearingFundingReferences(inspector,subject);
    if(subject?.campaignSupportReferences)refreshNavigation();
    const campaignCrumbs=subject?.campaignSupportReferences?document.getElementById('inspect-crumbs'):null;
    if(campaignCrumbs)addPersonLinks(campaignCrumbs,null,subject.panelPersonAliases);
    // Flag each linked mention in scoped defense, surveillance and funding panes,
    // without duplicating the per-turn flag or inferring support for other people.
    if(subject&&(subject.campaignSupportReferences||data.organFundingGuide?.records[subject.id]||subject.lane==='s1353'||actsForRecord(subject).some(act=>['NDAA','IAA','FIA'].includes(act)))){
      const observed=window.FlockCustody.actionEvidence(subject,data.people,data.campaignSupportSnapshot);
      let mention=0;
      const references=new Map();
      const list=el('ol');
      const personSelector='button[data-person]:not(.custody-debate-support)';
      const names=[...inspector.querySelectorAll(personSelector),...(campaignCrumbs?.querySelectorAll(personSelector)??[])];
      for(const name of names){
        const personId=name.dataset.person,p=data.people[personId],snapshot=p?.campaignSupport;
        const cited=observed.bySpeaker.has(personId)||
          (snapshot?.amountUsd>0 && /^https:\/\//.test(snapshot.source??'') &&
           (snapshot.checkedOn||data.campaignSupportSnapshot?.checkedOn));
        if(!cited||name.nextElementSibling?.classList.contains('custody-debate-support'))continue;
        const flag=btn('🇮🇱','personFlag',personId,'term custody-debate-support');
        flag.dataset.personMentionFlag=String(mention++);
        flag.setAttribute('aria-label','Open '+p.name+' profile: sourced pro-Israel campaign support reported');
        name.after(document.createTextNode(' '),flag);
        const support=subject.campaignSupportReferences&&observed.bySpeaker.get(personId);
        if(!support)continue;
        const district=p.district?'-'+p.district:'';
        name.textContent=p.name;
        if(!references.has(personId)){
          const item=el('li');
          item.tabIndex=-1;
          item.dataset.campaignReferenceEntry=personId;
          item.append(link('Track AIPAC: '+formatSupport(support.amount),support.source),
            document.createTextNode(' ('+support.period+'). Tracked campaign contributions and independent spending; not a direct donation total or evidence of motive.'));
          if(support.methodologySource)item.append(' ',link('Methodology',support.methodologySource));
          list.append(item);
          references.set(personId,{item,number:references.size+1});
        }
        const {item,number}=references.get(personId);
        const superscript=String(number).replace(/[0-9]/g,n=>'⁰¹²³⁴⁵⁶⁷⁸⁹'[Number(n)]);
        const ref=btn(superscript,'campaignReference',personId,'pane-note-ref campaign-note-ref');
        const citation=el('span',null,'campaign-inline-attribution');
        citation.append(' ('+p.party+'–'+p.state+district+'; ',
          link('Track AIPAC: '+formatSupport(support.amount),support.source),ref,')');
        ref.setAttribute('aria-label','Reference '+number+': '+p.name+' campaign support');
        ref.addEventListener('click',()=>{item.scrollIntoView({block:'nearest'});item.focus({preventScroll:true});});
        name.after(citation);
      }
      if(references.size){
        const section=el('section',null,'campaign-source-references');
        section.setAttribute('data-no-enrichment','');
        section.append(el('h3','References'),list);
        inspector.append(section);
      }
    }
    addRogersCampaignMetadata(inspector);
    for(const name of inspector.querySelectorAll('button[data-person]:not(.custody-debate-support)'))markHearingActor(name,name.dataset.person);
    for(const term of inspector.querySelectorAll('button[data-entity],button[data-event^="lex-"]')){
      const acts=actsForTerm(term.dataset.entity??term.dataset.event.slice(4));
      if(acts.length)tagActs(term,acts);
    }
    if(id!==glossaryRoute&&id!==actColorRoute)addPaneNotes(inspector);
    if(subject?.backboneEvidence&&data.backbone){
      const sourceLink=link('Git Congress history ↗',data.backbone.archive);
      inspector.append(sourceLink);
    }

    const campaignRefs=inspector.querySelector('.campaign-source-references');
    if(campaignRefs)inspector.append(campaignRefs);
    if(!subject?.campaignSupportReferences)refreshNavigation();
    if(!evidenceDialog.open)evidenceDialog.showModal();
    if(focus){
      const comparison=trigger?.dataset.textComparison;
      const item=comparison?[...inspector.querySelectorAll('[data-text-comparison]')]
        .find(el=>el.dataset.textComparison===comparison):null;
      if(item){item.scrollIntoView({block:'start'});item.focus({preventScroll:true});}
      else{evidenceDialog.scrollTop=0;inspector.focus({preventScroll:true});}
    }
  }
  const save=(kind)=>history[kind]({flockPath:path,flockDepth:depth},'',routeURL(path[path.length-1]));
  const debateFlagReturns=new Map();
  function restoreDebateFlag(){
    const saved=debateFlagReturns.get(depth);
    if(!saved||saved.route!==path.at(-1))return;
    const flag=inspector.querySelector('['+saved.attr+'="'+saved.index+'"]');
    if(flag){evidenceDialog.scrollTop=saved.scroll;flag.focus({preventScroll:true});}
  }
  function navigate(id,trigger){
    if(!validRoute(id))return;
    const turnFlag=trigger?.dataset.debateTurnFlag,mentionFlag=trigger?.dataset.personMentionFlag;
    if(turnFlag!==undefined||mentionFlag!==undefined)
      debateFlagReturns.set(depth,{route:path.at(-1),attr:turnFlag!==undefined?'data-debate-turn-flag':'data-person-mention-flag',index:turnFlag??mentionFlag,scroll:evidenceDialog.scrollTop});
    else debateFlagReturns.delete(depth);
    if(id===path[path.length-1]){showRoute(true,trigger);return;}
    path=[...path,id];depth++;save('pushState');showRoute(true,trigger);
  }
  function backTo(index){
    if(index<0||index>=path.length-1)return;
    const count=path.length-1-index;
    // Breadcrumbs are app navigation, not a browser Back gesture.
    // Update synchronously so the parent pane and its context always restore.
    path=path.slice(0,index+1);depth=Math.max(0,depth-count);save('replaceState');showRoute(true);restoreDebateFlag();
  }
  addEventListener('popstate',ev=>{
    const stack=ev.state?.flockPath;
    if(!Array.isArray(stack)||!stack.length||!stack.every(validRoute))return;
    path=stack;depth=Number(ev.state.flockDepth)||0;showRoute(true);restoreDebateFlag();
  });
  function define(id,trigger){
    const d=data.terms[id];if(!d)return;
    origin=trigger;
    let popup=document.getElementById('definition');
    if(!popup){
      popup=el('dialog');popup.id='definition';popup.setAttribute('aria-labelledby','term-name');
      popup.addEventListener('close',()=>origin?.focus());
      document.body.append(popup);
    }
    const breadcrumb=el('nav',null,'breadcrumbs');breadcrumb.setAttribute('aria-label','Definition breadcrumb');drawCrumbs(breadcrumb,[{label:d.name}]);
    const h=el('h2',d.name);h.id='term-name';
    const close=btn('← Back','close','now');close.classList.add('close');
    popup.replaceChildren(close,breadcrumb,el('p','QUICK DEFINITION','eyebrow'),h);
    paneWhy(popup,d.definition);
    const href = d.page ? d.page+'?from='+encodeURIComponent(path[path.length-1]) : d.url;
    if(d.person&&data.people[d.person]){
      if(actorInfraction(d.person))h.dataset.actorInfraction='';
      appendActorInfraction(popup,d.person);
      addContact(popup,data.people[d.person]);
      addCampaignSupport(popup,data.people[d.person]);
    }
    if(href)popup.append(link(d.page?'Open public profile →':'Open the source ↗',href));
    addLegislativeLinks(popup,path.at(-1));
    addPersonLinks(popup,d.person);
    if(!popup.open)popup.showModal();
  }
  function defenseTiming(){
    const section=el('section',null,'forecast-note');
    section.append(el('h3','How quickly did earlier defense bills move?'),
      el('p','Negotiators published agreed wording on Dec. 6 or 7 in each of these four years. Final House votes followed 2–8 calendar days later and Senate votes 7–11 days later. The Senate voted first in FY2024. These four examples are context, not a rule. They set no date or chamber order for FY2027.'));
    const list=el('ul');
    const dateLabel=new Intl.DateTimeFormat('en-US',{month:'short',day:'numeric',year:'numeric',timeZone:'UTC'});
    const formatDate=day=>dateLabel.format(new Date(day+'T00:00:00Z'));
    const day=replayNavigation.selectedDay();
    for(const {year,source,text,house,senate,checkedThrough,checkPrecision,milestones} of data.comparables){
      const row=el('li');
      row.dataset.timingYear=year;
      if(!milestones){
        row.append(link(year,source),' · Agreed wording published '+text+' · Final House vote '+house+' · Final Senate vote '+senate);
      }else{
        const cutoff=day<checkedThrough?day:checkedThrough;
        row.dataset.timingAsOf=cutoff;
        const visible=milestones.filter(entry=>entry.date<=cutoff&&(!entry.availableAt||Date.parse(entry.availableAt)<=Date.now()));
        row.append(el('strong',year),document.createTextNode(' · As of '+formatDate(cutoff)+(cutoff===checkedThrough?' ('+checkPrecision+')':' (selected replay day)')));
        const chamberList=el('ul',null,'timing-chamber-status');
        const daysBeforeCutoff=dates=>dates.filter(label=>{
          const parsed=new Date(label.replace(/^Dec\./,'December')+' 00:00 UTC');
          return !Number.isNaN(parsed.valueOf())&&parsed.toISOString().slice(5,10)<cutoff.slice(5);
        }).length;
        for(const [chamber,key] of [['House','house'],['Senate','senate']]){
          const historicalDates=data.comparables.filter(year=>!year.milestones).map(year=>year[key]);
          const past=daysBeforeCutoff(historicalDates);
          const comparison=past===historicalDates.length?'behind schedule against all '+past+' examples':
            past?'behind schedule against '+past+' of '+historicalDates.length+' examples':'not behind on the prior-year vote dates';
          const status=el('li',null);
          status.dataset.chamberTiming=key;
          status.append(el('strong',chamber),document.createTextNode(' (no final passage vote verified; '+comparison+')'));
          chamberList.append(status);
        }
        row.append(chamberList,
          el('p','Timing status compares calendar dates in the years above, counting only dates before this cutoff day. It is not an official deadline. No release of agreed wording verified.'));
        for(const entry of visible){
          const item=el('div'),date=el('time',formatDate(entry.date));
          date.dateTime=entry.date;
          item.append(date,document.createTextNode(' · '),link(entry.label,entry.source));
          row.append(item);
        }
        row.append(el('p','The elapsed-time ranges above start at publication of agreed wording. Do not start that clock at publication of a House draft.'));
      }
      list.append(row);
    }
    section.append(list);
    return section;
  }
  function renderDatedRecords(){
    const records=document.getElementById('records');
    records.replaceChildren();
    const visible=all.filter(e=>e.timeline!==false&&recordInScope(e));
    for(const e of visible.sort((a,b)=>(a.date??a.start??'9999').localeCompare(b.date??b.start??'9999'))){
      const li=el('li');
      li.append(btn(when(e)+' · '+recordTitle(e),'event',e.id,'plain'),
        document.createTextNode(' — '+e.actor+(retiredTiming(e)?' · Includes historical NDAA timing':e.authorship?'; '+stripMarkup(e.authorship):'')));
      records.append(li);
    }
    addPersonLinks(records);
  }
  reflectActSelection(null,false);

  // Exact archived releases only. A/B selects texts, never the vote that
  // carried them. Use two dots (commit-to-commit), not PR merge-base syntax.
  function mountArchiveComparison(){
    const view=document.querySelector('#timeline .flow-viewport');
    const toggle=document.getElementById('board-ab-compare'),tip=document.getElementById('board-ab-tip');
    if(!view||!toggle||!tip)return;
    const revisions=data.archiveTextRevisions?.records??{};
    const compareRepo=data.archiveTextRevisions?.compareRepository;
    if(!['angry-citizens-brigade/git_congress','angry-citizens-brigade/flock_congress'].includes(compareRepo))return;
    const candidateSelector='#custody-scroll button[data-event],#flow-scroll button[data-event]';
    const recordFor=b=>{
      // Version stamp is authoritative. Other text-led marks are eligible
      // only if explicitly mapped to one exact archive release.
      const key=b.dataset.custodyVersion??b.dataset.event;
      const r=revisions[key];
      if(!r||!/^([a-f0-9]{40})$/.test(r.commit)||!/^([a-f0-9]{40})$/.test(r.compareCommit)||!r.path||!r.blob||!r.actor)return null;
      if(b.matches('.custody-section,.custody-edge-label,.custody-scheduled,.custody-agenda-forecast,[data-custody-insertions],[data-custody-section-count]'))return null;
      if(!b.dataset.custodyVersion){
        const icon=b.querySelector('[data-icon]')?.dataset.icon;
        if(!['draft','frankenstein','amendment','debate-rules','letter'].includes(icon)&&
           !b.matches('.custody-moving-text,.custody-proposal,.replay-published-bill,.replay-coded-document'))return null;
      }
      return r;
    };
    const visible=b=>b.getClientRects().length&&!b.closest('[hidden],[aria-hidden="true"],.board-badges-hidden,.bill-filtered,.replay-in-flight')&&
      getComputedStyle(b).visibility==='visible';
    let active=false,first=null,firstTarget=null,frame=0;
    function clearMark(b){
      b.removeAttribute('data-ab-candidate');b.removeAttribute('data-ab-selected');
      b.querySelector(':scope > .board-ab-letter')?.remove();
    }
    function setTip(message,anchor){
      if(tip.textContent!==message)tip.textContent=message;
      const origin=view.getBoundingClientRect(),a=(anchor??toggle).getBoundingClientRect();
      const leftEdge=Math.max(origin.left,0),rightEdge=Math.min(origin.right,innerWidth),
        topEdge=Math.max(origin.top,0),bottomEdge=Math.min(origin.bottom,innerHeight);
      // Clamp to the board, including when A is scrolled off-camera.
      const w=tip.offsetWidth,h=tip.offsetHeight,gap=8;
      let x=a.right+gap,y=a.top+(a.height-h)/2;
      if(x+w>rightEdge-gap){x=a.left-w-gap;}
      if(x<leftEdge+gap){x=Math.min(a.left,rightEdge-w-gap);y=a.top-h-gap;}
      if(y<topEdge+gap){y=a.bottom+gap;}
      x=Math.max(leftEdge+gap,Math.min(x,rightEdge-w-gap));
      y=Math.max(topEdge+gap,Math.min(y,bottomEdge-h-gap));
      tip.style.left=(x-origin.left)+'px';tip.style.top=(y-origin.top)+'px';
    }
    function refresh(){
      frame=0;
      if(!active)return;
      const allBadges=[...view.querySelectorAll(candidateSelector)];
      let count=0,anchor=null;
      for(const b of allBadges){
        const r=visible(b)?recordFor(b):null;
        const same=!!r&&!!first&&r.commit===first.commit;
        const eligible=!!r&&!same;
        b.toggleAttribute('data-ab-candidate',eligible);
        b.toggleAttribute('data-ab-selected',same);
        if(same){
          const old=b.querySelector(':scope > .board-ab-letter');
          if(!old){const tag=document.createElement('span');tag.className='board-ab-letter';tag.textContent='A';tag.setAttribute('aria-hidden','true');b.append(tag);}
          const a=b.getBoundingClientRect(),v=view.getBoundingClientRect();
          if(a.right>Math.max(0,v.left)&&a.left<Math.min(innerWidth,v.right)&&a.bottom>Math.max(0,v.top)&&a.top<Math.min(innerHeight,v.bottom)&&(!anchor||b===firstTarget))anchor=b;
        }else b.querySelector(':scope > .board-ab-letter')?.remove();
        if(eligible)count++;
      }
      if(!first)setTip(count?'Select the first text.':'No archived texts visible. Change the date or filters.',toggle);
      else setTip((count?'Select the other text you’d like to compare.':'A selected. Change the date or filters to find another archived text.')+' A: '+first.actor,anchor??toggle);
    }
    function queue(){if(active&&!frame)frame=requestAnimationFrame(refresh);}
    function stop(){
      active=false;first=null;firstTarget=null;toggle.setAttribute('aria-pressed','false');tip.hidden=true;
      view.removeAttribute('data-ab-selecting');
      if(frame){cancelAnimationFrame(frame);frame=0;}
      for(const b of view.querySelectorAll('[data-ab-candidate],[data-ab-selected]'))clearMark(b);
    }
    toggle.addEventListener('click',()=>{
      if(active){stop();return;}
      active=true;view.setAttribute('data-ab-selecting','');
      document.getElementById('custody-scroll')?.dispatchEvent(new Event('flock:ab-mode-start'));
      toggle.setAttribute('aria-pressed','true');tip.hidden=false;refresh();
    });
    // Capture before the normal evidence button handler, but downstream of
    // the board's pan click suppression. No synthetic navigation.
    for(const selector of ['#custody-scroll','#flow-scroll']){
      const scroll=document.querySelector(selector);if(!scroll)continue;
      scroll.addEventListener('click',event=>{
        if(!active)return;
        const b=event.target.closest('button[data-event]');
        if(!b||!scroll.contains(b))return;
        event.preventDefault();event.stopImmediatePropagation();
        const r=visible(b)?recordFor(b):null;
        if(!r)return;
        if(!first){first=r;firstTarget=b;refresh();return;}
        if(first.commit===r.commit)return;
        const url='https://github.com/'+compareRepo+'/compare/'+first.compareCommit+'..'+r.compareCommit;
        window.open(url,'_blank','noopener,noreferrer');
        stop();
      },true);
      scroll.addEventListener('scroll',queue,{passive:true});
    }
    document.addEventListener('keydown',event=>{if(active&&event.key==='Escape'){event.preventDefault();event.stopImmediatePropagation();stop();toggle.focus({preventScroll:true});}},true);
    addEventListener('resize',queue,{passive:true});
    addEventListener('scroll',queue,{passive:true});
    // Replay and filter changes can replace or hide train badges. Keep A in
    // memory and re-evaluate only the currently mounted text marks.
    const observer=new MutationObserver(queue);
    for(const selector of ['#custody-scroll','#flow-scroll']){
      const board=document.querySelector(selector);if(board)observer.observe(board,{subtree:true,childList:true,attributes:true,attributeFilter:['class','hidden','aria-hidden','data-custody-version']});
    }
  }
  mountArchiveComparison();

  document.addEventListener('click',ev=>{
    const jump=ev.target.closest('[data-replay-record]');
    if(jump){
      if(ev.metaKey||ev.ctrlKey||ev.shiftKey||ev.altKey)return;
      ev.preventDefault();
      closeEvidence();
      replayNavigation.jump(jump.dataset.replayRecord);
      return;
    }
    const crumb=ev.target.closest('[data-crumb]');
    if(crumb){
      if(ev.metaKey||ev.ctrlKey||ev.shiftKey||ev.altKey)return;
      ev.preventDefault();
      const modal=crumb.closest('dialog');if(modal)modal.close();
      backTo(+crumb.dataset.crumb);return;
    }
    let b=ev.target.closest('button');
    if(!b&&flow.contains(ev.target)&&!flow.classList.contains('board-watch-hidden')){
      // An eye can open its own record in empty space, but never steal a click from another button.
      const flags=[...flow.querySelectorAll('button[data-event]:not([hidden],.replay-in-flight,.bill-filtered)>.bill-watch-flag')].reverse();
      const flag=flags.find(mark=>{
        if(getComputedStyle(mark).visibility!=='visible')return false;
        const {left,right,top,bottom}=mark.getBoundingClientRect();
        return ev.clientX>=left&&ev.clientX<=right&&ev.clientY>=top&&ev.clientY<=bottom;
      });
      b=flag?.parentElement;
    }
    if(!b)return;
    if(b.dataset.event){
      if(b.closest('#definition'))b.closest('#definition').close();
      const extra=ev.target.closest('[data-more-letter-scope]');
      const term=b.dataset.letterProvision;
      navigate(extra?.dataset.moreLetterScope??(term?legislativeRoute(term,'removal-letter'):null)??b.dataset.event,
        b.matches('.custody-mark,.custody-source-pin,[data-custody-insertions]')?b:undefined);
      if(extra){
        const details=inspector.querySelector('.letter-extra-sections');
        if(details){details.open=true;details.querySelector('summary').focus();}
      }
      if(ev.target.closest('[data-more-amendment-sections]')){
        const list=inspector.querySelector('.amendment-contents');
        if(list){list.open=true;list.querySelector('summary').focus();}
      }
    }
    if(b.dataset.paneNote){
      const note=document.getElementById('pane-note-'+b.dataset.paneNote);
      note?.focus({preventScroll:true});
      note?.scrollIntoView({block:'nearest'});
      return;
    }
    if(b.dataset.historyRecord){
      replayNavigation.jumpHistory(b.dataset.historyRecord,b.dataset.historyMark,closeEvidence);
      return;
    }
    if(b.dataset.custodyJump){
      custodyNavigation?.focusCurrentBadge(b.dataset.custodyJump,closeEvidence);
      return;
    }
    if(b.dataset.jumpBadge){
      if(!replayNavigation.jumpBadgeOnSelectedDay(b.dataset.jumpBadge,closeEvidence)){
        const status=b.closest('.letter-email')?.querySelector('.letter-jump-status');
        if(status)status.textContent=b.textContent.trim()+' isn’t on the board for the selected day or Act filter. The selected day hasn’t changed.';
      }
      return;
    }
    if(b.dataset.flowJump)focusFlowItem(document.getElementById('flow-'+b.dataset.flowJump));
    if(b.dataset.person||b.dataset.personFlag){
      b.closest('#definition')?.close();
      navigate('person-'+(b.dataset.person??b.dataset.personFlag),b);
    }
    if(b.dataset.association!==undefined)navigate('edge-'+b.dataset.association);
    if(b.dataset.entity){
      const current=path.at(-1),context=letterScope(current)?.id??billVersions.get(current)?.record??current;
      const next=legislativeRoute(b.dataset.entity,context);
      if(next&&next!==current)navigate(next);
      else if(next)return;
      else define(b.dataset.entity,b);
    }
    if(b.dataset.close)b.closest('dialog').close();
    if(b.dataset.closeEvidence)closeEvidence();
    if(b.dataset.back)backTo(path.length-2);
  });
  const guide=document.querySelector('.board-hierarchy-pane');
  const guideDetails=document.getElementById('bill-hierarchy');
  guideDetails.addEventListener('toggle',()=>{
    if(guideDetails.open)guide.scrollIntoView({block:'nearest',inline:'nearest'});
  });
  document.getElementById('bill-guide-close').addEventListener('click',()=>{
    guideDetails.open=false;
    guideDetails.querySelector('summary').focus();
  });
  function dismissActPicker(){
    actDetails.open=false;
    for(const input of actInputs)input.checked=selectedActs.has(input.value);
    syncActPicker();
    actDetails.querySelector('summary').focus();
  }
  document.getElementById('act-filter-close').addEventListener('click',dismissActPicker);
  actDetails.addEventListener('keydown',event=>{
    if(event.key!=='Escape'||!actDetails.open)return;
    dismissActPicker();
    event.stopPropagation();
  });
  // An outside click dismisses the menu without stealing focus or consuming the click.
  document.addEventListener('click',event=>{
    if(actDetails.open&&!actDetails.contains(event.target))actDetails.open=false;
    if(guideDetails.open&&!guideDetails.contains(event.target))guideDetails.open=false;
  },true);
  function dialogBackdrop(event){
    const dialog=event.target.closest?.('dialog[open]');
    if(!dialog)return null;
    const {left,right,top,bottom}=dialog.getBoundingClientRect();
    return event.clientX<left||event.clientX>right||event.clientY<top||event.clientY>bottom?dialog:null;
  }
  let backdropPressed=null;
  document.addEventListener('pointerdown',event=>{
    backdropPressed=event.button===0?dialogBackdrop(event):null;
  },true);
  document.addEventListener('pointercancel',()=>{backdropPressed=null;},true);
  document.addEventListener('click',event=>{
    const dialog=backdropPressed;
    backdropPressed=null;
    if(!dialog||dialog!==dialogBackdrop(event))return;
    if(dialog===evidenceDialog)closeEvidence();
    else dialog.close();
  },true);
  for(const label of guide.querySelectorAll('.hierarchy-tree li > span > strong')){
    const id=label.textContent.toLowerCase()+'-level';
    if(data.terms[id]){
      const example=label.parentElement.querySelector('code');
      label.replaceChildren(btn(label.textContent,'event','lex-'+id,'term'));
      if(example&&['subsection-level','paragraph-level','subparagraph-level','clause-level','subclause-level'].includes(id))example.replaceChildren(btn(example.textContent,'event','lex-'+id,'term'));
    }
  }
  addLegislativeLinks(guide);
  save('replaceState');showRoute();
})();
