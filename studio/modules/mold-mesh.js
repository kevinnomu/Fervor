/* Mesh coordinates and STL exports use millimeters. Z is the build direction. */
{{FV:file:studio/mold/utensils.js}}
window.MoldMesh = (() => {
  const example = [20, 27, 32, 33, 31, 26, 17, 13, 13.5];
  const clamp = (v, lo, hi) => Math.min(hi, Math.max(lo, v));

  function profileKnots(profile, knots) {
    const uniform=profile.map((_,i)=>i/(profile.length-1));
    return Array.isArray(knots)&&knots.length===profile.length&&knots[0]===0&&knots.at(-1)===1&&knots.every((v,i)=>Number.isFinite(v)&&(!i||v>knots[i-1]+1e-6))?knots:uniform;
  }
  function radiusAt(profile, t, knots) {
    const k=profileKnots(profile,knots),u0=clamp(t,0,1);
    // Retain a circular meridian for the unmodified sphere preset. Dragging a node resumes spline interpolation.
    if(k.every((v,i)=>Math.abs(v-i/(k.length-1))<1e-9)&&profile.length===9 && profile[0]===0 && profile[8]===0 && profile[4]>0 &&
       profile.every((r,i)=>Math.abs(r-profile[4]*Math.sqrt(1-(i/4-1)**2))<1e-7)){
      const u=clamp(t,0,1);return 2*profile[4]*Math.sqrt(u*(1-u));
    }
    let i=0;while(i<k.length-2&&u0>k[i+1])i++;
    const span=k[i+1]-k[i],u=clamp((u0-k[i])/span,0,1);
    function slope(j) {
      if(j===0)return (profile[1]-profile[0])/(k[1]-k[0]);
      if(j===profile.length-1)return (profile[j]-profile[j-1])/(k[j]-k[j-1]);
      const h0=k[j]-k[j-1],h1=k[j+1]-k[j],a=(profile[j]-profile[j-1])/h0,b=(profile[j+1]-profile[j])/h1;
      if(a*b<=0)return 0;
      const w0=2*h1+h0,w1=h1+2*h0;return (w0+w1)/(w0/a+w1/b);
    }
    return (1+2*u)*(1-u)**2*profile[i] + u*(1-u)**2*slope(i)*span
         + u*u*(3-2*u)*profile[i+1] + u*u*(u-1)*slope(i+1)*span;
  }

  // Lip is an outer-wall feature: the inner bore and original wall remain intact.
  function lipDepth(p){return p.hollow!==false&&p.lipStyle&&p.lipStyle!=='none'?clamp(Number(p.lipHeight)||4,.2,Math.max(.2,p.height*.4)):0;}
  function lipOffset(p,z){
    const h=lipDepth(p);if(!h||z<=p.height-h)return 0;
    const t=clamp((z-p.height+h)/h,0,1)**(clamp(Number(p.lipBias)||100,50,200)/100),w=clamp(Number(p.lipWidth)||2,.2,20),ease=x=>x*x*(3-2*x);
    if(p.lipStyle==='chamfer')return w*t;
    if(p.lipStyle==='bell')return w*t*t*t;
    if(p.lipStyle==='double-bead')return w*Math.sin(2*Math.PI*t)**2;
    if(p.lipStyle==='ogee')return w*(t+.14*Math.sin(2*Math.PI*t));
    return w*(p.lipStyle==='rolled'?Math.sin(Math.PI*ease(t)*.82):p.lipStyle==='stepped'?ease(clamp(t*3,0,1)):p.lipStyle==='beaded'?Math.sin(Math.PI*ease(t)):ease(t));
  }
  function outerRadius(p,z){return radiusAt(p.profile,z/p.height,p.profileZ)+lipOffset(p,z);}
  function crossRadius(p,r,a,inner=false){
    if(r<=1e-9)return 0;
    const kind=p.crossSection||'circle',aspect=kind==='circle'||kind==='rounded-square'?1:clamp(Number(p.crossAspect)||1,.35,1),wall=inner?p.wall:0;
    const x=Math.max(.05,r-wall),y=Math.max(.05,r*aspect-wall),exponent=kind.startsWith('rounded-')?4:2;
    if(kind==='circle')return x;
    return 1/(Math.abs(Math.cos(a)/x)**exponent+Math.abs(Math.sin(a)/y)**exponent)**(1/exponent);
  }
  function vesselLevels(p,sections,top){const values=[0,top];for(const t of profileKnots(p.profile,p.profileZ)){const z=t*p.height;if(z>0&&z<top-1e-7)values.push(z);}for(let i=1;i<sections;i++){const z=p.height*i/sections;if(z<top-1e-7)values.push(z);}
    const h=lipDepth(p);if(h)for(let i=0;i<=24;i++){const z=p.height-h+h*i/24;if(z>0&&z<top-1e-7)values.push(z);}
    return [...new Set(values.map(z=>Math.round(z*1e7)/1e7))].sort((a,b)=>a-b);
  }
  // Higher resolution is shared by the editable profile and its STL output.
  // Limit segment counts to keep interactive modeling responsive.
  function vesselResolution(p,textured=false){
    const radius=Math.max(...p.profile),circumference=2*Math.PI*radius;
    const n=Math.max(192,Math.min(320,Math.ceil(circumference/1.1)));
    const sections=Math.max(96,Math.min(180,Math.ceil(p.height/0.85)));
    return {n:textured?Math.max(n,Math.min(320,Math.ceil(circumference*5/p.pitch))):n,
      sections:textured?Math.max(sections,Math.min(180,Math.ceil(p.height*5/p.pitch))):sections};
  }
  // Resolve the artwork's physical pixel pitch without generating an unbounded mesh.
  // The cap is per mark axis, not a global mesh size or a fixed physical detail scale.
  function reliefStep(w,h,mw,mh,spanW=w,spanH=h,maxSamples=220){
    return Math.max(.025,spanW/maxSamples,spanH/maxSamples,Math.min(.12,.65*w/Math.max(1,mw-1),.65*h/Math.max(1,mh-1)));
  }
  // STL triangles and independently tessellated relief patches have duplicate vertices.
  // Smooth their *normals* across coincident positions, never moving vertices or welding
  // manufacturing geometry. Keep edges whose normals differ by 45 degrees or more.
  function smoothNormals(positions,normals,stride=3,normalOffset=0){
    const count=positions.length/stride,out=new Float32Array(count*3),groups=new Map(),threshold=Math.SQRT1_2;
    for(let i=0;i<count;i++){
      const j=i*stride,key=[positions[j],positions[j+1],positions[j+2]].map(v=>Math.round(v*1e5)).join(',');
      const list=groups.get(key);if(list)list.push(i);else groups.set(key,[i]);
    }
    for(const group of groups.values())for(const i of group){
      const j=i*stride+normalOffset,a=normals[j],b=normals[j+1],c=normals[j+2];
      let x=0,y=0,z=0;
      for(const k of group){const l=k*stride+normalOffset,u=normals[l],v=normals[l+1],w=normals[l+2];
        if(a*u+b*v+c*w>=threshold){x+=u;y+=v;z+=w;}}
      const length=Math.hypot(x,y,z);out.set(length>1e-9?[x/length,y/length,z/length]:[a,b,c],i*3);
    }
    return out;
  }
  function smoothGeometry(g){
    const p=g.attributes.position,n=g.attributes.normal;
    // Very large external meshes retain their source normals to bound memory use.
    if(!p||!n||p.itemSize!==3||n.itemSize!==3||p.count>1200000||p.isInterleavedBufferAttribute||n.isInterleavedBufferAttribute)return g;
    n.array.set(smoothNormals(p.array,n.array));n.needsUpdate=true;g.userData.fervorCreaseNormals=1;return g;
  }
  // Preserve the inherited surface normal, transporting it by only the change
  // in normal due to deformation on the same subdivided topology.
  function reliefNormals(g,rest,inherited){
    const before=g.clone();try{
      before.attributes.position.array.set(rest);before.computeVertexNormals();smoothGeometry(before);
      const a=before.attributes.normal.array,b=g.attributes.normal.array;
      for(let j=0;j<b.length;j+=3){
        let x=inherited[j],y=inherited[j+1],z=inherited[j+2],len=Math.hypot(x,y,z);
        if(len<1e-9)continue;x/=len;y/=len;z/=len;
        const ax=a[j],ay=a[j+1],az=a[j+2],bx=b[j],by=b[j+1],bz=b[j+2];
        const d=ax*bx+ay*by+az*bz;if(d<-.999)continue;
        const kx=ay*bz-az*by,ky=az*bx-ax*bz,kz=ax*by-ay*bx;
        const ux=ky*z-kz*y,uy=kz*x-kx*z,uz=kx*y-ky*x,v=1/(1+d);
        const rx=x+ux+(ky*uz-kz*uy)*v,ry=y+uy+(kz*ux-kx*uz)*v,rz=z+uz+(kx*uy-ky*ux)*v;
        len=Math.hypot(rx,ry,rz)||1;b[j]=rx/len;b[j+1]=ry/len;b[j+2]=rz/len;
      }g.attributes.normal.needsUpdate=true;return g;
    }finally{before.dispose();}
  }
  // On unchanged regions of a plain vessel use exact profile normals, not the
  // irregular tessellation around a mark. Do not flatten genuine relief or caps.
  function vesselBackgroundNormals(p,faces,out=new Float32Array(faces.length*9),stride=3,offset=0){
    if(p.mode!=='vessel'||(p.crossSection&&p.crossSection!=='circle')||!p.marks?.length||p.clay?.length||window.MoldForms?.active(p)||window.MoldBuilderDetails?.active(p))return out;
    const inner=z=>radiusAt(p.profile,z/p.height,p.profileZ)-p.wall,outer=z=>outerRadius(p,z),cache=new Map();
    const values=z=>{if(!cache.has(z)){
      const dz=Math.max(.001,p.height*.0001),lo=Math.max(0,z-dz),hi=Math.min(p.height,z+dz),span=hi-lo||1;
      cache.set(z,[outer(z),inner(z),(outer(hi)-outer(lo))/span,(inner(hi)-inner(lo))/span]);
    }return cache.get(z);};
    for(let i=0;i<faces.length;i++){
      const f=faces[i],n=normal(f);if(Math.abs(n[2])>.99999)continue;
      const side=(f[0][0]+f[1][0]+f[2][0])*n[0]+(f[0][1]+f[1][1]+f[2][1])*n[1]>=0?0:1;
      if(side===1&&p.hollow===false)continue;
      const v=f.map(([x,y,z])=>({x,y,r:Math.hypot(x,y),base:values(z)}));
      if(v.some(q=>q.r<1e-7||Math.abs(q.r-q.base[side])>2e-5))continue;
      const sign=side?-1:1;
      v.forEach((q,j)=>{const slope=q.base[2+side],len=Math.hypot(1,slope),idx=(i*3+j)*stride+offset;
        out[idx]=sign*q.x/q.r/len;out[idx+1]=sign*q.y/q.r/len;out[idx+2]=-sign*slope/len;});
    }return out;
  }
  function applyBuilderNormals(root,normals){
    if(!normals)return;root.traverse(o=>{const n=o.geometry?.attributes?.normal;
      if(!o.isMesh||!n||n.count*3!==normals.length)return;
      for(let i=0;i<normals.length;i+=3)if(normals[i]||normals[i+1]||normals[i+2])n.setXYZ(i/3,normals[i],normals[i+2],-normals[i+1]);
      n.needsUpdate=true;
    });
  }
  function vessel(p, limit = p.height, previewResolution = null) {
    if(FervorUtensils.has(p))return FervorUtensils.build(p,limit);
    if(p.marks?.length||p.bands?.length||p.clay?.length)return MoldWrapped(p,limit);
    const zTop = Math.min(limit, p.height), faces = [];
    if (zTop <= 0) return faces;
    const outer = z => outerRadius(p,z), inner=z=>radiusAt(p.profile,z/p.height,p.profileZ)-p.wall;
    const textured=window.MoldForms?.active(p);
    const {n,sections}=previewResolution || vesselResolution(p,textured);
    const circumference=2*Math.PI*Math.max(...p.profile);
    const levels = vesselLevels(p,sections,zTop);
    const radial = levels.map(z => [outer(z), z]);
    if (p.hollow!==false && zTop > p.base + 1e-7) {
      radial.push(...levels.filter(z => z > p.base + 1e-7).reverse().map(z => [inner(z), z]));
      radial.push([inner(p.base), p.base]);
    }
    const rings = radial.map(([r,z],index) => r<=1e-9?[[0,0,z]]:Array.from({length:n}, (_,i) => {
      const a = i*2*Math.PI/n;
      const taper=Math.min(1,z/2,(p.height-z)/2);
      const bump=textured&&index<levels.length?MoldForms.reliefAt(p,circumference*i/n,z,circumference)*taper:0;
      const rad=crossRadius(p,index<levels.length?r:r+p.wall,a,index>=levels.length)+bump;return [rad*Math.cos(a),rad*Math.sin(a),z];
    }));
    function cap(ring, top) {
      if(ring.length===1)return;
      const center = [0,0,ring[0][2]];
      for(let j=0;j<n;j++) {
        const a=ring[j], b=ring[(j+1)%n];
        faces.push(top ? [center,a,b] : [center,b,a]);
      }
    }
    cap(rings[0], false);
    for(let i=1;i<rings.length;i++) for(let j=0;j<n;j++) {
      const k=(j+1)%n,lower=rings[i-1],upper=rings[i];
      if(lower.length===1)faces.push([lower[0],upper[k],upper[j]]);
      else if(upper.length===1)faces.push([lower[j],lower[k],upper[0]]);
      else faces.push([lower[j],lower[k],upper[k]],[lower[j],upper[k],upper[j]]);
    }
    cap(rings[rings.length-1], true);
    return faces;
  }

  // Triangulate the threshold contour of a padded image. The end faces share
  // the exact side-wall vertices, including the walls of enclosed counters.
  function outline(mask, width, height) {
    if(height<=0) return [];
    const rows=mask.length, cols=mask[0].length, scale=width/cols, faces=[];
    const on=(x,y)=> x>=0 && y>=0 && x<cols && y<rows && mask[y][x]==='1';
    const vertex=(x,y)=>[(x-(cols-1)/2)*scale,((rows-1)/2-y)*scale];
    const mid=(a,b)=>[(a[0]+b[0])/2,(a[1]+b[1])/2];
    const addZ=(a,z)=>[a[0],a[1],z];
    function tile(v,inside) {
      const poly=[];
      for(let i=0;i<3;i++){
        const j=(i+1)%3;
        if(inside[i]) poly.push([v[i],false]);
        if(inside[i]!==inside[j]) poly.push([mid(v[i],v[j]),true]);
      }
      for(let i=1;i+1<poly.length;i++) {
        const tri=[poly[0][0],poly[i][0],poly[i+1][0]];
        faces.push(tri.map(v=>addZ(v,height)),tri.slice().reverse().map(v=>addZ(v,0)));
      }
      for(let i=0;i<poly.length;i++){
        const [a,cutA]=poly[i], [b,cutB]=poly[(i+1)%poly.length];
        if(cutA && cutB) faces.push([addZ(a,0),addZ(b,0),addZ(b,height)],[addZ(a,0),addZ(b,height),addZ(a,height)]);
      }
    }
    for(let y=-1;y<rows;y++) for(let x=-1;x<cols;x++){
      const indices=[[x,y],[x,y+1],[x+1,y+1],[x+1,y]], bits=indices.map(([a,b])=>on(a,b));
      if(!bits.some(Boolean)) continue;
      const v=indices.map(([a,b])=>vertex(a,b));
      for(const ids of [[0,1,2],[0,2,3]]) tile(ids.map(i=>v[i]),ids.map(i=>bits[i]));
    }
    return faces;
  }

  function trace(data, w, h, threshold) {
    let l=w,r=-1,t=h,b=-1;
    const rows=Array.from({length:h},(_,y)=>Array.from({length:w},(_,x)=>{
      const i=(y*w+x)*4, a=data[i+3]/255;
      const dark=(.2126*data[i]+.7152*data[i+1]+.0722*data[i+2])*a+255*(1-a)<threshold;
      if(dark){l=Math.min(l,x);r=Math.max(r,x);t=Math.min(t,y);b=Math.max(b,y);}
      return dark?'1':'0';
    }).join(''));
    if(r<l || b<t) throw Error('No outline found. Use a dark drawing on a light or transparent background.');
    return rows.slice(t,b+1).map(row=>row.slice(l,r+1));
  }

  function profileFrom(mask, width) {
    const rows = mask.map(row => {
      const l=row.indexOf('1'),r=row.lastIndexOf('1');
      return l<0 ? null : (r-l+1)*width/(2*row.length);
    });
    return Array.from({length:9},(_,i)=>{
      const y=Math.round((rows.length-1)*(1-i/8));
      let offset=0;
      while(rows[y-offset]==null && rows[y+offset]==null) offset++;
      return Math.max(1.25,rows[y-offset]??rows[y+offset]);
    });
  }

  function normal([a,b,c]) {
    const u=b.map((v,i)=>v-a[i]),v=c.map((x,i)=>x-a[i]);
    const n=[u[1]*v[2]-u[2]*v[1],u[2]*v[0]-u[0]*v[2],u[0]*v[1]-u[1]*v[0]];
    const d=Math.hypot(...n)||1;
    return n.map(x=>x/d);
  }
  function stl(faces) {
    if(!Number.isSafeInteger(faces?.length)||faces.length<1||faces.length>4000000)throw Error('STL requires 1 to 4,000,000 triangles.');
    const buf=new ArrayBuffer(84+50*faces.length), d=new DataView(buf);
    new Uint8Array(buf).set(new TextEncoder().encode('FERVOR Mold | millimeters'));
    d.setUint32(80,faces.length,true);
    faces.forEach((face,i)=>{
      if(face?.length!==3||face.some(v=>v?.length!==3||v.some(n=>!Number.isFinite(n)||Math.abs(n)>100000)))throw Error('STL contains invalid coordinates at triangle '+(i+1)+'.');
      const rounded=face.map(v=>v.map(Math.fround)),n=normal(rounded);
      if(!n.some(v=>Math.abs(v)>0))throw Error('STL contains a degenerate triangle at export precision: '+(i+1)+'.');
      let offset=84+50*i;
      for(const vec of [n,...rounded]) for(const value of vec){
        d.setFloat32(offset,value,true);offset+=4;
      }
    });
    return buf;
  }
  return {example,clamp,profileKnots,radiusAt,lipDepth,lipOffset,outerRadius,crossRadius,vesselLevels,vesselResolution,reliefStep,smoothNormals,smoothGeometry,reliefNormals,vesselBackgroundNormals,applyBuilderNormals,vessel,outline,trace,profileFrom,normal,stl};
})();
