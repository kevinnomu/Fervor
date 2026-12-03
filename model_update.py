from pathlib import Path
root = Path(__file__).resolve().parent

def apply(change):
    mark = '<div class="fv-home-wordmark" role="img" aria-label="FERVOR"><strong aria-hidden="true">FERVOR</strong></div>'
    version = '<div class="fv83-release-label">9.1.12</div>'
    change(mark+version, version+mark)
    change('window.MoldMesh = (() => {', (root/'utensils.js').read_text()+'\nwindow.MoldMesh = (() => {')
    change('function vessel(p, limit = p.height) {','function vessel(p, limit = p.height) {\n    if(FervorUtensils.has(p))return FervorUtensils.build(p,limit);')
    change("const groups=()=>{","Object.assign(blocks,FervorUtensils.presets);\n  const groups=()=>{")
    change("['3D solids',names(blocks)]","['3D solids',names(blocks,n=>!Object.hasOwn(FervorUtensils.presets,n))]")
    change("['Cutlery & utensil blanks',utensilNames]","['Utensils',Object.keys(FervorUtensils.presets)]")
    change("p.profile=radii.slice();p.profileZ=null;p.wall=2;", "p.profile=radii.slice();p.profileZ=block?.knots?.slice()||null;p.utensilDepth=1;if(Object.hasOwn(FervorUtensils.presets,name))p.utensilHandleOnly=true;else delete p.utensilHandleOnly;p.wall=2;")
    change("function drawProfile(){","""function drawProfile(){
    const utensil=FervorUtensils.has(p),wrap=$('profile-wrap');
    $('utensil-controls').hidden=!utensil;
    $('utensil-scope-row').hidden=!utensil;
    $('utensil-handle-only').checked=p.utensilHandleOnly===true;
    if(utensil)$('utensil-depth').value=String(Math.round((p.utensilDepth??1)*100));
    const title=utensil?'Width profile':'Side profile';
    wrap.querySelector('h3').textContent=title;
    $('profile').setAttribute('aria-label',utensil?'Drag points to change utensil width and length':'Drag points horizontally and vertically to shape the vessel');
    wrap.querySelector('p').textContent=utensil?'Drag a point sideways to change the width, or along the length to move it. Drag the tip to adjust the overall length.':'Drag sideways to change radius; drag vertically to reposition a node. Pull the top point up or down to change overall height.';""")
    change('<div id="md-clay-controls" hidden>', '''<div id="md-utensil-controls" hidden><label class="md-field">Depth profile (%) <input type="number" min="25" max="200" step="5" id="md-utensil-depth" value="100"></label></div><div id="md-clay-controls" hidden>''')
    change("  function profileStart(e){","""  $('utensil-depth').addEventListener('change',e=>{
    if(!FervorUtensils.has(p))return;
    const input=e.currentTarget,value=input.valueAsNumber;
    if(!Number.isFinite(value)){input.value=Math.round((p.utensilDepth??1)*100);return;}
    record();p.utensilDepth=mesh.clamp(value,25,200)/100;rebuild();
  });
  function profileStart(e){""")
    change("$('height-label').textContent=vase?'Height (mm)'", """const utensil=FervorUtensils.has(p);
    if(utensil){$('hollow-row').hidden=true;$('cross-row').hidden=true;}
    $('vessel').textContent=utensil?'Profile':'Revolve';
    $('height-label').textContent=utensil?'Length (mm)':vase?'Height (mm)'""")
    change("const loc=p.profile.map((r,i)=>pt([r*ca,-r*sa,nodeZ(i)]));","const loc=p.profile.map((r,i)=>pt(FervorUtensils.has(p)?[r,0,nodeZ(i)]:[r*ca,-r*sa,nodeZ(i)]));")
    change("if(normal[0]*xyz[0]+normal[1]*xyz[1]<=.001)continue;", """if(FervorUtensils.has(p)){
          if(FervorUtensils.handleWeight(p,xyz[2]/p.height)===0)continue;
          const width=FervorUtensils.profileRadius(p,xyz[2]/p.height),u=Math.max(-1,Math.min(1,xyz[0]/Math.max(.15,width)));
          const v=normal[1]<0?u/4:.5-u/4;hit=[(v>.5?v-1:v)*2*Math.PI*Math.max(...p.profile),xyz[2]];continue;
        }
        if(normal[0]*xyz[0]+normal[1]*xyz[1]<=.001)continue;""")
    change("let sizing=null;resize.onpointerdown", """const modelRail=rail.matches('#fv22-toolrail,.md-rail[aria-label="Modeling tools"]');
    let sizing=null;resize.onpointerdown""")
    change("style('width',Math.max(48,Math.min(innerWidth-x-6,sizing.w", "if(!modelRail)style('width',Math.max(48,Math.min(innerWidth-x-6,sizing.w")
    change("style('width',Math.max(48,Math.min(innerWidth-x-6,b.width+", "if(!modelRail)style('width',Math.max(48,Math.min(innerWidth-x-6,b.width+")
    change("move(b.left,b.top);label();","""if(modelRail){style('width','70px');style('height',Math.min(innerHeight-12,Math.max(260,Math.min(580,b.height)))+'px');}
      move(b.left,b.top);label();""")
    change("const baseGroups=()=>MoldForms.groups()", "const studioPreviewImages="+(root/'shape-previews.json').read_text()+";\nconst baseGroups=()=>MoldForms.groups()")
    change("function basePreview(name,finish){","""function basePreview(name,finish){
 if(Object.hasOwn(FervorUtensils.presets,name)){
   const {height,profile}=FervorUtensils.presets[name];
   return {src:studioPreviewImages[name],dimensions:(2*Math.max(...profile))+' mm wide · '+height+' mm long'};
 }""")
    change("window.FervorExamples={open,preview,", "window.FervorExamples={studioImage:name=>studioPreviewImages[name],open,preview,")
    change("if(m.mode==='vessel' && (!m.crossSection", "if(m.mode==='vessel' && !FervorUtensils.has(m) && (!m.crossSection")
    change("if(m.mode==='vessel'&&((m.crossSection", "if(m.mode==='vessel'&&(FervorUtensils.has(m)||(m.crossSection")
    change("MoldMesh.vesselBackgroundNormals(m,faces,data,6,3);","if(!FervorUtensils.has(m))MoldMesh.vesselBackgroundNormals(m,faces,data,6,3);")
    change("if(p.mode==='vessel'){viewport.camera.pitch=.08;viewport.camera.yaw=0;}", """if(FervorUtensils.has(p)){viewport.camera.pitch=.34;viewport.camera.yaw=Math.PI-.56;}
    else if(p.mode==='vessel'){viewport.camera.pitch=.08;viewport.camera.yaw=0;}""")
    change("Math.abs(ctm.a)):1/sceneScale,zstep:", "Math.abs(ctm.a)):(FervorUtensils.has(p)?Math.cos(viewport.camera.yaw):1)/sceneScale,zstep:")
    change("return {src:'data:image/svg+xml;charset=utf-8,'+encodeURIComponent(image),dimensions:",
           "return {src:studioPreviewImages[name]||'data:image/svg+xml;charset=utf-8,'+encodeURIComponent(image),dimensions:")
    change("img.src=basePreview(name,'clay').src", "img.src=studioPreviewImages[name]||basePreview(name,'clay').src")

    change("x(mesh.radiusAt(p.profile,i/64,p.profileZ)),y(i/64)","x(FervorUtensils.has(p)?FervorUtensils.profileRadius(p,i/64):mesh.radiusAt(p.profile,i/64,p.profileZ)),y(i/64)")
    change("cy=h*.49+fitted.height*s*.28+camera.dy;","cy=h*.49+fitted.height*s*(FervorUtensils.has(model)?.50*Math.cos(camera.pitch):.28)+camera.dy;")

    change('<section id="md-surface-pane" hidden>', '<section id="md-surface-pane" hidden><label class="md-field" id="md-utensil-scope-row" hidden>Handle only<input id="md-utensil-handle-only" type="checkbox" title="Limit surface detail to the grip"></label>')
    change("  function profileStart(e){","""  $('utensil-handle-only').onchange=e=>{
    if(!FervorUtensils.has(p))return;
    record();p.utensilHandleOnly=e.target.checked;rebuild();
  };
  function profileStart(e){""")
    change("function rebuild(resetLayer=true,enforceMaterial=true){","""function rebuild(resetLayer=true,enforceMaterial=true){
    if(FervorUtensils.has(p)&&typeof p.utensilHandleOnly!=='boolean'){
      p.utensilHandleOnly=!(MoldForms.active(p)||p.marks?.length||p.bands?.length||p.clay?.length);
    }""")
