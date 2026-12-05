{{FV:file:studio/mold/mold-panel-width.js}}
(() => {
  function setup(rail,stitch){
    if(!rail || rail.querySelector('.md-tool-list'))return;
    function historyButton(redo){
      if(!stitch)return rail.querySelector('#'+(rail.closest('#ms-body')?'ms':'md')+(redo?'-redo':'-undo'));
      const b=document.createElement('button');b.type='button';b.className='sl-tool';b.disabled=true;
      b.id=redo?'sl-history-redo':'sl-history-undo';const label=redo?'Redo':'Undo';
      b.setAttribute('aria-label',label);b.title=label+' embroidery edit';
      b.innerHTML='<svg viewBox="0 0 24 24" width="19" height="19" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><g'+(redo?' transform="translate(24 0) scale(-1 1)"':'')+'><path d="M4 9h9a6 6 0 0 1 0 12M4 9l5-5M4 9l5 5"/></g></svg><span>'+label+'</span>';
      b.onclick=()=>window.FervorWorkspace.undoEdit(redo);return b;
    }
    const undo=historyButton(false),redo=historyButton(true);rail.classList.add('fv-custom-tools');
    const list=document.createElement('div'),history=document.createElement('div');
    list.className='md-tool-list';history.className='md-tool-history';
    history.setAttribute('role','group');history.setAttribute('aria-label','Edit history');
    const tools=[...rail.querySelectorAll('button.sl-tool:not(.fv-tool-more)')].filter(b=>b!==undo&&b!==redo);
    const key=b=>b.id||b.dataset.moldTool||b.dataset.msTool||b.dataset.tool, store=stitch?'fv-stitch-toolbar-order-v1':rail.closest('#ms-body')?'fv-model-toolbar-order-v1':'fv-mold-toolbar-order-v1';
    let order=[];try{const saved=JSON.parse(localStorage.getItem(store));if(Array.isArray(saved))order=saved;}catch{}
    const ordered=order.map(k=>tools.find(b=>key(b)===k)).filter(Boolean);
    list.append(...new Set([...ordered,...tools]));history.append(undo,redo);
    for(const leftover of rail.querySelectorAll('.fv-tool-more,.fv-tool-popover,.sl-rail-gap'))leftover.remove();
    const edit=document.createElement('button');edit.type='button';edit.className='md-tool-arrange';
    let arranging=false,drag=null;
    function arrange(on){
      arranging=on;edit.textContent=on?'Done':'Arrange';edit.setAttribute('aria-pressed',String(on));
      edit.setAttribute('aria-label',on?'Done':'Arrange tools');
      rail.toggleAttribute('data-arranging',on);
      tools.forEach(button=>button.draggable=!on);
    }
    edit.title='Drag tools to reorder, or focus a tool and use the arrow keys';
    edit.onclick=()=>arrange(!arranging);arrange(false);
    rail.append(edit);
    rail.append(list,history);
    const resize=rail.querySelector('.fv-rail-resizer');if(resize){rail.append(resize);resize.textContent='↕';resize.title='Resize toolbar height';resize.setAttribute('aria-label',resize.title);}
    function save(){try{localStorage.setItem(store,JSON.stringify([...list.children].map(key)));}catch{}}
    list.addEventListener('click',e=>{if(arranging){e.stopImmediatePropagation();e.preventDefault();}},true);
    list.addEventListener('pointerdown',e=>{
      const b=e.target.closest('button');
      if(!arranging||!b||e.button!==0)return;
      drag={b,id:e.pointerId};list.setPointerCapture(e.pointerId);e.preventDefault();
    });
    const horizontal=()=>getComputedStyle(list).flexDirection==='row';
    function moveAt(button,x,y){
      const row=horizontal(),bounds=list.getBoundingClientRect();
      const pos=row?x:y,start=row?bounds.left:bounds.top,end=row?bounds.right:bounds.bottom;
      const shift=pos<start+18?-10:pos>end-18?10:0;
      if(row)list.scrollLeft+=shift;else list.scrollTop+=shift;
      const target=document.elementFromPoint(x,y)?.closest('button');
      if(target?.parentNode!==list||target===button)return;
      const box=target.getBoundingClientRect();
      const before=pos<(row?box.left+box.width/2:box.top+box.height/2);
      list.insertBefore(button,before?target:target.nextElementSibling);
    }
    list.addEventListener('pointermove',e=>{
      if(drag?.id===e.pointerId)moveAt(drag.b,e.clientX,e.clientY);
    });
    let draggedTool=null;
    list.addEventListener('dragstart',e=>{
      const button=e.target.closest('button');if(arranging||button?.parentNode!==list)return;
      draggedTool=button;e.dataTransfer.effectAllowed='move';e.dataTransfer.setData('text/plain',key(button));
    });
    list.addEventListener('dragover',e=>{if(draggedTool){e.preventDefault();e.dataTransfer.dropEffect='move';}});
    list.addEventListener('drop',e=>{
      if(!draggedTool)return;
      e.preventDefault();moveAt(draggedTool,e.clientX,e.clientY);save();
    });
    list.addEventListener('dragend',()=>{draggedTool=null;});
    list.addEventListener('lostpointercapture',()=>{if(drag)save();drag=null;});
    list.addEventListener('keydown',e=>{
      if(!arranging&&!(stitch&&e.altKey))return;
      if(e.key==='Escape'){e.preventDefault();arrange(false);edit.focus();return;}
      const b=e.target.closest('button'),up=e.key==='ArrowUp'||e.key==='ArrowLeft';
      if(!b||(!up&&e.key!=='ArrowDown'&&e.key!=='ArrowRight'))return;
      e.preventDefault();e.stopPropagation();
      const other=up?b.previousElementSibling:b.nextElementSibling;
      if(other){if(up)list.insertBefore(b,other);else list.insertBefore(other,b);b.focus();save();}
    });

  }
  function install(){
    setup(document.querySelector('.md-rail[aria-label="Modeling tools"]'),false);
    setup(document.getElementById('fv22-toolrail'),true);
    setup(document.querySelector('#ms-body .md-rail'),false);
    window.FervorMVPEmbroidery?.sync();
  }
  if(document.readyState==='loading')document.addEventListener('DOMContentLoaded',install);else install();
})();

