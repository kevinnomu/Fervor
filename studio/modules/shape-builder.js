(() => {
  const dlg=document.getElementById('fv-mold'), $=id=>document.getElementById('md-'+id);
  const mvp=()=>window.FervorMVP?.enabled===true;
  const mvpShapes=Object.freeze([...MoldForms.groups().flatMap(g=>g.entries)]);
  const mvpFinishes=Object.freeze(Object.keys(MoldLook.presets));
  const outline=MoldOutline, forms=MoldForms, mesh=MoldMesh, viewport=MoldViewport($('stage')), ns='http://www.w3.org/2000/svg';
  const player=MoldPlayer($);
  const pigments={clay:[.79,.46,.32],chalk:[248/255,246/255,240/255],graphite:[.39,.40,.39]};
  const defaults={mode:'vessel',hollow:true,crossSection:'circle',crossAspect:1,profile:mesh.example.slice(),height:80,wall:2,base:3,outlineWidth:60,outlineHeight:5,material:'clay',fabrication:null,grid:true,spacing:.2,threshold:140,name:'Studio vessel',source:null,parts:null,axis:'z',allTones:false,small:false,customColor:'#ca7552',xWall:false,texture:'smooth',pattern:'none',pitch:8,relief:.8,brush:12,marks:[],bands:[],clay:[],brushMode:'edge',symmetry:'free',strength:1,claySnap:false,penPressure:true,lipStyle:'none',lipWidth:2,lipHeight:4,lipBias:100,notchDepth:6,handleStyle:'none',handleSpan:32,handleReach:18,handleThickness:5,handlePosition:50,handleAngle:0,profileZ:null,guides:[],rulers:true,guideSnap:false,light:{...MoldLook.defaults}};
  let p={...defaults}, bounds=null, full=[], width=66, depth=66, height=80, layers=false, layer=1, timer=0;
  let tool='shape',pane='shape',snapshots=[],future=[],saveTimer=0,token=null,revision=0,preparing=false;
  const key='fervor_mold_draft_v1';
  try {
    const saved=JSON.parse(localStorage.getItem(key));
    if(saved && ['vessel','outline'].includes(saved.mode) && (saved.profile?.length===9||(saved.profile?.length>9&&(saved.mode==='outline'?saved.profile.length<=32:saved.profile.length===FervorUtensils.presets[saved.startingPreset]?.knots.length))) && saved.profile.every(Number.isFinite))p={...defaults,...saved};
  }catch(_){}
  const narrow=matchMedia('(max-width:900px)');
  let collapsed=narrow.matches;
  const logo=document.querySelector('#fv-header-home img');
  if(logo)$('home').append(logo.cloneNode());
  for(const el of dlg.querySelectorAll('[data-icon]'))el.insertAdjacentHTML('afterbegin',FervorIcon(el.dataset.icon,19));
  const round=x=>Math.round(x*10)/10, pressed=(el,on)=>el.setAttribute('aria-pressed',String(on));
  const say=t=>{$('message').textContent=t;};
  const reliefStatus=t=>{say(t);$('relief-feedback').textContent=t;};
  const profile=$('profile'),overlay=document.createElementNS(ns,'svg');
  overlay.id='md-handles';overlay.setAttribute('aria-label','Editable model points');
  $('stage').insertBefore(overlay,$('plate'));
  let sceneScale=1,profileSpan=42,profileDrag=null,stageDrag=null,importId=0,outlineDrag=null,selected=null,plane=null;
  function svg(parent,tag,props){
    const el=document.createElementNS(ns,tag);for(const [k,v] of Object.entries(props))el.setAttribute(k,v);
    parent.append(el);return el;
  }
  const guidesAndOutlines=svg(overlay,'g',{});
  const vesselNodes=svg(overlay,'g',{});
  let stroke=null,basis=null,brushAt=null,placing=false,wrapArmed=false,markKind='text',markIndex=-1,markSource=null;
  let partIds=[],partDrag=null,listSize=-1;
  const editing=()=>tool==='shape'||tool==='sculpt'||tool==='select';
  function origin(){
    const b=partDrag?.origin||stroke?.origin||outlineDrag?.origin||bounds;
    return p.anchor&&b?{...b,cx:p.anchor[0],cy:p.anchor[1]}:b;
  }
  let projection=null,clayStroke=null,clayFrame=0,spaceHeld=false;
  function whichBrush(){return p.mode==='vessel'&&p.brushMode==='edge'?'build':p.brushMode;}
  function brushControls(){
    const active=tool==='sculpt',edge=whichBrush()==='edge';
    $('clay-controls').hidden=$('brush-row').hidden=!active;$('brush-mode').value=whichBrush();
    const option=(el,v)=>Array.from(el.options).find(o=>o.value===v);
    const outlineOption=option($('brush-mode'),'edge'),band=option($('symmetry'),'band');if(outlineOption)outlineOption.disabled=p.mode!=='outline';if(band)band.disabled=p.mode!=='vessel';
    $('strength-row').hidden=$('symmetry-row').hidden=$('snap-row').hidden=edge;
    $('strength').value=p.strength;$('symmetry').value=p.mode!=='vessel'&&p.symmetry==='band'?'free':p.symmetry;$('clay-snap').checked=p.claySnap;$('pen').checked=p.penPressure;$('pen-row').hidden=edge;
  }
  function surfaceHit(e){
    if(!projection)return null;
    const r=$('stage').getBoundingClientRect();brushAt=[e.clientX-r.left,e.clientY-r.top];
    const proj=clayStroke?.projection||projection;
    return MoldClay.pick(clayStroke?.faces||full,proj.pt,proj.depth,...brushAt,p,origin());
  }
  function addDab(v,pressure){
    const spec=clayStroke.spec,prev=spec.points.at(-1),pt=p.claySnap?v.map(Math.round):v.map(n=>Math.round(n*1000)/1000);
    let dx=prev?pt[0]-prev[0]:0;const dy=prev?pt[1]-prev[1]:0;
    const wrap=p.mode==='vessel'?2*Math.PI*Math.max(...p.profile):0;if(wrap)dx-=Math.round(dx/wrap)*wrap;
    const d=Math.hypot(spec.band?0:dx,dy);if(prev&&d<Math.max(.2,spec.radius/6))return;
    const force=p.penPressure?pressure:1;
    const n=prev?Math.max(1,Math.ceil(d/(spec.radius*.45))):1;
    for(let i=1;i<=n;i++)spec.points.push(prev?[prev[0]+dx*i/n,prev[1]+dy*i/n,(prev[2]??1)+(force-(prev[2]??1))*i/n]:[...pt,force]);
    if(!clayFrame)clayFrame=requestAnimationFrame(()=>{clayFrame=0;if(clayStroke)rebuild();});
  }
  function planePoint(e){
    if(!basis)return null;
    const r=$('stage').getBoundingClientRect(),dx=e.clientX-r.left-basis.zero[0],dy=e.clientY-r.top-basis.zero[1];
    const [a,b,c,f]=basis.matrix,det=a*f-b*c;
    return Math.abs(det)<1e-6?null:[(f*dx-c*dy)/det,(a*dy-b*dx)/det];
  }
  const knots=()=>mesh.profileKnots(p.profile,p.profileZ);
  const nodeZ=i=>knots()[i]*p.height;
  const guidePanel=$('guide-panel'),guideList=$('guide-list');let guideDrag=null,guideOpen=false,profileFrame=0;
  function validGuides(){return (Array.isArray(p.guides)?p.guides:[]).filter(g=>g&&['x','z'].includes(g.axis)&&Number.isFinite(g.value)).slice(0,30);}
  function cleanGuides(){p.guides=validGuides();}
  function tickLength(px){const m=80/Math.max(.001,px),power=10**Math.floor(Math.log10(m));return ([1,2,5,10].find(n=>n*power>=m)||10)*power;}
  function drawGuides(pt,ca,sa,s){
    if(layers||player.active)return;
    const w=$('stage').clientWidth,h=$('stage').clientHeight,project=(x,z)=>pt([x*ca,-x*sa,z]),[cx,cy]=project(0,0),[_,top]=project(0,p.height);
    const face=p.mode==='vessel'&&Math.abs(viewport.camera.pitch)<.45;
    if(p.rulers!==false){
      const L=tickLength(s),px=L*s,base=h-22,start=18;
      const bar=$('scale-bar');bar.hidden=false;bar.textContent='';bar.style.left=start+'px';bar.style.bottom='12px';bar.style.width=px+'px';bar.textContent=round(L)+' mm';
      if(face){const x=Math.max(24,Math.min(w-54,cx+Math.max(...p.profile)*s+30)),r=Math.max(...p.profile),left=Math.max(18,cx-r*s),right=Math.min(w-18,cx+r*s),y=Math.max(19,Math.min(h-55,top-16));
        const line=(x1,y1,x2,y2)=>svg(guidesAndOutlines,'line',{x1,y1,x2,y2,stroke:'#8ebdd8','stroke-width':1,'pointer-events':'none'});
        const text=(x,y,content,anchor='middle')=>{const t=svg(guidesAndOutlines,'text',{x,y,fill:'#a9d1e6','font-size':11,'text-anchor':anchor,'paint-order':'stroke',stroke:'#202321','stroke-width':2,'pointer-events':'none'});t.textContent=content;};
        if(right>left){line(left,y,right,y);line(left,y-4,left,y+4);line(right,y-4,right,y+4);text((left+right)/2,y-6,round(2*r)+' mm');}
        const t=Math.max(12,top),b=Math.min(h-35,cy);if(b>t){line(x,t,x,b);line(x-4,t,x+4,t);line(x-4,b,x+4,b);text(x+7,(t+b)/2,round(p.height)+' mm','start');}
      }
    }else $('scale-bar').hidden=true;
    if(!face||!guideOpen)return;
    for(const [i,g]of validGuides().entries()){
      const a=g.axis==='x'?project(g.value,0):project(0,g.value),v=g.axis==='x';
      if(!Number.isFinite(a[0])||!Number.isFinite(a[1]))continue;
      const coords=v?{x1:a[0],x2:a[0],y1:0,y2:h}:{x1:0,x2:w,y1:a[1],y2:a[1]};
      svg(guidesAndOutlines,'line',{...coords,stroke:'#64c9e5','stroke-width':1.1,'stroke-dasharray':'5 5','pointer-events':'none'});
      svg(guidesAndOutlines,'line',{...coords,stroke:'transparent','stroke-width':12,'pointer-events':'stroke','data-guide-index':i,class:v?'md-v-guide':'md-h-guide'});
      const t=svg(guidesAndOutlines,'text',{x:v?a[0]+5:8,y:v?14:a[1]-5,fill:'#a7e4f4','font-size':11,'paint-order':'stroke',stroke:'#202321','stroke-width':2,'pointer-events':'none'});t.textContent=(v?'X ':'Z ')+round(g.value)+' mm';
    }
  }
  function renderGuideList(){cleanGuides();guideList.replaceChildren();p.guides.forEach((g,i)=>{const row=document.createElement('label'),name=document.createElement('span'),input=document.createElement('input'),del=document.createElement('button');name.textContent=g.axis.toUpperCase();input.type='number';input.dataset.fvPower='1';input.step='.1';input.value=round(g.value);input.setAttribute('aria-label',g.axis.toUpperCase()+' guide position in millimetres');input.onchange=()=>{const value=input.valueAsNumber;if(Number.isFinite(value)){g.value=mesh.clamp(value,g.axis==='x'?-500:0,500);save();viewport.draw();}input.value=round(g.value);};del.textContent='×';del.setAttribute('aria-label','Remove guide');del.onclick=e=>{e.preventDefault();p.guides.splice(i,1);renderGuideList();save();viewport.draw();};row.append(name,input,del);guideList.append(row);});$('rulers').checked=p.rulers!==false;$('guide-snap').checked=!!p.guideSnap;}
  function showGuides(on){guideOpen=on;guidePanel.hidden=!on;pressed($('guides'),on);if(on){if(p.mode==='vessel')selectTool('shape');renderGuideList();}viewport.draw();}
  guidePanel.addEventListener('pointerdown',e=>e.stopPropagation());guidePanel.addEventListener('pointermove',e=>e.stopPropagation());$('guides').onclick=()=>showGuides(!guideOpen);$('guide-close').onclick=()=>showGuides(false);
  for(const [id,axis]of [['guide-h','z'],['guide-v','x']])$(id).onclick=()=>{cleanGuides();if(p.guides.length>=30)return;p.guides.push({axis,value:axis==='z'?p.height/2:Math.max(...p.profile)/2});renderGuideList();save();viewport.draw();};
  $('guide-clear').onclick=()=>{p.guides=[];renderGuideList();save();viewport.draw();};
  window.addEventListener('fervor:units-change',()=>viewport.draw());
  $('rulers').onchange=()=>{p.rulers=$('rulers').checked;save();viewport.draw();};$('guide-snap').onchange=()=>{p.guideSnap=$('guide-snap').checked;save();};
  function snapToGuide(axis,v,step){if(!guideOpen||!p.guideSnap)return v;const candidates=validGuides().filter(g=>g.axis===axis).map(g=>g.value);const near=candidates.sort((a,b)=>Math.abs(a-v)-Math.abs(b-v))[0];return Number.isFinite(near)&&Math.abs(near-v)<Math.max(.25,6*step)?near:v;}
  function minimumRadius(i){return p.hollow?Math.max(1,p.wall+.25):(i===0||i===p.profile.length-1?0:.5);}
  function points(parent,positions,active){
    positions.forEach(([cx,cy],i)=>{
      svg(parent,'circle',{cx,cy,r:active?4.6:3.6,fill:'var(--fx-bg)',stroke:'var(--fx-text)','stroke-width':1.4,'pointer-events':'none'});
      const node=svg(parent,'circle',{cx,cy,r:9,fill:'transparent',class:'md-node','data-index':i,'pointer-events':'all'});
      if(parent===profile){
        node.setAttribute('tabindex','0');node.setAttribute('role','slider');node.setAttribute('aria-label','Radius at '+round(nodeZ(i))+' mm above the base; use arrow keys for radius and height');
        node.setAttribute('aria-valuemin',String(round(minimumRadius(i))));node.setAttribute('aria-valuemax','150');node.setAttribute('aria-valuenow',String(round(p.profile[i])));
      }
    });
  }
  $('stage').onMoldProject=(pt,ca,sa,s)=>{
    sceneScale=s;guidesAndOutlines.replaceChildren();$('scale-bar').hidden=true;drawGuides(pt,ca,sa,s);
    const ce=Math.cos(viewport.camera.pitch),se=Math.sin(viewport.camera.pitch);
    projection={pt,depth:([x,y,z])=>-(sa*x+ca*y)*ce+z*se};
    const showNodes=p.mode==='vessel' && editing() && !placing && !layers && !player.active
      && (tool!=='sculpt' || whichBrush()==='edge');
    vesselNodes.style.display=showNodes?'':'none';
    if(tool==='sculpt'&&whichBrush()!=='edge'&&!placing){
      if(brushAt&&!layers&&!player.active)svg(guidesAndOutlines,'circle',{cx:brushAt[0],cy:brushAt[1],r:p.brush*s,fill:'#ffda9f12',stroke:'#edc58b','stroke-width':1.2});
      return;
    }
    if(layers||player.active||(!editing()&&!placing))return;
    if(p.mode==='vessel'&&placing){
      const zero=pt([0,0,0]),ex=pt([1,0,0]),ey=pt([0,0,1]);basis={zero,matrix:[ex[0]-zero[0],ex[1]-zero[1],ey[0]-zero[0],ey[1]-zero[1]]};return;
    }
    if(p.mode==='outline'){
      const center=origin();
      const pos=(x,y,z)=>pt(outline.position(x,y,z,p.axis,center,p.outlineHeight));
      const zero=pos(0,0,p.outlineHeight),ex=pos(1,0,p.outlineHeight),ey=pos(0,1,p.outlineHeight);
      plane=[ex[0]-zero[0],ex[1]-zero[1],ey[0]-zero[0],ey[1]-zero[1]];
      basis={zero,matrix:plane};
      if(placing)return;
      if(tool==='sculpt'&&brushAt)svg(guidesAndOutlines,'circle',{id:'md-brush-circle',cx:brushAt[0],cy:brushAt[1],r:p.brush*s,fill:'#f3c07819',stroke:'#bc874c','stroke-dasharray':'4 3'});
      p.parts.forEach((group,g)=>group.forEach((loop,l)=>{
        const xy=loop.map(([x,y])=>pos(x,y,p.outlineHeight+forms.reliefAt(p,x,y)));
        svg(guidesAndOutlines,'polygon',{points:xy.map(v=>v.join(',')).join(' '),fill:'none',stroke:tool==='select'&&partIds.includes(g)?'#f0983f':'#f5e5bf','stroke-width':tool==='select'&&partIds.includes(g)?2.8:1.2,'pointer-events':'none'});
        if(tool==='sculpt'||tool==='select')return;
        xy.forEach(([cx,cy],i)=>{
          const key=[g,l,i].join('-'),active=selected?.join('-')===key;
          svg(guidesAndOutlines,'circle',{cx,cy,r:active?5:3.6,fill:active?'#f4bb63':'#fff8e7',stroke:'#353229','stroke-width':1.3,'pointer-events':'none'});
          svg(guidesAndOutlines,'circle',{cx,cy,r:7,fill:'transparent',class:'md-outline-node','data-vertex':key,'pointer-events':'all'});
        });
      }));
      return;
    }
    const loc=p.profile.map((r,i)=>pt(FervorUtensils.has(p)?[r,0,nodeZ(i)]:[r*ca,-r*sa,nodeZ(i)]));
    svg(guidesAndOutlines,'polyline',{points:loc.map(v=>v.join(',')).join(' '),fill:'none',stroke:'#ffe6aa','stroke-width':1,'stroke-dasharray':'3 4'});
    // Keep each hit target attached throughout a drag, including touch capture.
    if(vesselNodes.childElementCount!==loc.length*2){
      vesselNodes.replaceChildren();
      points(vesselNodes,loc,true);
    }else{
      loc.forEach(([cx,cy],i)=>{
        for(const circle of [vesselNodes.children[2*i],vesselNodes.children[2*i+1]]){
          circle.setAttribute('cx',cx);circle.setAttribute('cy',cy);
        }
      });
    }
  };
  function drawProfile(){
    const utensil=FervorUtensils.has(p),wrap=$('profile-wrap');
    $('utensil-controls').hidden=!utensil;
    $('utensil-scope-row').hidden=!utensil;
    $('utensil-handle-only').checked=p.utensilHandleOnly===true;
    if(utensil)$('utensil-depth').value=String(Math.round((p.utensilDepth??1)*100));
    const title=utensil?'Width profile':'Side profile';
    wrap.querySelector('h3').textContent=title;
    $('profile').setAttribute('aria-label',utensil?'Drag points to change utensil width and length':'Drag points horizontally and vertically to shape the vessel');
    wrap.querySelector('p').textContent=utensil?'Drag a point sideways to change the width, or along the length to move it. Drag the tip to adjust the overall length.':'Drag sideways to change radius; drag vertically to reposition a node. Pull the top point up or down to change overall height.';
    profile.replaceChildren();
    const span=profileSpan, x=r=>120+99*r/span, y=t=>152-136*t;
    for(let j=0;j<5;j++)svg(profile,'line',{x1:12,x2:228,y1:y(j/4),y2:y(j/4),stroke:'var(--fx-line)','stroke-dasharray':'2 4'});
    const samples=Array.from({length:65},(_,i)=>[x(FervorUtensils.has(p)?FervorUtensils.profileRadius(p,i/64):mesh.radiusAt(p.profile,i/64,p.profileZ)),y(i/64)]);
    const outline=samples.concat(samples.slice().reverse().map(([a,b])=>[240-a,b]));
    svg(profile,'polygon',{points:outline.map(v=>v.join(',')).join(' '),fill:'var(--fx-hover)',stroke:'var(--fx-line-2)','stroke-width':1.3});
    svg(profile,'line',{x1:120,x2:120,y1:8,y2:161,stroke:'var(--fx-line-2)','stroke-dasharray':'2 3'});
    points(profile,p.profile.map((r,i)=>[x(r),y(knots()[i])]),false);
  }
  // Document identity and its chat belong to the open project, not an Undo step.
  function historyShape(value){const {designChat,foeDocumentId,...shape}=value;return JSON.parse(JSON.stringify(shape));}
  function shapeSnapshot(){return JSON.stringify(historyShape(p));}
  function record(){
    const state=shapeSnapshot();
    if(snapshots.at(-1)!==state)snapshots.push(state);
    if(snapshots.length>32)snapshots.shift();future=[];
  }
  function builderEditHistory(){
    const current=historyShape(p),encode=stack=>FervorFer.revisions([...stack.map(value=>historyShape(JSON.parse(value))),current]);
    return {format:'fervor-mold-builder-history',version:1,undo:encode(snapshots),redo:encode(future)};
  }
  function validateBuilderHistory(value,history){
    const validate=state=>{
      if(!state||!['vessel','outline'].includes(state.mode)||!(state.profile?.length===9||(state.profile?.length>9&&(state.mode==='outline'?state.profile.length<=32:state.profile.length===FervorUtensils.presets[state.startingPreset]?.knots.length)))||!state.profile.every(Number.isFinite))throw Error('Invalid editable builder definition.');
      window.FervorObjectCore.inspectData(state);
      if(mvp())window.FervorMVPAdmission.assertNative('mold',{format:'fervor-mold-builder',state});
    };
    validate(value);
    if(history==null)return {undo:[],redo:[]};
    window.FervorObjectCore.inspectData(history);
    if(history.format!=='fervor-mold-builder-history'||history.version!==1||!Array.isArray(history.undo)||!Array.isArray(history.redo))throw Error('Invalid portable Builder history.');
    const current=historyShape(value),decode=edits=>FervorFer.unwind(current,edits,32).map(state=>{
      if(Object.hasOwn(state,'foeDocumentId')||Object.hasOwn(state,'designChat'))throw Error('Builder history cannot replace project identity or chat.');
      validate(state);return JSON.stringify(state);
    });
    return {undo:decode(history.undo),redo:decode(history.redo)};
  }
  function restoreBuilderDefinition(value,{history,replace=false}={}){
    // Decode both stacks before changing the current design. Older files start
    // with empty history; same-project programmatic edits still record Undo.
    const checked=validateBuilderHistory(value,history),replacing=replace||history!==undefined||!!value.foeDocumentId&&value.foeDocumentId!==p.foeDocumentId;
    const next={...defaults,...JSON.parse(JSON.stringify(value))};
    if(!replacing&&!next.foeDocumentId)next.foeDocumentId=p.foeDocumentId;
    cancelNewProject({focus:false});
    if(replacing){snapshots=checked.undo;future=checked.redo;}else record();
    p=next;partIds=[];markIndex=-1;selected=null;markSource=null;
    builderChat=window.FervorDesignChat?.restore(p.designChat);external=null;rebuild(true,false);save();
  }
  let sliced=null,sliceBusy=false,external=null,externalId=0;
  let centeredFor=null,centeredFaces=[];
  function printSource(){
    if(external)return external;
    assertBuilderReady();
    if(centeredFor!==full){
      centeredFor=full;centeredFaces=full;
      if(p.anchor&&full.length){
        const box=[[Infinity,-Infinity],[Infinity,-Infinity]];
        for(const f of full)for(const v of f)for(let k=0;k<2;k++){box[k][0]=Math.min(box[k][0],v[k]);box[k][1]=Math.max(box[k][1],v[k]);}
        const [x,y]=box.map(([lo,hi])=>(lo+hi)/2);
        if(Math.abs(x)+Math.abs(y)>.00001)centeredFaces=full.map(f=>f.map(v=>[v[0]-x,v[1]-y,v[2]]));
      }
    }
    return {faces:centeredFaces,size:[width,depth,height],name:p.name};
  }
  function invalidate(){sliced=null;$('slice-save').hidden=$('slice-view').hidden=true;$('slice-result').textContent='';token=null;revision++;$('start').disabled=true;$('estimate').textContent='';}
  function stop(){clearInterval(timer);timer=0;$('play').textContent='Play';}
  let draftPending=false;
  function flushDraft(){
    if(!draftPending)return true;
    clearTimeout(saveTimer);saveTimer=null;
    try{localStorage.setItem(key,JSON.stringify(p));draftPending=false;return true;}
    catch(_){const message='Draft could not be saved locally. Save a portable .fer in Bay or export the model before closing.';say(message);throw Error(message);}
  }
  function save(){
    if(window.FervorMoldStudio?.currentId()==='builder')window.FervorDriveSync?.edited('mold',window.FervorMold?.builderDocumentId());
    draftPending=true;clearTimeout(saveTimer);
    saveTimer=setTimeout(()=>{try{flushDraft();}catch(_){}},120);
  }
  window.addEventListener('beforeunload',event=>{if(!draftPending)return;try{flushDraft();}catch(_){event.preventDefault();event.returnValue='';}});
  function exampleMask(){
    return Array.from({length:40},(_,j)=>Array.from({length:36},(_,i)=>{
      const x=i-17.5,y=j-19.5;
      return (x/18)**2+(y/20)**2<=1 && (x/10)**2+((y+3)/10)**2>1?'1':'0';
    }).join(''));
  }
  function ensureParts(){
    if(p.parts?.length)return;
    if(p.source){
      // Older drafts only retain luminance. Recover their previous threshold and size.
      p.parts=outline.trace(p.source,p.threshold,true,true,p.outlineWidth).parts;
    }else{
      const rows=exampleMask(),w=rows[0].length;
      const gray=rows.join('').replace(/1/g,'\x00').replace(/0/g,'\xff');
      p.parts=outline.trace({w,h:rows.length,gray},140,true,true,p.outlineWidth).parts;
    }
  }
  let handleKernel=null,kernelPending=null,handleError='',handleFaces=null;
  const details=MoldBuilderDetails;
  function assertBuilderReady(){if(details.active(p)&&(!handleKernel||handleError||!handleFaces))throw Error(handleError||'Preparing the attached handles. Wait for the model to finish.');}
  function readyControls(){const blocked=details.active(p)&&(!handleKernel||!!handleError||!handleFaces);for(const id of ['new-project','quick-project','handle-project','export','sim','layers'])$(id).disabled=blocked; $('handle-status').textContent=blocked?(handleError||'Preparing solid handle geometry…'):details.active(p)?(details.isNotch(p)?'Notch cut into the rim. Export includes the cut.':'Handle joined to the vessel. Export includes the solid geometry.'):'No handle selected.';$('handle-retry').hidden=!blocked||!handleError;}
  function prepareKernel(){if(handleKernel||kernelPending)return;kernelPending=Promise.resolve().then(()=>window.MoldBuilderKernel()).then(api=>{handleKernel=api;kernelPending=null;if(details.active(p)){rebuild();if(pane==='handles'&&!handleError)faceHandle();}}).catch(e=>{kernelPending=null;handleError='Solid modeling unavailable: '+e.message;readyControls();say(handleError);});}
  function make(z){
    if(p.mode!=='vessel')return outline.solid(p.parts,p,z,origin());
    if(!details.active(p))return mesh.vessel(p,z);
    if(!handleKernel){prepareKernel();return mesh.vessel(p,z);}
    if(z>=p.height-1e-6){if(handleFaces)return handleFaces;try{handleFaces=details.build(handleKernel,p,mesh.vessel(p,p.height));handleError='';return handleFaces;}catch(e){handleError=e.message;return mesh.vessel(p,z);}}
    return handleFaces?details.clip(handleKernel,handleFaces,z):mesh.vessel(p,z);
  }
  function modelColor(){
    const wood=MoldLook.presets[p.material];if(wood?.wood)return [1,3,5].map(i=>parseInt(wood.color.slice(i,i+2),16)/255);
    return p.material==='custom'?[1,3,5].map(i=>parseInt(p.customColor.slice(i,i+2),16)/255):details.finishes[p.material]?.color||pigments[p.material]||pigments.clay;
  }
  function countLayers(){return Math.max(1,Math.ceil(height/p.spacing-1e-9));}
  function displayLayer(){
    const n=countLayers();layer=mesh.clamp(Math.round(layer),1,n);
    const cut=layers?Math.min(height,layer*p.spacing):height;
    $('scrub').max=n;$('scrub').value=layer;$('layer-label').textContent=layer+' / '+n;
    $('playbar').hidden=!layers;
    viewport.setMesh(cut===height?full:make(cut),{...p,width,height,depth,color:modelColor(),finish:{...MoldLook.builderFinish(p.material,p.fabrication),layerPitch:p.spacing,surfaceTexture:p.texture,woodSeed:p.woodSeed??FervorWood.seedFor(p.foeDocumentId)},cut,layers});
  }
  function rebuild(resetLayer=true,enforceMaterial=true){
    if(FervorUtensils.has(p)&&typeof p.utensilHandleOnly!=='boolean'){
      p.utensilHandleOnly=!(MoldForms.active(p)||p.marks?.length||p.bands?.length||p.clay?.length);
    }
    invalidate();stop();handleFaces=null;handleError='';
    p.height=mesh.clamp(p.height,1,300);p.profileZ=knots().slice();cleanGuides();
    p.crossAspect=mesh.clamp(Number(p.crossAspect)||1,.35,1);const fabrication=MoldMaterialGuide.normalize(p.fabrication);if(enforceMaterial&&!external&&p.mode==='vessel'&&p.hollow&&fabrication?.auto&&!p.clay?.length){const floor=MoldMaterialGuide.wallTarget(fabrication,MoldFabrication.current()),target=floor+Math.max(0,...(p.marks||[]).map(m=>-(Number(m.rise)||0)),...(p.bands||[]).map(m=>-(Number(m.rise)||0))),factor=['oval','rounded-rectangle'].includes(p.crossSection)?p.crossAspect:1;const feasible=Math.min(...p.profile)*factor-.25;if(target<=feasible)p.wall=Math.max(p.wall,target);if(floor<=p.height-.25)p.base=Math.max(p.base,floor);}p.wall=mesh.clamp(p.wall,.4,p.hollow?Math.max(.4,Math.min(...p.profile)*(p.crossSection==='oval'||p.crossSection==='rounded-rectangle'?p.crossAspect:1)-.25):30);
    p.base=mesh.clamp(p.base,.4,p.height-.25);
    const vase=p.mode==='vessel';
    if(!vase)ensureParts();
    bounds=p.parts?.length?outline.bounds(p.parts):null;
    full=make(vase?p.height:Infinity);
    if(details.active(p)&&(!handleKernel||handleError||!handleFaces)){if(player.active)player.hide();layers=false;pressed($('solid'),true);pressed($('layers'),false);pressed($('sim'),false);}
    let low=[Infinity,Infinity,Infinity],high=[-Infinity,-Infinity,-Infinity];
    for(const tri of full)for(const v of tri)for(let k=0;k<3;k++){if(v[k]<low[k])low[k]=v[k];if(v[k]>high[k])high[k]=v[k];}
    [width,depth,height]=high.map((v,k)=>v-low[k]);
    if(!vase)p.outlineWidth=bounds.width;
    if(resetLayer)layer=countLayers();
    profileSpan=profileDrag?profileSpan:Math.max(8,Math.max(...p.profile)*1.16);
    drawProfile();displayLayer();save();
    if(!external)$('slice-source').textContent='Current model · '+p.name;
    $('doc').textContent=p.name;$('dims').textContent=[width,depth,height].map(round).join(' × ')+' mm';
    window.MoldFabrication?.update('md',[width,depth,height],vase&&p.hollow?p.wall:null);
    window.MoldMaterialGuide?.update('md',[width,depth,height],vase&&p.hollow?{wall:p.wall,base:p.base}:null);
    pressed($('vessel'),vase);pressed($('outline'),!vase);
    $('profile-wrap').hidden=$('hollow-row').hidden=$('cross-row').hidden=!vase;$('cross-section').value=p.crossSection||'circle';$('cross-aspect-row').hidden=!vase||!['oval','rounded-rectangle'].includes(p.crossSection);$('cross-aspect').value=p.crossAspect;$('hollow').checked=p.hollow;
    $('wall-row').hidden=$('base-row').hidden=!vase||!p.hollow;
    $('axis-row').hidden=vase;$('axis').value=p.axis;
    $('width-label').textContent=vase?'Body width (mm)':'Artwork width (mm)';
    const utensil=FervorUtensils.has(p);
    if(utensil){$('hollow-row').hidden=true;$('cross-row').hidden=true;}
    $('vessel').textContent=utensil?'Profile':'Revolve';
    $('height-label').textContent=utensil?'Length (mm)':vase?'Height (mm)':'Extrusion depth (mm)';
    $('width').value=round(vase?2*Math.max(...p.profile):bounds.width);$('height').value=round(vase?p.height:p.outlineHeight);
    $('wall').value=round(p.wall);$('base').value=round(p.base);
    $('vessel-details').hidden=!vase||p.hollow===false;
    $('lip-tab').disabled=$('vessel-details').hidden;
    $('lip-tab').title=$('lip-tab').disabled?'Lip settings require a hollow vessel.':'';
    if(pane==='lip'&&$('lip-tab').disabled)tab('shape',false);
    $('lip-style').value=p.lipStyle;$('lip-controls').hidden=p.lipStyle==='none';
    $('handle-style').value=p.handleStyle;const hfit=document.getElementById('md-handle-fit');if(hfit)hfit.value=p.handleFit||'adaptive';$('handle-controls').hidden=!details.active(p);$('handle-options').hidden=!vase||p.hollow===false;$('handle-unavailable').hidden=vase&&p.hollow!==false;for(const b of $('handle-tiles').querySelectorAll('[data-md-handle-choice]'))pressed(b,b.dataset.mdHandleChoice===p.handleStyle);
    for(const [id,key]of Object.entries(detailFields))$(id).value=p[key]??({lipBias:100,notchDepth:6})[key];
    for(const tile of $('lip-tiles').children)pressed(tile,tile.dataset.lip===p.lipStyle);
    const notch=details.isNotch(p);
    for(const id of ['handle-span','handle-reach','handle-thickness','handle-position','handle-fit'])if($(id))$(id).closest('label').hidden=notch;
    $('notch-width').parentElement.hidden=!notch;
    if(notch)$('notch-width').value=details.notchWidth(p);
    $('notch-depth').parentElement.hidden=!notch;readyControls();
    $('wall').min=round(fabrication?.auto&&vase&&p.hollow?Math.min(MoldMaterialGuide.wallTarget(fabrication,MoldFabrication.current()),Math.max(.4,Math.min(...p.profile)*(['oval','rounded-rectangle'].includes(p.crossSection)?p.crossAspect:1)-.25)):.4);$('base').min=round(fabrication?.auto&&vase&&p.hollow?Math.min(MoldMaterialGuide.wallTarget(fabrication,MoldFabrication.current()),p.height-.25):.4);$('wall').max=round(Math.max(.4,Math.min(...p.profile)*(['oval','rounded-rectangle'].includes(p.crossSection)?p.crossAspect:1)-.25));$('base').max=round(height-.25);
    syncMaterialAppearance();$('quick-project').disabled=$('new-project').disabled;$('show-grid').checked=p.grid;$('spacing').value=p.spacing;
    $('x-wall').checked=p.xWall;$('color').value=hexColor();
    for(const k of ['texture','pattern'])for(const b of $(k).children)if(b.dataset.choice)pressed(b,p[k]===b.dataset.choice);
    for(const k of ['pitch','relief'])$(k).value=p[k];
    $('tones-row').hidden=!p.source?.ink;$('tones').value=p.allTones?'all':'ink';
    $('detail-row').hidden=!p.source;$('detail').checked=p.small;
    $('threshold-row').hidden=!p.source;$('threshold').value=p.threshold;
    $('source-hint').textContent=p.source?p.source.name:'Use a dark silhouette on a light background.';
    brushControls();$('brush').value=p.brush;
    syncMarks();syncBands();syncBuilderRelief();syncClayMove();partPanel();syncShapeLibrary();
    if(player.active)showPrintSource();
    $('undo').disabled=!snapshots.length;$('redo').disabled=!future.length;
    window.FervorMVPMold?.sync();
  }
  function undo(redo){
    const from=redo?future:snapshots,to=redo?snapshots:future;
    if(!from.length)return;partIds=[];
    to.push(shapeSnapshot());p={...defaults,...JSON.parse(from.pop()),foeDocumentId:p.foeDocumentId,designChat:p.designChat};markIndex=-1;selected=null;rebuild(true,false);if(tool==='shape')faceView();
    say(redo?'Edit restored.':'Edit undone.');
  }
  function setInspector(open){
    if(open&&window.FervorFloatingTools?.owns('md'))return;collapsed=!open;dlg.classList.toggle('md-inspector-off',collapsed);
    $('inspector-toggle').setAttribute('aria-expanded',String(open));viewport.draw();
  }
  function tab(name,open=true){
    if(name!=='surface')wrapArmed=false;pane=name;for(const v of ['shape','handles','lip','print','look','surface'])$(v+'-pane').hidden=name!==v;
    pressed($('form-tab'),['shape','handles','lip'].includes(name));pressed($('lip-tab'),name==='lip');
    pressed($('handles-tab'),name==='handles');pressed($('handle-tool'),name==='handles');pressed($('surface-tab'),name==='surface');pressed($('shape-tab'),name!=='print');pressed($('mold-tab'),name==='shape');pressed($('output-tab'),name==='print');$('appearance').setAttribute('aria-expanded',String(name==='look'));pressed($('appearance'),name==='look');
    if(open)setInspector(true);
  }
  function faceView(){
    if(FervorUtensils.has(p)){viewport.camera.pitch=.34;viewport.camera.yaw=Math.PI-.56;}
    else if(p.mode==='vessel'){viewport.camera.pitch=.08;viewport.camera.yaw=0;}
    else{viewport.camera.pitch=p.axis==='x'?.03:Math.PI/2;viewport.camera.yaw=p.axis==='x'?-Math.PI/2:0;}
    viewport.draw();
  }
  function selectTool(name){
    wrapArmed=false;placing=false;
    if(player.active){player.hide();pressed($('sim'),false);pressed($('solid'),true);}

    tool=name;brushAt=null;brushControls();partPanel();for(const b of dlg.querySelectorAll('[data-mold-tool]')){
      const active=b.dataset.moldTool===tool;pressed(b,active);b.classList.toggle('chosen',active);
    }
    if(editing()){
      setView(false);tab('shape',!narrow.matches);if(narrow.matches)setInspector(false);if(tool!=='sculpt'||whichBrush()==='edge')faceView();else if(p.mode==='vessel'&&viewport.camera.pitch<.11)viewport.camera.pitch=.35;
      say(name==='select'?(p.mode==='vessel'?'Set model dimensions in Shape.':'Click a part and drag to move it. Shift-click to select several.') :name==='sculpt'?(whichBrush()==='edge'?'Drag an edge to pull the surrounding outline.':'Drag on the surface · Hold Space and drag to orbit · [ and ] resize the brush.') :p.mode==='vessel'?'Drag nodes sideways or vertically. Pull the top node to change height.':'Drag a point to reshape the outline. Use the arrow keys to nudge it.');
    }else {if(name==='orbit'&&p.mode==='outline'&&(viewport.camera.pitch>=1.56||viewport.camera.pitch<=.035)){viewport.camera.pitch=.55;viewport.camera.yaw+=.32;}say(name==='pan'?'Drag to move the build plate.':'Drag to orbit · Scroll to zoom');}
    viewport.draw();
  }
  function setView(isLayers){
    if(player.active){player.hide();$('doc').textContent=p.name;$('dims').textContent=[width,depth,height].map(round).join(' × ')+' mm';}pressed($('sim'),false);placing=false;
    stop();layers=isLayers;pressed($('solid'),!layers);pressed($('layers'),layers);
    if(layers && editing())selectTool('orbit');
    displayLayer();
  }
  function setMode(mode){
    if(mode===p.mode)return;record();p.mode=mode;p.startingPreset=null;
    if(!p.source)p.name=mode==='vessel'?'Studio vessel':'Studio pendant';
    selected=null;if(mode==='vessel'&&tool==='sculpt')selectTool('shape');rebuild();viewport.fit();if(mode==='outline')selectTool('shape');else if(tool==='shape')faceView();say(mode==='vessel'?'Drag the profile to shape the vessel.':'Dark areas become solid. Enclosed openings stay open.');
  }
  function dragOutline(e){
    const hit=e.target.closest('[data-vertex]');if(!hit||!plane)return false;
    e.stopPropagation();e.preventDefault();
    selected=hit.dataset.vertex.split('-').map(Number);
    const [g,l,i]=selected, [x,y]=p.parts[g][l][i];
    outlineDrag={id:e.pointerId,startX:e.clientX,startY:e.clientY,x,y,plane:plane.slice(),origin:{...bounds},recorded:false};
    MoldGestures.capture(overlay,e,profileEnd,profileMove);viewport.holdFrame(true);$('stage').focus({preventScroll:true});viewport.draw();return true;
  }
  function dragVertex(e){
    const d=outlineDrag;if(!d||d.id!==e.pointerId)return;
    const [a,b,c,f]=d.plane,det=a*f-b*c,dx=e.clientX-d.startX,dy=e.clientY-d.startY;
    if(Math.abs(det)<1e-5||(!d.recorded&&Math.hypot(dx,dy)<1))return;
    const x=d.x+(f*dx-c*dy)/det,y=d.y+(a*dy-b*dx)/det;
    if(!d.recorded){record();d.recorded=true;}
    if(outline.move(p.parts,...selected,x,y))rebuild();else say('Keep this edge clear of the neighboring outline.');
    e.preventDefault();
  }
  function finishVertex(e){
    if(!outlineDrag||outlineDrag.id!==e.pointerId)return;
    const changed=outlineDrag.recorded;outlineDrag=null;viewport.holdFrame(false);
    if(changed)rebuild();else viewport.draw();
  }
  $('utensil-depth').addEventListener('change',e=>{
    if(!FervorUtensils.has(p))return;
    const input=e.currentTarget,value=input.valueAsNumber;
    if(!Number.isFinite(value)){input.value=Math.round((p.utensilDepth??1)*100);return;}
    record();p.utensilDepth=mesh.clamp(value,25,200)/100;rebuild();
  });
  $('utensil-handle-only').onchange=e=>{
    if(!FervorUtensils.has(p))return;
    record();p.utensilHandleOnly=e.target.checked;rebuild();
  };
  function profileStart(e){
    if(e.button!==0||profileDrag||outlineDrag||guideDrag||stageDrag||partDrag||clayStroke||stroke)return;
    if(e.currentTarget===overlay&&dragOutline(e))return;
    const g=e.target.closest('[data-guide-index]');if(g&&guideOpen){const i=+g.dataset.guideIndex,guide=p.guides[i];if(!guide)return;e.preventDefault();e.stopPropagation();guideDrag={id:e.pointerId,i,x:e.clientX,y:e.clientY,value:guide.value,step:1/sceneScale,zstep:1/(sceneScale*Math.max(.1,Math.cos(viewport.camera.pitch)))};MoldGestures.capture(e.currentTarget,e,profileEnd,profileMove);return;}
    const node=e.target.closest('[data-index]');if(!node)return;
    e.preventDefault();e.stopPropagation();
    record();const i=+node.dataset.index,side=e.currentTarget===profile,ctm=side?profile.getScreenCTM():null;
    profileDrag={id:e.pointerId,index:i,x:e.clientX,y:e.clientY,r:p.profile[i],z:nodeZ(i),height:p.height,knots:knots().slice(),xstep:side?(profileSpan/99)/Math.max(.001,Math.abs(ctm.a)):(FervorUtensils.has(p)?Math.cos(viewport.camera.yaw):1)/sceneScale,zstep:side?(p.height/136)/Math.max(.001,Math.abs(ctm.d)):1/(sceneScale*Math.max(.1,Math.cos(viewport.camera.pitch)))};
    viewport.holdFrame(true);MoldGestures.capture(e.currentTarget,e,profileEnd,profileMove);
  }
  function profileMove(e){
    if(outlineDrag){dragVertex(e);return;}
    if(guideDrag&&guideDrag.id===e.pointerId){const d=guideDrag,g=p.guides[d.i];if(g){g.value=mesh.clamp(d.value+(g.axis==='x'?(e.clientX-d.x)*d.step:-(e.clientY-d.y)*d.zstep),g.axis==='x'?-500:0,500);renderGuideList();viewport.draw();}e.preventDefault();return;}
    if(!profileDrag||profileDrag.id!==e.pointerId)return;
    const d=profileDrag,i=d.index,dx=e.clientX-d.x,dy=e.clientY-d.y;
    p.profile[i]=mesh.clamp(snapToGuide('x',d.r+dx*d.xstep,d.xstep),minimumRadius(i),150);
    const z=snapToGuide('z',d.z-dy*d.zstep,d.zstep);
    if(i===p.profile.length-1)p.height=mesh.clamp(z,Math.max(1,p.base+.25),300);
    else if(i>0){const k=d.knots.slice(),gap=Math.min(.008,(k[i+1]-k[i-1])*.25);k[i]=mesh.clamp(z/d.height,k[i-1]+gap,k[i+1]-gap);p.profileZ=k;}
    if(!profileFrame)profileFrame=requestAnimationFrame(()=>{profileFrame=0;if(profileDrag)rebuild();});e.preventDefault();
  }
  function profileEnd(e){if(guideDrag&&guideDrag.id===e.pointerId){guideDrag=null;save();return;}if(outlineDrag){finishVertex(e);return;}if(profileDrag&&profileDrag.id===e.pointerId){profileDrag=null;if(profileFrame){cancelAnimationFrame(profileFrame);profileFrame=0;}viewport.holdFrame(false);rebuild();}}
  for(const el of [profile,overlay]){
    el.addEventListener('pointerdown',profileStart);
  }
  profile.addEventListener('keydown',e=>{
    const idx=e.target.dataset.index;if(idx==null||!['ArrowLeft','ArrowRight','ArrowUp','ArrowDown'].includes(e.key))return;
    e.preventDefault();record();
    const i=+idx,delta=(e.key==='ArrowLeft'||e.key==='ArrowDown'?-1:1)*(e.shiftKey?1:.25);if(e.key==='ArrowLeft'||e.key==='ArrowRight')p.profile[i]=mesh.clamp(p.profile[i]+delta,minimumRadius(i),150);else if(i===p.profile.length-1)p.height=mesh.clamp(p.height+delta,Math.max(1,p.base+.25),300);else if(i>0){const k=knots().slice();const gap=Math.min(.008,(k[i+1]-k[i-1])*.25);k[i]=mesh.clamp(k[i]+delta/p.height,k[i-1]+gap,k[i+1]-gap);p.profileZ=k;}
    rebuild();profile.querySelector('[data-index="'+idx+'"]').focus();
  });
  $('brush-mode').onchange=()=>{p.brushMode=$('brush-mode').value;brushControls();if(whichBrush()==='edge')faceView();else if(p.mode==='vessel'&&viewport.camera.pitch<.11)viewport.camera.pitch=.35;save();viewport.draw();};
  $('strength').onchange=()=>{p.strength=mesh.clamp(+$('strength').value||1,.1,5);brushControls();save();};
  $('symmetry').onchange=()=>{p.symmetry=$('symmetry').value;save();};$('pen').onchange=()=>{p.penPressure=$('pen').checked;save();};$('clay-snap').onchange=()=>{p.claySnap=$('clay-snap').checked;save();};
  $('brush').onchange=()=>{p.brush=mesh.clamp(Number($('brush').value)||12,2,60);$('brush').value=p.brush;viewport.draw();save();};
  $('stage').onpointerleave=()=>{if(!stroke){brushAt=null;if(tool==='sculpt')viewport.draw();}};
  $('stage').onpointerdown=e=>{
    if(player.active||stageDrag||partDrag||clayStroke||stroke||profileDrag||outlineDrag||guideDrag||e.target.closest('button,input,select'))return;
    if(spaceHeld&&!clayStroke&&!stroke){stageDrag=[e.pointerId,e.clientX,e.clientY];MoldGestures.capture($('stage'),e,endStageDrag);return;}
    if(tool==='select'&&p.mode==='outline'&&!placing){
      const v=planePoint(e);if(!v)return;const hit=MoldParts.hit(p.parts,...v);
      if(hit<0){partIds=[];partPanel();viewport.draw();return;}
      if(e.shiftKey)partIds=partIds.includes(hit)?partIds.filter(i=>i!==hit):[...partIds,hit];
      else if(!partIds.includes(hit))partIds=[hit];
      partPanel();viewport.draw();if(!partIds.includes(hit))return;
      partDrag={id:e.pointerId, at:v, parts:p.parts, origin:{...bounds}, changed:false};
      viewport.holdFrame(true);MoldGestures.capture($('stage'),e,endStageDrag);$('stage').focus();e.preventDefault();return;
    }
    if(placing){
      const v=surfaceHit(e);if(!v){reliefStatus('Click a visible outer surface, not the background, opening or interior wall.');return;}
      if(p.mode==='vessel'){
        const wrap=Math.max(...p.profile)*Math.PI*2;
        $('mark-x').value=Math.round(v[0]*200/wrap);
        $('mark-y').value=Math.round((v[1]/p.height*2-1)*100);
      }else{
        $('mark-x').value=Math.round(mesh.clamp((v[0]-bounds.cx)*200/bounds.width,-100,100));
        $('mark-y').value=Math.round(mesh.clamp((v[1]-bounds.cy)*200/bounds.height,-100,100));
      }
      placing=false;applyMark();return;
    }
    if(tool==='sculpt'&&whichBrush()!=='edge'){
      const v=surfaceHit(e);if(!v){say('Start on the outer surface.');return;}
      $('stage').focus({preventScroll:true});record();const spec={mode:whichBrush(),radius:p.brush,strength:p.strength,band:p.mode==='vessel'&&p.symmetry==='band',mirror:p.symmetry==='mirror',points:[]};
      clayStroke={spec,id:e.pointerId,faces:full,projection};p.clay=[...p.clay,spec];viewport.holdFrame(true);MoldGestures.capture($('stage'),e,endStageDrag);addDab(v,e.pointerType==='pen'?e.pressure:1);e.preventDefault();return;
    }
    if(tool==='sculpt'&&p.mode==='outline'){
      const v=planePoint(e);if(!v)return;
      const start=MoldSculpt.begin(p.parts,...v,p.brush);if(!start){say('Start your pull on an outline edge.');return;}
      stroke={start,at:v,id:e.pointerId,origin:{...bounds},changed:false};viewport.holdFrame(true);
      MoldGestures.capture($('stage'),e,endStageDrag);e.preventDefault();return;
    }
    if(e.target.closest('button,input,#md-playbar,[data-index],[data-vertex]'))return;
    if(editing())return;
    $('stage').focus({preventScroll:true});
    stageDrag=[e.pointerId,e.clientX,e.clientY];MoldGestures.capture($('stage'),e,endStageDrag);
  };
  $('stage').onpointermove=e=>{
    if(player.active)return;
    if(stageDrag&&spaceHeld&&stageDrag[0]===e.pointerId){const dx=e.clientX-stageDrag[1],dy=e.clientY-stageDrag[2];stageDrag=[e.pointerId,e.clientX,e.clientY];viewport.camera.yaw+=dx*.008;viewport.camera.pitch=mesh.clamp(viewport.camera.pitch+dy*.007,.025,1.53);viewport.draw();return;}
    if(partDrag?.id===e.pointerId){
      const v=planePoint(e);if(!v)return;const dx=v[0]-partDrag.at[0],dy=v[1]-partDrag.at[1];
      if(!partDrag.changed&&Math.hypot(dx,dy)*sceneScale<2)return;
      const moved=MoldParts.project(partDrag.parts,partIds,{dx,dy});if(!MoldParts.fits(moved,partIds)){say('Keep parts separate.');return;}
      if(!partDrag.changed){record();partDrag.changed=true;if(!p.anchor)p.anchor=[bounds.cx,bounds.cy];}
      p.parts=moved;rebuild();return;
    }
    if(tool==='sculpt'){
      const rect=$('stage').getBoundingClientRect();brushAt=[e.clientX-rect.left,e.clientY-rect.top];
      if(clayStroke?.id===e.pointerId){const v=surfaceHit(e);if(v)addDab(v,e.pointerType==='pen'?e.pressure:1);return;}
      if(stroke?.id===e.pointerId){
        const v=planePoint(e);if(!v)return;
        const dx=v[0]-stroke.at[0],dy=v[1]-stroke.at[1];
        if(!stroke.changed&&Math.hypot(dx,dy)*sceneScale<1)return;
        if(!stroke.changed){record();stroke.changed=true;}
        p.parts=MoldSculpt.deform(stroke.start,dx,dy);rebuild();
      }else viewport.draw();
      return;
    }
    if(!stageDrag||stageDrag[0]!==e.pointerId)return;
    const dx=e.clientX-stageDrag[1],dy=e.clientY-stageDrag[2];stageDrag=[e.pointerId,e.clientX,e.clientY];
    if(tool==='pan'||e.shiftKey){viewport.camera.dx+=dx;viewport.camera.dy+=dy;}
    else{viewport.camera.yaw+=dx*.008;viewport.camera.pitch=mesh.clamp(viewport.camera.pitch+dy*.007,.025,1.53);}
    viewport.draw();
  };
  function endStageDrag(e){
    if(stageDrag?.[0]===e.pointerId)stageDrag=null;
    if((partDrag||clayStroke||stroke)?.id!==e.pointerId)return;
    partDrag=null;clayStroke=null;stroke=null;
    cancelAnimationFrame(clayFrame);clayFrame=0;
    viewport.holdFrame(false);rebuild();
  }
  window.MoldGestures.bind($('stage'),{orbit(x,y){viewport.camera.yaw-=x*.007;viewport.camera.pitch=mesh.clamp(viewport.camera.pitch+y*.007,.025,1.53);viewport.draw();},pan(x,y){viewport.camera.dx-=x;viewport.camera.dy-=y;viewport.draw();},zoom:f=>viewport.zoom(f)});
  $('fit').onclick=$('scale').onclick=()=>{viewport.fit();if(editing())selectTool('orbit');};
  $('plus').onclick=()=>viewport.zoom(1.18);$('minus').onclick=()=>viewport.zoom(1/1.18);
  $('scrub').oninput=()=>{stop();layer=+$('scrub').value;displayLayer();};
  $('play').onclick=()=>{
    if(timer){stop();return;}
    if(layer>=countLayers())layer=1;
    displayLayer();$('play').textContent='Pause';
    timer=setInterval(()=>{layer=Math.min(countLayers(),layer+Math.max(1,Math.ceil(countLayers()/100)));displayLayer();if(layer>=countLayers())stop();},100);
  };
  for(const b of dlg.querySelectorAll('[data-mold-tool]'))b.onclick=()=>selectTool(b.dataset.moldTool);
  function simulationConfig(def){if(!def)return null;const assigned=MoldMaterialGuide.normalize(def.fabrication);if(assigned)return assigned;const id=MoldMaterialGuide.profileForFinish(def.material);return id?MoldLook.selectFinish(def.material,MoldMaterialGuide.select(id,null)):null;}
  function showPrintSource(){
    const source=printSource();
    $('doc').textContent=source.name;$('dims').textContent=source.size.map(round).join(' × ')+' mm';
    const normal=MoldSheet.axis(source.size);
    const def=external?(external.appearance||{fabrication:external.fabrication}):p;const assigned=MoldMaterialGuide.normalize(external?external.fabrication:p.fabrication);const fabrication=assigned||simulationConfig(def);MoldMaterialGuide.syncProcessControls('md',assigned,source.size,MoldFabrication.current());
    if(!fabrication){throw Error('Choose a manufacturing material in Materials to preview its making process.');}
    const color=def.material==='custom'?def.customColor:MoldLook.presets[def.material]?.color||def.customColor;
    if(normal<0){player.show(source.faces,source.size,'',fabrication,{color,illustrative:!assigned});return;}
    const demo=MoldSTL.place(MoldSheet.extrude(source.faces,normal,1),1,'z');
    player.show(demo.faces,demo.size,'Planar artwork · 1 mm preview thickness.',fabrication,{color,illustrative:!assigned});
  }
  function openSimulation(){
    if(player.active){$('sim-process-btn').click();return;}try{if(!external){assertBuilderReady();if(!simulationConfig(p)){window.FervorMaterialPicker?.open('md');say('Choose a manufacturing material to simulate its making process.');return;}}}catch(e){say(e.message);return;}placing=false;setView(false);selectTool('orbit');pressed($('solid'),false);pressed($('sim'),true);
    try{showPrintSource();}catch(e){setView(false);say(e.message);return;}if(narrow.matches)setInspector(false);
    say('Two fingers orbit · Pinch to zoom · Press Play to follow the fabrication process.');
  }
  $('sim').onclick=openSimulation;
  $('solid').onclick=()=>setView(false);$('layers').onclick=()=>setView(true);
  $('vessel').onclick=()=>setMode('vessel');$('outline').onclick=()=>setMode('outline');
  $('undo').onclick=()=>undo(false);$('redo').onclick=()=>undo(true);
  $('inspector-toggle').onclick=()=>setInspector(collapsed);
  function partPanel(){
    const on=tool==='select'&&p.mode==='outline'&&p.parts?.length;$('part-pane').hidden=!on;
    if(!on)return;partIds=partIds.filter(i=>i>=0&&i<p.parts.length);
    const select=$('part-list');
    if(listSize!==p.parts.length){
      select.replaceChildren();for(let i=-1;i<p.parts.length;i++){const o=document.createElement('option');o.value=String(i);o.textContent=i<0?'Choose a part…':'Part '+(i+1);select.append(o);}listSize=p.parts.length;
    }
    select.value=partIds.length===1?String(partIds[0]):'-1';$('part-count').textContent=partIds.length+' / '+p.parts.length;
    const box=partIds.length?outline.bounds(partIds.map(i=>p.parts[i])):null;
    for(const k of ['apply','copy','flip','x','y','width','angle'])$('part-'+k).disabled=!box;
    $('part-remove').disabled=!box||partIds.length===p.parts.length;
    if(box){$('part-x').value=round(box.cx);$('part-y').value=round(box.cy);$('part-width').value=round(box.width);}
  }
  function transform(options){
    if(!partIds.length)return;const next=MoldParts.project(p.parts,partIds,options);
    if(!MoldParts.fits(next,partIds)){say('Move the part clear of its neighbor first.');partPanel();return;}
    record();if(!p.anchor)p.anchor=[bounds.cx,bounds.cy];p.parts=next;rebuild();$('part-angle').value=0;
  }
  $('part-list').onchange=()=>{const i=+$('part-list').value;partIds=i<0?[]:[i];partPanel();viewport.draw();};
  $('part-all').onclick=()=>{partIds=p.parts.map((_,i)=>i);partPanel();viewport.draw();};
  $('part-apply').onclick=()=>{if(!partIds.length)return;const b=outline.bounds(partIds.map(i=>p.parts[i]));
    const nums=['x','y','width','angle'].map(k=>Number($('part-'+k).value));if(!nums.every(Number.isFinite)||nums[2]<.5||nums[2]>300)return;
    transform({dx:nums[0]-b.cx,dy:nums[1]-b.cy,sx:nums[2]/b.width,sy:nums[2]/b.width,angle:nums[3]});};
  $('part-flip').onclick=()=>transform({sx:-1});
  function addParts(groups){
    record();const n=p.parts.length;p.parts=MoldParts.add(p.parts,groups);partIds=groups.map((_,i)=>n+i);rebuild();viewport.fit();faceView();
  }
  $('part-copy').onclick=()=>{if(partIds.length)addParts(partIds.map(i=>p.parts[i]));};
  $('part-remove').onclick=()=>{if(!partIds.length||partIds.length===p.parts.length)return;
    record();p.parts=p.parts.filter((_,i)=>!partIds.includes(i));partIds=[];rebuild();};
  for(const name of forms.groups().flatMap(g=>g.entries).filter(n=>Object.hasOwn(forms.solids,n))){const opt=document.createElement('option');opt.value=opt.textContent=name;$('part-add').append(opt);}
  $('part-add').onchange=()=>{const make=forms.solids[$('part-add').value];if(make)addParts([make().map(r=>r.map(v=>v.map(n=>Math.round(n*1e6)/1e6)))]);$('part-add').value='';};
  $('library').onclick=()=>{tab('shape');$('shape-library').open=true;initShapeLibrary();$('shape-library').querySelector('summary').focus();$('shape-library').scrollIntoView({block:'nearest'});};
  $('emboss').onclick=()=>{tab('surface');$('emboss-section').scrollIntoView({block:'nearest'});$('mark-select').focus();};
  let markPattern='nomu-emblem';
  const nomuVariant=id=>['nomu','nomu-emblem','nomu-ring'].includes(id);
  const selectMarkPattern=window.FervorEmbossLibrary.patterns($('mark-designs'),id=>{wrapArmed=false;markPattern=id;markKind='pattern';markType();syncMarkDimensions();syncBuilderRelief();placing=true;reliefStatus('Click the piece to place this relief.');});
  const syncMarkFonts=window.FervorEmbossLibrary.fontPicker($('mark-fonts'),$('mark-font'));
  function markTextShape(word=$('mark-word').value,font=$('mark-font').value){return MoldEmboss.lettering(word,font,MoldEmboss.options('md-mark-'));}
  function syncMarkDimensions(){try{const m=markKind==='text'?markTextShape():markKind==='image'?uploadShape:markKind==='logo'?MoldEmboss.logo(markPattern):window.FervorEmbossLibrary.legacy(window.FervorEmbossLibrary.pattern(markPattern));if(markKind==='text')MoldEmboss.preview($('mark-preview'),m);if($('mark-aspect').checked)$('mark-height').value=+($('mark-size').valueAsNumber*m.height/m.width).toFixed(3);}catch(_){if(markKind==='text')MoldEmboss.preview($('mark-preview'),null);} }
  $('mark-size').oninput=$('mark-aspect').onchange=$('mark-word').oninput=syncMarkDimensions;
  for(const k of ['align','tracking','leading'])$('mark-'+k).oninput=syncMarkDimensions;
  $('mark-font').onchange=async()=>{await window.FervorEmbossLibrary.loadFont($('mark-font').value);syncMarkDimensions();};
  $('mark-height').oninput=()=>{$('mark-aspect').checked=false;};
  $('mark-pattern').onclick=()=>{markKind='pattern';markType();syncMarkDimensions();};
  function markInputs(m){
    markKind=m?.kind||'text';if(markKind==='image'){uploadShape=m.shape;uploadName=m.pattern;}markPattern=m?.pattern||(m?.kind==='logo'?'nomu':'nomu-emblem');
    for(const [key,value] of Object.entries({word:m?.word??'NOMU',font:m?.font??'Cinzel',height:m?.height??(m?.shape?m.size*m.shape.height/m.shape.width:20),size:m?.size??28,rise:Math.abs(m?.rise??.9),finish:m?.rise<0?'inset':'raised',x:m?.x??0,y:m?.y??0,angle:m?.angle??0}))$('mark-'+key).value=key==='font'?({serif:'Georgia,serif',sans:'Helvetica,sans-serif',mono:'monospace'}[value]||value):value;
    MoldEmboss.restoreOptions('md-mark-',m?.layout);$('mark-aspect').checked=m?.aspect!==false;markType();if(m?.kind==='text'&&m.shape)MoldEmboss.preview($('mark-preview'),m.shape);else if(markKind==='text')window.FervorEmbossLibrary.loadFont($('mark-font').value).then(syncMarkDimensions).catch(()=>{});
  }
  function markType(){
    pressed($('mark-text'),markKind==='text');pressed($('mark-logo'),markKind==='logo');pressed($('mark-pattern'),markKind==='pattern');selectMarkPattern(markPattern);$('nomu-variant-row').hidden=markKind!=='logo';if(markKind==='logo')$('nomu-variant').value=markPattern;
    $('mark-layout').hidden=$('mark-word-row').hidden=$('mark-fonts').hidden=$('mark-fonts').closest('details').hidden=markKind!=='text';$('mark-font-row').hidden=true;$('mark-designs').hidden=$('mark-designs').closest('details').hidden=markKind==='text';syncMarkFonts();
  }
  function syncMarks(){
    if(markSource===p.marks)return;markSource=p.marks;
    if(markIndex>=p.marks.length)markIndex=-1;
    const sel=$('mark-select');sel.replaceChildren();const o=document.createElement('option');o.value='new';o.textContent='New mark';sel.append(o);
    p.marks.forEach((m,i)=>{const opt=document.createElement('option');opt.value=String(i);opt.textContent=(i+1)+' · '+(m.kind==='logo'?(window.FervorEmbossLibrary.names.find(([id])=>id===(m.pattern||'nomu'))?.[1]||'NOMU'):m.kind==='pattern'||m.kind==='image'?m.pattern:m.word);sel.append(opt);});
    sel.value=markIndex<0?'new':String(markIndex);$('mark-delete').hidden=markIndex<0;$('mark-apply').textContent=markIndex<0?'Add emboss':'Update emboss';$('mark-place').textContent=markIndex<0?'Place on surface':'Move selected mark';
    markInputs(p.marks[markIndex]);syncBuilderRelief();
  }
  let markBusy=false;
  async function applyMark(){
    if(markBusy)return;markBusy=true;$('mark-apply').disabled=$('mark-place').disabled=true;
    const document=p;
    let rollback=null;
    try{
      const num=(k,lo,hi)=>{const input=$('mark-'+k);if(String(input.value).trim()===''||!Number.isFinite(+input.value))throw Error('Enter a number for '+k+'.');return mesh.clamp(+input.value,lo,hi);};
      const word=$('mark-word').value.trim(),font=$('mark-font').value,prev=p.marks[markIndex];
      if(markKind==='text')await window.FervorEmbossLibrary.loadFont(font);
      if(p!==document)throw Error('The active shape changed. Select the mark again.');
      const shape=markKind==='image'?uploadShape:markKind==='logo'?MoldEmboss.logo(markPattern):markKind==='pattern'?window.FervorEmbossLibrary.legacy(window.FervorEmbossLibrary.pattern(markPattern)):markTextShape(word,font);
      const width=num('size',.5,500),height=$('mark-aspect').checked?width*shape.height/shape.width:num('height',.2,500);
      const depth=num('rise',.05,4),inset=$('mark-finish').value==='inset',stock=p.mode==='outline'?p.outlineHeight:p.hollow?p.wall:Infinity;const floor=p.fabrication?.auto?Math.max(.2,MoldMaterialGuide.wallTarget(p.fabrication,MoldFabrication.current())):.2;if(inset&&depth>stock-floor)throw Error('Indent would leave less than '+round(floor)+' mm of material. Increase thickness or reduce depth.');
      const mark={kind:markKind,pattern:markPattern,word,font,layout:MoldEmboss.options('md-mark-'),aspect:$('mark-aspect').checked,shape,size:width,height,rise:depth*(inset?-1:1),x:num('x',-100,100),y:num('y',-100,100),angle:num('angle',-180,180)};
      setView(false);rollback={marks:p.marks,index:markIndex,snapshots:snapshots.slice(),future:future.slice()};record();const marks=p.marks.slice();if(markIndex<0)markIndex=marks.length;marks[markIndex]=mark;p.marks=marks;rebuild();
      if(!MoldEmboss.lastHit(p,markIndex))throw Error('This mark misses the material. Use Place on surface or adjust its position.');
      rollback=null;reliefStatus('Relief applied to model geometry. Choose New mark to add another.');
    }catch(err){if(rollback&&p===document){p.marks=rollback.marks;markIndex=rollback.index;snapshots=rollback.snapshots;future=rollback.future;markSource=null;rebuild();}reliefStatus(err.message);}
    finally{markBusy=false;$('mark-apply').disabled=$('mark-place').disabled=false;}
  }
  $('mark-select').onchange=()=>{markIndex=$('mark-select').value==='new'?-1:+$('mark-select').value;markSource=null;syncMarks();};
  $('mark-text').onclick=()=>{markKind='text';markType();syncMarkDimensions();};$('mark-logo').onclick=()=>{markKind='logo';if(!nomuVariant(markPattern))markPattern='nomu-emblem';markType();syncMarkDimensions();};
  $('nomu-variant').onchange=()=>{markPattern=$('nomu-variant').value;markKind='logo';markType();syncMarkDimensions();};
  $('mark-apply').onclick=applyMark;
  $('mark-place').onclick=()=>{setView(false);placing=true;viewport.camera.yaw=p.mode==='vessel'?0:(p.axis==='x'?-Math.PI/2:0);viewport.camera.pitch=p.mode==='vessel'?0:(p.axis==='x'?0:Math.PI/2);viewport.draw();if(narrow.matches)setInspector(false);reliefStatus('Click the visible outer surface to place the emboss.');};
  $('mark-delete').onclick=()=>{if(markIndex<0)return;record();p.marks=p.marks.filter((_,i)=>i!==markIndex);markIndex=-1;rebuild();};
  function syncBands(){const el=$('band-select'),old=el.value;el.replaceChildren(new Option('New band','new'));(p.bands||[]).forEach((b,i)=>el.add(new Option((i+1)+' · '+b.style+' · '+round(b.z)+' mm',String(i))));if([...el.options].some(o=>o.value===old))el.value=old;$('band-section').hidden=p.mode!=='vessel';}
  $('band-select').onchange=()=>{const b=p.bands?.[+$('band-select').value];if(!b)return;for(const [k,v] of Object.entries({style:b.style,z:b.z,width:b.width,pitch:b.pitch,depth:Math.abs(b.rise),finish:Math.sign(b.rise)}))$('band-'+k).value=v;};
  function commitBand(){if(p.mode!=='vessel')return;const val=k=>$('band-'+k).valueAsNumber,z=val('z'),w=val('width'),pitch=val('pitch'),depth=val('depth'),rise=depth*(+$('band-finish').value);if(![z,w,pitch,depth].every(Number.isFinite)||w<.5||w>12||z-w/2<1||z+w/2>p.height-1||pitch<w*1.5||depth<.05||depth>3){say('Check the band size, spacing, height and depth.');return;}if(rise<0&&p.hollow&&p.wall-depth<Math.max(.3,p.fabrication?.auto?MoldMaterialGuide.wallTarget(p.fabrication,MoldFabrication.current()):.3)){say('The indent would leave too little wall material. Increase the wall or reduce depth.');return;}const a=(p.bands||[]).slice(),i=$('band-select').value==='new'?a.length:+$('band-select').value;if(i>=8){say('Use up to eight bands.');return;}record();a[i]={style:$('band-style').value,z,width:w,pitch,rise};p.bands=a;rebuild();$('band-select').value=String(i);reliefStatus('Wrap placed. Undo is available.');return true;}
{{FV:file:studio/mold/builder-relief.js}}
  $('band-remove').onclick=()=>{const i=+$('band-select').value;if(!p.bands?.[i])return;record();p.bands=p.bands.filter((_,j)=>i!==j);rebuild();};
  function syncClayMove(){const el=$('clay-select'),prior=el.value;el.replaceChildren();(p.clay||[]).forEach((s,i)=>el.add(new Option((i+1)+' · '+s.mode+' · '+s.points.length+' points',String(i))));if([...el.options].some(o=>o.value===prior))el.value=prior;$('clay-move-apply').disabled=$('clay-remove').disabled=!p.clay?.length;}
  $('clay-move-apply').onclick=()=>{const i=+$('clay-select').value,s=p.clay?.[i],dx=$('clay-dx').valueAsNumber,dy=$('clay-dy').valueAsNumber;if(!s||!Number.isFinite(dx)||!Number.isFinite(dy))return;const wrap=p.mode==='vessel'?2*Math.PI*Math.max(...p.profile):0,points=s.points.map(([x,y,f])=>[wrap?((x+dx+wrap/2)%wrap+wrap)%wrap-wrap/2:x+dx,y+dy,f??1]);if(wrap&&points.some(v=>v[1]<0||v[1]>p.height)){say('Move would leave the vessel surface. Reduce the offset.');return;}record();p.clay=p.clay.map((v,k)=>k===i?{...v,points}:v);rebuild();$('clay-dx').value=$('clay-dy').value=0;say('Recorded stroke moved. Undo is available.');};
  $('clay-remove').onclick=()=>{const i=+$('clay-select').value;if(!p.clay?.[i])return;record();p.clay=p.clay.filter((_,j)=>j!==i);rebuild();};
  $('surface-tab').onclick=()=>tab('surface');
  function showHandles(){selectTool('orbit');tab('handles');$('handles-pane').parentElement.scrollTop=0;}
  $('handle-tool').onclick=$('handles-tab').onclick=$('open-handles').onclick=showHandles;
  $('handle-project').onclick=()=>$('new-project').click();
  const handleFit=document.createElement('label');handleFit.className='md-field';handleFit.textContent='Handle fit';const fitSelect=document.createElement('select');fitSelect.id='md-handle-fit';fitSelect.add(new Option('Adaptive attachment','adaptive'));fitSelect.add(new Option('Fixed profile','fixed'));handleFit.append(fitSelect);$('handle-controls').prepend(handleFit);fitSelect.onchange=()=>{record();p.handleFit=fitSelect.value;rebuild();};
  $('handle-retry').onclick=()=>rebuild();
  $('lip-tab').onclick=()=>tab('lip');$('form-tab').onclick=$('mold-tab').onclick=$('shape-tab').onclick=()=>tab('shape');$('print').onclick=$('output-tab').onclick=()=>tab('print');
  $('appearance').onclick=()=>tab(pane==='look'&&!collapsed?'shape':'look');
  MoldLook.mount('md',{getLight:()=>p.light,setLight:value=>{p.light=MoldLook.light(value);viewport.setLight(p.light);save();}});
  $('theme').onclick=()=>document.getElementById('fv-editor-theme-toggle').click();
  const theme=()=>{$('theme').textContent=document.getElementById('fv-editor-theme-toggle').textContent;viewport.draw();};
  window.addEventListener('fervor:theme-change',theme);
  for(const id of ['width','height','wall','base','spacing']){
    $(id).onchange=()=>{
      const v=Number($(id).value);if(!Number.isFinite(v)||!$(id).value){rebuild();return;}
      record();
      if(id==='width'){
        const newWidth=mesh.clamp(v,5,300);
        if(p.mode==='vessel')p.profile=p.profile.map((r,i)=>Math.max(p.hollow?1:(i===0||i===p.profile.length-1?0:.5),Math.min(150,r*newWidth/(2*Math.max(...p.profile)))));
        else for(const group of p.parts)for(const loop of group)for(const v of loop){
          v[0]=Math.round((v[0]-bounds.cx)*newWidth/bounds.width*1e6)/1e6;
          v[1]=Math.round((v[1]-bounds.cy)*newWidth/bounds.width*1e6)/1e6;
        }
      }else if(id==='height')p[p.mode==='vessel'?'height':'outlineHeight']=mesh.clamp(v,1,300);
      else if(id==='spacing')p.spacing=mesh.clamp(v,.05,1);
      else p[id]=v;
      rebuild();
    };
  }
  const detailFields={'lip-bias':'lipBias','notch-depth':'notchDepth','notch-width':'notchWidth','lip-width':'lipWidth','lip-height':'lipHeight','handle-span':'handleSpan','handle-reach':'handleReach','handle-thickness':'handleThickness','handle-position':'handlePosition','handle-angle':'handleAngle'};
  for(const [id,k] of Object.entries(detailFields))$(id).onchange=()=>{const el=$(id),n=el.valueAsNumber;if(!Number.isFinite(n)){el.value=p[k];return;}record();p[k]=mesh.clamp(n,+el.min,+el.max);rebuild();if(k==='handleAngle'&&details.active(p)&&pane==='handles')faceHandle();};
{{FV:file:studio/mold/lip-previews.js}}
  $('lip-style').onchange=()=>{record();p.lipStyle=$('lip-style').value;rebuild();};
  function faceHandle(){viewport.fit();viewport.camera.yaw=-(Number(p.handleAngle)||0)*Math.PI/180-.18;viewport.camera.pitch=.23;viewport.draw();}
  $('handle-style').onchange=()=>{if(!details.supported(p)||p.handleStyle===$('handle-style').value)return;record();p.handleStyle=$('handle-style').value;rebuild();if(details.active(p))faceHandle();else viewport.fit();};
  for(const b of $('handle-tiles').querySelectorAll('[data-md-handle-choice]'))b.onclick=()=>{$('handle-style').value=b.dataset.mdHandleChoice;$('handle-style').onchange();};
  $('new-project').onclick=async()=>{const button=$('new-project');try{assertBuilderReady();button.disabled=true;say('Opening shape in a new model project…');await window.FervorMoldStudio.fromBuilder();}catch(e){say(e.message);}finally{readyControls();}};
  function hexColor(){return '#'+modelColor().map(v=>Math.round(255*v).toString(16).padStart(2,'0')).join('');}
  $('show-grid').onchange=()=>{p.grid=$('show-grid').checked;displayLayer();save();};
  $('x-wall').onchange=()=>{p.xWall=$('x-wall').checked;displayLayer();save();};
  function syncMaterialAppearance(){const pol=MoldLook.syncInspector($('material'),$('color'),null,null,p.fabrication,p.material);MoldLook.fillSelect($('quick-material'),p.fabrication,p.material);$('color').value=hexColor();$('material-policy').textContent=pol.note;$('quick-material-label').textContent=pol.assigned?'Material finish':'Material preview';window.FervorMaterialPicker?.sync();syncShapeLibraryAppearance();}
  $('quick-material').onchange=()=>{$('material').value=$('quick-material').value;$('material').onchange();};$('quick-project').onclick=()=>$('new-project').click();
  $('material').onchange=()=>{const key=$('material').value;if(mvp()&&key!=='custom'){try{setPreviewFinish(key);}catch(e){say(e.message);syncMaterialAppearance();}return;}const pol=MoldLook.policy(p.fabrication),id=MoldMaterialGuide.profileForFinish(key);if(key==='custom'){if(!pol.tint){syncMaterialAppearance();return;}record();p.customColor=hexColor();p.material='custom';syncMaterialAppearance();displayLayer();save();return;}if(!pol.keys.includes(key)){syncMaterialAppearance();return;}record();p.material=key;if(id){const same=p.fabrication?.id===id;p.fabrication=MoldLook.selectFinish(key,p.fabrication);if(p.fabrication?.surface)p.material=MoldLook.finishKey(p.fabrication);if(same){syncMaterialAppearance();displayLayer();save();MoldMaterialGuide.refresh('md');}else{Object.assign(p,MoldMaterialGuide.adaptBuilder(p,p.fabrication,MoldFabrication.current()));rebuild();MoldMaterialGuide.inspect('md');}}else{syncMaterialAppearance();displayLayer();save();}};
  let tintEditing=false;function applyTintInput(final=false){if(startingProject||!MoldLook.policy(p.fabrication).tint){syncMaterialAppearance();return;}if(!tintEditing){record();tintEditing=true;}p.customColor=$('color').value;p.material='custom';displayLayer();syncShapeLibraryAppearance();save();if(final){tintEditing=false;syncMaterialAppearance();}$('undo').disabled=!snapshots.length;$('redo').disabled=!future.length;window.FervorMVPMold?.sync();}$('color').oninput=()=>applyTintInput();$('color').onchange=()=>applyTintInput(true);
  // Appearance never silently assigns a fabrication process or changes dimensions.
  // An assigned process permits only its compatible finishes; calibration survives.
  function setPreviewFinish(key,appearanceOnly=false){
    assertProjectReady();assertBuilderReady();
    const policy=MoldLook.policy(p.fabrication);
    if(!Object.hasOwn(MoldLook.presets,key)||(!appearanceOnly&&!policy.keys.includes(key)))throw Error('Choose a finish available for this material.');
    const config=appearanceOnly?p.fabrication:p.fabrication?MoldLook.selectFinish(key,p.fabrication):null;
    if(!FervorWood.species[key]&&p.material===key&&JSON.stringify(config)===JSON.stringify(p.fabrication))return true;
    record();tintEditing=false;p.material=key;if(FervorWood.species[key])p.woodSeed=FervorWood.newSeed();
    if(config)p.fabrication=config;
    syncMaterialAppearance();displayLayer();save();MoldMaterialGuide.refresh('md');
    $('undo').disabled=!snapshots.length;$('redo').disabled=!future.length;
    window.FervorMVPMold?.sync();return true;
  }
  function setFabrication(config,appearance=true){
    assertProjectReady();assertBuilderReady();
    if(external)throw Error('Open the imported model in Studio to assign its material.');
    if(config&&!Object.hasOwn(MoldMaterialGuide.profiles,config.id))throw Error('Choose a listed fabrication material.');
    const next=MoldMaterialGuide.normalize(config);
    record();tintEditing=false;p.fabrication=next;
    if(appearance&&next)p.material=MoldLook.finishKey(next);
    if(appearance==='surface'){
      syncMaterialAppearance();displayLayer();save();MoldMaterialGuide.refresh('md');
      $('undo').disabled=!snapshots.length;$('redo').disabled=!future.length;
      say('Surface finish updated. Geometry and calibration unchanged.');return true;
    }
    const changes=MoldMaterialGuide.adaptBuilder(p,next,MoldFabrication.current());
    Object.assign(p,changes);rebuild();
    say(!next?'Making material removed. Appearance and geometry retained.':Object.keys(changes).length?
      'Material applied. Wall/base adjusted within the original outer dimensions. Undo is available.':
      'Material applied. Finished dimensions preserved.');return true;
  }
  function configureMVP(){
    if(!mvp())return false;
    MoldLook.closeAll();window.FervorDesignChat?.dismiss('builder');showGuides(false);
    setView(false);tab('shape',false);selectTool('shape');return true;
  }
  function undoEdit(redo=false){assertProjectReady();const available=(redo?future:snapshots).length>0;undo(!!redo);return available;}
  function renameBuilder(){
    assertProjectReady();const source=p;
    return window.FervorProjectSession.renameProject(p.name,async value=>{
      assertProjectReady();if(p!==source||window.FervorMoldStudio.currentId()!=='builder')throw Error('The vessel changed. Reopen Rename for the current project.');
      const name=String(value).trim().slice(0,100);if(!name)throw Error('Enter a project name.');
      const before=p.name,history=snapshots.slice(),redo=future.slice();
      if(name!==before){record();p.name=name;}
      try{
        save();flushDraft();
        if(await window.FervorObjectEngine.save(false,{fresh:true})!==true)throw Error('The renamed project could not be saved in Bay.');
      }catch(error){if(p===source&&p.name===name){p.name=before;snapshots=history;future=redo;save();$('doc').textContent=p.name;window.FervorMVPMold?.sync();}throw error;}
      $('doc').textContent=p.name;$('undo').disabled=!snapshots.length;$('redo').disabled=!future.length;
      window.FervorMVPMold?.sync();window.dispatchEvent(new CustomEvent('fervor:workspace-change',{detail:{workspace:'mold'}}));
    });
  }
  $('axis').onchange=()=>{record();p.axis=$('axis').value;rebuild();viewport.fit();if(tool==='shape')faceView();};
  // Show the same surface functions used by the mesh, lit from the upper left.
  function sampleTile(group,key,label){
    const button=document.createElement('button'),image=document.createElement('canvas'),caption=document.createElement('span');
    button.type='button';button.dataset.choice=key;caption.textContent=label;
    image.width=92;image.height=44;image.setAttribute('aria-hidden','true');
    const ctx=image.getContext('2d'),pixels=ctx.createImageData(image.width,image.height);
    const surface={texture:'smooth',pattern:'none',relief:1.2,pitch:6,[group]:key};
    for(let y=0;y<image.height;y++)for(let x=0;x<image.width;x++){
      const u=x/4,v=-y/4,h=forms.reliefAt(surface,u,v);
      const dx=(forms.reliefAt(surface,u+.12,v)-h)/.12,dy=(forms.reliefAt(surface,u,v+.12)-h)/.12;
      const shade=(.68+.45*(.48*dx-.4*dy+.73)/Math.hypot(dx,dy,1));
      const i=(y*image.width+x)*4;
      for(const [k,c] of [196,151,127].entries())pixels.data[i+k]=Math.round(c*shade);
      pixels.data[i+3]=255;
    }
    ctx.putImageData(pixels,0,0);button.append(image,caption);
    button.onclick=()=>{if(p[group]===key)return;record();p[group]=key;rebuild();};
    $(group).append(button);
  }
  for(const [key,label] of Object.entries(forms.textures))sampleTile('texture',key,label);
  for(const [key,label] of Object.entries(forms.patterns))sampleTile('pattern',key,label);
  for(const id of ['pitch','relief'])$(id).onchange=()=>{
    const input=$(id),n=input.valueAsNumber;if(!Number.isFinite(n)){rebuild();return;}
    record();p[id]=id==='pitch'?mesh.clamp(n,3,30):mesh.clamp(n,0,3);rebuild();
  };
  $('cross-section').onchange=()=>{record();p.crossSection=$('cross-section').value;if(p.crossSection==='oval'||p.crossSection==='rounded-rectangle'){if(p.crossAspect>=1)p.crossAspect=.7;}else p.crossAspect=1;rebuild();viewport.fit();};
  $('cross-aspect').onchange=()=>{const v=$('cross-aspect').valueAsNumber;if(!Number.isFinite(v))return;record();p.crossAspect=mesh.clamp(v,.35,1);rebuild();viewport.fit();};
  $('hollow').onchange=()=>{record();p.hollow=$('hollow').checked;if(p.hollow)p.profile=p.profile.map(r=>Math.max(r,1));rebuild();};
  let shapeLibrary=null,startPicker=null;
  function currentBaseShape(){const name=p.source?'':(p.startingPreset||p.name);return forms.groups().some(g=>g.entries.includes(name))?name:'';}
  function shapePreviewFinish(){const finish=MoldLook.builderFinish(p.material,p.fabrication);return {color:hexColor(),metalness:finish?.metalness??0,roughness:finish?.roughness??.64,opacity:finish?.opacity??1};}
  function syncShapeLibraryAppearance(){if(!shapeLibrary&&!startPicker)return;const finish=shapePreviewFinish();shapeLibrary?.setMaterial(finish);startPicker?.setMaterial(finish);}
  function syncShapeLibrary(){const name=currentBaseShape();$('shape-library-name').textContent=name||'Choose a shape…';shapeLibrary?.setSelected(name);syncShapeLibraryAppearance();}
  function initShapeLibrary(){if(!shapeLibrary&&window.FervorExamples?.mountShapePicker)shapeLibrary=window.FervorExamples.mountShapePicker($('shape-library-picker'),name=>applyPreset(name),currentBaseShape(),shapePreviewFinish());syncShapeLibrary();}
  $('shape-library').addEventListener('toggle',()=>{if($('shape-library').open)initShapeLibrary();});
  function applyPreset(name,size,dims={},fresh=false,projectName=''){
    if(!name)return;
    if(![forms.blocks,forms.vessels,forms.solids].some(c=>Object.prototype.hasOwnProperty.call(c,name)))throw Error('Unknown base shape.');
    record();if(fresh){const appearance={material:p.material,customColor:p.customColor,woodSeed:p.woodSeed};p={...structuredClone(defaults),...appearance,foeDocumentId:crypto.randomUUID()};external=null;externalId++;if(player.active)setView(false);layers=false;pressed($('solid'),true);pressed($('layers'),false);tab('shape');}
    partIds=[];p.anchor=null;p.marks=[];p.bands=[];p.clay=[];p.lipStyle='none';p.handleStyle='none';markIndex=-1;p.source=null;p.name=projectName||name;p.startingPreset=name;p.parts=null;selected=null;
    const block=forms.blocks[name],spec=forms.vessels[name]?.[2]||block||{};p.hollow=!block;p.axis='z';p.crossSection=spec.crossSection||'circle';p.crossAspect=spec.aspect||1;
    if(forms.vessels[name]||block?.profile){
      const [h,radii]=forms.vessels[name]||[block.height,block.profile];p.mode='vessel';p.height=h;p.profile=radii.slice();p.profileZ=block?.knots?.slice()||null;p.utensilDepth=1;if(Object.hasOwn(FervorUtensils.presets,name))p.utensilHandleOnly=true;else delete p.utensilHandleOnly;p.wall=2;p.base=Math.min(3,h/4);
    }else{
      p.mode='outline';const rings=block?[block.loop()]:forms.solids[name]();p.parts=[rings.map(loop=>loop.map(v=>v.map(n=>Math.round(n*1e6)/1e6)))];p.outlineHeight=block?.height||forms.outlineDepths[name]||5;
    }
    if(size!=null){
      p.texture='smooth';p.pattern='none';
      if(block.profile){p.profile=p.profile.map(r=>r*(dims.width??size)/(2*Math.max(...block.profile)));p.height=dims.height??size;}
      else{p.parts=p.parts.map(group=>group.map(loop=>loop.map(pt=>pt.map((n,i)=>n*(i?(dims.depth??size):(dims.width??size))/block.height))));p.outlineHeight=dims.height??size;}
    }
    Object.assign(p,MoldMaterialGuide.adaptBuilder(p,p.fabrication,MoldFabrication.current()));rebuild();viewport.fit();selectTool('shape');say(name+' added. Drag the points to shape it.');if(name==='Inscription plate'&&!fresh){$('emboss').click();$('mark-word').focus();}
  }
  async function importFile(file){
    if(!file)return;
    const attempt=++importId;
    const url=URL.createObjectURL(file);
    try{
      if(file.size>24*1024*1024)throw Error('Use an image smaller than 24 MB.');
      const img=new Image();img.src=url;await img.decode();
      if(attempt!==importId || !dlg.open)return;
      const s=384/Math.max(img.naturalWidth,img.naturalHeight),c=document.createElement('canvas');
      c.width=Math.max(1,Math.round(img.naturalWidth*s));c.height=Math.max(1,Math.round(img.naturalHeight*s));
      const ctx=c.getContext('2d');ctx.fillStyle='white';ctx.fillRect(0,0,c.width,c.height);ctx.drawImage(img,0,0,c.width,c.height);
      const source=outline.imageSource(ctx.getImageData(0,0,c.width,c.height).data,c.width,c.height,file.name);
      const threshold=Math.min(245,Math.max(140,Math.round(.2126*source.rgb[0]+.7152*source.rgb[1]+.0722*source.rgb[2])+25));
      const traced=outline.trace(source,threshold,false,false);
      record();partIds=[];p.anchor=null;p.marks=[];p.bands=[];p.clay=[];p.lipStyle='none';p.handleStyle='none';markIndex=-1;p.source=source;p.startingPreset=null;p.parts=traced.parts;p.threshold=threshold;p.allTones=false;p.small=false;p.hollow=true;p.crossSection='circle';p.crossAspect=1;p.axis='z';p.mode='outline';selected=null;
      p.name=file.name.replace(/\.[^.]+$/,'')||'Imported model';
      const box=outline.bounds(p.parts);p.profile=mesh.profileFrom(traced.mask,box.width);p.profileZ=null;p.height=mesh.clamp(box.height,1,300);
      rebuild();viewport.fit();selectTool('shape');say('Traced '+p.parts.length+' part'+(p.parts.length===1?'':'s')+'. Drag a point on the canvas.');
    }catch(err){say(err.message||'Choose a PNG, JPEG or WebP image.');}
    finally{URL.revokeObjectURL(url);$('file').value='';}
  }
  function retrace(){
    const threshold=+$('threshold').value,all=$('tones').value==='all',small=$('detail').checked;
    try{
      const traced=outline.trace(p.source,threshold,all,small,p.outlineWidth);
      record();p.threshold=threshold;p.allTones=all;p.small=small;p.parts=traced.parts;selected=null;
      p.profile=mesh.profileFrom(traced.mask,2*Math.max(...p.profile));p.profileZ=null;rebuild();
      say('Image retraced. Undo restores the previous points.');
    }catch(err){$('threshold').value=p.threshold;$('tones').value=p.allTones?'all':'ink';$('detail').checked=p.small;say(err.message);}
  }
  $('threshold').onchange=$('tones').onchange=$('detail').onchange=retrace;
  $('import').onclick=()=>window.FervorMoldStudio?window.FervorMoldStudio.choose():$('file').click();
  $('browse').onclick=()=>$('file').click();
  $('file').onchange=()=>importFile($('file').files[0]);
  dlg.addEventListener('paste',e=>{
    const file=Array.from(e.clipboardData?.files||[]).find(f=>f.type.startsWith('image/'));
    if(file){e.preventDefault();importFile(file);}
  });
  dlg.addEventListener('dragover',e=>{if(e.dataTransfer.types.includes('Files'))e.preventDefault();});
  dlg.addEventListener('drop',e=>{if(e.dataTransfer.files.length){e.preventDefault();e.stopPropagation();importFile(e.dataTransfer.files[0]);}});
  const slug=(name=p.name)=>name.replace(/[^a-z0-9_-]+/gi,'_').slice(0,55)||'Mold';
  $('export').onclick=()=>{
    try{if(!external)assertBuilderReady();}catch(e){say(e.message);return;}
    const src=player.active&&external?printSource():{name:p.name,faces:full};
    let bytes;try{bytes=mesh.stl(src.faces);}catch(e){say(e.message);return;}
    const url=URL.createObjectURL(new Blob([bytes],{type:'model/stl'})),a=document.createElement('a');
    a.href=url;a.download=slug(src.name)+'.stl';dlg.append(a);a.click();a.remove();setTimeout(()=>URL.revokeObjectURL(url),30000);
    say('Exported '+a.download+' in millimeters.');
  };
  async function api(route,type,body){
    let res;try{res=await fetch('/api/mold/'+route,{method:'POST',headers:{'Content-Type':type},body});}
    catch(_){throw Error('Open FERVOR with its Mac launcher to use the print service.');}
    const result=await res.json().catch(()=>({error:'Open FERVOR with its Mac launcher to use the print service.'}));
    if(!res.ok||result.error)throw Error(result.error||'Print service unavailable.');
    return result;
  }
  const json=(route,body)=>api(route,'application/json',JSON.stringify(body));
  $('printer').onchange=()=>{
    const direct=$('printer').value==='direct';$('handoff').hidden=direct;$('direct').hidden=!direct;invalidate();
    try{localStorage.setItem('fervor_mold_destination',$('printer').value);}catch(_){}
  };
  for(const id of ['host','key','preset'])$(id).addEventListener('input',invalidate);
  $('open-slicer').onclick=async()=>{
    const btn=$('open-slicer'),target=$('printer').value;btn.disabled=true;
    try{if(!external&&MoldMaterialGuide.normalize(p.fabrication))throw Error('Use the material-aware fabrication review package to open the compensated STL in a slicer.');await api('open?app='+encodeURIComponent(target)+'&name='+encodeURIComponent(slug(printSource().name)),'application/octet-stream',mesh.stl(printSource().faces));say('Opened '+printSource().name+' in '+target+'.');}
    catch(err){say(err.message);}finally{btn.disabled=false;}
  };
  $('other-model').onclick=()=>$('other-file').click();
  $('other-file').onchange=async()=>{
    const f=$('other-file').files[0],id=++externalId;if(!f)return;
    try{
      if(f.size>25000000)throw Error('Choose an STL under 25 MB.');
      const raw=MoldSTL.read(await f.arrayBuffer());if(id!==externalId)return;
      const placed=MoldSTL.place(raw,1,'z');external={raw,name:f.name.replace(/\.stl$/i,''),...placed};
      $('other-scale').value=100;$('other-axis').value='z';sourceChanged();
    }catch(err){say(err.message);}finally{$('other-file').value='';}
  };
  function sourceChanged(){
    window.MoldFabrication?.update('md',printSource().size);MoldMaterialGuide.update('md',printSource().size,external?null:p.mode==='vessel'&&p.hollow?{wall:p.wall,base:p.base}:null);
    invalidate();$('other-settings').hidden=$('current-model').hidden=!external;
    $('slice-source').textContent=external?external.name+' · '+external.size.map(round).join(' × ')+' mm':'Current model · '+p.name;
    if(player.active)showPrintSource();
  }
  $('current-model').onclick=()=>{externalId++;external=null;sourceChanged();};
  $('other-scale').onchange=$('other-axis').onchange=()=>{if(!external)return;
    try{const scale=mesh.clamp(+$('other-scale').value||100,1,1000);$('other-scale').value=scale;
      Object.assign(external,MoldSTL.place(external.raw,scale/100,$('other-axis').value));if(external.originalFabrication){const c=external.originalFabrication,axis=$('other-axis').value,indices=axis==='x'?[0,2,1]:axis==='y'?[2,1,0]:[0,1,2];external.fabrication={...c,loss:indices.map(i=>c.loss[i]),envelope:null};}sourceChanged();}
    catch(err){say(err.message);}
  };
  $('other-preview').onclick=openSimulation;
  async function meshPayload(file){
    if(!external&&MoldMaterialGuide.normalize(p.fabrication))throw Error('Material-aware design: export the fabrication review package and open the compensated STL in your configured slicer. This direct print path uses nominal geometry.');const src=printSource(),bytes=new Uint8Array(mesh.stl(src.faces)),parts=[];
    for(let i=0;i<bytes.length;i+=24576)parts.push(btoa(String.fromCharCode(...bytes.subarray(i,i+24576))));
    return {stl:parts.join(''),preset:await file.text(),name:slug(src.name)};
  }
  for(const id of ['slice-preset','set-layer','set-infill','set-walls'])$(id).onchange=invalidate;
  $('slice-run').onclick=async()=>{
    if(sliceBusy)return;
    const file=$('slice-preset').files[0];if(!file||file.size>512000){$('slice-result').textContent='Choose a combined PrusaSlicer filament preset under 512 KB.';return;}
    invalidate();sliceBusy=true;const version=revision;$('slice-run').disabled=true;$('slice-result').textContent='Slicing the model…';
    try{
      const settings={};
      for(const key of ['layer','infill','walls']){
        const input=$('set-'+key);if(!input.value)continue;
        if(!input.checkValidity())throw Error('Check the '+key+' setting.');
        settings[key]=input.valueAsNumber;
      }
      const job=await json('slice',{...await meshPayload(file),settings});if(revision!==version)return;
      sliced=job;$('slice-save').hidden=$('slice-view').hidden=false;$('slice-result').textContent='G-code ready · '+job.estimate;
    }catch(e){if(revision===version)$('slice-result').textContent=e.message;}
    finally{sliceBusy=false;$('slice-run').disabled=false;}
  };
  $('slice-save').onclick=()=>{
    if(!sliced)return;const url=URL.createObjectURL(new Blob([sliced.gcode],{type:'text/plain'})),a=document.createElement('a');
    a.href=url;a.download=sliced.name;dlg.append(a);a.click();a.remove();setTimeout(()=>URL.revokeObjectURL(url),30000);
  };
  $('slice-view').onclick=()=>{if(!sliced)return;const job=sliced;
    try{const paths=MoldSlice.gcode(job.gcode);openSimulation();player.importJob(paths,job.name,job.center,job.bed);}
    catch(e){$('slice-result').textContent='G-code is ready to save. '+e.message;}
  };
  $('prepare').onclick=async()=>{
    if(preparing)return;
    const file=$('preset').files[0];
    if(!file||!$('host').value.trim()||!$('key').value.trim()){say('Choose a printer preset, enter the OctoPrint address and application key.');return;}
    if(file.size>512000){say('Choose one combined printer preset under 512 KB.');return;}
    invalidate();const version=revision;preparing=true;$('prepare').disabled=true;say('Slicing the model…');
    try{
      const job=await json('prepare',{...await meshPayload(file),host:$('host').value.trim(),key:$('key').value.trim()});
      if(revision!==version)return;
      token=job.token;$('estimate').textContent=job.printer+' · '+job.estimate;$('start').disabled=false;
      say('Ready. Check the build plate, then start the print.');
    }catch(err){say(err.message);}finally{preparing=false;$('prepare').disabled=false;}
  };
  $('start').onclick=async()=>{
    if(!token)return;
    const jobToken=token;invalidate();
    try{const job=await json('start',{token:jobToken});say(job.message);}
    catch(err){say(err.message);}
  };
  dlg.addEventListener('keydown',e=>{
    e.stopPropagation();
    if(startingProject)return;
    if(e.key==='Escape'){e.preventDefault();if(placing){placing=false;viewport.draw();say('Placement cancelled.');return;}if(narrow.matches&&!collapsed)setInspector(false);else dlg.close();return;}
    if(e.target.closest('input,textarea,select,[role=slider],[contenteditable=true]'))return;
    const k=e.key.toLowerCase();
    if(k===' '&&e.target===$('stage')){e.preventDefault();spaceHeld=true;return;}
    if(tool==='sculpt'&&(k==='['||k===']')){e.preventDefault();$('brush').value=p.brush+(k==='['?-1:1);$('brush').onchange();return;}
    if((e.ctrlKey||e.metaKey)&&k==='z'){e.preventDefault();undo(e.shiftKey);return;}
    if(e.ctrlKey||e.metaKey||e.altKey)return;
    if(tool==='shape'&&p.mode==='outline'&&selected&&['ArrowLeft','ArrowRight','ArrowUp','ArrowDown'].includes(e.key)){
      const [g,l,i]=selected,v=p.parts[g]?.[l]?.[i];if(!v)return;
      e.preventDefault();const step=e.shiftKey?1:.1;record();
      if(outline.move(p.parts,g,l,i,v[0]+(e.key==='ArrowRight'?step:e.key==='ArrowLeft'?-step:0),v[1]+(e.key==='ArrowUp'?step:e.key==='ArrowDown'?-step:0)))rebuild();
      return;
    }
    if(tool==='select'&&p.mode==='outline'){
      if((k==='delete'||k==='backspace')&&!$('part-remove').disabled){e.preventDefault();$('part-remove').click();return;}
      const delta={arrowleft:[-1,0],arrowright:[1,0],arrowup:[0,1],arrowdown:[0,-1]}[k];
      if(delta&&partIds.length){e.preventDefault();transform({dx:delta[0]*(e.shiftKey?1:.1),dy:delta[1]*(e.shiftKey?1:.1)});return;}
    }
    if(['o','s','h','v','b'].includes(k)){e.preventDefault();selectTool({o:'orbit',h:'pan',s:'shape',v:'select',b:'sculpt'}[k]);}
    if(k==='f'){e.preventDefault();$('fit').click();}
  });
  window.addEventListener('keyup',e=>{if(e.key===' '){spaceHeld=false;stageDrag=null;}});
  window.addEventListener('blur',()=>{spaceHeld=false;stageDrag=null;});
  $('home').onclick=()=>dlg.close();
  dlg.addEventListener('close',()=>{stop();player.hide();placing=false;invalidate();importId++;$('key').value='';window.FervorSuite?.refresh();});
  narrow.addEventListener('change',()=>setInspector(!narrow.matches));
  try{if(p.mode==='outline')ensureParts();}catch(_){p={...defaults};}

  function fabricationOutput(){
    const type=MoldFabrication.current()[4];MoldMaterialGuide.syncProcessControls('md',external?external.fabrication:p.fabrication,external?external.size:[width,depth,height],MoldFabrication.current());
    const target=$('printer'),options=[...target.options];
    for(const opt of options)opt.disabled=(type==='MSLA')!==['CHITUBOX','LycheeSlicer'].includes(opt.value);
    if(target.selectedOptions[0]?.disabled)target.value=options.find(o=>!o.disabled)?.value||'PrusaSlicer';
    $('handoff').hidden=target.value==='direct';$('direct').hidden=target.value!=='direct';invalidate();
  }
  window.addEventListener('fervor:machine',fabricationOutput);fabricationOutput();
  window.MoldFabrication?.mount('md',()=>external?external.faces:full,openSimulation);
  const builderMaterial=MoldMaterialGuide.mount('md',[$('material-guide-shape'),$('material-guide-output')],{get:()=>external?null:p.fabrication,active:()=>dlg.open&&document.getElementById('ms-body').hidden&&!external,adapt:true,set:setFabrication,faces(){if(external)throw Error('Open the imported model in Studio to run material checks.');assertBuilderReady();return {name:p.name,faces:full};}});
  window.addEventListener('fervor:machine',()=>{MoldMaterialGuide.update('md',[width,depth,height],p.mode==='vessel'&&p.hollow?{wall:p.wall,base:p.base}:null);});

  $('machine-badge').onclick=()=>{window.FervorDesignChat?.dismiss('builder');tab('print');($('machine-pane').hidden?$('material-guide-output'):$('machine-pane')).scrollIntoView({block:'nearest'});};
  let builderChat=window.FervorDesignChat?.restore(p.designChat);
  window.FervorDesignChat?.register('builder',{stage:'md-stage',captureView:()=>player.active?$('stage').querySelector('#md-sim-orbit:not([hidden]),#md-sim-software:not([hidden])'):viewport.capture(720,480),book:()=>external?null:builderChat,save(){p.designChat=builderChat;save();},deviceReport:()=>MoldFabrication.report('md'),simulate:openSimulation,
   context(){return p.name+' · '+[width,depth,height].map(round).join(' × ')+' mm (width × depth × height). '+(p.mode==='vessel'?'Rim radius '+round(p.profile.at(-1))+' mm, next profile radius '+round(p.profile.at(-2))+' mm, '+(p.hollow?'hollow vessel with base thickness '+round(p.base)+' mm':'solid body')+'. ':'')+(window.MoldFabrication?MoldFabrication.current()[0]+' · '+MoldFabrication.fit([width,depth,height]).summary:'');},
   apply(a,target,valid){if(a.op==='signet')return window.FervorMoldStudio.newSignet(a);if(external||player.active)return 'Return to editing to change the model.';
    if(a.op==='vesselProfile'){
     if(target||p.mode!=='vessel'||FervorUtensils.has(p))throw Error('Open a vessel in Shape Builder to edit its rim or base.');
     if(a.baseThickness!=null && (!p.hollow || a.baseThickness<Number($('base').min) || a.baseThickness>p.height-.25))throw Error('Choose a base thickness within the hollow vessel’s usable range.');
     if(a.rimRadius!=null && a.rimRadius<minimumRadius(p.profile.length-1))throw Error('The requested rim is too narrow for this wall thickness.');
     record();
     const changes=[];
     if(a.rimRadius!=null){p.profile[p.profile.length-1]=a.rimRadius;changes.push('rim radius to '+round(a.rimRadius)+' mm');}
     if(a.baseThickness!=null){p.base=a.baseThickness;changes.push('base thickness to '+round(a.baseThickness)+' mm');}
     rebuild();save();return 'Set '+changes.join(' and ')+'. Undo is available.';
    }
    if(a.op==='cutHole'||a.op==='resize'){
     const rev=revision;return window.FervorMoldStudio.builderPrecision(a,window.FervorMold.builderMesh(),p.name,hexColor(),()=>valid()&&revision===rev&&!external&&!player.active&&document.getElementById('ms-body').hidden);
    }
    if(a.op==='primitive'){
     applyPreset(({sphere:'Sphere',cube:'Cube',cylinder:'Solid cylinder',cone:'Cone'})[a.shape],a.value,a);
     return 'Created the '+a.shape+'. The model measures '+$('dims').textContent+'. Undo is available.';
    }
    if(a.op==='color'){if(!MoldLook.policy(p.fabrication).tint)return 'Color is locked for the selected fabrication material. Choose a compatible finish or change material.';record();p.material='custom';p.customColor=a.color;}
    if(a.op==='height'){record();p[p.mode==='vessel'?'height':'outlineHeight']=a.value;}
    if(a.op==='simplify'){if(p.mode==='vessel'){const r=p.profile;const next=r.map((v,i)=>i&&i<r.length-1?(r[i-1]+2*v+r[i+1])/4:v);if(next.every((v,i)=>Math.abs(v-r[i])<.001))return 'The profile is already straight.';record();p.profile=next;}
     else{let removed=0;const parts=p.parts.map(group=>group.map(ring=>{const pts=ring.map(([x,y])=>({x,y})),next=window.FervorVectorTrace.simplifyLoop(pts,.12,Infinity);removed+=pts.length-next.length;return next.map(v=>[v.x,v.y]);}));if(!removed)return 'The outline already uses the needed points.';record();p.parts=parts;}}
    rebuild();save();return (a.op==='height'?'Set the height to '+a.value+' mm.':a.op==='color'?'Set the model color to '+a.color+'.':'Simplified the model profile.')+' Undo is available.';}
  });

  /* New-project entry is a pending choice, not a hidden reset of the only
     Builder draft. Replacement follows a verified portable save to Bay. */
  let startingProject=null,starterInert=[];
  const startRegion=$('starter');
  function announceStart(){window.dispatchEvent(new CustomEvent('fervor:project-start',{detail:{workspace:'mold',pending:!!startingProject,busy:!!startingProject?.busy}}));}
  function assertProjectReady(){if(startingProject&&!startingProject.protecting)throw Error('Choose a starting point before saving or exporting this new project.');}
  function starterBusy(on,message=''){
    if(!startingProject)return;startingProject.busy=on;startRegion.setAttribute('aria-busy',String(on));
    for(const control of startRegion.querySelectorAll('button,input,select'))control.disabled=on;
    if(message)$('start-status').textContent=message;announceStart();
  }
  function cancelNewProject({focus=true}={}){
    if(!startingProject)return false;startingProject=null;startRegion.hidden=true;startRegion.removeAttribute('aria-busy');dlg.classList.remove('md-starting');
    for(const [node,wasInert]of starterInert)if(!wasInert)node.removeAttribute('inert');starterInert=[];
    $('doc').textContent=p.name;announceStart();if(focus&&dlg.open)$('stage').focus({preventScroll:true});return true;
  }
  function starterChoicePage(on){
    $('start-intro').hidden=on;$('start-choices').hidden=!on;$('start-card').classList.toggle('md-start-picking',on);$('start-heading').textContent=on?'CHOOSE A SHAPE':'START A DESIGN';
    if(on){if(!startPicker)startPicker=window.FervorExamples.mountShapePicker($('start-picker'),name=>chooseStartingShape(name).catch(()=>{}),'',shapePreviewFinish());startPicker.setMaterial(shapePreviewFinish());startPicker.search.focus();}
    else $('start-shape').focus({preventScroll:true});
  }
  async function startNewProject(name='Untitled'){
    if(startingProject?.busy)throw Error('The current starting choice is still being prepared.');
    cancelNewProject({focus:false});await window.FervorMoldStudio.selectBuilder();if(!dlg.open)throw Error('Open Mold before starting a project.');
    if(player.active)setView(false);MoldLook.closeAll();window.FervorDesignChat?.dismiss('builder');
    startingProject={name:String(name||'Untitled').trim().slice(0,100)||'Untitled',source:p,busy:false,protecting:false};
    startRegion.hidden=false;dlg.classList.add('md-starting');$('start-status').textContent='';starterBusy(false);starterChoicePage(false);
    const blocked=[...$('stage').children].filter(n=>n!==startRegion).concat([$('inspector'),dlg.querySelector('.md-body>.md-rail'),dlg.querySelector(':scope>.md-strip')]).filter(Boolean);
    starterInert=blocked.map(node=>[node,node.hasAttribute('inert')]);for(const [node]of starterInert)node.setAttribute('inert','');
    announceStart();return true;
  }
  function validStart(request){return startingProject===request&&dlg.open&&p===request.source&&window.FervorMoldStudio.currentId()==='builder';}
  async function protectStartingDraft(request){
    if(!validStart(request))throw Error('This new-project choice is no longer active.');
    const originalId=p.foeDocumentId;request.protecting=true;
    try{if(await window.FervorObjectEngine.save(false,{fresh:true})!==true)throw Error('The current Builder could not be saved in Bay.');}
    catch(error){if(!originalId&&validStart(request)){delete p.foeDocumentId;save();}throw error;}
    finally{request.protecting=false;}
    if(!validStart(request))throw Error('The workspace changed. The previous design remains in Bay.');
  }
  async function runStartingChoice(message,action){
    const request=startingProject;if(!request||request.busy)return false;starterBusy(true,message);
    try{await new Promise(resolve=>requestAnimationFrame(()=>setTimeout(resolve,0)));await protectStartingDraft(request);return await action(request);}
    catch(error){if(startingProject===request){$('start-status').textContent=error.message||String(error);say(error.message||String(error));}throw error;}
    finally{request.protecting=false;request.opening=false;if(startingProject===request)starterBusy(false);}
  }
  async function chooseStartingShape(name){
    if(![forms.blocks,forms.vessels,forms.solids].some(c=>Object.prototype.hasOwnProperty.call(c,name)))throw Error('Unknown base shape.');
    return runStartingChoice('Keeping your current design in Bay…',async request=>{
      const prior=p,history=snapshots.slice(),redo=future.slice();
      try{applyPreset(name,undefined,{},true,request.name==='Untitled'?name:request.name);flushDraft();}
      catch(error){p=prior;snapshots=history;future=redo;rebuild(true,false);throw error;}
      builderChat=window.FervorDesignChat?.restore(null);snapshots=[];future=[];$('undo').disabled=$('redo').disabled=true;
      const id=p.foeDocumentId;cancelNewProject({focus:false});$('stage').focus({preventScroll:true});return id;
    });
  }
  async function importStartingFiles(files){
    if(!files.length)return false;
    return runStartingChoice('Keeping your current design in Bay…',async request=>{
      request.opening=true;await window.FervorMoldStudio.openFiles(files,{valid:()=>startingProject===request&&dlg.open});
      if(startingProject!==request)return false;
      if(window.FervorMoldStudio.currentId()==='builder')throw Error($('message').textContent||'The selected file could not be opened. Choose another file.');
      cancelNewProject({focus:false});return true;
    });
  }
  $('start-shape').onclick=()=>starterChoicePage(true);$('start-back').onclick=()=>starterChoicePage(false);
  $('start-cancel').onclick=()=>cancelNewProject();
  $('start-sample').onclick=()=>chooseStartingShape('Bud vase').catch(()=>{});
  $('start-import').onclick=()=>{if(startingProject&&!startingProject.busy)window.FervorMoldStudio.choose();};
  $('start-prompt').onclick=()=>runStartingChoice('Keeping your current design in Bay…',async request=>{request.opening=true;await window.FervorMoldStudio.startPrompt(request.name==='Untitled'?'Untitled model':request.name,{valid:()=>startingProject===request&&dlg.open});if(startingProject!==request)return false;cancelNewProject({focus:false});return true;}).catch(()=>{});
  for(const type of ['pointerdown','pointermove','wheel'])startRegion.addEventListener(type,event=>event.stopPropagation());
  const modelInput=document.getElementById('ms-files');
  modelInput.addEventListener('change',event=>{if(!startingProject)return;const files=Array.from(modelInput.files||[]);if(!files.length)return;event.stopImmediatePropagation();modelInput.value='';importStartingFiles(files).catch(()=>{});},true);
  dlg.addEventListener('drop',event=>{if(!event.dataTransfer?.files?.length)return;if(!startingProject)return;event.preventDefault();event.stopImmediatePropagation();importStartingFiles(Array.from(event.dataTransfer.files)).catch(()=>{});},true);
  dlg.addEventListener('paste',event=>{if(!event.clipboardData?.files?.length||!startingProject)return;event.preventDefault();event.stopImmediatePropagation();importStartingFiles(Array.from(event.clipboardData.files)).catch(()=>{});},true);
  dlg.addEventListener('keydown',event=>{if(startingProject&&event.key==='Escape'){event.preventDefault();event.stopPropagation();if(!startingProject.busy)cancelNewProject();}},true);
  dlg.addEventListener('close',()=>{if(!dlg.open)cancelNewProject({focus:false});});
  document.getElementById('ms-tabs').addEventListener('click',event=>{if(startingProject&&event.target.closest('[role=tab]'))cancelNewProject({focus:false});});
  new MutationObserver(()=>{if(startingProject&&!startingProject.opening&&!document.getElementById('ms-body').hidden&&window.FervorMoldStudio.currentId()!=='builder')cancelNewProject({focus:false});}).observe(document.getElementById('ms-body'),{attributes:true,attributeFilter:['hidden']});

  window.FervorMold={canSimulateMaterial:def=>!!simulationConfig(def),flushDraft,startNewProject,cancelNewProject,assertProjectReady,setPreviewFinish,setFabrication,configureMVP,undoEdit,rename:renameBuilder,mvpShapes,mvpFinishes,get isStarting(){return !!startingProject;},openBaseShape(name){if(startingProject)return chooseStartingShape(name);applyPreset(name,undefined,{},true);return p.foeDocumentId;},builderDocumentId(){if(!p.foeDocumentId){p.foeDocumentId=crypto.randomUUID();save();}return p.foeDocumentId;},builderDefinition:()=>JSON.parse(JSON.stringify(p)),builderEditHistory,validateBuilderHistory,restoreBuilderDefinition,toggleInspector:()=>setInspector(collapsed),builderName:()=>p.name,builderThumbnail:()=>viewport.capture(),builderFabrication:()=>MoldMaterialGuide.normalize(p.fabrication),builderLight:()=>MoldLook.light(p.light),builderFinish:()=>({...MoldLook.builderFinish(p.material,p.fabrication),layerPitch:p.spacing,surfaceTexture:p.texture,woodSeed:p.woodSeed??FervorWood.seedFor(p.foeDocumentId),wood:MoldLook.presets[p.material]?.wood,color:hexColor(),metalness:MoldLook.builderFinish(p.material,p.fabrication)?.metalness||0,roughness:MoldLook.builderFinish(p.material,p.fabrication)?.roughness??.64,opacity:MoldLook.builderFinish(p.material,p.fabrication)?.opacity??1}),builderNormals(){return p.mode==='vessel'&&(!p.crossSection||p.crossSection==='circle')&&p.marks?.length&&!p.clay?.length&&!MoldForms.active(p)&&!details.active(p)?mesh.vesselBackgroundNormals(p,full):null;},builderMesh(){assertProjectReady();assertBuilderReady();if(!full?.length)throw Error('Add a shape first.');return new File([mesh.stl(full)],(p.name||'Shape')+'.stl',{type:'model/stl'})},endImportedPreview(){if(player.active)setView(false);externalId++;external=null;sourceChanged();},exitSimulation(){if(player.active)setView(false);},printMesh(name,bytes,fabrication=null,appearance=null){
    const raw=MoldSTL.read(bytes,true),placed=MoldSTL.place(raw,1,'z');externalId++;external={raw,name,...placed,appearance,fabrication:MoldMaterialGuide.normalize(fabrication),originalFabrication:MoldMaterialGuide.normalize(fabrication)};$('other-scale').value=100;$('other-axis').value='z';sourceChanged();tab('print');openSimulation();
  },open(){
    cancelNewProject({focus:false});if(dlg.open)return;dlg.showModal();window.FervorSuite?.refresh();theme();setInspector(!narrow.matches);tab('shape',false);
    try{const dest=localStorage.getItem('fervor_mold_destination');if([...$('printer').options].some(o=>o.value===dest))$('printer').value=dest;}catch(_){}
    fabricationOutput();$('printer').onchange();layers=false;pressed($('solid'),true);pressed($('layers'),false);rebuild(true,false);viewport.fit();
    selectTool(external?'orbit':'shape');
    $('stage').focus({preventScroll:true});return window.FervorMoldStudio?.open();
  }};
})();
