/* Shape Builder materials: visual selection, explicit making assignments.
   Uses the existing finish registry, state, undo, calibration and export paths. */
(()=>{'use strict';
 const M=window.MoldMaterialGuide,L=window.MoldLook;
 const families=Object.freeze([
  {id:'ceramic',name:'Ceramic',sample:'#c6bba7',ids:['earthenware','stoneware','porcelain','ceramicResin']},
  {id:'glass',name:'Glass',sample:'#78b6a2',ids:['glassKiln','glassLostWax','glassBlown','glassSlump','glassPate','glassPrint']},
  {id:'metal',name:'Metal',sample:'#a9aeb1',ids:['steel','titanium','silver','bronze','aluminum','gold','copper','sinterSteel','lpbfTi','lpbfSteel']},
  {id:'polymer',name:'Plastic & resin',sample:'#94a9a3',ids:['pla','petg','asa','abs','tpu','nylon','pc','pp','resin','tough','flexResin','castResin','sls']},
  {id:'solidWood',name:'Solid wood',sample:'#714c38',ids:['concept:walnut','concept:maple','concept:oak']},
  {id:'composite',name:'Composites',sample:'#ad7955',ids:['cf','wood','metalFilled','paste']},
  {id:'concept',name:'Color & enamel',sample:'#264b91',ids:['concept:graphite','concept:enamelCream','concept:enamelNavy','concept:custom']}
 ].map(x=>Object.freeze({...x,ids:Object.freeze(x.ids)})));
 const familyOf=id=>families.find(f=>f.ids.includes(id))||families[0];
 const nameOf=id=>M.profiles[id]?.name||({'concept:custom':'Custom color'}[id])||L.names[id?.replace('concept:','')]||id;
 const shortName=id=>nameOf(id).split(' · ')[0];
 const profileId=s=>M.profileForFinish(s.material)||('concept:'+((s.material==='custom'||!L.presets[s.material])?'custom':s.material));
 function configFor(s,id){
  if(!M.profiles[id])return null;
  let value=M.select(id,s.fabrication);
  if(M.profileForFinish(s.material)===id)value=L.selectFinish(s.material,value);
  return value;
 }
 function planForMaking(s,id){
  const config=configFor(s,id);
  if(!config)throw Error('Choose a fabrication material to use for making.');
  const compatible=M.profileForFinish(s.material)===id||s.material==='custom'&&L.policy(config).tint;
  return {config,appearance:!compatible,changes:M.adaptBuilder(s,config,window.MoldFabrication?.current())};
 }
 function previewKey(s,id){
  if(M.profileForFinish(s.material)===id)return s.material;
  if(id==='steel')return 'fp_steel_polished';
  const config=configFor(s,id);
  return config?L.finishKey(config):id==='concept:custom'?'custom':id.replace('concept:','');
 }
{{FV:file:studio/mold/mold-kitchen-use.js}}
 function createPicker(prefix){
 const studio=prefix==='ms';
 const by=id=>document.getElementById(studio&&id.startsWith('md-')?'ms-'+id.slice(3):id);
 const adapter=()=>studio?window.FervorMoldStudio:window.FervorMold;
 const state=()=>studio?adapter().materialDefinition():adapter().builderDefinition();
 const starting=()=>!!window.FervorMold.isStarting;
 let mounted=false,panel,selectedId='',family='ceramic',lastIdentity='',lastActual='',searchValue='',updating=false;
 let pigmentBox,profileGrid,familyGrid,status,mode,currentName,selectedName,selectedMethod,selectionNote,bodyBox,glazeRow,glassBox,finishRow,finishSelect,colorRow,makeButton,removeButton,changeNote,production,summarySample;
 const swatchColor=(id,key,lib)=>lib[key]?.color||M.profiles[id]?.color||'#888888';
 function node(tag,className,text){const value=document.createElement(tag);if(className)value.className=className;if(text!==undefined)value.textContent=text;return value;}
 function button(text,action,className='md-pill'){const b=node('button',className,text);b.type='button';b.onclick=action;return b;}
 function label(text,id){const row=node('label','md-mat-field'),caption=node('span','',text);row.append(caption);if(id)row.htmlFor=id;return row;}
 function tell(message){status.textContent=message||'';}
 function act(fn){try{const result=fn();if(result&&typeof result.then==='function')result.then(()=>sync(),e=>{tell(e.message);sync();});else sync();return result;}catch(error){tell(error.message);sync();return false;}}
 function canPreview(s,id){return id!=='concept:custom'||L.policy(s.fabrication).tint;}
 function applyPreview(key){
  const s=state();if(!canPreview(s,selectedId))return;
  if(key==='custom'){
   const input=by('md-color');input.dispatchEvent(new Event('change',{bubbles:true}));
  }else adapter().setPreviewFinish(key,!!s.fabrication&&s.fabrication.id!==selectedId);
  tell('Preview updated. Geometry and making settings are unchanged.');
 }
 function choose(id){
  selectedId=id;
  const s=state();
  if(canPreview(s,id))act(()=>applyPreview(previewKey(s,id)));
  else {tell('Choose Use for making to switch the assigned material, or remove the assignment to preview freely.');sync();}
 }
 function drawFamilies(){
  familyGrid.replaceChildren();
  for(const item of families){
   const b=button('',()=>{
    const s=state();if(!s)return;
    const current=profileId(s);
    const representative={ceramic:'stoneware',glass:'glassKiln',metal:'steel',polymer:'pla',solidWood:'concept:walnut',composite:'wood',concept:'concept:enamelNavy'};
    family=item.id;searchValue='';by('md-mat-search').value='';
    drawFamilies();choose(item.id==='solidWood'?representative.solidWood:item.ids.includes(current)?current:representative[item.id]);drawProfiles();
   },'md-mat-family');
   b.dataset.materialFamily=item.id;b.setAttribute('aria-pressed',String(item.id===family));
   const sample=node('span','md-mat-sample');sample.style.setProperty('--material-color',item.sample);sample.dataset.kind=item.id;
   b.append(sample,node('span','',item.name));familyGrid.append(b);
  }
 }
 function drawProfiles(){
  const s=state();if(!s)return;
  const query=searchValue.trim().toLowerCase(),ids=query?families.flatMap(x=>x.ids):familyOf(families.find(x=>x.id===family)?.ids[0]).ids;
  profileGrid.replaceChildren();
  let count=0;
  for(const id of ids){
   const p=M.profiles[id],text=[nameOf(id),p?.group,familyOf(id).name].filter(Boolean).join(' ').toLowerCase();
   if(query&&!text.includes(query))continue;
   const key=previewKey(s,id),look=L.presets[key],b=button('',()=>choose(id),'md-mat-choice');
   b.dataset.materialChoice=id;b.setAttribute('aria-pressed',String(id===selectedId));
   const sample=node('span','md-mat-sample');sample.dataset.kind=familyOf(id).id;
   sample.style.setProperty('--material-color',look?.color||p?.color||s.customColor||'#888888');
   const textBox=node('span','md-mat-choice-text');textBox.append(node('strong','',shortName(id)));
   const detail=p?(p.name.includes(' · ')?p.name.split(' · ').slice(1).join(' · '):p.group.split(' · ')[0]):'Appearance only';
   textBox.append(node('small','',detail));b.append(sample,textBox);profileGrid.append(b);count++;
  }
  if(!count)profileGrid.append(node('p','md-mat-note','No matching material. Try a material name or process.'));
  by('md-mat-results').textContent=count+' '+(count===1?'choice':'choices');
  disablePending();
 }
 function updateOptions(select,keys,names,selected,placeholder){
  const signature=keys.join('|')+'|'+String(placeholder||'');
  if(select.dataset.options!==signature){
   select.replaceChildren();
   if(placeholder){const o=node('option','',placeholder);o.value='';o.disabled=true;select.append(o);}
   for(const key of keys){const o=node('option','',names(key));o.value=key;select.append(o);}
   select.dataset.options=signature;
  }
  select.value=keys.includes(selected)?selected:'';
 }
 function swatches(box,id,keys,library,selected,kind){
  const signature=id+'|'+keys.join('|');
  if(box.dataset.options!==signature){
   box.replaceChildren();
   for(const key of keys){
    const b=button('',()=>act(()=>{
     const current=state(),c=configFor(current,selectedId);
     if(!c||!canPreview(current,selectedId))return;
     if(kind==='pigment'){applyPreview(key);return;}
     const surface=M.surfaceFor(selectedId,c.surface)||M.defaultSurface(selectedId);
     applyPreview(L.finishKey({...c,surface:kind==='glass'?{glass:key}:{...surface,body:key}}));
    }),'md-mat-swatch');
    b.dataset.materialSurface=kind;b.dataset.surfaceValue=key;
    b.setAttribute('aria-label',library[key].name);b.title=library[key].name;
    const dot=node('span','md-mat-dot');dot.style.setProperty('--material-color',swatchColor(id,key,library));
    b.append(dot,node('span','',library[key].name.replace(' / uncolored body','').replace(' glass','').replace('Opaque ','').replace(' translucent','')));
    box.append(b);
   }
   box.dataset.options=signature;
  }
  for(const b of box.querySelectorAll('button'))b.setAttribute('aria-pressed',String(b.dataset.surfaceValue===selected));
 }
 function syncContext(s){
  const c=configFor(s,selectedId),allowed=canPreview(s,selectedId),ceramic=M.ceramicIds.has(selectedId),glass=M.glassIds.has(selectedId),surface=c&&(M.surfaceFor(selectedId,c.surface)||M.defaultSurface(selectedId));
  showKitchenUse(panel, selectedId, shortName(selectedId), surface);
  selectedName.textContent=shortName(selectedId);
  selectedMethod.textContent=M.profiles[selectedId]?.name.split(' · ').slice(1).join(' · ')||M.profiles[selectedId]?.group||'Appearance only';
  selectionNote.textContent=allowed?'Changes below update the preview without changing geometry.':'The model keeps its assigned appearance until you switch the making material.';
  bodyBox.parentElement.hidden=!ceramic;glazeRow.hidden=!ceramic;glassBox.parentElement.hidden=!glass;
  if(ceramic){
   swatches(bodyBox,selectedId,M.bodyKeys(selectedId),M.bodyPalette,surface.body,'body');
   updateOptions(by('md-mat-glaze'),M.glazeKeys(selectedId),key=>M.glazePalette[key].name,surface.glaze);
  }
  if(glass)swatches(glassBox,selectedId,M.glassKeys(selectedId),M.glassPalette,surface.glass,'glass');
  const pigments=L.pigments[selectedId];
  pigmentBox.parentElement.hidden=!pigments;
  if(pigments)swatches(pigmentBox,selectedId,Object.keys(pigments),pigments,s.material,'pigment');
  const keys=c?L.policy(c).keys.filter(key=>!pigments?.[key]&&!key.includes('_body_')&&!key.includes('_glass_')):selectedId==='concept:custom'?[]:[selectedId.replace('concept:','')];
  finishRow.hidden=glass||!keys.length;
  if(keys.length)updateOptions(finishSelect,keys,key=>key===M.profiles[selectedId]?.finish?'Default finish':L.names[key]||key,s.material,ceramic?'Body and glaze settings':'Choose a finish');
  finishRow.querySelector('span').textContent=ceramic?'Preset finishes':'Finish';
  const colorAllowed=allowed&&L.policy(s.fabrication).tint&&(!c||L.policy(c).tint);
  colorRow.hidden=!colorAllowed;
  by('md-color').disabled=!colorAllowed||starting();
  for(const el of panel.querySelectorAll('[data-material-context] button,[data-material-context] select'))el.disabled=!allowed||starting();
  makeButton.hidden=!c;
  makeButton.textContent=s.fabrication?.id===selectedId?'Making material assigned':'Use for making';
  makeButton.disabled=!c||s.fabrication?.id===selectedId||starting();
  if(c){
   const plan=planForMaking(s,selectedId),changes=Object.entries(plan.changes).map(([key,value])=>`${key==='wall'?'Wall':'Base'} ${s[key]} → ${value} mm`);
   changeNote.textContent=s.fabrication?.id===selectedId
    ?'This material is assigned for making. Finish and color changes preserve your calibration and process limits.'
    :changes.length?changes.join(' · ')+'. Use for making applies these automatic changes; outer dimensions stay the same.'
    :'Use for making assigns this process. '+(studio?'This mesh keeps its existing geometry.':plan.config.auto?'Automatic wall/base adaptation is on; this shape needs no adjustment.':'Automatic wall/base adaptation is off.');
  }else changeNote.textContent='This is a visual finish. Choose a fabrication material to add making settings.';
  removeButton.hidden=!s.fabrication;
  production.querySelector('summary').textContent=s.fabrication?'Making settings · '+shortName(s.fabrication.id):'Making settings';
  by('md-mat-production-empty').hidden=!!s.fabrication;
  const advanced=panel.querySelector('.md-mat-advanced');if(advanced)advanced.hidden=!!s.fabrication;
  for(const b of profileGrid.querySelectorAll('[data-material-choice]'))b.setAttribute('aria-pressed',String(b.dataset.materialChoice===selectedId));
 }
 function ownControls(){return [...panel.querySelectorAll('button,input,select')].filter(el=>!el.closest('.md-material-guide'));}
 function disablePending(){if(!mounted&&!panel)return;for(const el of ownControls())if(starting())el.disabled=true;if(production)production.inert=starting();}
 function sync(){
  if(!mounted||updating||window.FervorMVP?.enabled!==true)return;
  updating=true;
  try{
   const s=state();if(!s)return;const actual=profileId(s),identity=s.foeDocumentId||s.id||s.name;
   if(!selectedId||identity!==lastIdentity||actual!==lastActual){selectedId=actual;family=familyOf(selectedId).id;searchValue='';by('md-mat-search').value='';drawFamilies();drawProfiles();}
   lastIdentity=identity;lastActual=actual;
   mode.textContent=s.fabrication?.id===actual?'Assigned for making':'Preview only';mode.dataset.mode=s.fabrication?'making':'preview';
   currentName.textContent=L.names[s.material]|| (s.material==='custom'?'Custom color':s.material||'Current appearance');
   const look=L.presets[s.material];summarySample.style.setProperty('--material-color',s.material==='custom'?s.customColor:look?.color||'#888888');summarySample.dataset.kind=familyOf(actual).id;
   for(const el of ownControls())el.disabled=false;
   syncContext(s);disablePending();
  }finally{updating=false;}
 }
 function open(){if(!mounted)mount();if(!mounted)return false;if(studio){MoldLook.closeAll();by('ms-subnav').querySelector('[data-ms-select="material"]').click();}else if(by('md-look-pane').hidden||by('fv-mold').classList.contains('md-inspector-off'))by('md-appearance').click();sync();panel.scrollIntoView({block:'start'});return true;}
 function mount(){
  if(window.FervorMVP?.enabled!==true||!window.FervorMold||!adapter()||studio&&!adapter().materialDefinition)return false;
  if(mounted){sync();return true;}
  const materialInput=studio?by('ms-finish-preset'):by('md-material');
  const pane=studio?materialInput?.closest('.ms-section'):by('md-look-pane'),guide=by(studio?'ms-material-guide-model':'md-material-guide-shape')?.querySelector('.md-material-guide');
  if(!pane||!guide||!by('md-color'))return false;
  by('fv-mold').classList.add('md-material-picker-ready');
  if(studio){by('ms-material-tool').onclick=open;by('ms-material-tool').setAttribute('aria-label','Materials');}
  else {pane.querySelector('.md-heading h2').textContent='Materials';by('md-appearance').textContent='Materials';by('md-appearance').setAttribute('aria-controls','md-look-pane');by('md-quick-material-row').hidden=true;}
  materialInput.closest('label').hidden=true;by('md-material-policy').hidden=true;
  panel=node('section','md-material-picker');panel.id='md-material-picker';panel.setAttribute('aria-label','Shape Builder materials');
  const current=node('div','md-mat-current');summarySample=node('span','md-mat-sample');
  const currentText=node('div');mode=node('span','md-mat-mode');mode.id='md-mat-mode';currentName=node('strong','md-mat-current-name');currentName.id='md-mat-current-name';currentText.append(mode,currentName);current.append(summarySample,currentText);panel.append(current);
  panel.append(node('p','md-mat-note','Choose the look here. Use for making adds a material and process to the project.'));
  familyGrid=node('div','md-mat-families');familyGrid.setAttribute('role','group');familyGrid.setAttribute('aria-label','Material families');panel.append(familyGrid);
  const searchRow=node('div','md-mat-search-row'),search=node('input');search.type='search';search.id='md-mat-search';search.placeholder='Find material or process';search.setAttribute('aria-label','Find a material or process');search.oninput=()=>{searchValue=search.value;drawProfiles();};
  const count=node('span','md-mat-result-count');count.id='md-mat-results';searchRow.append(search,count);panel.append(searchRow);
  profileGrid=node('div','md-mat-profiles');profileGrid.setAttribute('role','group');profileGrid.setAttribute('aria-label','Materials');panel.append(profileGrid);
  const context=node('section','md-mat-context');context.dataset.materialContext='';
  const contextHeading=node('header','md-mat-context-heading');selectedName=node('h3');selectedMethod=node('p','md-mat-note');contextHeading.append(selectedName,selectedMethod);context.append(contextHeading);
  selectionNote=node('p','md-mat-note');context.append(selectionNote);
  const pigmentSection=node('div','md-mat-palette');
  pigmentSection.append(node('h4','','Color previews'));
  pigmentBox=node('div','md-mat-swatches');
  pigmentBox.setAttribute('role','group');pigmentBox.setAttribute('aria-label','Material colors');
  pigmentSection.append(pigmentBox);context.append(pigmentSection);
  const bodySection=node('div','md-mat-palette');bodySection.append(node('h4','','Body color'));bodyBox=node('div','md-mat-swatches');bodyBox.setAttribute('role','group');bodyBox.setAttribute('aria-label','Ceramic body color');bodySection.append(bodyBox);context.append(bodySection);
  glazeRow=label('Glaze','md-mat-glaze');const glaze=node('select');glaze.id='md-mat-glaze';glaze.setAttribute('aria-label','Ceramic glaze');glaze.onchange=()=>act(()=>{const s=state(),c=configFor(s,selectedId);if(!c)return;const surface=M.surfaceFor(selectedId,c.surface)||M.defaultSurface(selectedId);applyPreview(L.finishKey({...c,surface:{...surface,glaze:glaze.value}}));});glazeRow.append(glaze);context.append(glazeRow);
  const glassSection=node('div','md-mat-palette');glassSection.append(node('h4','','Glass color & finish'));glassBox=node('div','md-mat-swatches');glassBox.setAttribute('role','group');glassBox.setAttribute('aria-label','Glass color and finish');glassSection.append(glassBox);familyGrid.after(glassSection);
  finishRow=label('Finish','md-mat-finish');finishSelect=node('select');finishSelect.id='md-mat-finish';finishSelect.setAttribute('aria-label','Material finish');finishSelect.onchange=()=>act(()=>applyPreview(finishSelect.value));finishRow.append(finishSelect);context.append(finishRow);
  colorRow=by('md-color').closest('label');colorRow.id='md-mat-color-row';colorRow.className='md-mat-field md-mat-color-field';const color=by('md-color');colorRow.replaceChildren(node('span','','Custom preview color'),color);context.append(colorRow);
  if(studio){const advanced=node('details','md-mat-advanced');advanced.append(node('summary','','Surface settings'));for(const id of ['ms-material-rough','ms-material-metal']){const input=by(id);if(input)advanced.append(input.previousElementSibling,input);}context.append(advanced);}
  panel.append(context);
  const making=node('section','md-mat-making');changeNote=node('p','md-mat-change-note');changeNote.id='md-mat-change-note';
  makeButton=button('Use for making',()=>act(()=>{const s=state(),plan=planForMaking(s,selectedId);adapter().setFabrication(plan.config,plan.appearance);tell('Making material assigned. You can review or change its settings below.');production.open=true;}),'md-pill md-primary');makeButton.id='md-mat-use';
  removeButton=button('Remove making assignment',()=>act(()=>{adapter().setFabrication(null,false);tell('Making assignment removed. Appearance and geometry are unchanged.');}));removeButton.id='md-mat-remove';
  making.append(changeNote,makeButton,removeButton);panel.append(making);
  production=node('details','md-mat-production');production.id='md-mat-production';production.append(node('summary','','Making settings'));
  const empty=node('p','md-mat-note','Choose Use for making to set wall targets, calibration and process limits.');empty.id='md-mat-production-empty';production.append(empty);
  guide.open=true;production.append(guide);panel.append(production);
  status=node('p','md-mat-status');status.id='md-mat-status';status.setAttribute('role','status');panel.append(status);
  if(studio){for(const el of [panel,...panel.querySelectorAll('[id]')])if(el.id?.startsWith('md-'))el.id='ms-'+el.id.slice(3);for(const label of panel.querySelectorAll('label[for]'))if(label.htmlFor.startsWith('md-'))label.htmlFor='ms-'+label.htmlFor.slice(3);panel.setAttribute('aria-label','Model materials');by('ms-inline-material').append(panel);}else pane.querySelector('.md-heading').after(panel);
  // Keep one canonical material UI. Its existing production fields and handlers
  // stay live; Output links back to it instead of duplicating the same selector.
  const output=by('md-material-guide-output');if(output){for(const old of output.children)old.hidden=true;const link=button('Materials & making settings',open);link.id=prefix+'-mat-output-link';output.append(link);}
  panel.addEventListener('keydown',event=>event.stopPropagation());
  mounted=true;drawFamilies();if(state())sync();return true;
 }
 return {mount,sync,open};
 }
 const instances=new Map();
 function instance(prefix){if(!['md','ms'].includes(prefix))throw Error('Unknown material workspace.');if(!instances.has(prefix))instances.set(prefix,createPicker(prefix));return instances.get(prefix);}
 function mount(){const builder=instance('md').mount();instance('ms').mount();return builder;}
 function sync(prefix){if(prefix)instance(prefix).sync();else for(const value of instances.values())value.sync();}
 function open(prefix='md'){return instance(prefix).open();}
 window.FervorMaterialPicker=Object.freeze({mount,sync,open,families,planForMaking,previewKey});
})();
