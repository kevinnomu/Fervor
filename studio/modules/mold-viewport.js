/* One camera projects both the drafting grid and the exported mesh. */
{{FV:file:studio/mold/material-surface.js}}
{{FV:file:studio/mold/wood-grain.js}}
window.MoldViewport = function(stage, backdropGrid = false) {
  const grid=stage.querySelector('#md-grid'), surface=stage.querySelector('#md-surface');
  const ctx=grid.getContext('2d');
  const camera={yaw:-.49,pitch:.43,zoom:1,dx:0,dy:0};
  const defaults={...camera};
  let gl=surface.getContext('webgl',{alpha:true,antialias:true,premultipliedAlpha:false});
  let program,buffer,locations={},count=0,faces=[],fallback,model,frame=0,studio=null,studioCanvas=null,studioFailed=false,meshData=null;
  const derivatives = gl?.getExtension('OES_standard_derivatives');
  const vertex=[
    'attribute vec3 position, normal; uniform vec4 basis; uniform vec4 frame;',
    'uniform float depthRange; varying highp vec3 n; varying highp vec3 p;',
    'void main(){float rx=dot(position.xy,vec2(basis.x,-basis.y));',
    'float ry=-dot(position.xy,basis.yx);',
    'gl_Position=vec4(frame.z+rx*frame.x,frame.w+(position.z*basis.z-ry*basis.w)*frame.y,',
    '-(ry*basis.z+position.z*basis.w)/depthRange,1.0); n=normal;p=position;}'
  ].join('\n');
  const fragment=[
    derivatives?'#extension GL_OES_standard_derivatives : enable':'',
    'precision highp float; varying highp vec3 n,p; uniform vec3 pigment,eye,keyDir;',
    'uniform float spacing, band, cut, slicing, metalness, roughness, keyPower, surfaceOpacity;',
    MoldSurface.glsl, 'uniform float fvPixel;',
    FervorWood.glsl,'uniform float woodKind,woodSeed;', 'vec3 neutral(vec3 c){float x=min(c.r,min(c.g,c.b));float off=x<.08?x-6.25*x*x:.04;c-=off;float peak=max(c.r,max(c.g,c.b));if(peak<.76)return c;float d=.24;float next=1.-d*d/(peak+d-.76);c*=next/peak;float sat=1.-1./(.15*(peak-next)+1.);return mix(c,vec3(next),sat);}',
    'void main(){vec3 N=normalize(n);vec3 L=normalize(keyDir);',
    derivatives?'float recess=fvRecess(dFdx(p),dFdy(p),dFdx(N),dFdy(N));':'float recess=0.;',
    'float alpha=fvOpacity(surfaceOpacity,dot(N,eye));',
    'vec3 pt=vec3(p.x,p.z,-p.y);',
    derivatives?'vec3 foot=fwidth(pt);':'vec3 foot=vec3(fvPixel/max(.15,abs(dot(N,eye))));',
    'vec3 surface=fvSurface(pt,foot);',
    'float hstep=max(.012,min(.15,fvPixel*.3));',
    'vec3 g=(vec3(fvSurface(pt+vec3(hstep,0.,0.),foot).x,fvSurface(pt+vec3(0.,hstep,0.),foot).x,fvSurface(pt+vec3(0.,0.,hstep),foot).x)-surface.x)/hstep;',
    'g.y+=fvLayerSlope(pt.y,foot.y);g=vec3(g.x,-g.z,g.y);N=normalize(N-(g-N*dot(N,g)));',
    'float diffuse=max(dot(N,L),0.);float sky=.5+.5*N.z;',
    'float localRoughness=clamp(roughness+surface.z*(.12*fvOptics.y+.04*fvOptics.z),.04,1.);float glossy=1.-smoothstep(.15,.65,localRoughness);float nh=max(dot(N,normalize(L+eye)),0.);float spec=pow(nh,mix(20.,155.,glossy));',
    'float edge=pow(1.-abs(dot(N,eye)),3.);',
    'float ring=sin(p.z*6.283185/max(.05,spacing));',
    'float fill=max(dot(N,normalize(vec3(.7,-.3,.5))),0.);',
    'vec3 body=fvGlaze(pow(pigment,vec3(2.2))*fvColor(surface),recess);vec3 color=body*(.24+.18*sky+.58*diffuse*keyPower+.10*fill)+vec3(mix(.15,.64,glossy))*spec*keyPower+.02*edge;',
    'vec3 R=reflect(-normalize(eye),N);float blur=.025+roughness*.24;float windowX=(R.x+.36)/(.10+roughness*.32);float windowReflection=exp(-windowX*windowX)*smoothstep(-.1,.45,R.z);color+=vec3(glossy*(.075*windowReflection+.04*edge))*(1.-metalness);',
    'float strip=pow(max(dot(R,L),0.),mix(140.,5.,roughness))*keyPower;',
    'float ceiling=smoothstep(.15,.85,R.z);float d=(R.z+.16)/(.13+roughness*.35);float darkBand=1.-.48*exp(-d*d);',
    'vec3 reflective=body*(.12+.31*ceiling+.13*darkBand+strip*.90)+vec3(.07)*spec*keyPower;',
    'reflective+=mix(body,vec3(1.),pow(1.-abs(dot(N,eye)),5.))*fvStudioReflection(vec3(R.x,R.z,-R.y),vec3(L.x,L.z,-L.y),localRoughness,keyPower);color=mix(color,reflective,metalness);if(woodKind>.5){float timber=fvWood(vec3(p.x,p.z,-p.y),woodKind,woodSeed);color*=max(.18,timber*timber);}',
    'color*=1.-band*.055*(1.-ring)*(.9-.8*abs(N.z));',
    'if(slicing>.5 && N.z>.95 && abs(p.z-cut)<.04)color=mix(color,vec3(.98,.72,.41),.55);',
    'gl_FragColor=vec4(pow(max(neutral(color),vec3(0.)),vec3(1./2.2)),alpha);}'
  ].join('\n');
  function setup(){
    const shaders=[vertex,fragment].map((src,i)=>{
      const sh=gl.createShader(i?gl.FRAGMENT_SHADER:gl.VERTEX_SHADER);
      gl.shaderSource(sh,src);gl.compileShader(sh);
      if(!gl.getShaderParameter(sh,gl.COMPILE_STATUS))throw Error(gl.getShaderInfoLog(sh));
      return sh;
    });
    program=gl.createProgram();shaders.forEach(sh=>gl.attachShader(program,sh));gl.linkProgram(program);
    if(!gl.getProgramParameter(program,gl.LINK_STATUS))throw Error(gl.getProgramInfoLog(program));
    gl.useProgram(program);buffer=gl.createBuffer();gl.bindBuffer(gl.ARRAY_BUFFER,buffer);
    ['position','normal'].forEach((name,i)=>{
      const loc=gl.getAttribLocation(program,name);gl.enableVertexAttribArray(loc);
      gl.vertexAttribPointer(loc,3,gl.FLOAT,false,24,i*12);
    });
    for(const name of ['basis','frame','depthRange','pigment','eye','spacing','band','cut','slicing','metalness','roughness','keyDir','keyPower','surfaceOpacity','woodKind','woodSeed','fvLayers','fvFinish','fvDetail','fvOptics','fvCharacter','fvPixel'])locations[name]=gl.getUniformLocation(program,name);
    gl.enable(gl.DEPTH_TEST);gl.clearColor(0,0,0,0);
  }
  if(gl){try{setup();}catch(err){console.warn("Builder compatibility shader unavailable",err);gl=null;}}
  if(!gl){
    surface.hidden=true;
    const replacement=document.createElement('canvas');replacement.className='md-fallback';
    surface.after(replacement);fallback=replacement.getContext('2d');
  }

  function setMesh(triangles,m){
    // Builder geometry is replaced on each rebuild. Color, finish, grid and
    // view-only changes reuse that exact triangle array; keep its calculated
    // normals and GPU buffer while painting the new appearance immediately.
    if(triangles===faces&&meshData){model=m;draw();return;}
    faces=triangles;model=m;
    {
      const data=new Float32Array(faces.length*18), slopes=new Map();let i=0;
      // Analytic profile normals describe only the undecorated wall. A wrapped
      // band needs its modeled flanks to catch the light, just like a stamp.
      const sculptedVessel=m.mode==='vessel' && (FervorUtensils.has(m)
        || (m.crossSection && m.crossSection!=='circle') || MoldForms.active(m)
        || m.marks?.length || m.bands?.length || m.clay?.length
        || MoldMesh.lipDepth(m) || MoldBuilderDetails.active(m));
      for(const face of faces){
        const n=MoldMesh.normal(face);
        for(const v of face){
          data.set(v,i);
          let smooth=n;
          if(m.mode==='vessel' && !sculptedVessel && Math.abs(n[2])<.99999 && (v[0]!==0||v[1]!==0)){
            const outward=(v[0]*n[0]+v[1]*n[1])>=0?1:-1;
            const h=m.height, delta=.0005,t=v[2]/h;
            const low=Math.max(0,t-delta),high=Math.min(1,t+delta);
            if(!slopes.has(t)) slopes.set(t,(MoldMesh.radiusAt(m.profile,high,m.profileZ)-MoldMesh.radiusAt(m.profile,low,m.profileZ))/((high-low)*h));
            const slope=slopes.get(t);
            const r=Math.hypot(v[0],v[1]);
            smooth=[outward*v[0]/r,outward*v[1]/r,-outward*slope];
          }
          data.set(smooth,i+3);i+=6;
        }
      }
      // Marks, clay and textures must not switch an otherwise smooth vessel to flat shading.
      // Use crease-aware normals from the actual relief geometry, preserving the rim and base.
      if(sculptedVessel){
        const smooth=MoldMesh.smoothNormals(data,data,6,3);
        for(let j=0;j<smooth.length/3;j++)data.set(smooth.subarray(j*3,j*3+3),j*6+3);
        if(!FervorUtensils.has(m))MoldMesh.vesselBackgroundNormals(m,faces,data,6,3);
      }
      meshData=data;count=faces.length*3;if(gl){gl.bindBuffer(gl.ARRAY_BUFFER,buffer);gl.bufferData(gl.ARRAY_BUFFER,data,gl.DYNAMIC_DRAW);}
    }
    draw();
  }
  let fixedDimensions=null;
  function draw(){if(!frame)frame=requestAnimationFrame(paint);}
  function paint(){
    frame=0;if(!model || !stage.offsetWidth)return;
    const w=stage.clientWidth,h=stage.clientHeight,dpr=Math.min(2,devicePixelRatio||1);
    for(const c of [grid,fallback?fallback.canvas:surface]){
      const rw=Math.max(1,Math.round(w*dpr)),rh=Math.max(1,Math.round(h*dpr));
      if(c.width!==rw || c.height!==rh){c.width=rw;c.height=rh;}
    }
    const dark=document.body.classList.contains('fv-theme-dark');
    const fitted=fixedDimensions||model;
    const plate=Math.ceil(Math.max(100,fitted.width*1.4,fitted.depth*1.4)/20)*20;
    const s=Math.min(w/(plate*1.18),h/(fitted.height+plate*(.45+.55*Math.sin(camera.pitch))+20))*camera.zoom;
    const cx=w*.5+camera.dx,cy=h*.49+fitted.height*s*(FervorUtensils.has(model)?.50*Math.cos(camera.pitch):.28)+camera.dy;
    const ca=Math.cos(camera.yaw),sa=Math.sin(camera.yaw),ce=Math.cos(camera.pitch),se=Math.sin(camera.pitch);
    const pt=([x,y,z])=>[cx+(ca*x-sa*y)*s,cy+(-(sa*x+ca*y)*se-z*ce)*s];
    const depth=([x,y,z])=>-(sa*x+ca*y)*ce+z*se;

    ctx.setTransform(dpr,0,0,dpr,0,0);
    const artStyle=document.body.classList.contains('fv-theme-art')?getComputedStyle(stage):null;
    const artColor=(key,fallback)=>artStyle?.getPropertyValue(key).trim()||fallback;
    const bg=ctx.createLinearGradient(0,0,0,h);
    bg.addColorStop(0,artColor('--fv-stage-ground',dark?'#242523':'#faf9f6'));bg.addColorStop(1,artColor('--fv-stage-sky',dark?'#141614':'#e8e7e1'));
    ctx.fillStyle=bg;ctx.fillRect(0,0,w,h);
    if (backdropGrid) {
      ctx.save();ctx.beginPath();
      for(let x=.5;x<w;x+=25){ctx.moveTo(x,0);ctx.lineTo(x,h);}
      for(let y=.5;y<h;y+=25){ctx.moveTo(0,y);ctx.lineTo(w,y);}
      ctx.strokeStyle='rgba(221,211,191,.14)';ctx.lineWidth=1;ctx.stroke();ctx.restore();
    }
    const R=plate/2;
    function path(points){ctx.beginPath();points.forEach((v,i)=>ctx[i?'lineTo':'moveTo'](...pt(v)));}
    if(model.xWall){
      const backY=ca>=0?R:-R, wallTop=Math.ceil(Math.max(40,Math.min(300,model.height+15))/10)*10;
      path([[-R,backY,0],[R,backY,0],[R,backY,wallTop],[-R,backY,wallTop]]);
      ctx.closePath();ctx.fillStyle=dark?'#6474832e':'#a7b6c03a';ctx.fill();
      ctx.strokeStyle=dark?'#657580':'#96a8af';ctx.lineWidth=.8;ctx.stroke();
      for(let x=-R+10;x<R;x+=10){path([[x,backY,0],[x,backY,wallTop]]);ctx.stroke();}
      for(let z=10;z<wallTop;z+=10){path([[-R,backY,z],[R,backY,z]]);ctx.stroke();}
      if(ce>.13){const label=pt([-R+3,backY,wallTop]);ctx.fillStyle=dark?'#bac9ce':'#566972';ctx.font='10px monospace';ctx.textAlign='left';ctx.fillText('XZ',label[0],label[1]-4);}
    }
    const corners=[[-R,-R,0],[R,-R,0],[R,R,0],[-R,R,0]];
    path(corners.map(([x,y])=>[x,y,-1.4]));ctx.closePath();ctx.fillStyle=artColor('--fx-line',dark?'#42433e':'#c5c4bc');ctx.fill();
    path(corners);ctx.closePath();
    const bed=ctx.createLinearGradient(0,cy-h*.3,0,cy+h*.3);
    bed.addColorStop(0,artColor('--fv-stage-bed',dark?'#323530':'#e7e7dd'));bed.addColorStop(1,artColor('--fx-bg',dark?'#262923':'#f4f3eb'));
    ctx.fillStyle=bed;ctx.fill();ctx.lineWidth=1;ctx.strokeStyle=dark?'#77796a':'#aeafa2';ctx.stroke();
    if(model.grid){
      const step=s<1.6?10:5;
      for(let t=-R+step;t<R;t+=step){
        const major=t%10===0;
        ctx.strokeStyle=dark?(major?'#55594e':'#40453b'):(major?'#c6c8b9':'#d9dacc');
        ctx.lineWidth=major?.78:.5;
        path([[t,-R,0],[t,R,0]]);ctx.stroke();path([[-R,t,0],[R,t,0]]);ctx.stroke();
      }
      ctx.font='10px '+getComputedStyle(stage).getPropertyValue('--fx-mono');
      ctx.textAlign='center';ctx.fillStyle=dark?'#acafa0':'#626658';
      const yEdge=ca>=0?-R:R, xEdge=sa>=0?-R:R;
      const tick=plate>240?50:20;
      for(let t=Math.ceil(-R/tick)*tick;t<=R;t+=tick){
        ctx.fillText(window.FervorUnits?.number(t)||t,...pt([t,yEdge+Math.sign(yEdge)*4,0]));
        if(Math.abs(t)<R-5)ctx.fillText(window.FervorUnits?.number(t)||t,...pt([xEdge+Math.sign(xEdge)*5,t,0]));
      }
    }
    // A soft contact shadow stays attached to the base as the camera orbits.
    const heightOnPlate=Math.min(model.cut,model.width);
    const lighting=MoldLook.light(model.light),key=MoldLook.direction(lighting);
    const cast=pt([-key[0]*heightOnPlate*.30,-key[1]*heightOnPlate*.30,0]);
    ctx.save();ctx.translate(...cast);ctx.scale(Math.max(1,s*(model.width*.64+heightOnPlate*.14)),Math.max(1,s*model.depth*.62*se));
    const penumbra=ctx.createRadialGradient(0,0,0,0,0,1);
    penumbra.addColorStop(0,dark?'#07080490':'#55453656');penumbra.addColorStop(1,'transparent');
    ctx.globalAlpha=Math.min(1,lighting.brightness*.8);ctx.fillStyle=penumbra;ctx.fillRect(-1,-1,2,2);ctx.restore();
    const sx=Math.max(1,model.width*s*.60),sy=Math.max(1,model.depth*s*.60);
    ctx.save();ctx.translate(cx,cy);ctx.scale(sx,sy*Math.max(.06,se));
    const shadow=ctx.createRadialGradient(.04,.02,0,.04,.02,1.05);
    shadow.addColorStop(0,dark?'#080907b0':'#48433566');shadow.addColorStop(1,'transparent');
    ctx.fillStyle=shadow;ctx.fillRect(-1.1,-1.1,2.2,2.2);ctx.restore();
    const pigment=model.color;
    // The bundle is loaded after the Builder controller, so initialize on first solid paint.
    let studioActive=false;
    if(meshData&&!model.layers&&!studioFailed&&window.FervorBuilderSurface){
      try{
        if(!studio){studioCanvas=document.createElement('canvas');studioCanvas.className='md-studio-surface';studioCanvas.setAttribute('aria-hidden','true');surface.after(studioCanvas);studio=window.FervorBuilderSurface.create(studioCanvas);}
        studio.setMesh(meshData);studio.draw({w,h,dpr,s,cx,cy,ca,sa,ce,se,pigment,finish:model.finish,key,brightness:lighting.brightness,extent:Math.max(1,model.width,model.depth,model.height),height:model.height});studioActive=true;
      }catch(err){studioFailed=true;studioCanvas?.remove();studioCanvas=null;studio=null;console.warn('Builder studio renderer unavailable; using compatibility shading.',err);}
    }
    if(studioCanvas)studioCanvas.hidden=!studioActive;
    if(gl)surface.hidden=studioActive;
    if(fallback){fallback.canvas.hidden=studioActive;fallback.canvas.style.opacity=String(model.finish?.opacity??1);}
    stage.dataset.builderRenderer=studioActive?'studio':gl?'compatibility-webgl':'compatibility-canvas';
    if(studioActive){/* The shared renderer owns the transparent solid surface. */}
    else if(gl){
      gl.viewport(0,0,surface.width,surface.height);gl.clear(gl.COLOR_BUFFER_BIT|gl.DEPTH_BUFFER_BIT);
      gl.uniform4f(locations.basis,ca,sa,ce,se);
      gl.uniform4f(locations.frame,2*s/w,2*s/h,2*cx/w-1,1-2*cy/h);
      gl.uniform1f(locations.depthRange,Math.max(model.width,model.depth,model.height)*3+100);
      gl.uniform3fv(locations.keyDir,key);gl.uniform1f(locations.keyPower,lighting.brightness);
      gl.uniform1f(locations.metalness,model.finish?.metalness||0);gl.uniform1f(locations.roughness,model.finish?.roughness??.65);gl.uniform1f(locations.surfaceOpacity,model.finish?.opacity??1);
      gl.uniform1f(locations.woodSeed,model.woodSeed??FervorWood.seedFor(model.foeDocumentId));gl.uniform1f(locations.woodKind,FervorWood.species[model.finish?.wood]||0);gl.uniform3fv(locations.pigment,pigment);gl.uniform3f(locations.eye,-sa*ce,-ca*ce,se);
      const profile=MoldSurface.settings(model.finish?.finishName||'',model.finish?.layerPitch,model.texture);
      gl.uniform4fv(locations.fvLayers,profile.layers);gl.uniform2fv(locations.fvFinish,profile.finish);
      gl.uniform4fv(locations.fvCharacter,profile.character);gl.uniform3fv(locations.fvOptics,profile.optics);gl.uniform3fv(locations.fvDetail,profile.detail);gl.uniform1f(locations.fvPixel,1/(s*dpr));
      gl.uniform1f(locations.spacing,model.spacing);gl.uniform1f(locations.band,model.layers?Math.min(1,model.spacing*s*.65):0);
      gl.uniform1f(locations.cut,model.cut);gl.uniform1f(locations.slicing,model.layers?1:0);
      gl.drawArrays(gl.TRIANGLES,0,count);
    }else{
      const c=fallback;c.setTransform(dpr,0,0,dpr,0,0);c.clearRect(0,0,w,h);
      const eye=[-sa*ce,-ca*ce,se],rough=Math.max(.04,model.finish?.roughness??.64),metal=model.finish?.metalness??0;
      const dot=(a,b)=>a[0]*b[0]+a[1]*b[1]+a[2]*b[2],unit=a=>{const l=Math.hypot(...a)||1;return a.map(x=>x/l);},half=unit(key.map((v,i)=>v+eye[i]));
      const linear=pigment.map(v=>Math.pow(Math.max(0,v),2.2)),fill=unit([.7,-.3,.5]);
      const ordered=faces.map((f,i)=>[depth(f[0])+depth(f[1])+depth(f[2]),f,i]).sort((a,b)=>a[0]-b[0]);
      for(const [,f,i] of ordered){
        // The fallback uses the same crease-aware shading normals, not a new mesh.
        const j=i*18,n=meshData?unit([meshData[j+3]+meshData[j+9]+meshData[j+15],meshData[j+4]+meshData[j+10]+meshData[j+16],meshData[j+5]+meshData[j+11]+meshData[j+17]]):MoldMesh.normal(f);
        const ndv=Math.max(0,dot(n,eye)),ndl=Math.max(0,dot(n,key)),r=n.map((v,k)=>2*dot(n,eye)*v-eye[k]);
        const gloss=1-rough,sky=.5+.5*n[2],ambient=.25+.20*sky+.56*lighting.brightness*ndl+.13*Math.max(0,dot(n,fill));
        const highlight=Math.pow(Math.max(0,dot(n,half)),8+145*gloss*gloss)*lighting.brightness;
        // Broad studio panels create reflections in metals even without GPU environment mapping.
        const panel=(x,z,spread)=>Math.exp(-Math.pow((r[0]-x)/spread,2))*Math.max(0,1-Math.abs(r[2]-z)*.7);
        const spread=.12+rough*.42,room=.13+.26*Math.max(0,r[2])+.70*panel(-.48,.25,spread)+.49*panel(.56,.15,spread)+.15*panel(.04,.8,.4+rough*.2);
        const fresnel=Math.pow(1-ndv,5),reflectance=.045+.955*fresnel;
        const channels=linear.map(v=>{const diffuse=v*ambient+(.07+.50*gloss)*highlight+reflectance*room*(.15+.45*gloss),reflect=v*(room+.80*highlight*lighting.brightness);const value=diffuse*(1-metal)+reflect*metal;return Math.round(255*Math.pow(Math.min(1,Math.max(0,value)),1/2.2));});
        c.fillStyle='rgb('+channels.join(',')+')';
        c.beginPath();f.forEach((p,i)=>c[i?'lineTo':'moveTo'](...pt(p)));c.closePath();c.fill();
        c.strokeStyle=c.fillStyle;c.lineWidth=.40;c.stroke();
      }
    }
    const ax=37,ay=h-39;
    ctx.lineWidth=1.3;ctx.font='10px monospace';ctx.textAlign='center';
    for(const [name,v,color] of [['X',[1,0,0],'#bd765b'],['Y',[0,1,0],'#79936a'],['Z',[0,0,1],'#728caa']]){
      const x=(ca*v[0]-sa*v[1])*20,y=(-(sa*v[0]+ca*v[1])*se-v[2]*ce)*20;
      ctx.strokeStyle=color;ctx.fillStyle=color;ctx.beginPath();ctx.moveTo(ax,ay);ctx.lineTo(ax+x,ay+y);ctx.stroke();ctx.fillText(name,ax+x*1.35,ay+y*1.35+3);
    }
    if(stage.onMoldProject)stage.onMoldProject(pt,ca,sa,s);
    stage.querySelector('#md-plate').textContent=plate+' × '+plate+' mm grid';
    stage.querySelector('#md-scale').textContent=Math.round(camera.zoom*100)+'%';
  }
  const observer=new ResizeObserver(()=>requestAnimationFrame(draw));observer.observe(stage);
  function fit(){Object.assign(camera,defaults);draw();}
  function zoom(f){camera.zoom=MoldMesh.clamp(camera.zoom*f,.4,5);draw();}
  function holdFrame(hold){fixedDimensions=hold&&model?{width:model.width,depth:model.depth,height:model.height}:null;}
  function capture(width=480,height=300){
    cancelAnimationFrame(frame);frame=0;paint();
    if(!grid.width||!grid.height)throw Error('Open the vessel preview before saving.');
    const canvas=document.createElement('canvas');canvas.width=width;canvas.height=height;const g=canvas.getContext('2d');
    g.fillStyle=getComputedStyle(stage).getPropertyValue('--fx-bg').trim()||'#211b17';g.fillRect(0,0,width,height);
    const scale=Math.min(width/grid.width,height/grid.height),x=(width-grid.width*scale)/2,y=(height-grid.height*scale)/2;
    for(const layer of [grid,studioCanvas,surface,fallback?.canvas])if(layer&&!layer.hidden&&layer.width&&layer.height)g.drawImage(layer,x,y,grid.width*scale,grid.height*scale);
    return canvas.toDataURL('image/png');
  }
  return {camera,setMesh,draw,fit,zoom,holdFrame,capture,setLight(value){if(model){model.light=MoldLook.light(value);draw();}}};
};
