// Offer a Model copy directly from Shape Builder's Output inspector.
const projectSection=document.createElement('section');
projectSection.id='md-output-project';
projectSection.innerHTML='<h3>Model project</h3><p>Open a copy of this shape in Model to sculpt, cut or transform it. Your original stays in Shape Builder.</p><button type="button" class="md-pill" id="md-create-model">Create project…</button>';
by('md-print-pane').prepend(projectSection);
const createModel=by('md-create-model');
createModel.onclick=()=>{
 const sheet=document.createElement('dialog');
 sheet.className='fv-export-dialog fv-project-save-dialog fv-create-model-dialog';
 sheet.setAttribute('aria-labelledby','md-create-model-title');
 sheet.innerHTML='<form><h2 id="md-create-model-title">Create model project</h2><p data-description></p><fieldset><legend>Save an editable .fer copy</legend><label><input type="checkbox" name="bay" checked> In Bay</label><small data-library-note></small><label><input type="checkbox" name="computer"> On this computer</label><small>Download a project file you can reopen or transfer.</small></fieldset><p data-outcome aria-live="polite"></p><p data-status role="status"></p><footer><button type="button" data-close>Cancel</button><button type="submit">Create project</button></footer></form>';
 const form=sheet.querySelector('form'),bay=form.elements.bay,computer=form.elements.computer;
 const status=form.querySelector('[data-status]'),outcome=form.querySelector('[data-outcome]');
 const submit=form.querySelector('[type=submit]'),close=form.querySelector('[data-close]');
 const builder=window.FervorMold,studio=window.FervorMoldStudio,sourceId=builder.builderDocumentId();
 form.querySelector('[data-description]').textContent='“'+builder.builderName()+'” will open as a separate model tab. You can return to the original in Shape Builder.';
 form.querySelector('[data-library-note]').textContent=window.FervorProfiles?.identity?.kind==='guest'
   ?'The Bay copy lasts for this guest session. Download a file to keep it after reloading.'
   :'Keep a project copy in this device’s library.';
 let modelId=null,busy=false,baySaved=false;
 function update(){
   const destinations=bay.checked?(computer.checked?'in Bay and on this computer':'in Bay'):(computer.checked?'on this computer':'');
   outcome.textContent=destinations?'The model will open with a .fer copy '+destinations+'.':'The model will open without saving a .fer copy.';
   submit.textContent=modelId?(computer.checked||(!baySaved&&bay.checked)?'Finish saving':'Continue in Model'):'Create project';
 }
 form.onchange=update;update();
 close.onclick=()=>sheet.close();
 sheet.addEventListener('cancel',e=>{if(busy)e.preventDefault();});
 sheet.addEventListener('close',()=>{
   sheet.remove();(modelId?by('ms-stage'):createModel)?.focus({preventScroll:true});
 },{once:true});
 form.onsubmit=async event=>{
   event.preventDefault();if(busy)return;busy=true;
   for(const control of [close,submit,bay,computer])control.disabled=true;
   sheet.setAttribute('aria-busy','true');
   try{
     if(!modelId){
       if(studio.currentId()!=='builder'||builder.builderDocumentId()!==sourceId)throw Error('The active shape changed. Reopen Create project from Output.');
       builder.assertProjectReady();
       status.textContent='Opening your model…';
       const model=await studio.fromBuilder();
       if(!model?.id)throw Error('The model could not be opened.');
       modelId=model.id;close.textContent='Close';
     }
     if(studio.currentId()!==modelId)throw Error('The active model changed. Close this window and return to the new model.');
     if((bay.checked&&!baySaved)||computer.checked){
       status.textContent='Preparing the editable .fer file…';
       const ok=await window.FervorObjectEngine.save(computer.checked,{
         fresh:true,bay:bay.checked&&!baySaved,onBaySaved(){baySaved=true;}
       });
       if(!ok)throw Error('The computer save was cancelled.');
     }
     sheet.close();
   }catch(error){
     status.textContent=(modelId?'Your model is open. ':'')+(baySaved?'The Bay copy is saved. ':'')+(error.message||String(error));
   }finally{
     busy=false;sheet.removeAttribute('aria-busy');
     close.disabled=submit.disabled=computer.disabled=false;bay.disabled=baySaved;update();
   }
 };
 by('fv-mold').append(sheet);sheet.showModal();
};
