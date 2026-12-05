window.MoldProcessView=(()=>{
 const clamp=(v,a,b)=>Math.max(a,Math.min(b,v));
 function relief(faces,size){
  const pitch=Math.max(size[0],size[1])/55||1,nx=clamp(Math.ceil(size[0]/pitch),2,56),ny=clamp(Math.ceil(size[1]/pitch),2,56);
  const dx=size[0]/nx||1,dy=size[1]/ny||1,left=-size[0]/2,front=-size[1]/2,heights=new Float32Array(nx*ny);
  for(const [a,b,c] of faces){
   const det=(b[1]-c[1])*(a[0]-c[0])+(c[0]-b[0])*(a[1]-c[1]);if(Math.abs(det)<1e-9)continue;
   const lo=(p,k,step)=>clamp(Math.ceil((Math.min(a[k],b[k],c[k])-p)/step-.5),0,k?ny-1:nx-1);
   const hi=(p,k,step)=>clamp(Math.floor((Math.max(a[k],b[k],c[k])-p)/step-.5),0,k?ny-1:nx-1);
   const x0=lo(left,0,dx),x1=hi(left,0,dx),y0=lo(front,1,dy),y1=hi(front,1,dy);
   for(let j=y0;j<=y1;j++)for(let i=x0;i<=x1;i++){
    const x=left+(i+.5)*dx,y=front+(j+.5)*dy,u=((b[1]-c[1])*(x-c[0])+(c[0]-b[0])*(y-c[1]))/det,v=((c[1]-a[1])*(x-c[0])+(a[0]-c[0])*(y-c[1]))/det,w=1-u-v;
    if(Math.min(u,v,w)>=-1e-7){const at=j*nx+i;heights[at]=Math.max(heights[at],u*a[2]+v*b[2]+w*c[2]);}
   }
  }
  function row(pass){const j=pass-1,y=front+(j+.5)*dy,moves=[];let last=null;
   for(let k=0;k<nx;k++){const i=j%2?nx-1-k:k,p=[left+(i+.5)*dx,y],z=heights[j*nx+i];if(last)moves.push({a:last.p,b:p,za:last.z,zb:z,kind:'cut'});last={p,z};}
   return {z:size[2],moves,loops:[]};}
  return {nx,ny,dx,dy,left,front,heights,row};
 }
 function create(canvas){
  const ctx=canvas.getContext('2d');if(!ctx)throw Error('No canvas drawing context.');
  let ref,size,d,grid,step,job,origin=[0,0],layer,pass=1,f=0,lookup,active=false,fitPart=false,cache=new Map();
  let yaw=-.47,pitch=.56,zoom=1,dx=0,dy=0,drag=null,ghost=true,buildKey='',builtImage=null;
  function orbit(x,y){yaw-=x*.008;pitch=clamp(pitch+y*.008,-1.28,1.52);draw();}
  function pan(x,y){dx-=x;dy-=y;draw();}
  function scale(k){zoom=clamp(zoom*k,.12,18);draw();}
  window.MoldGestures.bind(canvas,{orbit,pan,zoom:scale});
  canvas.addEventListener('pointerdown',e=>{if(![0,1,2].includes(e.button))return;e.stopPropagation();drag=[e.pointerId,e.clientX,e.clientY,e.shiftKey||e.button===2];canvas.setPointerCapture(e.pointerId);});
  canvas.addEventListener('pointermove',e=>{if(drag?.[0]!==e.pointerId)return;const x=e.clientX-drag[1],y=e.clientY-drag[2];drag[1]=e.clientX;drag[2]=e.clientY;drag[3]?pan(-x,-y):orbit(x,y);});
  for(const t of ['pointerup','pointercancel'])canvas.addEventListener(t,()=>{drag=null});canvas.oncontextmenu=e=>e.preventDefault();
  function setup(faces,dimensions,device,loaded,center,h,index,top){
   if(faces!==ref||d!==device||job!==loaded){layer=null;cache.clear();builtImage=null;buildKey='';dx=dy=0;zoom=1;}
   ref=faces;size=dimensions;d=device;step=h;job=loaded;origin=center||[d[1]/2,d[2]/2];lookup=index;grid=top;active=true;
  }
  function trace(z){const key=z.toFixed(5);if(!cache.has(key)){if(cache.size>70)cache.delete(cache.keys().next().value);cache.set(key,MoldSlice.section(lookup(z),z));}return cache.get(key);}
  function draw(){
   if(!active||!layer||canvas.hidden||!size)return;
   const w=canvas.clientWidth||800,h=canvas.clientHeight||500,dpr=Math.min(2,window.devicePixelRatio||1);
   if(canvas.width!==Math.round(w*dpr)||canvas.height!==Math.round(h*dpr)){canvas.width=Math.round(w*dpr);canvas.height=Math.round(h*dpr);}
   ctx.setTransform(dpr,0,0,dpr,0,0);ctx.fillStyle='#252926';ctx.fillRect(0,0,w,h);
   const k=d[4],sx=Math.max(1,fitPart?size[0]:Math.max(size[0],d[1])),sy=Math.max(1,fitPart?size[1]:Math.max(size[1],d[2])),sz=Math.max(1,size[2]);
   const cy=Math.cos(yaw),sn=Math.sin(yaw),cp=Math.cos(pitch),sp=Math.sin(pitch),view=Math.min(w/(sx*Math.abs(cy)+sy*Math.abs(sn)+9),h/((sy*Math.abs(cy)+sx*Math.abs(sn))*Math.abs(sp)+sz*cp+10))*.87*zoom;
   const map=([x,y,z=0])=>[w/2+dx+(x*cy+y*sn)*view,h/2+dy+((-x*sn+y*cy)*sp-(z-sz/2)*cp)*view];
   function path(pts,color,fill,width=1){if(!pts.length)return;ctx.beginPath();for(let i=0;i<pts.length;i++){const [a,b]=map(pts[i]);if(i)ctx.lineTo(a,b);else ctx.moveTo(a,b);}if(fill){ctx.closePath();ctx.fillStyle=fill;ctx.fill();}if(color){ctx.lineWidth=width;ctx.strokeStyle=color;ctx.stroke();}}
   const rect=(x,y,z,xx,yy)=>[[x,y,z],[xx,y,z],[xx,yy,z],[x,yy,z],[x,y,z]];
   path(rect(-d[1]/2,-d[2]/2,0,d[1]/2,d[2]/2),'#818778','#3b423b');
   const tick=10**Math.floor(Math.log10(Math.max(d[1],d[2])/12));for(let x=0;x<d[1]/2;x+=tick)for(const sign of x?[1,-1]:[1])path([[sign*x,-d[2]/2,0],[sign*x,d[2]/2,0]],'#51594f');
   for(let y=0;y<d[2]/2;y+=tick)for(const sign of y?[1,-1]:[1])path([[-d[1]/2,sign*y,0],[d[1]/2,sign*y,0]],'#51594f');
   const z=layer.z;
   function outlines(loops,level,color,width=1){for(const loop of loops){const stride=Math.max(1,Math.floor(loop.length/260));path(loop.filter((_,i)=>i%stride===0||i===loop.length-1).map(p=>[p[0],p[1],level]),color,null,width);}}
   if(ghost&&!job){ctx.globalAlpha=.28;for(let j=1;j<=7;j++){const level=size[2]*j/8;outlines(trace(level),level,'#c5cbbd');}ctx.globalAlpha=1;}
   function strokes(moves,progress,color,offset=[0,0],defaultZ=z){
    const n=progress*moves.length,stop=Math.min(moves.length,Math.ceil(n));let tip=null;
    for(let i=0;i<stop;i++){const m=moves[i],t=Math.min(1,n-i),a=[m.a[0]-offset[0],m.a[1]-offset[1],m.za??defaultZ],b=[m.b[0]-offset[0],m.b[1]-offset[1],m.zb??defaultZ];tip=a.map((v,k)=>v+(b[k]-v)*t);
     if(m.kind!=='travel')path([a,tip],color,null,1.7);}
    return tip;
   }
   let tip=null;
   if(k==='CNC'&&grid){
    const cells=[];for(let j=0;j<grid.ny;j++)for(let i=0;i<grid.nx;i++){
     const cut=j<pass-1||j===pass-1&&(j%2?grid.nx-1-i:i)<=f*(grid.nx-1);
     const hgt=cut?grid.heights[j*grid.nx+i]:sz,x=grid.left+i*grid.dx,y=grid.front+j*grid.dy;
     cells.push([(-x*sn+y*cy)*cp+hgt*sp,rect(x,y,hgt,x+grid.dx,y+grid.dy),cut?Math.round(91+73*hgt/sz):0]);
    }
    cells.sort((a,b)=>a[0]-b[0]);for(const [,pts,shade] of cells){const color=shade?'rgb('+[shade+41,shade+12,shade-17].join(',')+')':'#6e766e';path(pts,color,color,.5);}
    tip=strokes(layer.moves,f,'#e5bb83');
   }else if(job){
    for(let i=0;i<pass;i++)strokes(job[i].moves,i===pass-1?f:1,'#d69e77',origin,job[i].z);
    tip=strokes(layer.moves,f,'#ffca9b',origin);
   }else{
    const prev=Math.max(0,z-step),rows=Math.min(32,pass-1),paint=k==='MSLA'?'#b8acc8':k==='SLS'?'#b9b7a7':k==='Laser'?'#bc986d':'#cb916b';
    const key=[pass,step,w,h,dpr,yaw,pitch,zoom,dx,dy,ghost,fitPart].join('/');
    if(builtImage&&buildKey===key){ctx.putImageData(builtImage,0,0);}else{
    const cpuBands=[];
    for(let j=0;j<rows;j++){
     const bottom=prev*j/rows,top=prev*(j+1)/rows,h=(bottom+top)*.5;
     for(const loop of trace(h)){const stride=Math.max(1,Math.ceil(loop.length/180));
      for(let i=0;i<loop.length-1;i+=stride){const a=loop[i],b=loop[Math.min(loop.length-1,i+stride)],x=(a[0]+b[0])/2,y=(a[1]+b[1])/2;
       const nx=b[1]-a[1],ny=a[0]-b[0],sh=Math.min(1,Math.abs((nx*.65+ny*.76)/(Math.hypot(nx,ny)||1)));
       const rgb=(k==='MSLA'?[170,158,184]:k==='SLS'?[179,178,163]:k==='Laser'?[183,145,101]:[194,139,100]).map(v=>Math.round(v*(.62+.38*sh)));
       cpuBands.push([(-x*sn+y*cy)*cp+h*sp,[[...a,bottom],[...b,bottom],[...b,top],[...a,top]],'rgb('+rgb.join(',')+')']);
      }
     }
    }
    cpuBands.sort((a,b)=>a[0]-b[0]);for(const [,pts,color] of cpuBands)path(pts,color,color,.55);
    builtImage=ctx.getImageData(0,0,canvas.width,canvas.height);buildKey=key;}

    if(k==='MSLA'){
     ctx.fillStyle=f<.12?'#746f7b':f<.72?'#b8a5f4':'#968bb1';ctx.beginPath();
     for(const loop of layer.loops){loop.forEach((p,i)=>{const xy=map([...p,z]);i?ctx.lineTo(...xy):ctx.moveTo(...xy);});ctx.closePath();}ctx.fill('evenodd');
    }else if(k==='SLS'){
     path(rect(-d[1]/2,-d[2]/2,z,d[1]/2,d[2]/2),null,'#88877866');if(f<.2){const x=d[1]*(f/.2-.5);path([[x,-d[2]/2,z],[x,d[2]/2,z]],'#b8bdb3',null,5);}
     else tip=strokes(layer.moves,(f-.2)/.8,'#fff0aa');
    }else{
     outlines(layer.loops,z,'#8c8e82');tip=strokes(layer.moves,f,k==='Laser'?'#ffbf7a':'#f1bc91');
    }
   }
   if(tip){const pt=map(tip);ctx.beginPath();ctx.arc(...pt,3.3,0,2*Math.PI);ctx.fillStyle='#fff4b1';ctx.fill();
    if(k==='Laser'||k==='SLS')path([tip,[tip[0]+(k==='SLS'?7:0),tip[1],tip[2]+Math.max(4,sz*.2)]],k==='Laser'?'#ffba87':'#f7e4a8',null,1.5);
    if(k==='CNC'||k==='FDM')path([tip,[tip[0],tip[1],tip[2]+Math.max(4,sz*.14)]],k==='CNC'?'#aebbb8':'#c49a5b',null,5);
   }
  }
  new ResizeObserver(draw).observe(canvas);
  return {setup,update(l,n,t){layer=l;pass=n;f=t;draw();return l.moves[Math.min(l.moves.length-1,Math.floor(f*l.moves.length))]?.kind;},draw,fit(on){fitPart=on;zoom=1;dx=dy=0;draw();},guide(on){ghost=on;},hide(){active=false;}};
 }
 return {relief,create};
})();
