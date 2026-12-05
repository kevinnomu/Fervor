// Dimensioned display patterns. Coordinates are millimetres, +Y up, +Z toward the front.
window.FervorGarmentShapes = (() => {
  const tau = Math.PI * 2, sin = Math.sin, cos = Math.cos;
  const clamp = (n, a=0, b=1) => Math.max(a, Math.min(b,n));
  const mix = (a,b,t) => a+(b-a)*t;
  const smooth = n => { n=clamp(n); return n*n*(3-2*n); };
  const bell = n => Math.exp(-n*n);
  const add = (a,b) => a.map((v,i)=>v+b[i]);
  const sub = (a,b) => a.map((v,i)=>v-b[i]);
  const mul = (a,k) => a.map(v=>v*k);
  const unit = a => mul(a,1/(Math.hypot(...a)||1));
  const cross = (a,b) => [a[1]*b[2]-a[2]*b[1],a[2]*b[0]-a[0]*b[2],a[0]*b[1]-a[1]*b[0]];
  function curve(values,t) {
    const pos=clamp(t)*(values.length-1),i=Math.min(values.length-2,Math.floor(pos)),f=pos-i;
    const a=values[Math.max(0,i-1)],b=values[i],c=values[i+1],d=values[Math.min(i+2,values.length-1)];
    return b+0.5*f*(c-a+f*(2*a-5*b+4*c-d+f*(3*(b-c)+d-a)));
  }
  function spline(points,t){
    const pos=clamp(t)*(points.length-1),i=Math.min(points.length-2,Math.floor(pos)),f=pos-i;
    const prev=points[Math.max(0,i-1)],start=points[i],end=points[i+1],next=points[Math.min(points.length-1,i+2)];
    return start.map((b,k)=>{
      const a=prev[k],c=end[k],d=next[k];
      return b+.5*f*(c-a+f*(2*a-5*b+4*c-d+f*(3*(b-c)+d-a)));
    });
  }
  const sizes={'XS':[490,640], S:[520,660], M:[550,685], L:[585,710], XL:[620,735], '2XL':[660,760]};
  const hats={'54 cm':540,'56 cm':560,'58 cm':580,'60 cm':600,'62 cm':620};
  // Developed width follows the arc of a relaxed size-M chest, including at the side seam.
  const arc=[0];
  for(let i=1;i<=256;i++){
    const a=(i-.5)*Math.PI/256;
    arc.push(arc[i-1]+Math.hypot(228*cos(a),119*sin(a))*Math.PI/256);
  }
  function chestArc(a){
    const t=Math.min(256,Math.abs(a)*256/Math.PI),i=Math.min(255,Math.floor(t));
    return Math.sign(a)*mix(arc[i],arc[i+1],t-i);
  }
  const blanks={tote:[380,410],apron:[620,800],chore:[820,725],bandana:[550,550],bandanaFold:[550,550],towel:[450,680],napkin:[440,440],patch:[200,250],pocket:[145,165]};
  const materials={custom:'jersey',tshirt:'jersey',longtee:'jersey',tote:'canvas',apron:'canvas',chore:'denim',bandana:'linen',bandanaFold:'linen',towel:'linen',napkin:'linen',patch:'twill',pocket:'denim',fleeceJacket:'pile',hoodie:'fleece',sweatshirt:'terry',jacket:'nylon',hat:'twill'};
  // Per-vertex layout: position, normal, embroidery surface coordinates, fabric UV, material zone.
  // Surface coordinates are the local developed cloth coordinates; flat designs stay in mm.
  // Integrate the resting crown in millimetres. Saved hoop offsets keep their original
  // azimuth and height, while thread width follows the actual circumference of each row.
  function crownChart(vertices, columns, rows, period) {
    const stride = columns + 1, nodes = stride * (rows + 1);
    const ring = new Float64Array(nodes), meridian = new Float64Array(nodes);
    function distance(a, b) {
      a *= 11; b *= 11;
      return Math.hypot(vertices[a]-vertices[b], vertices[a+1]-vertices[b+1], vertices[a+2]-vertices[b+2]);
    }
    for (let j=0; j<=rows; j++) for (let i=0; i<=columns; i++) {
      const k=j*stride+i;
      if (i) ring[k]=ring[k-1]+distance(k,k-1);
      if (j) meridian[k]=meridian[k-stride]+distance(k,k-stride);
    }
    function column(x) {
      const f=x/period+.5;
      return (f-Math.floor(f))*columns;
    }
    function rowAt(col, y) {
      const i=Math.min(columns-1,Math.floor(col)), f=col-i;
      const height=j=>mix(vertices[(j*stride+i)*11+7],vertices[(j*stride+i+1)*11+7],f);
      let low=0, high=rows;
      while(high-low>1) { const m=(low+high)>>1; if(height(m)>y)low=m;else high=m; }
      const top=height(high), bottom=height(low);
      return low+clamp((bottom-y)/Math.max(.000001,bottom-top));
    }
    function placement(cx,cy) {
      const col=column(cx),start=Math.floor(col),a=col-start,r=rowAt(col,cy);
      const j0=Math.min(rows-1,Math.floor(r)),b=r-j0;
      const origins=Array.from({length:rows+1},(_,j)=>mix(ring[j*stride+start],ring[j*stride+start+1],a));
      const heights=Array.from({length:stride},(_,i)=>mix(meridian[j0*stride+i],meridian[(j0+1)*stride+i],b));
      function vertex(k, out, o) {
        const j=Math.floor(k/stride),i=k%stride;
        out[o]=ring[k]-origins[j]; out[o+1]=heights[i]-meridian[k]; out[o+2]=ring[j*stride+columns];
      }
      function at(x,y,out=[0,0]) {
        const c=column(x), row=rowAt(c,y),i=Math.min(columns-1,Math.floor(c)),j=Math.min(rows-1,Math.floor(row));
        const f=c-i,v=row-j,k=j*stride+i;
        const along=arr=>mix(mix(arr[k],arr[k+1],f),mix(arr[k+stride],arr[k+stride+1],f),v);
        const p=Math.max(.001,mix(ring[j*stride+columns],ring[(j+1)*stride+columns],v));
        const dx=along(ring)-mix(origins[j],origins[j+1],v);
        out[0]=dx-p*Math.floor(dx/p+.5);
        out[1]=mix(heights[i],heights[i+1],f)-along(meridian);
        return out;
      }
      return {vertex,at};
    }
    return {nodes,placement};
  }


  function make(kind,size) {
    const blank=blanks[kind],cap=kind==='hat', [width,height]=sizes[size]||sizes.M;
    const sx=cap?(hats[size]||580)/580:width/550, sy=cap?sx:height/685;
    const vertices=[],indices=[];
    let neckMesh=null;
    function patch(nx,ny,point,options={}) {
      const base=vertices.length/11, flip=options.flip?-1:1;
      for(let j=0;j<=ny;j++)for(let i=0;i<=nx;i++){
        const u=i/nx,v=j/ny, p=point(u,v),eps=.00018;
        const du=sub(point(Math.min(1,u+eps),v),point(Math.max(0,u-eps),v));
        const dv=sub(point(u,Math.min(1,v+eps)),point(u,Math.max(0,v-eps)));
        const n=mul(unit(cross(du,dv)),flip),map=options.map?.(u,v,p)||[0,0];
        const tex=options.tex?.(u,v,p)||[u*(options.circ||400),v*(options.len||400)];
        vertices.push(p[0]*sx,p[1]*sy,p[2]*sx,...unit([n[0]/sx,n[1]/sy,n[2]/sx]),map[0]*sx,map[1]*sy,...tex,options.zone??0);
      }
      for(let j=0;j<ny;j++)for(let i=0;i<nx;i++){
        if(options.skip?.(i,j))continue;
        const a=base+j*(nx+1)+i,b=a+1,c=a+nx+1,d=c+1;
        if(flip>0)indices.push(a,b,c,b,d,c);else indices.push(a,c,b,b,c,d);
      }
    }
    function cord(path,r,zone=3,steps=64){
      // Fixed-reference section frame avoids twists on the zips, hems and opening bindings.
      patch(6,steps,(u,v)=>{
        const p=path(v),t=unit(sub(path(Math.min(1,v+.001)),path(Math.max(0,v-.001))));
        const ref=Math.abs(t[2])>.9?[0,1,0]:[0,0,1],a=unit(cross(t,ref)),b=cross(t,a);
        return add(p,add(mul(a,r*cos(u*tau)),mul(b,r*sin(u*tau))));
      },{zone,circ:tau*r,len:400});
    }
    function ring(point,rad=1.5,zone=3){cord(u=>point(u*tau),rad,zone,100);}
    if(cap){
      // A washed six-panel strapback measured around the lower band. The front
      // panels stand up from the bill while the back gores slope toward the opening.
      // Cap profile fitted jointly to front three-quarter and rear product views.
      const seam=tau/6,billAngle=1.18,crownHeight=128.69,topOffset=-13.55;
      function crown(a,v){
        const h=sin(v*Math.PI*.5),rad=Math.max(.00002,cos(v*Math.PI*.5))**.619;
        const x=sin(a),z=cos(a),rise=sin(Math.PI*v),rear=Math.atan2(sin(a-Math.PI),cos(a-Math.PI));
        const notch=58.47*Math.sqrt(Math.max(0,1-(rear/.616)**2)),low=8+32*((1+z)/2)**2+notch;
        const panel=Math.atan2(sin(6*a),cos(6*a))/6;
        const seamFold=-1.4*bell(panel/.035)*(.32+.68*rise);
        const creases=(.78*sin(2*a+3*v)+1.06*cos(5*a-4*v))*rise+
          (1.8*cos(19*v+4*a)-1.5*bell((v-.22-.09*x)/.07))*bell((Math.abs(rear)-.99)/.4)*bell((v-.22)/.30);
        const offset=rad*(seamFold+creases);
        return [x*(85.5*rad*(1+.039*rise**.8)+offset), low*(1-h)+crownHeight*h+8.59*z*rise,
          z*(99*rad*(1+.02*rise)+offset)+topOffset*h];
      }
      const points=(u,v)=>crown((u-.5)*tau,v);
      patch(144,51,points,{zone:1,circ:580,len:143,map:(u,v,p)=>[(u-.5)*580,66-p[1]]});
      const lining=(a,t)=>{
        const p=crown(a,t*.115);return [p[0]*.973,p[1]-.75,p[2]*.978];
      };
      patch(144,9,(u,v)=>lining((u-.5)*tau,v),{zone:5,flip:true,circ:570,len:14});
      patch(144,3,(u,v)=>{const a=(u-.5)*tau,p=crown(a,0),q=lining(a,0);return p.map((x,k)=>mix(x,q[k],v));},{zone:3,circ:580,len:2});
      function offset(a,v,d){const p=crown(a,v);return [p[0]+d*sin(a),p[1]+.6*d*v,p[2]+d*cos(a)];}
      // Broken topstitches lie on the cloth instead of forming continuous raised cords.
      function stitchRun(path,count,rad){
        for(let j=0;j<count;j++){
          const a=path((j+.12)/count),b=path((j+.79)/count),axis=unit(sub(b,a));
          const q=unit(cross(axis,Math.abs(axis[1])>.82?[0,0,1]:[0,1,0])),n=cross(q,axis);
          patch(4,2,(u,v)=>{
            const r=rad*(.44+.56*sin(Math.PI*v));
            return a.map((x,k)=>mix(x,b[k],v)+r*(q[k]*cos(u*tau)+n[k]*sin(u*tau)));
          },{zone:6,circ:1.5,len:2});
        }
      }
      for(let k=0;k<6;k++){
        const a=k*seam;
        for(const side of [-1,1])stitchRun(v=>{
          const t=.018+.924*v,angle=a+side*.018/(.32+.68*cos(t*1.53));
          return offset(angle,t,.14);
        },40,.24);
        // Place the six eyelets in the panel faces and point their sockets out from the fabric.
        const b=a+seam*.5,v=.539,base=crown(b,v);
        const tangent=unit(sub(crown(b+.001,v),crown(b-.001,v))),up=unit(sub(crown(b,v+.001),crown(b,v-.001)));
        const normal=unit(cross(tangent,up));
        const eye=(ang,r,depth)=>base.map((x,i)=>x+r*(cos(ang)*tangent[i]+sin(ang)*up[i])+depth*normal[i]);
        patch(22,3,(u,t)=>eye(u*tau,1.18*t,.22),{zone:4,circ:8,len:1});
        patch(30,5,(u,t)=>eye(tau*u,1.03+1.15*t,.25+.48*sin(Math.PI*t)+.09*cos(u*tau*15)),{zone:3,circ:11,len:1.2});
      }
      stitchRun(t=>offset(tau*t,.014,.20),174,.23);
      function visor(u,v){
        const s=u*2-1,edge=1-Math.abs(s)**3,root=crown(s*billAngle,0);
        return [root[0]+9.5*s*edge*v,root[1]-(32.55+105*Math.abs(s)**1.85)*edge*v+2*sin(Math.PI*v)*edge,
          root[2]+68.80*edge*v];
      }
      function under(u,v){const p=visor(u,v);p[1]-=2.7;return p;}
      patch(106,23,visor,{zone:11,flip:true,map:(u,v,p)=>[p[0],p[2]-131],circ:182,len:73});
      patch(106,20,under,{zone:5,circ:182,len:73});
      patch(106,5,(u,v)=>{const p=visor(u,1);p[1]-=2.7*v;p[2]+=.85*sin(Math.PI*v);return p;},{zone:3,circ:207,len:3});
      for(const d of [2.8,6.1,9.4,12.7,16,19.3,22.6,25.9]){
        stitchRun(t=>{
          const u=.045+t*.91,s=2*u-1,reach=68.80*Math.max(.001,1-Math.abs(s)**3);
          const p=visor(u,Math.max(.018,1-d/reach));p[1]+=.20;return p;
        },68,.21);
      }
      patch(32,12,(u,v)=>{
        const a=u*tau,p=v*Math.PI/2;return [6.25*cos(p)*sin(a),crownHeight-.25+3.25*sin(p),topOffset+6.25*cos(p)*cos(a)];
      },{zone:3,circ:39,len:8});
      // Doubled fabric strap spanning the actual rear cutout, with a brass slide on the right.
      function strap(t,v,depth=0){
        const a=Math.PI+(t-.5)*1.58;
          // Slip each end under the rear panel beyond the cutout.
          const tuck=smooth((Math.abs(t-.5)-.37)/.13),r=1+depth-.045*tuck;
        return [85.8*r*sin(a),7.0+17.5*v+1.1*cos(t*tau),101*r*cos(a)];
      }
      patch(60,7,(t,v)=>strap(t,v,.015),{zone:3,circ:109,len:14});
      patch(60,4,(t,v)=>strap(t,v,-.01),{zone:5,flip:true,circ:109,len:14});
      for(const v of [0,1]){
        patch(60,2,(t,u)=>strap(t,v,mix(-.01,.015,u)),{zone:3,circ:109,len:2});
        stitchRun(t=>strap(t,mix(.10,.90,v),.017),40,.24);
      }
      patch(12,4,(u,v)=>strap(.13+.12*u,v,.034+.004*sin(Math.PI*u)),{
        zone:12,circ:12,len:14,map:(u,v)=>[(u-.5)*12,(.5-v)*14]});
      function buckle(t,v){return strap(.773+.089*t,-.08+1.16*v,.034);}
      for(const u of [0,1])cord(v=>buckle(u,v),1.05,7,13);
      for(const v of [0,1])cord(u=>buckle(u,v),1.05,7,12);
      cord(v=>buckle(.47,v),.85,7,12);
    } else if(blank){
      // Pattern dimensions are millimetres before grading. The placement chart
      // stays on the cut fabric, including when a bandana is folded diagonally.
      const W=blank[0],L=blank[1],period=4*W,toApron=kind==='apron',tote=kind==='tote';
      const folded=kind==='bandanaFold',chore=kind==='chore',pocket=kind==='pocket';
      const soft=kind.startsWith('bandana')||kind==='napkin'||kind==='towel';
      function half(v){
        if(toApron)return W*(.5-.28*smooth((v-.47)/.39));
        if(pocket)return W*(.5-.13*(1-smooth(v/.12)));
        if(chore)return W*(.32-.075*smooth((v-.75)/.25));
        return W*.5;
      }
      function panel(u,v,face){
        const x=(u*2-1)*half(v),y=L*v;
        let px=x,py=y;
        const ripple=sin(Math.PI*v)*sin(u*11+v*2)+.48*sin(16*u-2.8*v);
        let z=(soft?2.4:3.1)*ripple;
        if(tote)z+=face*(20+18*sin(Math.PI*u)*sin(Math.PI*v)+6*cos(2*Math.PI*u)*v);
        else z+=face*(soft?.65:1.3);
        if(folded){
          // Fold on the bias. The two corners meet; the lower ply turns over
          // behind the upper ply and retains its own fabric coordinates.
          const d=(x+y-L/2)/Math.SQRT2;
          px=(x-y+L/2)/Math.SQRT2;
          py=Math.abs(d)+8;
          z=(d<0?-1:1)*(2+Math.min(5,Math.abs(d)*.15))+face*(d<0?-.55:.55)+5*sin(px/W*5)*sin(py/L*4);
        }
        if(chore)z+=face*1.8*cos(x/W*8);
        return [px,py,z];
      }
      const chart=(u,v,face)=>[face>0?(u*2-1)*half(v):period/2-(u*2-1)*half(v),L*(.5-v)];
      for(const face of [1,-1]){
        patch(64,64,(u,v)=>panel(u,v,face),{zone:1,flip:face<0,map:(u,v)=>chart(u,v,face),tex:(u,v)=>[(u*2-1)*half(v),L*v]});
        for(const edge of [0,1]){
          const inset=edge?.992:.008;
          cord(t=>panel(inset,t,face),.52,3,48);
          cord(t=>panel(t,inset,face),.52,3,48);
        }
      }
      function ribbon(path,width,depth=1.5){
        function side(u,v,face){const p=path(v),a=path(Math.max(0,v-.001)),b=path(Math.min(1,v+.001));
          const len=Math.hypot(b[0]-a[0],b[1]-a[1])||1;
          return [p[0]-(b[1]-a[1])/len*(u-.5)*width,p[1]+(b[0]-a[0])/len*(u-.5)*width,p[2]+face*depth];}
        for(const face of [1,-1])patch(6,52,(u,v)=>side(u,v,face),{zone:3,flip:face<0,circ:width,len:L*.7});
        for(const u of [.09,.91])cord(t=>side(u,t,1),.58,3,40);
      }
      if(tote){
        for(const u of [0,1])patch(8,36,(s,v)=>{const p=panel(u,v,1),q=panel(u,v,-1);return [p[0]+(u?1:-1)*3*sin(Math.PI*s),p[1],mix(p[2],q[2],s)];},{zone:3,flip:!u,circ:55,len:L});
        patch(48,8,(u,v)=>{const a=panel(u,0,1),b=panel(u,0,-1);return [a[0],-3*sin(Math.PI*v),mix(a[2],b[2],v)];},{zone:3,circ:W,len:50});
        for(const f of [1,-1])ribbon(t=>[-W*.229*cos(Math.PI*t),L*.86+L*.53*sin(Math.PI*t),f*(29+4*cos(Math.PI*t))],24);
      }
      if(toApron){
        ribbon(t=>[-W*.18*cos(Math.PI*t),L*.974+135*sin(Math.PI*t),-2-10*sin(Math.PI*t)],22);
        for(const s of [-1,1])ribbon(t=>[s*(W*.46+113*t),L*.54-84*t*t,-4-13*sin(Math.PI*t)],19);
        const pouch=(u,v)=>{const p=panel(.24+.52*u,.18+.20*v,1);return [p[0],p[1],p[2]+2+2*sin(Math.PI*u)];};
        patch(32,16,pouch,{zone:1,map:(u,v)=>chart(.24+.52*u,.18+.20*v,1)});
        for(const side of [0,1])cord(t=>pouch(side,t),.7,3,20);
        cord(t=>pouch(t,1),1.4,3,32);
      }
      if(chore){
        // Unbuttoned jacket, laid out with the large back between the side seams.
        for(const sign of [-1,1]){
          function front(u,v){const x=sign*(half(v)+u*W*.27);return [x,L*(v-.035*u),3+4*sin(u*5+v*2)];}
          patch(32,42,front,{zone:1,flip:sign<0,map:(u,v,p)=>[p[0],L/2-p[1]]});
          const sleeve=(u,v)=>[sign*(W*.27+v*W*.43+(u-.5)*(126-48*v)),L*(.80-.53*v)+(u-.5)*106,2+4*sin(u*4+v*8)];
          patch(28,40,sleeve,{zone:sign<0?9:8,flip:sign>0,map:(u,v)=>[(u-.5)*130,(v-.5)*430]});
          cord(t=>front(.96,t),1.2,3,42);cord(t=>sleeve(t,.94),1.5,3,26);
          const collar=(u,v)=>[sign*(W*(.04+.20*u)+20*v),L*(.995-.036*u)-v*(31+16*u),5+8*v];
          patch(24,8,collar,{zone:3});cord(t=>collar(t,1),.9,3,24);
        }
      }
      const span=(folded?1.52:chore?1.65:toApron?1.40:1.09)*W*sx;
      const vertical=(tote?1.48:folded?.78:toApron?1.22:1.08)*L*sy;
      const baked=window.FervorGarmentOcclusion?.[kind];
      const visibility=baked?.length===4*Math.ceil(vertices.length/11/3)?Uint8Array.from(atob(baked),c=>c.charCodeAt(0)):null;
      return {cap:false,neckMesh:null,visibility,chart:null,vertices:new Float32Array(vertices),indices:new Uint16Array(indices),
        width:W*sx,height:L*sy,span,vertical,center:[0,vertical*.47,0],circumference:period*sx,periods:{1:period*sx,8:470*sx,9:470*sx}};

    } else {
      const tee=kind==='tshirt'||kind==='longtee',pileJacket=kind==='fleeceJacket',jacket=kind==='jacket'||pileJacket,hood=kind==='hoodie';
      const drape=tee?1:hood?.60:pileJacket?.43:jacket?.52:.68;
      function hemDrop(a,t){
        return drape*(5.5*sin(2*a-.45)+3.2*sin(5*a+.8)-4.8*cos(a-.22))*(1-smooth(t/.48));
      }
      function body(a,t,relaxed=true){
        const x=sin(a),z=cos(a),front=Math.max(z,0),side=Math.abs(x);
        const shoulder=smooth((t-.755)/.245);
        let w=curve(tee?[214,215,218,216,218,222,216,77]:jacket?[218,222,225,224,224,232,230,83]:[223,232,238,236,237,244,234,83],t);
        if(t>.82){
          const top=curve(tee?[220,220,214,191,146,77]:[240,240,233,209,158,83],(t-.82)/.18);
          w=mix(w,top,smooth((t-.82)/.055));
        }
        const depth=curve(tee?[82,90,103,109,108,111,98,58]:[92,102,115,122,116,121,102,65],t);
        // Each crease has a load point, a fall line, and a finite end on the cloth.
        // The front is mostly quiet above the ribs; the excess length breaks over the waistband.
        const skew=sin(a), back=Math.max(-z,0);
        const tuck=(c,tilt,length,sigma,amp)=>{
          const d=t-c-tilt*x;
          return amp*(bell(d/sigma)-.54*bell((d-.036)/(.65*sigma)))*bell((x-length[0])/length[1]);
        };
        const cuffLine=.088+.014*sin(3*a-.5)+.01*sin(5*a+1);
        const bunch=bell((t-.12)/.137);
        let wrinkle=bunch*(8*sin(5*a+.1)+5*sin(9*a-5*t)+2*cos(14*a+7*t))+
          (10+4*sin(a*3))*bell((t-cuffLine-.026)/.036)-5.4*bell((t-cuffLine)/.018);
        wrinkle+=front*(tuck(.155,.135,[-.35,.63],.046,15)+tuck(.28,-.22,[.69,.37],.053,11)
          +tuck(.46,.42,[.79,.28],.054,9)+tuck(.58,-.27,[-.83,.24],.042,8));
        // Long folds hang from the armholes and merge into the fullness at the hem.
        // Their ridges die out across the chest where the embroidery lies.
        const hanging=(center,lean,height,reach,strength)=>{
          const d=x-center-lean*(t-height);
          return strength*bell((t-height)/reach)*(bell(d/.112)-.67*bell((d+.119)/.075));
        };
        wrinkle+=front*(hanging(-.79,-.30,.43,.28,14)+hanging(.77,.41,.35,.32,16)
          +tuck(.34,.23,[.35,.49],.050,7.3)-tuck(.59,-.27,[-.66,.24],.030,3.2));
        wrinkle+=back*(tuck(.22,-.15,[.2,.78],.075,16)+tuck(.32,-.22,[-.62,.46],.042,8));
        wrinkle+=(2.8*sin(3*a+4*t)+2.1*cos(5*a-5*t))*sin(Math.PI*t);
        const hemSag=(4.7*sin(2*a-.6)+3*sin(5*a+.3))*(1-smooth(t/.35));
        // Cut a deeper, gently scooped crew neckline into the upper yoke.
        const neckCut=(!hood&&!jacket)?smooth((t-.91)/.09):0;
        w+=neckCut*(tee?7:14);
        const crop=tee?105:82,hemLift=crop*(1-smooth(t/.56));const y=t*685+hemLift-shoulder*(front*42+x*x*18)-(tee?16:24)*neckCut*front*front+hemSag*.2+(relaxed?hemDrop(a,t):0);
        // Fullness drops from the armholes. The hanging length fans out toward
        // the free edge while the yoke and ribbed collar support the cloth.
        if(relaxed){
        const loose=1-smooth((t-.04)/.79);
        const phase=6*a+.66*sin(2*a+.8)+1.35*t*sin(a+.48);
        const flutes=8.8*cos(phase)+3.6*cos(2*phase+.63)+3.1*sin(3*a-1.6*t);
        wrinkle*=tee?.64:jacket?.53:.71;
        wrinkle+=drape*loose*flutes;
        const waist=bell((t-.38)/.29);
        w-=drape*(9*loose+26*waist+5*bell((t-.81)/.13));
        }else wrinkle*=tee?.16:.44;
        return [(w+.79*wrinkle)*x+2.6*sin(Math.PI*t),y,
          (depth*(1+.17*x*x)+wrinkle)*z+3*sin(2*a+4*t)+front*7];
      }
      const nx=112,ny=60,lo=34,hi=55,half=10,cuts=[28,84];
      function cut(i,j){return j>=lo&&j<hi&&cuts.some(k=>i>=k-half&&i<k+half);}
      // Map the four straight grid boundaries into one rounded set-in armscye, sharing every seam vertex.
      function panelUV(u,v){
        const k=u<.5?28:84, du=(u*nx-k)/half,dv=(v*ny-(lo+hi)/2)/((hi-lo)/2);
        const rad=Math.max(Math.abs(du),Math.abs(dv)),dist=Math.hypot(du,dv);
        if(rad>=1.7||dist<.001)return [u,v];
        // The armscye deformation ends at the cut. Reaching the neck distorts
        // the opening into a rectangle, especially over the side of the shoulder.
        const fade=1-smooth((v-hi/ny)/(1-hi/ny));
        const blend=fade*(1-smooth((rad-1)/.7))*(rad/dist-1);
        return [u+du*half*blend/nx,v+dv*(hi-lo)*blend/(2*ny)];
      }
      const panel=(u,v)=>{const [a,t]=panelUV(u,v);return body((a-.5)*tau,t);};
      const bodyMap=(u,v,p)=>{const [s,t]=panelUV(u,v),a=(s-.5)*tau;return [chestArc(a),473-p[1]+hemDrop(a,t)];};
      patch(nx,ny,panel,{zone:1,map:bodyMap,skip:cut,circ:arc[256]*2,len:685});
      const rib=(u,v)=>{
        const a=u*tau,t=v*((['tshirt','longtee'].includes(kind)?.027:.079)+.003*sin(2*a+.6)),p=body(a,t);
        return [p[0]*1.007,p[1],p[2]*1.016];
      };
      patch(112,12,rib,{zone:['tshirt','longtee'].includes(kind)?3:2,circ:1085,len:54});
      ring(a=>rib(a/tau,1),.76,3);ring(a=>rib(a/tau,0),1.3,2);
      patch(96,8,(u,v)=>{let p=rib(u,.42*v);return [p[0]*.979,p[1]+1,p[2]*.955];},{zone:5,flip:true});
      for(const sign of [-1,1]){
        const center=sign<0?28:84;
        const sideU=center/nx,du=half/nx;
        // Continuous inset armhole. The sleeve starts on the very same cut boundary as the torso.
        const boundary=[];
        for(let i=-half;i<half;i++)boundary.push([(center+i)/nx,lo/ny]);
        for(let j=lo;j<hi;j++)boundary.push([sideU+du,j/ny]);
        for(let i=half;i>-half;i--)boundary.push([(center+i)/nx,hi/ny]);
        for(let j=hi;j>lo;j--)boundary.push([sideU-du,j/ny]);
        const rim=boundary.map(([u,v])=>panel(u,v));
        const N=rim.length;
        const mid=rim.reduce((s,p)=>add(s,mul(p,1/N)),[0,0,0]);
        function sleeve(u,t){
          const k=Math.min(N-1,Math.floor(u*N)),f=u*N-k;
          const p=rim[k].map((n,j)=>mix(n,rim[(k+1)%N][j],f));
          const delta=sub(p,mid),a=Math.atan2(delta[1]/91,delta[2]/86);
          if(kind==='tshirt'){
            // Relaxed, short set-in sleeve: perpendicular cuff plane, continuous armhole seam.
            const bend=.51+.58*t,across=[sign*sin(bend),cos(bend),0],blend=smooth(t/.60),length=117;
            const center=add(mid,[sign*length*(sin(bend)-sin(.51))/.58,
              length*(cos(bend)-cos(.51))/.58,(3+sign*2)*t*t]);
            const fold=(5.5*cos(3*a+.7*t+.3*sign)+2.6*sin(5*a-t))*smooth(t);
            const rY=mix(86,57,t)+fold,rZ=mix(80,48,t)+fold;
            const edge=add(mul(across,rY*sin(a)),[0,0,rZ*cos(a)]);
            return add(center,delta.map((v,j)=>mix(v,edge[j],blend)));
          }
          const stretch=smooth(t/.27), left=sign<0;
          const cx=curve([Math.abs(mid[0]),259,296,left?343:332,left?394:370,left?432:398],t)*sign;
          const cy=curve([mid[1],477,388,left?304:290,left?207:181,left?143:108],t);
          const cz=curve([mid[2],-3,-14,left?-21:-10,left?3:14,left?33:47],t);
          const width=curve([80,79,73,69,65,43],t),depth=curve([78,76,70,65,59,39],t);
          const frontArc=cos(a),outer=sin(a),bias=left?-.065:.035;
          const fold=(center,slant,spread,focus,weight,width)=>{
            const d=t-center-slant*frontArc-bias*outer;
            return weight*bell((outer-focus)/spread)*(bell(d/width)-.72*bell((d-.039)/(width*.73)));
          };
          const folds=(fold(.54,.15,.94,-.48,left?11:15,.052)+fold(left?.70:.63,-.11,.64,.37,8,.048)
            +fold(.84,-.095,.83,-.3,left?12:8,.052)+fold(.93,.032,1.1,.24,7,.042)
            +4.1*sin(3*a+3*t+.4*sign)*sin(Math.PI*t))*smooth(t/.22);
          const radial=(width+folds)*(tee?.86:1)*sin(a),deep=(depth+folds)*(tee?.86:1)*cos(a);
          return [cx+mix(delta[0],sign*radial*.92,stretch),cy+mix(delta[1],radial*.4,stretch),cz+mix(delta[2],deep,stretch)];
        }
        patch(N,64,sleeve,{zone:sign>0?8:9,map:(u,v)=>[(u-.5)*(kind==='tshirt'?400:470),(v-.42)*(kind==='tshirt'?117:540)],circ:kind==='tshirt'?400:470,len:kind==='tshirt'?117:550});
        const centerAt=t=>{const sum=[0,0,0];for(let i=0;i<N;i++){const p=sleeve(i/N,t);for(let k=0;k<3;k++)sum[k]+=p[k]/N;}return sum;},cuffCenter=centerAt(1),cuffAxis=unit(sub(cuffCenter,centerAt(.98))),cuffLength=tee?16:49;
        const cuff=(u,v)=>{const p=sleeve(u,1),r=1-(tee?.045:.105)*v;return p.map((n,k)=>cuffCenter[k]+(n-cuffCenter[k])*r+cuffAxis[k]*cuffLength*v);};
        patch(N,7,cuff,{zone:tee?3:2,flip:false,circ:285,len:cuffLength});
        ring(a=>cuff(a/tau,0),.65);ring(a=>cuff(a/tau,1),.85,3);
        patch(N,8,(u,v)=>{const p=cuff(u,1-v*.5),center=add(cuffCenter,mul(cuffAxis,cuffLength));return p.map((n,k)=>center[k]+(n-center[k])*.955+cuffAxis[k]*1.5);},{zone:5,flip:true});
        cord(u=>sleeve(u,.012),.95,3,N);
      }
      // Cut the rib and hood on the very same 112 samples as the body neckline.
      // Every folded edge has a return face. No coplanar piping or separate floating lip.
      const neckline=u=>panel(u,1);
      const collarStart=vertices.length/11;
      function linedOpening(surface,rows,thickness,zone,properties,inset){
        function normal(u,v){
          const eps=.0003;
          const tangent=sub(surface(u+eps,v),surface(u-eps,v));
          const rise=sub(surface(u,Math.min(1,v+eps)),surface(u,Math.max(0,v-eps)));
          return unit(cross(tangent,rise));
        }
        function lining(u,v){return sub(surface(u,v),mul(inset?inset(u,v):normal(u,v),thickness));}
        patch(nx,rows,surface,{...properties,zone});
        patch(nx,rows,lining,{...properties,zone:5,flip:true});
        // The binding follows a half circle around the actual cut edge.
        patch(nx,6,(u,v)=>{
          const p=surface(u,1),n=inset?inset(u,1):normal(u,1);
          const side=unit(sub(surface(u+.0003,1),surface(u-.0003,1)));
          const out=unit(cross(n,side)),angle=Math.PI*v;
          return add(p,add(mul(n,thickness*(cos(angle)-1)/2),mul(out,thickness*sin(angle)/2)));
        },{zone:zone===2?2:3,circ:properties.circ,len:thickness*Math.PI/2,flip:false});
        // Fold the lining straight back into the shoulder seam. The inside of
        // the torso is already present and needs no second overlapping yoke.
        patch(nx,2,(u,v)=>{
          const p=lining(u,0),q=surface(u,0);
          return p.map((x,k)=>mix(x,q[k],v));
        },{zone:5,circ:properties.circ,len:thickness});
      }
      if(!hood){
        const collar=(u,v)=>{
          const a=(u-.5)*tau,p=neckline(u),front=Math.max(0,cos(a));
          const height=pileJacket?64-8*front:jacket?42:5+6*front;
          const turn=(jacket?5:21)*v-1.1*sin(Math.PI*v);
          return [p[0]-sin(a)*turn,p[1]+height*v,p[2]-cos(a)*turn];
        };
        linedOpening(collar,10,jacket?3.2:4.2,2,{circ:475,len:jacket?43:23});
        neckMesh={start:collarStart,end:vertices.length/11,columns:nx,rows:10,thickness:jacket?3.2:4.2};
      }
      if(hood){
        // Develop the hood down the outside of the shoulder. The back of the
        // hood rests on the yoke; the two front returns turn up at the throat.
        const hoodShell=(u,v)=>{
          const a=(u-.5)*tau,side=sin(a),rear=(1-cos(a))/2,base=neckline(u);
          if(v===0)return base;
          const ease=v*v*(3-2*v),roll=sin(Math.PI*v);
          const descent=(.022+.225*rear**1.85)*(.78*ease+.41*roll);
          const bias=a+.54*side*rear*ease;
          const support=body(bias,1-descent);
          const radial=unit([support[0],0,support[2]-6]);
          const fold=sin(2*Math.PI*v-.85*side)*roll;
          const loft=(5+11*rear)*ease+(7+22*rear)*roll+(3+6*rear)*fold;
          const height=(10+8*(1-rear))*roll+9*(1-rear)**2*ease;
          return [support[0]+radial[0]*loft,support[1]+height,support[2]+radial[2]*loft];
        };

        const hoodInset=(u,v)=>{
          const p=hoodShell(u,v);
          return unit([p[0],0,p[2]-6]);
        };
        linedOpening(hoodShell,60,3.6,10,{circ:578,len:183,
          map:(u,v)=>[(u-.5)*720,(.46-v)*183]},hoodInset);
        const collarEnd=vertices.length/11;
        // Store the stable chart for geometry and seam regression checks.
        neckMesh={start:collarStart,end:collarEnd,columns:nx,rows:60,thickness:3.6};
        // Develop the pouch on the actual shell. Fold the slanted hand openings back
        // into the pouch and secure the two horizontal edges to the body.
        function pocket(u,v,relaxed=true){
          const half=curve([148,154,154,144,118,102,102],v);
          const x=(2*u-1)*half+1.5, base=103+174*v+2.5*sin(Math.PI*u)-2*u;
          let a=Math.asin(x/237),t=base/685;
          for(let j=0;j<3;j++){const g=body(a,t,false);a+=(x-g[0])/(230*Math.max(.44,cos(a)));t+=(base-g[1])/685;}
          const p=body(a,t,relaxed),mouth=smooth(v/.25)*(1-smooth((v-.80)/.18));
          const pouch=10.0*sin(Math.PI*v)*(1-.45*cos(Math.PI*2*u));
          p[2]+=1.7+pouch+(3+3*mouth)*bell((Math.min(u,1-u))/.045)+2.6*sin(8*u+3*v)*sin(Math.PI*v);
          p[1]-=4*sin(Math.PI*u)*sin(Math.PI*v);
          return p;
        }
        patch(58,35,pocket,{zone:1,map:(u,v)=>{const p=pocket(u,v,false);return [chestArc(Math.asin(p[0]/237)),473-p[1]];},circ:307,len:174});
        for(const edge of [0,1]){
          const sign=edge?1:-1;
          patch(5,36,(u,v)=>{const p=pocket(edge,v);return [p[0]-u*4*sign,p[1],p[2]-u*4.2];},{zone:3,circ:5,len:175});
          cord(v=>pocket(edge-sign*.023,v),.65,6,58);
        }
        // Twin-needle topstitching on the folded hand entries. Each dash lifts
        // briefly above the cotton before returning through it at its ends.
        function topstitch(path,count){
          for(let j=0;j<count;j++)patch(4,3,(u,v)=>{
            const f=(j+.14+.72*v)/count,p=path(f),e=path(Math.min(1,f+.0004));
            const dx=e[0]-p[0],dy=e[1]-p[1],l=Math.hypot(dx,dy)||1;
            const rad=.36*sin(Math.PI*(v*.8+.1));
            return [p[0]-dy/l*rad*cos(tau*u),p[1]+dx/l*rad*cos(tau*u),p[2]+.28+rad*sin(tau*u)];
          },{zone:6,circ:2,len:2.4});
        }
        for(const edge of [0,1])for(const margin of [.02,.039]){
          topstitch(v=>pocket(edge?1-margin:margin,v*.80+.09),42);
        }
        for(const v of [.018,.975])topstitch(u=>pocket(.01+.98*u,v),72);
      }
      if(jacket){
        const zip=(u,v)=>{const t=.012+.985*v,p=body(0,t);return [(u-.5)*13,p[1],p[2]+3.5];};
        patch(4,92,zip,{zone:4,circ:14,len:665});
        cord(v=>zip(.5,v),1.55,7,100);
        for(const sign of [-1,1])cord(v=>{const a=sign*(.40+.34*v),p=body(a,.18+.18*v);p[2]+=3;return p;},3.6,4,48);
        if(pileJacket){
          // Woven chest pocket on the brushed pile shell. Follow the chest
          // curvature with a separate folded mouth and short vertical zip.
          const pocket=(u,v)=>{const a=.16+u*.55,p=body(a,.591+v*.20);
            return [p[0]+2*sin(a),p[1],p[2]+3.6+2.4*sin(Math.PI*u)*sin(Math.PI*v)];};
          patch(30,20,pocket,{zone:4,circ:116,len:132});
          for(const side of [0,1]){cord(v=>pocket(side,v),.75,3,25);cord(u=>pocket(u,side),.75,3,28);}
          cord(v=>{const p=pocket(.13,.09+.81*v);p[2]+=1.3;return p;},2.6,7,42);
          const neckZip=v=>{const p=neckline(.5);return [p[0],p[1]+v*56,p[2]+2-5*v];};
          cord(neckZip,2.2,7,26);
        }
        const pull=v=>{const p=zip(.5,.957);return [p[0]+1+2*v,p[1]-18*v,p[2]+3+2*v];};cord(pull,2.3,7,12);
      }
    }
    const baked=window.FervorGarmentOcclusion?.[kind];
    const visibility=baked && baked.length===4*Math.ceil(vertices.length/11/3)?Uint8Array.from(atob(baked),c=>c.charCodeAt(0)):null;
    return {visibility,vertices:new Float32Array(vertices),indices:new Uint16Array(indices),cap,neckMesh,
      chart:cap?crownChart(vertices,144,51,580*sx):null,
      hemY:cap?0:(kind==='tshirt'||kind==='longtee'?105:82)*sy,width: cap? (hats[size]||580):width,height:cap?128*sx:height-(kind==='tshirt'||kind==='longtee'?105:82)*sy,
      span:cap?278*sx:930*sx,center:cap?[0,56*sx,26*sx]:[0,(kind==='hoodie'?409:345)*sy,0],
      vertical:cap?204*sx:(kind==='hoodie'?881:778)*sy, circumference:cap?580*sx:2*arc[256]*sx, periods:{1:cap?580*sx:2*arc[256]*sx,8:(kind==='tshirt'?400:470)*sx,9:(kind==='tshirt'?400:470)*sx,10:720*sx,11:100000,12:100000}};
  }
  return {make,sizes,hats,blanks,materials,chestArc};
})();
