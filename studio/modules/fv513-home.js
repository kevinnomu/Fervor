
(()=>{
 const home=document.getElementById('fervor-home'),stage=document.getElementById('fv-home-stage'),enter=document.getElementById('fv-home-continue');
 const choice=document.createElement('section');choice.id='fv-workspace-choice';choice.hidden=true;choice.setAttribute('aria-label','Choose your workspace');
 const wordmark=stage.querySelector('.fv-home-wordmark').cloneNode(true);
 wordmark.classList.add('fv-choice-wordmark');
 choice.innerHTML='<div class="fv-choice-buttons"></div><button type="button" class="fv-choice-back">← Back to home</button>';
 choice.prepend(wordmark);
 stage.append(choice);
 const vector=document.getElementById('fv-home-open-vector');if(vector){vector.textContent='Open Vector';choice.querySelector('.fv-choice-buttons').append(vector.parentElement);}
 const stitch=document.createElement('button');stitch.type='button';stitch.className='fv-home-pill';stitch.textContent='Open Stitch';
 const stitchWrap=document.createElement('div');stitchWrap.append(stitch);choice.querySelector('.fv-choice-buttons').append(stitchWrap);
 const bay=document.createElement('button');bay.type='button';bay.className='fv-home-pill';bay.textContent='Open Bay';
 const bayWrap=document.createElement('div');bayWrap.append(bay);choice.querySelector('.fv-choice-buttons').prepend(bayWrap);
 for(const [key,button] of [['bay',bay],['vector',vector],['stitch',stitch]]){
  if(!button)continue;button.parentElement.dataset.homeWorkspace=key;
  button.setAttribute('aria-label',button.textContent);
  button.innerHTML=window.FervorIcon(key,21)+'<span></span>';
  button.lastElementChild.textContent={bay:'Bay',vector:'Vector',stitch:'Stitch'}[key];
  button.classList.add('fv-choice-launch');
 }
 function createNew(wrap,label,action){
  if(!wrap)return;
  const button=document.createElement('button');button.type='button';button.className='fv-choice-create';
  button.textContent='Create new';button.setAttribute('aria-label','Create new '+label);
  button.onclick=async()=>{closeChoice();await action();};wrap.append(button);
 }
 createNew(stitchWrap,'Stitch design',async()=>{await window.FervorDocs.newDocument();window.FervorWorkspace.goToEditor();});
 createNew(vector?.parentElement,'Vector document',async()=>{await window.FervorVector.ready();window.FervorVector.createTab();window.FervorSuite.open('vector');});
 let launching=false,entering=false;
 const closeChoice=()=>{choice.hidden=true;stage.classList.remove('fv-choosing-workspace');home.classList.remove('fv-choice-open');};
 enter.addEventListener('click',e=>{if(launching)return;e.preventDefault();e.stopImmediatePropagation();if(entering)return;entering=true;
  const reveal=()=>{if(home.hidden||home.classList.contains('fv-arcade-active')){entering=false;enter.classList.remove('fv-entering');return;}choice.hidden=false;stage.classList.add('fv-choosing-workspace');home.classList.add('fv-choice-open');enter.classList.remove('fv-entering');entering=false;
   if(!matchMedia('(prefers-reduced-motion:reduce)').matches)choice.animate([{opacity:0,transform:'translateY(14px) scale(.98)'},{opacity:1,transform:'none'}],{duration:440,easing:'cubic-bezier(.22,1,.36,1)'});mold.focus({preventScroll:true});};
  enter.classList.add('fv-entering');if(matchMedia('(prefers-reduced-motion:reduce)').matches)reveal();else setTimeout(reveal,210);
 },true);
 stitch.addEventListener('click',()=>{closeChoice();launching=true;enter.click();launching=false;});
 vector?.addEventListener('click',closeChoice);
 bay.onclick=()=>{closeChoice();window.FervorSuite.open('bay');};
 const secondary=document.createElement('nav');
 secondary.className='fv-choice-secondary';secondary.setAttribute('aria-label','Other workspaces');
 for(const [name,label] of [['compose','Compose'],['arcade','Arcade']]){
  const button=document.createElement('button');button.type='button';button.textContent=label;
  button.insertAdjacentHTML('afterbegin',window.FervorIcon(name,17));
  const homeShortcut=document.getElementById('fv-home-'+name);
  homeShortcut?.insertAdjacentHTML('afterbegin',window.FervorIcon(name,15));
  button.addEventListener('click',()=>{
   closeChoice();
   if(name==='arcade')window.FervorArcade.open('2048');
   else window.FervorSuite.open(name);
  });
  secondary.append(button);
 }
 const mold=document.createElement('button');mold.type='button';mold.className='fv-home-pill fv-choice-launch';
 mold.innerHTML=window.FervorIcon('mold',21)+'<span>Mold</span>';mold.title='Turn an image into an editable 3D model and preview its print';mold.setAttribute('aria-haspopup','dialog');
 const moldWrap=document.createElement('div');moldWrap.append(mold);moldWrap.className='fv-choice-featured';choice.querySelector('.fv-choice-buttons').prepend(moldWrap);
 mold.onclick=()=>{closeChoice();window.FervorMold.open();};
 const open3D=document.createElement('button');open3D.type='button';open3D.className='fv-choice-create';open3D.textContent='Open image or model';open3D.onclick=()=>{mold.click();window.FervorMoldStudio.choose();};moldWrap.append(open3D);
 const startMold=document.createElement('button');startMold.type='button';startMold.className='fv-choice-create';startMold.textContent='Start from prompt';
 startMold.onclick=async()=>{closeChoice();await window.FervorMold.open();await window.FervorMoldStudio.startPrompt();};moldWrap.append(startMold);
 choice.querySelector('.fv-choice-buttons').after(secondary);
 choice.querySelector('.fv-choice-back').onclick=()=>{closeChoice();enter.focus({preventScroll:true});};
 choice.addEventListener('keydown',e=>{if(e.key==='Escape'&&!e.defaultPrevented&&!home.classList.contains('fv-home-panel-open')){e.preventDefault();closeChoice();enter.focus({preventScroll:true});}});
 new MutationObserver(()=>{if(!document.body.classList.contains('fervor-home-open')&&!choice.hidden)closeChoice();}).observe(document.body,{attributes:true,attributeFilter:['class']});

})();

