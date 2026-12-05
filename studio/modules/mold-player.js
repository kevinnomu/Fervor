window.MoldPlayer=function($){
  const {devices}=MoldSlice,canvas=$('sim-canvas'),ctx=canvas.getContext('2d');
  let open=false,lookup=null,reference=null,size=[0,0,0],layer=1,fraction=0,slice=null,distance=[],total=0;
  let playing=false,frame=0,last=0,loaded=null,filename='',loadId=0,jobCenter=null,jobDevice=null;
  const machines=window.MoldFabrication;machines.populate($('device'));
  let story=null,storyRoute=null,nominalFaces=null,nominalSize=null,storyConfig=null,storyAppearance=null,manualMachine=false;
  function showStory(){stop();scene?.hide();story||=MoldProcessStory.create($('process-story'),{machine:()=>switchToMachine()});$('sim-panel').classList.add('md-story-active');story.show(nominalFaces,storyConfig,machines.current(),storyAppearance);}
  function hideStory(){story?.hide();$('sim-panel').classList.remove('md-story-active');}
  function switchToMachine(){if(!storyRoute||storyRoute.material.machine!==machines.current()[4])return;manualMachine=true;hideStory();const f=MoldMaterialGuide.scaleFaces(nominalFaces,storyConfig),d=MoldMaterialGuide.dimensions(nominalSize,storyConfig);showMachine(f,d,'Compensated input geometry · estimated machine layers, not a production toolpath.');}
  $('sim-process-btn').onclick=()=>{if(!storyRoute)return;manualMachine=false;loaded=null;jobDevice=null;loadId++;showStory();};
  function showMachine(faces,dimensions,note=''){hideStory();modelNote=note;open=true;$('sim-panel').hidden=false;$('sim-process-btn').hidden=!storyRoute;selectView(true);if(reference!==faces){reference=faces;lookup=MoldSlice.index(faces);size=dimensions;loaded=null;jobDevice=null;configure();reset();}else{build();info();draw();}}
  const dev=()=>jobDevice||machines.current();
  let grid=null,gridSource=null,modelNote='';
  const dz=()=>Number($('sim-step').value)||.2;
  const count=()=>loaded?loaded.length:dev()[4]==='CNC'&&grid?grid.ny:Math.max(1,Math.ceil(size[2]/dz()-1e-9));
  function stop(){playing=false;cancelAnimationFrame(frame);frame=0;$('sim-play').textContent='Play';}
  function configure(){
    const d=dev(),type=d[4],resin=type==='MSLA',laser=type==='Laser',mill=type==='CNC';
    if(reference&&mill&&reference!==gridSource){grid=MoldProcessView.relief(reference,size);gridSource=reference;}
    const options=resin?[.025,.05,.1]:laser?[1,1.5,2,3,4,6]:mill?[1]:type==='SLS'?[.11]:[.12,.16,.20,.28];
    $('sim-step').replaceChildren();for(const mm of options){const o=document.createElement('option');o.value=String(mm);o.textContent=mm+' mm';$('sim-step').append(o);}
    $('sim-step').value=String(resin?.05:laser?3:mill?1:type==='SLS'?.11:.2);$('sim-step').parentElement.hidden=mill||type==='SLS';
    $('sim-step-label').textContent=laser?'Stock thickness':'Layer';
    $('sim-pass-label').textContent=mill?'Pass':laser?'Sheet':'Layer';
    const spec=d[7]||(resin?Math.round(d[5]*1000)+' µm pixels':type==='FDM'?d[5]+' mm nozzle':type==='CNC'?'3-axis top access':type==='Laser'?'sheet area':'powder bed');
    $('sim-spec').hidden=Boolean(jobDevice);if(d[6])$('sim-spec').href=d[6];else $('sim-spec').removeAttribute('href');
    $('sim-spec').textContent=d.slice(1,laser?3:4).join(' × ')+' mm · '+spec+(d[6]?' ↗':'');
    $('sim-file-btn').hidden=type!=='FDM';$('sim-svg').hidden=!laser;

  }
  const plans=new Map();
  function plan(n){
    if(!plans.has(n)){
      plans.set(n,dev()[4]==='CNC'?grid.row(n):MoldSlice.plan(lookup,size[2],n,dz(),dev()));
      if(plans.size>9)plans.delete(plans.keys().next().value);
    }
    return plans.get(n);
  }
  function recentLayers(n){
    const result=[];
    for(let i=Math.max(1,n-3);i<n;i++)result.push(plan(i));
    return result;
  }
  function build(){
    layer=Math.max(1,Math.min(count(),layer));
    slice=loaded?loaded[layer-1]:plan(layer);$('sim-svg').disabled=!slice.loops.length;
    let n=0;distance=slice.moves.map(m=>(n+=Math.hypot(m.a[0]-m.b[0],m.a[1]-m.b[1],(m.zb??0)-(m.za??0))));total=n;
    $('sim-layer').max=count();$('sim-layer').value=layer;
    $('sim-position').textContent=(dev()[4]==='CNC'?'Pass ':dev()[4]==='Laser'?'Sheet ':'Layer ')+layer+' / '+count()+(dev()[4]==='CNC'?' · top relief':' · Z '+slice.z.toFixed(2)+' mm');
    $('sim-prev').disabled=layer===1;$('sim-next').disabled=layer===count();
  }
  let scene=null,hardware=null,software=null,orbit=true,unavailable=false;
  const orbitCanvas=$('sim-orbit'),softCanvas=$('sim-software');
  function selectView(want3d){
    const advanced=!['FDM','MSLA'].includes(dev()[4]);
    if(want3d&&!advanced&&!hardware&&!unavailable){try{hardware=window.FervorPrintView(orbitCanvas);}catch{unavailable=true;}}
    if(want3d&&(advanced||!hardware)&&!software)software=MoldProcessView.create(softCanvas);
    const next=want3d?(advanced||!hardware?software:hardware):null;if(scene&&scene!==next)scene.hide();
    scene=next;orbit=!!scene;canvas.hidden=orbit;orbitCanvas.hidden=!orbit||scene!==hardware;softCanvas.hidden=!orbit||scene!==software;
    $('sim-3d').setAttribute('aria-pressed',String(orbit));$('sim-2d').setAttribute('aria-pressed',String(!orbit));
    $('sim-fit').disabled=Boolean(loaded)&&!orbit;
  }
  for(const type of ['wheel','dblclick']){
    $('sim-panel').addEventListener(type,e=>e.stopPropagation());
  }
  $('sim-3d').onclick=()=>{selectView(true);draw();};$('sim-2d').onclick=()=>{selectView(false);draw();};
  function draw(){
    if(!open||!slice||story?.active)return;
    if(orbit&&!scene)selectView(true);
    if(orbit){
      scene.setup(reference,size,dev(),loaded,jobCenter,dz(),lookup,grid);
      scene.guide?.($('sim-guide').checked);const kind=scene.update(slice,layer,fraction,recentLayers);
      $('sim-phase').textContent=phase(dev()[4]==='MSLA'?(fraction<.12?'Settle':fraction<.72?'Expose entire layer':'Tilt release'):kind==='travel'?'Travel':kind==='fill'?'Infill':kind?(loaded?'Extrude':'Perimeter'):'Awaiting path');
      $('sim-progress').value=Math.round(fraction*1000);return;
    }
    const d=dev(),w=canvas.clientWidth||600,h=canvas.clientHeight||400,dpr=Math.min(2,window.devicePixelRatio||1);
    const width=Math.max(1,Math.round(w*dpr)),height=Math.max(1,Math.round(h*dpr));
    if(canvas.width!==width||canvas.height!==height){canvas.width=width;canvas.height=height;}
    ctx.setTransform(dpr,0,0,dpr,0,0);ctx.fillStyle='#232523';ctx.fillRect(0,0,w,h);
    const sx=loaded?d[1]:Math.max(size[0],d[1]),sy=loaded?d[2]:Math.max(size[1],d[2]);
    const zoom=$('sim-fit').checked&&!loaded?Math.min((w-36)/Math.max(12,size[0]),(h-32)/Math.max(12,size[1]))*.9:Math.min((w-30)/sx,(h-30)/sy);
    const scale=Math.max(.01,zoom),cx=w/2,cy=h/2;
    ctx.save();ctx.translate(cx,cy);ctx.scale(scale,-scale);
    ctx.fillStyle='#343931';ctx.fillRect(-d[1]/2,-d[2]/2,d[1],d[2]);
    ctx.strokeStyle='#75796c';ctx.lineWidth=1/scale;ctx.strokeRect(-d[1]/2,-d[2]/2,d[1],d[2]);
    ctx.beginPath();for(let x=-d[1]/2;x<=d[1]/2;x+=10){ctx.moveTo(x,-d[2]/2);ctx.lineTo(x,d[2]/2);}
    for(let y=-d[2]/2;y<=d[2]/2;y+=10){ctx.moveTo(-d[1]/2,y);ctx.lineTo(d[1]/2,y);}
    ctx.strokeStyle='#474d42';ctx.lineWidth=.65/scale;ctx.stroke();
    if(loaded)ctx.translate(-(jobCenter?.[0]??d[1]/2),-(jobCenter?.[1]??d[2]/2));
    const resin=d[4]==='MSLA',ms=slice.moves;let status='';
    if(resin){
      ctx.beginPath();for(const loop of slice.loops){ctx.moveTo(...loop[0]);for(let i=1;i<loop.length;i++)ctx.lineTo(...loop[i]);ctx.closePath();}
      ctx.fillStyle=fraction<.12?'#959bae':fraction<.72?'#b8a9ff':'#88829b';ctx.fill('evenodd');
      ctx.strokeStyle='#d9d3ee';ctx.lineWidth=1/scale;ctx.stroke();
      status=fraction<.12?'Settle':fraction<.72?'Expose entire layer':'Tilt release';
    }else{
      ctx.lineJoin='round';ctx.lineCap='round';ctx.lineWidth=Math.max(.25,.6/scale);ctx.strokeStyle='#73796f';ctx.beginPath();
      for(const m of ms)if(m.kind!=='travel'){ctx.moveTo(...m.a);ctx.lineTo(...m.b);}ctx.stroke();
      const at=(d[4]==='SLS'?Math.max(0,(fraction-.2)/.8):fraction)*total;let head=ms[0]?.a,kind='wall';
      for(let i=0;i<ms.length;i++){
        const m=ms[i],from=distance[i-1]||0;if(from>at)break;
        const t=Math.min(1,(at-from)/(distance[i]-from||1)),end=[m.a[0]+(m.b[0]-m.a[0])*t,m.a[1]+(m.b[1]-m.a[1])*t];
        head=end;kind=m.kind;
        if(kind!=='travel'||t<1){ctx.strokeStyle=kind==='travel'?'#97c8d6':kind==='fill'?'#ce9977':'#f0c79d';ctx.lineWidth=kind==='travel'?1/scale:Math.max(d[5],1.2/scale);
          ctx.setLineDash(kind==='travel'?[2/scale,3/scale]:[]);ctx.beginPath();ctx.moveTo(...m.a);ctx.lineTo(...end);ctx.stroke();}
        if(t<1)break;
      }
      ctx.setLineDash([]);if(head){ctx.beginPath();ctx.arc(head[0],head[1],4.4/scale,0,2*Math.PI);ctx.fillStyle='#fff4ca';ctx.fill();ctx.strokeStyle='#735638';ctx.lineWidth=1.3/scale;ctx.stroke();}
      status=kind==='travel'?'Travel':loaded?'Extrude':kind==='fill'?'Infill':'Perimeter';
    }
    ctx.restore();$('sim-phase').textContent=phase(status);$('sim-progress').value=Math.round(fraction*1000);
  }
  function phase(fallback){switch(dev()[4]){case 'SLS':return fraction<.2?'Spread powder':'Scan powder layer';case 'CNC':return 'Machine top surface';case 'Laser':return 'Cut sheet contour';case 'MSLA':return fraction<.12?'Settle':fraction<.72?'Expose entire layer':dev()===devices.mars||dev()===devices.saturn?'Tilt release':'Release layer';default:return fallback;}}
  $('sim-guide').onchange=()=>{scene?.guide?.($('sim-guide').checked);draw();};
  $('sim-svg').onclick=()=>{if(dev()[4]!=='Laser'||!slice?.loops.length)return;const w=size[0],h=size[1];
    const path=slice.loops.map(loop=>loop.map((p,i)=>(i?'L':'M')+(p[0]+w/2).toFixed(4)+' '+(h/2-p[1]).toFixed(4)).join(' ')+'Z').join(' ');
    const data='<svg xmlns="http://www.w3.org/2000/svg" width="'+w+'mm" height="'+h+'mm" viewBox="0 0 '+w+' '+h+'"><path d="'+path+'" stroke="black" fill="none" stroke-width=".05"/></svg>';
    const link=document.createElement('a');link.href=URL.createObjectURL(new Blob([data],{type:'image/svg+xml'}));link.download='Fervor_sheet_'+layer+'_mm.svg';$('sim-panel').append(link);link.click();link.remove();setTimeout(()=>URL.revokeObjectURL(link.href),60000);
  };
  function info(){
    const d=dev(),fit=machines.fit(size,d);
    $('sim-info').textContent=loaded?filename+' · slicer moves'+(jobDevice?' · preset bed '+d.slice(1,4).join(' × ')+' mm':''):fit.summary+' · '+({MSLA:'exposure preview',FDM:'estimated walls and infill',CNC:'sampled top surface · tool radius and clamps unchecked',Laser:'stacked sections · nominal contours before kerf compensation',SLS:'schematic recoating and scan'}[d[4]]);
    if(modelNote&&!loaded)$('sim-info').textContent=modelNote+' '+$('sim-info').textContent;
    $('sim-step').disabled=Boolean(loaded);$('sim-svg').disabled=!slice?.loops.length;$('sim-clear').hidden=!loaded;$('sim-fit').disabled=Boolean(loaded)&&!orbit;
  }
  function reset(){plans.clear();stop();layer=1;fraction=0;if(open&&lookup){build();info();draw();}}
  function tick(ts){
    if(!playing||!open)return;
    const speed=Number($('sim-speed').value)||1;
    const duration=dev()[4]==='MSLA'||dev()[4]==='SLS'?3:Math.max(.2,total/60);
    fraction+=Math.min(.12,(ts-last)/1000)*speed/duration;last=ts;
    if(fraction>=1){fraction=1;if(layer<count()){layer++;fraction=0;build();}else stop();}
    draw();if(playing)frame=requestAnimationFrame(tick);
  }
  function seek(n){stop();layer=n;fraction=0;build();draw();}
  $('sim-play').onclick=()=>{if(playing){stop();return;}if(fraction>=1&&layer===count())seek(1);playing=true;$('sim-play').textContent='Pause';last=performance.now();frame=requestAnimationFrame(tick);};
  $('sim-prev').onclick=()=>seek(layer-1);$('sim-next').onclick=()=>seek(layer+1);
  $('sim-layer').oninput=()=>seek(+$('sim-layer').value);$('sim-progress').oninput=()=>{stop();fraction=+$('sim-progress').value/1000;draw();};
  $('sim-fit').onchange=()=>{if(orbit)scene?.fit($('sim-fit').checked);draw();};$('sim-step').onchange=reset;
  $('device').onchange=()=>machines.choose($('device').value);
  window.addEventListener('fervor:machine',()=>{loadId++;loaded=null;jobDevice=null;machines.populate($('device'));if(open&&storyRoute&&(story?.active||storyRoute.material.machine!==machines.current()[4])){manualMachine=false;showStory();return;}configure();if(open)selectView(orbit);reset();});
  $('sim-file-btn').onclick=()=>$('sim-file').click();
  $('sim-file').onchange=async()=>{
    const file=$('sim-file').files[0],id=++loadId;if(!file)return;
    try{if(file.size>40000000)throw Error('Choose a G-code file under 40 MB.');const parsed=MoldSlice.gcode(await file.text());
      if(id!==loadId)return;jobCenter=null;jobDevice=null;configure();loaded=parsed;filename=file.name;reset();}
    catch(e){if(id===loadId)$('sim-info').textContent=e.message;}finally{$('sim-file').value='';}
  };
  $('sim-clear').onclick=()=>{loadId++;loaded=null;jobDevice=null;configure();reset();};
  new ResizeObserver(draw).observe($('sim-stage'));configure();
  return {
    importJob(paths,name,center,bed){
      if(dev()[4]!=='FDM')machines.choose('mini');
      manualMachine=true;hideStory();if(!reference||reference!==nominalFaces)showMachine(nominalFaces,nominalSize,'Loaded machine job · supplied coordinates.');else showMachine(reference,size,'Loaded machine job · supplied coordinates.');
      loaded=paths;filename=name;jobCenter=center;jobDevice=bed?['Slicer preset',...bed.slice(0,3),'FDM',bed[3],null]:null;loadId++;configure();reset();
    },
    get active(){return open;},
    show(faces,dimensions,note='',config=null,appearance=null){const next=MoldProcessStory.route(config),changed=nominalFaces!==faces||JSON.stringify(storyConfig)!==JSON.stringify(next?.config||null);if(changed){manualMachine=false;loaded=null;jobDevice=null;loadId++;}nominalFaces=faces;nominalSize=dimensions;storyRoute=next;storyConfig=next?.config||null;storyAppearance=appearance;open=true;$('sim-panel').hidden=false;if(storyRoute){if(manualMachine&&storyRoute.material.machine===machines.current()[4]){if(changed)switchToMachine();else if(reference&&slice){info();draw();}return;}manualMachine=false;showStory();return;}showMachine(faces,dimensions,note);},
    hide(){open=false;loadId++;manualMachine=false;hideStory();stop();scene?.hide();$('sim-panel').hidden=true;}
  };
};
