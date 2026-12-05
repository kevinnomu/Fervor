// A local spring on the cloth surface. Picking and embroidery share the deformed vertices.
window.FervorGarmentDrape=(()=>{
  const response={jersey:[1.16,.85],pile:[.72,1.12],canvas:[.45,1.15],linen:[1.18,.85],fleece:[.86,.94],terry:[1,.88],denim:[.48,1.1],twill:[.62,1],nylon:[1.24,.74]};
  function create(){
    let anchor=null,target=[0,0,0],value=[0,0,0],speed=[0,0,0],held=false,last=null;
    function press(p){anchor=p.slice();target=[0,0,0];value=[0,0,0];speed=[0,0,0];held=true;last=null;}
    function pull(v){if(!held)return;const limit=57/Math.max(57,Math.hypot(...v));target=v.map(x=>x*limit);}
    function release(){target=[0,0,0];held=false;}
    function tick(time,kind,material){
      if(!anchor)return null;
      const dt=Math.min(1/24,Math.max(.001,(time-(last??time-16))/1000));last=time;
      const [give,damping]=response[material]||response.fleece,hat=kind==='hat';
      for(let i=0;i<3;i++){
        speed[i]+=((target[i]*give*(hat?.34:1)-value[i])*120-speed[i]*17*damping)*dt;
        value[i]+=speed[i]*dt;
      }
      if(!held&&Math.hypot(...value)<.085&&Math.hypot(...speed)<.9){anchor=null;last=null;return null;}
      return {anchor,offset:value.slice(),radius:hat?32:91,held};
    }
    return {press,pull,release,tick,get held(){return held;},get active(){return !!anchor;}};
  }
  // Two damped modes model the prompt response of bound edges and the slower
  // swing of hanging fabric. Integrate by elapsed time, including between input events.
  function createSway(){
    const modes=[{frequency:8.8,decay:4.8},{frequency:5.9,decay:2.85}];
    let time=null,active=false;
    function reset(){
      for(const m of modes){m.pos=[0,0,0];m.vel=[0,0,0];}
      time=null;active=false;
    }
    function advance(now){
      if(time===null){time=now;return;}
      const dt=Math.max(0,(now-time)/1000);time=now;
      if(dt>3){reset();time=now;return;}
      for(const m of modes){
        const f=m.frequency,d=m.decay,e=Math.exp(-d*dt),c=Math.cos(f*dt),s=Math.sin(f*dt);
        for(let i=0;i<3;i++){
          const p=m.pos[i],v=m.vel[i];
          m.pos[i]=e*(p*c+(v+d*p)*s/f);
          m.vel[i]=e*(v*c-(d*v+(f*f+d*d)*p)*s/f);
        }
      }
    }
    function drive(twist,x,z,now,material){
      if(!(twist||x||z))return;
      advance(now);
      const [give,damping]=response[material]||response.fleece;
      for(const [k,m] of modes.entries()){
        const softness=Math.max(0,give-.65);
        m.frequency=(k?5.9:8.8)/(1+.38*softness);
        m.decay=(k?2.85:4.8)*damping/(1+.20*softness);
        const inputs=[twist,x,z],limit=[.26,56,56];
        for(let i=0;i<3;i++)m.pos[i]=Math.max(-limit[i],Math.min(limit[i],m.pos[i]+inputs[i]*give));
      }
      active=true;
    }
    function tick(now){
      if(!active)return null;
      advance(now);
      if(modes.every(m=>m.pos.every((p,i)=>Math.abs(p)*(i?1:160)<.085&&Math.abs(m.vel[i])*(i?1:160)<.75))){reset();return null;}
      return modes.map(m=>m.pos.slice());
    }
    reset();return {drive,tick,reset,get active(){return active;}};
  }
  const swayWeights=new WeakMap(), gripNormals=new WeakMap();
  function weights(mesh){
    if(swayWeights.has(mesh))return swayWeights.get(mesh);
    const src=mesh.vertices,values=new Float32Array(src.length/11*2),h=mesh.height;
    const saturate=t=>Math.max(0,Math.min(1,t));
    for(let i=0,k=0;i<src.length;i+=11,k+=2){
      const y=(src[i+1]-(mesh.hemY||0))/h,x=src[i]/h,z=src[i+2]/h;
      if(mesh.cap){
        // A structured crown retains its shape. The projecting bill flexes a little.
        values[k]=.04+.10*saturate(1-y);values[k+1]=.10*saturate((z-.53)*1.7);
      }else{
        const drop=saturate((.92-y)/.84),arm=saturate((Math.abs(x)-.32)/.26);
        const hood=saturate((y-.94)/.13)+saturate((-z-.135)/.09)*saturate((y-.71)/.16);
        const sleeveEnd=arm*arm*(1-.42*drop);
        values[k]=.22*drop+.22*arm*drop+.13*hood+.22*sleeveEnd;
        values[k+1]=drop*drop*(.84+.20*arm)+.26*Math.min(hood,1.3)+.45*sleeveEnd;
      }
    }
    swayWeights.set(mesh,values);return values;
  }
  function swing(mesh,out,modes){
    const src=mesh.vertices,w=weights(mesh),scale=mesh.height/685;
    const [fast,slow]=modes;
    for(let i=0,k=0;i<src.length;i+=11,k+=2){
      const a=w[k],b=w[k+1],ang=fast[0]*a+slow[0]*b,cs=Math.cos(ang),sn=Math.sin(ang);
      const dx=(fast[1]*a+slow[1]*b)*scale,dz=(fast[2]*a+slow[2]*b)*scale;
      const x=out[i],z=out[i+2],nx=out[i+3],nz=out[i+5];
      out[i]=cs*x+sn*z+dx;out[i+2]=cs*z-sn*x+dz;
      out[i+1]+=(dx*dx+dz*dz)/(2*mesh.height);
      out[i+3]=cs*nx+sn*nz;out[i+5]=cs*nz-sn*nx;
    }
  }
  function deform(mesh,motion,out){
    const src=mesh.vertices;
    if(!motion)return src;
    out.set(src);
    if(!motion.anchor){if(motion.sway)swing(mesh,out,motion.sway);return out;}
    const [ax,ay,az]=motion.anchor, [dx,dy,dz]=motion.offset,r=motion.radius,rr=r*r,amp=Math.min(r*.19,Math.hypot(dx,dy,dz)*.23);
    let grip=gripNormals.get(motion.anchor);
    if(!grip){
      let nearest=Infinity,index=0;
      for(let i=0;i<src.length;i+=11){
        const d=(src[i]-ax)**2+(src[i+1]-ay)**2+(src[i+2]-az)**2;
        if(d<nearest){nearest=d;index=i;}
      }
      grip=src.slice(index+3,index+6);gripNormals.set(motion.anchor,grip);
    }
    for(let i=0;i<src.length;i+=11){
      const x=src[i]-ax,y=src[i+1]-ay,z=src[i+2]-az,d2=x*x+y*y+z*z;
      if(d2>rr*9)continue;
      // Ribs and bindings move with their neighbouring cloth to keep seams closed.
      const w=Math.exp(-d2/rr),q=Math.sqrt(d2)/r,ring=Math.sin(q*8)*w*q;
      const nx=src[i+3],ny=src[i+4],nz=src[i+5],d=amp*ring;
      out[i]+=dx*w+grip[0]*d;out[i+1]+=dy*w+grip[1]*d;out[i+2]+=dz*w+grip[2]*d;
      const normalPull=dx*nx+dy*ny+dz*nz,grad=-2*w*normalPull/rr+
        (q>.001?(nx*grip[0]+ny*grip[1]+nz*grip[2])*amp*w*((1-2*q*q)*Math.sin(q*8)+8*q*Math.cos(q*8))/(q*rr):0);
      const a=nx-x*grad,b=ny-y*grad,c=nz-z*grad,inv=1/(Math.hypot(a,b,c)||1);
      out[i+3]=a*inv;out[i+4]=b*inv;out[i+5]=c*inv;
    }
    if(motion.sway)swing(mesh,out,motion.sway);
    return out;
  }
  return {create,createSway,deform};
})();