// Model Output uses the same checked geometry, plans and writers as the Export menu.
(() => {
  const pane = document.getElementById('ms-export-settings');
  const field = name => pane.querySelector('[data-output="' + name + '"]');
  const button = name => pane.querySelector('[data-action="' + name + '"]');
  const rows = pane.querySelector('tbody').rows;
  const M = MoldMaterialGuide;
  const decimal = new Intl.NumberFormat(undefined, {maximumFractionDigits: 2});
  let size, revision = 0, costRequest = 0;

  function current() { return window.FervorMoldStudio?.materialDefinition(); }
  function setDimensions(row, values) {
    values.forEach((v, i) => { row.cells[i + 1].textContent = decimal.format(v); });
  }

  async function refreshCost() {
    const request = ++costRequest, model = current();
    const active = () => request === costRequest && current()?.id === model.id && !pane.hidden;
    if (!model || pane.hidden) return;
    field('cost').textContent = 'Looking up this model’s edition…';
    try {
      const {costPlan} = await FervorObjectEngine.meta('mold', model.id);
      if (!active()) return;
      if (!costPlan) {
        field('cost').textContent = 'Enter supplier rates or a quotation to compare the total for 1–50 pieces.';
        return;
      }
      const snapshot = await M.snapshot('ms');
      if (!active()) return;
      const report = await MoldEconomics.currentReport(snapshot.faces, snapshot.config);
      if (!active()) return;
      const route = report?.selectedRoute || report?.lowestCostRoute;
      if (route) {
        const money = new Intl.NumberFormat(undefined, {style:'currency', currency: report.currency});
        field('cost').textContent = (report.selectedRoute ? 'Selected route' : 'Lowest entered cost') +
          ' · ' + route.supplier + ' · ' + route.process + ' · ' + money.format(route.total) +
          ' for ' + route.quantity + ' · ' + money.format(route.total / route.quantity) + ' each · ' + route.source;
      } else {
        field('cost').textContent = report?.routes ? 'Edition of ' + report.quantity +
          ' · Add missing rates or supplier confirmation to get a total.' : 'Review the rates for the current geometry and material.';
      }
    } catch (error) { if (active()) field('cost').textContent = error.message; }
  }

  function paint() {
    if (pane.hidden || !size) return;
    const model = current();
    if (!model) return;
    const config = model.fabrication, profile = M.profiles[config?.id];
    field('name').textContent = model.name;
    setDimensions(rows[0], size);
    rows[1].hidden = !config;
    if (config) setDimensions(rows[1], M.dimensions(size, config));
    field('material').textContent = profile?.name || 'Unassigned';
    field('process').textContent = profile?.group || 'Choose a making material';
    field('calibration').textContent = config ? (config.confirmed ? 'Recorded · ' + config.basis : 'Uncalibrated') : '—';
    field('fit').textContent = config ? M.fit(size, config, MoldFabrication.current()).label : '';
    for (const name of ['process','calibration']) {
      field(name).hidden = !config;
      field(name).previousElementSibling.hidden = !config;
    }
    button('material').hidden = !config;
    button('material').textContent = config ? 'Materials & making settings' : 'Choose making material';
    button('package').textContent = config ? 'Download fabrication ZIP' : 'Choose material for fabrication ZIP';
    field('review').replaceChildren();
    field('status').textContent = '';
    refreshCost();
  }

  async function review() {
    const ticket = revision, modelId = current()?.id;
    const result = field('review');
    result.textContent = 'Checking the model…';
    const snap = await M.snapshot('ms');
    if (ticket !== revision || modelId !== current()?.id || pane.hidden) return;
    const screening = snap.config ? M.check(snap.faces, snap.config, snap.device, snap.nominal) : null;
    const mesh = screening?.mesh || FervorObjectInspect.connectivity(snap.faces);
    const measured = MoldEconomics.measure(snap.faces, null, mesh);
    const facts = document.createElement('dl');
    facts.className = 'ms-output-facts';
    function fact(label, value) {
      const dt = document.createElement('dt'), dd = document.createElement('dd');
      dt.textContent = label; dd.textContent = value; facts.append(dt, dd);
    }
    fact('Mesh shells', decimal.format(mesh.shells));
    fact('Triangles', decimal.format(mesh.faces));
    fact('Open edges', decimal.format(mesh.boundary));
    if (mesh.nonmanifold) fact('Non-manifold edges', decimal.format(mesh.nonmanifold));
    if (mesh.reversed) fact('Inconsistent edges', decimal.format(mesh.reversed));
    if (mesh.degenerate) fact('Degenerate faces', decimal.format(mesh.degenerate));
    fact('Material volume', measured.volume == null ? 'Requires a closed solid' : decimal.format(measured.volume) + ' cm³');
    fact('Surface area', decimal.format(measured.area) + ' cm²');
    const note = document.createElement('p');
    if (screening) {
      const r = screening;
      fact('Wall target', decimal.format(r.target) + ' mm');
      fact('Thinnest sample', r.sample.minimum == null ? 'Unavailable' : decimal.format(r.sample.minimum) + ' mm');
      note.textContent = r.failures.length ? 'Fabrication ZIP blocked. ' + r.failures.join(' ') :
        'Digital checks passed. Confirm the sampled walls and allowances with your fabricator.';
    } else {
      note.textContent = 'Choose a making material to check the wall target and compensated size.';
    }
    result.replaceChildren(facts, note);
  }

  const actions = {
    material: () => FervorMaterialPicker.open('ms'),
    cost: () => FervorCostPlanner.open(),
    tools: () => MoldProcessTools.open(),
    pdf: () => FervorSpecForm.open(),
    review,
    package: async () => {
      if (!current()?.fabrication) return FervorMaterialPicker.open('ms');
      const snap = await M.snapshot('ms');
      field('status').textContent = 'Checking geometry and preparing files…';
      const {blob} = await M.packet(snap.name, snap.faces, snap.config, snap.device, snap.nominal, {includeCosts:true});
      FervorFiles.download(blob, snap.name + '-fabrication-REVIEW.zip');
      field('status').textContent = 'Fabrication ZIP downloaded.';
    }
  };
  for (const [name, action] of Object.entries(actions)) {
    const control = button(name);
    control.onclick = async () => {
      control.disabled = true;
      try { await action(); }
      catch (error) { field(name === 'review' ? 'review' : 'status').textContent = error.message; }
      finally { control.disabled = false; }
    };
  }
  let wasHidden = pane.hidden;
  new MutationObserver(() => {
    if (wasHidden === pane.hidden) return;
    wasHidden = pane.hidden; revision++; costRequest++; paint();
  }).observe(pane, {attributes:true, attributeFilter:['hidden']});
  window.addEventListener('fervor:cost-plan-saved', event => { if (event.detail === current()?.id) refreshCost(); });
  window.FervorModelOutput = {update(dimensions) { size = dimensions; revision++; paint(); }};
})();

