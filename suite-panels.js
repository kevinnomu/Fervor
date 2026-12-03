(() => {
 const by=id=>document.getElementById(id);
 const stage=by('ms-stage'),panel=by('ms-panel'),rail=by('ms-body').querySelector('.md-rail');
 const transform=rail.querySelector('[data-ms-tool="transform"]');
 const section=panel.querySelector('[data-ms-pane="transform"]'),controls=document.createElement('div');
 controls.className='ms-transform-controls';controls.append(...section.children);section.append(controls);
 const fly=document.createElement('section');fly.className='md-look-tool';fly.id='ms-transform-flyout';fly.hidden=true;
 fly.setAttribute('aria-label','Transform controls');
 const header=document.createElement('header'),title=document.createElement('strong'),closeButton=document.createElement('button');
 title.textContent='Transform';closeButton.type='button';closeButton.textContent='×';closeButton.setAttribute('aria-label','Close transform controls');
 header.append(title,closeButton);fly.append(header);stage.append(fly);
 const dock=document.createElement('button');dock.type='button';dock.className='md-pill';dock.textContent='Show controls here';dock.hidden=true;section.append(dock);
 transform.setAttribute('aria-controls',fly.id);transform.setAttribute('aria-expanded','false');
 function close(){
  if(fly.hidden)return;
  section.prepend(controls);fly.hidden=true;dock.hidden=true;transform.setAttribute('aria-expanded','false');
 }
 function closeToTrigger(){close();transform.focus({preventScroll:true});}
 dock.onclick=()=>{close();controls.querySelector('button').focus();};
 closeButton.onclick=closeToTrigger;
 function select(name){
  window.FervorInspection?.select(name);
  if(name!=='transform')close();
  if(name==='material'){window.FervorMaterialPicker?.mount();window.FervorMaterialPicker?.sync('ms');}
  if(name==='light')MoldLook.inlineLight('ms',by('ms-inline-light'));
 }
 window.FervorModelPanels={select};
 const triggerTool=transform.onclick;
 transform.onclick=e=>{
  if(!fly.hidden){closeToTrigger();return;}
  const wasHidden=panel.hidden;triggerTool.call(transform,e);
  if(wasHidden&&!panel.hidden)by('ms-panel-toggle').click();
  fly.append(controls);fly.hidden=false;dock.hidden=false;transform.setAttribute('aria-expanded','true');
 };
 for(const type of ['pointerdown','pointermove','pointerup','wheel','click','dblclick','keydown'])
  fly.addEventListener(type,e=>{e.stopPropagation();if(type==='keydown'&&e.key==='Escape'){e.preventDefault();closeToTrigger();}});
 rail.addEventListener('click',e=>{if(!e.target.closest('[data-ms-tool="transform"],.fv-rail-grip'))close();});
 panel.addEventListener('click',e=>{if(e.target.closest('[data-ms-select],[data-ms-page]'))MoldLook.closeAll();},true);
 panel.querySelector('[data-ms-select="transform"]').addEventListener('click',close);
 by('ms-sidebar-light').onclick=()=>panel.querySelector('[data-ms-select="light"]').click();
 for(const sel of ['#ms-tabs','#ms-back-edit','#md-home'])document.querySelector(sel)?.addEventListener('click',close);
 window.addEventListener('fervor:workspace-change',close);
 // Use the original Bay controls so shortcut, disabled and selected states agree.
 for(const b of document.querySelectorAll('.bay-inspector-tabs button')){
  const label=document.createElement('span');label.textContent=b.dataset.bayPanel==='edit'?'Adjust':b.dataset.bayPanel==='info'?'Info':b.getAttribute('aria-label');
  b.append(label);
 }

 const toolbar=':is(.sl-rail,.md-rail,.fvv-tools,.bay-rail,.fv8-fab-tools,#fv22-toolrail)';
 const hint=document.createElement('div');hint.id='fv-toolbar-hint';hint.setAttribute('role','tooltip');hint.setAttribute('popover','manual');document.body.append(hint);
 let owner=null;
 function dismiss(){
  if(!owner)return;
  const descriptions=(owner.getAttribute('aria-describedby')||'').split(/\s+/).filter(x=>x&&x!==hint.id);
  if(descriptions.length)owner.setAttribute('aria-describedby',descriptions.join(' '));else owner.removeAttribute('aria-describedby');
  owner=null;if(hint.matches(':popover-open'))hint.hidePopover();
 }
 function describe(target){
  const b=target.closest?.('button');if(!b||!b.closest(toolbar)||b.disabled){dismiss();return;}
  if(owner===b)return;
  dismiss();owner=b;
  const name=b.querySelector('small,span:not([aria-hidden])')?.textContent.trim()||b.textContent.trim();
  hint.textContent=b.title||b.getAttribute('aria-label')||name;
  if(!hint.textContent){dismiss();return;}
  b.setAttribute('aria-describedby',[(b.getAttribute('aria-describedby')||''),hint.id].filter(Boolean).join(' '));
  hint.showPopover();const box=b.getBoundingClientRect(),w=hint.offsetWidth,h=hint.offsetHeight;
  hint.style.left=Math.max(5,Math.min(innerWidth-w-5,box.right+7))+'px';
  hint.style.top=Math.max(5,Math.min(innerHeight-h-5,box.top+(box.height-h)/2))+'px';
 }
 document.addEventListener('pointerover',e=>{if(e.pointerType!=='touch'&&!e.buttons)describe(e.target);},true);
 document.addEventListener('pointermove',e=>{if(e.pointerType!=='touch'&&!e.buttons)describe(e.target);},true);
 document.addEventListener('pointerout',e=>{if(owner&&!owner.contains(e.relatedTarget))dismiss();},true);
 document.addEventListener('focusin',e=>{if(e.target.matches(':focus-visible'))describe(e.target);},true);
 document.addEventListener('focusout',dismiss,true);
 for(const event of ['pointerdown','dragstart','scroll'])document.addEventListener(event,dismiss,true);
 document.addEventListener('keydown',e=>{if(e.key==='Escape')dismiss();},true);
 window.addEventListener('resize',dismiss);
})();

