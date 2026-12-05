// Offline cloth viewport. The depth buffer also supplies exact picking coordinates on curved cloth.
window.FervorGarmentRender = (() => {
  const profiles={jersey:[.065,.24,.65],pile:[.29,.12,2.9],canvas:[.2,.22,1.6],linen:[.11,.30,.94],fleece:[.13,.15,1.8],terry:[.17,.21,1.5],twill:[.16,.27,1.2],denim:[.23,.21,1.45],nylon:[.065,.54,.85]};
  const lights={studio:[-.53,.78,.62],daylight:[.42,.88,.5],raking:[-.94,.30,.41]};
  const unit=(x,y,z)=>{const scale=1/(Math.hypot(x,y,z)||1);return [x*scale,y*scale,z*scale];};
  const clamp=(x,a,b)=>Math.max(a,Math.min(b,x));
  const tileSize=128, tiles=new Map(),meshCache=new Map();
  function clothTile(kind){
    if(tiles.has(kind))return tiles.get(kind);
    const tile=new Float32Array(tileSize**2),t=Math.PI*2/8;
    if(window.FervorTextile){
      const swatch=window.FervorTextile.map(kind), stride=swatch.size/tileSize;
      // Box-filter the same yarn swatch as the GPU before sampling the CPU viewport.
      for(let y=0;y<tileSize;y++)for(let x=0;x<tileSize;x++){
        let value=0;
        for(let j=0;j<stride;j++)for(let i=0;i<stride;i++){
          const k=4*((y*stride+j)*swatch.size+x*stride+i);
          value+=(swatch.color[k]-222)/22+(swatch.normal[k+1]-128)/130;
        }
        tile[y*tileSize+x]=value/(stride*stride);
      }
      tiles.set(kind,tile);return tile;
    }
    let seed=1833;
    for(let y=0;y<tileSize;y++)for(let x=0;x<tileSize;x++){
      seed=(Math.imul(seed,1664525)+1013904223)>>>0;
      const grain=seed/4294967296-.5, warp=Math.cos(t*x),weft=Math.cos(t*y);
      const yarn=kind==='twill'||kind==='denim'?.62*Math.cos(t*(x+y))+.23*warp:
        kind==='terry'?.48*Math.cos(t*x+.95*Math.sin(t*y))+.30*weft:
        kind==='nylon'?.5*warp*weft:.20*Math.cos(t*x+.8*Math.cos(t*y))+.12*weft;
      tile[y*128+x]=yarn+grain*(kind==='fleece'?1.4:.6);
    }tiles.set(kind,tile);return tile;
  }
  // Orthographic shadow maps stay attached to the pattern while the camera orbits.
  function shadowMap(mesh,dir){
    const v=mesh.vertices,ii=mesh.indices,n=v.length/11,S=288;
    const a=unit(dir[2],0,-dir[0]),b=[dir[1]*a[2],dir[2]*a[0]-dir[0]*a[2],-dir[1]*a[0]];
    const x=new Float32Array(n),y=new Float32Array(n),z=new Float32Array(n);
    let x0=Infinity,x1=-Infinity,y0=Infinity,y1=-Infinity;
    for(let i=0,k=0;i<n;i++,k+=11){
      const X=v[k],Y=v[k+1],Z=v[k+2];x[i]=a[0]*X+a[2]*Z;y[i]=b[0]*X+b[1]*Y+b[2]*Z;z[i]=dir[0]*X+dir[1]*Y+dir[2]*Z;
      x0=Math.min(x0,x[i]);x1=Math.max(x1,x[i]);y0=Math.min(y0,y[i]);y1=Math.max(y1,y[i]);
    }
    const s=(S-4)/Math.max(x1-x0,y1-y0),depth=new Float32Array(S*S).fill(-1e6);
    for(let i=0;i<n;i++){x[i]=(x[i]-x0)*s+1;y[i]=(y[i]-y0)*s+1;}
    for(let i=0;i<ii.length;i+=3){
      const A=ii[i],B=ii[i+1],C=ii[i+2],ax=x[A],ay=y[A],bx=x[B]-ax,by=y[B]-ay,cx=x[C]-ax,cy=y[C]-ay;
      const det=bx*cy-by*cx;if(Math.abs(det)<.0001)continue;
      const inv=1/det,dz1=z[B]-z[A],dz2=z[C]-z[A];
      for(let j=Math.ceil(Math.min(ay,y[B],y[C]));j<=Math.floor(Math.max(ay,y[B],y[C]));j++){
        for(let k=Math.ceil(Math.min(ax,x[B],x[C]));k<=Math.floor(Math.max(ax,x[B],x[C]));k++){
          const u=((k-ax)*cy-(j-ay)*cx)*inv,w=(bx*(j-ay)-by*(k-ax))*inv;
          if(u>=0&&w>=0&&u+w<=1){const p=j*S+k;depth[p]=Math.max(depth[p],z[A]+dz1*u+dz2*w);}
        }
      }
    }
    const shade=new Float32Array(n),bias=mesh.cap?1.45:5;
    for(let i=0;i<n;i++){
      const X=Math.round(x[i]),Y=Math.round(y[i]);let lit=0;
      for(let j=-1;j<=1;j++)for(let k=-1;k<=1;k++){const delta=depth[(Y+j)*S+X+k]-z[i];lit+=1-clamp((delta-bias)/(bias*2.8),0,1);}
      shade[i]=lit/9;
    }return shade;
  }
  function model(kind,size,custom){
    const key=kind+' '+size+(custom?custom.id+':'+custom.revision:'');
    if(!meshCache.has(key)){
      const mesh=window.FervorGarmentShapes.make(kind,size,custom);
      mesh.sky=shadowMap(mesh,unit(.16,1,.19));mesh.shadows=new Map();
      if(meshCache.size>=4)meshCache.delete(meshCache.keys().next().value);
      meshCache.set(key,mesh);
    }return meshCache.get(key);
  }
  const wrap=(x,period)=>x-period*Math.floor(x/period+.5);
  function sampleAt(placement,x,y,circumference){
    return [wrap(x-(placement.side==='back'?circumference/2:0)-placement.x,circumference),y-placement.y];
  }
  function create(){
    const base=document.createElement('canvas'),out=document.createElement('canvas');
    const baseCtx=base.getContext('2d'),outCtx=out.getContext('2d');
    let signature='',pixels,composite,clothX,clothY,zoneAt,lightsAt,depthBuffer,bodyIndex=[],mesh,lastW,lastH;
    let work,projection,poseDrag,poseCamera;const sceneCache={};
    function draw(width,height,state,cam,decals,fast,dark,motion){
      mesh=window.FervorGarmentScene?.cpu?window.FervorGarmentScene.cpu(state,sceneCache):model(state.kind,state.size,state.kind==='custom'?state.customGarment:null);
      const ratio=Math.min(1,Math.sqrt((fast||motion?660000:2900000)/(width*height)));
      const W=Math.max(1,Math.round(width*ratio)),H=Math.max(1,Math.round(height*ratio));
      if(state.backdrop==='paper')dark=false;
      const sig=[W,H,state.backdrop,state.kind,state.customGarment?.revision,state.size,state.material,state.light,state.color,JSON.stringify([state.pose,state.mannequin,state.bodyHeight,state.bodyBuild,state.showMannequin,state.bottoms,state.handGesture,state.poseEdit]),cam.yaw,cam.pitch,cam.zoom,cam.panX,cam.panY,dark,state.grid,...(motion?.anchor||[]),...(motion?.offset||[]),...(motion?.sway?.flat()||[])].join('/');
      if(sig!==signature){
        signature=sig;
        if(W!==lastW||H!==lastH){
          base.width=out.width=W;base.height=out.height=H;lastW=W;lastH=H;
          pixels=baseCtx.createImageData(W,H);composite=outCtx.createImageData(W,H);
          depthBuffer=new Float32Array(W*H);clothX=new Float32Array(W*H);clothY=new Float32Array(W*H);zoneAt=new Uint8Array(W*H);lightsAt=new Float32Array(W*H);
        }
        const bg=baseCtx.createRadialGradient(W*.46,H*.36,0,W*.48,H*.54,Math.max(W,H)*.72);
        bg.addColorStop(0,dark?'#383633':'#f7f5ef');bg.addColorStop(1,dark?'#201f1e':'#dddcd6');
        baseCtx.fillStyle=bg;baseCtx.fillRect(0,0,W,H);
        const scale=Math.min(W/(mesh.span*1.03),H/(mesh.vertical*1.11))*cam.zoom;
        const ox=W*(.5+cam.panX),oy=H*(.49+cam.panY);
        baseCtx.save();
        const shadowY=oy+mesh.center[1]*scale*Math.cos(cam.pitch)+H*.044;
        baseCtx.translate(ox,shadowY);baseCtx.scale(mesh.span*scale*.39,Math.max(3,H*.034*Math.min(cam.zoom,2)));
        const shadow=baseCtx.createRadialGradient(0,0,0,0,0,1);
        shadow.addColorStop(0,dark?'rgba(0,0,0,.48)':'rgba(47,40,33,.21)');shadow.addColorStop(.5,'rgba(30,27,24,.08)');shadow.addColorStop(1,'rgba(30,27,24,0)');
        baseCtx.fillStyle=shadow;baseCtx.fillRect(-1,-1,2,2);baseCtx.restore();
        pixels=baseCtx.getImageData(0,0,W,H);const rgba=pixels.data;
        depthBuffer.fill(-1e7);clothX.fill(NaN);bodyIndex.length=0;
        if(motion&&work?.length!==mesh.vertices.length)work=new Float32Array(mesh.vertices.length);
        const m=motion?(mesh.cloth?(work.set(mesh.vertices),window.FervorGarmentDrape.deform(mesh.cloth,motion,work.subarray(0,mesh.cloth.vertices.length)),work):window.FervorGarmentDrape.deform(mesh,motion,work)):mesh.vertices,ix=mesh.indices,n=m.length/11;
        const px=new Float32Array(n),py=new Float32Array(n),pz=new Float32Array(n),shade=new Float32Array(n);
        const cy=Math.cos(cam.yaw),sy=Math.sin(cam.yaw),cp=Math.cos(cam.pitch),sp=Math.sin(cam.pitch);
        projection={ox,oy,scale,cy,sy,cp,sp};
        if(mesh.rig&&window.FervorPoseMath){const T=window.FervorThree;poseCamera||=new T.OrthographicCamera();poseCamera.left=-ox/scale;poseCamera.right=(W-ox)/scale;poseCamera.top=oy/scale;poseCamera.bottom=-(H-oy)/scale;poseCamera.near=.1;poseCamera.far=20000;const eye=new T.Vector3(sy*cp,sp,cy*cp),target=new T.Vector3(...mesh.center);poseCamera.position.copy(target).addScaledVector(eye,10000);poseCamera.lookAt(target);poseCamera.updateProjectionMatrix();poseCamera.updateMatrixWorld();if(poseDrag?.rig!==mesh.rig){poseDrag={rig:mesh.rig,drag:window.FervorPoseMath.createDrag(T,mesh.rig,poseCamera,()=>[W,H])};}}

        if(sp>.012){
          const ground=(mesh.floorY??-38)-mesh.center[1],step=mesh.cap?20:100,far=mesh.span*3;
          const paper=dark?[66,70,65]:[206,206,196],line=dark?[130,139,126]:[135,143,128];
          for(let j=0;j<H;j++){
            const f=(cp*ground-(oy-(j+.5))/scale)/sp,depth=clamp(1-Math.abs(f)/far,0,1);
            if(!depth)continue;
            for(let i=0;i<W;i++){
              const a=(i+.5-ox)/scale,x=cy*a+sy*f,z=-sy*a+cy*f,blend=depth*clamp((far-Math.abs(a))/mesh.span,0,1);
              const dist=(n,k)=>Math.abs(n-k*Math.round(n/k));
              const gx=dist(x,step)/Math.max(.01,Math.hypot(cy,sy/sp)/scale),gz=dist(z,step)/Math.max(.01,Math.hypot(sy,cy/sp)/scale);
              const grid=state.grid===false?0:.54*clamp(1.05-Math.min(gx,gz),0,1)*depth;
              const shade=1-.31*Math.exp(-((x-mesh.span*.04)**2/(mesh.span*.24)**2+(z+mesh.span*.045)**2/(mesh.span*.12)**2));
              const k=(j*W+i)*4;
              for(let c=0;c<3;c++)rgba[k+c]=(1-blend)*rgba[k+c]+blend*shade*(paper[c]*(1-grid)+line[c]*grid);
            }
          }
        }
        const eye=[sy*cp,sp,cy*cp],light=unit(...lights[state.light]),half=unit(eye[0]+light[0],eye[1]+light[1],eye[2]+light[2]);
        if(!mesh.shadows.has(state.light))mesh.shadows.set(state.light,shadowMap(mesh,light));
        const shadowMapNow=mesh.shadows.get(state.light),profile=profiles[state.material]||profiles.jersey,tile=clothTile(state.material);
        const color=[1,3,5].map(i=>parseInt(state.color.slice(i,i+2),16));
        for(let i=0,k=0;i<n;i++,k+=11){
          const x=m[k]-mesh.center[0],y=m[k+1]-mesh.center[1],z=m[k+2]-mesh.center[2],f=sy*x+cy*z;
          px[i]=ox+scale*(cy*x-sy*z);py[i]=oy-scale*(cp*y-sp*f);pz[i]=cp*f+sp*y;
          let nx=m[k+3],ny=m[k+4],nz=m[k+5],facing=nx*eye[0]+ny*eye[1]+nz*eye[2];
          if(facing<0){nx=-nx;ny=-ny;nz=-nz;facing=-facing;}
          const key=Math.max(0,nx*light[0]+ny*light[1]+nz*light[2]),rim=Math.max(0,nx*.68+ny*.46-nz*.56);
          const shine=Math.max(0,nx*half[0]+ny*half[1]+nz*half[2]);
          shade[i]=(.55+.10*ny+.47*key*(.39+.61*shadowMapNow[i])+.09*rim)*(.79+.21*mesh.sky[i])
            +profile[1]*(Math.pow(shine,state.material==='nylon'?29:15)*.37+.11*(1-facing)**3);
        }
        if(mesh.visibility)for(let i=0;i<n;i++)shade[i]*=.28+.72*mesh.visibility[i]/255;
        const tint=[1,1,.94,.91,.43,.56,1.05,.72,1,1,1,1,.69,1,1,1];
        for(let i=0;i<ix.length;i+=3){
          const A=ix[i],B=ix[i+1],C=ix[i+2],ax=px[A],ay=py[A],bx=px[B]-ax,by=py[B]-ay,cx=px[C]-ax,cy2=py[C]-ay;
          const det=bx*cy2-by*cx;if(Math.abs(det)<.0005)continue;
          const xmin=Math.max(0,Math.ceil(Math.min(ax,px[B],px[C])-.5)),xmax=Math.min(W-1,Math.floor(Math.max(ax,px[B],px[C])-.5));
          const ymin=Math.max(0,Math.ceil(Math.min(ay,py[B],py[C])-.5)),ymax=Math.min(H-1,Math.floor(Math.max(ay,py[B],py[C])-.5));
          const inv=1/det,aa=A*11,bb=B*11,cc=C*11,zone=m[aa+10],d1=pz[B]-pz[A],d2=pz[C]-pz[A],s1=shade[B]-shade[A],s2=shade[C]-shade[A];
          const tu=m[aa+8],tv=m[aa+9],uu=m[bb+8]-tu,uv=m[cc+8]-tu,vu=m[bb+9]-tv,vv=m[cc+9]-tv;
          const broad=Math.min(.95,.32+Math.max(0,scale*profile[2]-1)/4.2),texel=window.FervorTextile?128/22:8/profile[2];
          for(let y=ymin;y<=ymax;y++){
            let u=((xmin+.5-ax)*cy2-(y+.5-ay)*cx)*inv,v=(bx*(y+.5-ay)-by*(xmin+.5-ax))*inv;
            for(let x=xmin,p=y*W+x;x<=xmax;x++,p++,u+=cy2*inv,v-=by*inv){
              if(u<-.00001||v<-.00001||u+v>1.00001)continue;
              const z=pz[A]+u*d1+v*d2;if(z<depthBuffer[p])continue;depthBuffer[p]=z;
              const tx=tu+u*uu+v*uv,ty=tv+u*vu+v*vv;
              const fiber=tile[((Math.floor(ty*texel)&127)<<7)+(Math.floor(tx*texel)&127)];
              const rib=zone===2?1+Math.cos(tx*1.56)*.065*Math.min(1,scale*1.4):1;
              const light=shade[A]+s1*u+s2*v, k=light*tint[zone]*rib*(zone>=13?1:1+profile[0]*broad*fiber);
              const pos=p*4, sheen=state.material==='nylon'?Math.max(0,k-.91)*30:0;
              const pigment=zone===13?[232,229,222]:zone===14?[77,79,81]:zone===15?[215,164,88]:color;rgba[pos]=pigment[0]*k+sheen;rgba[pos+1]=pigment[1]*k+sheen;rgba[pos+2]=pigment[2]*k+sheen;
              if(zone===1||zone>=8&&zone<=12){
                zoneAt[p]=zone;
                clothX[p]=m[aa+6]+u*(m[bb+6]-m[aa+6])+v*(m[cc+6]-m[aa+6]);
                clothY[p]=m[aa+7]+u*(m[bb+7]-m[aa+7])+v*(m[cc+7]-m[aa+7]);lightsAt[p]=light;
              }else clothX[p]=NaN;
            }
          }
        }
        for(let p=0;p<W*H;p++)if(Number.isFinite(clothX[p]))bodyIndex.push(p);
      }
      composite.data.set(pixels.data);const dst=composite.data;
      for(const d of decals){
        if(!d.image)continue;
        const zone=d.zone||1,period=mesh.periods[zone];if(!period)continue;
        const {data,width:iw,height:ih}=d.image,dx=d.x+(d.side==='back'?period/2:0),ux=iw/d.width,vy=ih/d.height;
        const chart=zone===1&&mesh.chart?mesh.chart.placement(dx,d.y):null,mm=[0,0];
        for(let j=0;j<bodyIndex.length;j++){
          const p=bodyIndex[j];if(zoneAt[p]!==zone)continue;
          if(chart)chart.at(clothX[p],clothY[p],mm);
          const x=(chart?mm[0]:wrap(clothX[p]-dx,period))*ux+iw*.5,y=(chart?mm[1]:clothY[p]-d.y)*vy+ih*.5;
          if(x<0||y<0||x>=iw||y>=ih)continue;
          const si=((y|0)*iw+(x|0))*4,alpha=data[si+3]/255;if(!alpha)continue;
          const i=p*4,light=Math.min(1.15,.27+.79*lightsAt[p]);
          for(let k=0;k<3;k++)dst[i+k]=dst[i+k]*(1-alpha)+data[si+k]*light*alpha;
        }
      }outCtx.putImageData(composite,0,0);
      if(state.poseEdit&&mesh.rig?.group.visible&&poseCamera){outCtx.save();outCtx.fillStyle='#f9ead5';outCtx.strokeStyle='#49351f';outCtx.lineWidth=Math.max(1.5,W/700);const T=window.FervorThree;for(const [key,joint]of Object.entries(mesh.rig.joints)){if(key.endsWith('Arm'))continue;const point=joint.getWorldPosition(new T.Vector3()).project(poseCamera);outCtx.beginPath();outCtx.arc((point.x+1)*W/2,(1-point.y)*H/2,Math.max(5,Math.min(W,H)*.007),0,Math.PI*2);outCtx.fill();outCtx.stroke();}outCtx.restore();}
      return out;
    }
    function pick(u,v){
      if(!mesh)return null;const x=Math.floor(u*lastW),y=Math.floor(v*lastH);
      if(x<0||y<0||x>=lastW||y>=lastH)return null;
      const p=y*lastW+x;if(depthBuffer[p]<-1e6)return null;
      const {scale,ox,oy,cy,sy,cp,sp}=projection,a=(x+.5-ox)/scale,b=(oy-y-.5)/scale,d=depthBuffer[p],f=cp*d-sp*b;
      const world=[mesh.center[0]+cy*a+sy*f,mesh.center[1]+cp*b+sp*d,mesh.center[2]-sy*a+cy*f];
      const zone=Number.isFinite(clothX[p])?zoneAt[p]:0;
      return {x:clothX[p],y:clothY[p],zone,chart:zone===1?mesh.chart:null,period:mesh.periods[zone],world,normal:[sy*cp,sp,cy*cp]};
    }
    return {draw,pick,beginPoseDrag:(u,v,state)=>poseDrag?.drag.begin(u,v,state),dragPose:(u,v)=>poseDrag?.drag.move(u,v),endPoseDrag:()=>poseDrag?.drag.end()};
  }
  return {create,model,sampleAt,wrap,profiles,lights};
})();
