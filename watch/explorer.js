(() => {
  'use strict';
  const data=JSON.parse(document.getElementById('evidence').textContent);
  const all=[...data.events,...data.next];
  const byId=new Map(all.map(e=>[e.id,e]));
  const packageForecast=data.packageForecast;
  const supportedActs=['NDAA','IAA'];
  const savedActs=(new URLSearchParams(location.search).get('acts')??'').split(',');
  const selectedActs=new Set(supportedActs.filter(act=>savedActs.includes(act)));
  if(!selectedActs.size)for(const act of supportedActs)selectedActs.add(act);
  const actForBillColor=key=>data.billColors[key]?.act??(key==='proposal'?'IAA':'NDAA');
  const billInScope=key=>selectedActs.has(actForBillColor(key));
  const pieceInScope=id=>billInScope(data.replayPieces[id].billColor);
  function recordInScope(e){
    if(futureIds.has(e.id)||['senate-procedure','funding-cliff','review-window','read-technology'].includes(e.id))return selectedActs.has('NDAA');
    if(e.id==='read-intel')return selectedActs.has('IAA');
    if(data.billColors[e.lane])return billInScope(e.lane);
    const pieces=data.replayEvidence[e.id]?.pieces??[];
    return pieces.length?pieces.some(pieceInScope):true;
  }
  const packageRoutes=new Map([['package-forecast-house','next-house'],['package-forecast-senate','next-senate']]);
  // The document an event is about is independent of the provisions it highlights.
  const eventBillScopes={
    'intel-bill':'s4615','senate-bill':'s4784','house-draft':'hr8800',
    'luna-edits':'hr8800','house-passed':'hr8800','senate-received-house':'hr8800','senate-procedure':'hr2913'
  };
  const eventActScopes={
    'read-technology':'ndaa','read-intel':'iaa','funding-cliff':'fundinglaw',
    'next-text':'ndaa','next-house':'ndaa','next-senate':'ndaa','next-both':'ndaa','next-president':'ndaa'
  };
  const termBillScopes={amend319:'hr8800',amend320:'hr8800',roll278:'hr8800'};
  const letterInfo='signed-letter-info';
  const letterInfoTitle='Signed letter';
  const letterInfoText='Multiple envelopes of different colors can link to the same letter.';
  const letterRoute=(event,piece)=>'letter--'+event+'--'+piece;
  function letterScope(route){
    const match=/^letter--([\w-]+)--([\w-]+)$/.exec(route);
    if(!match)return null;
    const [,id,piece]=match,letter=data.letterRequests?.[id];
    return letter&&Object.hasOwn(letter.requests,piece)?{id,piece,letter}:null;
  }
  const flowById=new Map(data.process.nodes.map(n=>[n.id,n]));
  flowById.set('intel-track',flowById.get('senate')); // Preserve existing links to the former parking node.
  const billVersions=new Map(data.replay.flatMap(stop=>Object.values(stop.chipStatus??{}))
    .filter(version=>!version.textRecord).map(version=>['bill-version-'+version.record,version]));
  const inspector=document.getElementById('inspector'), evidenceDialog=document.getElementById('evidence-dialog');
  const flowScroll=document.getElementById('flow-scroll');
  const stripMarkup=s=>s.replace(/\[\[([\w-]+)(?:\|([^\]]+))?\]\]/g,(_,id,label)=>label??data.terms[id]?.name??id);
  const {width:flowWidth,height:flowHeight}=data.process;
  const pretty=s=>new Date(s+'T00:00:00Z').toLocaleDateString('en-US',{month:'short',day:'numeric',timeZone:'UTC'});
  const el=(tag,text,cls)=>{const a=document.createElement(tag);if(text)a.textContent=text;if(cls)a.className=cls;return a;};
  const btn=(label,key,id,cls)=>{const b=el('button',label,cls);b.type='button';b.dataset[key]=id;return b;};
  const link=(label,href)=>{
    const a=el('a',label);a.href=href;
    if(/^https?:$/.test(a.protocol)&&a.origin!==location.origin){
      a.target='_blank';a.rel='noopener noreferrer';
    }
    return a;
  };
  const personLabel=id=>{const p=data.people[id];return p.title+' '+p.name+' ('+p.party+'–'+p.state+')';};
  function addContact(parent,p){const box=el('div',null,'office-links');box.append(link('D.C. '+p.phone,'tel:+1'+p.phone.replace(/\D/g,'')),link('Official office website ↗',p.site),link('Verify contact ↗',p.contactSource));parent.append(box);}
  const when=e=>e.date?pretty(e.date):e.start?pretty(e.start)+'–'+pretty(e.end):e.forecast?dateLabel(e.forecast):'No date';
  const actionsByAnchor=new Map(data.actionPlan.items.map(a=>[a.anchor,a]));
  const actionsByDetails=new Map(data.actionPlan.items.map(a=>[a.details,a]));
  const actionNumber=a=>a.step+(a.branch?'.'+a.branch:'')+' of '+data.actionPlan.steps;
  const dateLabel=f=>'Forecast: '+f.caption+' (rough estimate)';
  const futureIds=new Set(data.next.map(e=>e.id));
  const svgNS='http://www.w3.org/2000/svg';
  const svgEl=(name, attrs)=>{const a=document.createElementNS(svgNS,name);for(const [k,v] of Object.entries(attrs))a.setAttribute(k,v);return a;};
  const flow=el('section',null,'approval-flow');
  const boardSpace=el('div',null,'board-space');
  flow.style.width=flowWidth+'px';
  flow.style.height=flowHeight+'px';
  flow.setAttribute('aria-labelledby','approval-title');boardSpace.append(flow);flowScroll.append(boardSpace);
  const wires=svgEl('svg',{class:'approval-wires',width:flowWidth,height:flowHeight,'aria-hidden':'true'});flow.append(wires);
  const defs=svgEl('defs',{});
  for(const kind of ['version','watch','influence','stall']){
    const marker=svgEl('marker',{id:'arr-'+kind,markerWidth:7,markerHeight:7,refX:6,refY:3.5,orient:'auto-start-reverse'});
    marker.append(svgEl('path',{d:'M0,0 L7,3.5 L0,7 z',class:'arrow-'+kind}));defs.append(marker);
  }
  wires.append(defs);

  const flowNodes=data.process.nodes;
  for(const {id,code,left,top,title,body,tone} of flowNodes){
    const b=btn('','event','process-'+id,'flow-step '+tone);
    b.dataset.flowNode=id;b.id='flow-'+id;b.style.left=left+'px';b.style.top=top+'px';
    b.append(el('strong',code+' · '+title),el('span',body));flow.append(b);
  }
  const paths=data.process.edges,edgeLabels=new Map();
  for(const {from_:from,to,path:d,code,label,left,top,tone:kind,bidirectional,bridge} of paths){
    if(bridge)wires.append(svgEl('path',{d,class:'decision-bridge'}));
    const path=svgEl('path',{d,class:'decision-wire '+kind,'marker-end':'url(#arr-'+(kind==='forward'?'version':kind==='influence'?'influence':kind==='stall'?'stall':'watch')+')','data-from':from,'data-to':to,'data-code':code});
    if(bidirectional)path.setAttribute('marker-start',path.getAttribute('marker-end'));
    wires.append(path);
    if(label){
      const tag=el('span',label,'flow-link '+kind);
      tag.style.left=left+'px';tag.style.top=top+'px';tag.dataset.edgeCode=code;edgeLabels.set(code,tag);flow.append(tag);
    }
  }
  const pathText=el('ul',null,'flow-path-text');pathText.id='approval-paths';
  for(const {from_,to,label,bidirectional} of paths)pathText.append(el('li',flowById.get(from_).title+(bidirectional?' ↔ ':' → ')+flowById.get(to).title+': '+label));
  flow.append(pathText);
  for(const {x,y,color} of data.process.junctions)wires.append(svgEl('circle',{cx:x,cy:y,r:3,fill:color}));
  const minus=document.getElementById('board-minus'),plus=document.getElementById('board-plus');
  const fit=document.getElementById('board-fit'),scaleText=document.getElementById('board-scale');
  let scale=1,fitMode=true;
  function minimumScale(){
    const viewportWidth=flowScroll.clientWidth||flowWidth;
    const viewportHeight=parseFloat(getComputedStyle(flowScroll).maxHeight)||flowHeight;
    // Leave a pixel of clearance so fractional scaling cannot clip the last row or column.
    return Math.min(1,(viewportWidth-1)/flowWidth,(viewportHeight-1)/flowHeight);
  }
  function zoom(value,isFit,point){
    const frame=flowScroll.getBoundingClientRect();
    const anchorX=Number.isFinite(point?.clientX)?Math.max(0,Math.min(flowScroll.clientWidth,point.clientX-frame.left-flowScroll.clientLeft)):flowScroll.clientWidth/2;
    const anchorY=Number.isFinite(point?.clientY)?Math.max(0,Math.min(flowScroll.clientHeight,point.clientY-frame.top-flowScroll.clientTop)):flowScroll.clientHeight/2;
    const before={x:(flowScroll.scrollLeft+anchorX)/scale,y:(flowScroll.scrollTop+anchorY)/scale};
    const min=minimumScale();
    scale=Math.max(min,Math.min(value,1.6));fitMode=isFit||scale===min;
    flow.style.transform='scale('+scale+')';
    boardSpace.style.width=(flowWidth*scale)+'px';
    boardSpace.style.height=(flowHeight*scale)+'px';
    scaleText.textContent=Math.round(scale*100)+'%';
    minus.disabled=scale<=min;plus.disabled=scale>=1.6;
    fit.setAttribute('aria-pressed',String(fitMode));
    flowScroll.scrollLeft=fitMode?0:before.x*scale-anchorX;
    flowScroll.scrollTop=fitMode?0:before.y*scale-anchorY;
  }
  minus.addEventListener('click',()=>{zoom(scale/1.3,false);if(fitMode)setPan(false);});
  plus.addEventListener('click',()=>zoom(scale*1.3,false));
  fit.addEventListener('click',()=>{setPan(false);zoom(minimumScale(),true);});
  new ResizeObserver(()=>{if(fitMode&&flowScroll.clientWidth)zoom(minimumScale(),true);}).observe(flowScroll);
  zoom(minimumScale(),true);
  const wheelButton=document.getElementById('board-wheel-zoom');
  let wheelZoomEnabled=false,gestureStartScale=null;
  wheelButton.addEventListener('click',()=>{
    wheelZoomEnabled=!wheelZoomEnabled;
    wheelButton.setAttribute('aria-pressed',String(wheelZoomEnabled));
  });
  flowScroll.addEventListener('wheel',event=>{
    if(!event.ctrlKey&&!wheelZoomEnabled)return;
    event.preventDefault();
    // Chromium and Firefox report trackpad pinch as a wheel event with Ctrl set.
    if(gestureStartScale!==null)return;
    const unit=event.deltaMode===1?16:event.deltaMode===2?flowScroll.clientHeight:1;
    const delta=Math.max(-120,Math.min(120,event.deltaY*unit));
    if(!delta)return;
    zoom(scale*Math.exp(-delta*(event.ctrlKey ? .012 : .0035)),false,event);
  },{passive:false});
  // Safari offers separate gesture events for a trackpad pinch.
  flowScroll.addEventListener('gesturestart',event=>{
    event.preventDefault();
    gestureStartScale=scale;
  },{passive:false});
  flowScroll.addEventListener('gesturechange',event=>{
    if(gestureStartScale===null)return;
    event.preventDefault();
    if(Number.isFinite(event.scale))zoom(gestureStartScale*event.scale,false,event);
  },{passive:false});
  flowScroll.addEventListener('gestureend',event=>{
    if(gestureStartScale===null)return;
    event.preventDefault();
    gestureStartScale=null;
  },{passive:false});
  const panButton=document.getElementById('board-pan');
  let panEnabled=false,drag=null,suppressClick=false;
  function endDrag(event){
    if(!drag||(event&&event.pointerId!==drag.id))return;
    if(drag.moved)suppressClick=true;
    if(flowScroll.hasPointerCapture(drag.id))flowScroll.releasePointerCapture(drag.id);
    flowScroll.classList.remove('board-dragging');
    drag=null;
  }
  function setPan(enabled){
    endDrag();
    panEnabled=enabled;
    panButton.setAttribute('aria-pressed',String(enabled));
    flowScroll.classList.toggle('board-panning',enabled);
    if(enabled&&flowScroll.scrollWidth<=flowScroll.clientWidth&&flowScroll.scrollHeight<=flowScroll.clientHeight){
      zoom(scale*1.65,false);
    }
  }
  panButton.addEventListener('click',()=>setPan(!panEnabled));
  addEventListener('keydown',event=>{
    if(event.key==='Escape'&&panEnabled&&!evidenceDialog.open)setPan(false);
  });
  flowScroll.addEventListener('pointerdown',event=>{
    suppressClick=false;
    if(!panEnabled||event.pointerType!=='mouse'||event.button!==0||drag)return;
    const frame=flowScroll.getBoundingClientRect();
    if(event.clientX>=frame.left+flowScroll.clientLeft+flowScroll.clientWidth||
       event.clientY>=frame.top+flowScroll.clientTop+flowScroll.clientHeight)return;
    if(flowScroll.scrollWidth<=flowScroll.clientWidth&&flowScroll.scrollHeight<=flowScroll.clientHeight)return;
    drag={id:event.pointerId,x:event.clientX,y:event.clientY,
      left:flowScroll.scrollLeft,top:flowScroll.scrollTop,moved:false};
  });
  addEventListener('pointermove',event=>{
    if(!drag||event.pointerId!==drag.id)return;
    if(!(event.buttons&1)){endDrag(event);return;}
    const dx=event.clientX-drag.x,dy=event.clientY-drag.y;
    if(!drag.moved){
      if(Math.hypot(dx,dy)<5)return;
      drag.moved=true;
      flowScroll.setPointerCapture(event.pointerId);
      flowScroll.classList.add('board-dragging');
    }
    if(event.cancelable)event.preventDefault();
    flowScroll.scrollLeft=drag.left-dx;
    flowScroll.scrollTop=drag.top-dy;
  },{passive:false});
  addEventListener('pointerup',endDrag);
  addEventListener('pointercancel',endDrag);
  addEventListener('blur',()=>endDrag());
  flowScroll.addEventListener('lostpointercapture',endDrag);
  flowScroll.addEventListener('click',event=>{
    if(!suppressClick||event.detail===0)return;
    suppressClick=false;
    event.preventDefault();event.stopImmediatePropagation();
  },true);

  function setupReplay(){
    const replay=document.getElementById('bill-replay');
    const slider=document.getElementById('replay-scrubber');
    const status=document.getElementById('replay-announcement');
    const choose=document.getElementById('forecast-select'),choice=document.getElementById('forecast-choice');
    const prev=document.getElementById('replay-prev'),next=document.getElementById('replay-next');
    const textForecast=byId.get('next-text').forecast;
    const houseForecast=byId.get('next-house').forecast;
    const senateForecast=byId.get('next-senate').forecast;
    const standaloneVotes=[
      {forecast:houseForecast,chamber:'House',id:'next-house',node:'house-edits',edge:'4H.3',replayKey:'separate-house-vote'},
      {forecast:senateForecast,chamber:'Senate',id:'next-senate',node:'senate-edits',edge:'4S.3',replayKey:'separate-senate-vote'}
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
        menuLabel:'Possible '+chambers,
        label:votes.length>1?'Separate defense bill: House and Senate vote windows overlap. Neither vote is scheduled; either chamber could go first.':
          'Separate defense bill: possible '+chambers+' vote. This date is not scheduled.'};
    });
    const projectedStops=[
      {date:textForecast.start,window:textForecast.caption,label:'Possible publication of compromise',id:'next-text',node:'agreed-text',icon:'draft',
        note:'Start of the estimated release window. Watch for the full bill wording, not just an announcement.'},
      {date:houseForecast.start,window:houseForecast.caption,label:'Combined bill: House first',id:'next-house',node:'house-edits',edge:'4H.3',packageRoute:'package-forecast-house',
        note:'Requires Congress to combine the defense bill with temporary government funding. House first is the default view, based on three of the last four defense bills. Neither the vote date nor chamber order is confirmed.'},
      {date:senateForecast.start,window:senateForecast.caption,label:'Combined bill: Senate first',id:'next-senate',node:'senate-edits',edge:'4S.3',packageRoute:'package-forecast-senate',
        note:'Same low-confidence window, but the Senate votes first. Either chamber can go first, and no combined bill or vote is confirmed.'},
      ...standaloneStops
    ];
    const allStops=[{label:'Start of the replay',records:[]},...data.replay,
      ...projectedStops.map(prediction=>({label:prediction.label,records:[],prediction}))];
    // Newly researched stops keep chronological order without changing existing provision links.
    const provisionStops=[...allStops.filter(stop=>!stop.addedAfterLegacyRoutes),...allStops.filter(stop=>stop.addedAfterLegacyRoutes)];
    // Keep index zero reserved for old provision links, but never make it a visible stop.
    const stops=allStops.slice(1);
    const historyEnd=data.replay.length-1;
    const evidenceOrder=new Map(data.replay.flatMap(stop=>stop.records).map((id,index)=>[id,index]));
    const stopActs=stop=>new Set(stop.prediction?['NDAA']:stop.records.flatMap(id=>{
      const event=byId.get(id);
      if(data.billColors[event.lane])return [actForBillColor(event.lane)];
      return (data.replayEvidence[id]?.pieces??[]).map(piece=>actForBillColor(data.replayPieces[piece].billColor));
    }));
    const stopInScope=stop=>[...stopActs(stop)].some(act=>selectedActs.has(act));
    const stopRoute=stop=>stop.prediction?.packageRoute??stop.prediction?.replayKey??stop.prediction?.id??stop.records[0];
    const chips=new Map(), positions=new Map(), pieces=new Map();
    const dates=new Intl.DateTimeFormat('en-US',{month:'short',day:'numeric',year:'numeric',timeZone:'UTC'});
    const tickRow=document.getElementById('replay-ticks');
    const time=date=>Date.parse(date+'T00:00:00Z')/86400000;
    const start=time(byId.get(stops[0].records[0]).date);
    const eventDate=stop=>stop.prediction?.date??(stop.records.length?byId.get(stop.records[0]).date:null);
    const offsets=stops.map(stop=>eventDate(stop)?time(eventDate(stop))-start:0);
    const lastDay=Math.max(1,offsets.at(-1));
    slider.max=String(lastDay);
    const tickButtons=new Map(),forecastMarks=new Map(),sameDay=new Map(),historyByDay=new Map();
    const dayPicker=document.getElementById('replay-day-choice'),daySelect=document.getElementById('replay-day-select');
    const dayLabel=document.getElementById('replay-day-label');
    for(let i=0;i<=historyEnd;i++){
      const day=offsets[i];
      if(!historyByDay.has(day))historyByDay.set(day,[]);
      historyByDay.get(day).push(i);
    }
    daySelect.addEventListener('change',()=>show(Number(daySelect.value),true));
    slider.parentElement.style.setProperty('--history-stop',offsets[historyEnd]/lastDay*100+'%');
    for(let i=historyEnd+1;i<stops.length;i++){
      const day=offsets[i];
      if(!sameDay.has(day))sameDay.set(day,[]);
      sameDay.get(day).push(i);
    }
    for(let i=0;i<stops.length;i++){
      const day=offsets[i],date=eventDate(stops[i]),forecast=stops[i].prediction;
      if(forecast){
        if(!forecastMarks.has(day)){
          const dot=el('span',null,'replay-forecast-tick');
          dot.style.left=day/lastDay*100+'%';dot.setAttribute('aria-hidden','true');
          forecastMarks.set(day,dot);tickRow.append(dot);
        }
        const same=sameDay.get(day);
        const weekday=['Sun','Mon','Tue','Wed','Thu','Fri','Sat'][new Date(date+'T00:00:00Z').getUTCDay()];
        const suffix=same.length>1?' (scenario '+(same.indexOf(i)+1)+' of '+same.length+')':'';
        const option=el('option',weekday+' '+pretty(date)+suffix+(forecast.menuLabel?' · '+forecast.menuLabel:''));
        option.value=String(i);
        option.title=forecast.label;
        choose.append(option);
      }else if(!tickButtons.has(day)){
        const tick=el('button',null,'replay-tick');
        tick.append(el('span',pretty(date),'replay-tick-label'));
        tick.type='button';
        tick.style.left=day/lastDay*100+'%';
        const dayStops=historyByDay.get(day);
        const count=dayStops.length;
        if(count>1){
          const badge=el('span',String(count),'replay-event-count');
          badge.setAttribute('aria-hidden','true');
          tick.append(badge);
        }
        tick.setAttribute('aria-label','Jump to '+dates.format(new Date(date+'T00:00:00Z'))+(count>1?', '+count+' events':''));
        tick.addEventListener('click',()=>show(dayStops.includes(selected)?selected:i,true));
        tickRow.append(tick);tickButtons.set(day,tick);
      }
    }
    const rail=slider.parentElement.querySelector('.replay-rail'),historyLine=rail.firstElementChild;
    function centerForecastChoice(){
      if(!rail.clientWidth)return;
      const head=choice.parentElement,style=getComputedStyle(head);
      const start=head.getBoundingClientRect().left+parseFloat(style.paddingLeft);
      const width=head.clientWidth-parseFloat(style.paddingLeft);
      const target=(historyLine.getBoundingClientRect().right+rail.getBoundingClientRect().right)/2-start;
      // Align the picker under the forecast rail without counting the arrows as part of the picker.
      const picker=choose.parentElement;
      const left=picker.hidden?width-choice.offsetWidth:target-picker.offsetLeft-picker.offsetWidth/2;
      const groupWidth=choice.offsetWidth+(dayPicker.hidden?0:dayPicker.offsetWidth+10);
      const inset=Math.max(0,Math.min(width-groupWidth,width-choice.offsetWidth-left));
      head.style.setProperty('--forecast-inset',inset+'px');
    }
    const forecastSize=new ResizeObserver(centerForecastChoice);
    forecastSize.observe(rail);forecastSize.observe(choice);forecastSize.observe(dayPicker);
    choose.addEventListener('change',()=>{
      if(choose.value)show(Number(choose.value),true);
      else show(historyEnd,true);
    });
    let selected=0,rendered=false;
    const reducedMotion=matchMedia('(prefers-reduced-motion: reduce)');
    let previousMarks=new Map(),currentMarks=new Map(),lastOrigin=new Map();
    const again=document.getElementById('replay-again');
    again.addEventListener('click',()=>animateMarks(lastOrigin));
    const routePaths=new Map([...wires.querySelectorAll('path[data-code]')].map(path=>[path.dataset.code,path]));
    function place(key,element,node,x,y,state,via){
      element.style.left=x+'px';element.style.top=y+'px';
      currentMarks.set(key,{element,node:node.id,x,y,state,via});
    }
    const iconNames={draft:'Published draft',amendment:'Amendment',letter:'Signed letter',vote:'Recorded vote'};
    const proposalLabel='Proposed amendment';
    function color(element,key){element.dataset.billColor=key;return element;}
    const hierarchyGuide=document.getElementById('bill-hierarchy');
    hierarchyGuide.addEventListener('keydown',event=>{
      if(event.key!=='Escape'||!hierarchyGuide.open)return;
      hierarchyGuide.open=false;
      hierarchyGuide.querySelector('summary').focus();
      event.stopPropagation();
    });
    const legend=document.getElementById('board-piece-key');
    const eventLegend=el('div',null,'board-key-events');
    const billLegend=el('div',null,'board-key-bills');
    const badgeScroll=el('div',null,'board-key-badge-scroll');
    badgeScroll.setAttribute('role','group');
    badgeScroll.setAttribute('aria-label','Scrollable bill badges');
    eventLegend.setAttribute('role','group');eventLegend.setAttribute('aria-label','Event icons');
    billLegend.setAttribute('role','group');billLegend.setAttribute('aria-label','Bill filters');
    legend.append(eventLegend,billLegend);
    const billKeyLabels=new Map(), hiddenBillKeys=new Set();
    const captions={NDAA:'National Defense Authorization Act',IAA:'Intelligence Authorization Act',CR:'Continuing Resolution (temporary government funding)'};
    const termByColor={house:'hr8800',senate:'s4784',intel:'s4615',package:'hr2913',proposal:'unverified-proposal'};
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
      fogText.textContent=hidden?'Show fog':'Hide fog';
    });
    const [filterAll,filterAllText]=legendToggle('Uncheck all','Uncheck all');
    billLegend.append(fogButton,filterAll,badgeScroll);
    function updateBillFilters(){
      const available=[...billKeyLabels].filter(([,entry])=>!entry.group.hidden);
      for(const [key,{check}] of billKeyLabels)check.checked=!hiddenBillKeys.has(key);
      for(const mark of flow.querySelectorAll('[data-bill-color]'))mark.classList.toggle('bill-filtered',hiddenBillKeys.has(mark.dataset.billColor));
      filterAll.hidden=!available.length;
      const allVisible=available.every(([key])=>!hiddenBillKeys.has(key));
      filterAllText.textContent=allVisible?'Uncheck all':'Check all';
      filterAll.setAttribute('aria-label',allVisible?'Uncheck all bill badges':'Check all bill badges');
    }
    filterAll.addEventListener('click',()=>{
      const visibleKeys=[...billKeyLabels].filter(([,entry])=>!entry.group.hidden).map(([key])=>key);
      const shouldHide=visibleKeys.every(key=>!hiddenBillKeys.has(key));
      for(const key of visibleKeys)shouldHide?hiddenBillKeys.add(key):hiddenBillKeys.delete(key);
      updateBillFilters();
    });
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
      const item=color(btn(null,'event','lex-'+termByColor[key],'board-key-label'+(projected?' board-key-projected':'')),key);
      item.append(el('small',act,'board-key-act'),el('span',label));
      item.title=captions[act]?captions[act]+': '+caption:caption;
      item.setAttribute('aria-haspopup','dialog');
      group.append(check,item);
      group.hidden=true;badgeScroll.append(group);billKeyLabels.set(key,{group,item,check});
    }
    for(const [key,{label,act,caption}] of Object.entries(data.billColors))addBillKey(key,label,act,caption);
    addBillKey(packageForecast.color,packageForecast.bill,packageForecast.destinationAct,'Possible bill for the combined package, not confirmed',true);
    addBillKey('proposal','§618?','UNVERIFIED','Proposal cited in the Nov. 10 letter; exact bill or draft unverified',true);
    for(const [key,name] of Object.entries(iconNames)){
      const item=el('span',null,'board-key-event');
      const definition={draft:'published-draft',letter:'signed-letter',amendment:'amendment',vote:'recorded-vote'}[key];
      const action=btn(null,'event','lex-'+definition,'board-key-action');
      action.setAttribute('aria-haspopup','dialog');
      action.append(iconFace(key),document.createTextNode(name));
      item.append(action);
      if(key==='letter'){
        const info=btn('ⓘ','event',letterInfo,'board-key-info');
        info.setAttribute('aria-label','Why can different-colored envelopes open the same letter?');
        info.setAttribute('aria-haspopup','dialog');
        item.append(info);
      }
      eventLegend.append(item);
    }
    function orderBillLegend(){
      const placements=new Map();
      for(const [id,mark] of currentMarks){
        const key=mark.element.dataset.billColor;
        if(!billKeyLabels.has(key)||!(id.startsWith('bill:')||key==='proposal'&&id.startsWith('piece:')||
          key===packageForecast.color&&id.startsWith('forecast:')))continue;
        placements.set(key,[flowById.get(mark.node).left,mark.y,mark.x]);
      }
      const absent=[Infinity,Infinity,Infinity];
      const ordered=[...billKeyLabels].sort(([a],[b])=>{
        const [ax,ay,ap]=placements.get(a)??absent,[bx,by,bp]=placements.get(b)??absent;
        return ax-bx||ay-by||ap-bp||0;
      });
      const scrollLeft=badgeScroll.scrollLeft;
      for(const [i,[,entry]] of ordered.entries()){
        if(badgeScroll.children[i]!==entry.group)badgeScroll.insertBefore(entry.group,badgeScroll.children[i]??null);
      }
      badgeScroll.scrollLeft=scrollLeft;
    }
    function iconFace(key){
      const icon=el('span',null,'replay-icon-face');
      icon.dataset.icon=key;icon.setAttribute('aria-hidden','true');
      return icon;
    }
    function chip(key,node,version,x,y){
      if(!chips.has(key)){
        const token=btn(null,'event','','replay-chip');
        chips.set(key,token);flow.append(token);
      }
      const token=chips.get(key);
      const title=version.label+' · '+version.version;
      token.hidden=false;
      token.textContent=version.label;
      color(token,key);
      token.setAttribute('aria-label','Open '+title);
      token.dataset.event='bill-version-'+(version.textRecord??version.record);
      token.setAttribute('aria-haspopup','dialog');
      place('bill:'+key,token,node,x,y,version.record);
    }
    function route(old,mark){
      if(old.node===mark.node)return [];
      const explicit=mark.via?.length?mark.via:old.via?.length?[...old.via].reverse():null;
      if(explicit){
        let node=old.node;
        const segments=[];
        for(const code of explicit){
          const p=routePaths.get(code);
          if(!p)return [];
          const backwards=p.dataset.to===node;
          if(!backwards&&p.dataset.from!==node)return [];
          segments.push({path:p,backwards});
          node=backwards?p.dataset.from:p.dataset.to;
        }
        if(node===mark.node)return segments;
      }
      // Only draw a journey on a known edge; never invent intervening legislative actions.
      const direct=paths.find(e=>!['influence','coordination'].includes(e.tone)&&e.from_===old.node&&e.to===mark.node);
      const reverse=direct?null:paths.find(e=>!['influence','coordination'].includes(e.tone)&&e.from_===mark.node&&e.to===old.node);
      return direct||reverse?[{path:routePaths.get((direct??reverse).code),backwards:!!reverse}]:[];
    }
    function animateMarks(origin){
      let canReplay=false;
      const viewport=flowScroll.getBoundingClientRect();
      const board=flow.getBoundingClientRect();
      const center={
        x:(viewport.left+flowScroll.clientWidth/2-board.left)/scale,
        y:((Math.max(0,viewport.top)+Math.min(innerHeight,viewport.bottom))/2-board.top)/scale
      };
      if(viewport.top>=innerHeight||viewport.bottom<=0)center.y=(flowScroll.scrollTop+flowScroll.clientHeight/2)/scale;
      const arrivals=[...currentMarks.keys()].filter(key=>!origin.has(key));
      const trains=new Map();
      for(const [key,mark] of currentMarks){
        mark.element.getAnimations().forEach(animation=>animation.cancel());
        delete mark.element.dataset.motion;
        mark.element.classList.remove('replay-in-flight');
        const old=origin.get(key);
        if(old?.node===mark.node&&old.state===mark.state)continue;
        const frame=(x,y,size=1,offset)=>({
          transform:'translate('+(x-mark.x)+'px,'+(y-mark.y)+'px) scale('+size+')',offset
        });
        let frames,options,kind;
        if(!old){
          const i=arrivals.indexOf(key),count=arrivals.length;
          const cols=Math.min(count,4),rows=Math.ceil(count/cols);
          const step=Math.min(48,flowScroll.clientWidth/(cols+1));
          const x=center.x+((i%cols)-(cols-1)/2)*step/scale-mark.element.offsetWidth/2;
          const y=center.y+(Math.floor(i/cols)-(rows-1)/2)*step/scale-mark.element.offsetHeight/2;
          const size=Math.max(2.4,Math.min(6,44/(scale*mark.element.offsetHeight)));
          frames=[frame(x,y,size,0),frame(x,y,size,.23),frame(mark.x,mark.y,1,1)];
          options={duration:790,easing:'cubic-bezier(.35,0,.24,1)'};
          kind='arrival';
        }else{
          const segments=route(old,mark);
          if(segments.length){
            const halfWidth=mark.element.offsetWidth/2,halfHeight=mark.element.offsetHeight/2;
            const start={x:old.x+halfWidth,y:old.y+halfHeight};
            const finish={x:mark.x+halfWidth,y:mark.y+halfHeight};
            const track=[start];
            for(const {path,backwards} of segments){
              const length=path.getTotalLength(),steps=Math.max(2,Math.ceil(length/10));
              for(let i=0;i<=steps;i++)track.push(path.getPointAtLength(length*(backwards?1-i/steps:i/steps)));
            }
            track.push(finish);
            let travel=0;
            const distance=track.map((p,i)=>i?(travel+=Math.hypot(p.x-track[i-1].x,p.y-track[i-1].y)):0);
            frames=[frame(old.x,old.y,1,0),frame(old.x,old.y,1.38,.14),frame(old.x,old.y,1,.25),
              ...track.slice(1,-1).map((p,i)=>frame(p.x-halfWidth,p.y-halfHeight,1,.25+.74*distance[i+1]/travel)),
              frame(mark.x,mark.y,1,1)];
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
          }else continue;
        }
        canReplay=true;
        mark.element.dataset.motion=kind;
        if(!reducedMotion.matches){
          const animation=mark.element.animate(frames,options);
          mark.element.classList.add('replay-in-flight');
          animation.onfinish=()=>mark.element.classList.remove('replay-in-flight');
        }else mark.element.classList.add('replay-static-change');
      }
      again.disabled=!canReplay||reducedMotion.matches;
      again.title=reducedMotion.matches?'Off while Reduce Motion is enabled':canReplay?'Replay this move without changing dates':'There was no movement at this stop';
    }
    function eventIcon(record,kind,pieceId,actorLabel,carried=false){
      const piece=data.replayPieces[pieceId],key=piece.billColor;
      const family=data.billColors[key]?.label??proposalLabel;
      const version=kind==='draft'?billVersions.get('bill-version-'+record.id):null;
      const route=version?'bill-version-'+record.id:Object.hasOwn(data.letterRequests?.[record.id]?.requests??{},pieceId)?letterRoute(record.id,pieceId):record.id;
      const icon=color(btn(null,'event',route,'replay-icon'),key);
      const bill=eventBillScopes[record.id];
      const subject=version?version.label+' · '+version.version:
        bill?data.terms[bill].name+' · '+record.title:family+' '+piece.label+' · '+record.title;
      const label=(carried?'Earlier record · ':'')+(actorLabel??iconNames[kind])+' · '+subject;
      icon.append(iconFace(kind));
      icon.title=label;icon.setAttribute('aria-label',label);icon.setAttribute('aria-haspopup','dialog');
      return icon;
    }
    const activeLetterLabels=new Map();
    function clearLetterLabels(){
      for(const [tag,{text,top}] of activeLetterLabels){
        tag.textContent=text;
        tag.style.top=top;
        tag.classList.remove('flow-letter-label');
      }
      activeLetterLabels.clear();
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
    function showEdgeLetters(edge,tag,letters){
      const text=tag.textContent,top=tag.style.top,height=tag.offsetHeight;
      activeLetterLabels.set(tag,{text,top});
      const hasLetterLabel=/\bletter\b/i.test(text);
      const heading=hasLetterLabel?(letters.length>1?text.replace(/\bletter\b/i,'letters'):text):
        letters.length>1?'Signed letters':'Signed letter';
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
      tag.replaceChildren(el('span',heading),row);
      tag.classList.add('flow-letter-label');
      // Grow away from the wire so the label encloses its envelopes without covering the arrow.
      tag.style.top=(edge.top+height-tag.offsetHeight)+'px';
      const board=flow.getBoundingClientRect();
      for(const {record,piece,icon} of marks){
        const rect=icon.getBoundingClientRect();
        currentMarks.set('event:'+record.id+':'+piece,{element:icon,node:edge.to,
          x:(rect.left-board.left)/scale,y:(rect.top-board.top)/scale,state:record.id});
      }
    }
    function show(index,pan,{snap=true,repaint=false,enforceActs=true}={}){
      if(snap)slider.value=String(offsets[index]);
      const stop=stops[index];
      const missing=enforceActs?[...stopActs(stop)].filter(act=>!selectedActs.has(act)):[];
      if(missing.length){
        for(const act of missing)selectedActs.add(act);
        reflectActSelection(stopRoute(stop));
      }
      if(rendered&&index===selected&&!repaint&&!missing.length)return;
      currentMarks=new Map();
      selected=index;
      rendered=true;
      const records=stop.records.map(id=>byId.get(id)).filter(recordInScope);
      const prediction=stop.prediction;
      const currentDate=eventDate(stop);
      const dayEvents=prediction?[]:historyByDay.get(offsets[index]);
      const multiple=dayEvents.length>1;
      const description=(prediction?'Forecast for ':'')+dates.format(new Date(currentDate+'T00:00:00Z'))+
        (multiple?', event '+(dayEvents.indexOf(index)+1)+' of '+dayEvents.length:'')+': '+stop.label;
      dayPicker.hidden=!multiple;
      if(multiple){
        dayLabel.textContent=pretty(currentDate)+' events:';
        const options=dayEvents.map((stopIndex,order)=>{
          const entry=stops[stopIndex];
          const key=entry.records[0];
          const record=byId.get(key);
          const label=key==='luna-edits'?'Luna’s amendments 319 and 320':
            key==='house-passed'?'House passes H.R. 8800 · Roll call 278':entry.label;
          const option=el('option',(order+1)+'. '+label+(record.timeEastern?' · '+record.timeEastern+' Eastern':''));
          option.value=String(stopIndex);
          return option;
        });
        daySelect.replaceChildren(...options);
        daySelect.value=String(index);
      }
      centerForecastChoice();
      for(const [day,tick] of tickButtons){
        if(!prediction&&day===offsets[index])tick.setAttribute('aria-current','date');
        else tick.removeAttribute('aria-current');
      }
      for(const [day,dot] of forecastMarks)dot.classList.toggle('is-active',!!prediction&&day===offsets[index]);
      slider.setAttribute('aria-valuetext',description);
      prev.disabled=index===0;next.disabled=index===stops.length-1;
      if(pan)status.textContent=description;
      const forecastNote=document.getElementById('forecast-date-note');
      forecastNote.hidden=!prediction;
      document.getElementById('forecast-date-disclaimer').textContent=!prediction?'':
        prediction.votes?.length>1?'Both chambers could vote. Neither vote is scheduled, and either could go first.':
        prediction.votes?'This is a possible vote date, not a scheduled vote.':
        prediction.packageRoute?'Possible combined bill. No text transfer, vote date, or chamber order is confirmed.':
        'House and Senate negotiators could make their proposed bill text public. No release date is confirmed.';
      choose.value=prediction?String(index):'';
      clearLetterLabels();
      for(const icon of flow.querySelectorAll('.replay-icon'))icon.remove();
      for(const active of flow.querySelectorAll('.replay-active,.replay-projected,.replay-trail,.replay-forecast-edge')){
        active.classList.remove('replay-active','replay-projected','replay-trail','replay-forecast-edge');
      }
      const markTrailEdge=code=>{
        if(!code)return;
        routePaths.get(code)?.classList.add('replay-trail');
        edgeLabels.get(code)?.classList.add('replay-trail');
      };
      flow.classList.add('replay-has-path');
      positions.clear();pieces.clear();
      const carriedRecords=new Set(), publishedDrafts=new Map();
      for(const earlier of stops.slice(0,index+1)){
        // Show documented edges, never a guessed path to a forecast or a vote.
        for(const id of earlier.records){
          const event=byId.get(id),meta=data.replayEvidence[id];
          if(!recordInScope(event)||meta?.icon==='letter')continue;
          if(meta?.carryWithPiece)carriedRecords.add(id);
          if(meta?.icon==='draft')for(const piece of meta.pieces){
            if(pieceInScope(piece))publishedDrafts.set(data.replayPieces[piece].billColor,id);
          }
          for(const node of event.processLink.nodes)document.getElementById('flow-'+node)?.classList.add('replay-trail');
          markTrailEdge(meta?.edge);
        }
        for(const [key,value] of Object.entries(earlier.chipStatus??{}))if(billInScope(key))positions.set(key,value);
        for(const [id,move] of Object.entries(earlier.pieceMoves??{})){
          if(!pieceInScope(id))continue;
          pieces.set(id,{...pieces.get(id),...move,changes:{...pieces.get(id)?.changes,...move.changes}});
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
      for(const [key,position] of positions)cluster(chipNode(key),key).version=position;
      for(const [key,token] of chips)token.hidden=!positions.has(key);
      const references=new Map(),edgeEvents=new Map();
      const activeRecordIds=new Set(records.map(record=>record.id));
      for(const id of publishedDrafts.values())carriedRecords.add(id);
      const evidenceIds=[...new Set([...carriedRecords,...activeRecordIds])].sort((a,b)=>evidenceOrder.get(a)-evidenceOrder.get(b));
      for(const id of evidenceIds){
        const record=byId.get(id),meta=data.replayEvidence[id];
        for(const piece of (meta?.showIcon===false?[]:meta?.pieces??[])){
          if(!pieceInScope(piece))continue;
          if(meta.edge){
            if(!edgeEvents.has(meta.edge))edgeEvents.set(meta.edge,[]);
            edgeEvents.get(meta.edge).push({record,meta,piece});
          }else{
            if(!references.has(piece))references.set(piece,[]);
            references.get(piece).push({record,icon:meta.icon,carried:!activeRecordIds.has(id)});
          }
        }
      }
      for(const record of records)for(const node of record.processLink.nodes){
        document.getElementById('flow-'+node).classList.add('replay-active');
      }
      // A possible change of bill text belongs at negotiations, not at either chamber's vote.
      const forecastPieces=prediction?.packageRoute?[
        {node:'revise',icon:'transfer',packageRoute:prediction.packageRoute},
        {...prediction,packageRoute:null,chamber:prediction.id==='next-house'?'House':'Senate',first:true}
      ]:(prediction?(prediction.votes??[prediction]):[]);
      for(const marker of forecastPieces){
        const stage=document.getElementById('flow-'+marker.node);
        stage.classList.add('replay-projected');
        const node=flowById.get(marker.node);
        const kind=marker.icon??'vote';
        const vehicle=marker.packageRoute?packageForecast:null;
        const piece=color(btn(null,'event',marker.packageRoute??marker.id,'replay-icon replay-forecast-piece'),vehicle?.color??'neutral');
        if(vehicle){
          piece.classList.add('replay-package');
          const line=el('span',null,'replay-package-line');
          line.append(el('span',vehicle.originAct+' text'),el('span','⇢'),el('strong',vehicle.destinationAct+' · '+vehicle.bill));
          piece.append(el('span','Forecast: possible text transfer','replay-package-caption'),line);
        }else piece.append(iconFace(kind));
        if(kind==='draft'){
          piece.classList.add('replay-forecast-text');
          piece.append(el('span','Forecast: agreed text'));
        }
        if(kind==='vote'&&!vehicle){
          piece.classList.add('replay-forecast-ballot');
          piece.append(el('span','Forecast: '+(marker.id==='next-house'?'House':'Senate')+(marker.first?' votes first':' vote')));
        }
        piece.title=vehicle?'Forecast only: defense wording could move into '+vehicle.bill+'. No transfer confirmed.':
          'Forecast, not scheduled: '+(marker.first?marker.chamber+' votes first in this scenario':
            marker.chamber?'Possible '+marker.chamber+' vote on '+pretty(currentDate)+'. '+prediction.label:prediction.label);
        piece.setAttribute('aria-label',piece.title);
        piece.setAttribute('aria-haspopup','dialog');
        // Forecast tokens are hypothetical. They never alter or replace a documented chip.
        flow.append(piece);
        const dock=marker.edge?edgeLabels.get(marker.edge):null;
        if(dock){
          routePaths.get(marker.edge)?.classList.add('replay-forecast-edge');
          dock.classList.add('replay-forecast-edge');
          piece.dataset.edgeDock=marker.edge;
          place('forecast:'+(prediction.votes?marker.id:index),piece,node,dock.offsetLeft+(dock.offsetWidth-piece.offsetWidth)/2,
            dock.offsetTop+dock.offsetHeight+8,prediction.label);
        }else if(vehicle){
          piece.dataset.transferNode=node.id;
          place('forecast:package-transfer',piece,node,node.left+(stage.offsetWidth-piece.offsetWidth)/2,
            node.top+stage.offsetHeight+8,'possible-text-transfer');
        }else place('forecast:'+index,piece,node,node.left+46.5,node.top+stage.offsetHeight+5,prediction.label);
      }
      for(const old of flow.querySelectorAll('.replay-piece'))old.remove();
      for(const [id,move] of pieces){
        const piece=data.replayPieces[id];
        cluster(move.node,piece.billColor).pieces.push({id,move,piece});
      }
      for(const [nodeId,groups] of clusters){
        const node=flowById.get(nodeId);
        let row=0;
        for(const [key,group] of groups){
          const y=node.top-16-row++*35;
          const layout=[];
          if(group.version)layout.push({width:75,draw:x=>chip(key,node,group.version,x,y)});
          for(const {id,move,piece} of group.pieces){
            const badge=color(btn(move.proposal?'Proposal · '+piece.label:piece.label,'event','provision-'+provisionStops.indexOf(stop)+'-'+id,'replay-piece'+(move.proposal?' proposed':'')),key);
            const family=data.billColors[key]?.label??proposalLabel;
            badge.dataset.piece=id;
            badge.setAttribute('aria-label',piece.label+' · '+family+' · '+piece.title);
            badge.setAttribute('aria-haspopup','dialog');
            layout.push({width:move.proposal?112:54,draw:x=>{
              place('piece:'+id,badge,node,x,y,JSON.stringify(move),move.via);
              flow.append(badge);
            }});
          }
          // Evidence that follows a section stays at the tail of its train.
          for(const {id} of group.pieces){
            for(const {record,icon:kind,carried} of references.get(id)??[]){
              const icon=eventIcon(record,kind,id,null,carried);
              layout.push({width:32,draw:x=>{
                place('event:'+record.id+':'+id,icon,node,x,y,record.id);
                flow.append(icon);
              }});
            }
          }
          const gap=5;
          let left=node.left+264-layout.reduce((width,item)=>width+item.width,0)-gap*(layout.length-1);
          for(const item of layout){item.draw(left);left+=item.width+gap;}
        }
      }
      for(const [code,entries] of edgeEvents){
        const edge=paths.find(e=>e.code===code),label=edgeLabels.get(code);
        if(!edge||!label)continue;
        markTrailEdge(code);
        const letters=groupEdgeLetters(entries);
        if(letters.length)showEdgeLetters(edge,label,letters);
        const loose=entries.filter(({meta})=>meta.icon!=='letter');
        const center=edge.left+label.offsetWidth/2,y=label.offsetTop+label.offsetHeight+7;
        loose.forEach(({record,meta,piece},i)=>{
          const icon=eventIcon(record,meta.icon,piece,meta.actorLabel);
          icon.classList.add('replay-edge-icon');
          icon.dataset.edgeDock=code;
          place('event:'+record.id+':'+piece,icon,flowById.get(edge.to),center-15+(i-(loose.length-1)/2)*34,y,record.id);
          flow.append(icon);
        });
      }
      // Match the numbered bill chips drawn for this stop, not the whole dataset.
      for(const [key,{group,item}] of billKeyLabels){
        const token=chips.get(key);
        group.hidden=!billInScope(key)||(key==='proposal'?false:key===packageForecast.color?!prediction?.packageRoute:!token||token.hidden||token.dataset.billColor!==key);
        if(key===packageForecast.color)item.dataset.event=prediction?.packageRoute??'lex-hr2913';
      }
      for(const id of clusters.keys())document.getElementById('flow-'+id)?.classList.add('replay-trail');
      orderBillLegend();
      updateBillFilters();
      const active=flowById.get(prediction?.node??records[0]?.processLink.nodes[0]??'draft');
      const forecastDocks=(prediction?.votes??[prediction]).map(marker=>edgeLabels.get(marker?.edge)).filter(Boolean);
      const centerX=forecastDocks.length?forecastDocks.reduce((sum,dock)=>sum+dock.offsetLeft+dock.offsetWidth/2,0)/forecastDocks.length:active.left+128;
      const centerY=forecastDocks.length?forecastDocks.reduce((sum,dock)=>sum+dock.offsetTop+25,0)/forecastDocks.length:active.top+50;
      if(pan&&!fitMode)flowScroll.scrollTo({
        left:Math.max(0,centerX*scale-flowScroll.clientWidth/2),
        top:Math.max(0,centerY*scale-flowScroll.clientHeight/2),
        behavior:'instant'
      });
      for(const token of chips.values())token.classList.remove('replay-static-change');
      lastOrigin=previousMarks;
      animateMarks(lastOrigin);
      previousMarks=currentMarks;
    }
    function nearestStop(){
      const day=Number(slider.value);
      let nearest=selected;
      for(let i=0;i<offsets.length;i++)
        if(Math.abs(day-offsets[i])<Math.abs(day-offsets[nearest]))nearest=i;
      return stops[nearest].prediction?stops.findIndex((stop,i)=>stop.prediction&&offsets[i]===offsets[nearest]):nearest;
    }
    slider.addEventListener('input',()=>{
      const index=nearestStop();
      if(index!==selected)show(index,true,{snap:false});
    });
    slider.addEventListener('change',()=>show(nearestStop(),true));
    slider.addEventListener('keydown',event=>{
      const direction={ArrowLeft:-1,ArrowDown:-1,ArrowRight:1,ArrowUp:1};
      let index;
      if(event.key==='Home')index=0;
      else if(event.key==='End')index=stops.length-1;
      else if(event.key in direction)index=Math.min(stops.length-1,Math.max(0,selected+direction[event.key]));
      else return;
      event.preventDefault();show(index,true);
    });
    prev.addEventListener('click',()=>show(Math.max(0,selected-1),true));
    next.addEventListener('click',()=>show(Math.min(stops.length-1,selected+1),true));
    function findRecord(id){
      if(!id)return -1;
      if(stops[selected].prediction?.id===id||stops[selected].prediction?.votes?.some(vote=>vote.id===id))return selected;
      return stops.findIndex(stop=>stop.records.includes(id)||stop.prediction?.packageRoute===id||stop.prediction?.replayKey===id||stop.prediction?.replayAliases?.includes(id)||stop.prediction?.id===id);
    }
    function focusSlider(){
      slider.focus({preventScroll:true});
      slider.scrollIntoView({block:'start'});
    }
    const requested=new URLSearchParams(location.search).get('replay');
    const first=findRecord(requested);
    replay.hidden=false;
    centerForecastChoice();
    zoom(minimumScale(),true);
    show(first>=0?first:Math.max(0,stops.findIndex(stopInScope)),false,{enforceActs:first>=0});
    if(first>=0&&location.hash==='#replay-scrubber')requestAnimationFrame(focusSlider);
    return {
      hasRecord:id=>findRecord(id)>=0,
      applyActs(acts){
        selectedActs.clear();
        for(const act of acts)selectedActs.add(act);
        const index=stopInScope(stops[selected])?selected:Math.max(0,stops.findIndex(stopInScope));
        reflectActSelection(index===selected&&[...stopActs(stops[index])].some(act=>!selectedActs.has(act))?null:stopRoute(stops[index]));
        show(index,false,{repaint:true,enforceActs:false});
      },
      provisionRoute(id,record){
        if(!data.replayPieces[id])return null;
        const preferred=record?allStops.findIndex(stop=>stop.records.includes(record)||stop.prediction?.id===record):allStops.indexOf(stops[Math.min(selected,historyEnd)]);
        const introduced=allStops.findIndex(stop=>stop.pieceMoves?.[id]?.node);
        if(introduced<0)return null;
        return 'provision-'+provisionStops.indexOf(allStops[Math.max(introduced,preferred)])+'-'+id;
      },
      provision(route){
        const match=/^provision-(\d+)-([\w-]+)$/.exec(route);
        if(!match||!data.replayPieces[match[2]]||!provisionStops[+match[1]])return null;
        const id=match[2];
        let move;
        for(const step of allStops.slice(0,allStops.indexOf(provisionStops[+match[1]])+1)){
          const next=step.pieceMoves?.[id];
          if(next)move={...move,...next,changes:{...move?.changes,...next.changes}};
        }
        return move?{id,move,piece:data.replayPieces[id]}:null;
      },
      jump(id){
        const stop=findRecord(id);
        if(stop<0)return;
        show(stop,true);
        focusSlider();
      }
    };
  }
  const actForm=document.querySelector('#act-filter form');
  const actInputs=[...actForm.querySelectorAll('input')];
  const actApply=actForm.querySelector('button[type="submit"]');
  const chosenActs=()=>actInputs.filter(input=>input.checked).map(input=>input.value);
  const actDetails=actForm.closest('details');
  function syncActPicker(){
    const choice=chosenActs();
    actApply.disabled=!choice.length||choice.every(act=>selectedActs.has(act))&&choice.length===selectedActs.size;
    document.getElementById('act-filter-note').textContent=choice.length?'':'Select at least one act.';
  }
  function reflectActSelection(route,writeURL=true){
    const active=supportedActs.filter(act=>selectedActs.has(act));
    document.getElementById('act-selection').textContent=active.join(' + ');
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
  actForm.addEventListener('change',syncActPicker);
  actForm.addEventListener('submit',event=>{
    event.preventDefault();
    const choice=chosenActs();
    if(!choice.length||actApply.disabled)return;
    actDetails.open=false;
    replayNavigation.applyActs(choice);
  });
  const replayNavigation=setupReplay();

  function association(index){
    const row=data.edges[index];if(!row)return;
    const [from,to,type,name,short]=row;
    inspector.replaceChildren(el('p','CONNECTION BETWEEN RECORDS','eyebrow'),el('h2',short),rich(el('p'),name));
    const list=el('ul');for(const id of [from,to]){
      const item=el('li');item.append(btn(byId.get(id).title,'event',id,'plain'));list.append(item);
    }inspector.append(el('h3','Inspect either record'),list);
  }
  function rich(parent,txt){
    const re=/\[\[([\w-]+)(?:\|([^\]]+))?\]\]/g;
    let m,pos=0;
    while((m=re.exec(txt))){parent.append(document.createTextNode(txt.slice(pos,m.index)));
      const def=data.terms[m[1]];
      parent.append(def?btn(m[2]||def.name,'entity',m[1],'term'):document.createTextNode(m[2]||m[1]));pos=re.lastIndex;}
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
  for(const key of ['hr8800','s4784','s4615','hr2913'])addAliases(key,data.terms[key].name);
  addAliases('hr8800','House version of the FY2027 defense bill','House-passed defense bill','House defense bill');
  addAliases('s4784','Senate defense bill','Senate version of the defense bill');
  addAliases('s4615','separate Senate intelligence bill','separate intelligence bill','Senate intelligence bill');
  for(const n of [219,1217,618,622,106])addAliases('sec'+n,'§'+n,'Section '+n,'Sec. '+n);
  addAliases('sec618','§618?');
  addAliases('sec219-a','§219(a)','Section 219(a)','§219 → (a)');
  addAliases('sec219-a1','§219(a)(1)','Section 219(a)(1)','§219 → (a) → (1)');
  addAliases('amend319','Amendment 319','Amendments 319');
  addAliases('amend320','Amendment 320');
  addAliases('unverified-proposal','unverified draft');
  addAliases('published-draft','published draft');
  addAliases('signed-letter','signed letter');
  addAliases('recorded-vote','recorded vote');
  addAliases('amendment','amendment','amendments','proposed amendment');
  addAliases('substitute','substitute amendment','amendment in the nature of a substitute');
  addAliases('roll278','roll call 278','roll-call vote 278');
  addAliases('article1-sec7','U.S. Constitution, Article I, Section 7','Article I, Section 7','Section 7');
  for(const [level,example] of [['division','A'],['title','II'],['subtitle','B'],['chapter','1'],['subchapter','A'],['part','I'],['subpart','1']]){
    addAliases(level+'-level',level+' '+example);
  }
  addAliases('title-level','Title VI','Title XII','Title unverified');
  addAliases('bill-level','H.R. #','S. #');
  const legislativeTermIds=new Set([...legislativeAliases.values(),...Object.keys(data.replayPieces),'sec618-published',...['act','subsection','paragraph','subparagraph','clause','subclause','section'].map(key=>key+'-level')]);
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
  function showLegislativeTerm(id){
    const d=data.terms[id];
    const billRecords={hr8800:['House-passed version','house-passed'],s4784:['Senate committee version','senate-bill'],s4615:['Senate intelligence committee version','intel-bill']};
    inspector.replaceChildren(el('p','LEGISLATIVE REFERENCE','eyebrow'),el('h2',actNames[id]??d.name),rich(el('p'),d.definition));
    inspector.querySelector('h2').dataset.noEnrichment='';
    if(billRecords[id]){
      const [label,record]=billRecords[id];
      const row=el('p');row.append(btn('Open the '+label,'event','bill-version-'+record,'plain'));inspector.append(row);
    }else if(id==='hr2913'){
      const row=el('p');row.append(btn('Open the documented Dec. 3 Senate filing','event',packageForecast.procedureRecord,'plain'));inspector.append(row);
      const bill=el('p');bill.append(link('Read the original House-passed bill ↗',packageForecast.officialText));inspector.append(bill);
    }
    if(d.url){const source=el('p');source.append(link('Jump to the official source ↗',d.url));inspector.append(source);}
  }
  function showHierarchyReference({id,item}){
    inspector.replaceChildren(el('p','BILL HIERARCHY','eyebrow'),el('h2',item[0]),el('p',item[1]),link('Jump to the source text for this provision ↗',data.terms[id].url));
    inspector.querySelector('h2').dataset.noEnrichment='';
  }
  function showProvision({id,move,piece}){
    inspector.replaceChildren(el('p','PROVISION','eyebrow'),
      el('h2',piece.label+' · '+piece.title),el('p',move.status));
    if(move.notice)inspector.append(el('p',move.notice,'piece-notice'));
    const parts=el('dl',null,'provision-parts');
    for(const [name,description] of piece.parts)parts.append(el('dt',name),el('dd',move.changes[name]??description));
    if(piece.namespaceNote){
      const note=rich(el('p',null,'piece-notice'),piece.namespaceNote);
      if(piece.relatedPiece){
        const related=piece.relatedPiece;
        note.append(document.createTextNode(' '),btn('Compare '+namespaceText(related),'event',replayNavigation.provisionRoute(related,move.record),'term'));
      }
      inspector.append(note);
    }
    inspector.append(parts,link(piece.sourceLabel??'Read the provision ↗',data.terms[id].url));
  }
  function showPackageForecast(id){
    const event=byId.get(id),source=byId.get(packageForecast.procedureRecord);
    inspector.replaceChildren(
      el('p','FORECAST ONLY · NO COMBINED TEXT CONFIRMED','eyebrow'),
      el('h2','CR · '+packageForecast.bill+' · Possible combined package'),
      el('p',event.forecast.caption+' (rough estimate). This is a possible change to the wording under negotiation, not a vote or a transfer to either chamber.'),
      el('h3','NDAA text → CR: what might move'),
      el('p','Agreed defense wording could go into the same bill as a temporary funding extension. This would move wording, not absorb H.R. 8800 or S. 4784 wholesale. Which sections would be included is unknown.'),
      el('p','The Intelligence Authorization Act bill, S. 4615, stays separate unless published text shows an intelligence provision was included.'),
      el('h3','What actually happened'),
      el('p',packageForecast.bill+' already existed as the '+packageForecast.originalTitle+'. On Dec. 3, Senator John Thune filed to limit debate on whether to take it up. That filing did not change the text. “CR” labels the possible funding package, not an official title for the combined text.'),
    );
    const sources=el('ul');
    for(const [label,url] of [['Read the original '+packageForecast.bill,packageForecast.officialText],source.sources[0]]){
      const li=el('li');li.append(link(label+' ↗',url));sources.append(li);
    }
    inspector.append(sources,btn('Open the chamber vote forecast','event',id,'plain'));
  }
  function showJumpInfo(e){
    const nodes=e.processLink?.nodes.map(id=>flowById.get(id))??[];
    const destination=e.date?when(e):e.forecast?'the matching forecast':'the matching stop';
    const explanation='Closes this pane and selects '+destination+' in the replay scrubber above the flowchart.'+
      (nodes.length?' Look for '+(nodes.length===1?'node ':'nodes ')+nodes.map(n=>n.code+' ('+n.title+')').join(', ')+'.':'');
    inspector.replaceChildren(el('p','TIMELINE HELP','eyebrow'),el('h2','Jump to scrubber'),el('p',explanation));
    const url=new URL(location.href);url.searchParams.set('replay',e.id);url.hash='replay-scrubber';
    const jump=link('Jump to scrubber →',url.href);jump.dataset.replayRecord=e.id;
    inspector.append(jump);
  }
  function namespaceText(id){
    const piece=data.replayPieces[id];
    return [...piece.hierarchy.map(([label])=>label),piece.label].join(' / ');
  }
  function requestList(id,selected){
    const {source,requests,crossReferences}=data.letterRequests[id];
    const group=selected?data.replayPieces[selected].billColor:null;
    const pairs=Object.entries(requests);
    const panel=el('section',null,'letter-requests');
    panel.append(el('h3',group?'What the letter asked for in this text':'What the letter asked for'));
    function list(entries,other){
      const rows=el('ul',null,'letter-namespace-list');
      for(const [piece,request] of entries){
        const li=el('li');
        const namespace=btn(namespaceText(piece),'event',other?letterRoute(id,piece):replayNavigation.provisionRoute(piece,id),'term');
        li.append(namespace,el('p',request));
        for(const ref of crossReferences?.[piece]??[]){
          const related=el('p',null,'letter-related');
          related.append(btn(namespaceText(ref.piece),'event',replayNavigation.provisionRoute(ref.piece,id),'term'),document.createTextNode(' · '+ref.note));
          li.append(related);
        }
        rows.append(li);
      }
      return rows;
    }
    panel.append(list(pairs.filter(([id])=>!group||data.replayPieces[id].billColor===group),!group));
    panel.append(el('p','This was a request to exclude the listed language, not a vote or an instruction to move it to another bill.'));
    panel.append(link('Read the request in the signed letter ↗',source));
    if(group){
      const others=pairs.filter(([id])=>data.replayPieces[id].billColor!==group);
      if(others.length)panel.append(el('h3','Other requests in the same letter'),list(others,true));
    }
    return panel;
  }
  function rollCallSummary(vote){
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
      row.append(el('strong',label+' ('+total(key)+'):'),document.createTextNode(breakdown?' '+breakdown:' None'));
      list.append(row);
    }
    box.append(list,link('House Clerk · Roll call no. '+vote.number,vote.source));
    return box;
  }
  function record(e,bill,scope){
    if(!e)return;
    const heading=el('div',null,'record-pane-heading');
    heading.append(el('h2',scope?'Signed letter · '+data.replayPieces[scope.piece].label:bill?bill.label+' · '+bill.version:e.title));
    const nodes=e.processLink?.nodes.map(id=>flowById.get(id))??[];
    if(replayNavigation.hasRecord(e.id)&&nodes.length){
      const numbers=nodes.map(n=>n.code);
      const location=el('span',(numbers.length===1?'Node ':'Nodes ')+numbers.join(', '),'record-node-code');
      location.title=nodes.map(n=>n.code+' · '+n.title).join('; ');
      const actions=el('div',null,'record-pane-actions');
      actions.append(location);heading.append(actions);
    }
    inspector.replaceChildren(el('p',(bill?'BILL VERSION / ':'')+(e.date||e.start?when(e)+'  /  ':'')+e.status,'eyebrow'),heading);
    if(e.rollCall)inspector.append(rollCallSummary(e.rollCall));
    if(data.letterRequests?.[e.id])inspector.append(requestList(e.id,scope?.piece));
    if(e.forecast){const box=el('p',null,'forecast-note');box.append(el('strong',dateLabel(e.forecast)+(e.forecast.condition?' · '+e.forecast.condition:'')+'. '),document.createTextNode(e.forecast.recheck));inspector.append(box);}
    if(e.processLink&&!scope){
      const panel=el('div',null,'process-context');
      panel.append(el('strong',e.processLink.caption),el('p',e.processLink.explanation));
      for(const id of e.processLink.nodes){const n=flowById.get(id);panel.append(btn('Flow '+n.code+': '+n.title,'event','process-'+id,'plain'));}
      inspector.append(panel);
    }
    const role=el('div',null,'attribution');
    for(const [label,val,person] of [['Public actor',e.actor,e.authorEntity],['Draft authorship',e.authorship,null]]){
      const box=el('div');box.append(el('small',label),person?btn(val,'entity',person,'term'):rich(el('strong'),val));role.append(box);
    }inspector.append(role,el('h3',futureIds.has(e.id)?'How to verify it':e.id==='senate-procedure'?'How the vote got scheduled':'How it happened'),rich(el('p'),e.means));
    if(!data.letterRequests?.[e.id])inspector.append(rich(el('p'),e.fact));
    for(const group of e.people??[]){
      const list=el('ul',null,'person-list');
      for(const id of group.ids){
        const p=data.people[id],card=el('li',null,'person-card');
        card.append(btn(personLabel(id),'person',id,'term'));addContact(card,p);list.append(card);
      }
      inspector.append(el('h3',group.label),list);
    }
    inspector.append(el('h3','Why it matters'),rich(el('p'),e.why));
    if(e.terms.length&&!scope){const wrap=el('div',null,'terms');wrap.append(el('span','Explain:'),...e.terms.map(t=>btn(data.terms[t].name,'entity',t,'term')));inspector.append(wrap);}
    const links=el('ul',null,'sources');for(const [name,url] of e.sources){const li=el('li');li.append(link(name,url));links.append(li);}
    inspector.append(el('h3','Check the record'),links);
  }
  function showProcess(n){
    inspector.replaceChildren(el('p','FLOW NODE '+n.code,'eyebrow'),el('h2',n.title),el('p',n.body));
    if(n.id===data.process.current)inspector.append(el('p',data.process.position));
    const dated=all.filter(e=>recordInScope(e)&&e.processLink?.nodes.includes(n.id));
    if(dated.length){
      const ul=el('ul');for(const e of dated){
        const li=el('li');li.append(btn(when(e)+' · '+e.title,'event',e.id,'plain'),el('small',' · '+e.processLink.caption));
        ul.append(li);
      }
      inspector.append(el('h3','Related dated records'),ul);
    }
    for(const e of dated){const a=actionsByAnchor.get(e.id);if(a)inspector.append(btn('📝 '+actionNumber(a)+' · '+a.label,'event',a.details,'plain'));}
    if(n.context)inspector.append(el('p',n.context));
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
    inspector.append(btn('Show node '+n.code+' in the flow ↓','flowJump',n.id,'plain'));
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
    inspector.replaceChildren(el('p','📝 '+actionNumber(a),'eyebrow'),el('h2',a.label),rich(el('p'),a.summary));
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
  function showPerson(id){
    const p=data.people[id];if(!p)return;
    const party={D:'Democratic',R:'Republican',I:'Independent'}[p.party];
    inspector.replaceChildren(el('p','PUBLIC OFFICE PROFILE','eyebrow'),el('h2',personLabel(id)),
      el('p',party+' · '+p.state+(p.district?' · District '+p.district:'')),
      el('h3','Official office contacts'));
    addContact(inspector,p);
    if(p.profile)inspector.append(link('Open full profile →',p.profile+'?from='+encodeURIComponent(path.at(-2)??timeline)));
    const list=el('ul');
    for(const e of all)for(const participation of e.people??[])if(participation.ids.includes(id)){
      const li=el('li');li.append(btn(e.title,'event',e.id,'plain'),document.createTextNode(' · '+participation.label));
      list.append(li);
    }
    if(list.childNodes.length)inspector.append(el('h3','Where they appear in the record'),list);
  }
  let origin=null;
  const timeline='timeline', startHash=location.hash.slice(1);
  const validRoute=id=>id===timeline||(id.startsWith('lex-')&&legislativeTermIds.has(id.slice(4)))||!!hierarchyScope(id)||packageRoutes.has(id)||id===letterInfo||billVersions.has(id)||byId.has(id)||(id.startsWith('process-')&&flowById.has(id.slice(8)))||(id.startsWith('person-')&&!!data.people[id.slice(7)])||(/^edge-\d+$/.test(id)&&!!data.edges[+id.slice(5)])||!!replayNavigation.provision(id)||!!letterScope(id)||(id.startsWith('jump-info-')&&replayNavigation.hasRecord(id.slice(10)));
  const routeName=id=>id.startsWith('lex-')?data.terms[id.slice(4)].name:hierarchyScope(id)?hierarchyScope(id).item[0]:packageRoutes.has(id)?packageForecast.bill+' forecast':id===letterInfo?letterInfoTitle:letterScope(id)?'Signed letter · '+data.replayPieces[letterScope(id).piece].label:id===timeline?'Timeline':billVersions.has(id)?billVersions.get(id).label:id.startsWith('jump-info-')?'Jump to scrubber':id.startsWith('provision-')?replayNavigation.provision(id)?.piece.label:id.startsWith('process-')?'Flow '+flowById.get(id.slice(8)).code:actionsByDetails.has(id)?'Action '+actionNumber(actionsByDetails.get(id)):id.startsWith('person-')?personLabel(id.slice(7)):byId.get(id)?.title??data.edges[+id.slice(5)]?.[4]??'Connection';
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
  const billTerms={'H.R. 8800':'hr8800','S. 4784':'s4784','S. 4615':'s4615','H.R. 2913':'hr2913'};
  const actByBill={hr8800:'ndaa',s4784:'ndaa',s4615:'iaa',hr2913:'ukraine-support'};
  function termCrumb(key,label){
    return {label:label??actNames[key]??data.terms[key].name,route:'lex-'+key};
  }
  function numberedBillCrumbs(key){
    return [termCrumb(actByBill[key]),termCrumb(key)];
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
    if(eventBill)return [...numberedBillCrumbs(eventBill),{label:event.title}];
    const eventAct=event&&eventActScopes[event.id];
    if(eventAct)return [termCrumb(eventAct),{label:event.title}];
    if(id.startsWith('lex-')){
      const key=id.slice(4);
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
    const fallback=packageRoutes.has(id)?'revise':(event?.processLink?.nodes?.length===1?event.processLink.nodes[0]:null);
    const directProvision=replayNavigation.provision(id);
    const node=flowById.get(directProvision?.move.node??bill?.node??processId??fallback);
    stage.hidden=!node;
    stage.textContent=node?'Node '+node.code+' · '+node.title:'';
    const back=inspector.previousElementSibling.querySelector('[data-back]');
    back.disabled=path.length===1;
    back.hidden=id===letterInfo&&path.length===2;
    back.title=path.length>1?'Back to '+routeName(path[path.length-2]):'You’re at the timeline';
  }
  function closeEvidence(){
    path=[timeline];depth=0;save('replaceState');showRoute(false);
  }
  evidenceDialog.addEventListener('cancel',event=>{event.preventDefault();closeEvidence();});
  function showRoute(focus=false){
    const id=path[path.length-1];
    if(id===timeline){
      evidenceDialog.close();inspector.replaceChildren();refreshNavigation();
      for(const b of flow.querySelectorAll('[data-event]'))b.setAttribute('aria-pressed','false');
      return;
    }
    if(id.startsWith('edge-')){
      association(+id.slice(5));
    }else if(id.startsWith('lex-'))showLegislativeTerm(id.slice(4));
    else if(hierarchyScope(id))showHierarchyReference(hierarchyScope(id));
    else if(packageRoutes.has(id))showPackageForecast(packageRoutes.get(id));
    else if(id===letterInfo)inspector.replaceChildren(el('h2',letterInfoTitle),el('p',letterInfoText));
    else if(id.startsWith('person-'))showPerson(id.slice(7));
    else if(id.startsWith('process-'))showProcess(flowById.get(id.slice(8)));
    else if(letterScope(id)){const scope=letterScope(id);record(byId.get(scope.id),null,scope);}
    else if(billVersions.has(id)){const bill=billVersions.get(id);record(byId.get(bill.record),bill);}
    else if(id.startsWith('provision-'))showProvision(replayNavigation.provision(id));
    else if(id.startsWith('jump-info-'))showJumpInfo(byId.get(id.slice(10)));
    else if(actionsByDetails.has(id))showAction(actionsByDetails.get(id));
    else record(byId.get(id)||byId.get('next-text'));
    for(const b of flow.querySelectorAll('[data-event]'))b.setAttribute('aria-pressed',String(b.dataset.event===id));
    const scope=replayNavigation.provision(id)?.id??letterScope(id)?.piece??hierarchyScope(id)?.id;
    if(id!==letterInfo)addLegislativeLinks(inspector,id,scope);
    refreshNavigation();
    if(!evidenceDialog.open)evidenceDialog.showModal();
    if(focus)inspector.focus();
  }
  const save=(kind)=>history[kind]({flockPath:path,flockDepth:depth},'',routeURL(path[path.length-1]));
  function navigate(id){
    if(!validRoute(id))return;
    if(id===path[path.length-1]){showRoute(true);return;}
    path=[...path,id];depth++;save('pushState');showRoute(true);
  }
  function backTo(index){
    if(index<0||index>=path.length-1)return;
    const count=path.length-1-index;
    // Breadcrumbs are app navigation, not a browser Back gesture.
    // Update synchronously so the parent pane and its context always restore.
    path=path.slice(0,index+1);depth=Math.max(0,depth-count);save('replaceState');showRoute(true);
  }
  addEventListener('popstate',ev=>{
    const stack=ev.state?.flockPath;
    if(!Array.isArray(stack)||!stack.length||!stack.every(validRoute))return;
    path=stack;depth=Number(ev.state.flockDepth)||0;showRoute(true);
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
    popup.replaceChildren(close,breadcrumb,el('p','QUICK DEFINITION','eyebrow'),h,el('p',d.definition));
    const href = d.page ? d.page+'?from='+encodeURIComponent(path[path.length-1]) : d.url;
    if(d.person&&data.people[d.person])addContact(popup,data.people[d.person]);
    if(href)popup.append(link(d.page?'Open public profile →':'Open the source ↗',href));
    addLegislativeLinks(popup,path.at(-1));
    if(!popup.open)popup.showModal();
  }
  const comparison=document.getElementById('comparables-list');
  for(const item of data.comparables){const row=el('li');row.append(link(item.year,item.source),document.createTextNode(' · Wording made public '+item.text+' · House vote '+item.house+' · Senate vote '+item.senate));comparison.append(row);}
  function renderDatedRecords(){
    document.getElementById('defense-comparables').hidden=!selectedActs.has('NDAA');
    const records=document.getElementById('records');
    records.replaceChildren();
    for(const e of all.filter(e=>e.timeline!==false&&recordInScope(e))){const li=el('li');li.append(btn(when(e)+' · '+e.title,'event',e.id,'plain'),document.createTextNode(' — '+e.actor+'; '+stripMarkup(e.authorship)));records.append(li);}
  }
  reflectActSelection(null,false);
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
    const b=ev.target.closest('button');if(!b)return;
    if(b.dataset.event){
      if(b.closest('#definition'))b.closest('#definition').close();
      navigate(b.dataset.event);
    }
    if(b.dataset.flowJump)focusFlowItem(document.getElementById('flow-'+b.dataset.flowJump));
    if(b.dataset.person)navigate('person-'+b.dataset.person);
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
  }
  actDetails.addEventListener('keydown',event=>{
    if(event.key!=='Escape'||!actDetails.open)return;
    dismissActPicker();
    actDetails.querySelector('summary').focus();
    event.stopPropagation();
  });
  // Clicking another control still performs that action; just dismiss the open popovers.
  document.addEventListener('click',event=>{
    if(actDetails.open&&!actDetails.contains(event.target))dismissActPicker();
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
