def apply(change):
    from pathlib import Path
    picker=(Path(__file__).parent/'tint-picker.js').read_text()
    change("""function attachPicker(button){if(!button||pickers.has(button))return;const input=document.createElement('select');input.className='fv9-art-tint';for(const [hex,name] of Object.entries(PALETTE)){const option=document.createElement('option');option.value=hex;option.textContent=name;input.appendChild(option);}input.title='Muted Art palette';input.setAttribute('aria-label','Art background color');input.value=tint;input.addEventListener('change',()=>setTint(input.value));if(button.className==='fv84-theme')button.before(input);else button.after(input);pickers.set(button,input);}""",picker)
    change("input.title='Art palette · '+PALETTE[tint];", "input.title='Art palette · '+PALETTE[tint];input.setAttribute('aria-label',input.title);")
    change("localStorage.setItem(TINT,tint);}catch(_){}applyTint();}", "localStorage.setItem(TINT,tint);}catch(_){}applyTint();for(const item of swatches)item.setAttribute('aria-pressed',String(item.value===tint));window.dispatchEvent(new Event('fervor:theme-change'));}")
    change("'--fv-art-radio-paper':raise", """'--fv-art-radio-paper':raise,'--fv-stage-sky':mix(tint,'#08090b',.16),'--fv-stage-ground':mix(tint,'#908e85',.22),'--fv-stage-bed':mix(tint,'#cfcbc1',.13)""")
    change("const bg=ctx.createLinearGradient(0,0,0,h);", """const artStyle=document.body.classList.contains('fv-theme-art')?getComputedStyle(stage):null;
    const artColor=(key,fallback)=>artStyle?.getPropertyValue(key).trim()||fallback;
    const bg=ctx.createLinearGradient(0,0,0,h);""")
    for old,token in [("dark?'#242523':'#faf9f6'","--fv-stage-ground"),("dark?'#141614':'#e8e7e1'","--fv-stage-sky"),("dark?'#42433e':'#c5c4bc'","--fx-line"),("dark?'#323530':'#e7e7dd'","--fv-stage-bed"),("dark?'#262923':'#f4f3eb'","--fx-bg")]:
        change(old,"artColor('"+token+"',"+old+")")
    change("r.background=new Ge(E?3289649:15592164),f.material.color.set(E?3683634:15131612)", """const art=document.body.classList.contains('fv-theme-art')?getComputedStyle(s):null;r.background=new Ge(art?.getPropertyValue('--fv-stage-sky').trim()||(E?3289649:15592164)),f.material.color.set(art?.getPropertyValue('--fv-stage-ground').trim()||(E?3683634:15131612))""")
    change('window.MoldFabrication?.update("ms",[s.x,s.z,s.y],Ie.root.userData.signet?.wall)', 'window.MoldFabrication?.update("ms",[s.x,s.z,s.y],Ie.root.userData.signet?.wall),window.FervorBuildDetails?.([s.x,s.z,s.y],Ie.root.children.length>0)')
    change('function z3(){if(!Ie)return;let s=Ie.root,e=va==="rotate"?s.rotation.toArray().slice(0,3).map(Dt.radToDeg):va==="scale"?s.scale.toArray():s.position.toArray();["x","y","z"].forEach((t,n)=>{window.FervorUnits?.setInputKind(Ee(t),va==="translate"?1:0);Ee(t).value=+e[n].toFixed(4)}),Ee("xhint").textContent={translate:"Position in mm \\xB7 Y is up",rotate:"Angle in degrees",scale:"Scale factors \\xB7 1 is original size"}[va];for(let t of Pn.querySelectorAll("[data-ms-xform]"))t.setAttribute("aria-pressed",t.dataset.msXform===va)}function Y5(s){va=s,Qr("transform"),zt.setMode(_a,va),z3()}Ee("apply").onclick=()=>{if(!Ie)return;let s=["x","y","z"].map(n=>Ee(n).valueAsNumber);if(!s.every(Number.isFinite)||va==="scale"&&s.some(n=>n<=0)){xn("Enter valid values. Scale factors must be positive.");return}let e=Ie.root,t=Ca(e);va==="rotate"?e.rotation.set(...s.map(Dt.degToRad)):(va==="scale"?e.scale:e.position).fromArray(s),ir({type:"transform",before:t,after:Ca(e)})};', (Path(__file__).parent/'transform-panel.js').read_text())
    change('Ee(e).focus(),Ee(e).select()', 'transformGroups.get(va).inputs[e].focus(),transformGroups.get(va).inputs[e].select()')
    change("getComputedStyle(canvas).getPropertyValue('--sl-paper').trim()||'#1c1714'", "getComputedStyle(document.body).getPropertyValue('--fx-bg').trim()||'#211b17'")
    change('zt.show(Ie.root,s.signetView?', 'FervorWood.restore(Ie.root),zt.show(Ie.root,s.signetView?')
    wood=(Path(__file__).parent/'wood-grain.js').read_text()
    change("window.MoldViewport = function(stage)",wood+"\nwindow.MoldViewport = function(stage)")
    change("function modelColor(){","""function modelColor(){
    const wood=MoldLook.presets[p.material];if(wood?.wood)return [1,3,5].map(i=>parseInt(wood.color.slice(i,i+2),16)/255);""")
    change("function setOptics(m,patch){","function setOptics(m,patch){window.FervorWood?.apply(m,patch.wood,patch.woodSeed);")
    change("finish:MoldLook.builderFinish(p.material,p.fabrication),cut,layers", "finish:{...MoldLook.builderFinish(p.material,p.fabrication),woodSeed:p.woodSeed??FervorWood.seedFor(p.foeDocumentId)},cut,layers")
    change("builderFinish:()=>({color:hexColor()","builderFinish:()=>({woodSeed:p.woodSeed??FervorWood.seedFor(p.foeDocumentId),wood:MoldLook.presets[p.material]?.wood,color:hexColor()")
    change("if(p.material===key&&JSON.stringify(config)", "if(!FervorWood.species[key]&&p.material===key&&JSON.stringify(config)")
    change("record();tintEditing=false;p.material=key;", "record();tintEditing=false;p.material=key;if(FervorWood.species[key])p.woodSeed=FervorWood.newSeed();")
    change("choose(item.ids.includes(current)?current:representative[item.id])", "choose(item.id==='solidWood'?representative.solidWood:item.ids.includes(current)?current:representative[item.id])")
    change("const patch=MoldLook.presets[key];\n if(previous", "const preset=MoldLook.presets[key],patch=preset.wood?{...preset,woodSeed:FervorWood.newSeed()}:preset;\n if(previous")
    change("zt.show(t.root,t.camera)","FervorWood.restore(t.root),zt.show(t.root,t.camera)")
    change("'vec3 neutral(vec3 c)", "FervorWood.glsl,'uniform float woodKind,woodSeed;', 'vec3 neutral(vec3 c)")
    change("'color=mix(color,reflective,metalness);'", "'color=mix(color,reflective,metalness);if(woodKind>.5){float timber=fvWood(vec3(p.x,p.z,-p.y),woodKind,woodSeed);color*=max(.18,timber*timber);}'")
    change("'keyPower','surfaceOpacity']", "'keyPower','surfaceOpacity','woodKind','woodSeed']")
    change("gl.uniform3fv(locations.pigment,pigment);","gl.uniform1f(locations.woodSeed,model.woodSeed??FervorWood.seedFor(model.foeDocumentId));gl.uniform1f(locations.woodKind,FervorWood.species[model.finish?.wood]||0);gl.uniform3fv(locations.pigment,pigment);")
    change('function Eh(s){Ee("panel").hidden=!s', 'function Eh(s){if(s&&window.FervorFloatingTools?.owns("ms"))return;Ee("panel").hidden=!s')
    change("function setInspector(open){\n    collapsed=!open;", "function setInspector(open){\n    if(open&&window.FervorFloatingTools?.owns('md'))return;collapsed=!open;")
    change("function setInspector(open){app.classList.toggle('sl-inspector-closed'", "function setInspector(open){if(open&&window.FervorFloatingTools?.owns('sl'))return;app.classList.toggle('sl-inspector-closed'")
    change("status.className='fv85-save-status';", "status.className='fv85-save-status';status.tabIndex=0;")
    change("item.top.querySelector('.fv83-export').disabled=", """const connection=navigator.onLine?'Online':'Offline';
    item.status.dataset.online=String(navigator.onLine);
    const saveLabel=item.status.textContent;item.status.setAttribute('aria-label',connection+' · '+saveLabel);
    item.status.title=connection+' · '+saveLabel+' — '+item.status.title;
    item.top.querySelector('.fv83-export').disabled=""")
    change("window.FervorChrome={sync};","window.addEventListener('online',sync);window.addEventListener('offline',sync);window.FervorChrome={sync};")
    change("paintedArt=art;updateUI();", """paintedArt=art;document.getElementById('fervor-bay')?.style.setProperty('--bay-wallpaper','url('+JSON.stringify(img.currentSrc||img.src)+')');updateUI();""")
    change("  lock:'<rect", """  ruler:'<path d="m3 16 13-13 5 5L8 21Zm4-4 2 2m1-5 2 2m1-5 2 2"/>',
  guides:'<rect x="3" y="3" width="18" height="18" rx="1"/><path d="M9 3v18m6-18v18M3 9h18M3 15h18"/>',
  inspectSection:'<path d="m3 8 9-5 9 5-9 5Zm0 0v8l9 5 9-5V8m-9 5v8m-6-6 12-7" />',
  lock:'<rect""")
    change('<button class="sl-tool" id="ms-fit"', '<button type="button" class="sl-tool" id="ms-tool-guides" data-view-section="guides" data-ms-icon="guides" title="Show or hide the reference grid"><span>Guides</span></button><button type="button" class="sl-tool" data-ms-tool="measure" data-ms-icon="ruler" title="Measure the distance between two surface points"><span>Measure</span></button><button type="button" class="sl-tool" data-ms-tool="section" data-ms-icon="inspectSection" title="Inspect a cross section through the model"><span>Section</span></button><button class="sl-tool" id="ms-fit"')
    change('<h2>Display</h2><label>Grid<input id="ms-grid" type="checkbox" checked></label>', '<div id="ms-view-guides"><h2>Guides</h2><label>Grid<input id="ms-grid" type="checkbox" checked></label></div>')
    inspect_panes = """<section data-ms-pane="measure" hidden><h2>Measure</h2><output id="ms-measure-result" aria-live="polite">Select the first point on the model.</output><button type="button" class="md-pill" id="ms-measure-clear">Clear points</button></section>
    <section data-ms-pane="section" hidden><h2>Section</h2><label>Plane<select id="ms-section-axis"><option value="x">X</option><option value="y">Y</option><option value="z">Z</option></select></label><label>Position <output id="ms-section-value"></output><input id="ms-section-depth" type="range" min="0" max="100" step="0.5" value="50"></label><label>Flip side<input id="ms-section-flip" type="checkbox"></label><button type="button" class="md-pill" id="ms-section-end">Show whole model</button></section>"""
    change('<section data-ms-pane="orbit">',inspect_panes+'<section data-ms-pane="orbit">')
    change('get previewRoot(){return d},captureThumbnail', """get previewRoot(){return d},sectionBounds(){return new wt().setFromObject(d,true);},sectionPlane(axis,level,flip){if(!n.isWebGLRenderer)return false;n.clippingPlanes=axis?[new er(new F().setComponent('xyz'.indexOf(axis),flip?1:-1),flip?-level:level)]:[];U();return true;},captureThumbnail""")
    change('window.FervorMoldStudio={modelThumbnail', 'window.FervorMoldStudio={inspectionViewport:()=>zt,modelThumbnail')
    change('function se(E,ee){T.detach(),d&&r.remove(d)', 'function se(E,ee){window.FervorInspection?.reset();T.detach(),d&&r.remove(d)')
    change('n.render(r,i),p&&U()', 'n.render(r,i),window.FervorInspection?.project(),p&&U()')
    # The toolbar and inspector share the Model material picker and its live state.
    change("if(studio)adapter().showMaterialInspector();", """if(studio){MoldLook.closeAll();by('ms-subnav').querySelector('[data-ms-select="material"]').click();}""")
    change("pane.append(panel);}else pane.querySelector", """panel.setAttribute('aria-label','Model materials');by('ms-inline-material').append(panel);}else pane.querySelector""")
    change("b.onclick=()=>{if(open===kind)", "b.onclick=()=>{if(prefix==='ms'&&kind==='material'&&window.FervorMVP?.enabled&&window.FervorMaterialPicker?.open('ms'))return;if(open===kind)")
    change("policy(cfg).keys.find(match)||'custom'", "policy(cfg).keys.find(match)||Object.keys(presets).find(match)||'custom'")
    change("const names={stonewareCream:", "const names={maple:'Maple',oak:'Oak',walnut:'Walnut',stonewareCream:")
    change("const presets={clay:", """const presets={
     maple:{wood:'maple',color:'#d5b88c',metalness:0,roughness:.55},
     oak:{wood:'oak',color:'#b98b5a',metalness:0,roughness:.6},
     walnut:{wood:'walnut',color:'#714c38',metalness:0,roughness:.5},clay:""")
    change("{id:'composite',name:'Composites'", "{id:'solidWood',name:'Solid wood',sample:'#714c38',ids:['concept:walnut','concept:maple','concept:oak']},\n  {id:'composite',name:'Composites'")
    change("polymer:'pla',composite:'wood'", "polymer:'pla',solidWood:'concept:walnut',composite:'wood'")
    change("  const modelMaterial=by('ms-material-tool');modelMaterial.className='ms-material-menu';modelMaterial.replaceChildren(document.createTextNode('Materials'));modelMaterial.setAttribute('aria-controls','ms-panel');by('ms-panel').querySelector('.ms-inspector-tabs').append(modelMaterial);\n  // A dedicated Model inspector item uses the existing material panel and does not leave competing tool tabs selected.\n  const modelTabs=by('ms-panel').querySelector('.ms-inspector-tabs');\n  const originalOpen=modelMaterial.onclick;modelMaterial.onclick=()=>{originalOpen?.();modelMaterial.setAttribute('aria-pressed','true');for(const b of modelTabs.querySelectorAll('[data-ms-page]'))b.setAttribute('aria-pressed','false');};\n  modelTabs.addEventListener('click',e=>{if(e.target.closest('[data-ms-page]'))modelMaterial.setAttribute('aria-pressed','false');});\n","")
    change('model:["orbit","transform","pose","ring"]','model:["orbit","transform","light","material","pose","ring"]')
    change('zt?.setMode(s==="output"?"orbit"', 'zt?.setMode(["output","light","material","measure","section"].includes(s)?"orbit"')
    change('K5(s==="pan"?"orbit":s)', 'K5(["pan","measure","section"].includes(s)?"orbit":s)')
    change('function Qr(s){_a=s,Cf();','function Qr(s){window.FervorModelPanels?.select(s);_a=s,Cf();')
    change('<button data-ms-select="transform">Transform</button>','<button data-ms-select="transform">Transform</button><button data-ms-select="light">Light</button><button data-ms-select="material" aria-controls="ms-inline-material">Material</button>')
    change('<section data-ms-pane="transform" hidden>', '<section data-ms-pane="material" id="ms-inline-material" hidden></section><section data-ms-pane="light" id="ms-inline-light" hidden></section><section data-ms-pane="transform" hidden>')
    change('<div class="ms-section"><h2>Materials</h2>','<div class="ms-section" hidden><h2>Materials</h2>')
    change("let open=null,buttonMap={};","let open=null,buttonMap={};const floating=panel,lightViews=new Map();")
    change("const close=()=>{open=null;panel.hidden=true;", "const close=()=>{lightViews.delete(floating);open=null;panel.hidden=true;")
    change("function header(label){panel.innerHTML=", """function render(kind,panel=floating){
  function header(label){if(panel!==floating){panel.replaceChildren();const h=document.createElement('h2');h.textContent=label;panel.append(h);return;}panel.innerHTML=""")
    change("function render(kind){if(kind==='light')", "if(kind==='light')")
    change("const change=(patch)=>{v=light({...v,...patch});sync();opts.setLight(v);};", """lightViews.set(panel,value=>{v=light(value);sync();});
  const change=patch=>{v=light({...v,...patch});opts.setLight(v);for(const update of lightViews.values())update(v);};""")
    change("const api={close,refresh(){if(open)render(open);}};", """const api={close,refresh(){if(open)render(open);if(prefix==='ms'&&lightViews.has(document.getElementById('ms-inline-light')))lightViews.get(document.getElementById('ms-inline-light'))(opts.getLight());},inlineLight(host){render('light',host);}};""")
    change("return {defaults,light,direction,material,changes,", "return {inlineLight(prefix,host){mounted.get(prefix)?.inlineLight(host);},defaults,light,direction,material,changes,")
    change("rail.matches('#fv22-toolrail,.md-rail[aria-label=\"Modeling tools\"]')","rail.matches('#fv22-toolrail,.md-rail')")
    change('>Create project</button></footer></form>', '>Create Project</button></footer></form>')
    change("button.textContent='Create project';delete dialog.dataset.creating", "button.textContent='Create Project';delete dialog.dataset.creating")