(() => {
 const pane=document.querySelector('#ms-panel [data-ms-pane="orbit"]');
 const block=document.createElement('section');block.className='ms-section fv-build-details';
 block.innerHTML='<h2>Machine fit</h2><dl class="ms-specs"><dt>Machine</dt><dd data-machine></dd><dt>Process</dt><dd data-process></dd></dl><p data-fit></p><div data-axes></div><button type="button" class="md-pill" data-settings>Machine settings</button><h2>Mesh integrity</h2><button type="button" class="md-pill" data-check>Check mesh</button><output aria-live="polite"></output>';
 pane.append(block);
 const el=sel=>block.querySelector(sel);
 const axes=['Width','Depth','Height'].map(label=>{
   const row=document.createElement('div');row.className='fv-fit-axis';
   const title=document.createElement('span'),value=document.createElement('span'),meter=document.createElement('progress');
   title.textContent=label;meter.setAttribute('aria-label',label+' used');row.append(title,value,meter);el('[data-axes]').append(row);
   return {row,value,meter};
 });
 function render(size,hasGeometry){
   const machine=MoldFabrication.current(),fit=MoldFabrication.fit(size,machine),dimensions=machine[4]==='Laser'?2:3;
   el('[data-machine]').textContent=machine[0];el('[data-process]').textContent=machine[4];
   el('[data-fit]').textContent=hasGeometry?fit.summary:'Add geometry to check fit.';
   axes.forEach(({row,value,meter},i)=>{
     row.hidden=!hasGeometry||i>=dimensions;
     if(row.hidden)return;
     meter.max=machine[i+1];meter.value=size[i];
     value.textContent=Math.abs(fit.clear[i])+' mm '+(fit.clear[i]<0?'over':'available');
   });
   el('[data-check]').disabled=!hasGeometry;
 }
 el('[data-settings]').onclick=()=>document.getElementById('ms-machine-badge').click();
 const native=document.querySelector('#ms-machine-pane [data-result]');
 el('[data-check]').onclick=()=>document.querySelector('#ms-machine-pane [data-check]').click();
 new MutationObserver(()=>{el('output').textContent=native.textContent;}).observe(native,{childList:true,subtree:true,characterData:true});
 window.FervorBuildDetails=render;
})();
