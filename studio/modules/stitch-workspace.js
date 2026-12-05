/* Full Stitch tools behind four short workflow steps. Native controls and their
   existing listeners remain the editing and export implementation. */
(()=>{'use strict';
 const by=id=>document.getElementById(id),W=()=>window.FervorWorkspace;
 const steps=[
  {id:'artwork',label:'Artwork',tabs:[['design','Setup'],['layers','Parts'],['create','Lettering & shapes']]},
  {id:'stitches',label:'Stitches',tabs:[['stitches','Fill'],['borders','Borders'],['crosshatch','Patterns'],['draw','Draw'],['order','Threads & order']]},
  {id:'preview',label:'Preview',tabs:[['sequence','Playback'],['view','Display']]},
  {id:'export',label:'Export',tabs:[['tools','Machine & files'],['ai','Assistant']]}
 ];
 const memory={artwork:'design',stitches:'stitches',preview:'sequence',export:'tools'};
 let lab,nav,subnav,palette,threadSection,frame=0,chosenCode=2,partSignature='',activeStep='artwork',mounted=false;
 const stepFor=tab=>steps.find(step=>step.tabs.some(([id])=>id===tab))||steps[0];
 const nativePane=()=>[...lab.querySelectorAll('.sl-panes>.sl-pane')].find(p=>!p.hidden)?.dataset.pane||'design';
 const codeLabel=code=>'JEF '+String(code).padStart(2,'0');
 function node(tag,className,text){const e=document.createElement(tag);if(className)e.className=className;if(text!==undefined)e.textContent=text;return e;}
 function button(text,click,className='sl-btn'){const b=node('button',className,text);b.type='button';b.onclick=click;return b;}
 function dot(hex){const e=node('span','mvp-thread-dot');e.style.backgroundColor=hex;e.setAttribute('aria-hidden','true');return e;}
 function status(message){by('mvp-thread-status').textContent=message||'';}
 function run(action){return Promise.resolve().then(action).catch(error=>status(error.message)).finally(sync);}
 function nativeTab(id){by('tab-'+id)?.click();window.FervorStitchInspector?.(true);sync();}
 function showStep(id){const step=steps.find(s=>s.id===id);if(!step)return;nativeTab(memory[id]||step.tabs[0][0]);}
 function focusLettering(){if(!mounted)mount();nativeTab('create');by('text-content').focus();}
 function paintChoice(){
  for(const b of palette.children)b.setAttribute('aria-pressed',String(+b.dataset.threadCode===chosenCode));
  by('mvp-thread-choice').textContent=codeLabel(chosenCode)+' · '+JefCore.threadHex(chosenCode);
 }
 function syncNavigation(){
  const pane=nativePane(),step=stepFor(pane);activeStep=step.id;memory[step.id]=pane;
  lab.dataset.stitchStep=step.id;
  for(const b of nav.querySelectorAll('[data-stitch-step]')){const active=b.dataset.stitchStep===step.id;b.setAttribute('aria-selected',String(active));b.tabIndex=active?0:-1;b.setAttribute('aria-controls','panel-'+(memory[b.dataset.stitchStep]||steps.find(s=>s.id===b.dataset.stitchStep).tabs[0][0]));}
  const signature=step.id;
  if(subnav.dataset.step!==signature){
   subnav.replaceChildren();
   for(const [id,label]of step.tabs){const b=button(label,()=>nativeTab(id),'fv-stitch-setting');b.dataset.stitchSetting=id;b.setAttribute('aria-controls','panel-'+id);subnav.append(b);}
   subnav.dataset.step=signature;
  }
  for(const b of subnav.children)b.setAttribute('aria-pressed',String(b.dataset.stitchSetting===pane));
  const at=steps.indexOf(step),next=by('fv-stitch-next');next.textContent=at===steps.length-1?'Back to artwork':'Next: '+steps[at+1].label;next.onclick=()=>showStep(steps[(at+1)%steps.length].id);
 }
 function refresh(){
  frame=0;if(!mounted)return;syncNavigation();
  const value=W().embroideryState(),selected=value.parts.filter(part=>part.selected);
  const undo=by('sl-history-undo'),redo=by('sl-history-redo');if(undo&&redo){undo.disabled=!value.canUndo;redo.disabled=!value.canRedo;}
  by('mvp-thread-selection').textContent=selected.length?selected.length+' selected':'Select a part to assign thread';
  by('mvp-thread-apply').disabled=!selected.length;by('mvp-thread-all').disabled=!value.parts.length;
  const signature=JSON.stringify(value.parts);
  if(signature!==partSignature){
   partSignature=signature;const list=by('mvp-thread-parts');list.replaceChildren();
   value.parts.forEach((part,index)=>{
    const row=node('li','mvp-thread-part');row.dataset.partKey=part.key;row.classList.toggle('selected',part.selected);
    const choose=button('',event=>run(()=>W().selectThreadPart(part.key,event.ctrlKey||event.metaKey||event.shiftKey)),'mvp-thread-select');
    choose.setAttribute('aria-pressed',String(part.selected));choose.setAttribute('aria-label','Select '+part.name);
    const names=node('span');names.append(node('strong','',(index+1)+'. '+part.name),node('small','',codeLabel(part.code)+' · '+part.stitches.toLocaleString()+' stitches'));choose.append(dot(part.hex),names);row.append(choose);
    for(const [delta,label]of [[-1,'earlier'],[1,'later']]){
     const b=button(delta<0?'↑':'↓',()=>run(()=>W().moveThreadPart(part.key,delta)),'mvp-order-step');b.title='Sew '+label;b.setAttribute('aria-label','Move '+part.name+' '+label);b.disabled=delta<0?index===0:index===value.parts.length-1;row.append(b);
    }
    list.append(row);
   });
   by('mvp-thread-parts-empty').hidden=!!value.parts.length;
  }
 }
 function sync(){if(mounted&&!frame)frame=requestAnimationFrame(refresh);}
 function conciseCopy(){
  // Optional static explanations move to a disclosure. Dynamic machine/geometry
  // warnings and every actionable control remain in their original locations.
  for(const section of lab.querySelectorAll('.sl-panes .sl-section')){
   const paragraphs=[...section.querySelectorAll(':scope>p.sl-hint')].filter(p=>!p.id&&!p.getAttribute('role')&&!p.querySelector('button,input,select,a')&&p.textContent.length>100&&!/exceed|outside|too (?:wide|large|small)|clearance|must|unsupported|cannot|will not/i.test(p.textContent));
   if(!paragraphs.length)continue;
   const details=node('details','fv-stitch-explanation');details.append(node('summary','','Details'));paragraphs[0].before(details);details.append(...paragraphs);
  }
  const width=by('source-width-note');if(width)width.textContent='Includes unstitched space.';
  const guide=by('layer-guide');if(guide)guide.textContent='Select a part to move or edit it.';
  const hint=by('layer-hint');if(hint)hint.textContent='Part dimensions in mm.';
 }
 function mount(){
  if(mounted)return nav;
  if(window.FervorMVP?.enabled!==true||!W()?.embroideryState)return null;
  lab=by('stitch-lab');lab.classList.add('fv-mvp-embroidery','fv-full-stitch');lab.setAttribute('aria-label','FERVOR Stitch');
  const full=by('sl-tool-mode');if(full.getAttribute('aria-pressed')!=='true')full.click();
  nav=node('nav','fv-stitch-process');nav.id='fv-stitch-process';nav.setAttribute('role','tablist');nav.setAttribute('aria-label','Stitch workflow');
  for(const step of steps){const b=button(step.label,()=>showStep(step.id),'fv-stitch-step');b.dataset.stitchStep=step.id;b.setAttribute('role','tab');nav.append(b);}
  nav.addEventListener('keydown',event=>{
   if(!['ArrowLeft','ArrowRight','Home','End'].includes(event.key))return;event.preventDefault();
   const at=steps.findIndex(s=>s.id===activeStep),next=event.key==='Home'?0:event.key==='End'?steps.length-1:(at+(event.key==='ArrowRight'?1:steps.length-1))%steps.length;
   showStep(steps[next].id);nav.querySelector('[data-stitch-step="'+steps[next].id+'"]').focus();
  });
  subnav=node('nav','fv-stitch-settings');subnav.id='fv-stitch-settings';subnav.setAttribute('aria-label','Settings in this step');
  by('sl-inspector').prepend(nav,subnav);
  const next=node('footer','fv-stitch-next-row');const nextButton=button('Next: Stitches',()=>showStep('stitches'),'sl-pill');nextButton.id='fv-stitch-next';next.append(nextButton);by('sl-inspector').append(next);
  threadSection=node('section','sl-section fv-thread-controls');threadSection.id='fv-mvp-embroidery';threadSection.setAttribute('aria-label','Thread colors and sewing order');
  threadSection.append(node('h3','sl-title','Thread colors'));
  const selection=node('p','sl-hint');selection.id='mvp-thread-selection';threadSection.append(selection);
  palette=node('div');palette.id='mvp-thread-palette';palette.setAttribute('role','group');palette.setAttribute('aria-label','JEF thread colors');
  for(let code=1,hex;(hex=JefCore.threadHex(code));code++){
   const b=button('',()=>{chosenCode=code;paintChoice();},'mvp-thread-swatch');b.dataset.threadCode=String(code);b.title=codeLabel(code)+' · '+hex;b.setAttribute('aria-label',b.title);b.append(dot(hex));palette.append(b);
  }
  threadSection.append(palette);const choice=node('p','mvp-thread-choice');choice.id='mvp-thread-choice';threadSection.append(choice);
  const actions=node('div','sl-actions');
  for(const [id,text,scope]of [['mvp-thread-apply','Apply to selected','selected'],['mvp-thread-all','Apply to all','all']]){const b=button(text,()=>run(()=>{const count=W().assignThread(chosenCode,scope);status(codeLabel(chosenCode)+' assigned to '+count+' part'+(count===1?'':'s')+'.');}));b.id=id;actions.append(b);}
  threadSection.append(actions);
  const list=node('ol');list.id='mvp-thread-parts';threadSection.append(list);
  const empty=node('p','sl-hint','Add artwork or lettering to assign threads.');empty.id='mvp-thread-parts-empty';threadSection.append(empty);
  const note=node('details','fv-stitch-explanation');note.append(node('summary','','About thread codes'),node('p','sl-hint','JEF codes are stored in the machine file. Match the displayed color to your physical thread.'));threadSection.append(note);
  const message=node('p','mvp-thread-status');message.id='mvp-thread-status';message.setAttribute('role','status');message.setAttribute('aria-live','polite');threadSection.append(message);
  by('panel-order').prepend(threadSection);paintChoice();conciseCopy();
  by('file-input').accept='.svg,.png,.jpg,.jpeg,.webp,.bmp,.gif,.jef,.pes,.pec,.dst,.fer,.emb,.json';
  by('fv22-add-image-input').accept='image/svg+xml,image/png,image/jpeg,image/webp,image/bmp,image/gif,.jef,.pes,.pec,.dst';
  const observer=new MutationObserver(sync);for(const pane of lab.querySelectorAll('.sl-panes>.sl-pane'))observer.observe(pane,{attributes:true,attributeFilter:['hidden']});
  for(const name of ['fervor:machine','fervor:project-files-change','fervor-artwork-imported','fervor-stitch-file-imported'])window.addEventListener(name,sync);
  mounted=true;sync();return nav;
 }
 window.FervorMVPEmbroidery=Object.freeze({mount,sync,focusLettering,showStep});
})();
