/* Keep the actual tool buttons and their editor event handlers when undocking. */
(() => {
  const selector='#fv22-toolrail,.fvv-tools,.md-rail,.bay-rail,.fv8-fab-tools';
  const controllers=new Map();
  const keyboard=new WeakMap();
  window.addEventListener('keydown',e=>{const handle=keyboard.get(e.target);if(handle)handle(e);},true);
  let serial=0;
  function attach(rail){
    if(controllers.has(rail))return;
    const grip=document.createElement('span'),id='fv-grip-pattern-'+(++serial);
    grip.className='fv-rail-grip';grip.tabIndex=0;grip.setAttribute('role','button');
    grip.innerHTML='<svg viewBox="0 0 36 10" aria-hidden="true"><g fill="currentColor"><circle cx="10" cy="5" r="1.8"/><circle cx="18" cy="5" r="1.8"/><circle cx="26" cy="5" r="1.8"/></g></svg>';
    rail.prepend(grip);
    let slot=null,drag=null,prior=new Map(),x=0,y=0;
    const resize=document.createElement('button');resize.type='button';resize.className='fv-rail-resizer';resize.hidden=true;resize.title='Drag to resize floating toolbar';resize.setAttribute('aria-label',resize.title);resize.textContent='↘';rail.append(resize);
    const modelRail=rail.matches('#fv22-toolrail,.md-rail');
    let sizing=null;resize.onpointerdown=e=>{if(!slot||e.button!==0)return;e.preventDefault();e.stopPropagation();const b=rail.getBoundingClientRect();sizing={id:e.pointerId,x:e.clientX,y:e.clientY,w:b.width,h:b.height};resize.setPointerCapture(e.pointerId);};resize.onpointermove=e=>{if(!sizing||sizing.id!==e.pointerId)return;if(!modelRail)style('width',Math.max(48,Math.min(innerWidth-x-6,sizing.w+e.clientX-sizing.x))+'px');style('height',Math.max(80,Math.min(innerHeight-y-6,sizing.h+e.clientY-sizing.y))+'px');};resize.onpointerup=resize.onpointercancel=()=>sizing=null;
    resize.onkeydown=e=>{if(!slot||!e.key.startsWith('Arrow'))return;e.preventDefault();e.stopPropagation();const b=rail.getBoundingClientRect();if(!modelRail)style('width',Math.max(48,Math.min(innerWidth-x-6,b.width+({ArrowRight:12,ArrowLeft:-12}[e.key]||0)))+'px');style('height',Math.max(80,Math.min(innerHeight-y-6,b.height+({ArrowDown:12,ArrowUp:-12}[e.key]||0)))+'px');};
    function label(){grip.title=slot?'Drag to move · double-click or press Enter to dock':'Drag to detach toolbar · press Enter to float';grip.setAttribute('aria-label',grip.title);grip.setAttribute('aria-pressed',String(!!slot));}
    function style(name,value){
      if(!prior.has(name))prior.set(name,[rail.style.getPropertyValue(name),rail.style.getPropertyPriority(name)]);
      rail.style.setProperty(name,value,'important');
    }
    function move(left,top){
      const box=rail.getBoundingClientRect();
      x=Math.max(0,Math.min(innerWidth-box.width,left));y=Math.max(0,Math.min(innerHeight-box.height,top));
      style('left',x+'px');style('top',y+'px');
      const actual=rail.getBoundingClientRect();
      if(Math.abs(actual.x-x)>.5)style('left',(2*x-actual.x)+'px');
      if(Math.abs(actual.y-y)>.5)style('top',(2*y-actual.y)+'px');
      const home=slot.getBoundingClientRect();
      slot.toggleAttribute('data-near',Math.hypot(x-home.left,y-home.top)<=32);
    }
    function detach(){
      if(slot)return;
      const b=rail.getBoundingClientRect(),cs=getComputedStyle(rail);
      slot=document.createElement('span');slot.className='fv-rail-slot';slot.setAttribute('aria-hidden','true');
      for(const key of ['grid-area','order','align-self','position','top','left','margin'])slot.style.setProperty(key,cs.getPropertyValue(key));
      Object.assign(slot.style,{width:b.width+'px',height:b.height+'px',flex:'0 0 '+(getComputedStyle(rail.parentElement).flexDirection.startsWith('column')?b.height:b.width)+'px',pointerEvents:'none'});
      rail.before(slot);rail.classList.add('fv-rail-floating');resize.hidden=false;
      for(const [k,v] of Object.entries({position:'fixed',inset:'auto',margin:'0',width:b.width+'px',height:b.height+'px','min-height':'0','max-height':'calc(100dvh - 12px)','max-width':'100vw','box-sizing':'border-box','z-index':'2000','overflow-y':'auto'}))style(k,v);
      if(modelRail){style('width','70px');style('height',Math.min(innerHeight-12,Math.max(260,Math.min(580,b.height)))+'px');}
      move(b.left,b.top);label();
    }
    function dock(){
      if(!slot)return;
      for(const [k,[v,priority]] of prior){if(v)rail.style.setProperty(k,v,priority);else rail.style.removeProperty(k);}
      prior.clear();slot.remove();slot=null;rail.classList.remove('fv-rail-floating');resize.hidden=true;label();
    }
    grip.addEventListener('pointerdown',e=>{
      if(e.button!==0||drag)return;
      const b=rail.getBoundingClientRect();drag={id:e.pointerId,sx:e.clientX,sy:e.clientY,dx:e.clientX-b.left,dy:e.clientY-b.top,moved:false};
      try{grip.setPointerCapture(e.pointerId);}catch{}e.preventDefault();e.stopPropagation();
    });
    grip.addEventListener('pointermove',e=>{
      if(!drag||drag.id!==e.pointerId)return;
      if(!drag.moved && Math.hypot(e.clientX-drag.sx,e.clientY-drag.sy)<5)return;
      drag.moved=true;detach();move(e.clientX-drag.dx,e.clientY-drag.dy);e.preventDefault();
    });
    function finish(e){
      if(!drag||drag.id!==e.pointerId)return;
      const moved=drag.moved;drag=null;
      if(moved && (e.type==='pointercancel'||slot?.hasAttribute('data-near')))dock();
    }
    for(const event of ['pointerup','pointercancel','lostpointercapture'])grip.addEventListener(event,finish);
    grip.addEventListener('click',e=>e.stopPropagation());
    grip.addEventListener('dblclick',e=>{e.preventDefault();dock();});
    keyboard.set(grip,e=>{
      if(['Enter',' '].includes(e.key)){if(slot)dock();else{detach();move(x+44,y+16);}}
      else if(slot&&e.key==='Escape')dock();
      else if(slot&&e.key.startsWith('Arrow'))move(x+({ArrowLeft:-12,ArrowRight:12}[e.key]||0),y+({ArrowUp:-12,ArrowDown:12}[e.key]||0));
      else return;
      e.preventDefault();e.stopImmediatePropagation();
    });
    controllers.set(rail,()=>{if(slot){if(!rail.getClientRects().length)dock();else move(x,y);}});label();
  }
  const scan=()=>document.querySelectorAll(selector).forEach(attach);
  function install(){
  scan();new MutationObserver(events=>{if(events.some(e=>Array.from(e.addedNodes).some(n=>n.nodeType===1&&(n.matches(selector)||n.querySelector(selector)))))scan();}).observe(document.body,{childList:true,subtree:true});
  }
  if(document.readyState==='loading')document.addEventListener('DOMContentLoaded',install,{once:true});else install();
  for(const event of ['resize','fervor:workspace-change'])window.addEventListener(event,()=>requestAnimationFrame(()=>controllers.forEach(check=>check())));
})();
