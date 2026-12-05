// Keep the original controls and their existing keyboard handlers.
(()=>{
 const rails=[
  ['.fvv-tools','[data-fvv-tool="select"],[data-fvv-tool="hand"],[data-fvv-tool="node"],[data-fvv-tool="pen"],[data-fvv-tool="crop"],[data-fvv-quick="import"]'],
  ['.bay-rail','[data-bay-view],[data-bay-action="hand"],[data-bay-panel="crop"],[data-bay-action="import"]'],
  ['#ms-body .md-rail','#ms-open,[data-ms-tool="orbit"],[data-ms-tool="pan"],#ms-fit,[data-ms-tool="transform"],#ms-palette,[data-ms-tool="cut"],[data-ms-tool="emboss"],#ms-light-tool,#ms-material-tool,#ms-symmetry-tool'],
  ['.md-rail[aria-label="Modeling tools"]','[data-mold-tool="select"],[data-mold-tool="orbit"],[data-mold-tool="pan"],#md-fit,[data-mold-tool="shape"],#md-palette,#md-cut,#md-import,#md-light-tool,#md-handle-tool']
 ];
 for(const [selector,primary] of rails){
  const rail=document.querySelector(selector);if(!rail)continue;
  const extra=[...rail.querySelectorAll(':scope > button')].filter(b=>!b.matches(primary));if(!extra.length)continue;
  const trigger=document.createElement('button'),panel=document.createElement('div');trigger.type='button';trigger.className='fv-tool-more sl-tool';trigger.title='More tools';trigger.setAttribute('aria-label','More tools');trigger.setAttribute('aria-expanded','false');
  trigger.textContent='More';panel.className='fv-tool-popover';panel.id='fv-tools-'+rails.findIndex(x=>x[0]===selector);panel.hidden=true;panel.setAttribute('role','group');panel.setAttribute('aria-label','More tools');trigger.setAttribute('aria-controls',panel.id);
  rail.append(trigger,panel);panel.append(...extra);
  const close=()=>{panel.hidden=true;trigger.setAttribute('aria-expanded','false');};
  trigger.addEventListener('click',()=>{if(!panel.hidden){close();return;}panel.hidden=false;trigger.setAttribute('aria-expanded','true');const box=trigger.getBoundingClientRect();panel.style.left=Math.min(innerWidth-panel.offsetWidth-8,box.right+5)+'px';panel.style.top=Math.max(8,Math.min(box.top,innerHeight-panel.offsetHeight-8))+'px';});
  panel.addEventListener('click',e=>{if(e.target.closest('button'))close()});
  document.addEventListener('pointerdown',e=>{if(!panel.hidden&&!trigger.contains(e.target)&&!panel.contains(e.target))close()},true);
  document.addEventListener('keydown',e=>{if(!panel.hidden&&e.key==='Escape'){e.preventDefault();e.stopPropagation();close();trigger.focus()}},true);
  window.addEventListener('resize',close);
 }
 // Guided editing keeps the main settings on the panel. Existing advanced fields keep their IDs.
 for(const [target,ids] of [['panel-design',['sl-adv-size']],['panel-sequence',['sl-adv-player']]]){
  const group=document.getElementById(target);if(!group)continue;
  for(const id of ids){const details=group.querySelector('#'+id),summary=details?.querySelector('summary');if(summary){summary.textContent='More settings · '+summary.textContent.trim();details.open=false;}}
 }
})();
