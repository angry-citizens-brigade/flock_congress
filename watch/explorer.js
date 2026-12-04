(() => {
  'use strict';
  const data=JSON.parse(document.getElementById('evidence').textContent);
  const all=[...data.events,...data.next];
  const byId=new Map(all.map(e=>[e.id,e]));
  const chart=document.getElementById('chart'), inspector=document.getElementById('inspector');
  const scroll=document.getElementById('scroll');
  const x0=205,x1=2165,chartWidth=x1+805,endY=1400;
  const day=s=>Date.parse(s+'T00:00:00Z')/86400000, start=day('2026-05-01'),end=day('2027-01-01');
  const x=s=>x0+(day(s)-start)*(x1-x0)/(end-start);
  const pretty=s=>new Date(s+'T00:00:00Z').toLocaleDateString('en-US',{month:'short',day:'numeric',timeZone:'UTC'});
  const el=(tag,text,cls)=>{const a=document.createElement(tag);if(text)a.textContent=text;if(cls)a.className=cls;return a;};
  const placed=(a,left,top)=>{a.style.left=left+'px';a.style.top=top+'px';chart.append(a);return a;};
  const btn=(label,key,id,cls)=>{const b=el('button',label,cls);b.type='button';b.dataset[key]=id;return b;};
  const link=(label,href)=>{const a=el('a',label);a.href=href;return a;};
  const when=e=>e.date?pretty(e.date):e.start?pretty(e.start)+'–'+pretty(e.end):e.forecast?e.forecast.caption:'Date unknown';
  const points=new Map();
  const svgNS='http://www.w3.org/2000/svg';
  const svgEl=(name, attrs)=>{const a=document.createElementNS(svgNS,name);for(const [k,v] of Object.entries(attrs))a.setAttribute(k,v);return a;};
  chart.style.width=chartWidth+'px';
  chart.style.setProperty('--chart-height',endY+'px');
  const svg=svgEl('svg',{class:'edges',width:chartWidth,height:endY,'aria-hidden':'true'});
  const defs=svgEl('defs',{});for(const type of ['version','reference','related','watch']){
    const m=svgEl('marker',{id:'arr-'+type,markerWidth:7,markerHeight:7,refX:6,refY:3.5,orient:'auto'});
    m.append(svgEl('path',{d:'M0,0 L7,3.5 L0,7 z',class:'arrow-'+type}));defs.append(m);
  }svg.append(defs);chart.append(svg);
  ['05','06','07','08','09','10','11','12'].forEach(m=>{
    const date='2026-'+m+'-01';placed(el('div',new Date(date+'T00:00:00Z').toLocaleDateString('en-US',{month:'short',timeZone:'UTC'}),'tick'),x(date),8);
  });
  placed(el('div','DATE UNKNOWN','undated'),x1,0);
  const line=placed(el('div','Baseline','today'),x(data.asOf),43);
  line.title='Reviewed through December 3, 2026';
  for(const [index,[id,name,sub,y]] of data.lanes.entries()){
    const lane=placed(el('div',null,'lane'),0,y-49);
    lane.style.height=((data.lanes[index+1]?.[3]??(endY+49))-y)+'px';
    lane.append(el('strong',name),el('small',sub));
    for(const e of data.events.filter(a=>a.lane===id)){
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
      if(!activity)nameBtn.append(el('small',e.authorEntity==='luna'?'Luna sponsored · drafting unknown':e.id==='removal-letter'?'Signers known · drafting unknown':'Line authorship unknown','auth-tag'));
      const left=activity||e.scheduled?px-308:px+15;
      if(e.scheduled)nameBtn.classList.add('activity-label');
      placed(nameBtn,left,py-22);
    }
  }
  const forecastY=data.lanes.find(a=>a[0]==='forecast')[3];
  for(const [i,e] of data.next.entries()){
    if(!e.forecast)continue;
    const f=e.forecast, px=x(f.start),py=forecastY+i*78;
    const bar=placed(btn('', 'event',e.id,'forecast-bar dotted'),px,py-8);
    bar.style.width=(x(f.end)-px+8)+'px';bar.setAttribute('aria-label',e.forecastLabel+' · '+f.caption+' · '+f.confidence);
    const label=btn('', 'event',e.id,'node-label activity-label forecast-label');
    label.append(el('span',e.forecastLabel),el('small',f.caption+' · '+f.confidence));
    placed(label,px-308,py-19);
  }
  const rail=placed(el('div',null,'rail'),x1+26,78);
  rail.append(el('small','DEPENDENCIES ONLY · NO DATES OR CHAMBER ORDER'));
  const flow=el('div',null,'future-flow');rail.append(flow);
  const cards=new Map();
  for(const e of data.next){
    const b=btn(e.title,'event',e.id,'future');
    b.classList.add(e.id==='next-text'?'future-start':e.id==='next-house'?'future-house':'future-senate');
    b.prepend(el('span',null,'symbol diamond dotted'));if(e.forecast){const label=el('span',e.title);label.append(el('small',e.forecast.caption));b.lastChild.remove();b.append(label);}flow.append(b);cards.set(e.id,b);
  }
  const routeBounds=chart.getBoundingClientRect();
  function cardPort(id, side){
    const r=cards.get(id).getBoundingClientRect();
    return [(side==='out'?r.right:r.left)-routeBounds.left, (r.top+r.bottom)/2-routeBounds.top];
  }
  const routePaths=[];
  for(const [i,[from,to,type,name,short]] of data.edges.entries()){
    const fromFuture=cards.has(from),toFuture=cards.has(to);
    const [ax,ay]=fromFuture?cardPort(from,'out'):points.get(from);
    const [bx,by]=toFuture?cardPort(to,'in'):points.get(to);
    const dx=bx-ax, sign=dx>=0?1:-1, pad=from==='luna-edits'?0:6;
    let route;
    if(fromFuture){
      const entry=ax+4,trunk=(ax+bx)/2-29, approach=bx-7;
      const turn=by>ay?1:-1;
      route='M'+entry+' '+ay+' H'+(trunk-12)+' Q'+trunk+' '+ay+' '+trunk+' '+(ay+turn*12)
       +' V'+(by-turn*12)+' Q'+trunk+' '+by+' '+(trunk+12)+' '+by+' H'+approach;
    }else if(toFuture){
      const railEntry=bx-18;
      route='M'+(ax+9)+' '+ay+' C'+(ax+dx*.58)+' '+ay+' '+(railEntry-95)+' '+by+' '+railEntry+' '+by+' H'+(bx-7);
    }else if(Math.abs(ay-by)<1){
      route='M'+ax+' '+ay+' Q'+((ax+bx)/2)+' '+(ay+72)+' '+(bx-7)+' '+by;
    }else{
      route='M'+(ax+sign*pad)+' '+ay+' C'+(ax+dx*.45)+' '+ay+' '+(bx-dx*.45)+' '+by+' '+(bx-sign*8)+' '+by;
    }
    const attrs={d:route,class:'edge '+type};
    if(type!=='related') attrs['marker-end']='url(#arr-'+type+')';
    const p=svgEl('path',attrs);
    const tip=svgEl('title',{});tip.textContent=name;p.append(tip);svg.append(p);
    routePaths.push({index:i,path:p,short,type,from,to,name});
  }
  // Keep the date positions fixed; move only edge captions into observed free space.
  const bounds=chart.getBoundingClientRect();
  function relativeRect(n){
    const b=n.getBoundingClientRect();
    return {left:b.left-bounds.left,top:b.top-bounds.top,right:b.right-bounds.left,bottom:b.bottom-bounds.top};
  }
  const occupied=[...chart.querySelectorAll('.node-label,.milestone,.activity,.forecast-bar,.future')]
    .map(relativeRect);
  const hit=(a,b)=>!(a.right+7<=b.left||a.left-7>=b.right||a.bottom+6<=b.top||a.top-6>=b.bottom);
  for(const {index,path,short,type,from,to,name} of routePaths){
    const chip=placed(btn(short,'association',String(index),'edge-label '+type),-900,0);
    chip.setAttribute('aria-label',short+': '+name);
    const size=chip.getBoundingClientRect(),len=path.getTotalLength();
    const futureEdge=cards.has(from);
    let spot=null;
    if(futureEdge){
      const [ax]=cardPort(from,'out'),[bx,by]=cardPort(to,'in');
      const left=(ax+bx-size.width)/2-2,top=by-size.height-8;
      spot={rect:{left,top,right:left+size.width,bottom:top+size.height},p:{x:left+size.width/2,y:by}};
    }
    if(!spot)for(const shift of [0,-17,17,-33,33,-52,52,-76,76,-105,105,-135,135]){
      for(const t of [.52,.64,.38,.76,.25,.87,.14,.96,.07]){
        const p=path.getPointAtLength(len*t);
        const rect={left:p.x-size.width/2,top:p.y+shift-size.height/2,
          right:p.x+size.width/2,bottom:p.y+shift+size.height/2};
        if(rect.left<x0+8||rect.right>x1-8||rect.top<50||rect.bottom>endY-15||occupied.some(b=>hit(rect,b)))continue;
        spot={rect,p};break;
      }
      if(spot)break;
    }
    if(!spot){
      for(let y=50;y<endY-35&&!spot;y+=34){
        const rect={left:x1-size.width-25,top:y,right:x1-25,bottom:y+size.height};
        if(!occupied.some(b=>hit(rect,b)))spot={rect,p:path.getPointAtLength(len*.5)};
      }
    }
    if(!spot){chip.remove();continue;}
    const {rect,p}=spot;chip.style.left=rect.left+'px';chip.style.top=rect.top+'px';occupied.push(rect);
    const dx=p.x-(rect.left+rect.right)/2,dy=p.y-(rect.top+rect.bottom)/2;
    if(!futureEdge&&Math.hypot(dx,dy)>12) svg.append(svgEl('path',{d:'M'+p.x+' '+p.y+' L'+((rect.left+rect.right)/2)+' '+((rect.top+rect.bottom)/2),class:'edge-leader'}));
  }
  function association(index,focus=true){
    const row=data.edges[index];if(!row)return;
    const [from,to,type,name,short]=row;
    inspector.replaceChildren(el('p','CONNECTION BETWEEN RECORDS','eyebrow'),el('h2',short),el('p',name));
    const list=el('ul');for(const id of [from,to]){
      const item=el('li');item.append(btn(byId.get(id).title,'event',id,'plain'));list.append(item);
    }inspector.append(el('h3','Inspect either record'),list);
    if(focus){history.replaceState(null,'','#edge-'+index);inspector.focus();}
  }
  function rich(parent,txt){
    const re=/\[\[([\w-]+)(?:\|([^\]]+))?\]\]/g;
    let m,pos=0;
    while((m=re.exec(txt))){parent.append(document.createTextNode(txt.slice(pos,m.index)));
      const def=data.terms[m[1]];
      parent.append(def?btn(m[2]||def.name,'entity',m[1],'term'):document.createTextNode(m[2]||m[1]));pos=re.lastIndex;}
    parent.append(document.createTextNode(txt.slice(pos)));return parent;
  }
  function record(e,focus=false){
    if(!e)return;
    inspector.replaceChildren(el('p',(e.date||e.start?when(e)+'  /  ':'')+e.status,'eyebrow'),el('h2',e.title));
    if(e.forecast){const box=el('p',null,'forecast-note');box.append(el('strong',e.forecast.caption+' · '+e.forecast.confidence+'. '),document.createTextNode(e.forecast.recheck));inspector.append(box);}
    const role=el('div',null,'attribution');
    for(const [label,val,person] of [['Public actor',e.actor,e.authorEntity],['Draft authorship',e.authorship,null]]){
      const box=el('div');box.append(el('small',label),person?btn(val,'entity',person,'term'):el('strong',val));role.append(box);
    }inspector.append(role,rich(el('p'),e.fact),el('h3','Why it matters'),rich(el('p'),e.why));
    if(e.terms.length){const wrap=el('div',null,'terms');wrap.append(el('span','Explain:'),...e.terms.map(t=>btn(data.terms[t].name,'entity',t,'term')));inspector.append(wrap);}
    const connections=data.edges.filter(([a,b])=>a===e.id||b===e.id);
    if(connections.length){const list=el('ul');for(const [a,b,type,name] of connections){const item=el('li');
      const other=byId.get(a===e.id?b:a);item.append(btn(other.title,'event',other.id,'plain'),document.createTextNode(' · '+name));list.append(item);}
      inspector.append(el('h3','Connections and what they mean'),list);}
    const links=el('ul',null,'sources');for(const [name,url] of e.sources){const li=el('li');li.append(link(name,url));links.append(li);}
    inspector.append(el('h3','Check the record'),links);
    for(const b of chart.querySelectorAll('[data-event]')){b.setAttribute('aria-pressed',String(b.dataset.event===e.id));}
    if(focus){history.replaceState(null,'','#'+e.id);inspector.focus();}
  }
  let origin=null;
  function define(id,trigger){
    const d=data.terms[id];if(!d)return;
    origin=trigger;
    let popup=document.getElementById('definition');
    if(!popup){
      popup=el('dialog');popup.id='definition';popup.setAttribute('aria-labelledby','term-name');
      popup.addEventListener('close',()=>origin?.focus());
      document.body.append(popup);
    }
    const h=el('h2',d.name);h.id='term-name';
    const close=btn('Close','close','now');close.classList.add('close');
    popup.replaceChildren(close,el('p','QUICK DEFINITION','eyebrow'),h,el('p',d.definition));
    if(d.url||d.page)popup.append(link(d.page?'Open public profile →':'Read the official text ↗',d.page||d.url));
    if(!popup.open)popup.showModal();
  }
  const comparison=document.getElementById('comparables-list');
  for(const item of data.comparables){const row=el('li');row.append(link(item.year,item.source),document.createTextNode(' · Text '+item.text+' · House '+item.house+' · Senate '+item.senate));comparison.append(row);}
  const records=document.getElementById('records');
  for(const e of all){const li=el('li');li.append(btn(when(e)+' · '+e.title,'event',e.id,'plain'),document.createTextNode(' — '+e.actor+'; '+e.authorship));records.append(li);}
  document.addEventListener('click',ev=>{
    const b=ev.target.closest('button');if(!b)return;
    if(b.dataset.event)record(byId.get(b.dataset.event),true);
    if(b.dataset.association!==undefined)association(Number(b.dataset.association));
    if(b.dataset.entity)define(b.dataset.entity,b);
    if(b.dataset.close)b.closest('dialog').close();
  });
  document.getElementById('jump').addEventListener('click',()=>{scroll.scrollLeft=scroll.clientWidth>700?scroll.scrollWidth:x('2026-12-01')-scroll.clientWidth*.38;scroll.focus();});
  const hash=location.hash.slice(1);
  if(/^edge-\d+$/.test(hash)&&data.edges[Number(hash.slice(5))])association(Number(hash.slice(5)),false);
  else record(byId.get(hash)||byId.get('next-text'));
})();