(()=>{
 const body=document.body,home=document.getElementById('fervor-home');
 const backdrop=document.createElement('div');backdrop.id='fv-extension-backdrop';backdrop.setAttribute('aria-hidden','true');body.prepend(backdrop);
 let previous='';
 function copyTiles(){backdrop.replaceChildren();for(const [i,tile] of [...home.querySelectorAll('.fv-home-color')].slice(0,16).entries()){const el=document.createElement('i'),style=getComputedStyle(tile);el.className='fv-extension-tile';el.style.cssText=`left:${tile.style.left||'0px'};top:${tile.style.top||'0px'};background:${style.backgroundColor};animation-delay:${-i*.7}s`;backdrop.append(el);}}
 window.addEventListener('fervor:theme-change',()=>{if(previous)copyTiles();});
 function update(){const mode=body.classList.contains('fv-compose-active')?'compose':body.classList.contains('fv-radar-active')?'radar':'';
  const active=!!mode;if(body.classList.contains('fv-home-extension')!==active)body.classList.toggle('fv-home-extension',active);
  if(mode!==previous){if(mode)copyTiles();previous=mode;const panel=mode&&document.getElementById('fervor-'+mode);if(panel&&!matchMedia('(prefers-reduced-motion:reduce)').matches)panel.animate([{opacity:0},{opacity:1}],{duration:480,easing:'cubic-bezier(.22,1,.36,1)'});}
 }
 new MutationObserver(update).observe(body,{attributes:true,attributeFilter:['class']});update();
 for(const id of ['fvc-home']){const button=document.getElementById(id);if(button){button.textContent='← Home';button.classList.remove('fv30-replaced');}}
})();
