window.FervorCostPlanner=(()=>{
 'use strict';
 const E=MoldEconomics;
 const element=(tag,text)=>{const el=document.createElement(tag);if(text!=null)el.textContent=text;return el;};
 async function open(){
  const id=FervorMoldStudio.currentId()==='builder'?FervorMold.builderDocumentId():FervorMoldStudio.currentId();
  const prefix=FervorMoldStudio.currentId()==='builder'?'md':'ms';
  const snapshot=await MoldMaterialGuide.snapshot(prefix),geo=E.measure(snapshot.faces,prefix==='md'?FervorMold.builderDefinition():null);
  const meta=await FervorObjectEngine.meta('mold',id);
  const plan=meta.costPlan?.routes?.length?structuredClone(meta.costPlan):E.fresh();
  if(!meta.costPlan){
   const candidate=E.suggestions(snapshot.config?.id)[0];
   if(candidate)[plan.routes[0].substrate,plan.routes[0].process,plan.routes[0].coatingName]=candidate;
  }
  // Supplier confirmation is specific to this geometry and these making settings.
  const signature=await E.signature(snapshot.faces,snapshot.config);
  if(plan.signature!==signature)for(const route of plan.routes)route.approved=false;
  plan.signature=signature;
  const sheet=element('dialog');sheet.className='fv-app-dialog mf-planner';sheet.setAttribute('aria-label','Compare fabrication costs');
  const head=element('header'),close=element('button','Close');head.append(element('h2','Compare fabrication costs'),close);sheet.append(head);
  const body=element('section');sheet.append(body);
  body.append(element('p',snapshot.name+' · '+(geo.volume===null?'Volume unavailable':geo.volume.toFixed(2)+' cm³')+' · '+geo.area.toFixed(2)+' cm²'));
  const control=(host,title,type,value,change)=>{
   const label=element('label',title),input=element('input');input.type=type;
   if(type==='number'){input.min=0;input.step='any';}
   if(type==='checkbox')input.checked=value;else input.value=value??'';
   label.append(input);host.append(label);
   input.oninput=()=>{change(type==='number'?(input.validity.valid&&input.value!==''?input.valueAsNumber:null):type==='checkbox'?input.checked:input.value);paint();};
   return input;
  };
  const specs=element('div');specs.className='mf-fields';body.append(specs);
  const qty=control(specs,'Edition size','number',plan.quantity,v=>plan.quantity=v);qty.min=1;qty.max=50;qty.step=1;
  const curr=element('select');for(const c of ['USD','EUR','GBP','CAD','AUD','JPY','CHF','CNY','INR'])curr.add(new Option(c,c));curr.value=plan.currency;
  const currency=element('label','Currency for all rates');currency.append(curr);specs.append(currency);
  curr.onchange=()=>{if(plan.routes.some(r=>r.quoteTotal!=null||E.fields.some(([k])=>r[k]!=null))&&!confirm('Changing currency clears entered prices. Continue?')){curr.value=plan.currency;return;}
   plan.currency=curr.value;for(const r of plan.routes){for(const [key] of E.fields)if(!['density','usage'].includes(key))delete r[key];delete r.quoteTotal;r.approved=false;}renderRoutes();paint();};
  control(body,'Required material, finish and function','text',plan.requirements,v=>{plan.requirements=v;for(const r of plan.routes)r.approved=false;for(const check of routes.querySelectorAll('[type=checkbox]'))check.checked=false;});
  body.append(element('p','Enter supplier rates in one currency. Enter 0 for included charges. Leave unknown rates blank.'));
  control(body,'Exact substrate required (optional)','text',plan.requiredSubstrate,v=>plan.requiredSubstrate=v);
  control(body,'Require documented food-contact suitability','checkbox',plan.foodContact,v=>plan.foodContact=v);
  const priority=element('select'),priorityLabel=element('label','Rank by');for(const [k,v] of [['cost','Lowest cost'],['fidelity','Highest fidelity'],['time','Fastest production'],['value','Best overall value']])priority.add(new Option(v,k));
  priority.value=plan.priority||'cost';priority.onchange=()=>{plan.priority=priority.value;paint();};priorityLabel.append(priority);body.append(priorityLabel);
  const canvas=element('canvas');canvas.style.cssText='width:100%;height:150px';canvas.setAttribute('aria-label','Appearance preview for the selected production route');body.append(canvas);let surface;
  const routes=element('div'),add=element('button','Add production route'),results=element('section'),status=element('p');
  status.setAttribute('role','status');body.append(routes,add,results,status);
  const money=n=>new Intl.NumberFormat(undefined,{style:'currency',currency:plan.currency}).format(n);
  function renderRoutes(){
   routes.replaceChildren();
   plan.routes.forEach((r,i)=>{
    const item=element('details');item.open=i===plan.routes.length-1;const title=element('summary',r.supplier||'Route '+(i+1));item.append(title);
    const grid=element('div');grid.className='mf-fields';item.append(grid);
    const invalidate=()=>{r.approved=false;check.checked=false;};
    for(const [k,label] of [['supplier','Supplier'],['process','Process'],['substrate','Actual substrate'],['coatingName','Coating'],['finishName','Finish'],['reference','Supplier rate or quote reference']]){
     control(grid,label,'text',r[k],v=>{r[k]=v;invalidate();if(k==='supplier')title.textContent=v||'Route '+(i+1);});
    }
    const moq=control(grid,'Minimum order','number',r.minimum,v=>r.minimum=v);moq.min=1;moq.step=1;
    for(const [k,label] of E.fields)control(grid,label,'number',r[k],v=>r[k]=v);
    const quote=element('details');quote.append(element('summary','Supplier quotation (optional)'));item.append(quote);
    control(quote,'Quoted quantity','number',r.quoteQuantity,v=>r.quoteQuantity=v);
    control(quote,'Quoted total including all charges','number',r.quoteTotal,v=>r.quoteTotal=v);
    control(quote,'Food-contact evidence reference','text',r.foodEvidence,v=>{r.foodEvidence=v;invalidate();});
    const ratings=element('details');ratings.append(element('summary','Supplier lead time and ratings'));item.append(ratings);
    for(const [k,label] of [['days','Lead time (days)'],['fidelity','Geometry fidelity (1–5)'],['quality','Surface quality (1–5)'],['reliability','Reliability (1–5)']]){
     const input=control(ratings,label,'number',r[k],v=>r[k]=v);if(k!=='days'){input.min=1;input.max=5;input.step=1;}
    }
    item.onfocusin=()=>surface?.show(r);item.addEventListener('input',()=>surface?.show(r));
    const check=control(item,'I checked this supplier’s capability and the design requirements','checkbox',r.approved,v=>r.approved=v);
    if(plan.routes.length>1){const remove=element('button','Remove route');remove.onclick=()=>{plan.routes.splice(i,1);if(plan.selectedIndex===i)delete plan.selectedIndex;else if(plan.selectedIndex>i)plan.selectedIndex--;renderRoutes();paint();};item.append(remove);}
    routes.append(item);
   });
  }
  function paint(){
   results.replaceChildren(element('h3',priority.selectedOptions[0].text));
   for(const [i,r] of plan.routes.entries()){
    const calc=E.cost(r,plan.quantity||1,geo,plan);
    if(calc.missing)results.append(element('p',(r.supplier||'Route '+(i+1))+' · Needs '+calc.missing.join(', ')));
   }
   if(!Number.isInteger(plan.quantity)||plan.quantity<1||plan.quantity>50){results.append(element('p','Choose an edition size from 1 to 50.'));return;}
   const cheapest=E.compare(plan,plan.quantity,geo),ranked=E.prioritize(cheapest,plan.priority);
   if(plan.priority==='value')results.append(element('p','Equal weights for relative cost, lead time, fidelity, reliability and finish quality.'));
   if(!ranked.length&&cheapest.length)results.append(element('p','Add supplier ratings or lead time to rank these routes.'));
   for(const {route,result:r} of ranked){
    const line=element('details');line.append(element('summary',route.supplier+' · '+route.process+' · '+money(r.total)+' total · '+money(r.perRequested)+' per requested unit'));
    const choose=element('button',plan.routes[plan.selectedIndex]===route?'Selected for supplier brief':'Use in supplier brief');choose.disabled=plan.routes[plan.selectedIndex]===route;
    choose.onclick=()=>{plan.selectedIndex=plan.routes.indexOf(route);surface?.show(route);paint();};line.append(choose);
    line.append(element('p',r.made+' ordered · '+(r.grams===null?'Mass unknown':r.grams.toFixed(1)+' g per part')+' · '+r.source+' · '+Object.entries(r.parts).map(([k,v])=>k+' '+money(v)).join(' · ')));if(r.source==='Rate estimate'){
     const batch=element('button','Plan shared batch');batch.onclick=()=>MoldBatches.open({id,name:snapshot.name,quantity:plan.quantity,currency:plan.currency,route:structuredClone(route),result:r}).catch(e=>status.textContent=e.message);line.append(batch);
    }results.append(line);
   }
   const table=element('table'),row=table.insertRow();for(const s of ['Units','Lowest entered route','Total','Per unit'])row.append(element('th',s));
   for(const n of E.editions){const best=E.compare(plan,n,geo)[0];const row=table.insertRow();const cells=best?[n,best.route.supplier+' · '+best.route.process,money(best.result.total),money(best.result.perRequested)]:[n,'No complete price','—','—'];for(const v of cells)row.insertCell().textContent=v;}
   results.append(table);
  }
  const choices=E.suggestions(snapshot.config?.id);
  if(choices.length){
   const select=element('select');select.add(new Option('Add a candidate to price…',''));
   for(const [i,[sub,process,coat]] of choices.entries())select.add(new Option([sub,process,coat].filter(Boolean).join(' · '),i));
   select.setAttribute('aria-label','Unquoted fabrication candidates');
   select.onchange=()=>{if(select.value==='')return;const [substrate,process,coatingName]=choices[Number(select.value)];
    plan.routes.push({...E.blank(),substrate,process,coatingName});select.value='';renderRoutes();paint();};add.before(select);
  }
  add.onclick=()=>{plan.routes.push(E.blank());renderRoutes();paint();};
  if(prefix==='md'){
   const trial=element('button','Test a lower-material copy'),message=element('p');
   trial.onclick=async()=>{trial.disabled=true;message.textContent='Checking wall and exterior dimensions…';
    try{const candidate=await MoldWallTrial(snapshot,plan),exportTrial=element('button','Download trial geometry');
     message.textContent=candidate.summary+' ';exportTrial.onclick=candidate.download;message.append(exportTrial);
    }catch(e){message.textContent=e.message;}finally{trial.disabled=false;}};
   body.append(trial,message);
  }
  const save=async()=>{if(!Number.isInteger(plan.quantity)||plan.quantity<1||plan.quantity>50)throw Error('Choose an edition size from 1 to 50.');const latest=await FervorObjectEngine.meta('mold',id);await FervorObjectEngine.setMeta({...latest,costPlan:structuredClone(plan)},'mold',id);window.dispatchEvent(new CustomEvent('fervor:cost-plan-saved',{detail:id}));};
  const done=async()=>{try{await save();sheet.close();}catch(e){status.textContent=e.message;}};
  const download=element('button','Export cost breakdown');download.onclick=async()=>{try{await save();FervorFiles.download(new Blob([JSON.stringify(E.report(plan,geo),null,2)],{type:'application/json'}),snapshot.name+'-costs.json');}catch(e){status.textContent=e.message;}};
  close.onclick=done;sheet.addEventListener('cancel',e=>{e.preventDefault();done();});sheet.addEventListener('close',()=>{surface?.close();sheet.remove();},{once:true});body.append(download);
  renderRoutes();paint();document.getElementById('fv-mold').append(sheet);sheet.showModal();surface=MoldRoutePreview(canvas,snapshot.faces);surface.show(plan.routes[plan.selectedIndex]||plan.routes[0]);
 }
 return {open};
})();
