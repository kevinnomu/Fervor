window.MoldOutline = (() => {
  const q=n=>Math.round(n*1e6)/1e6;
  function bounds(parts){
    let left=Infinity,right=-Infinity,bottom=Infinity,top=-Infinity;
    for(const group of parts)for(const loop of group)for(const [x,y] of loop){
      left=Math.min(left,x);right=Math.max(right,x);bottom=Math.min(bottom,y);top=Math.max(top,y);
    }
    return {left,right,bottom,top,width:right-left,height:top-bottom,cx:(left+right)/2,cy:(top+bottom)/2};
  }
  function imageSource(bytes,w,h,name){
    const palette=new Uint32Array(4096);
    let gray='';
    for(let i=0;i<bytes.length;i+=4){
      const r=bytes[i],g=bytes[i+1],b=bytes[i+2],y=Math.round(.2126*r+.7152*g+.0722*b);
      gray+=String.fromCharCode(y);
      if(y<180)palette[(r>>4)*256+(g>>4)*16+(b>>4)]++;
    }
    let dominant=0;for(let i=1;i<palette.length;i++)if(palette[i]>palette[dominant])dominant=i;
    const rgb=[(dominant>>8)*16+8,((dominant>>4)&15)*16+8,(dominant&15)*16+8];
    let ink='';
    for(let i=0;i<bytes.length;i+=4){
      const dist=Math.hypot(bytes[i]-rgb[0],bytes[i+1]-rgb[1],bytes[i+2]-rgb[2]);
      ink+=String.fromCharCode(Math.min(255,Math.round(dist)));
    }
    return {w,h,name,gray,ink,rgb};
  }
  function trace(source,threshold,allTones,small,desiredWidth){
    const {w,h,gray,ink}=source,binary=new Uint8Array(w*h);
    for(let i=0;i<binary.length;i++)binary[i]=gray.charCodeAt(i)<threshold&&(allTones||!ink||ink.charCodeAt(i)<65)?1:0;
    const traced=FervorVectorTrace.pixelContours(binary,w,h,2,.85,350);
    if(!traced.length)throw Error('No outline found. Try All dark tones or a higher threshold.');
    const minimum=small?0:traced[0].area*.012;
    const picked=traced.filter(c=>c.area>=minimum);
    const parts=picked.map(c=>c.loops.map(loop=>loop.map(v=>[v.x,-v.y])));
    const rect=bounds(parts), width=desiredWidth||Math.min(120,80*rect.width/rect.height);
    const scale=width/rect.width;
    for(const group of parts)for(const loop of group)for(const a of loop){
      a[0]=q((a[0]-rect.cx)*scale);a[1]=q((a[1]-rect.cy)*scale);
    }
    const mask=[];
    let l=w,r=-1,t=h,b=-1;
    for(const c of picked)for(const loop of c.loops)for(const v of loop){
      l=Math.min(l,Math.floor(v.x));r=Math.max(r,Math.ceil(v.x)-1);
      t=Math.min(t,Math.floor(v.y));b=Math.max(b,Math.ceil(v.y)-1);
    }
    for(let y=Math.max(0,t);y<=Math.min(b,h-1);y++)mask.push(binary.slice(y*w+Math.max(0,l),y*w+Math.min(w,r+1)).join(''));
    return {parts,mask};
  }
  const area=loop=>loop.reduce((a,p,i)=>{const n=loop[(i+1)%loop.length];return a+p[0]*n[1]-p[1]*n[0];},0)/2;
  const turn=(a,b,c)=>(b[0]-a[0])*(c[1]-a[1])-(b[1]-a[1])*(c[0]-a[0]);
  function touches(a,b,c,d){
    if([0,1].some(k=>Math.max(a[k],b[k])+1e-7<Math.min(c[k],d[k])||Math.max(c[k],d[k])+1e-7<Math.min(a[k],b[k])))return false;
    return turn(a,b,c)*turn(a,b,d)<=1e-9 && turn(c,d,a)*turn(c,d,b)<=1e-9;
  }
  function contains(loop,[x,y]){
    let inside=false;
    for(let i=0,j=loop.length-1;i<loop.length;j=i++){
      const a=loop[i],b=loop[j];
      if((a[1]>y)!==(b[1]>y)&&x<(b[0]-a[0])*(y-a[1])/(b[1]-a[1])+a[0])inside=!inside;
    }
    return inside;
  }
  function move(parts,g,l,i,x,y){
    const loop=parts[g][l],n=loop.length,old=loop[i],prior=area(loop);
    const change=[q(x),q(y)];loop[i]=change;
    function valid(){
      if(prior*area(loop)<=0 || Math.abs(area(loop))<.002)return false;
      for(const edge of [(i+n-1)%n,i]){
        const a=loop[edge],b=loop[(edge+1)%n];
        if(Math.hypot(b[0]-a[0],b[1]-a[1])<.035)return false;
        for(const group of parts)for(const ring of group)for(let k=0;k<ring.length;k++){
          const c=ring[k],d=ring[(k+1)%ring.length];
          if(a===c||a===d||b===c||b===d)continue;
          if(touches(a,b,c,d))return false;
        }
      }
      const affected=parts[g],outer=affected.reduce((a,b)=>Math.abs(area(a))>Math.abs(area(b))?a:b);
      for(const hole of affected)if(hole!==outer&&!contains(outer,hole[0]))return false;
      for(const group of parts)if(group!==affected){
        const inside=(rings,pt)=>rings.reduce((odd,r)=>odd!==contains(r,pt),false);
        if(inside(group,change)||inside(affected,group[0][0]))return false;
      }
      return true;
    }
    if(!valid()){loop[i]=old;return false;}return true;
  }
  // Horizontal slabs pair boundary crossings by parity, retaining counters.
  // Both neighboring slabs use identical split points on each shared row.
  function cap(loopGroup, step, ceiling, field){
    const edges=[],boundsY=new Set(), xs=new Map();
    for(const loop of loopGroup)for(let i=0;i<loop.length;i++){
      const a=loop[i],b=loop[(i+1)%loop.length];
      boundsY.add(a[1]);if(!xs.has(a[1]))xs.set(a[1],[]);xs.get(a[1]).push(a[0]);
      if(a[1]!==b[1])edges.push(a[1]<b[1]?[a,b]:[b,a]);
    }
    const box=bounds([loopGroup]), hi=Math.min(box.top,ceiling);
    if(hi<=box.bottom)return [];
    boundsY.add(hi);
    if(field)for(const y of field.yCuts)if(y>box.bottom && y<hi)boundsY.add(y);
    if(step)for(let y=Math.ceil(box.bottom/step)*step;y<hi;y+=step)boundsY.add(q(y));
    const rows=[...boundsY].filter(y=>y<=hi).sort((a,b)=>a-b);
    const at=(e,y)=>q(e[0][0]+(y-e[0][1])*(e[1][0]-e[0][0])/(e[1][1]-e[0][1]));
    const xGrid=y=>field?field.xCuts(y):[];
    const split=rows.map(y=>{
      const all=new Set(xs.get(y)||[]);
      for(const e of edges)if(e[0][1]<=y&&y<=e[1][1])all.add(at(e,y));
      for(const x of xGrid(y))if(x>box.left&&x<box.right)all.add(x);
      if(step)for(let x=Math.ceil(box.left/step)*step;x<box.right;x+=step)all.add(q(x));
      return [...all].sort((a,b)=>a-b);
    });
    const faces=[];
    for(let k=1;k<rows.length;k++){
      const a=rows[k-1],b=rows[k],mid=(a+b)/2;
      const hits=edges.filter(e=>e[0][1]<mid&&e[1][1]>mid).sort((e,f)=>at(e,mid)-at(f,mid));
      for(let j=0;j+1<hits.length;j+=2){
        const l=hits[j],r=hits[j+1],la=at(l,a),lb=at(l,b),ra=at(r,a),rb=at(r,b);
        const breaks=[[la,lb]];
        if(step)for(let x=Math.ceil(Math.max(la,lb)/step)*step;x<Math.min(ra,rb);x+=step){
          const v=q(x);if(v>Math.max(la,lb)&&v<Math.min(ra,rb))breaks.push([v,v]);
        }
        // Both adjacent rows must contain each vertical cut to keep the cap watertight.
        if(field){
          const bottom=new Set(split[k-1]),used=new Set(breaks.map(v=>v[0]));
          for(const x of xGrid(mid))if(x>Math.max(la,lb)&&x<Math.min(ra,rb)&&bottom.has(x)&&split[k].includes(x)&&!used.has(x))breaks.push([x,x]);
          breaks.sort((a,b)=>a[0]-b[0]);
        }
        breaks.push([ra,rb]);
        for(let v=1;v<breaks.length;v++){
          const [al,bl]=breaks[v-1],[ar,br]=breaks[v];
          const row=(lo,hi,idx,y)=>[lo,...split[idx].filter(x=>x>lo&&x<hi),...(hi===lo?[]:[hi])].map(x=>[x,y]);
          const poly=row(al,ar,k-1,a).concat(row(bl,br,k,b).reverse());
          const center=[(al+ar+bl+br)/4,mid];
          for(let z=0;z<poly.length;z++){
            const v1=poly[z],v2=poly[(z+1)%poly.length];
            if(turn(center,v1,v2)>1e-12)faces.push([center,v1,v2]);
          }
        }
      }
    }
    return faces;
  }
  function position(x,y,z,axis,b,thick){
    return axis==='x'?[z-thick/2,x-b.cx,y-b.bottom]:[x-b.cx,y-b.cy,z];
  }
  function solid(parts,p,cut=Infinity,origin=bounds(parts)){
    const b=bounds(parts),side=p.axis==='x',thick=p.outlineHeight;
    const relief=MoldForms.active(p),step=relief?Math.max(p.pitch/5,Math.max(b.width,b.height)/80):0;
    const field=(p.marks?.length||p.clay?.length)?MoldEmboss.field(p,b):null;
    const faces=[],project=(v,z)=>position(v[0],v[1],z,p.axis,origin,thick);
    for(const group of parts){
      const tris=cap(group,step,side?origin.bottom+cut:Infinity,field), border=new Map(),vertices=new Map();
      function vertex(v){
        const key=v.join(',');if(!vertices.has(key)){
          const surface=Math.max(Math.min(.3,thick/2),thick+(relief?MoldForms.reliefAt(p,...v):0)+(field?field.lift(...v):0));
          vertices.set(key,{key,lo:project(v,0),hi:project(v,side?surface:Math.min(cut,surface))});
        }
        return vertices.get(key);
      }
      for(const tri of tris){
        const vs=tri.map(vertex);
        faces.push(vs.map(v=>v.hi),[vs[2].lo,vs[1].lo,vs[0].lo]);
        for(let i=0;i<3;i++){
          const a=vs[i],b=vs[(i+1)%3],key=a.key<b.key?a.key+'|'+b.key:b.key+'|'+a.key;
          if(border.has(key))border.delete(key);else border.set(key,[a,b]);
        }
      }
      for(const [a,b] of border.values())faces.push([a.lo,b.lo,b.hi],[a.lo,b.hi,a.hi]);
    }
    return faces;
  }
  return {imageSource,trace,bounds,move,solid,position,cap};
})();
