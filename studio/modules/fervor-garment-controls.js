// Each hoop retains a native editable Stitch project. Only the active hoop drives the machine.
window.FervorGarmentControls=(function(){
  const shapes=window.FervorGarmentShapes,rendering=window.FervorGarmentRender;
  const initial=()=>({kind:'tshirt',size:'M',color:'#ded9ce',material:'jersey',light:'studio',grid:true,backdrop:'workbench',mannequin:'none',bodyHeight:1875,bodyBuild:1,showMannequin:false,bottoms:'trousers',handGesture:'relaxed',poseEdit:false,pose:{leftArm:12,rightArm:12}});
  const placement=(i=0)=>({name:'Hoop '+(i+1),side:'front',zone:1,preset:'',x:0,y:0});
  const camera=(cap=false,back=false)=>({yaw:cap?(back?Math.PI:.482):.27+(back?Math.PI:0),pitch:cap?(back?.187:.024):.078,zoom:1,panX:0,panY:0});
  const clamp=(v,a,b)=>Math.max(a,Math.min(b,v));
  const number=(v,def=0)=>Number.isFinite(+v)?+v:def;
  function bind(editor){
    const $=id=>document.getElementById(id),app=$('stitch-lab'),surface=$('garment-surface');
    const panTool=document.createElement('button');panTool.id='garment-tool-pan';panTool.type='button';panTool.className='sl-tool garment-tool';panTool.title='Pan · move up, down and sideways';panTool.setAttribute('aria-label','Pan 3D view');panTool.innerHTML=window.FervorIcon('hand',22)+'<span>Pan</span>';$('garment-tool-orbit').after(panTool);
    const controls=$('garment-fields'),hoopMenu=$('garment-hoops-menu'),hoopButton=$('garment-hoops');
    let studio=rendering.create(),gpuTried=false;
    const images=new Map(),spring=window.FervorGarmentDrape.create();
    const sway=window.FervorGarmentDrape.createSway();
    const reduced=matchMedia('(prefers-reduced-motion: reduce)');
    reduced.addEventListener('change',()=>{if(reduced.matches){sway.reset();cancelMotion();redraw();}});
    let hoverEnd=0,lastHover=-1000,lastPointer=null;
    let state=initial(),hoops=[placement()],active=0,cam=camera(),touched=false,shown=false,mode='orbit',busy=null;
    let raf=0,settle=0,moving=false,drag=null,inertia=0,gestureBound=false,latest=[],jointDrag=null;
    const redraw=()=>{if(shown&&!raf)raf=requestAnimationFrame(()=>{raf=0;if(shown)editor.paint();});};
    const changed=()=>{touched=true;editor.save();};
    function sizes(){return state.kind==='hat'?shapes.hats:shapes.sizes;}
    function options(el,values,selected){
      el.replaceChildren(...values.map(([value,label])=>{const o=document.createElement('option');o.value=value;o.textContent=label;return o;}));el.value=selected;
    }
    function update(){
      state.mannequin='none';state.showMannequin=false;state.poseEdit=false;const poseAvailable=false;app.dataset.poseAvailable=String(poseAvailable);if(!poseAvailable&&mode==='pose'){mode='orbit';state.poseEdit=false;}
      for(const key of ['kind','color','material','light','backdrop'])$('garment-'+key).value=state[key];
      options($('garment-size'),Object.keys(sizes()).map(k=>[k,k]),state.size);
      for(const id of ['garment-hoop-select','garment-placement'])options($(id),hoops.map((h,i)=>[String(i),h.name]),String(active));
      $('garment-hoop-name').value=hoops[active].name;
      const blankPresets={tote:[['front','Front face'],['back','Reverse face']],apron:[['bib','Bib'],['lower','Lower panel']],chore:[['back','Back panel']],bandana:[['corner','Corner']],bandanaFold:[['corner','Corner']],towel:[['corner','Lower corner'],['border','Lower border']],napkin:[['corner','Lower corner'],['border','Lower border']],patch:[['front','Sheet centre']],pocket:[['front','Pocket centre']]};
      options($('garment-preset'),[['','Free placement'],...(blankPresets[state.kind]||[['front','Center front'],['breast','Left chest'],['back','Center back']])],hoops[active].preset||'');
      $('garment-preset').value=hoops[active].preset||'';$('garment-x').value=hoops[active].x;$('garment-y').value=hoops[active].y;
      $('garment-hoop-count').textContent=hoops.length>1?String(active+1)+' / '+hoops.length:'Hoops';
      const blank=shapes.blanks[state.kind],size=sizes()[state.size];
      const cap=state.kind==='hat',measure=blank?Math.round(blank[0]*size[0]/550)+' × '+Math.round(blank[1]*size[1]/685)+' mm · cut dimensions':cap?sizes()[state.size]+' mm circumference':[sizes()[state.size][0],Math.round(sizes()[state.size][1]-(state.kind==='tshirt'||state.kind==='longtee'?105:82)*sizes()[state.size][1]/685)].join(' × ')+' mm · chest width × cropped length';
      $('garment-measure').textContent=state.kind==='custom'&&state.customGarment?state.customGarment.name+' · '+state.customGarment.width+' × '+state.customGarment.length+' mm · '+(state.customGarment.dimensionsConfirmed?'measured':'estimated')+' dimensions':measure;
      $('garment-grid').checked=state.grid;$('garment-show-mannequin').checked=state.showMannequin!==false;$('garment-show-mannequin').closest('label').hidden=true;
      $('garment-tool-drape').setAttribute('aria-pressed',String(mode==='drape'));
      $('garment-tool-orbit').setAttribute('aria-pressed',String(mode==='orbit'));
      $('garment-tool-pan').setAttribute('aria-pressed',String(mode==='pan'));
      $('garment-tool-place').setAttribute('aria-pressed',String(mode==='place'));
      surface.dataset.tool=mode;const poseTool=$('fv83-pose-tool');if(poseTool)poseTool.setAttribute('aria-pressed',String(mode==='pose'));
      $('garment-hint').textContent=mode==='pose'?'Drag a hand or elbow to pose · Drag empty space to orbit':mode==='pan'?'Drag to move up, down or sideways · Scroll or pinch to zoom':mode==='drape'?'Drag the cloth · Release to settle':mode==='orbit'?'Drag to orbit · Pinch to zoom':'Drag embroidery to place · Two fingers to orbit';
      $('garment-remove').disabled=hoops.length<2;
    }
    function cancelMotion(){
      clearTimeout(hoverEnd);spring.release();lastPointer=null;cancelAnimationFrame(inertia);inertia=0;clearTimeout(settle);moving=false;
      if(drag&&surface.hasPointerCapture?.(drag.id))surface.releasePointerCapture(drag.id);drag=null;
      if(jointDrag){const id=jointDrag.id;jointDrag=null;studio.endPoseDrag?.();if(surface.hasPointerCapture?.(id))surface.releasePointerCapture(id);changed();}
    }
    function setVisible(on){
      if(!on&&shown){sway.reset();cancelMotion();hoopMenu.hidden=true;hoopButton.setAttribute('aria-expanded','false');}
      shown=on;surface.hidden=!on;controls.hidden=!on;app.classList.toggle('sl-garment',on);
      if(on&&!gestureBound&&window.MoldGestures){window.MoldGestures.bind(surface,{
        orbit:(x,y)=>orbit(x,y),pan:(x,y)=>pan(-x,-y),zoom:zoomBy
      });gestureBound=true;}
      if(on){touched=true;$('zoom-value').textContent=Math.round(cam.zoom*100)+'%';}
    }
    function restore(layout){
      cancelMotion();sway.reset();state=initial();active=0;hoops=[placement()];touched=false;images.clear();cam=camera();mode='orbit';
      if([1,2].includes(layout?.version)&&Array.isArray(layout.hoops)&&layout.hoops.length){
        const s=layout.appearance||{};
        for(const k of ['mannequin','bodyHeight','bodyBuild','showMannequin','bottoms','handGesture','poseEdit','pose','customGarment'])if(s[k]!=null)state[k]=structuredClone(s[k]);
        state.mannequin='none';state.showMannequin=false;state.poseEdit=false;if(Object.hasOwn(shapes.materials,s.kind))state.kind=s.kind;
        state.size=Object.hasOwn(sizes(),s.size)?s.size:state.kind==='hat'?'58 cm':'M';
        if(Object.hasOwn(rendering.profiles,s.material))state.material=s.material;
        state.grid=s.grid!==false;state.backdrop=s.backdrop==='paper'?'paper':'workbench';
        if(Object.hasOwn(rendering.lights,s.light))state.light=s.light;
        if(/^#[0-9a-f]{6}$/i.test(s.color))state.color=s.color;
        hoops=layout.hoops.map((r,i)=>({...placement(i),...r,name:String(r?.name||'Hoop '+(i+1)).slice(0,60),side:r?.side==='back'?'back':'front',x:clamp(number(r?.x),-850,850),y:clamp(number(r?.y),-850,850)}));
        if(layout.version===1&&state.kind!=='hat'){
          const scale=shapes.sizes[state.size][0]/550;
          for(const h of hoops)if((h.zone||1)===1){
            const theta=Math.max(-Math.PI,Math.min(Math.PI,h.x/(255*scale)));
            h.x=Math.round(shapes.chestArc(h.side==='back'?Math.PI-Math.abs(theta):theta)*scale);
            if(h.side==='back')h.x=Math.round(Math.sign(theta)*(shapes.chestArc(Math.PI)*scale-h.x));
          }
        }
        active=clamp(Math.floor(number(layout.active)),0,hoops.length-1);delete hoops[active].project;delete hoops[active].stamp;
        touched=true;cam=camera(state.kind==='hat',hoops[active].side==='back');
      }mode=state.poseEdit?'pose':'orbit';update();
    }
    function snapshot(){return touched?{version:2,appearance:{...state},active,hoops:hoops.map(h=>({...h}))}:undefined;}
    function readImage(stamp,field='png'){
      const url=stamp?.[field];
      if(!url?.startsWith('data:image/png;base64,'))return null;
      if(!images.has(url)){
        images.set(url,null);const im=new Image();im.onload=()=>{
          if(!images.has(url))return;
          const c=document.createElement('canvas');c.width=im.width;c.height=im.height;const ctx=c.getContext('2d');ctx.drawImage(im,0,0);
          images.set(url,ctx.getImageData(0,0,c.width,c.height));redraw();
        };im.src=url;
      }return images.get(url);
    }
    function draw(ctx,W,H,stamp){
      latest=hoops.map((h,i)=>{
        const s=i===active?stamp:h.stamp;
        return {...h,printRelief:!!s?.printRelief,width:s?.width||1,height:s?.height||1,image:i===active?s?.image:readImage(s),relief:i===active?s?.relief:readImage(s,'relief')};
      });
      if(!gpuTried&&window.FervorGarmentGPU){
        gpuTried=true;try{studio=window.FervorGarmentGPU.create();surface.dataset.renderer='webgl';}catch{surface.dataset.renderer='canvas';}
      }
      const now=performance.now(),local=spring.tick(now,state.kind,state.material),swing=sway.tick(now);
      // Restore preview-only cloth dynamics without re-enabling the mannequin rig.
      const motion=reduced.matches?null:(swing?{...local,sway:swing}:local),dark=document.body.classList.contains('fv-theme-dark');
      let frame;
      try{frame=studio.draw(W,H,state,cam,latest,moving,dark,motion);}
      catch(error){
        if(surface.dataset.renderer!=='webgl')throw error;
        surface.dataset.renderer='canvas';studio=rendering.create();frame=studio.draw(W,H,state,cam,latest,moving,dark,motion);
      }
      ctx.drawImage(frame,0,0,W,H);let note=surface.querySelector('[data-garment-fallback]');if(surface.dataset.renderer==='canvas'&&!note){note=document.createElement('span');note.dataset.garmentFallback='';note.className='fv-renderer-note';note.textContent='Compatibility view · simplified lighting';note.setAttribute('role','status');surface.append(note);}if(note)note.hidden=surface.dataset.renderer!=='canvas';
      if(spring.active||sway.active)redraw();
      $('zoom-value').textContent=Math.round(cam.zoom*100)+'%';
    }
    async function switchTo(index,addType,keepCamera=false){
      if(busy)return busy;if(!addType&&index===active)return;
      busy=(async()=>{
        const view=editor.view(),old=active,oldDoc=editor.capture();
        const next=addType?(addType==='copy'?structuredClone(oldDoc):editor.blank(oldDoc)):hoops[index]?.project;
        if(!next)throw Error('This hoop has no editable design.');
        const stamp=editor.stamp(),outgoing=hoops[old];
        if(stamp){outgoing.stamp={png:stamp.canvas.toDataURL('image/png'),relief:stamp.reliefCanvas?.toDataURL('image/png'),width:stamp.width,height:stamp.height};images.set(outgoing.stamp.png,stamp.image);if(stamp.relief)images.set(outgoing.stamp.relief,stamp.relief);}
        else delete outgoing.stamp;
        outgoing.project=oldDoc;
        if(addType){index=hoops.length;hoops.push(placement(index));}
        active=index;
        try{
          await editor.open(next,view);
          const cached=hoops[active].stamp;
          delete hoops[active].project;delete hoops[active].stamp;
          for(const field of ['png','relief'])if(cached?.[field]&&!hoops.some(h=>h.stamp?.[field]===cached[field]))images.delete(cached[field]);
          if(shown&&!keepCamera){const view=camera(state.kind==='hat',hoops[active].side==='back');cam.yaw=view.yaw;cam.pitch=view.pitch;}
          changed();
        }catch(error){
          active=old;if(addType)hoops.pop();
          await editor.open(oldDoc,view);delete outgoing.project;delete outgoing.stamp;throw error;
        }finally{update();redraw();}
      })();
      try{return await busy;}finally{busy=null;}
    }
    const run=fn=>Promise.resolve().then(fn).catch(e=>editor.notice(e.message));
    function motion(){moving=true;clearTimeout(settle);settle=setTimeout(()=>{moving=false;redraw();},105);redraw();}
    function drive(yaw,across,depth){
      if(reduced.matches)return;
      const a=cam.yaw;
      sway.drive(yaw,across*Math.cos(a)+depth*Math.sin(a),
        -across*Math.sin(a)+depth*Math.cos(a),performance.now(),state.material);
    }
    function orbit(x,y){
      const pitch=clamp(cam.pitch+y*.007,-1.3,1.3);
      drive(-x*.0035,-x*.26,(pitch-cam.pitch)*48);
      cam.yaw-=x*.007;cam.pitch=pitch;motion();
    }
    function pan(x,y){drive(0,-x*.48,y*.29);cam.panX+=x/Math.max(1,surface.clientWidth);cam.panY+=y/Math.max(1,surface.clientHeight);motion();}
    function zoomBy(f){cam.zoom=clamp(cam.zoom*f,.38,6);motion();}
    function setMode(value){cancelMotion();mode=value;update();surface.focus({preventScroll:true});}
    function setSpot(spot){
      const h=hoops[active],cap=state.kind==='hat';
      if(!spot){h.preset='';changed();return;}h.zone=1;h.preset=spot;h.side=spot==='back'?'back':'front';h.x=spot==='breast'?(cap?27:115):0;h.y=spot==='breast'?(cap?0:-12):0;
      const dims=shapes.blanks[state.kind];
      if(dims){const grade=sizes()[state.size],w=dims[0]*grade[0]/550,l=dims[1]*grade[1]/685;
        if(spot==='corner'){h.x=Math.round(w*.34);h.y=Math.round(l*.34);}
        if(spot==='bib')h.y=-Math.round(l*.31);
        if(spot==='lower'||spot==='border')h.y=Math.round(l*.35);}
      cam.yaw=h.side==='back'?Math.PI+.14:h.x<0?-.16:.14;update();changed();redraw();
    }
    const pick=e=>{const r=surface.getBoundingClientRect();return studio.pick((e.clientX-r.left)/r.width,(e.clientY-r.top)/r.height);};
    function hit(pt){
      if(!pt)return -1;let fallback=-1;
      for(let n=latest.length-1;n>=0;n--){
        const d=latest[n];if(!d.image||(d.zone||1)!==pt.zone)continue;const [x,y]=pt.chart?pt.chart.placement(d.x+(d.side==='back'?pt.period/2:0),d.y).at(pt.x,pt.y):rendering.sampleAt(d,pt.x,pt.y,pt.period);
        if(Math.abs(x)>d.width*.5||Math.abs(y)>d.height*.5)continue;
        const im=d.image,ix=clamp(Math.floor((x/d.width+.5)*im.width),0,im.width-1),iy=clamp(Math.floor((y/d.height+.5)*im.height),0,im.height-1);
        if(im.data[(iy*im.width+ix)*4+3]>12)return n;
        if(n===active)fallback=n;
      }return fallback;
    }
    function placeAt(h,pt,offset){
      const center=rendering.wrap(pt.x-offset[0],pt.period);
      h.zone=pt.zone;h.preset='';h.side=pt.zone===1&&Math.abs(center)>pt.period/4?'back':'front';
      h.x=Math.round(rendering.wrap(center-(h.side==='back'?pt.period/2:0),pt.period));
      h.y=Math.round(clamp(pt.y-offset[1],-850,850));
    }
    surface.addEventListener('pointerdown',e=>{
      if(busy||drag||e.button>2)return;e.preventDefault();cancelMotion();surface.focus({preventScroll:true});
      const pt=pick(e),which=hit(pt),placing=e.button===0&&!e.shiftKey&&mode==='place'&&pt?.zone;
      if(mode==='drape'&&e.button===0&&!e.shiftKey&&pt?.world){spring.press(pt.world);drag={id:e.pointerId,task:'drape',x:e.clientX,y:e.clientY,normal:pt.normal||[0,0,1]};surface.setPointerCapture(e.pointerId);redraw();return;}
      const idx=placing&&which>=0?which:active, h=hoops[idx];
      const offset=placing&&which>=0?rendering.sampleAt(h,pt.x,pt.y,pt.period):[0,0];
      if(placing&&which<0){placeAt(h,pt,offset);update();redraw();}
      drag={id:e.pointerId,task:e.button===2||e.shiftKey||mode==='pan'?'pan':placing?'place':'orbit',idx,x:e.clientX,y:e.clientY,
        vx:0,vy:0,t:performance.now(),offset,zone:pt?.zone};surface.setPointerCapture(e.pointerId);
    });
    surface.addEventListener('pointermove',e=>{
      if(!drag){
        if(!shown||e.pointerType==='touch'||e.buttons||(mode==='place'||mode==='pose'||mode==='pan')||matchMedia('(prefers-reduced-motion: reduce)').matches)return;
        const now=performance.now();if(now-lastHover<60)return;
        const dx=lastPointer?e.clientX-lastPointer[0]:0,dy=lastPointer?e.clientY-lastPointer[1]:0;
        lastPointer=[e.clientX,e.clientY];lastHover=now;if(Math.hypot(dx,dy)<1)return;
        const pt=pick(e);if(!pt?.world)return;
        if(!spring.held)spring.press(pt.world);
        const a=cam.yaw,k=state.kind==='hat'?.26:.68;
        spring.pull([Math.cos(a)*dx*k-Math.sin(a)*8,-dy*k,-Math.sin(a)*dx*k-Math.cos(a)*8]);
        clearTimeout(hoverEnd);hoverEnd=setTimeout(()=>{spring.release();redraw();},72);redraw();return;
      }
      if(drag.task==='drape'&&drag.id===e.pointerId){
        const a=cam.yaw,k=(state.kind==='hat'?220:900)/(Math.max(1,surface.clientHeight)*cam.zoom);
        const dx=(e.clientX-drag.x)*k,dy=(e.clientY-drag.y)*k;
        spring.pull([dx*Math.cos(a)+drag.normal[0]*10,-dy+drag.normal[1]*10,-dx*Math.sin(a)+drag.normal[2]*10]);
        redraw();return;
      }
      if(!drag||drag.id!==e.pointerId)return;const dx=e.clientX-drag.x,dy=e.clientY-drag.y,dt=Math.max(8,performance.now()-drag.t);
      if(drag.task==='orbit'){orbit(dx,dy);drag.vx=clamp(dx*16/dt,-32,32);drag.vy=clamp(dy*16/dt,-32,32);}
      else if(drag.task==='pan')pan(dx,dy);
      else{const pt=pick(e);if(pt?.zone){const h=hoops[drag.idx];if(pt.zone!==drag.zone){drag.offset=[0,0];drag.zone=pt.zone;}placeAt(h,pt,drag.offset);
        if(drag.idx===active){$('garment-x').value=h.x;$('garment-y').value=h.y;}redraw();}}
      drag.x=e.clientX;drag.y=e.clientY;drag.t=performance.now();
    });
    function endDrag(e){
      if(!drag||e.pointerId!==drag.id)return;const d=drag;drag=null;
      if(surface.hasPointerCapture(e.pointerId))surface.releasePointerCapture(e.pointerId);
      if(d.task==='drape'){spring.release();redraw();return;}
      if(d.task==='place'){
        update();changed();
        if(e.type==='pointerup'&&d.idx!==active)run(()=>switchTo(d.idx,undefined,true));
        return;
      }
      if(d.task!=='orbit'||e.type!=='pointerup'||performance.now()-d.t>65||matchMedia('(prefers-reduced-motion: reduce)').matches)return;
      function coast(){d.vx*=.79;d.vy*=.79;if(Math.abs(d.vx)+Math.abs(d.vy)<.32||!shown)return;orbit(d.vx,d.vy);inertia=requestAnimationFrame(coast);}
      inertia=requestAnimationFrame(coast);
    }
    for(const type of ['pointerup','pointercancel','lostpointercapture'])surface.addEventListener(type,endDrag);
    surface.addEventListener('contextmenu',e=>e.preventDefault());
    surface.addEventListener('keydown',e=>{
      if(!['ArrowLeft','ArrowRight','ArrowUp','ArrowDown','+','=','-','0'].includes(e.key))return;
      e.preventDefault();e.stopPropagation();if(e.key==='0')cam=camera(state.kind==='hat',hoops[active].side==='back');
      else if(['+','=','-'].includes(e.key))zoomBy(e.key==='-'?.8:1.25);
      else {const x=e.key==='ArrowLeft'?-1:e.key==='ArrowRight'?1:0,y=e.key==='ArrowUp'?-1:e.key==='ArrowDown'?1:0;
        if(mode==='place'){hoops[active].preset='';hoops[active].x+=x*(e.shiftKey?10:1);hoops[active].y+=y*(e.shiftKey?10:1);changed();update();}
        else orbit(x*14,y*14);}redraw();
    });
    for(const [id,action] of [['zoom-in',()=>zoomBy(1.25)],['zoom-out',()=>zoomBy(.8)],['zoom-reset',()=>{cam=camera(state.kind==='hat',hoops[active].side==='back');redraw();}]]){
      $(id).addEventListener('click',e=>{if(shown){e.preventDefault();e.stopImmediatePropagation();action();}},true);
    }
    for(const key of ['kind','size','material','color','light','backdrop']){
      $('garment-'+key).addEventListener(key==='color'?'input':'change',e=>{
        if(key==='kind'&&e.target.value==='custom'&&!state.customGarment){e.target.value=state.kind;window.FervorCustomGarment?.edit();return;}
        if(key==='kind'&&state.color===(state.kind==='hat'?'#353b4a':'#ded9ce')){
          state.color=e.target.value==='hat'?'#353b4a':'#ded9ce';
        }
        const folding=key==='kind'&&['bandana','bandanaFold'].includes(state.kind)&&['bandana','bandanaFold'].includes(e.target.value);
        state[key]=e.target.value;
        if(key==='kind'||key==='size')sway.reset();
        if(key==='kind'){if(!folding){state.material=shapes.materials[state.kind];if(!Object.hasOwn(sizes(),state.size))state.size=state.kind==='hat'?'58 cm':'M';}cam=camera(state.kind==='hat',hoops[active].side==='back');}
        update();changed();redraw();
      });
    }
    $('garment-preset').onchange=e=>setSpot(e.target.value);
    for(const k of ['x','y'])$('garment-'+k).onchange=e=>{hoops[active].preset='';hoops[active][k]=clamp(number(e.target.value),-850,850);update();changed();redraw();};
    $('garment-tool-drape').onclick=()=>setMode('drape');
    $('garment-show-mannequin').onchange=e=>{state.showMannequin=e.target.checked;state.poseEdit=false;if(mode==='pose')mode='orbit';update();changed();redraw();};
    $('garment-grid').onchange=e=>{state.grid=e.target.checked;changed();redraw();};
    surface.addEventListener('pointerleave',()=>{if(!drag){lastPointer=null;spring.release();redraw();}});
    $('garment-tool-pan').onclick=()=>setMode('pan');$('garment-tool-orbit').onclick=()=>setMode('orbit');$('garment-tool-place').onclick=()=>setMode('place');
    $('garment-hoop-select').onchange=$('garment-placement').onchange=e=>run(()=>switchTo(+e.target.value));
    $('garment-add').onclick=()=>run(()=>switchTo(0,'blank'));$('garment-copy').onclick=()=>run(()=>switchTo(0,'copy'));
    $('garment-hoop-name').onchange=e=>{hoops[active].name=e.target.value.trim().slice(0,60)||'Hoop '+(active+1);update();changed();};
    $('garment-remove').onclick=()=>run(async()=>{if(busy||hoops.length<2)return;
      const old=active;if(!confirm('Remove '+hoops[old].name+' from this project?'))return;
      await switchTo(old?old-1:1);hoops.splice(old,1);if(old<active)active--;update();changed();redraw();});
    $('garment-import').onclick=()=>$('garment-file').click();
    $('garment-file').onchange=e=>run(async()=>{const file=e.target.files[0];e.target.value='';if(!file)return;if(busy)await busy;await editor.addFile(file);changed();redraw();});
    function placeHoopMenu(){if(hoopMenu.hidden)return;const r=hoopButton.getBoundingClientRect();hoopMenu.style.left=Math.max(8,Math.min(r.left,innerWidth-hoopMenu.offsetWidth-8))+'px';hoopMenu.style.top=Math.max(8,Math.min(r.bottom+6,innerHeight-hoopMenu.offsetHeight-8))+'px';}
    hoopButton.onclick=()=>{hoopMenu.hidden=!hoopMenu.hidden;hoopButton.setAttribute('aria-expanded',String(!hoopMenu.hidden));placeHoopMenu();};window.addEventListener('resize',placeHoopMenu);
    document.addEventListener('pointerdown',e=>{if(!hoopMenu.hidden&&!hoopMenu.contains(e.target)&&!hoopButton.contains(e.target)){hoopMenu.hidden=true;hoopButton.setAttribute('aria-expanded','false');}});
    hoopMenu.onkeydown=e=>{if(e.key==='Escape'){hoopMenu.hidden=true;hoopButton.setAttribute('aria-expanded','false');hoopButton.focus();}};
    function inspectTexture(){
      const light=$('garment-light');light.value='raking';light.dispatchEvent(new Event('change',{bubbles:true}));
      cam.zoom=2;redraw();$('zoom-value').textContent='200%';
    }
    $('garment-inspect-texture').onclick=inspectTexture;
    const chatContext=()=>({shown,kind:state.kind,material:state.material,size:state.size,active,hoops:hoops.map(({name,side,x,y})=>({name,side,x,y}))});
    function chatEdit(text,last){
      const result=window.FervorGarmentChat.parse(text,chatContext(),last);
      if(!result?.action)return result;
      const a=result.action;
      if(!shown)document.querySelector('#stitch-lab [data-view=garment]').click();
      if(a.type==='detail'){
        inspectTexture();result.text='Fabric detail · '+$('garment-material').selectedOptions[0].textContent+' · raking light · '+Math.round(cam.zoom*100)+'% zoom.';
      }else if(a.type==='move'){
        const h=hoops[a.index],x=h.x,y=h.y;
        h.x=Math.round(clamp(x+a.dx,-850,850)*10)/10;h.y=Math.round(clamp(y+a.dy,-850,850)*10)/10;
        h.preset='';cam.yaw=h.side==='back'?Math.PI+.14:.14;changed();update();redraw();
        result.text=h.name+' · '+h.side+' · X '+x+' → '+h.x+' mm · Y '+y+' → '+h.y+' mm.';
      }else if(a.type==='face'){
        const h=hoops[a.index],before=h.side;h.side=a.value;h.zone=1;h.preset='';cam.yaw=h.side==='back'?Math.PI+.14:.14;
        update();changed();redraw();result.text=h.name+' · '+before+' → '+h.side+' · X '+h.x+' mm, Y '+h.y+' mm.';
      }else if(a.type==='size'){
        if((a.kind||state.kind)==='hat')return {text:'Choose a cap circumference in Appearance.'};
        if(a.kind){const kind=$('garment-kind');kind.value=a.kind;kind.dispatchEvent(new Event('change',{bubbles:true}));}
        const size=$('garment-size'),before=state.size;size.value=a.value;size.dispatchEvent(new Event('change',{bubbles:true}));
        result.text=$('garment-kind').selectedOptions[0].textContent+' · size '+before+' → '+state.size+'.';
      }else if(a.type==='dye'){
        const before=state.color,goal=a.value==='lighter'?255:0;
        const hex=before.slice(1).match(/../g).map(c=>{const n=parseInt(c,16);return Math.round(n+(goal-n)*.18).toString(16).padStart(2,'0');}).join('');
        const control=$('garment-color');control.value='#'+hex;control.dispatchEvent(new Event('input',{bubbles:true}));
        result.text='Cloth color · '+before+' → '+state.color+'.';
      }else if(a.type==='view'){
        cam.yaw=a.value==='back'?Math.PI+.14:.14;redraw();result.text='Showing the '+a.value+' of the '+$('garment-kind').selectedOptions[0].textContent+'.';
      }else{
        const control=$('garment-'+a.type),before=control.selectedOptions[0]?.textContent;
        control.value=a.value;if(!control.value)throw Error('This finish is unavailable.');
        control.dispatchEvent(new Event('change',{bubbles:true}));
        result.text=(a.type==='kind'?'Garment':'Fabric')+' · '+before+' → '+control.selectedOptions[0].textContent+'.';
      }
      return result;
    }
    function setCustomGarment(value){state.customGarment=structuredClone(value);state.kind='custom';state.size='M';state.material=shapes.materials[value.baseKind]||'jersey';state.color=value.color;cam=camera();sway.reset();update();changed();redraw();}
    function setPose(value){for(const k of ['mannequin','bodyHeight','bodyBuild','showMannequin','bottoms','handGesture','poseEdit'])if(value[k]!=null)state[k]=structuredClone(value[k]);if(value.pose)state.pose={...window.FervorMannequin.neutral,...state.pose,...value.pose};if(value.poseEdit!=null)mode=value.poseEdit?'pose':'orbit';changed();update();redraw();window.dispatchEvent(new CustomEvent('fervor:pose-change',{detail:structuredClone(state)}));}
    surface.addEventListener('pointerdown',e=>{if(!shown||!state.poseEdit||!studio.beginPoseDrag||e.button!==0)return;const r=surface.getBoundingClientRect(),key=studio.beginPoseDrag((e.clientX-r.left)/r.width,(e.clientY-r.top)/r.height,state);if(!key)return;sway.reset();spring.release();jointDrag={id:e.pointerId,key};surface.setPointerCapture(e.pointerId);e.preventDefault();e.stopImmediatePropagation();},true);
    surface.addEventListener('pointermove',e=>{if(jointDrag?.id!==e.pointerId)return;const r=surface.getBoundingClientRect(),pose=studio.dragPose((e.clientX-r.left)/r.width,(e.clientY-r.top)/r.height);if(pose){state.pose={...window.FervorMannequin.neutral,...state.pose,...pose};redraw();window.dispatchEvent(new CustomEvent('fervor:pose-change',{detail:structuredClone(state)}));}e.preventDefault();e.stopImmediatePropagation();},true);
    function finishPose(e){if(jointDrag?.id!==e.pointerId)return;jointDrag=null;studio.endPoseDrag?.();if(surface.hasPointerCapture(e.pointerId))surface.releasePointerCapture(e.pointerId);changed();e.preventDefault();e.stopImmediatePropagation();}
    surface.addEventListener('pointerup',finishPose,true);surface.addEventListener('pointercancel',finishPose,true);surface.addEventListener('lostpointercapture',finishPose,true);
    for(const name of ['orbit','pan','place','drape'])$('garment-tool-'+name).addEventListener('click',()=>{state.poseEdit=false;mode=name;update();redraw();window.dispatchEvent(new CustomEvent('fervor:pose-change',{detail:structuredClone(state)}));});
    restore();return {clientScene:()=>window.FervorGarmentScene.build(structuredClone(state),latest),get appearance(){return structuredClone(state);},setCustomGarment,setPose,chatContext,chatEdit,restore,snapshot,setVisible,draw,get busy(){return busy;},get multi(){return hoops.length>1;},get job(){return hoops[active].name;},switchTo};
  }
  return {bind};
})();
