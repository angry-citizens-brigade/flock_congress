(() => {
  'use strict';
  const data=JSON.parse(document.getElementById('evidence').textContent);
  const all=[...data.events,...data.next];
  const byId=new Map(all.map(e=>[e.id,e]));
  const chart=document.getElementById('chart'), inspector=document.getElementById('inspector');
  const scroll=document.getElementById('scroll');
  const stripMarkup=s=>s.replace(/\[\[([\w-]+)(?:\|([^\]]+))?\]\]/g,(_,id,label)=>label??data.terms[id]?.name??id);
  const x0=205,x1=2165,chartWidth=x1+695,dateEndY=999,endY=1699;
  const day=s=>Date.parse(s+'T00:00:00Z')/86400000, start=day('2026-05-01'),end=day('2027-01-01');
  const x=s=>x0+(day(s)-start)*(x1-x0)/(end-start);
  const pretty=s=>new Date(s+'T00:00:00Z').toLocaleDateString('en-US',{month:'short',day:'numeric',timeZone:'UTC'});
  const el=(tag,text,cls)=>{const a=document.createElement(tag);if(text)a.textContent=text;if(cls)a.className=cls;return a;};
  const placed=(a,left,top)=>{a.style.left=left+'px';a.style.top=top+'px';chart.append(a);return a;};
  const btn=(label,key,id,cls)=>{const b=el('button',label,cls);b.type='button';b.dataset[key]=id;return b;};
  const link=(label,href)=>{const a=el('a',label);a.href=href;return a;};
  const personLabel=id=>{const p=data.people[id];return p.title+' '+p.name+' ('+p.party+'–'+p.state+')';};
  function addContact(parent,p){const box=el('div',null,'office-links');box.append(link('D.C. '+p.phone,'tel:+1'+p.phone.replace(/\D/g,'')),link('Official office website ↗',p.site),link('Verify contact ↗',p.contactSource));parent.append(box);}
  const when=e=>e.date?pretty(e.date):e.start?pretty(e.start)+'–'+pretty(e.end):e.forecast?dateLabel(e.forecast):'No date';
  const points=new Map();
  const actionsByAnchor=new Map(data.actionPlan.items.map(a=>[a.anchor,a]));
  const actionsByDetails=new Map(data.actionPlan.items.map(a=>[a.details,a]));
  const actionNumber=a=>a.step+(a.branch?'.'+a.branch:'')+' of '+data.actionPlan.steps;
  const actionName=a=>'Action '+actionNumber(a)+': '+a.label;
  function addActionBadge(label,e){
    const a=actionsByAnchor.get(e.id);if(!a)return;
    const badge=btn('📝 '+actionNumber(a),'event',a.details,'action-badge');
    badge.setAttribute('aria-label',actionName(a));
    badge.title=actionName(a);
    placed(badge,label.offsetLeft+label.offsetWidth-8,label.offsetTop+1);
  }
  const svgNS='http://www.w3.org/2000/svg';
  const svgEl=(name, attrs)=>{const a=document.createElementNS(svgNS,name);for(const [k,v] of Object.entries(attrs))a.setAttribute(k,v);return a;};
  chart.style.width=chartWidth+'px';
  chart.style.setProperty('--chart-height',endY+'px');
  chart.style.setProperty('--dated-height',dateEndY+'px');
  const svg=svgEl('svg',{class:'edges',width:chartWidth,height:endY,'aria-hidden':'true'});
  const defs=svgEl('defs',{});for(const type of ['version','reference','related','watch']){
    const m=svgEl('marker',{id:'arr-'+type,markerWidth:7,markerHeight:7,refX:6,refY:3.5,orient:'auto'});
    m.append(svgEl('path',{d:'M0,0 L7,3.5 L0,7 z',class:'arrow-'+type}));defs.append(m);
  }svg.append(defs);chart.append(svg);
  ['05','06','07','08','09','10','11','12'].forEach(m=>{
    const date='2026-'+m+'-01';placed(el('div',new Date(date+'T00:00:00Z').toLocaleDateString('en-US',{month:'short',timeZone:'UTC'}),'tick'),x(date),8);
  });
  const line=placed(el('div','Last checked: '+pretty(data.asOf),'today'),x(data.asOf),43);
  line.title='Records reviewed through '+pretty(data.asOf);
  const laneHeadings=el('div',null,'lane-headings');
  laneHeadings.setAttribute('role','group');laneHeadings.setAttribute('aria-label','Timeline tracks');
  chart.append(laneHeadings);
  for(const [index,[id,name,sub,y]] of data.lanes.entries()){
    const lane=placed(el('div',null,'lane'),0,y-49);
    lane.style.height=((data.lanes[index+1]?.[3]??(dateEndY+49))-y)+'px';
    const heading=el('div',null,'lane-heading');
    heading.style.top=lane.style.top;heading.style.height=lane.style.height;
    const billTerms={intel:['S. 4615','s4615'],senate:['S. 4784','s4784'],house:['H.R. 8800','hr8800']};
    const [label,idForBill]=billTerms[id]??[];
    heading.append(el('strong',name),rich(el('small'),idForBill?sub.replace(label,'[['+idForBill+'|'+label+']]'):sub));
    laneHeadings.append(heading);
    for(const e of data.events.filter(a=>a.timeline!==false&&a.lane===id)){
      const py=y+(e.offset||0),px=x(e.date||e.start);points.set(e.id,[px,py]);
      const activity=Boolean(e.start);
      if(activity){
        const bar=placed(btn('', 'event',e.id,'activity dotted'+(e.parent?' child':'')),px,py-7);
        bar.style.width=Math.max(24,x(e.end)-px+5)+'px';
        bar.setAttribute('aria-label',e.title+' · '+when(e));
      }else{
        const glyph=placed(btn('','event',e.id,'milestone'),px-7,py-7);
        glyph.setAttribute('aria-label',e.title+' · '+when(e));
      }
      const nameBtn=btn('', 'event',e.id,'node-label'+(activity?' activity-label':'')+(e.parent?' child-label':''));
      nameBtn.append(el('span',e.title),el('small',activity?when(e):when(e)+' · '+e.status));
      if(e.chartAttribution)nameBtn.append(el('small',e.chartAttribution,'auth-tag'));
      const left=activity||e.scheduled?px-308:px+15;
      if(e.scheduled)nameBtn.classList.add('activity-label');
      placed(nameBtn,left,py-22);addActionBadge(nameBtn,e);
    }
  }
  const forecastY=data.lanes.find(a=>a[0]==='forecast')[3];
  const rough=caption=>caption+' (rough estimate)';
  const dateLabel=f=>rough(f.caption);
  const futureIds=new Set(data.next.map(e=>e.id));
  for(const [i,e] of data.next.filter(e=>e.forecast).entries()){
    const f=e.forecast, px=x(f.start),py=forecastY+i*94;
    points.set(e.id,[px,py]);
    const glyph=placed(btn('', 'event',e.id,'milestone planned-milestone'),px-7,py-7);
    glyph.setAttribute('aria-label',e.title+' · '+dateLabel(f));
    if(f){
      const addWindow=(start,end,caption,offset,cls='')=>{
        const left=x(start),bar=placed(btn('', 'event',e.id,'forecast-bar dotted '+cls),left,py+offset);
        bar.style.width=(x(end)-left+8)+'px';
        bar.setAttribute('aria-label',e.title+' · '+caption);
      };
      addWindow(f.start,f.end,dateLabel(f),12);
      if(f.fallbackStart)addWindow(f.fallbackStart,f.fallbackEnd,rough(f.fallback)+' if the defense bill moves on its own',12,'later-window');
    }
    const label=btn('', 'event',e.id,'node-label activity-label forecast-label');
    label.append(el('span',e.forecastLabel),el('small',dateLabel(f)+(f.condition?' · '+f.condition:'')));
    if(f?.fallback)label.append(el('small',rough(f.fallback)+' if the defense bill moves on its own'));
    placed(label,px-308,py-26);addActionBadge(label,e);
  }
  const routePaths=[];
  for(const [i,[from,to,type,name,short]] of data.edges.entries()){
    if(futureIds.has(from)||futureIds.has(to))continue; // Sequencing is shown separately below the dated rows.
    const [ax,ay]=points.get(from),[bx,by]=points.get(to);
    const dx=bx-ax, sign=dx>=0?1:-1, pad=from==='luna-edits'?0:6;
    let route;
    const routing=data.edgeRouting?.[to]?.[from];
    if(routing){
      // Optional layout override keeps several edges toward one milestone apart.
      const [laneY,port,depart]=routing,trunk=bx+port,end=by-(port?8:12);
      route='M'+(ax+8)+' '+ay+' H'+depart+' Q'+(depart+14)+' '+ay+' '+(depart+29)+' '+(ay+20)
        +' L'+(depart+52)+' '+(laneY-10)+' Q'+(depart+62)+' '+laneY+' '+(depart+78)+' '+laneY
        +' H'+(trunk-10)+' Q'+trunk+' '+laneY+' '+trunk+' '+(laneY+10)+' V'+end;
    }else if(Math.abs(ay-by)<1){
      route='M'+ax+' '+ay+' Q'+((ax+bx)/2)+' '+(ay+72)+' '+(bx-7)+' '+by;
    }else{
      route='M'+(ax+sign*pad)+' '+ay+' C'+(ax+dx*.45)+' '+ay+' '+(bx-dx*.45)+' '+by+' '+(bx-sign*8)+' '+by;
    }
    const attrs={d:route,class:'edge '+type};
    if(type!=='related') attrs['marker-end']='url(#arr-'+type+')';
    const p=svgEl('path',attrs);
    const tip=svgEl('title',{});tip.textContent=stripMarkup(name);p.append(tip);svg.append(p);
    routePaths.push({index:i,path:p,short,type,from,to,name});
  }
  // Keep the date positions fixed; move only edge captions into observed free space.
  const bounds=chart.getBoundingClientRect();
  function relativeRect(n){
    const b=n.getBoundingClientRect();
    return {left:b.left-bounds.left,top:b.top-bounds.top,right:b.right-bounds.left,bottom:b.bottom-bounds.top};
  }
  const occupied=[...chart.querySelectorAll('.node-label,.milestone,.activity,.forecast-bar,.action-badge')]
    .map(relativeRect);
  const hit=(a,b)=>!(a.right+7<=b.left||a.left-7>=b.right||a.bottom+6<=b.top||a.top-6>=b.bottom);
  for(const {index,path,short,type,from,to,name} of routePaths){
    const chip=placed(btn(short,'association',String(index),'edge-label '+type),-900,0);
    chip.setAttribute('aria-label',short+': '+stripMarkup(name));
    const size=chip.getBoundingClientRect(),len=path.getTotalLength();
    let spot=null;
    if(!spot)for(const shift of [0,-17,17,-33,33,-52,52,-76,76,-105,105,-135,135]){
      for(const t of [.52,.64,.38,.76,.25,.87,.14,.96,.07]){
        const p=path.getPointAtLength(len*t);
        const rect={left:p.x-size.width/2,top:p.y+shift-size.height/2,
          right:p.x+size.width/2,bottom:p.y+shift+size.height/2};
        if(rect.left<x0+8||rect.right>x1-8||rect.top<50||rect.bottom>dateEndY-15||occupied.some(b=>hit(rect,b)))continue;
        spot={rect,p};break;
      }
      if(spot)break;
    }
    if(!spot){
      for(let y=50;y<dateEndY-35&&!spot;y+=34){
        const rect={left:x1-size.width-25,top:y,right:x1-25,bottom:y+size.height};
        if(!occupied.some(b=>hit(rect,b)))spot={rect,p:path.getPointAtLength(len*.5)};
      }
    }
    if(!spot){chip.remove();continue;}
    const {rect,p}=spot;chip.style.left=rect.left+'px';chip.style.top=rect.top+'px';occupied.push(rect);
    const dx=p.x-(rect.left+rect.right)/2,dy=p.y-(rect.top+rect.bottom)/2;
    if(Math.hypot(dx,dy)>12) svg.append(svgEl('path',{d:'M'+p.x+' '+p.y+' L'+((rect.left+rect.right)/2)+' '+((rect.top+rect.bottom)/2),class:'edge-leader'}));
  }
  // Calendar positions above are dated; this band is a map of possible decisions.
  const flow=placed(el('section',null,'approval-flow'),0,dateEndY);
  flow.setAttribute('aria-labelledby','approval-title');
  const flowHeader=el('div',null,'flow-heading');
  const flowTitle=el('h2','How the bill could become law');flowTitle.id='approval-title';
  flowHeader.append(flowTitle,el('p','Start on the left. The House or the Senate can go first. Follow the arrow for what actually happens.'));
  flow.append(flowHeader);
  const wires=svgEl('svg',{class:'approval-wires',width:chartWidth,height:700,'aria-hidden':'true'});flow.append(wires);
  const flowNodes=[
    ['draft',235,250,'next-text','Negotiators publish a draft','Read the wording before the votes.'],
    ['first',610,250,'next-both','First chamber','The House and the Senate each decide when to debate and vote on the bill. Either can vote first.','decision'],
    ['other',985,250,'next-both','Second chamber','It can pass the same wording, change it, reject it, or not vote.','decision'],
    ['president',1360,250,'next-president','President of the United States','The bill reaches the president only after both pass identical wording.','decision'],
    ['revise',985,88,'next-both','Send the revised wording back','The chamber that didn’t approve this version gets it next. Repeat if it makes more changes.','revision'],
    ['first-stop',610,446,'next-both','The bill doesn’t advance','If there’s no vote, wait. If it fails, lawmakers can try again or drop it.','stall'],
    ['other-stop',985,446,'next-both','The bill stays in Congress','Nothing goes to the president. Lawmakers can try again or drop it.','stall'],
    ['signed',1735,105,'next-president','Becomes law','The president signs the bill.','outcome'],
    ['veto-first',1735,250,'next-president','Override: originating chamber','Votes first. At least two-thirds of members voting must vote to override the president’s veto.','decision'],
    ['no-action',1735,446,'next-president','No signature or veto','After 10 days, excluding Sundays, it becomes law unless Congress cannot receive a veto because it adjourned.','outcome'],
    ['veto-second',2110,250,'next-president','Override: other chamber','If the first chamber overrides the veto, this chamber votes next. Two-thirds must vote to override for the bill to become law.','decision'],
    ['override',2485,175,'next-president','Becomes law','Both chambers voted to override. No new signature needed.','outcome'],
    ['veto-holds',2485,435,'next-president','Veto stands','The bill does not become law. Congress can try the policy in a new bill, but this bill does not restart automatically.','stall']
  ];
  for(const [id,left,top,event,title,body,tone=''] of flowNodes){
    const b=btn('','event',event,'flow-step '+tone);
    b.dataset.flowNode=id;b.id='flow-'+id;b.style.left=left+'px';b.style.top=top+'px';
    b.append(el('strong',title),el('span',body));flow.append(b);
  }
  const paths=[
    ['draft','first','M490 300 H603',null],
    ['first','other','M865 300 H978','Votes to pass it',873,252],
    ['first','first-stop','M738 350 V439','Rejects it or doesn’t vote',746,384,'stall'],
    ['other','revise','M1113 250 V195','Changes the wording',1121,218,'loop'],
    ['revise','other','M985 138 H923 V292','Try the revised version',788,153,'loop'],
    ['other','other-stop','M1113 350 V439','Rejects it or doesn’t vote',1121,384,'stall'],
    ['other','president','M1240 300 H1353','Same wording',1247,256],
    ['president','signed','M1615 287 H1654 V155 H1728','Signs',1662,125],
    ['president','veto-first','M1615 300 H1728','Regular veto',1624,271],
    ['president','no-action','M1615 314 H1654 V496 H1728','No action',1662,453],
    ['veto-first','veto-second','M1990 285 H2103','Overrides veto',1998,244],
    ['veto-first','veto-holds','M1990 320 H2034 V485 H2478','Veto not overridden',2082,450,'stall'],
    ['veto-second','override','M2365 285 H2413 V225 H2478','Overrides veto',2368,193],
    ['veto-second','veto-holds','M2365 320 H2413 V477','Veto not overridden',2260,398,'stall'],
    ['veto-holds','draft','M2612 535 V647 H362 V357','Optional: introduce a new bill and start over',974,614,'loop']
  ];
  for(const [from,to,d,label,left,top,kind='forward'] of paths){
    const path=svgEl('path',{d,class:'decision-wire '+kind,'marker-end':'url(#arr-'+(kind==='forward'?'version':'watch')+')','data-from':from,'data-to':to});
    wires.append(path);
    if(label){
      const tag=el('span',label,'flow-link '+kind);
      tag.style.left=left+'px';tag.style.top=top+'px';flow.append(tag);
    }
  }
  const pathText=el('ul',null,'flow-path-text');pathText.id='approval-paths';
  const flowTitles=new Map(flowNodes.map(([id,,,,title])=>[id,title]));
  for(const [from,to,,label] of paths)pathText.append(el('li',flowTitles.get(from)+(label?' '+label+'. ':' Then: ')+flowTitles.get(to)));
  flow.append(pathText);
  wires.append(svgEl('circle',{cx:923,cy:300,r:3,fill:'#537766'}));
  wires.append(svgEl('circle',{cx:2413,cy:485,r:3,fill:'#875653'}));
  document.getElementById('jump-flow').addEventListener('click',()=>{
    scroll.scrollLeft=scroll.clientWidth<620?219:0;
    flowTitle.scrollIntoView({block:'start',inline:'nearest'});
  });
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
  function record(e){
    if(!e)return;
    inspector.replaceChildren(el('p',(e.date||e.start?when(e)+'  /  ':'')+e.status,'eyebrow'),el('h2',e.title));
    if(e.forecast){const box=el('p',null,'forecast-note');box.append(el('strong',dateLabel(e.forecast)+(e.forecast.condition?' · '+e.forecast.condition:'')+'. '),document.createTextNode(e.forecast.recheck));inspector.append(box);}
    const role=el('div',null,'attribution');
    for(const [label,val,person] of [['Public actor',e.actor,e.authorEntity],['Draft authorship',e.authorship,null]]){
      const box=el('div');box.append(el('small',label),person?btn(val,'entity',person,'term'):rich(el('strong'),val));role.append(box);
    }inspector.append(role,el('h3',futureIds.has(e.id)?'How to verify it':e.id==='senate-procedure'?'How the vote got scheduled':'How it happened'),rich(el('p'),e.means),rich(el('p'),e.fact));
    for(const group of e.people??[]){
      const list=el('ul',null,'person-list');
      for(const id of group.ids){
        const p=data.people[id],card=el('li',null,'person-card');
        card.append(btn(personLabel(id),'person',id,'term'));addContact(card,p);list.append(card);
      }
      inspector.append(el('h3',group.label),list);
    }
    inspector.append(el('h3','Why it matters'),rich(el('p'),e.why));
    if(e.terms.length){const wrap=el('div',null,'terms');wrap.append(el('span','Explain:'),...e.terms.map(t=>btn(data.terms[t].name,'entity',t,'term')));inspector.append(wrap);}
    const connections=data.edges.filter(([a,b])=>a===e.id||b===e.id);
    if(connections.length){const list=el('ul');for(const [a,b,type,name] of connections){const item=el('li');
      const other=byId.get(a===e.id?b:a);item.append(btn(other.title,'event',other.id,'plain'),document.createTextNode(' · '));rich(item,name);list.append(item);}
      inspector.append(el('h3','Connections and what they mean'),list);}
    const links=el('ul',null,'sources');for(const [name,url] of e.sources){const li=el('li');li.append(link(name,url));links.append(li);}
    inspector.append(el('h3','Check the record'),links);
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
      inspector.append(el('h3','Once the draft is out, do these in either order'),list);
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
  const validRoute=id=>id===timeline||byId.has(id)||(id.startsWith('person-')&&!!data.people[id.slice(7)])||(/^edge-\d+$/.test(id)&&!!data.edges[+id.slice(5)]);
  const routeName=id=>id===timeline?'Timeline':actionsByDetails.has(id)?'Action '+actionNumber(actionsByDetails.get(id)):id.startsWith('person-')?personLabel(id.slice(7)):byId.get(id)?.title??data.edges[+id.slice(5)]?.[4]??'Connection';
  const routeURL=id=>id===timeline?location.pathname+location.search:'#'+id;
  const logged=history.state?.flockPath;
  let path=Array.isArray(logged)&&logged.every(validRoute)?logged:
    validRoute(startHash)&&startHash!==timeline?[timeline,startHash]:[timeline];
  let depth=Number(history.state?.flockDepth)||0;
  function crumbs(nav,extra){
    const list=el('ol');
    path.forEach((id,i)=>{
      const li=el('li');
      if(i===path.length-1&&!extra){const label=el('span',routeName(id));label.setAttribute('aria-current','page');li.append(label);}
      else{const a=link(routeName(id),routeURL(id));a.dataset.crumb=String(i);li.append(a);}
      list.append(li);
    });
    if(extra){const li=el('li'),label=el('span',extra);label.setAttribute('aria-current','page');li.append(label);list.append(li);}
    nav.replaceChildren(list);
  }
  function refreshNavigation(){
    crumbs(document.getElementById('top-crumbs'));crumbs(document.getElementById('inspect-crumbs'));
    const back=inspector.previousElementSibling.querySelector('[data-back]');
    back.disabled=path.length===1;
    back.title=path.length>1?'Back to '+routeName(path[path.length-2]):'You’re at the timeline';
  }
  function showRoute(focus=false){
    const id=path[path.length-1];
    if(id.startsWith('edge-')){
      association(+id.slice(5));
    }else if(id.startsWith('person-'))showPerson(id.slice(7));
    else if(actionsByDetails.has(id))showAction(actionsByDetails.get(id));
    else record(byId.get(id)||byId.get('next-text'));
    for(const b of chart.querySelectorAll('[data-event]'))b.setAttribute('aria-pressed',String(b.dataset.event===id));
    if(id===timeline)for(const b of chart.querySelectorAll('[data-event=next-text]'))b.setAttribute('aria-pressed','true');
    refreshNavigation();
    if(focus){
      if(id===timeline){scroll.focus();scroll.scrollIntoView({block:'center'});}
      else inspector.focus();
    }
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
    if(depth>=count){history.go(-count);return;}
    path=path.slice(0,index+1);depth=0;save('replaceState');showRoute(true);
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
    const breadcrumb=el('nav',null,'breadcrumbs');breadcrumb.setAttribute('aria-label','Definition breadcrumb');crumbs(breadcrumb,d.name);
    const h=el('h2',d.name);h.id='term-name';
    const close=btn('← Back','close','now');close.classList.add('close');
    popup.replaceChildren(close,breadcrumb,el('p','QUICK DEFINITION','eyebrow'),h,el('p',d.definition));
    const href = d.page ? d.page+'?from='+encodeURIComponent(path[path.length-1]) : d.url;
    if(d.person&&data.people[d.person])addContact(popup,data.people[d.person]);
    if(href)popup.append(link(d.page?'Open public profile →':'Open the source ↗',href));
    if(!popup.open)popup.showModal();
  }
  const forecasts=document.getElementById('forecast-cards');
  for(const e of data.next){
    const f=e.forecast;if(!f)continue;
    const card=btn('', 'event',e.id,'forecast-card');
    card.append(el('small',e.forecastLabel),el('strong',dateLabel(f)));
    if(f.condition)card.append(el('span',f.condition));
    if(f.fallback)card.append(el('span',rough(f.fallback)+' if the defense bill moves on its own','fallback'));
    forecasts.append(card);
  }
  const comparison=document.getElementById('comparables-list');
  for(const item of data.comparables){const row=el('li');row.append(link(item.year,item.source),document.createTextNode(' · Wording made public '+item.text+' · House vote '+item.house+' · Senate vote '+item.senate));comparison.append(row);}
  const records=document.getElementById('records');
  for(const e of all.filter(e=>e.timeline!==false)){const li=el('li');li.append(btn(when(e)+' · '+e.title,'event',e.id,'plain'),document.createTextNode(' — '+e.actor+'; '+stripMarkup(e.authorship)));records.append(li);}
  document.addEventListener('click',ev=>{
    const crumb=ev.target.closest('[data-crumb]');
    if(crumb){
      if(ev.metaKey||ev.ctrlKey||ev.shiftKey||ev.altKey)return;
      ev.preventDefault();
      const modal=crumb.closest('dialog');if(modal)modal.close();
      backTo(+crumb.dataset.crumb);return;
    }
    const b=ev.target.closest('button');if(!b)return;
    if(b.dataset.event)navigate(b.dataset.event);
    if(b.dataset.person)navigate('person-'+b.dataset.person);
    if(b.dataset.association!==undefined)navigate('edge-'+b.dataset.association);
    if(b.dataset.entity)define(b.dataset.entity,b);
    if(b.dataset.close)b.closest('dialog').close();
    if(b.dataset.back)backTo(path.length-2);
  });
  document.getElementById('jump').addEventListener('click',()=>{scroll.scrollLeft=x('2026-12-01')-laneHeadings.offsetWidth-12;scroll.focus();});
  save('replaceState');showRoute();
})();
