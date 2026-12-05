/* Keep the full editable Mold tools inside the focused three-workspace shell. */
(()=>{'use strict';
 const by=id=>document.getElementById(id);
 let mounted=false;
 function sync(){
  if(!mounted||!window.FervorMold)return;
  const wrap=by('ms-tabs'),item=wrap.firstElementChild,tab=item?.querySelector('[role=tab]');
  if(tab){
   item.classList.add('fv-mold-builder-tab');
   tab.dataset.builderHome='';
   if(tab.textContent!=='Shape Builder')tab.textContent='Shape Builder';
   tab.title='Shape Builder · create and edit the original form';
   tab.setAttribute('aria-label','Shape Builder · original editable form');
  }
  window.FervorMaterialPicker?.sync();
 }
 function mount(){
  if(window.FervorMVP?.enabled!==true||!window.FervorMold)return false;
  if(mounted){sync();return true;}
  by('fv-mold').classList.add('md-mvp');
  // Keep the original controls, listeners and editable state together.
  by('md-inspector-toggle').title='Show or hide shape settings';
  by('md-inspector-toggle').setAttribute('aria-label','Show or hide shape settings');
  by('ms-tabs').setAttribute('aria-label','Shape Builder and model copies');
  for(const id of ['md-new-project','md-quick-project']){
   const button=by(id);button.textContent='Continue to Model →';
   button.title='Add detail and prepare for production';button.setAttribute('aria-description',button.title);
  }
  by('md-import').onclick=()=>by('md-file').click();
  by('md-import').title='Trace artwork into an editable outline';
  by('md-start-import').textContent='Import image or model';
  const printNote=document.createElement('p');printNote.id='mvp-mold-print-note';
  printNote.textContent='Export STL for your slicer. Live printer controls need the desktop app.';
  by('md-print-pane').append(printNote);
// Shape Builder and Model have separate document identities. Capture the builder
// identity when the dialog opens so a tab switch cannot save the wrong object.
function openModelProjectDialog(trigger) {
  const builder = window.FervorMold;
  const studio = window.FervorMoldStudio;
  const sourceId = builder.builderDocumentId();
  const sheet = document.createElement('dialog');
  sheet.className = 'fv-export-dialog fv-project-save-dialog fv-create-model-dialog';
  sheet.setAttribute('aria-labelledby', 'md-create-model-title');
  sheet.innerHTML = `<form>
  <h2 id="md-create-model-title">Create model project</h2>
  <p data-description></p>
  <fieldset>
    <legend>Save an editable .fer copy</legend>
    <label><input type="checkbox" name="bay" checked> In Bay</label>
    <small data-library-note></small>
    <label><input type="checkbox" name="computer"> On this computer</label>
    <small>Download a project file you can reopen or transfer.</small>
  </fieldset>
  <p data-outcome aria-live="polite"></p>
  <p data-status role="status"></p>
  <footer>
    <button type="button" data-close>Cancel</button>
    <button type="submit">Create project</button>
  </footer>
</form>
`;

  const form = sheet.querySelector('form');
  const { bay, computer } = form.elements;
  const status = form.querySelector('[data-status]');
  const outcome = form.querySelector('[data-outcome]');
  const submit = form.querySelector('[type=submit]');
  const close = form.querySelector('[data-close]');
  let modelId = null;
  let busy = false;
  let baySaved = false;

  form.querySelector('[data-description]').textContent =
    '“' + builder.builderName() + '” will open as a separate model tab. You can return to the original in Shape Builder.';
  form.querySelector('[data-library-note]').textContent = window.FervorProfiles?.identity?.kind === 'guest'
    ? 'The Bay copy lasts for this guest session. Download a file to keep it after reloading.'
    : 'Keep a project copy in this device’s library.';

  function updateControls() {
    const destinations = [];
    if (bay.checked) destinations.push('in Bay');
    if (computer.checked) destinations.push('on this computer');
    outcome.textContent = destinations.length
      ? 'The model will open with a .fer copy ' + destinations.join(' and ') + '.'
      : 'The model will open without saving a .fer copy.';
    const needsSave = computer.checked || (bay.checked && !baySaved);
    submit.textContent = modelId ? (needsSave ? 'Finish saving' : 'Continue in Model') : 'Create project';
    close.disabled = submit.disabled = computer.disabled = busy;
    bay.disabled = busy || baySaved;
  }

  async function ensureModel() {
    if (!modelId) {
      if (studio.currentId() !== 'builder' || builder.builderDocumentId() !== sourceId) {
        throw Error('The active shape changed. Reopen Create project from Output.');
      }
      builder.assertProjectReady();
      status.textContent = 'Opening your model…';
      const model = await studio.fromBuilder();
      if (!model?.id) throw Error('The model could not be opened.');
      modelId = model.id;
      close.textContent = 'Close';
    }
    if (studio.currentId() !== modelId) {
      throw Error('The active model changed. Close this window and return to the new model.');
    }
  }

  form.onchange = updateControls;
  close.onclick = () => sheet.close();
  sheet.addEventListener('cancel', event => { if (busy) event.preventDefault(); });
  sheet.addEventListener('close', () => {
    sheet.remove();
    (modelId ? by('ms-stage') : trigger)?.focus({ preventScroll: true });
  }, { once: true });
  form.onsubmit = async event => {
    event.preventDefault();
    if (busy) return;
    busy = true;
    sheet.setAttribute('aria-busy', 'true');
    updateControls();
    try {
      await ensureModel();
      const saveToBay = bay.checked && !baySaved;
      if (saveToBay || computer.checked) {
        status.textContent = 'Preparing the editable .fer file…';
        const saved = await window.FervorObjectEngine.save(computer.checked, {
          fresh: true, bay: saveToBay, onBaySaved() { baySaved = true; }
        });
        if (!saved) throw Error('The computer save was cancelled.');
      }
      sheet.close();
    } catch (error) {
      const progress = (modelId ? 'Your model is open. ' : '') + (baySaved ? 'The Bay copy is saved. ' : '');
      status.textContent = progress + (error.message || String(error));
    } finally {
      busy = false;
      sheet.removeAttribute('aria-busy');
      updateControls();
    }
  };

  updateControls();
  by('fv-mold').append(sheet);
  sheet.showModal();
}

const projectSection = document.createElement('section');
projectSection.id = 'md-output-project';
projectSection.innerHTML = `<h3>Model project</h3>
  <p>Open a copy of this shape in Model to sculpt, cut or transform it. Your original stays in Shape Builder.</p>
  <button type="button" class="md-pill" id="md-create-model">Create project…</button>`;
by('md-production-tooling').onclick=()=>FervorToolingPanel.open();
by('md-production-tooling').after(projectSection);
const createModel = by('md-create-model');
createModel.onclick = () => openModelProjectDialog(createModel);

const pricingStatus = by('md-quote-status');
const quoteDownload = by('md-quote-stl');
quoteDownload.onclick = async () => {
  quoteDownload.disabled = true;
  try {
    const shape = await MoldMaterialGuide.snapshot('md');
    const bytes = MoldMesh.stl(shape.faces);
    MoldSTL.validateBinary(bytes);
    const filename = shape.name + '-quote.stl';
    FervorFiles.download(new Blob([bytes], {type:'model/stl'}), filename);
    pricingStatus.textContent = 'Prepared ' + filename + ' for upload.';
  } catch (error) {
    pricingStatus.textContent = error.message;
  } finally {
    quoteDownload.disabled = false;
  }
};
by('md-compare-quotes').onclick = () => FervorCostPlanner.open().catch(error => {
  pricingStatus.textContent = error.message;
});

const supplierSites = {
  treatstock: ['Treatstock', 'https://www.treatstock.com/order-upload'],
  materialise: ['Materialise OnSite', 'https://onsite.materialise.com/'],
  sculpteo: ['Sculpteo', 'https://www.sculpteo.com/en/upload/']
};
by('md-price-model').onclick = async () => {
  const trigger = by('md-price-model');
  trigger.disabled = true;
  let shape, bytes, finishName, finishMatch;
  try {
    shape = await MoldMaterialGuide.snapshot('md');
    bytes = MoldMesh.stl(shape.faces);
    MoldSTL.validateBinary(bytes);
    const finish = FervorMold.builderDefinition().material;
    const material = MoldMaterialGuide.profileForFinish(finish);
    const profile = MoldMaterialGuide.profiles[material];
    const label = MoldLook.names[finish] || finish || 'Unspecified';
    finishName = profile && label !== profile.name ? profile.name + ' · ' + label : label;
    if (MoldLook.pigments[material]?.[finish]) finishMatch = material + ' · ' + label;
  } catch (error) {
    pricingStatus.textContent = error.message;
    return;
  } finally { trigger.disabled = false; }

  const dialog = document.createElement('dialog');
  dialog.className = 'fv-app-dialog md-quotes';
  dialog.setAttribute('aria-labelledby','md-quote-heading');
  dialog.innerHTML = `<header><h2 id="md-quote-heading">Price this model</h2><button type="button" aria-label="Close">×</button></header>
    <p data-model></p><form><label>Supplier<select name="supplier"></select></label>
    <fieldset hidden><label>Supplier material and finish<select name="finish" required></select></label>
    <label>Quantity<input name="quantity" type="number" value="1" min="1" max="999" required></label>
    <label data-country>Destination country code<input name="country" placeholder="e.g. US" maxlength="2" pattern="[A-Za-z]{2}"></label>
    <button class="md-pill md-primary" type="submit"></button></fieldset></form>
    <p data-message role="status"></p><ul data-offers></ul>
    <footer><button type="button" class="md-pill" data-stl>Download quote STL</button>
    <a class="md-pill" target="_blank" rel="noopener noreferrer" data-site></a></footer>`;
  document.body.append(dialog);
  const get = selector => dialog.querySelector(selector);
  const form = get('form'), {supplier,finish,quantity,country} = form.elements;
  const message = get('[data-message]'), offers = get('[data-offers]'), fields = get('fieldset');
  const asset = new Blob([bytes],{type:'application/octet-stream'});
  const production = location.origin === 'https://app.usefervor.com';
  const endpoint = '/api/material-quote';
  const session = window.FervorHostedSession;
  let request;
  get('[data-model]').textContent = shape.name + ' · ' + finishName;
  for (const [id,[name]] of Object.entries(supplierSites)) supplier.add(new Option(name,id));
  get('[data-stl]').onclick = () => FervorFiles.download(asset,shape.name+'-quote.stl');
  get('[aria-label="Close"]').onclick = () => dialog.close();
  dialog.addEventListener('close',() => {request?.abort(); dialog.remove(); trigger.focus();},{once:true});
  function beginRequest() {
    request?.abort();
    request = new AbortController();
    return request.signal;
  }
  async function loadCatalog() {
    const signal = beginRequest();
    const [name,url] = supplierSites[supplier.value];
    offers.replaceChildren();
    fields.hidden = true;
    fields.disabled = false;
    finish.replaceChildren(new Option('Choose a supplier finish',''));
    get('[data-site]').href = url;
    get('[data-site]').textContent = 'Open '+name+' ↗';
    get('[type=submit]').textContent = 'Send STL to '+name+' for a price';
    country.required = supplier.value === 'treatstock';
    get('[data-country]').hidden = !country.required;
    if (!production) {
      message.textContent = 'Download the STL and open the supplier to request a quote from this edition.';
      return;
    }
    if (!session?.id || !session.requestCloud) {
      const signIn = document.createElement('a');
      signIn.href = '/?entry=signin';
      signIn.target = '_blank';
      signIn.rel = 'noopener';
      signIn.textContent = 'Sign in to FERVOR';
      message.replaceChildren(signIn, ' for live pricing. You can also download this STL.');
      return;
    }
    message.textContent = 'Checking available finishes…';
    try {
      const response = await session.requestCloud(endpoint+'?supplier='+supplier.value,{signal});
      const catalog = await response.json();
      if (response.status === 401 && !signal.aborted) { message.textContent = catalog.error; return; }
      if (!response.ok) throw Error();
      if(signal.aborted)return;
      if (!catalog.available || !catalog.finishes?.length) {
        message.textContent = catalog.available ? 'No supplier finishes are available for quoting.' :
          'Live pricing is awaiting supplier access. Download the STL to quote it on the supplier’s site.';
        return;
      }
      for (const item of catalog.finishes) finish.add(new Option(item.label,item.id));
      const matches = catalog.finishes.filter(item => item.label.toLowerCase() === (finishMatch || finishName).toLowerCase());
      if (matches.length === 1) finish.value = matches[0].id;
      fields.hidden = false;
      message.textContent = matches.length === 1 ? 'Matched the model’s finish.' : 'Choose an available supplier finish for this quote.';
    } catch {
      if(!signal.aborted)message.textContent = 'Supplier pricing is unavailable. You can still quote this STL on the supplier’s site.';
    }
  }
  supplier.onchange = loadCatalog;
  fields.oninput = () => {offers.replaceChildren();message.textContent='';};
  form.onsubmit = async event => {
    event.preventDefault();
    if(fields.hidden || fields.disabled || !form.reportValidity())return;
    const query = new URLSearchParams({supplier:supplier.value,finish:finish.value,quantity:quantity.value,
      country:country.value.toUpperCase()});
    const signal = beginRequest();
    offers.replaceChildren();fields.disabled=true;
    message.textContent = 'Requesting a price for this STL…';
    try {
      const response = await session.requestCloud(endpoint+'?'+query,{method:'POST',body:asset,signal});
      const result = await response.json();
      if(signal.aborted)return;
      if(!response.ok)throw Error(result.error || 'The supplier could not quote this model.');
      for(const offer of result.offers) {
        const line=document.createElement('li');
        const price=new Intl.NumberFormat(undefined,{style:'currency',currency:offer.currency}).format(offer.amount);
        line.textContent=offer.service+' · '+price+(Number.isInteger(offer.days)?' · Lead time in days: '+offer.days:'');
        offers.append(line);
      }
      message.textContent = offers.children.length ? result.quantity+' × '+result.finish+' · Supplier pricing before checkout' :
        'The supplier has no offer for this model and finish. Choose another finish to compare.';
    } catch(error) {if(!signal.aborted)message.textContent=error.message;}
    finally {if(!signal.aborted)fields.disabled=false;}
  };
  dialog.showModal();
  loadCatalog();
};

  window.FervorMaterialPicker?.mount();
  // Move the original working button; do not duplicate the settings or listeners.
  const material=by('md-appearance');material.textContent='Materials';material.classList.remove('md-pill');material.setAttribute('aria-pressed','false');const sections = document.createElement('div');
  sections.className = 'md-shape-sections';
  sections.setAttribute('role','group');
  sections.setAttribute('aria-label','Shape tools');
  sections.append(by('md-form-tab'), material, by('md-surface-tab'));
  const parts=document.createElement('div');
  parts.className='md-shape-sections';parts.id='md-form-sections';
  parts.setAttribute('role','group');parts.setAttribute('aria-label','Form settings');
  parts.append(by('md-mold-tab'),by('md-handles-tab'),by('md-lip-tab'));
  by('md-inspector').querySelector('.md-tabs').append(sections,parts);
  by('md-output-tab').textContent='Output';
  // Preserve the actual studio preview listener and material guard; expose it on the model view strip.
  const modelSim=by('ms-menu-sim');modelSim.textContent='Simulate';modelSim.classList.add('md-pill');modelSim.title='Preview the fabrication process';by('ms-strip').insertBefore(modelSim,by('ms-size'));
  mounted=true;
  window.addEventListener('fervor:workspace-change',sync);
  window.addEventListener('fervor:project-start',sync);
  new MutationObserver(sync).observe(by('ms-tabs'),{childList:true,subtree:true,characterData:true});
  FervorMold.configureMVP();sync();return true;
 }
 window.FervorMVPMold=Object.freeze({mount,sync});
})();
