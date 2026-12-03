(() => {
  const by = id => document.getElementById(id);
  const rails = '.md-rail,#fv22-toolrail,.bay-rail,.fvv-tools,.fv8-fab-tools';
  let active, forwarding = false, closingInspection = false;
  window.FervorFloatingTools={owns(prefix){if(prefix==='ms'&&closingInspection)return true;return !!active && !active.inline && active.rail.matches(prefix==='ms'?'#ms-body .md-rail':prefix==='md'?'.md-rail[aria-label="Modeling tools"]':'#fv22-toolrail');}};
  const usable = el => !!el?.getClientRects().length && getComputedStyle(el).visibility !== 'hidden';
  function run(action) {
    forwarding = true;
    try { action(); } finally { forwarding = false; }
  }
  function close(refocus = false) {
    if (!active) return;
    const {panel, trigger, rail, restore, observer, layout} = active;
    active = null;
    observer.disconnect(); layout.disconnect();
    restore?.();
    panel.remove();
    rail.removeAttribute('data-tool-panel-open');
    if (refocus && usable(trigger)) trigger.focus({preventScroll:true});
  }
  function position() {
    if (!active || active.inline) return;
    const {rail,panel,trigger} = active;
    if (!usable(trigger) || !rail.classList.contains('fv-rail-floating')) { close(); return; }
    const box = rail.getBoundingClientRect(), anchor = trigger.getBoundingClientRect();
    const w = panel.offsetWidth, h = panel.offsetHeight;
    const x = box.right+w+10 <= innerWidth ? box.right+8 : box.left-w-8;
    panel.style.left = Math.max(6,Math.min(innerWidth-w-6,x))+'px';
    panel.style.top = Math.max(6,Math.min(innerHeight-h-6,anchor.top))+'px';
  }
  function show(trigger,rail,title,inspector,inline,content,actions=[]) {
    const panel = document.createElement('section');
    panel.className='fv-tool-settings'; panel.setAttribute('role','region');panel.setAttribute('aria-label',title+' settings');
    const head=document.createElement('header'),label=document.createElement('strong'),dismiss=document.createElement('button');
    label.textContent=title; dismiss.type='button';dismiss.textContent='×';dismiss.setAttribute('aria-label','Close '+title+' settings');
    head.append(label,dismiss);panel.append(head);dismiss.onclick=()=>close(true);
    // Keep delegated tool handlers on their original inspector whenever possible.
    const host=inline ? inspector : rail.parentElement;
    host.append(panel);
    let restore;
    if(content) {
      const marker=document.createElement('template');content.before(marker);
      const hidden=content.hidden;content.hidden=false;panel.append(content);
      restore=()=>{marker.replaceWith(content);content.hidden=hidden;};
    }
    for(const [name,action] of actions){
      const b=document.createElement('button');b.type='button';b.className='fv-tool-command';b.textContent=name;
      b.onclick=()=>{close(true);run(action);};panel.append(b);
    }
    if(!inline) {panel.setAttribute('popover','manual');panel.showPopover();}
    else panel.classList.add('fv-tool-inline');
    rail.setAttribute('data-tool-panel-open','');
    const observer=new MutationObserver(()=>{if(!usable(rail)||(!inline&&!rail.classList.contains('fv-rail-floating')))close();else position();});
    observer.observe(rail,{attributes:true,attributeFilter:['class','style']});
    const layout=new ResizeObserver(position);layout.observe(rail);layout.observe(panel);
    active={trigger,rail,panel,restore,inline,observer,layout};position();
    if(trigger.matches(':focus-visible'))dismiss.focus({preventScroll:true});
  }
  const modelPages={measure:'measure',section:'section',orbit:'orbit',pan:'orbit',transform:'transform',sculpt:'sculpt',cut:'cut',emboss:'emboss',ring:'ring',pose:'pose'};
  const stitchTabs={select:'layers',pan:'view',marquee:'layers',nodes:'layers',start:'sequence',note:'tools',brush:'draw',erase:'draw',line:'draw',text:'create','sl-shapes':'create','sl-align':'layers','sl-layers':'layers','sl-order':'order','sl-audit':'sequence'};
  function route(trigger,rail) {
    const model=rail.closest('#ms-body'), builder=!model&&rail.matches('.md-rail'), stitch=rail.id==='fv22-toolrail';
    const inspector=model?by('ms-panel'):builder?by('md-inspector'):stitch?by('sl-inspector'):rail.matches('.bay-rail')?by('bay-inspector'):null;
    const toggle=by(model?'ms-panel-toggle':builder?'md-inspector-toggle':'sl-inspector-toggle');
    const open=model ? !inspector.hidden : (builder||stitch) ? toggle.getAttribute('aria-expanded')==='true' && usable(inspector) : usable(inspector);
    const floating=rail.classList.contains('fv-rail-floating');
    const id=trigger.id, tool=trigger.dataset.msTool||trigger.dataset.moldTool||trigger.dataset.tool||id;
    const name=trigger.querySelector('small,span')?.textContent.trim()||trigger.getAttribute('aria-label')||trigger.textContent.trim()||trigger.title;
    const tap=()=>trigger.click();
    const original=()=>run(tap);
    const fold=()=>{if(!open&&toggle?.getAttribute('aria-expanded')==='true')run(()=>toggle.click());};
    const place=(content,title=name,actions=[])=>show(trigger,rail,title,inspector,open,content,actions);
    if(model&&trigger.dataset.viewSection){
      const key=trigger.dataset.viewSection,content=by('ms-view-'+key);
      if(open||!floating){
        run(()=>by('ms-subnav').querySelector('[data-ms-select="orbit"]').click());
        if(inspector.hidden)run(()=>toggle.click());
        content.scrollIntoView({block:'nearest'});
        const control=content.querySelector('input,select')||content;
        if(control===content)control.tabIndex=-1;
        control.focus({preventScroll:true});
      }else place(content,name);
      return true;
    }
    if(!floating&&!open)return false;
    if(model && id==='ms-material-tool'){
      if(open){run(()=>by('ms-subnav').querySelector('[data-ms-select="material"]').click());return true;}
      FervorMaterialPicker.mount();FervorMaterialPicker.sync('ms');
      const picker=by('ms-material-picker');if(!picker)return false;
      place(picker,'Materials');return true;
    }
    if((model||builder)&&id.endsWith('-light-tool')){
      if(model&&open){run(()=>by('ms-subnav').querySelector('[data-ms-select="light"]').click());return true;}
      // Reuse one lighting host per workspace so all its controls share the native light state.
      const prefix=model?'ms':'md';
      let host=by(prefix+'-rail-light');
      if(!host){host=document.createElement('div');host.id=prefix+'-rail-light';host.hidden=true;rail.parentElement.append(host);}
      MoldLook.inlineLight(prefix,host);place(host,'Lighting');host.querySelector('h2')?.remove();return true;
    }
    if(model&&(modelPages[tool]||id==='ms-symmetry-tool')){
      const key=modelPages[tool]||'sculpt';
      if(tool==='pan'||id==='ms-symmetry-tool')original();
      else if(tool==='measure'||tool==='section')original();
      else run(()=>by('ms-subnav').querySelector('[data-ms-select="'+key+'"]').click());
      if(!open){fold();place(inspector.querySelector('[data-ms-pane="'+key+'"]'));
        if(tool==='measure'||tool==='section'){
          const restore=active.restore;
          active.restore=()=>{restore();closingInspection=true;
            try{run(()=>by('ms-subnav').querySelector('[data-ms-select="orbit"]').click());}
            finally{closingInspection=false;}
          };
        }
      }
      return true;
    }
    if(builder && (trigger.dataset.moldTool||['md-handle-tool','md-library','md-emboss'].includes(id))){
      original();
      const which=id==='md-handle-tool'?'md-handles-pane':id==='md-library'?'md-shape-library':id==='md-emboss'?'md-emboss-section':tool==='sculpt'?'md-clay-controls':'md-shape-pane';
      if(!open){fold();place(by(which));}
      else if(which==='md-shape-pane'&&by(which).hidden)run(()=>by('md-mold-tab').click());
      return true;
    }
    if(stitch && (id==='sl-shapes'||id==='sl-align')){
      original();
      const native=rail.closest('#stitch-lab').querySelector('.sl-flyout');
      if(!native.hidden){
        place(native,name);const session=active,restore=session.restore;
        session.restore=()=>{restore();native.querySelector('.sl-x')?.click();};
        native.addEventListener('click',()=>queueMicrotask(()=>{if(active===session&&native.hidden)close(true);}),{once:true});
      }
      return true;
    }
    if(stitch&&stitchTabs[tool]){
      const tab=by('tab-'+stitchTabs[tool]);
      if(trigger.dataset.tool)original();
      else if(open)original();
      run(()=>{window.FervorWorkspace.goToStage(tab.dataset.group);tab.click();});
      if(!open){fold();place(by('panel-'+stitchTabs[tool]),name,trigger.dataset.tool?[]:[[name,tap]]);}
      return true;
    }
    // Tools without an inspector page keep their normal one-step action there.
    if(open||!floating)return false;
    const actions=[[trigger.title||name,tap]];
    const other=rail.querySelector(id.endsWith('undo')?'[id$="redo"]':id.endsWith('redo')?'[id$="undo"]':'.not-a-tool');
    if(other&&!other.disabled)actions.push([other.textContent.trim(),()=>other.click()]);
    place(null,name,actions);return true;
  }
  document.addEventListener('click',e=>{
    if(forwarding)return;
    if(active&&!active.panel.contains(e.target)&&e.target.closest('#ms-panel-toggle,#md-inspector-toggle,#sl-inspector-toggle,[data-ms-select],[data-ms-page]'))close();
    const b=e.target.closest?.('button'),rail=b?.closest(rails);
    if(!rail||b.disabled||rail.hasAttribute('data-arranging')||b.matches('.fv-rail-resizer,.fv-tool-more,.md-tool-arrange'))return;
    if(e.target.closest('.fv-tool-settings'))return;
    if(active?.trigger===b){close(true);e.stopImmediatePropagation();e.preventDefault();return;}
    close();
    if(route(b,rail)){e.stopImmediatePropagation();e.preventDefault();}
  },true);
  document.addEventListener('pointerdown',e=>{
    if(!active||active.panel.contains(e.target)||active.trigger.contains(e.target))return;
    if(active.trigger.matches('[data-ms-tool="measure"],[data-ms-tool="section"]')&&e.target.closest('#ms-stage'))return;
    // Canvas gestures use the current tool and may continue with its settings open.
    if(!active.inline||active.rail.contains(e.target)||e.target.closest('nav,header,.md-tabs,.sl-tabs,.sl-stages'))close();
  },true);
  document.addEventListener('keydown',e=>{if(active&&e.key==='Escape'){e.preventDefault();e.stopImmediatePropagation();close(true);}},true);
  document.addEventListener('click',e=>{if(active&&e.target.closest('#ms-panel-toggle,#md-inspector-toggle,#sl-inspector-toggle'))close();});
  for(const type of ['resize','scroll'])window.addEventListener(type,position,true);
  window.addEventListener('fervor:workspace-change',()=>close());
})();

(() => {
 const tip=document.createElement('div');tip.id='fv-connection-tip';tip.setAttribute('popover','manual');tip.setAttribute('role','tooltip');
 document.body.append(tip);
 function describe(e){
   const status=e.target.closest?.('.fv85-save-status');if(!status)return;
   tip.textContent=status.getAttribute('aria-label');tip.showPopover();
   const rect=status.getBoundingClientRect();
   tip.style.left=Math.max(4,Math.min(innerWidth-tip.offsetWidth-4,rect.left))+'px';
   tip.style.top=Math.min(innerHeight-tip.offsetHeight-4,rect.bottom+4)+'px';
 }
 function hide(){if(tip.matches(':popover-open'))tip.hidePopover();}
 for(const event of ['pointerover','focusin'])document.addEventListener(event,describe,true);
 for(const event of ['pointerout','focusout'])document.addEventListener(event,e=>{if(e.target.closest?.('.fv85-save-status'))hide();},true);
 window.addEventListener('fervor:workspace-change',hide);
 for(const event of ['online','offline'])window.addEventListener(event,()=>{if(tip.matches(':popover-open')){const s=document.querySelector('.fv85-save-status:is(:hover,:focus)');if(s)describe({target:s});}});
})();
