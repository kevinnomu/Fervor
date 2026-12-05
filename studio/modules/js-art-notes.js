/* Viewer notes are anchored to the museum image, including when it is zoomed. */
(() => {
'use strict';
function init(viewer,options){
 const files=window.FervorProjectFiles;
 const layer=document.createElement('div');layer.className='fv-art-note-layer';
 viewer.append(layer);
 const toggleButton=viewer.querySelector('[data-view="note"]');
 let artwork=null,identity=null,notes=[],opened=null,placing=false,shown=false,loading;
 const controls='.fv-art-gallery-bottom,#fv-art-viewer-context,#fv-art-browser,.fv-art-note';
 const colors=[['Gold','#efc680'],['Ivory','#f2e8d4'],['Sage','#a6bdb0'],['Rose','#dba6ab']];
 function position(){
  const image=options.image(),{zoom,panX,panY,fill}=options.transform();
  const w=viewer.clientWidth,h=viewer.clientHeight;
  const ratio=image.dataset.artId===artwork?.id&&image.naturalHeight?image.naturalWidth/image.naturalHeight:artwork?.aspect;
  if(!ratio||!w||!h){layer.hidden=true;return;}
  layer.hidden=false;
  const width=(fill?Math.max(w,h*ratio):Math.min(w,h*ratio))*zoom,height=width/ratio;
  layer.style.width=width+'px';layer.style.height=height+'px';
  layer.style.left=(w-width)/2+panX+'px';layer.style.top=(h-height)/2+panY+'px';
 }
 function save(note,remove=false){
  if(!remove)note.updatedAt=Date.now();
  return files.saveArtworkNote(identity,artwork,structuredClone(note),remove)
   .catch(()=>options.status('This artwork note could not be saved.'));
 }
 const addButton=document.createElement('button');addButton.type='button';addButton.className='fv-art-note-add';
 addButton.textContent='Add note';addButton.hidden=true;addButton.onclick=()=>beginPlacement();
 toggleButton.after(addButton);
 function updateButton(){
  addButton.hidden=!shown||placing||!notes.length;
  toggleButton.setAttribute('aria-pressed',String(shown||placing));
  toggleButton.title=notes.length?`Artwork notes · ${notes.length} saved`:'Artwork notes';
  viewer.classList.toggle('fv-art-note-placing',placing);
 }
 function paint(){
  layer.replaceChildren();updateButton();position();
  if(!shown)return;
  for(const note of notes){
   const wrapper=document.createElement('div');wrapper.className='fv-art-note';
   wrapper.style.left=(note.x*100)+'%';wrapper.style.top=(note.y*100)+'%';
   wrapper.style.setProperty('--note-color',note.color||colors[0][1]);
   const pin=document.createElement('button');pin.type='button';pin.className='fv-note-pin';
   pin.innerHTML=toggleButton.querySelector('svg').outerHTML;
   pin.setAttribute('aria-expanded',String(opened===note.id));
   pin.setAttribute('aria-label',note.text?.trim().slice(0,60)||'Open artwork note');
   pin.onclick=()=>{opened=opened===note.id?null:note.id;paint();layer.querySelector('textarea')?.focus({preventScroll:true});};
   const emptyMove=e=>e.stopPropagation();
   pin.onpointerdown=emptyMove;
   wrapper.append(pin);layer.append(wrapper);
   if(opened!==note.id)continue;
   const card=document.createElement('div');card.className='fv-art-note-card';
   card.innerHTML='<strong title="Drag to move note">Artwork note</strong><textarea maxlength="2000" rows="4" aria-label="Artwork note" placeholder="Write a note…"></textarea><div class="fv-note-colors"></div><div class="fv-note-actions"><button type="button" data-add-note>Place another</button><button type="button" data-delete-note>Delete</button><button type="button" data-done-note>Done</button></div>';
   wrapper.append(card);
   const heading=card.querySelector('strong'),field=card.querySelector('textarea');
   field.value=note.text||'';
   field.oninput=()=>{note.text=field.value;save(note);};
   const swatches=card.querySelector('.fv-note-colors');
   for(const [label,color] of colors){
    const choice=document.createElement('button');choice.type='button';choice.style.background=color;
    choice.setAttribute('aria-label',label);choice.setAttribute('aria-pressed',String(color===note.color));
    choice.onclick=()=>{
     note.color=color;wrapper.style.setProperty('--note-color',color);
     for(const control of swatches.children)control.setAttribute('aria-pressed',String(control===choice));
     save(note);
    };
    swatches.append(choice);
   }
   const initialIdentity=identity;
   window.FervorNoteAttachments.bind(card,note,()=>{},()=>{if(initialIdentity===identity)save(note);});
   card.querySelector('[data-done-note]').onclick=()=>{opened=null;paint();toggleButton.focus({preventScroll:true});};
   card.querySelector('[data-delete-note]').onclick=()=>{notes=notes.filter(item=>item.id!==note.id);opened=null;save(note,true);paint();toggleButton.focus({preventScroll:true});};
   card.querySelector('[data-add-note]').onclick=()=>beginPlacement();
   let dragging=null;
   heading.onpointerdown=e=>{
    if(e.button!==0)return;
    e.stopPropagation();e.preventDefault();heading.setPointerCapture(e.pointerId);
    dragging={x:e.clientX,y:e.clientY,left:note.x,top:note.y};
   };
   heading.onpointermove=e=>{
    if(!dragging)return;
    const rect=layer.getBoundingClientRect();
    const clamp=value=>Math.min(1,Math.max(0,value));
    note.x=clamp(dragging.left+(e.clientX-dragging.x)/rect.width);
    note.y=clamp(dragging.top+(e.clientY-dragging.y)/rect.height);
    wrapper.style.left=note.x*100+'%';wrapper.style.top=note.y*100+'%';
   };
   heading.onpointerup=heading.onpointercancel=()=>{if(dragging){dragging=null;save(note);}};
   requestAnimationFrame(()=>{
    if(!card.isConnected)return;
    const parent=viewer.getBoundingClientRect(),bounds=card.getBoundingClientRect();
    const x=Math.max(0,parent.left+8-bounds.left)-Math.max(0,bounds.right-parent.right+8);
    const y=Math.max(0,parent.top+8-bounds.top)-Math.max(0,bounds.bottom-parent.bottom+8);
    card.style.translate=`${x}px ${y}px`;
   });
  }
 }
 function showArtwork(art){
  const id=options.identity(art);
  if(id===identity){artwork=art;position();return loading;}
  artwork=art;identity=id;notes=[];opened=null;placing=false;paint();
  loading=files.artworkNotes(id).then(record=>{
   if(id!==identity)return;
   notes=(record?.notes||[]).filter(note=>Number.isFinite(note.x)&&Number.isFinite(note.y));paint();
  }).catch(()=>{if(id===identity)options.status('Artwork notes could not be loaded.');});
  return loading;
 }
 function beginPlacement(){
  options.pause();opened=null;placing=true;shown=true;paint();options.wake();
  options.status('Click the artwork to place a note. Press Enter to center it or Esc to cancel.');
  viewer.focus({preventScroll:true});
 }
 function addAt(x,y){
  if(layer.hidden||!identity)return;
  placing=false;const note={id:files.key(),x,y,text:'',color:colors[0][1],updatedAt:Date.now()};
  notes.push(note);opened=note.id;save(note);paint();options.status('');
  layer.querySelector('textarea')?.focus({preventScroll:true});
 }
 async function toggle(){
  if(options.busy())return;
  await showArtwork(options.current());
  if(placing){placing=false;paint();options.status('');return;}
  if(!notes.length){beginPlacement();return;}
  if(!shown){shown=true;paint();options.status('Select a note to read it, or choose Add note.');return;}
  shown=false;opened=null;paint();options.status('');
 }
 viewer.addEventListener('click',e=>{
  if(!placing||e.target.closest(controls))return;
  const area=layer.getBoundingClientRect();
  if(layer.hidden||e.clientX<area.left||e.clientX>area.right||e.clientY<area.top||e.clientY>area.bottom)return;
  addAt((e.clientX-area.left)/area.width,(e.clientY-area.top)/area.height);
 });
 viewer.addEventListener('keydown',e=>{if(placing&&e.key==='Enter'&&e.target===viewer){e.preventDefault();addAt(.5,.5);}});
 viewer.addEventListener('load',e=>{if(e.target===options.image())position();},true);
 return {
  showArtwork,position,toggle,get placing(){return placing;},get editing(){return !!opened||placing;},
  open(id){if(notes.some(note=>note.id===id)){options.pause();shown=true;opened=id;paint();layer.querySelector('textarea')?.focus({preventScroll:true});}},
  hide(){placing=false;shown=false;opened=null;identity=null;artwork=null;notes=[];paint();},
  dismiss(){if(!placing&&!opened&&!shown)return false;const reset=placing||!!opened;placing=false;opened=null;if(!reset)shown=false;paint();options.status('');return true;}
 };
}
window.FervorArtNotes={init};
})();
