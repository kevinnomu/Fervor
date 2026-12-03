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
      rail.toggleAttribute('data-arranging',on);
      tools.forEach(button=>button.draggable=!on);
    }
    edit.setAttribute('aria-label','Reorder tools');edit.title='Drag tools to reorder, or focus a tool and use the arrow keys';
    edit.onclick=()=>arrange(!arranging);arrange(false);
    if(!stitch)rail.append(edit);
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