{{FV:file:studio/mold/inspection.js}}
{{FV:file:studio/suite/suite-panels.js}}
(() => {
  const by = id => document.getElementById(id);
  const rails = '.md-rail,#fv22-toolrail,.bay-rail,.fvv-tools,.fv8-fab-tools';
  let active, forwarding = false, closingInspection = false;
  window.FervorFloatingTools={owns(prefix){if(prefix==='ms'&&closingInspection)return true;return !!active && !active.inline && active.rail.matches(prefix==='ms'?'#ms-body .md-rail':prefix==='md'?'.md-rail[aria-label="Modeling tools"]':'#fv22-toolrail');}};
  const compactTools = matchMedia('(max-width:900px)');
  const usesMenu = rail => compactTools.matches || rail.classList.contains('fv-rail-floating');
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
    trigger.setAttribute('aria-expanded','false');
    rail.removeAttribute('data-tool-panel-open');
    if (refocus && usable(trigger)) trigger.focus({preventScroll:true});
  }
  function position() {
    if (!active || active.inline) return;
    const {rail,panel,trigger} = active;
    if (!usable(trigger) || !usesMenu(rail)) { close(); return; }
    const box = rail.getBoundingClientRect(), anchor = trigger.getBoundingClientRect();
    const bottomBar = compactTools.matches && !rail.classList.contains('fv-rail-floating');
    if (bottomBar) {
      const above = box.top - 12, below = innerHeight - box.bottom - 12;
      panel.style.maxHeight = Math.max(88, Math.max(above, below))+'px';
      const left = anchor.left + (anchor.width - panel.offsetWidth)/2;
      panel.style.left = Math.max(6,Math.min(innerWidth-panel.offsetWidth-6,left))+'px';
      panel.style.top = Math.max(6,Math.min(innerHeight-panel.offsetHeight-6,
        above >= below ? box.top-panel.offsetHeight-6 : box.bottom+6))+'px';
      return;
    }
    panel.style.removeProperty('max-height');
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
    // The detached popover needs a visible owner even when its inspector is closed.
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
    trigger.setAttribute('aria-expanded','true');
    rail.setAttribute('data-tool-panel-open','');
    const observer=new MutationObserver(()=>{if(!usable(rail)||(!inline&&!usesMenu(rail)))close();else position();});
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
    const inspectorWasOpen=model ? !inspector.hidden : (builder||stitch) ? toggle.getAttribute('aria-expanded')==='true' && usable(inspector) : usable(inspector);
    const open=inspectorWasOpen && !compactTools.matches;
    const floating=usesMenu(rail);
    const id=trigger.id, tool=trigger.dataset.msTool||trigger.dataset.moldTool||trigger.dataset.tool||id;
    const name=trigger.querySelector('small,span')?.textContent.trim()||trigger.getAttribute('aria-label')||trigger.textContent.trim()||trigger.title;
    const tap=()=>trigger.click();
    const original=()=>run(tap);
    const fold=()=>{if(!inspectorWasOpen&&toggle?.getAttribute('aria-expanded')==='true')run(()=>toggle.click());};
    const place=(content,title=name,actions=[])=>show(trigger,rail,title,inspector,open,content,actions);
    if(compactTools.matches && (id==='ms-palette'||id==='md-palette')){
      original();
      const palette=by(id==='ms-palette'?'ms-clay-menu':'md-clay-menu');
      const grid=palette.querySelector('.ms-brush-grid');
      palette.hidden=true;
      place(grid,'Sculpt brushes');
      const session=active,restore=session.restore;
      const choose=e=>{if(e.target.closest('button'))queueMicrotask(()=>{if(active===session)close(true);});};
      grid.addEventListener('click',choose);
      session.restore=()=>{grid.removeEventListener('click',choose);restore();trigger.setAttribute('aria-expanded','false');};
      return true;
    }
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
  document.addEventListener('click',e=>{if(!forwarding&&active&&e.target.closest('#ms-panel-toggle,#md-inspector-toggle,#sl-inspector-toggle'))close();});
  for(const type of ['resize','scroll'])window.addEventListener(type,position,true);
  window.addEventListener('fervor:workspace-change',()=>close());
})();

