// Local navigation answers shared by the editor prompts and the Bay library.
window.FervorNavigation = (() => {
  const names = {builder:'Shape Builder', mold:'Model', stitch:'Stitch', bay:'Bay'};
  const topics = [];
  function topic(area, title, terms, steps, selector = '') {
    topics.push({area, title, terms, steps, selector});
  }
  topic('builder','Reshape the neck','neck narrower narrow pinch shoulder lip rim mouth opening nodes silhouette profile reshape drag points',
    'Choose Nodes on the left. Drag a point just below the rim toward the center to narrow the neck. Leave the top point in place to keep the opening the same size. You can also drag those points in Shape → Mold → Side profile.', '[data-mold-tool="shape"]');
  topic('builder','Adjust vessel height','height taller shorter tall vertical dimensions',
    'In Shape → Mold, enter the overall Height in millimeters. With Nodes selected, you can also drag the top point vertically on the vessel or in Side profile.', '#md-height');
  topic('builder','Set body width','width diameter wide widen wider body size dimensions',
    'Open Shape → Mold and change Body width for an exact measurement. To widen only one part of the vessel, drag its profile point sideways with Nodes.', '#md-width');
  topic('builder','Hollow a vessel','hollow inside empty solid wall thickness thin thick base bottom',
    'Open Shape → Mold for a profile vessel. Turn on Hollow vessel, then set Wall thickness for the sides and Base thickness for the bottom.', '#md-hollow');
  topic('builder','Set wall thickness','wall thickness thin thick sides',
    'In Shape → Mold, turn on Hollow vessel, then enter the side thickness in millimeters in Wall thickness. Base thickness controls the bottom separately.', '#md-wall');
  topic('builder','Choose a starting shape','starting shape template preset sphere vase cup fork spoon',
    'Open Shape → Mold → Starting shape to choose a preset. To keep the current design and start a separate project, use the + in the header.', '#md-shape-library');
  topic('builder','Add a handle','handle loop mug grip',
    'For a hollow profile vessel, open Shape → Handles in the right sidebar, then choose a handle style. The Handles tool on the left takes you to these controls.', '#md-handles-tab');
  topic('builder','Change a material','materials wood grain walnut maple oak color colour appearance finish metal ceramic glass',
    'Open Shape → Materials. Choose a material family, then a finish such as Solid wood → Walnut. Use the preview to judge its appearance. Use for making also assigns the material and process to the project.', '#md-material-picker');
  topic('builder','Add a surface pattern','surface texture pattern decorative relief surface',
    'Open Shape → Surface to adjust the surface treatment. For raised or inset lettering, use Text / relief in the left toolbar.', '#md-surface-tab');
  topic('builder','Set up guides','guides grid snap reference horizontal vertical',
    'Choose Guides on the left. Add a horizontal or vertical guide in the guides panel and enable snapping there if you want the nodes to follow it.', '#md-guides');
  topic('builder','Look around the shape','orbit turn camera rotate view pan zoom fit recenter manoeuvre maneuver navigate',
    'Choose Orbit and drag to look around. Choose Pan to slide the view, scroll to zoom, or choose Fit to bring the whole shape back into view. Choose Nodes to resume shaping.', '[data-mold-tool="orbit"]');
  topic('builder','Continue to Model','continue model studio transform measure section next mesh',
    'Choose Continue to Model above the canvas to take the shape into Model. Use its left toolbar for Transform, Measure and Section.');
  topic('builder','Preview layers and output','layers slice simulation simulate printer export print build volume',
    'Use Layers above the canvas to inspect slices, or Simulate to preview the making process. Open Output in the right sidebar for machine and output settings.', '#md-output-tab');
  topic('mold','Transform the model','transform move position rotate angle scale resize coordinates xyz plate',
    'Choose Transform on the left, or Model → Transform in the inspector. Move, Rotate and Scale each have a diagram and X, Y and Z fields. Use Set on plate to place the model on the build surface.', '[data-ms-tool="transform"]');
  topic('mold','Measure a distance','measure ruler distance between points dimensions',
    'Choose Measure in the left toolbar. Select two points on the model to read the distance between them. Model → View lists its overall dimensions.', '[data-ms-tool="measure"]');
  topic('mold','Inspect a section','section inside slice clipping cross section',
    'Choose Section on the left, select an axis and move the depth control to look inside. Flip changes which side you see. Leave Section to see the whole model again.', '[data-ms-tool="section"]');
  topic('mold','Change model material','materials wood grain walnut finish color colour appearance',
    'Open Model → Material in the right inspector, or use Material on the left. Choose a family and finish to preview it on the model.', '#ms-material-tool');
  topic('mold','Adjust lighting','light lighting shadows brightness illumination',
    'Open Model → Light in the right inspector, or choose Light in the left toolbar.', '#ms-light-tool');
  topic('mold','Inspect model dimensions','dimensions width height depth triangle vertices mesh size',
    'Open Model → View. Model specifications lists width, height, depth, mesh parts, triangles and vertices.', '#ms-spec-x');
  topic('mold','Preview model guides','grid guides guide display',
    'Choose Guides in the left toolbar, or open Model → View to change the grid display.', '#ms-tool-guides');
  topic('stitch','Import and digitize artwork','digitize artwork import image logo colors colours picture png palette',
    'Open Artwork → Setup and choose Open artwork. Set Max colors and Skip white as needed, then choose Digitize colors to create editable stitch regions.', '#sl-digitize-colors');
  topic('stitch','Preview a garment','garment shirt clothes clothing blank tshirt product preview fabric orbit',
    'Choose Product above the canvas to see the garment. Use Appearance for the blank and fabric, Orbit or Pan to inspect it, and Place to position the design.');
  topic('stitch','Choose a hoop','hoop hoops size fit placement',
    'Choose Hoops above the canvas to inspect hoop size and placement. Check the stitched area and fit before exporting.');
  topic('stitch','Add lettering','text lettering words font type',
    'Open Artwork → Lettering & shapes, or choose Text on the left. Enter the lettering and adjust its size and placement.');
  topic('stitch','Preview the stitching','stitch sequence playback simulation simulate order needle travel jump',
    'Choose Stitch preview above the canvas to review the sewing sequence. Needle paths shows how the needle travels between stitches.');
  topic('bay','Find a saved project','saved recent files project reopen find open library search sort',
    'Choose Bay in the top bar. Select All projects, Stitch or Mold below the header, search by project name, then choose Open on its card. On the welcome screen, Open file viewer opens Project Files.');
  topic('bay','Edit or vectorize a photo','photo image upload edit vector trace svg png exposure contrast rotate filename tabs',
    'Choose Upload photos below the Bay header. Each image opens in its own tab. Adjust exposure or contrast, rotate the image, or choose Vectorize to preview traced paths. Download PNG or Download SVG to keep your work.');
  topic('bay','Back up or transfer projects','backup back up download restore transfer device computer move project fer',
    'In Bay, use the toolbar below the header. Download backup saves a library copy and Restore backup imports one. For a single editable project, use Download .fer on its card when available.');
  topic('bay','Create a new project','new create start workspace project',
    'In Bay, choose New project. Pick Stitch or Mold, choose a starting shape for Mold, name the project and select Create Project.');
  topic('all','Switch workspaces','switch workspaces bay stitch mold navigation home',
    'Use Bay, Stitch and Mold in the top bar. Bay holds saved projects, Stitch is for embroidery, and Mold is for building and editing 3D shapes.');
  topic('all','Change the theme','theme art wallpaper tint palette dark light mode background',
    'Use THEME in the top bar to change modes. In Art mode use the adjacent color swatch to choose a tint.');
  topic('all','Undo an edit','undo redo mistake reverse',
    'In an editor, use Undo at the bottom of the left toolbar. Redo reapplies the most recently undone change.');
  topic('builder','Adjust the cross-section','oval round circular cross section aspect rectangle',
    'Open Shape → Mold and use Cross-section. With an oval or rounded rectangle, adjust the aspect control to change its proportions.', '#md-cross-section');
  topic('builder','Shape an outline','outline extrude extrusion flat plate outline vertices',
    'Choose Outline in Shape → Mold. Choose Nodes, then drag a point on the outline. Use the height field to adjust the extrusion.');
  topic('builder','Open the inspector','inspector settings sidebar panel missing hidden collapsed right',
    'Use the panel icon at the right end of the strip above the canvas. Choose Shape for shape settings or Output for making and export.', '#md-inspector-toggle');
  topic('builder','Adjust lighting','light lighting shadows illumination',
    'Choose Light on the left toolbar to open the Shape Builder lighting controls.', '#md-light-tool');
  topic('mold','Move the camera','orbit pan zoom camera look around rotate view fit recenter',
    'Use Orbit and drag to turn the view, or Pan and drag to shift it. Pinch or scroll to zoom. Fit brings the whole model back into view.', '[data-ms-tool="orbit"]');
  topic('mold','Open the inspector','inspector settings sidebar panel missing hidden collapsed right',
    'Choose Inspector at the upper right of Model. Use Model, Sculpt or Output in its top row, then choose a page in the row below.', '#ms-panel-toggle');
  topic('stitch','Position artwork','size position rotation rotate resize width offset center centre',
    'In Artwork → Setup, find Size & position. Set Artwork width, Rotation, X offset or Y offset. Use the left or right 90° buttons for a quarter turn.');
  topic('stitch','Zoom or pan the preview','zoom pan fit recenter camera navigate',
    'Use the − and + controls at the bottom of the preview to zoom. In Product view, choose Orbit to rotate or Pan to slide the garment.');
  topic('all','Save a project','save saving keep store locally work',
    'In Stitch or Mold, choose Save in the top bar. Open Bay to find the saved project. Use Download .fer on its project card when available for a portable copy.');
  topic('all','Open Project Files','file viewer project files folder deleted trash recently deleted',
    'On the welcome screen choose Open file viewer. Project Files lets you search, switch between Icons and List, view folders or look in Recently Deleted.');
  topic('all','Use Prompt offline','offline disconnected internet wifi prompt help on device',
    'Open Prompt and choose Find a setting, or ask how to use a tool. The built-in guide works on your device. Online AI and image generation require a connection.');
  const starts = {builder:['Reshape the neck','Hollow a vessel','Change a material'], mold:['Transform the model','Measure a distance','Inspect a section'], stitch:['Import and digitize artwork','Choose a hoop','Preview a garment'], bay:['Find a saved project','Back up or transfer projects','Create a new project']};
  function index(entries) {
    for (const [area,title,steps,terms,selector] of entries) {
      if (['stitch','mold'].includes(area)) topic(area,title,terms,steps,selector);
    }
  }
  topic('builder','Set base thickness','base bottom thickness floor','Open Shape → Mold and adjust Base thickness in millimeters.','#md-base');
  topic('builder','Open material making settings','making settings process envelope shrinkage calibration fabrication envelope machine limits','Open Materials → Making settings. Select a fabrication material to expose process limits and calibration.','#md-mat-production');
  topic('builder','Edit material thickness target','material thickness target screening target','Open Materials → Making settings to review the assigned process targets.','#md-mat-production');
  topic('builder','Adjust the rim or profile','undercut inward return cavity depth rim radius narrowest node profile','Open Shape → Mold → Side profile. Drag the corresponding nodes to change the profile.','#md-profile-wrap');
  topic('mold','Adjust symmetry','symmetry mirror mirroring','Open Sculpt → Brushes and locate symmetry settings.','#ms-symmetry-settings');
  topic('mold','Edit wraparound pattern','wraparound wrap around dashed dotted ring pattern','Open Sculpt → Emboss and locate the wraparound pattern controls.','#ms-wrap-patterns');
  topic('mold','Sculpt a model','sculpt brush brushes','Open Sculpt → Brushes.','[data-ms-pane="sculpt"]');
  topic('mold','Open cutting tools','cut slice plane','Open Sculpt → Cut.','[data-ms-pane="cut"]');
  topic('mold','Open making and export settings','fabrication export output making settings','Open Output and review export settings.','#ms-export-settings');
  topic('builder','Adjust the lip','lip rim rolled bevel chamfer','Open Shape → Lip to adjust the lip treatment.','#md-lip-pane');
  const specific=[
    ['builder',/\b(?:base|bottom|floor) thickness\b/,'Set base thickness'],
    ['builder',/\bwall thickness\b/,'Set wall thickness'],
    ['builder',/\b(?:fabrication|process|machine) envelope\b|\b(?:shrinkage|calibration|making settings)\b/,'Open material making settings'],
    ['builder',/\b(?:undercut|inward return|cavity depth|rim radius|narrowest profile|profile nodes)\b/,'Adjust the rim or profile'],
    ['builder',/\b(?:starting shape|starting preset)\b/,'Choose a starting shape'],
    ['builder',/\b(?:material|finish|colour|color)s?\b/,'Change a material'],
    ['builder',/\bheight\b/,'Adjust vessel height'],
    ['builder',/\b(?:body width|diameter|width)\b/,'Set body width'],
  ];
  const clean = text => text.toLowerCase().replace(/[’']/g,'').replace(/[^a-z0-9]+/g,' ').trim();
  const stop = new Set('i it is my the in to a on how do of what can you me we for find where which does change make am an at this that with from and or settings setting tool button show use please want get would could should go tell like need as so its are your do i without by'.split(' '));
  const words = text => [...new Set(clean(text).split(' ').filter(w => w && !stop.has(w)).map(w => w.length>4?w.replace(/s$/,''):w))];
  function visible(selector) {
    if(!selector)return null;
    return [...document.querySelectorAll(selector)].find(el=>el.getClientRects().length && !el.closest('[inert],[hidden]'));
  }
  const roots={builder:'#md-inspector,.md-rail[aria-label="Modeling tools"]',mold:'#ms-panel,#ms-body .md-rail',stitch:'#sl-inspector,#stitch-lab .sl-rail',bay:'#mvp-bay-library'};
  function findControl(area,text){
    if(!roots[area])return null;
    const q=clean(text);
    const matches=[];
    for(const root of document.querySelectorAll(roots[area])){
      for(const el of root.querySelectorAll('button[id],input[id],select[id],summary[id]')){
        if(el.closest('.dc-card') || el.type==='hidden')continue;
        const raw=el.labels?.[0]?.textContent || el.getAttribute('aria-label') || el.textContent || el.title;
        const label=(raw||'').trim().replace(/\s+/g,' '),term=clean(label).replace(/ (mm|degrees|percent)$/, '');
        if(term.length<3 || term.length>55 || !(' '+q+' ').includes(' '+term+' '))continue;
        matches.push({el,label,term});
      }
    }
    const hit=matches.sort((a,b)=>b.term.length-a.term.length)[0];
    if(!hit)return null;
    const place=hit.el.closest('aside')?'the right inspector':area==='bay'?'the Bay library':'the left toolbar';
    return {text:'Look for “'+hit.label+'” in '+place+'.',navTopic:'control/'+hit.el.id};
  }
  function selectorFor(id) {
    if(!id)return '';
    if(id.startsWith('control/'))return '#'+CSS.escape(id.slice(8));
    return topics.find(t=>t.area+'/'+t.title===id)?.selector||'';
  }
  function target(id){return visible(selectorFor(id));}
  function canGuide(id){return !!selectorFor(id);}
  const reduced=()=>matchMedia('(prefers-reduced-motion: reduce)').matches;
  const delay=ms=>new Promise(resolve=>setTimeout(resolve,reduced()?Math.min(ms,45):ms));
  let generation=0, activeBox=null, activeNode=null;
  function cancel(){generation++;activeBox?.remove();activeBox=null;activeNode?.classList.remove('fv-guide-focus');activeNode=null;}
  function styles(){
    if(document.getElementById('fv-offline-guide-style'))return;
    const css=document.createElement('style');css.id='fv-offline-guide-style';
    css.textContent='.fv-show-me{appearance:none!important;background:transparent!important;border:0!important;padding:0 .15em!important;margin:0 .1em!important;font:inherit!important;font-weight:600!important;color:var(--fx-text,#ba985f)!important;text-decoration:underline!important;text-underline-offset:3px;cursor:pointer;text-shadow:0 0 9px #d4ac6488;display:inline!important}.fv-show-me:hover,.fv-show-me:focus-visible{text-shadow:0 0 10px #e2b46a,0 0 20px #e2b46a77;outline:1px solid #c69c62;outline-offset:3px}.fv-guide-box{position:fixed;pointer-events:none;z-index:2147483646;border:2px solid #e0ad63;border-radius:8px;box-shadow:0 0 0 3px #e0ad6326,0 0 16px #e0ad6380;transition:left .28s ease,top .28s ease,width .28s ease,height .28s ease;box-sizing:border-box}.fv-guide-focus{outline:2px solid #e0ad63!important;outline-offset:3px!important;box-shadow:0 0 12px #e0ad6370!important;animation:fv-guide-breathe 1.7s ease-in-out 2}@keyframes fv-guide-breathe{50%{outline-color:#f7dba9;box-shadow:0 0 18px #e0ad6390}}@media(prefers-reduced-motion:reduce){.fv-guide-box{transition:none}.fv-guide-focus{animation:none}}';
    document.head.append(css);
  }
  function action(id,label='Show me'){
    styles();const b=document.createElement('button');b.type='button';b.className='fv-show-me';b.textContent=label;
    b.setAttribute('aria-label',label+' — navigate to the setting');
    b.onclick=async()=>{const ok=await highlight(id);if(!ok){b.title='This setting is not available in the current view or shape.';b.setAttribute('aria-label',b.title);}};return b;
  }
  async function highlight(id){
    if(!canGuide(id))return false;
    cancel();styles();const token=generation,selector=selectorFor(id),alive=()=>token===generation;
    const dialog=()=>[...document.querySelectorAll('dialog[open]')].filter(d=>d.getClientRects().length).at(-1)||document.body;
    const box=document.createElement('div');box.className='fv-guide-box';box.setAttribute('aria-hidden','true');box.style.opacity='0';dialog().append(box);activeBox=box;
    function mark(el){const r=el.getBoundingClientRect();Object.assign(box.style,{left:(r.left-4)+'px',top:(r.top-4)+'px',width:(r.width+8)+'px',height:(r.height+8)+'px',opacity:'1'});}
    async function visit(el,click=false){
      if(!el||!alive()||!el.getClientRects().length)return false;
      el.scrollIntoView({block:'nearest',inline:'nearest',behavior:reduced()?'instant':'smooth'});await delay(230);if(!alive())return false;mark(el);await delay(390);if(!alive())return false;
      if(click&&!el.disabled){el.click();await delay(240);}return alive();
    }
    const step=async sel=>visit(visible(sel),true);
    const dest=()=>document.querySelector(selector);
    try{
      let el=dest();
      const builder=id.startsWith('builder/')||selector.startsWith('#md-')||el?.closest('#md-inspector');
      const model=id.startsWith('mold/')||selector.startsWith('#ms-')||el?.closest('#ms-panel');
      const stitch=id.startsWith('stitch/')||el?.closest('#sl-inspector');
      if(builder&&!target(id)){
        if(!visible('#md-inspector')||document.querySelector('#md-inspector-toggle')?.getAttribute('aria-expanded')==='false')await step('#md-inspector-toggle');
        if(/md-(?:mat-|material|look)/.test(selector)||el?.closest('#md-look-pane')){if(!visible('#md-look-pane'))await step('#md-appearance');}
        else if(el?.closest('#md-print-pane')||/md-output/.test(selector))await step('#md-output-tab');
        else if(el?.closest('#md-handles-pane')||selector==='#md-handles-tab')await step('#md-handles-tab');
        else if(el?.closest('#md-surface-pane'))await step('#md-surface-tab');
        else if(el?.closest('#md-lip-pane')||selector==='#md-lip-pane')await step('#md-lip-tab');
        else if(!visible('#md-shape-pane'))await step('#md-mold-tab');
      }
      if(model&&!target(id)){
        if(!visible('#ms-panel'))await step('#ms-panel-toggle');
        el=dest();const pane=el?.closest('[data-ms-pane]')?.dataset.msPane;
        if(pane){const group=['sculpt','emboss','typography','cut'].includes(pane)?'sculpt':'model';await step('[data-ms-page="'+group+'"]');await step('[data-ms-select="'+CSS.escape(pane)+'"]');}
        else if(/material/.test(selector)){await step('[data-ms-page="model"]');await step('[data-ms-select="material"]');}
        else if(/export|output/.test(selector))await step('[data-ms-page="output"]');
      }
      if(stitch&&!target(id)){
        if(!visible('#sl-inspector'))await step('#sl-inspector-toggle');
        const pane=dest()?.closest('[role="tabpanel"]'),tab=pane?.getAttribute('aria-labelledby');
        if(tab)await step('#'+CSS.escape(tab));
      }
      if(!alive())return false;
      el=dest();
      if(el){const ancestors=[];for(let d=el.parentElement;d;d=d.parentElement)if(d.tagName==='DETAILS'&&!d.open)ancestors.unshift(d);
        for(const d of ancestors){if(!alive())return false;await visit(d.querySelector(':scope > summary'),false);if(!alive())return false;d.open=true;await delay(180);}
      }
      if(!alive())return false;
      el=target(id);if(!el)return false;
      if(el.tagName==='DETAILS'&&!el.open){await visit(el.querySelector(':scope > summary'),false);if(!alive())return false;el.open=true;await delay(180);}
      const focus=el.matches('input,select,button,summary')?el:el.querySelector(':scope > summary')||el;
      if(!await visit(focus,false))return false;
      activeNode=focus;focus.classList.add('fv-guide-focus');focus.focus?.({preventScroll:true});
      await delay(600);if(alive()){box.remove();activeBox=null;setTimeout(()=>{if(alive())cancel();},4000);}return true;
    }finally{if(alive()&&activeBox===box){box.remove();activeBox=null;}}
  }
  document.addEventListener('keydown',e=>{if(e.key==='Escape'&&(activeBox||activeNode))cancel();},true);
  function answer(area, raw, previous) {
    const text=clean(raw);
    const intro=starts[area] || ['Switch workspaces','Find a saved project'];
    const menu=()=>({text:'What would you like to do in '+(names[area]||'this workspace')+'? Choose a topic or ask where to find a control.',choices:intro});
    if (/^(?:help|navigation help|find a setting|how do i (?:start|navigate)|where do i start|what can i do here|show me around|how (?:do i|to) (?:use|navigate) fervor)$/.test(text))return menu();
    let hit=topics.find(t=>clean(t.title)===text&&(t.area===area||t.area==='all'))||topics.find(t=>clean(t.title)===text);
    if(!hit && previous && /^(?:where (?:is|was) (?:that|it)(?: again)?|show me(?: where)?|how do i find it)$/.test(text)){
      if(previous.startsWith('control/'))return {text:'Here is the control from your last question.',navTopic:previous};
      hit=topics.find(t=>t.area+'/'+t.title===previous);
    }
    const isHelp=/^(?:(?:please |hey )?(?:open |take me to |go to |bring up |locate |how (?:do|can|would|should|to)|where|which (?:menu|button|tool|tab)|show me (?:how|where)|help me (?:find|navigate|locate)|find (?:the |a )?(?:setting|tool)|what (?:does|is the .* (?:button|tool))|can you (?:show|tell) me (?:how|where)))\b/.test(text);
    const shortTopic=(area==='bay'||previous) && text.split(' ').length<=3 && topics.some(t=>clean(t.title)===text || t.terms.split(' ').includes(text));
    const adjustment=/\b(?:need to|have to|should i|how to|what to)\b.*\b(?:adjust|change|increase|decrease|set|widen|reduce)\b/.test(text);
    if (!hit && !isHelp && !shortTopic && !adjustment)return null;
    if(!hit&&(isHelp||adjustment)){const exact=specific.find(([a,re])=>a===area&&re.test(text));if(exact)hit=topics.find(t=>t.area===area&&t.title===exact[2]);}
    if (!hit && shortTopic && /^(?:undo|redo|simplify|simulate|outline|export|orbit|zoom|pan|help)$/.test(text))return null;
    // Leave design feedback, dimensions and generic questions to the existing chat.
    const ask=words(text);
    if (!hit) {
      const explicit=/\bshape builder\b/.test(text)?'builder':/\bin (?:the )?model(?: studio| editor)?\b/.test(text)?'mold':/\b(?:in|using) (?:the )?(bay|stitch|mold)\b/.exec(text)?.[1];
      const pool=topics.filter(t=>!explicit||t.area===explicit||t.area==='all');
      const ranked=pool.map(t=>{
        const title=words(t.title),terms=words(t.terms);
        const score=ask.reduce((n,w)=>n+(title.includes(w)?3:terms.includes(w)?2:0),0);
        return {t,score:score ? score+(t.area===(explicit||area)?1.5:0):0};
      }).sort((a,b)=>b.score-a.score);
      hit=ranked[0]?.score>0?ranked[0].t:null;
    }
    if (isHelp && (!hit || /^(where|find|which|show me where)/.test(text))) {
      const control=findControl(area,raw);
      if(control && !hit?.selector)return control;
    }
    if(!hit)return /^(where|find|which (?:tool|menu|tab|button)|help me find|show me where)/.test(text)?menu():null;
    return {text:(hit.area!=='all'&&hit.area!==area?(names[hit.area]||hit.area)+' · ':'')+hit.steps,navTopic:hit.area+'/'+hit.title};
  }
  function mountLibrary(library) {
    const launch=document.createElement('button');
    launch.type='button';launch.textContent='Prompt';launch.title='Ask how to use FERVOR, even offline';
    library.querySelector('[data-examples]').after(launch);
    const dlg=document.createElement('dialog');dlg.className='fv-app-dialog fv-library-prompt';
    dlg.setAttribute('aria-label','Prompt');
    dlg.innerHTML='<header><h2>Prompt</h2><button type="button" aria-label="Close">×</button></header><div class="dc-log" role="log" aria-live="polite"></div><form><label>Ask about FERVOR<input type="text" maxlength="2500" placeholder="Where are my saved projects?"></label><button type="submit">Send</button></form>';
    document.body.append(dlg);
    const log=dlg.querySelector('[role=log]'),input=dlg.querySelector('input');
    let previous;
    function reply(raw) {
      const message=answer('bay',raw,previous)||answer('bay','Find a setting');
      previous=message.navTopic;
      const line=document.createElement('p');line.textContent=message.text;log.replaceChildren(line);
      if(canGuide(message.navTopic))line.append(' ',action(message.navTopic));
      for(const choice of message.choices||[]){
        const chip=document.createElement('button');chip.type='button';chip.textContent=choice;
        chip.onclick=()=>reply(choice);log.append(chip);
      }
    }
    launch.onclick=()=>{reply('Find a setting');dlg.showModal();input.focus();};
    dlg.querySelector('header button').onclick=()=>dlg.close();
    dlg.querySelector('form').onsubmit=e=>{e.preventDefault();if(input.value.trim())reply(input.value);input.value='';input.focus();};
  }
  return {index,answer,target,canGuide,highlight,action,cancel,mountLibrary};
})();
