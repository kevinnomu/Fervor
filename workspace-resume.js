// Studio's profile layer scopes both stores to the signed-in account. Prefer the
// current tab on reload, and the last active tab when opening a fresh window.
(() => {
  if (window !== window.top || !window.FervorProfiles?.identity.persistent) return;
  const key='studio-last-location-v1';
  const by=id=>document.getElementById(id);
  const workspaces=['home','bay','mold','stitch'];
  const selected=(selector,attr)=>document.querySelector(selector)?.getAttribute(attr)||'';
  const builderTabs=['md-lip-tab','md-handles-tab','md-surface-tab','md-appearance','md-output-tab','md-mold-tab'];
  function read(store){
    try {
      const r=JSON.parse(store.getItem(key));
      return r&&workspaces.includes(r.workspace)?r:null;
    } catch { return null; }
  }
  function locationState(){
    const workspace=FervorApp.active();
    if(!workspaces.includes(workspace))return null;
    const r={workspace};
    if(workspace==='home'){
      r.chooser=by('fervor-home').classList.contains('fv-choice-open');
    }else if(workspace==='mold'){
      r.project=FervorMoldStudio.currentId();
      if(r.project==='builder'){
        r.section=builderTabs.find(id=>by(id)?.getAttribute('aria-pressed')==='true');
        r.inspector=by('md-inspector-toggle')?.getAttribute('aria-expanded')==='true';
      }else{
        r.section=selected('#ms-subnav button[aria-pressed=true]','data-ms-select')||
          selected('#ms-panel [data-ms-page=output][aria-pressed=true]','data-ms-page');
        r.inspector=!by('ms-panel').hidden;
      }
    }else if(workspace==='stitch'){
      r.project=FervorWorkspace.currentFileId();
      r.section=selected('#stitch-lab [data-tab][aria-selected=true]','data-tab');
    }else if(workspace==='bay'){
      r.filter=selected('#mvp-bay-library [data-filter][aria-pressed=true]','data-filter');
      r.search=by('mvp-bay-search')?.value;
      r.sort=by('mvp-bay-sort')?.value;
      r.storage=by('mvp-storage-filter')?.value;
    }
    return r;
  }
  function choose(selector,attr,value){
    if(!value)return;
    const b=[...document.querySelectorAll(selector)].find(el=>el.getAttribute(attr)===value);
    if(b&&!b.disabled)b.click();
  }
  async function restore(r){
    if(!r)return;
    if(r.workspace==='home'){
      if(r.chooser)by('fv-home-continue')?.click();
      return;
    }
    await FervorSuite.open(r.workspace);
    if(r.workspace==='mold'){
      if(r.project&&r.project!=='builder')await FervorMoldStudio.openProject(r.project);
      if(r.project==='builder'){
        if(builderTabs.includes(r.section)&&!by(r.section)?.disabled)by(r.section)?.click();
        if(typeof r.inspector==='boolean'&&(by('md-inspector-toggle').getAttribute('aria-expanded')==='true')!==r.inspector)by('md-inspector-toggle').click();
      }else{
        if(r.section==='output')choose('#ms-panel [data-ms-page]','data-ms-page','output');
        else choose('#ms-subnav [data-ms-select]','data-ms-select',r.section);
        if(typeof r.inspector==='boolean'&&(!by('ms-panel').hidden)!==r.inspector)by('ms-panel-toggle').click();
      }
    }else if(r.workspace==='stitch'){
      if(r.project)await FervorDocs.activateSaved(r.project);
      choose('#stitch-lab [data-tab]','data-tab',r.section);
    }else if(r.workspace==='bay'){
      choose('#mvp-bay-library [data-filter]','data-filter',r.filter);
      for(const [id,value,event] of [['mvp-bay-sort',r.sort,'change'],['mvp-storage-filter',r.storage,'change'],['mvp-bay-search',r.search,'input']]){
        const el=by(id);
        if(!el||typeof value!=='string'||(el.options&&![...el.options].some(o=>o.value===value)))continue;
        el.value=value;el.dispatchEvent(new Event(event));
      }
    }
  }
  window.addEventListener('fervor:ready',async()=>{
    const shared=new URLSearchParams(location.hash.slice(1));
    const external=shared.has('vessel')||shared.has('vessel-gz')||new URLSearchParams(location.search).has('project')||shared.has('project');
    if(!external){
      try{await restore(read(sessionStorage)||read(localStorage));}
      catch{window.FervorWorkspace?.notify?.('Your last project could not be reopened. Your saved projects are in Bay.',true);}
    }
    let last='',timer;
    function save(focused=false){
      try{
        const state=locationState();
        if(!state)return;
        const value=JSON.stringify(state);
        if(last===value&&!focused)return;
        sessionStorage.setItem(key,value);
        localStorage.setItem(key,value);
        last=value;
      }catch{/* Storage can be unavailable when the tab is closing. */}
    }
    function queue(){clearTimeout(timer);timer=setTimeout(save,50);}
    const observer=new MutationObserver(queue);
    observer.observe(document.body,{attributes:true,attributeFilter:['class']});
    for(const id of ['fervor-home','fv-mold','ms-panel','md-inspector','ms-tabs','sl-project-tabs','stitch-lab']){
      const el=by(id);
      if(el)observer.observe(el,{subtree:!['fv-mold','fervor-home'].includes(id),attributes:true,attributeFilter:[...(id==='fervor-home'?['class']:[]),'open','aria-selected','aria-pressed','aria-expanded']});
    }
    window.addEventListener('fervor:workspace-change',queue);
    document.addEventListener('input',queue);
    document.addEventListener('change',queue);
    document.addEventListener('click',queue);
    document.addEventListener('visibilitychange',()=>{if(document.hidden)save();});
    window.addEventListener('focus',()=>save(true));
    window.addEventListener('pagehide',()=>save(),true);
    if(!external)queue();
  },{once:true});
})();
