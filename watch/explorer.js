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
    if(e.track==='Iran funding')return true; // Shared context, not part of either act.
    if(futureIds.has(e.id)||['senate-procedure','senate-2913-cloture','funding-cliff','review-window','read-technology'].includes(e.id))return selectedActs.has('NDAA');
    if(e.id==='read-intel')return selectedActs.has('IAA');
    if(data.billColors[e.lane])return billInScope(e.lane);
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
    'senate-6574':'s4784',
    'intel-bill':'s4615','senate-bill':'s4784','house-draft':'hr8800',
    'luna-edits':'hr8800','house-passed':'hr8800','senate-received-house':'hr8800','senate-procedure':'hr2913','senate-2913-cloture':'hr2913'
  };
  const eventActScopes={
    'read-technology':'ndaa','read-intel':'iaa','funding-cliff':'fundinglaw',
    'iran-funding-draft':'iran-funding',
    'iran-draft-added-to-board':'iran-funding',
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
  const flowNodes=data.process.nodes.map(node=>({...node}));
  const flowById=new Map(flowNodes.map(n=>[n.id,n]));
  flowById.set('intel-track',flowById.get('senate')); // Preserve existing links to the former parking node.
  const billVersions=new Map(data.replay.flatMap(stop=>Object.values(stop.chipStatus??{}))
    .filter(version=>!version.textRecord).map(version=>['bill-version-'+version.record,version]));
  const inspector=document.getElementById('inspector'), evidenceDialog=document.getElementById('evidence-dialog');
  const flowScroll=document.getElementById('flow-scroll');
  const stripMarkup=s=>s.replace(/\[\[([\w-]+)(?:\|([^\]]+))?\]\]/g,(_,id,label)=>label??data.terms[id]?.name??id);
  const {width:fullFlowWidth,height:flowHeight}=data.process;
  let flowWidth=fullFlowWidth;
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
  const familyName=p=>p.familyName??(p.name==='Chris Van Hollen'?'Van Hollen':p.name.split(' ').at(-1));
  const personLabel=id=>{const p=data.people[id];return (p.officeRole??(p.district?'Representative':'Senator'))+' '+familyName(p)+' ('+p.party+'–'+p.state+')';};
  const personAliases=new Map();
  const ambiguousSurnames=new Set();
  for(const [id,p] of Object.entries(data.people)){
    // Roster-only identities are linked explicitly; avoid ambiguous surname auto-links in narrative copy.
    if(id.startsWith('bio-'))continue;
    const last=familyName(p);
    if(personAliases.has(last))ambiguousSurnames.add(last);
    personAliases.set(last,id);
    personAliases.set(p.name,id);
    personAliases.set((p.district?'Representative ':'Senator ')+last,id);
    personAliases.set(last+' ('+p.party+'–'+p.state+')',id);
  }
  for(const last of ambiguousSurnames)personAliases.delete(last);
  const personNamePattern=new RegExp('(?<![\\p{L}])(?:(?:Senators?|Representatives?|Sen\\.|Rep\\.) )?('+[...personAliases.keys()]
    .filter(label=>!label.startsWith('Senator ')&&!label.startsWith('Representative ')&&!label.includes(' ('))
    .sort((a,b)=>b.length-a.length).join('|')+'|'+[...ambiguousSurnames].join('|')+')(?: \\(([DRI])[-–]([A-Z]{2})\\))?(?![\\p{L}])','gu');
  function addPersonLinks(root,self=null){
    for(const button of root.querySelectorAll('button[data-entity]')){
      const id=data.terms[button.dataset.entity]?.person;
      if(!id||!data.people[id])continue;
      delete button.dataset.entity;button.dataset.person=id;button.textContent=personLabel(id);
    }
    const walker=document.createTreeWalker(root,NodeFilter.SHOW_TEXT),nodes=[];
    while(walker.nextNode()){
      const n=walker.currentNode;
      if(!n.parentElement.closest('a,button,script,style,[data-no-enrichment]'))nodes.push(n);
    }
    for(const n of nodes){
      const frag=document.createDocumentFragment();let offset=0;
      for(const m of n.data.matchAll(personNamePattern)){
        const id=personAliases.get(m[2]?m[1]+' ('+m[2]+'–'+m[3]+')':'')??
          personAliases.get((m[0].startsWith('Rep')?'Representative ':m[0].startsWith('Sen')?'Senator ':'')+m[1])??personAliases.get(m[1]);
        if(!id)continue;
        frag.append(n.data.slice(offset,m.index),id===self?document.createTextNode(personLabel(id)):btn(personLabel(id),'person',id,'term'));
        offset=m.index+m[0].length;
      }
      if(offset){frag.append(n.data.slice(offset));n.replaceWith(frag);}
    }
  }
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
  for(const {from_,to,label,bidirectional} of paths)pathText.append(el('li',flowById.get(from_).title+(bidirectional?' ↔ ':' → ')+flowById.get(to).title+': '+label));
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
        const replayWidth=(edge.code==='2S.3'?260:0);
        const hasForecastDock=edge.code==='4H.3'||edge.code==='4S.3';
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
  const desktopPanning=matchMedia('(min-width:761px)');
  function panningRoom(){
    if(fitMode||!desktopPanning.matches)return [0,0];
    const heightCap=parseFloat(getComputedStyle(flowScroll).maxHeight)||Math.min(innerHeight*.64,650);
    return [Math.ceil(flowScroll.clientWidth/2)+2,Math.ceil(heightCap/2)+2];
  }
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
    const before={x:(flowScroll.scrollLeft+anchorX-boardPadX)/scale,y:(flowScroll.scrollTop+anchorY-boardPadY)/scale};
    const min=minimumScale();
    scale=Math.max(min,Math.min(value,1.6));fitMode=isFit||scale===min;
    flow.style.transform='scale('+scale+')';
    // Keep the markers prominent in an overview, but let the bill text lead when zoomed in.
    const watchSize=Math.max(21,Math.min(26,24*Math.sqrt(.35/scale)));
    flow.style.setProperty('--board-watch-size',(watchSize/scale)+'px');
    [boardPadX,boardPadY]=panningRoom();
    flow.style.left=boardPadX+'px';
    flow.style.top=boardPadY+'px';
    boardSpace.classList.toggle('board-padded',boardPadX>0);
    boardSpace.style.width=(flowWidth*scale+2*boardPadX)+'px';
    boardSpace.style.height=(flowHeight*scale+2*boardPadY)+'px';
    scaleText.textContent=Math.round(scale*100)+'%';
    minus.disabled=scale<=min;plus.disabled=scale>=1.6;
    fit.setAttribute('aria-pressed',String(fitMode));
    flowScroll.scrollLeft=fitMode?0:before.x*scale+boardPadX-anchorX;
    flowScroll.scrollTop=fitMode?0:before.y*scale+boardPadY-anchorY;
  }
  minus.addEventListener('click',()=>{zoom(scale/1.3,false);if(fitMode)setPan(false);});
  plus.addEventListener('click',()=>zoom(scale*1.3,false));
  fit.addEventListener('click',()=>{setPan(false);zoom(minimumScale(),true);});
  new ResizeObserver(()=>{
    if(!flowScroll.clientWidth)return;
    if(fitMode){zoom(minimumScale(),true);return;}
    const [x,y]=panningRoom();
    if(x!==boardPadX||y!==boardPadY)zoom(scale,false);
  }).observe(flowScroll);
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

  const forecastDays=14;
  // Keep older event gaps compact; from Today onward, every calendar day
  // gets the same width, whether it has an event or not.
  function timelineScale(today,available,dateRow,weekRow){
    const gap=(a,b)=>(a.width+b.width)/2+8;
    const history=dateRow.filter(item=>item.day<today);
    const upcoming=dateRow.filter(item=>item.day>today);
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
    const split=pastPixels.at(-1);
    const endDay=Math.max(forecastDays,(upcoming.at(-1)?.day??today)-today);
    const width=Math.max(available,Math.ceil(split+endDay*dayWidth),1);
    dayWidth=(width-split)/endDay;
    const position=day=>{
      if(day>=today)return (split+(day-today)*dayWidth)/width;
      for(let i=1;i<past.length;i++){
        if(day<=past[i].day){
          const t=Math.max(0,(day-past[i-1].day)/(past[i].day-past[i-1].day));
          return (pastPixels[i-1]+t*(pastPixels[i]-pastPixels[i-1]))/width;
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
      {date:byId.get('senate-2913-cloture').date,label:'Vote on limiting debate before taking up H.R. 2913',
        id:'senate-2913-cloture',node:'senate',scheduled:true},
      {date:houseForecast.start,label:'Funding extension only',id:'next-house',node:'senate',
        packageRoute:'package-forecast-funding',menuLabel:'Funding only'},
      {date:houseForecast.start,label:'Funding extension + defense bill',id:'next-senate',node:'senate',
        packageRoute:'package-forecast-house',replayAliases:['package-forecast-senate'],menuLabel:'Funding + defense bill'},
      ...standaloneStops
    ];
    const scheduledDates=new Set(projectedStops.filter(stop=>stop.scheduled).map(stop=>stop.date));
    const allStops=[{label:'Start of the replay',records:[]},...data.replay,
      ...projectedStops.map(prediction=>({label:prediction.label,records:[],prediction}))];
    // Newly researched stops keep chronological order without changing existing provision links.
    const provisionStops=[...allStops.filter(stop=>!stop.addedAfterLegacyRoutes),...allStops.filter(stop=>stop.addedAfterLegacyRoutes)];
    // Keep index zero reserved for old provision links, but never make it a visible stop.
    const stops=allStops.slice(1);
    const historyEnd=data.replay.length-1;
    const todayIndex=stops.length;
    const todayStop={today:true,label:'Today’s board',records:[]};
    stops.push(todayStop);
    const evidenceOrder=new Map(data.replay.flatMap(stop=>stop.records).map((id,index)=>[id,index]));
    const stopActs=stop=>new Set(stop.today?[...selectedActs]:stop.prediction?['NDAA']:stop.records.flatMap(id=>{
      const event=byId.get(id);
      if(event.track==='Iran funding')return [...selectedActs]; // Preserve the Act selection.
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
    const easternDay=new Intl.DateTimeFormat('en-CA',{timeZone:'America/New_York',year:'numeric',month:'2-digit',day:'2-digit'});
    const realToday=()=>{
      const parts=Object.fromEntries(easternDay.formatToParts(new Date()).map(({type,value})=>[type,value]));
      return parts.year+'-'+parts.month+'-'+parts.day;
    };
    todayStop.date=realToday();
    const eventDate=stop=>stop.date??stop.prediction?.date??(stop.records.length?byId.get(stop.records[0]).date:null);
    const offsets=stops.map(stop=>eventDate(stop)?time(eventDate(stop))-start:0);
    let scaleDays;
    const todayButton=document.getElementById('replay-today');
    const todayMark=document.getElementById('replay-today-mark');
    const scaleMark=document.getElementById('replay-scale-break');
    const futureDots=document.getElementById('replay-future-dots');
    const scheduledBars=document.getElementById('replay-scheduled-bars');
    const mobileDate=document.getElementById('replay-mobile-date');
    const weekStrip=document.getElementById('replay-weekdays');
    const shortWeekdays=['Sun','Mon','Tue','Wed','Thu','Fri','Sat'];
    const weekdays=Array.from({length:forecastDays+1},()=>el('span',null,'replay-weekday-key'));
    weekStrip.append(...weekdays);
    const orderedStops=()=>stops.map((_,index)=>index).sort((a,b)=>offsets[a]-offsets[b]||
      Number(!!stops[a].prediction)-Number(!!stops[b].prediction)||a-b);
    const sameAsPreviousForecast=new Set();
    let previousForecast;
    for(const index of orderedStops()){
      const prediction=stops[index].prediction;
      if(!prediction||prediction.scheduled)continue;
      // Compare what the board will show, not the date or the option's wording.
      const signature=JSON.stringify(prediction.votes?
        ['votes',prediction.votes.map(({id,node,edge})=>[id,node,edge].join(':')).sort()]:
        ['forecast',prediction.id,prediction.node,prediction.edge,prediction.icon,prediction.packageRoute]);
      if(signature===previousForecast)sameAsPreviousForecast.add(index);
      previousForecast=signature;
    }
    const repeatedForecastNote=index=>sameAsPreviousForecast.has(index)?' - Same events as previous forecast':'';
    const sliderPosition=index=>String(scaleDays.position(offsets[index])*10000);
    const timelineViewport=document.getElementById('replay-timeline-scroll');
    const timelineRail=document.getElementById('replay-timeline-inner');
    const scrollHint=document.getElementById('replay-scroll-hint');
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
    function layoutTicks(){
      if(!timelineViewport.clientWidth&&scaleDays)return;
      const dateRow=measureDateRow([...tickButtons,...scheduledMarks,...forecastMarks]);
      const weekRow=measureDateRow(weekdays.map((label,i)=>[offsets[todayIndex]+i,label]));
      const rows=[dateRow,weekRow];
      const gutter=Math.max(8,Math.ceil(Math.max(...rows.flat().map(item=>item.width))/2)+4);
      const day=offsets[todayIndex];
      scaleDays=timelineScale(day,Math.max(1,timelineViewport.clientWidth-2*gutter),dateRow,weekRow);
      timelineRail.style.width=(scaleDays.width+2*gutter)+'px';
      timelineRail.style.setProperty('--rail-gutter',(gutter-8)+'px');
      scrollHint.hidden=timelineRail.offsetWidth<=timelineViewport.clientWidth+1;
      const eventDays=new Set(dateRow.map(item=>item.day));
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
      const pastEnd=offsets[historyEnd];
      const end=Math.max(...offsets,day+forecastDays);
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
      for(const [date] of scheduledMarks){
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
      slider.parentElement.style.setProperty('--history-stop',position(offsets[historyEnd]));
      todayMark.style.left=position(offsets[todayIndex]);
      const lastBeforeToday=dateRow.filter(item=>item.day<day).at(-1);
      scaleMark.hidden=!lastBeforeToday;
      if(lastBeforeToday){
        // Keep the break between visible ticks, not under the Today thumb.
        scaleMark.style.left=(50*(scaleDays.position(lastBeforeToday.day)+scaleDays.position(day)))+'%';
      }
    }
    function buildJumpDates(index){
      // Both menus use the same stops: future above Today, then past, newest first.
      const dateLabel=new Intl.DateTimeFormat('en-US',{weekday:'short',month:'short',day:'numeric',timeZone:'UTC'});
      const order=orderedStops().sort((a,b)=>offsets[b]-offsets[a]||
        Number(!stops[a].today)-Number(!stops[b].today));
      function jumpOption(i){
        const stop=stops[i],date=eventDate(stop),prediction=stop.prediction;
        const forecast=prediction&&!prediction.scheduled;
        const day=dateLabel.format(new Date(date+'T00:00:00Z'));
        const schedule=prediction?.scheduled?byId.get(prediction.id)?.schedule:null;
        const scheduledLabel=schedule?schedule.seriesStartEastern+' series start, '+schedule.eventAfterStart+' follows':prediction?.label;
        const same=forecast?sameDay.get(offsets[i]):null;
        const scenario=same?.length>1?' (scenario '+(same.indexOf(i)+1)+' of '+same.length+')':'';
        const event=stop.records.length?byId.get(stop.records[0]):null;
        const label=stop.today?'Today (ET) · '+pretty(date):prediction?.scheduled?day+' - Scheduled: '+scheduledLabel:
          forecast?day+scenario+' - Forecast: '+(prediction.menuLabel??prediction.label)+repeatedForecastNote(i):
          day+' · '+historyChoiceLabel(stop)+(event?.timeEastern?' · '+event.timeEastern+' ET':'');
        const option=el('option',label);
        option.value=String(i);
        option.dataset.kind=stop.today?'today':scheduledDates.has(date)?'scheduled':forecast?'forecast':'recorded';
        return option;
      }
      for(const menu of [choose,mobileDate])menu.replaceChildren(...order.map(jumpOption));
      syncJumpDate(index);
    }
    function syncJumpDate(index){
      for(const menu of [choose,mobileDate]){
        menu.value=String(index);
        menu.dataset.kind=menu.selectedOptions[0]?.dataset.kind??'recorded';
        menu.title=menu.selectedOptions[0]?.textContent??'';
      }
    }
    function historyChoiceLabel(stop){
      const key=stop.records[0];
      return key==='luna-edits'?'Luna’s amendments 319 and 320':
        key==='house-passed'?'House passes H.R. 8800 · Roll call 278':stop.label;
    }
    function updateScale(){
      const todayWeekday=shortWeekdays[new Date(todayStop.date+'T00:00:00Z').getUTCDay()];
      todayButton.textContent='Today · '+todayWeekday+', '+pretty(todayStop.date);
      todayButton.title='Jump to today, Eastern time';
      for(const [i,label] of weekdays.entries()){
        const date=new Date((start+offsets[todayIndex]+i)*86400000);
        label.textContent=shortWeekdays[date.getUTCDay()];
        label.title=dates.format(date)+(i===0?' · Today':'');
      }
      layoutTicks();
    }
    function revealTimelineDate(index){
      if(scrollHint.hidden)return;
      const location=parseFloat(timelineRail.style.getPropertyValue('--rail-gutter'))+8+
        scaleDays.position(offsets[index])*scaleDays.width;
      const visibleWidth=timelineViewport.clientWidth;
      const forecastSpan=(1-scaleDays.position(offsets[todayIndex]))*scaleDays.width;
      // When the viewport can fit the full forecast, show its right end from Today
      // instead of spending the default viewport on older history.
      if(offsets[index]>=offsets[todayIndex]&&forecastSpan+76<=visibleWidth){
        timelineViewport.scrollLeft=timelineViewport.scrollWidth-visibleWidth;
        return;
      }
      if(location<timelineViewport.scrollLeft+36||location>timelineViewport.scrollLeft+visibleWidth-36)
        timelineViewport.scrollLeft=location-(index===todayIndex?36:visibleWidth*.66);
    }
    const tickButtons=new Map(),forecastMarks=new Map(),scheduledMarks=new Map(),sameDay=new Map(),historyByDay=new Map();
    const dayPicker=document.getElementById('replay-day-choice'),daySelect=document.getElementById('replay-day-select');
    const dayLabel=document.getElementById('replay-day-label');
    for(let i=0;i<=historyEnd;i++){
      const day=offsets[i];
      if(!historyByDay.has(day))historyByDay.set(day,[]);
      historyByDay.get(day).push(i);
    }
    daySelect.addEventListener('change',()=>show(Number(daySelect.value),true));
    mobileDate.addEventListener('change',()=>show(Number(mobileDate.value),true));
    for(let i=historyEnd+1;i<todayIndex;i++){
      if(stops[i].prediction.scheduled)continue;
      const day=offsets[i];
      if(!sameDay.has(day))sameDay.set(day,[]);
      sameDay.get(day).push(i);
    }
    for(let i=0;i<todayIndex;i++){
      const day=offsets[i],date=eventDate(stops[i]),forecast=stops[i].prediction;
      if(forecast?.scheduled){
        const tick=el('button',null,'replay-tick replay-scheduled-tick');
        tick.type='button';
        tick.append(el('span',pretty(date),'replay-tick-label'));
        tick.setAttribute('aria-label','Scheduled for '+pretty(date)+': Senate procedural vote on H.R. 2913');
        tick.title='Scheduled Senate procedural vote; no result yet'+
          (sameDay.has(day)?' · Forecasts for this date are in the dropdown':'');
        tick.addEventListener('click',()=>show(i,true));
        scheduledMarks.set(day,tick);tickRow.append(tick);
      }else if(forecast){
        const same=sameDay.get(day);
        const weekday=shortWeekdays[new Date(date+'T00:00:00Z').getUTCDay()];
        if(!scheduledDates.has(date)&&!forecastMarks.has(day)){
          const dot=el('button',null,'replay-tick replay-forecast-tick');
          dot.type='button';
          dot.append(el('span',pretty(date),'replay-tick-label'));
          dot.setAttribute('aria-label','Forecast for '+weekday+', '+dates.format(new Date(date+'T00:00:00Z'))+' Eastern'+(same.length>1?', '+same.length+' scenarios':''));
          dot.title=pretty(date)+' · '+(same.length>1?same.length+' forecast scenarios':'Forecast');
          dot.addEventListener('click',()=>show(same.includes(selected)?selected:same[0],true));
          forecastMarks.set(day,dot);tickRow.append(dot);
        }
      }else if(!tickButtons.has(day)){
        const tick=el('button',null,'replay-tick');
        tick.append(el('span',pretty(date),'replay-tick-label'));
        tick.type='button';
        const dayStops=historyByDay.get(day);
        const count=dayStops.length;
        if(stops[i].records.some(id=>id==='iran-draft-added-to-board')){
          tick.classList.add('replay-board-update');
          tick.title='Board update: Iran funding proposal added to staging';
        }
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
    updateScale();
    const rail=slider.parentElement.querySelector('.replay-rail'),historyLine=rail.firstElementChild;
    function centerForecastChoice(){
      if(!rail.clientWidth)return;
      const head=choice.parentElement,style=getComputedStyle(head);
      const start=head.getBoundingClientRect().left+parseFloat(style.paddingLeft);
      const width=head.clientWidth-parseFloat(style.paddingLeft);
      const target=(historyLine.getBoundingClientRect().right+rail.getBoundingClientRect().right)/2-start;
      // Center the dropdown itself under the forecast rail, excluding arrows and label.
      const picker=choose.parentElement;
      const left=picker.hidden?width-choice.offsetWidth:target-choose.offsetLeft-choose.offsetWidth/2;
      const groupWidth=choice.offsetWidth+(dayPicker.hidden?0:dayPicker.offsetWidth+10);
      const inset=Math.max(0,Math.min(width-groupWidth,width-choice.offsetWidth-left));
      head.style.setProperty('--forecast-inset',inset+'px');
    }
    const forecastSize=new ResizeObserver(centerForecastChoice);
    new ResizeObserver(()=>{
      layoutTicks();
      slider.value=sliderPosition(selected);
      revealTimelineDate(selected);
      centerForecastChoice();
    }).observe(timelineViewport);
    timelineViewport.addEventListener('scroll',centerForecastChoice,{passive:true});
    forecastSize.observe(rail);forecastSize.observe(choice);forecastSize.observe(dayPicker);
    choose.addEventListener('change',()=>{
      if(choose.value)show(Number(choose.value),true);
      else show(todayIndex,true);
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
    const iconNames={draft:'Published text',amendment:'Amendment/Proposal',letter:'Signed letter',vote:'Recorded vote'};
    const proposalLabel='Intelligence bill · exact draft not identified';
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
    badgeScroll.setAttribute('aria-label','Bill badges');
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
      fogButton.dataset.fogState=hidden?'hidden':'visible';
      fogText.textContent=hidden?'Show fog':'Hide fog';
    });
    const [filterAll,filterAllText]=legendToggle('Uncheck all','Uncheck all');
    const billFilterToggle=el('button','Bill filters','board-badge-toggle');
    billFilterToggle.type='button';
    billFilterToggle.setAttribute('aria-expanded','false');
    billFilterToggle.setAttribute('aria-controls','board-bill-filter-panel');
    const billFilterPanel=el('div',null,'board-badge-panel');
    billFilterPanel.id='board-bill-filter-panel';
    billFilterPanel.append(filterAll,badgeScroll);
    billLegend.append(fogButton,billFilterToggle,billFilterPanel);
    function updateBillFilters(){
      const available=[...billKeyLabels].filter(([,entry])=>!entry.group.hidden);
      for(const [key,{check}] of billKeyLabels)check.checked=!hiddenBillKeys.has(key);
      for(const mark of flow.querySelectorAll('[data-bill-color]'))mark.classList.toggle('bill-filtered',hiddenBillKeys.has(mark.dataset.billColor));
      filterAll.hidden=!available.length;
      const allVisible=available.every(([key])=>!hiddenBillKeys.has(key));
      filterAllText.textContent=allVisible?'Uncheck all':'Check all';
      filterAll.setAttribute('aria-label',allVisible?'Uncheck all bill badges':'Check all bill badges');
      if(dayHighlight?.classList.contains('bill-filtered'))cancelDayFocus();
      syncDayEntities();
    }
    filterAll.addEventListener('click',()=>{
      const visibleKeys=[...billKeyLabels].filter(([,entry])=>!entry.group.hidden).map(([key])=>key);
      const shouldHide=visibleKeys.every(key=>!hiddenBillKeys.has(key));
      for(const key of visibleKeys)shouldHide?hiddenBillKeys.add(key):hiddenBillKeys.delete(key);
      updateBillFilters();
    });
    const dayEntitySummary=document.getElementById('replay-day-entity');
    const dayEntityPicker=dayEntitySummary.parentElement;
    const dayEntityList=document.getElementById('replay-day-entity-list');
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
      const citedOnly=entry.id==='piece:sec618'&&!record;
      const multi=record?.id==='senate-6574'||citedOnly||record?.id==='iran-funding-draft'||record?.id==='removal-letter';
      const credit=record?.id==='iran-funding-draft'?'duckworth':
        citedOnly||record?.id==='removal-letter'?'vanhollen':record?.authorEntity;
      const kinds={
        'senate-6574':['submitted','S.Amdt. 6574 to the Senate defense bill (S. 4784), including §618 on U.S.–Israel intelligence sharing',0],
        'iran-funding-draft':['proposed','a draft amendment to cut off Iran war funding',0],
        'intel-bill':['reported','the Senate intelligence bill (S. 4615), including its intelligence-sharing provision',0],
        'senate-bill':['reported','the Senate defense bill (S. 4784)',0],
        'house-draft':['reported','the House defense bill (H.R. 8800)',0],
        'luna-edits':['sponsored','two amendments to the House defense bill',1],
        'house-passed':['passed','the House defense bill',1],
        'senate-received-house':['recorded','delivery of the House-passed defense bill to the Senate',0],
        'removal-letter':['sent','a letter asking leaders to remove three provisions',1],
        'senate-procedure':['filed','a motion on temporary funding',0],
        'iran-draft-added-to-board':['added','the Iran war funding draft amendment to the board']
      };
      let actor=record?.actor??null,verb='documented',output=entry.headline.trim(),sourceIndex,tail='',datePrefix='';
      if(kinds[record?.id])[verb,output,sourceIndex]=kinds[record.id];
      if(record?.id==='senate-received-house')actor='Congressional Record';
      if(citedOnly){verb='sent';output='a letter asking Congress to leave U.S.–Israel intelligence-sharing rules from a draft of the 2027 intelligence bill out of the final defense bill (NDAA: H.R. 8800 and S. 4784)';tail=' The letter does not name the draft.';}
      if(record?.id==='senate-6574')tail=' Adoption not verified.';
      if(entry.id.startsWith('train-event:removal-letter:')){
        output=entry.id.includes(':sec219:')?
          'a letter asking lawmakers to leave the House defense technology provision (H.R. 8800, §219) out of the final defense bill':
          'a letter asking lawmakers to leave the Senate defense technology provision (S. 4784, §1217) out of the final defense bill';
      }
      const upcoming=entry.status==='Scheduled'||entry.status==='Forecast';
      if(entry.status==='Scheduled'){
        actor='U.S. Senate';verb='scheduled';output='a procedural vote on whether to move forward with the Ukraine Support Act (H.R. 2913)';datePrefix='for ';tail=' This is not a vote to pass the bill.';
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
      const sourceRecord=entry.status==='Scheduled'?byId.get('senate-2913-cloture'):record;
      const documentUrl=citedOnly||record?.id==='removal-letter'?data.terms.sec618.url:
        entry.status==='Scheduled'?sourceRecord?.sources?.[0]?.[1]:
        sourceIndex===undefined?null:sourceRecord?.sources?.[sourceIndex]?.[1];
      const headlineLink=documentUrl?link(output,documentUrl):document.createTextNode(output);
      if(documentUrl)headlineLink.className='board-day-source';
      summary.append(' '+verb+' ',headlineLink);
      const date=el('time',null,'board-day-absolute');
      if(entry.date){
        const [year]=entry.date.split('-');
        date.dateTime=entry.date;
        date.textContent=boardAbsoluteDate(entry.date,realToday());
        date.title=pretty(entry.date)+', '+year+' Eastern';
      }else date.textContent='(date not verified)';
      if(upcoming){
        summary.append(' '+datePrefix,date,'.',tail);
      }else{
        summary.append(/[.!?]$/.test(output)?'':'.',tail,' ',date);
      }
      if(entry.status==='Scheduled'){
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
    }
    function syncDayEntities(){
      dayEntities.clear();
      const entries=[];
      const trainEvents=new Set([...currentMarks.values()].map(mark=>mark.element.dataset.trainEvent).filter(Boolean));
      for(const [id,mark] of currentMarks){
        const element=mark.element,key=element.dataset.billColor;
        element.classList.remove('board-on-selected-date');
        if(element.hidden||hiddenBillKeys.has(key))continue;
        const bill=data.billColors[key],isForecast=element.classList.contains('replay-forecast-piece');
        const group=bill?bill.act+' › '+bill.label:key===packageForecast.color?
          packageForecast.bill+' › '+packageForecast.originalTitle:key==='proposal'?
          'IAA › Unverified bill or draft':isForecast?'Forecast › No bill number confirmed':'No bill attached';
        const section=element.dataset.piece??(id.startsWith('event:')?id.split(':')[2]:null);
        const part=data.replayPieces[section];
        const record=byId.get(mark.state);
        const title=isForecast?(element.textContent.trim()&&key!==packageForecast.color?
          element.textContent.trim():key===packageForecast.color?
          (element.classList.contains('replay-package-scheduled')?'Scheduled procedural vote':'Possible funding package'):element.title):
          id.startsWith('bill:')?'Bill · '+(positions.get(key)?.version??''):
          id.startsWith('piece:')?part.label+' · '+part.title:
          (part?part.label+' › ':'')+(record?.boardMarker?.label??record?.title??element.title);
        const date=isForecast?dayPickerDate:dayMarkerDates.get(id)??record?.date??'';
        if(!title)continue;
        const status=isForecast?(element.classList.contains('replay-package-scheduled')?'Scheduled':'Forecast'):
          date===dayPickerDate?'New this day':'Carried over';
        element.classList.toggle('board-on-selected-date',status==='New this day');
        // The edge keeps showing the action in context. The dropdown uses its train copy.
        if(element.dataset.edgeDock&&trainEvents.has(id))continue;
        const headline=status==='Scheduled'?(byId.get('senate-2913-cloture')?.title??title):
          status==='Forecast'?title:(record?.title??(id.startsWith('piece:')?part?.title:null)??title);
        entries.push({id,mark,title,status,group,date,headline:stripMarkup(headline),record});
      }
      dayEntityList.replaceChildren();
      if(!entries.length)dayEntityList.append(el('small','No badges visible on this date.'));
      // Read the board row by row, left to right, regardless of date or bill color.
      entries.sort((a,b)=>a.mark.y-b.mark.y||a.mark.x-b.mark.x);
      const rows=[];
      for(const entry of entries){
        if(!rows.length||entry.mark.y-rows.at(-1)[0].mark.y>16)rows.push([]);
        rows.at(-1).push(entry);
      }
      function finishTrain(line,items){
        if(!line||!items.length)return;
        const dated=items.filter(({entry})=>(entry.record||entry.id==='piece:sec618')&&entry.status!=='Scheduled'&&entry.status!=='Forecast');
        const newest=items.find(({entry})=>entry.status==='Scheduled')??dated.sort((a,b)=>b.entry.date.localeCompare(a.entry.date)||
          (evidenceOrder.get(b.entry.record?.id)??-1)-(evidenceOrder.get(a.entry.record?.id)??-1)||
          b.entry.mark.x-a.entry.mark.x)[0];
        if(newest){
          newest.badge.dataset.headlineTarget='true';
          newest.badge.setAttribute('aria-label',newest.badge.getAttribute('aria-label')+' · Headline badge');
        }
        appendDayHeadline(line,(newest??items.at(-1)).entry);
      }
      for(const row of rows){
        let line=null,badges=null,previous=null,items=[];
        for(const entry of row.sort((a,b)=>a.mark.x-b.mark.x)){
          const gap=previous?entry.mark.x-previous.mark.x-previous.mark.element.offsetWidth:Infinity;
          // Preserve board trains as lines instead of running unrelated rows together.
          if(!line||gap>36){
            finishTrain(line,items);
            items=[];
            line=el('div',null,'board-day-chain-row');
            badges=el('div',null,'board-day-chain-badges');
            line.append(badges);
            line.setAttribute('role','group');
            line.setAttribute('aria-label',entry.group);
            dayEntityList.append(line);
          }
          previous=entry;
          const badge=el('button',null,'board-day-badge');
          badge.type='button';
          badge.dataset.entity=entry.id;
          badge.dataset.appearance=entry.status==='New this day'?'new':entry.status==='Carried over'?'earlier':entry.status.toLowerCase();
          badge.setAttribute('aria-label',entry.group+' · '+entry.title+' · '+entry.status);
          badge.setAttribute('aria-controls','flow-scroll');
          badge.title=data.replayPieces[entry.mark.element.dataset.piece]?.watchReason??entry.title;
          // Use the original board badge's children, colors, and classes. The wrapper only jumps.
          const source=entry.mark.element;
          const face=el('span',null,source.className);
          face.classList.remove('replay-in-flight','replay-static-change','board-day-highlight','board-on-selected-date');
          face.classList.add('board-day-face');
          for(const key of ['billColor','edgeDock','packageNode'])
            if(source.dataset[key])face.dataset[key]=source.dataset[key];
          face.setAttribute('aria-hidden','true');
          face.append(...[...source.childNodes].map(node=>node.cloneNode(true)));
          badge.append(face);
          badges.append(badge);
          items.push({badge,entry});
          dayEntities.set(entry.id,entry);
        }
        finishTrain(line,items);
      }
      refreshDayRecency();
    }
    dayEntityList.addEventListener('click',event=>{
      const entry=dayEntities.get(event.target.closest('button')?.dataset.entity);
      if(!entry)return;
      cancelDayFocus();
      setBoardPanel(null);
      dayEntitySummary.focus({preventScroll:true});
      const {mark,title}=entry;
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
    });
    for(const control of [minus,plus,fit])control.addEventListener('click',cancelDayFocus);
    flowScroll.addEventListener('pointerdown',cancelDayFocus);
    flowScroll.addEventListener('wheel',cancelDayFocus,{passive:true});
    function addWatchFlag(badge){
      const flag=el('span','👀','bill-watch-flag');
      flag.setAttribute('aria-hidden','true');
      badge.append(flag);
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
      const item=color(btn(null,'event','lex-'+termByColor[key],'board-key-label'+(projected?' board-key-projected':'')),key);
      item.append(el('small',act,'board-key-act'),el('span',label));
      item.title=captions[act]?captions[act]+': '+caption:caption;
      item.setAttribute('aria-haspopup','dialog');
      group.append(check,item);
      group.hidden=true;badgeScroll.append(group);billKeyLabels.set(key,{group,item,check});
    }
    // Move the actual controls so keyboard order matches the narrow visual layout.
    const narrowBoard=matchMedia('(max-width:760px)');
    const tools=document.querySelector('.board-tools');
    const zoomTools=tools.querySelector('.board-zoom');
    const mobileEvents=el('div',null,'board-mobile-events');
    const strip=tools.parentElement;
    const actControl=document.getElementById('act-filter');
    const actHome=actControl.parentElement;
    const replayClock=actHome.querySelector('.replay-clock');
    const dateArrows=choice.querySelector('.replay-arrows');
    const wheelZoom=document.getElementById('board-wheel-zoom');
    const controls=[[billFilterToggle,billFilterPanel],[dayEntitySummary,dayEntityList]];
    function setBoardPanel(open){
      for(const [toggle,panel] of controls){
        toggle.setAttribute('aria-expanded',String(toggle===open));
        panel.hidden=toggle!==open;
      }
    }
    for(const [toggle] of controls)toggle.addEventListener('click',()=>
      setBoardPanel(toggle.getAttribute('aria-expanded')==='true'?null:toggle));
    strip.addEventListener('keydown',event=>{
      const active=controls.find(([toggle])=>toggle.getAttribute('aria-expanded')==='true')?.[0];
      if(event.key!=='Escape'||!active)return;
      setBoardPanel(null);
      active.focus();
    });
    document.addEventListener('click',event=>{
      if(narrowBoard.matches)return;
      const open=controls.find(([toggle])=>toggle.getAttribute('aria-expanded')==='true');
      if(open&&!controls.some(([toggle,panel])=>toggle.contains(event.target)||panel.contains(event.target)))setBoardPanel(null);
    });
    tools.after(mobileEvents);
    const arrangeBoardControls=()=>{
      if(narrowBoard.matches){
        strip.prepend(hierarchyGuide);
        hierarchyGuide.after(actControl);
        actHome.append(replayClock);
        billFilterToggle.after(dayEntitySummary);
        tools.before(billFilterPanel,dayEntityList);
        mobileDate.after(again);
        fit.after(fogButton);
        tools.append(dayEntityStatus);
        mobileEvents.append(eventLegend);
      }else{
        actHome.append(hierarchyGuide,actControl);
        dateArrows.before(replayClock);
        dayEntityPicker.append(dayEntitySummary,dayEntityList,dayEntityStatus);
        wheelZoom.after(fogButton);
        billLegend.append(billFilterPanel,dayEntityPicker);
        choice.append(again);
        legend.prepend(eventLegend);
      }
      setBoardPanel(null);
    };
    narrowBoard.addEventListener('change',arrangeBoardControls);
    arrangeBoardControls();
    for(const [key,{label,act,caption}] of Object.entries(data.billColors))addBillKey(key,label,act,caption);
    addBillKey(packageForecast.color,packageForecast.bill,packageForecast.destinationAct,'Possible bill for the combined package, not confirmed',true);
    addBillKey('proposal','§618','LETTER REFERENCE','Nov. 10 signed letter; exact intelligence bill version not identified',true);
    for(const [key,name] of Object.entries(iconNames)){
      const item=el('span',null,'board-key-event');
      const definition={draft:'published-draft',letter:'signed-letter',amendment:'amendment',vote:'recorded-vote'}[key];
      const action=btn(null,'event','lex-'+definition,'board-key-action');
      action.setAttribute('aria-haspopup','dialog');
      action.append(iconFace(key),document.createTextNode(name));
      if(key==='amendment')action.title='Dotted border: public proposal, not formally filed';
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
          key===packageForecast.color&&id==='funding:vehicle'))continue;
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
      token.replaceChildren(iconFace('draft'),el('span',version.label,'bill-code'));
      token.classList.add('replay-published-bill');
      color(token,key);
      token.title='Published text · '+title;
      token.setAttribute('aria-label','Open published text · '+title);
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
      if(viewport.top>=innerHeight||viewport.bottom<=0)center.y=(flowScroll.scrollTop+flowScroll.clientHeight/2-boardPadY)/scale;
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
    function amendmentFace(badge,section){
      badge.classList.add('replay-amendment-section');
      badge.append(iconFace('amendment'),el('span',section,'amendment-section-code'));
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
      if(kind==='amendment'&&piece.label.startsWith('§'))amendmentFace(icon,piece.label);
      else icon.append(iconFace(kind));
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
      if(snap){slider.value=sliderPosition(index);revealTimelineDate(index);}
      const stop=stops[index];
      const missing=enforceActs?[...stopActs(stop)].filter(act=>!selectedActs.has(act)):[];
      if(missing.length){
        for(const act of missing)selectedActs.add(act);
        reflectActSelection(stopRoute(stop));
      }
      if(rendered&&index===selected&&!repaint&&!missing.length)return;
      cancelDayFocus();
      dayEntityStatus.textContent='';
      dayMarkerDates=new Map();
      currentMarks=new Map();
      selected=index;
      syncJumpDate(index);
      rendered=true;
      const records=stop.records.map(id=>byId.get(id)).filter(recordInScope);
      const prediction=stop.prediction;
      const currentDate=eventDate(stop);
      dayPickerDate=currentDate;
      const dayEvents=prediction||stop.today?[]:historyByDay.get(offsets[index]);
      const multiple=dayEvents.length>1;
      const description=(prediction?.scheduled?'Scheduled for ':prediction?'Forecast for ':stop.today?'Today · ':'')+dates.format(new Date(currentDate+'T00:00:00Z'))+' Eastern'+
        (multiple?', event '+(dayEvents.indexOf(index)+1)+' of '+dayEvents.length:'')+': '+stop.label+
        (stop.today&&byId.get('iran-funding-draft').firstShownOnBoard===currentDate?
          ' · Added to the board today: Iran war funding draft amendment (published '+pretty(byId.get('iran-funding-draft').date)+').':'');
      dayPicker.hidden=!multiple;
      if(multiple){
        dayLabel.textContent=pretty(currentDate)+' events:';
        const options=dayEvents.map((stopIndex,order)=>{
          const entry=stops[stopIndex];
          const key=entry.records[0];
          const record=byId.get(key);
          const label=historyChoiceLabel(entry);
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
      for(const [day,dot] of forecastMarks){
        if(prediction&&!prediction.scheduled&&day===offsets[index])dot.setAttribute('aria-current','date');
        else dot.removeAttribute('aria-current');
      }
      for(const [day,tick] of scheduledMarks){
        if(prediction&&day===offsets[index])tick.setAttribute('aria-current','date');
        else tick.removeAttribute('aria-current');
      }
      slider.setAttribute('aria-valuetext',description);
      const order=orderedStops();
      prev.disabled=index===order[0];next.disabled=index===order.at(-1);
      todayButton.setAttribute('aria-pressed',String(!!stop.today));
      if(pan||stop.today||sameAsPreviousForecast.has(index))status.textContent=description+repeatedForecastNote(index);
      const forecastNote=document.getElementById('forecast-date-note');
      forecastNote.hidden=!prediction||!!prediction.scheduled;
      document.getElementById('forecast-date-disclaimer').textContent=!prediction?'':
        prediction.votes?.length>1?'Both chambers could vote. Neither vote is scheduled, and either could go first.':
        prediction.votes?'This is a possible vote date, not a scheduled vote.':
        prediction.packageRoute?'Possible funding package. No replacement text or passage vote is confirmed.':
        'House and Senate negotiators could make their proposed bill text public. No release date is confirmed.';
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
      const carriedRecords=new Set(), publishedDrafts=new Map(), standaloneMarkers=new Map(), trainEvidence=new Map();
      const through=stop.today?data.replay.filter(entry=>eventDate(entry)<=currentDate):stops.slice(0,index+1);
      const scopeStop=stop.today?through.at(-1):stop;
      for(const earlier of through){
        // Show documented edges, never a guessed path to a forecast or a vote.
        for(const id of earlier.records){
          const event=byId.get(id),meta=data.replayEvidence[id];
          if(!recordInScope(event))continue;
          // Carry genuine vote/letter references at the end of the relevant numbered bill train.
          // The letter's §618 reference has its own dotted badge, not a confirmed numbered bill.
          if(meta?.edge&&meta.showIcon!==false&&['vote','letter'].includes(meta.icon)){
            for(const piece of meta.pieces??[]){
              if(piece==='sec618'||!pieceInScope(piece))continue;
              if(!trainEvidence.has(piece))trainEvidence.set(piece,[]);
              trainEvidence.get(piece).push({record:event,icon:meta.icon,trainCopy:true});
            }
          }
          if(meta?.icon==='letter')continue;
          if(meta?.carryWithPiece)carriedRecords.add(id);
          if(event.boardMarker)standaloneMarkers.set(event.track,event);
          if(meta?.icon==='draft')for(const piece of meta.pieces){
            if(pieceInScope(piece))publishedDrafts.set(data.replayPieces[piece].billColor,id);
          }
          for(const node of event.processLink.nodes)document.getElementById('flow-'+node)?.classList.add('replay-trail');
          markTrailEdge(meta?.edge);
        }
        for(const [key,value] of Object.entries(earlier.chipStatus??{}))if(billInScope(key)){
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
      for(const event of standaloneMarkers.values()){
        const node=flowById.get(event.processLink.nodes[0]);
        const {icon,label}=event.boardMarker;
        const marker=btn(null,'event',event.id,'replay-icon replay-draft-amendment');
        marker.append(iconFace(icon));
        if(event.boardMarker.watch)addWatchFlag(marker);
        marker.title=label+' · No bill or formal amendment number verified'+(event.boardMarker.watch?' · On the watch list':'');
        marker.setAttribute('aria-label',marker.title);
        marker.setAttribute('aria-haspopup','dialog');
        flow.append(marker);
        const card=document.getElementById('flow-'+node.id);
        place('event:'+event.id,marker,node,card.offsetLeft+card.offsetWidth-marker.offsetWidth/2,
          card.offsetTop+card.offsetHeight-marker.offsetHeight/2,event.id);
      }
      const forecastPieces=prediction?(prediction.votes??[prediction]):[];
      for(const marker of forecastPieces){
        const stage=document.getElementById('flow-'+marker.node);
        stage.classList.add('replay-projected');
        const node=flowById.get(marker.node);
        const kind=marker.icon??'vote';
        const vehicle=marker.packageRoute||marker.scheduled?packageForecast:null;
        const piece=color(btn(null,'event',marker.packageRoute??marker.id,'replay-icon replay-forecast-piece'),vehicle?.color??'neutral');
        if(vehicle){
          piece.classList.add('replay-package');
          const caption=marker.scheduled?'Scheduled · Procedural vote':'Forecast · '+prediction.label;
          piece.append(el('span',caption,'replay-package-caption'),
            el('strong',vehicle.bill,'replay-package-bill'),
            el('span','Could carry a government funding extension (and more?)','replay-package-context'));
          piece.classList.toggle('replay-package-scheduled',!!marker.scheduled);
          if(vehicle.watch)addWatchFlag(piece);
        }else piece.append(iconFace(kind));
        if(kind==='draft'){
          piece.classList.add('replay-forecast-text');
          piece.append(el('span','Forecast: agreed text'));
        }
        if(kind==='vote'&&!vehicle){
          piece.classList.add('replay-forecast-ballot');
          piece.append(el('span','Forecast: '+(marker.id==='next-house'?'House':'Senate')+(marker.first?' votes first':' vote')));
        }
        piece.title=vehicle?(marker.scheduled?'Scheduled Senate procedural vote on '+vehicle.bill+'; not a passage vote. The bill could carry a government funding extension or other provisions.':
          'Forecast for '+vehicle.bill+' · '+prediction.label+'. No replacement text confirmed.'):
          'Forecast, not scheduled: '+(marker.first?marker.chamber+' votes first in this scenario':
            marker.chamber?'Possible '+marker.chamber+' vote on '+pretty(currentDate)+'. '+prediction.label:prediction.label);
        piece.setAttribute('aria-label',piece.title+(vehicle?.watch?' · On the watch list':''));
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
          // Scenario changes must not animate wording or move the vehicle to another node.
          piece.dataset.packageNode=node.id;
          place('funding:vehicle',piece,node,node.left+(stage.offsetWidth-piece.offsetWidth)/2,
            node.top+stage.offsetHeight+8,'funding-vehicle');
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
          const representedText=group.version&&(group.version.textRecord??group.version.record);
          if(group.version)layout.push({width:98,draw:x=>chip(key,node,group.version,x,y)});
          for(const {id,move,piece} of group.pieces){
            const letterRef=id==='sec618',filedAmendment=id==='sec618-amdt6574';
            const badge=color(btn(letterRef||filedAmendment?null:move.proposal?'Proposal · '+piece.label:piece.label,'event',filedAmendment?'senate-6574':'provision-'+provisionStops.indexOf(scopeStop)+'-'+id,'replay-piece'+(letterRef?' replay-letter-reference':filedAmendment?' replay-filed-amendment':move.proposal?' proposed':'')),key);
            if(letterRef)badge.append(el('span',piece.label),iconFace('letter'));
            if(filedAmendment){
              amendmentFace(badge,piece.label);
              const count=otherAmendmentSections(byId.get(move.record)).reduce((n,g)=>n+g.codes.length,0);
              if(count){
                const more=el('span',String(count),'amendment-section-count');
                more.dataset.moreAmendmentSections='';
                more.title='Show '+count+' other sections of S.Amdt. 6574';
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
            badge.setAttribute('aria-haspopup','dialog');
            layout.push({width:letterRef?82:filedAmendment?72:move.proposal?112:54,filedAmendment,draw:x=>{
              place('piece:'+id,badge,node,x,y,filedAmendment?move.record:JSON.stringify(move),move.via);
              flow.append(badge);
            }});
          }
          // Evidence that follows a section stays at the tail of its train.
          for(const {id} of group.pieces){
            const timeline=[...(references.get(id)??[]),...(trainEvidence.get(id)??[])]
              .sort((a,b)=>evidenceOrder.get(a.record.id)-evidenceOrder.get(b.record.id));
            for(const {record,icon:kind,carried,trainCopy} of timeline){
              // The book-and-code badge represents this exact published version.
              // Preserve a separate evidence badge for a different historical version.
              if(kind==='draft'&&record.id===representedText)continue;
              const icon=eventIcon(record,kind,id,null,carried);
              const key='event:'+record.id+':'+id;
              if(trainCopy)icon.dataset.trainEvent=key;
              layout.push({width:icon.classList.contains('replay-amendment-section')?68:32,evidenceDate:record.date,draw:x=>{
                place(trainCopy?'train-'+key+':'+id:key,icon,node,x,y,record.id);
                icon.dataset.piece=id;
                flow.append(icon);
              }});
            }
          }
          const filedIndex=layout.findIndex(entry=>entry.filedAmendment);
          if(filedIndex>=0){
            const [filed]=layout.splice(filedIndex,1);
            const filing=byId.get('senate-6574').date;
            const nextEvidence=layout.findIndex(entry=>entry.evidenceDate&&entry.evidenceDate>filing);
            layout.splice(nextEvidence<0?layout.length:nextEvidence,0,filed);
          }
          const otherChanges=byId.get(representedText)?.verifiedOtherChanges;
          if(otherChanges?.length){
            const more=color(btn('Other changes','event','bill-version-'+representedText,'replay-piece replay-other-changes'),key);
            const count=el('span',String(otherChanges.length),'amendment-section-count');
            more.dataset.moreAmendmentSections='';
            more.append(count);
            more.title='Open '+otherChanges.length+' other verified changes in this version';
            layout.push({width:96,draw:x=>{
              place('more-changes:'+key,more,node,x,y,representedText);
              flow.append(more);
            }});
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
        group.hidden=!billInScope(key)||(key==='proposal'?false:key===packageForecast.color?!(prediction?.packageRoute||prediction?.scheduled):!token||token.hidden||token.dataset.billColor!==key);
        if(key===packageForecast.color)item.dataset.event=prediction?.packageRoute??(prediction?.scheduled?prediction.id:'lex-hr2913');
      }
      for(const id of clusters.keys())document.getElementById('flow-'+id)?.classList.add('replay-trail');
      orderBillLegend();
      updateBillFilters();
      const active=flowById.get(prediction?.node??records[0]?.processLink.nodes[0]??'draft');
      const forecastDocks=(prediction?.votes??[prediction]).map(marker=>edgeLabels.get(marker?.edge)).filter(Boolean);
      const centerX=forecastDocks.length?forecastDocks.reduce((sum,dock)=>sum+dock.offsetLeft+dock.offsetWidth/2,0)/forecastDocks.length:active.left+128;
      const centerY=forecastDocks.length?forecastDocks.reduce((sum,dock)=>sum+dock.offsetTop+25,0)/forecastDocks.length:active.top+50;
      if(pan&&!fitMode)flowScroll.scrollTo({
        left:Math.max(0,centerX*scale+boardPadX-flowScroll.clientWidth/2),
        top:Math.max(0,centerY*scale+boardPadY-flowScroll.clientHeight/2),
        behavior:'instant'
      });
      for(const token of chips.values())token.classList.remove('replay-static-change');
      lastOrigin=previousMarks;
      animateMarks(lastOrigin);
      previousMarks=currentMarks;
    }
    function nearestStop(){
      const at=Number(slider.value);
      let nearest=selected;
      for(let i=0;i<offsets.length;i++)
        if(Math.abs(at-Number(sliderPosition(i)))<Math.abs(at-Number(sliderPosition(nearest))))nearest=i;
      return stops[nearest].prediction?stops.findIndex((stop,i)=>stop.prediction&&offsets[i]===offsets[nearest]):nearest;
    }
    slider.addEventListener('input',()=>{
      const index=nearestStop();
      if(index!==selected)show(index,true,{snap:false});
    });
    slider.addEventListener('change',()=>show(nearestStop(),true));
    slider.addEventListener('keydown',event=>{
      const direction={ArrowLeft:-1,ArrowDown:-1,ArrowRight:1,ArrowUp:1};
      const order=orderedStops();
      let index;
      if(event.key==='Home')index=order[0];
      else if(event.key==='End')index=order.at(-1);
      else if(event.key in direction)index=relativeStop(direction[event.key]);
      else return;
      event.preventDefault();show(index,true);
    });
    function relativeStop(direction){
      const order=orderedStops();
      return order[Math.max(0,Math.min(order.length-1,order.indexOf(selected)+direction))];
    }
    prev.addEventListener('click',()=>show(relativeStop(-1),true));
    next.addEventListener('click',()=>show(relativeStop(1),true));
    todayButton.addEventListener('click',()=>show(todayIndex,true));
    function refreshToday(){
      refreshDayRecency();
      const date=realToday();
      if(date===todayStop.date)return;
      todayStop.date=date;
      offsets[todayIndex]=time(date)-start;
      updateScale();
      buildJumpDates(selected);
      slider.value=sliderPosition(selected);
      centerForecastChoice();
      if(selected===todayIndex)show(todayIndex,false,{repaint:true});
    }
    setInterval(refreshToday,60000);
    document.addEventListener('visibilitychange',()=>{if(!document.hidden)refreshToday();});
    function findRecord(id){
      if(!id)return -1;
      if(stops[selected].prediction?.id===id||stops[selected].prediction?.votes?.some(vote=>vote.id===id))return selected;
      return stops.findIndex(stop=>stop.records.includes(id)||stop.prediction?.packageRoute===id||stop.prediction?.replayKey===id||stop.prediction?.replayAliases?.includes(id)||stop.prediction?.id===id);
    }
    function focusSlider(){
      const control=mobileDate.clientWidth?mobileDate:slider;
      control.focus({preventScroll:true});
      control.scrollIntoView({block:'start'});
    }
    const requested=new URLSearchParams(location.search).get('replay');
    const first=findRecord(requested);
    replay.hidden=false;
    setBoardGeometry(narrowBoard.matches);
    narrowBoard.addEventListener('change',()=>{
      setBoardGeometry(narrowBoard.matches);
      zoom(fitMode?minimumScale():scale,fitMode);
      previousMarks=new Map();
      show(selected,true,{repaint:true,enforceActs:false});
    });
    buildJumpDates(first>=0?first:todayIndex);
    updateScale();
    centerForecastChoice();
    zoom(minimumScale(),true);
    show(first>=0?first:todayIndex,false,{enforceActs:first>=0});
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


  function paneWhy(parent,why){
    parent.append(el('h3','Why it matters'),rich(el('p'),why));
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
  for(const key of ['hr8800','s4784','s4615','hr2913'])addAliases(key,data.terms[key].name);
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
  const legislativeTermIds=new Set([...draftTermIds,...legislativeAliases.values(),...Object.keys(data.replayPieces),'sec618-published',...['act','subsection','paragraph','subparagraph','clause','subclause','section'].map(key=>key+'-level')]);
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
    box.append(el('h3',heading),el('p',concern),sources);
    return box;
  }
  function addGroupRoster(root,id){
    const roster=data.groupRosters?.[id];
    if(!roster)return;
    const box=el('section',null,'group-roster');
    box.append(el('h3',roster.unverified?'Membership':'Members ('+roster.members.length+')'));
    box.append(el('p',roster.note));
    if(roster.source)box.append(el('p','Roster as of '+pretty(roster.asOf)+', '+roster.asOf.slice(0,4),'card-meta'),link('Check the official roster ↗',roster.source));
    if(roster.members.length){
      const label=el('label','Find a member','group-roster-search');
      const input=el('input');input.type='search';input.placeholder='Name, state, party, or role';
      label.append(input);
      const count=el('p',null,'card-meta');count.setAttribute('role','status');
      const list=el('ul',null,'group-member-list');
      const rows=roster.members.map(member=>{
        const person=data.people[member.id],item=el('li');
        item.append(btn(personLabel(member.id),'person',member.id,'term'));
        if(member.role)item.append(el('small',member.role));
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
    inspector.replaceChildren(el('p','LEGISLATIVE REFERENCE','eyebrow'),el('h2',actNames[id]??d.name));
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
      btn('Open the scheduled Senate step','event','senate-2913-cloture','term'),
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
  function otherAmendmentSections(e){
    return (e?.amendmentContents??[]).map(g=>({...g,codes:g.codes.filter(code=>!(e.featuredSectionCodes??[]).includes(code))})).filter(g=>g.codes.length);
  }
  function amendmentContents(e){
    const groups=otherAmendmentSections(e),count=groups.reduce((n,g)=>n+g.codes.length,0);
    const disclosure=el('details',null,'amendment-contents');
    disclosure.append(el('summary',count+' other sections in this amendment'));
    const list=el('ul');
    for(const g of groups){
      const li=el('li');li.append(el('strong',g.label),document.createTextNode(' · '+g.codes.map(n=>'§'+n).join(', ')));list.append(li);
    }
    disclosure.append(list,link('Read the official table of contents ↗',e.sources[1][1]+'#:~:text=Table%20of%20Contents.%2D%2DThe%20table%20of%20contents'));
    return disclosure;
  }
  function record(e,bill,scope){
    if(!e)return;
    const heading=el('div',null,'record-pane-heading');
    if(e.id==='senate-6574')heading.append(rich(el('h2'),'[[sec618-amdt6574|S.Amdt. 6574]] · U.S.–Israel intelligence sharing ([[sec618-amdt6574|§618]])'));
    else heading.append(el('h2',scope?'Signed letter · '+data.replayPieces[scope.piece].label:bill?bill.label+' · '+bill.version:e.title));
    const nodes=e.processLink?.nodes.map(id=>flowById.get(id))??[];
    const numbered=nodes.filter(n=>n.displayNumber!==false);
    if(replayNavigation.hasRecord(e.id)&&numbered.length){
      const numbers=numbered.map(n=>n.code);
      const location=el('span',(numbers.length===1?'Node ':'Nodes ')+numbers.join(', '),'record-node-code');
      location.title=numbered.map(flowLabel).join('; ');
      const actions=el('div',null,'record-pane-actions');
      actions.append(location);heading.append(actions);
    }
    inspector.replaceChildren(el('p',(bill?'BILL VERSION / ':'')+(e.date||e.start?when(e)+'  /  ':'')+e.status,'eyebrow'),heading);
    const billKey=eventBillScopes[e.id]??(bill&&billTerms[bill.label]);
    if(e.id==='senate-2913-cloture')inspector.append(fundingHeadsUp(e.why));
    else paneWhy(inspector,e.why);
    paneBrief(inspector,rich(el('p'),e.means));
    if(!data.letterRequests?.[e.id])inspector.append(rich(el('p'),e.fact));
    if(billKey==='hr2913'&&e.id!=='senate-2913-cloture')inspector.append(fundingHeadsUp());
    else if(e.id==='senate-6574'){
      const watch=el('section',null,'process-context vehicle-watch-note');
      watch.append(el('h3','What to watch'),rich(el('p'),'Check whether the wording in [[sec618-amdt6574|§618]] appears in a later [[s4784|defense bill]] or [[s4615|intelligence bill]]. This filing alone did not change either bill.'));
      inspector.append(watch);
    }else if(billConcerns[billKey])inspector.append(billConcern(billKey,'What to watch'));
    if(e.draftSection&&!scope){
      const note=el('section',null,'process-context vehicle-watch-note');
      note.append(el('h3','Why we’re watching'),el('p','Senators released the wording publicly, but the draft has no identified bill or formal amendment number. Until it is filed or appears in a published bill, we can’t verify where it would go or whether senators will vote on it.'));
      inspector.append(note,draftStructure(e.draftSection));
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
    if(e.rollCall)inspector.append(rollCallSummary(e.rollCall));
    if(data.letterRequests?.[e.id])inspector.append(requestList(e.id,scope?.piece));
    if(e.forecast){const box=el('p',null,'forecast-note');box.append(el('strong',dateLabel(e.forecast)+(e.forecast.condition?' · '+e.forecast.condition:'')+'. '),document.createTextNode(e.forecast.recheck));inspector.append(box);}
    if(e.processLink&&!scope){
      const panel=el('div',null,'process-context');
      panel.append(el('strong',e.processLink.caption),el('p',e.processLink.explanation));
      for(const id of e.processLink.nodes){const n=flowById.get(id);panel.append(btn(n.displayNumber===false?'Open '+n.title:'Flow '+n.code+': '+n.title,'event','process-'+id,'plain'));}
      inspector.append(panel);
    }
    const role=el('div',null,'attribution');
    for(const [label,val,person] of [['Public actor',e.actor,e.authorEntity],['Draft authorship',e.authorship,null]]){
      const box=el('div');box.append(el('small',label),person?btn(val,'entity',person,'term'):rich(el('strong'),val));role.append(box);
    }inspector.append(role);
    if(e.firstShownOnBoard)inspector.append(el('p','Published '+pretty(e.date)+' · Added to the staging board '+pretty(e.firstShownOnBoard),'card-meta'));
    for(const group of e.people??[]){
      const list=el('ul',null,'person-list');
      for(const id of group.ids){
        const p=data.people[id],card=el('li',null,'person-card');
        card.append(btn(personLabel(id),'person',id,'term'));addContact(card,p);list.append(card);
      }
      inspector.append(el('h3',group.label),list);
    }
    if(e.terms.length&&!scope){const wrap=el('div',null,'terms');wrap.append(el('span','Explain:'),...e.terms.map(t=>btn(data.terms[t].name,'entity',t,'term')));inspector.append(wrap);}
    const links=el('ul',null,'sources');for(const [name,url] of e.sources){const li=el('li');li.append(link(name,url));links.append(li);}
    inspector.append(el('h3','Check the record'),links);
  }
  function showProcess(n){
    inspector.replaceChildren(el('p',n.displayNumber===false?'PROPOSALS':'FLOW NODE '+n.code,'eyebrow'),el('h2',n.title));
    paneWhy(inspector,n.body);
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
  function addCampaignSupport(parent,p){
    const support=p.campaignSupport;
    const snapshot=data.campaignSupportSnapshot;
    if(!support||!snapshot)return;
    const amount=new Intl.NumberFormat('en-US',{style:'currency',currency:'USD',maximumFractionDigits:0}).format(support.amountUsd);
    const caveat=el('p','Track AIPAC’s total can include campaign contributions and ');
    caveat.append(link('independent spending',snapshot.independentSpending),
      document.createTextNode('. It is not a direct AIPAC donation total. '),
      link('How the tracker counts it',snapshot.methodology),document.createTextNode('.'));
    parent.append(el('h3','Campaign finance'),link('Tracked pro-Israel campaign support: '+amount,support.source),
      el('p','Track AIPAC profile snapshot · checked '+pretty(snapshot.checkedOn)+', '+snapshot.checkedOn.slice(0,4),'card-meta'),
      caveat);
  }
  function showPerson(id){
    const p=data.people[id];if(!p)return;
    const party={D:'Democratic',R:'Republican',I:'Independent'}[p.party];
    const district=p.district?(p.district==='At large'?' · At large':' · District '+p.district):'';
    inspector.replaceChildren(el('p','PUBLIC OFFICE PROFILE','eyebrow'),el('h2',personLabel(id)));
    paneWhy(inspector,id.startsWith('bio-')?'This official roster profile identifies '+p.name+' and their public office. It does not attribute any vote or drafting work.':'This profile connects '+p.name+' to documented actions in this tracker and gives you sources to check their record.');
    paneBrief(inspector,el('p',party+' · '+p.state+district),el('h3','Official office contacts'));
    addContact(inspector,p);
    addCampaignSupport(inspector,p);
    if(p.reportCard){
      const c=p.reportCard;
      inspector.append(el('h3','Report card'),
        link('Projected seat primary: '+c.seatPrimary,c.primarySource),
        el('p','Projected under current law, not an announced candidacy.'));
    }
    if(p.profile)inspector.append(link('Open full profile →',p.profile+'?from='+encodeURIComponent(path.at(-2)??timeline)));
    const list=el('ul');
    for(const e of all)for(const participation of e.people??[])if(participation.ids.includes(id)){
      const li=el('li');li.append(btn(e.title,'event',e.id,'plain'),document.createTextNode(' · '+participation.label));
      list.append(li);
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
  const validRoute=id=>id===timeline||(id.startsWith('lex-')&&legislativeTermIds.has(id.slice(4)))||!!hierarchyScope(id)||packageRoutes.has(id)||id===letterInfo||billVersions.has(id)||byId.has(id)||(id.startsWith('process-')&&flowById.has(id.slice(8)))||(id.startsWith('person-')&&!!data.people[id.slice(7)])||(/^edge-\d+$/.test(id)&&!!data.edges[+id.slice(5)])||!!replayNavigation.provision(id)||!!letterScope(id)||(id.startsWith('jump-info-')&&replayNavigation.hasRecord(id.slice(10)));
  const routeName=id=>id.startsWith('lex-')?data.terms[id.slice(4)].name:hierarchyScope(id)?hierarchyScope(id).item[0]:packageRoutes.has(id)?packageForecast.bill+' forecast':id===letterInfo?letterInfoTitle:letterScope(id)?'Signed letter · '+data.replayPieces[letterScope(id).piece].label:id===timeline?'Timeline':billVersions.has(id)?billVersions.get(id).label:id.startsWith('jump-info-')?'Jump to scrubber':id.startsWith('provision-')?replayNavigation.provision(id)?.piece.label:id.startsWith('process-')?flowLabel(flowById.get(id.slice(8))):actionsByDetails.has(id)?'Action '+actionNumber(actionsByDetails.get(id)):id.startsWith('person-')?personLabel(id.slice(7)):byId.get(id)?.title??data.edges[+id.slice(5)]?.[4]??'Connection';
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
    stage.textContent=stage.hidden?'':'Node '+flowLabel(node);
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
    const scope=replayNavigation.provision(id)?.id??letterScope(id)?.piece??hierarchyScope(id)?.id;
    if(id!==letterInfo)addLegislativeLinks(inspector,id,scope);
    addPersonLinks(inspector,id.startsWith('person-')?id.slice(7):null);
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
    popup.replaceChildren(close,breadcrumb,el('p','QUICK DEFINITION','eyebrow'),h);
    paneWhy(popup,d.definition);
    const href = d.page ? d.page+'?from='+encodeURIComponent(path[path.length-1]) : d.url;
    if(d.person&&data.people[d.person]){
      addContact(popup,data.people[d.person]);
      addCampaignSupport(popup,data.people[d.person]);
    }
    if(href)popup.append(link(d.page?'Open public profile →':'Open the source ↗',href));
    addLegislativeLinks(popup,path.at(-1));
    addPersonLinks(popup,d.person);
    if(!popup.open)popup.showModal();
  }
  const comparison=document.getElementById('comparables-list');
  for(const item of data.comparables){const row=el('li');row.append(link(item.year,item.source),document.createTextNode(' · Wording made public '+item.text+' · House vote '+item.house+' · Senate vote '+item.senate));comparison.append(row);}
  function renderDatedRecords(){
    document.getElementById('defense-comparables').hidden=!selectedActs.has('NDAA');
    const records=document.getElementById('records');
    records.replaceChildren();
    for(const e of all.filter(e=>e.timeline!==false&&recordInScope(e))){const li=el('li');li.append(btn(when(e)+' · '+e.title,'event',e.id,'plain'),document.createTextNode(' — '+e.actor+'; '+stripMarkup(e.authorship)));records.append(li);}
    addPersonLinks(records);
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
      if(ev.target.closest('[data-more-amendment-sections]')){
        const list=inspector.querySelector('.amendment-contents');
        if(list){list.open=true;list.querySelector('summary').focus();}
      }
    }
    if(b.dataset.flowJump)focusFlowItem(document.getElementById('flow-'+b.dataset.flowJump));
    if(b.dataset.person){
      b.closest('#definition')?.close();
      navigate('person-'+b.dataset.person);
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
