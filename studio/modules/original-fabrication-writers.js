/* Original fabrication writers, presented as a short, explicit export choice. */
(()=>{'use strict';
 const by=id=>document.getElementById(id);
 function open(workspace,trigger=document.activeElement){
  if(!['stitch','mold'].includes(workspace))throw Error('Open a Stitch or Mold project to export.');
  const sheet=document.createElement('dialog');sheet.className='fv-export-dialog mvp-export-dialog';sheet.setAttribute('aria-label','Export '+(workspace==='stitch'?'Stitch':'Mold')+' design');
  const header=document.createElement('header'),title=document.createElement('strong'),close=document.createElement('button');
  title.textContent=workspace==='mold'?'Export for fabrication':'Export design';close.type='button';close.textContent='×';close.setAttribute('aria-label','Close export');close.onclick=()=>sheet.close();header.append(title,close);sheet.append(header);
  const status=document.createElement('p');status.className='mvp-export-summary';status.setAttribute('role','status');
  const updates=[],observers=[];let busy=false,formatSelect;
  const sync=()=>updates.forEach(fn=>fn());
  function action(label,detail,fn,{writer=null,enabled=()=>true,refresh=null}={}){
   const button=document.createElement('button'),name=document.createElement('b'),note=document.createElement('span');button.type='button';name.textContent=label;note.textContent=detail;button.append(name,note);sheet.append(button);
   const update=()=>{button.disabled=busy||!!writer?.disabled||!enabled();refresh?.(name,note,button);};updates.push(update);update();
   if(writer){const observer=new MutationObserver(sync);observer.observe(writer,{attributes:true,attributeFilter:['disabled']});observers.push(observer);}
   button.onclick=async()=>{if(busy)return;busy=true;status.textContent='Preparing export…';sync();try{const result=await fn();if(result!==false)sheet.close();}catch(error){status.textContent=error.message||String(error);}finally{busy=false;sync();}};
   return button;
  }
  if(workspace==='stitch'){
   const fields=document.createElement('div');fields.className='fv-machine-fields';sheet.append(fields);
   for(const [id,label]of [['stitch-machine','Machine'],['physical-hoop','Hoop'],['hoop-width-mm','Width (mm)'],['hoop-height-mm','Height (mm)']]){
    const original=by(id),row=document.createElement('label'),control=document.createElement(original.localName);row.append(label,control);fields.append(row);
    const update=()=>{if(control.localName==='select'){const options=[...original.options];if(control.options.length!==options.length||[...control.options].some((o,i)=>o.value!==options[i].value||o.text!==options[i].text))control.replaceChildren(...options.map(o=>new Option(o.text,o.value)));}else{control.type='number';control.min=original.min;control.max=original.max;control.step=original.step;row.hidden=by('custom-hoop-fields').hidden;}control.value=original.value;};updates.push(update);update();
    control.onchange=()=>{if(!control.value||!control.reportValidity()){update();return;}original.value=control.value;original.dispatchEvent(new Event('change',{bubbles:true}));sync();};
   }
   const row=document.createElement('label');row.append('File format');formatSelect=document.createElement('select');formatSelect.setAttribute('aria-label','Machine file format');
   for(const [value,label]of [['','Machine default'],['JEF','JEF · Janome'],['DST','DST · Tajima'],['PES','PES · Brother'],['EXP','EXP · Melco']])formatSelect.add(new Option(label,value));row.append(formatSelect);fields.append(row);formatSelect.onchange=sync;
   action('Download stitch file','',()=>window.FervorWorkspace.exportMachine(formatSelect.value||undefined),{writer:by('export-jef'),refresh(name,note,button){const profile=window.FervorMachineFiles.profiles[by('stitch-machine').value],format=formatSelect.value||profile?.[1]||'JEF';name.textContent='Download '+format;note.textContent=button.disabled?(document.querySelector('#machine-check li')?.textContent||'Add a design before exporting.'):(format==='DST'||format==='EXP'?'Stitch commands and stops. Keep your thread chart with the file.':'Stitch commands with the format’s supported color data.');}});
   action('Preview PNG','Current canvas view',()=>window.FervorWorkspace.exportPreview(),{writer:by('download-preview')});
   action('Stitch SVG','Vector drawing of the stitch paths',()=>window.FervorWorkspace.exportStitches(),{writer:by('export-svg')});
   action('Project JSON','Editable Stitch source',()=>window.FervorWorkspace.exportJSON(),{writer:by('export-project')});
   window.addEventListener('fervor:machine',sync);
  }else{
   const builder=()=>window.FervorMoldStudio.currentId()==='builder';
   const ready=()=>{try{if(builder()){window.FervorMold.assertProjectReady();return !by('md-export').disabled;}return true;}catch(_){return false;}};
   status.textContent=builder()?by('md-dims').textContent:by('ms-size').textContent;
   const material=builder()?window.FervorMold.builderFabrication():window.FervorMoldStudio.materialDefinition()?.fabrication;
   const profile=window.MoldMaterialGuide.profiles[material?.id];
   action('Compare fabrication costs','Find the lowest total for your edition using supplier rates.',()=>window.FervorCostPlanner.open(),{enabled:ready});
   const handoff=profile
    ?action('Download fabrication ZIP',profile.name+' · Target and compensated STL files, geometry checks and supplier report.',()=>window.FervorMoldStudio.exportFabrication(),{enabled:ready})
    :action('Set up fabrication ZIP','Choose the material and process, then select Use for making.',()=>{
      sheet.addEventListener('close',()=>window.FervorMaterialPicker.open(builder()?'md':'ms'),{once:true});
    },{enabled:ready});
   handoff.classList.add('fv-fabrication-handoff');
   if(builder())action('Ceramic tooling','Generate and inspect plaster halves, a master and printable cases.',()=>FervorToolingPanel.open(),{enabled:ready});
   action('Process tooling','Patterns, spinning mandrels, shallow glass formers and flat relief dies.',()=>MoldProcessTools.open(),{enabled:ready});
   action('Manufacturing specification PDF','Dimensioned views, material details and questions for your fabricator.',()=>window.FervorSpecForm.open(),{enabled:ready});
   action('Download STL','Finished dimensions in millimetres. Use when your fabricator will apply their own allowances.',()=>window.FervorMoldStudio.exportFile('stl'),{enabled:ready});
   if(!builder())action('Download GLB','Color and material preview for visual review.',()=>window.FervorMoldStudio.exportFile('glb'),{enabled:ready});
  }
  const note=document.createElement('p');note.className='mvp-export-note';note.textContent=workspace==='mold'?'Confirm fit, material allowances and process settings with your fabricator before production. Save a .fer to reopen the editable design.':'Save keeps the editable .fer project. Verify the exported file before physical production.';sheet.append(status,note);
  const host=by('fv-mold').open?by('fv-mold'):document.body;host.append(sheet);
  sheet.addEventListener('close',()=>{window.removeEventListener('fervor:machine',sync);observers.forEach(o=>o.disconnect());sheet.remove();trigger?.focus?.({preventScroll:true});},{once:true});sheet.showModal();
 }
 window.FervorExport=Object.freeze({open});
 for(const trigger of document.querySelectorAll('[data-fv-export]'))trigger.onclick=()=>open(trigger.dataset.fvExport,trigger);
})();
