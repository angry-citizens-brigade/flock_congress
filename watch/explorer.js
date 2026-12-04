(() => {
  'use strict';
  const data=JSON.parse(document.getElementById('evidence').textContent);
  const all=[...data.events,...data.next];
  const byId=new Map(all.map(e=>[e.id,e]));
  const flowById=new Map(data.process.nodes.map(n=>[n.id,n]));
  const inspector=document.getElementById('inspector'), evidenceDialog=document.getElementById('evidence-dialog');
  const flowScroll=document.getElementById('flow-scroll'), flowAccordion=document.getElementById('process-accordion');
  const stripMarkup=s=>s.replace(/\[\[([\w-]+)(?:\|([^\]]+))?\]\]/g,(_,id,label)=>label??data.terms[id]?.name??id);
  const flowWidth=3120;
  const pretty=s=>new Date(s+'T00:00:00Z').toLocaleDateString('en-US',{month:'short',day:'numeric',timeZone:'UTC'});
  const el=(tag,text,cls)=>{const a=document.createElement(tag);if(text)a.textContent=text;if(cls)a.className=cls;return a;};
  const btn=(label,key,id,cls)=>{const b=el('button',label,cls);b.type='button';b.dataset[key]=id;return b;};
  const link=(label,href)=>{const a=el('a',label);a.href=href;return a;};
  const personLabel=id=>{const p=data.people[id];return p.title+' '+p.name+' ('+p.party+'–'+p.state+')';};
  function addContact(parent,p){const box=el('div',null,'office-links');box.append(link('D.C. '+p.phone,'tel:+1'+p.phone.replace(/\D/g,'')),link('Official office website ↗',p.site),link('Verify contact ↗',p.contactSource));parent.append(box);}
  const when=e=>e.date?pretty(e.date):e.start?pretty(e.start)+'–'+pretty(e.end):e.forecast?dateLabel(e.forecast):'No date';
  const actionsByAnchor=new Map(data.actionPlan.items.map(a=>[a.anchor,a]));
  const actionsByDetails=new Map(data.actionPlan.items.map(a=>[a.details,a]));
  const actionNumber=a=>a.step+(a.branch?'.'+a.branch:'')+' of '+data.actionPlan.steps;
  const dateLabel=f=>f.caption+' (rough estimate)';
  const futureIds=new Set(data.next.map(e=>e.id));
  const svgNS='http://www.w3.org/2000/svg';
  const svgEl=(name, attrs)=>{const a=document.createElementNS(svgNS,name);for(const [k,v] of Object.entries(attrs))a.setAttribute(k,v);return a;};
  const flow=el('section',null,'approval-flow');
  flow.style.width=flowWidth+'px';
  flow.setAttribute('aria-labelledby','approval-title');flowScroll.append(flow);
  const wires=svgEl('svg',{class:'approval-wires',width:flowWidth,height:1120,'aria-hidden':'true'});flow.append(wires);
  const defs=svgEl('defs',{});
  for(const kind of ['version','watch','influence']){
    const marker=svgEl('marker',{id:'arr-'+kind,markerWidth:7,markerHeight:7,refX:6,refY:3.5,orient:'auto'});
    marker.append(svgEl('path',{d:'M0,0 L7,3.5 L0,7 z',class:'arrow-'+kind}));defs.append(marker);
  }
  wires.append(defs);

  const flowNodes=data.process.nodes;
  for(const {id,code,left,top,title,body,tone} of flowNodes){
    const b=btn('','event','process-'+id,'flow-step '+tone);
    b.dataset.flowNode=id;b.id='flow-'+id;b.style.left=left+'px';b.style.top=top+'px';
    b.append(el('strong',code+' · '+title),el('span',body));flow.append(b);
  }
  const paths=data.process.edges;
  for(const {from_:from,to,path:d,code,label,left,top,tone:kind} of paths){
    const path=svgEl('path',{d,class:'decision-wire '+kind,'marker-end':'url(#arr-'+(kind==='forward'?'version':kind==='influence'?'influence':'watch')+')','data-from':from,'data-to':to,'data-code':code});
    wires.append(path);
    if(label){
      const tag=el('span',code+' · '+label,'flow-link '+kind);
      tag.style.left=left+'px';tag.style.top=top+'px';flow.append(tag);
    }
  }
  const pathText=el('ul',null,'flow-path-text');pathText.id='approval-paths';
  for(const {from_,to,label,code} of paths)pathText.append(el('li',code+' · '+flowById.get(from_).title+' → '+flowById.get(to).title+': '+label));
  flow.append(pathText);
  for(const {x,y,color} of data.process.junctions)wires.append(svgEl('circle',{cx:x,cy:y,r:3,fill:color}));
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
    if(e.processLink){
      const panel=el('div',null,'process-context');
      panel.append(el('strong',e.processLink.caption),el('p',e.processLink.explanation));
      for(const id of e.processLink.nodes){const n=flowById.get(id);panel.append(btn('Flow '+n.code+': '+n.title,'event','process-'+id,'plain'));}
      inspector.append(panel);
    }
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
  function showProcess(n){
    inspector.replaceChildren(el('p','FLOW NODE '+n.code,'eyebrow'),el('h2',n.title),el('p',n.body));
    if(n.id===data.process.current)inspector.append(el('p',data.process.position));
    const dated=all.filter(e=>e.processLink?.nodes.includes(n.id));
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
    if(n.tone!=='influence')inspector.append(document.createTextNode(' · '),btn('Open supporting record','event',n.event,'plain'));
  }
  function focusFlowItem(target){
    if(!target)return;
    closeEvidence();
    flowAccordion.open=true;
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
  const validRoute=id=>id===timeline||byId.has(id)||(id.startsWith('process-')&&flowById.has(id.slice(8)))||(id.startsWith('person-')&&!!data.people[id.slice(7)])||(/^edge-\d+$/.test(id)&&!!data.edges[+id.slice(5)]);
  const routeName=id=>id===timeline?'Timeline':id.startsWith('process-')?'Flow '+flowById.get(id.slice(8)).code:actionsByDetails.has(id)?'Action '+actionNumber(actionsByDetails.get(id)):id.startsWith('person-')?personLabel(id.slice(7)):byId.get(id)?.title??data.edges[+id.slice(5)]?.[4]??'Connection';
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
    }else if(id.startsWith('person-'))showPerson(id.slice(7));
    else if(id.startsWith('process-'))showProcess(flowById.get(id.slice(8)));
    else if(actionsByDetails.has(id))showAction(actionsByDetails.get(id));
    else record(byId.get(id)||byId.get('next-text'));
    for(const b of flow.querySelectorAll('[data-event]'))b.setAttribute('aria-pressed',String(b.dataset.event===id));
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
    if(b.dataset.flowJump)focusFlowItem(document.getElementById('flow-'+b.dataset.flowJump));
    if(b.dataset.person)navigate('person-'+b.dataset.person);
    if(b.dataset.association!==undefined)navigate('edge-'+b.dataset.association);
    if(b.dataset.entity)define(b.dataset.entity,b);
    if(b.dataset.close)b.closest('dialog').close();
    if(b.dataset.closeEvidence)closeEvidence();
    if(b.dataset.back)backTo(path.length-2);
  });
  save('replaceState');showRoute();
})();