(() => {
 const tip=document.createElement('div');tip.id='fv-connection-tip';tip.setAttribute('popover','manual');tip.setAttribute('role','tooltip');
 document.body.append(tip);
 let dismissTimer,finishTimer;
 function describe(e){
   const status=e.target.closest?.('.fv85-save-status');if(!status)return;
   clearTimeout(dismissTimer);clearTimeout(finishTimer);
   tip.classList.remove('fv-tip-fading');
   tip.textContent=status.dataset.tooltip||status.getAttribute('aria-label');tip.showPopover();
   const rect=status.getBoundingClientRect();
   tip.style.left=Math.max(4,Math.min(innerWidth-tip.offsetWidth-4,rect.left))+'px';
   tip.style.top=Math.min(innerHeight-tip.offsetHeight-4,rect.bottom+4)+'px';
   dismissTimer=setTimeout(fade,2500);
 }
 function fade(){
   clearTimeout(dismissTimer);clearTimeout(finishTimer);
   if(!tip.matches(':popover-open'))return;
   tip.classList.add('fv-tip-fading');
   finishTimer=setTimeout(hide,220);
 }
 function hide(){clearTimeout(dismissTimer);clearTimeout(finishTimer);if(tip.matches(':popover-open'))tip.hidePopover();}
 for(const event of ['pointerover','focusin'])document.addEventListener(event,describe,true);
 for(const event of ['pointerout','focusout'])document.addEventListener(event,e=>{if(e.target.closest?.('.fv85-save-status'))fade();},true);
 window.addEventListener('fervor:workspace-change',hide);
 window.addEventListener('fervor:connection-status',()=>{if(tip.matches(':popover-open')){const s=document.querySelector('.fv85-save-status:is(:hover,:focus)');if(s)describe({target:s});}});
})();
