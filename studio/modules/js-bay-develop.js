/* Bay’s render settings are separate from the original media. */
((host) => {
 'use strict';
 const clamp = (value, low = 0, high = 1) => Math.min(high, Math.max(low, value));
 const defaults = () => ({
  exposure:0, contrast:0, highlights:0, shadows:0, whites:0, blacks:0,
  temperature:0, tint:0, vibrance:0, saturation:0, monochrome:false,
  curveShadows:0, curveMidtones:0, curveHighlights:0, grain:0, vignette:0, deband:0, debandDirection:'auto', bandMode:'adaptive', bandFrequency:5, bandPhase:0, bandWidth:100, bandAmplitude:15, bandReference:null, luminanceNoise:0, colorNoise:0, texture:0, clarity:0, sharpness:0, sharpRadius:1, sharpMask:25, highlightRecovery:0, lensDistortion:0, lensVignette:0, chromaticAberration:0, localMasks:[], mixer:{},
  crop:{x:0,y:0,w:1,h:1}, aspect:'free', rotation:0, straighten:0, flipX:false, flipY:false, strokes:[]
 });
 const copy = value => structuredClone(value);
 const normalize = e => ({...defaults(), ...e, crop:{...defaults().crop,...e?.crop}});
 const linear = new Float32Array(256);
 for(let i=0;i<256;i++){const v=i/255;linear[i]=v<=.04045?v/12.92:((v+.055)/1.055)**2.4;}
 function srgb(value){const v=clamp(value);return 255*(v<.0031308?v*12.92:1.055*v**(1/2.4)-.055);}
 function points(e){
  return [[0,0],[.25,clamp(.25 + e.curveShadows/260)],[.5,clamp(.5 + e.curveMidtones/260)],[.75,clamp(.75 + e.curveHighlights/260)],[1,1]];
 }
 function curve(x, stops) {
  const i=Math.min(3,Math.floor(clamp(x)*4)), [a,y]=stops[i], [,z]=stops[i+1];
  return y+(z-y)*clamp((x-a)*4);
 }
 const channels = {red:0,orange:30,yellow:60,green:120,aqua:180,blue:225,purple:275,magenta:320};
 function mixColor(r,g,b,active){
  const hi=Math.max(r,g,b),lo=Math.min(r,g,b),span=hi-lo;
  if(span<.002)return [r,g,b];
  let h=(hi===r?(g-b)/span:hi===g?2+(b-r)/span:4+(r-g)/span)*60;
  h=(h+360)%360;
  let l=(hi+lo)/2,s=span/(1-Math.abs(2*l-1)),dH=0,dS=0,dL=0;
  for(const [target, {hue=0,saturation=0,luminance=0}] of active){
   const distance=Math.abs(h-target),weight=clamp(1-Math.min(distance,360-distance)/42);
   dH+=hue*weight*.3;dS+=saturation*weight*.01;dL+=luminance*weight*.003;
  }
  h=((h+dH+360)%360)/60;s=clamp(s*(1+dS));l=clamp(l+dL);
  const c=(1-Math.abs(2*l-1))*s,x=c*(1-Math.abs(h%2-1)),m=l-c/2;
  return [[c,x,0],[x,c,0],[0,c,x],[0,x,c],[x,0,c],[c,0,x]][Math.floor(h)].map(v=>v+m);
 }
 const toneKeys=['exposure','contrast','highlights','shadows','whites','blacks','temperature','tint','vibrance','saturation','grain','vignette','curveShadows','curveMidtones','curveHighlights'];
 const extraKeys=['luminanceNoise','colorNoise','texture','clarity','sharpness','highlightRecovery','lensDistortion','lensVignette','chromaticAberration'];
 const hasTone=e=>e.deband||extraKeys.some(k=>e[k])||e.localMasks?.length||e.monochrome||toneKeys.some(key=>e[key])||Object.values(e.mixer).some(v=>Object.values(v).some(Boolean));
 const hasGeometry=e=>e.rotation||e.straighten||e.flipX||e.flipY||e.crop.w!==1||e.crop.h!==1;
 const isNeutral=settings=>{const e=normalize(settings);return !hasTone(e)&&!hasGeometry(e)&&!e.strokes.length;};
 function previewLimit(width,height,scale,dpr,native=false){
  const longest=Math.max(width,height);
  const safe=Math.min(1,16384/longest,Math.sqrt(60_000_000/(width*height)));
  if(native)return Math.max(1,Math.floor(longest*safe));
  return Math.max(1,Math.floor(longest*Math.min(safe,scale*Math.max(1,dpr))));
 }
 function bandEstimate(data,w,h,axis,reference=null){
 const horizontal=axis==='horizontal', length=horizontal?h:w, cross=horizontal?w:h;
 if(length<48||cross<48)return null;
 const n=Math.min(384,length), tiles=8, profiles=[], window=Float64Array.from({length:n},(_,i)=>.5-.5*Math.cos(2*Math.PI*(i+.5)/n)), weight=window.reduce((a,b)=>a+b,0);
 const median=values=>{const v=[...values].sort((a,b)=>a-b);return (v[(v.length-1)>>1]+v[v.length>>1])/2;};
 for(let t=0;t<tiles;t++){
  const p=new Float64Array(n);
  for(let i=0;i<n;i++){
   let sum=0,count=0;
   for(let k=0;k<16;k++){
    const u=Math.min(length-1,Math.floor((i+(k%4+.5)/4)*length/n));
    const lo=reference?clamp(horizontal?reference.x-reference.radius:reference.y-reference.radius):0,hi=reference?clamp(horizontal?reference.x+reference.radius:reference.y+reference.radius):1;
    const v=Math.min(cross-1,Math.floor((lo+(hi-lo)*(t+(k+.5)/16)/tiles)*cross));
    const j=4*(horizontal?u*w+v:v*w+u);
    if(data[j+3]<250)continue;
    const l=.2126*data[j]+.7152*data[j+1]+.0722*data[j+2];
    if(l<8||l>247)continue;
    sum+=Math.log(l);count++;
   }
   p[i]=count>=5?sum/count:NaN;
  }
  if(p.some(v=>!Number.isFinite(v)))continue;
  // Remove scene-wide illumination trends before looking for periodic exposure changes.
  const mid=(n-1)/2, mean=p.reduce((a,b)=>a+b,0)/n;
  let slope=0, denom=0;for(let i=0;i<n;i++){slope+=(i-mid)*(p[i]-mean);denom+=(i-mid)**2;}
  slope/=denom;
  for(let i=0;i<n;i++)p[i]-=mean+slope*(i-mid);
  profiles.push(p);
 }
 if(profiles.length<5)return null;
 let best=null;
 for(let f=2;f<=Math.min(28,n/8);f+=.25){
  const c=Float64Array.from({length:n},(_,i)=>Math.cos(2*Math.PI*f*(i+.5)/n)*window[i]);
  const s=Float64Array.from({length:n},(_,i)=>Math.sin(2*Math.PI*f*(i+.5)/n)*window[i]);
  const coeff=profiles.map(p=>{let x=0,y=0;for(let i=0;i<n;i++){x+=p[i]*c[i];y+=p[i]*s[i];}return [2*x/weight,2*y/weight];});
  const x=median(coeff.map(v=>v[0])),y=median(coeff.map(v=>v[1])),amp=Math.hypot(x,y);
  if(amp<.012)continue;
  const align=coeff.map(([a,b])=>(a*x+b*y)/(Math.max(1e-9,Math.hypot(a,b))*amp));
  const agreement=align.filter(v=>v>.7).length/profiles.length;
  const noise=median(coeff.map(([a,b])=>Math.hypot(a-x,b-y)));
  const coherence=amp/(amp+noise+1e-9);
  if(agreement<(reference?.x!=null?.625:.75)||coherence<(reference?.x!=null?.4:.53))continue;
  const score=amp*coherence*agreement;
  if(!best||score>best.score)best={axis,f,x,y,score};
 }
 if(!best)return null;
 best.profiles=profiles;best.window=window;best.weight=weight;
 const amp=Math.hypot(best.x,best.y), cap=Math.min(1,.24/amp);
 best.x*=cap;best.y*=cap;return best;
}
 function deband(data,w,h,strength=0,direction='auto',settings={}){
 const amount=Math.max(0,Math.min(1,Number(strength)/100||0));
 if(!amount)return data;
 const axes=direction==='horizontal'||direction==='vertical'?[direction]:['horizontal','vertical'];
 const candidates=settings.bandMode==='manual'?[]:axes.map(axis=>bandEstimate(data,w,h,axis,settings.bandReference)).filter(Boolean).sort((a,b)=>b.score-a.score);
 const band=settings.bandMode==='manual'?{axis:direction==='vertical'?'vertical':'horizontal',f:settings.bandFrequency||5,x:0,y:0}:candidates[0];if(!band)return data;
 const horizontal=band.axis==='horizontal',n=horizontal?h:w;
 const harmonics=[];
 if(settings.bandMode==='adaptive'&&band.profiles){
  const median=v=>{v.sort((a,b)=>a-b);return (v[(v.length-1)>>1]+v[v.length>>1])/2;};
  for(let f=band.f*2;f<=Math.min(28,band.f*4);f+=band.f){
   const m=band.window.length,coeff=band.profiles.map(p=>{let x=0,y=0;for(let i=0;i<m;i++){const a=2*Math.PI*f*(i+.5)/m;x+=p[i]*Math.cos(a)*band.window[i];y+=p[i]*Math.sin(a)*band.window[i];}return [2*x/band.weight,2*y/band.weight];});
   const x=median(coeff.map(v=>v[0])),y=median(coeff.map(v=>v[1])),amp=Math.hypot(x,y);
   if(amp>.012&&amp<Math.hypot(band.x,band.y)*.85&&coeff.filter(([a,b])=>(a*x+b*y)>amp*Math.hypot(a,b)*.65).length>=Math.ceil(coeff.length*.625))harmonics.push({f,x,y});
  }
 }
 const gain=Float32Array.from({length:n},(_,i)=>{const t=(i+.5)/n,phase=2*Math.PI*band.f*t;let signal=band.x*Math.cos(phase)+band.y*Math.sin(phase);
  if(settings.bandMode==='manual'){const wave=Math.cos(phase+(settings.bandPhase||0)*Math.PI/180);signal=Math.sign(wave)*Math.abs(wave)**(100/Math.max(20,settings.bandWidth||100))*(settings.bandAmplitude||0)/100;}
  else for(const h of harmonics){const a=2*Math.PI*h.f*t;signal+=h.x*Math.cos(a)+h.y*Math.sin(a);}
  return Math.exp(-amount*clamp(signal,-.65,.65));});
 for(let y=0;y<h;y++)for(let x=0;x<w;x++){
  const j=4*(y*w+x);if(!data[j+3])continue;
  const g=gain[horizontal?y:x];data[j]*=g;data[j+1]*=g;data[j+2]*=g;
 }
 return data;
}
 // Denoise in a luminance/opponent-color space. A prefiltered guide prevents
 // random color speckles from being treated as edges. Process overlapping strips
 // to keep working memory bounded on full-resolution camera photographs.
 function denoise(data,w,h,e,scale=1){
  const lumaAmount=clamp((e.luminanceNoise||0)/100),colorAmount=clamp((e.colorNoise||0)/100);
  if(!lumaAmount&&!colorAmount)return data;
  const lumaRadius=Math.max(.65,(.8+2.6*lumaAmount)*scale);
  const chromaRadius=Math.max(.8,(1.5+6.5*colorAmount)*scale);
  const halo=Math.ceil(8*Math.max(lumaRadius,chromaRadius)+5),strip=192;
  const src=new Uint8ClampedArray(data);
  // Two bidirectional separable passes approximate a wide bilateral filter in
  // linear time. Strong edges shorten the filter's effective radius.
  function smooth(plane,guide,rows,radius,threshold){
   const decay=Math.exp(-Math.SQRT2/Math.max(.5,radius));
   const lut=Float32Array.from({length:256},(_,i)=>Math.pow(decay,1+i/threshold));
   for(let pass=0;pass<2;pass++){
    for(let y=0;y<rows;y++){const off=y*w;for(let x=1;x<w;x++){const i=off+x,a=lut[Math.abs(guide[i]-guide[i-1])];plane[i]+=a*(plane[i-1]-plane[i]);}for(let x=w-2;x>=0;x--){const i=off+x,a=lut[Math.abs(guide[i]-guide[i+1])];plane[i]+=a*(plane[i+1]-plane[i]);}}
    for(let x=0;x<w;x++){for(let y=1;y<rows;y++){const i=y*w+x,a=lut[Math.abs(guide[i]-guide[i-w])];plane[i]+=a*(plane[i-w]-plane[i]);}for(let y=rows-2;y>=0;y--){const i=y*w+x,a=lut[Math.abs(guide[i]-guide[i+w])];plane[i]+=a*(plane[i+w]-plane[i]);}}
   }
  }
  for(let y0=0;y0<h;y0+=strip){
   const y1=Math.min(h,y0+strip),top=Math.max(0,y0-halo),bottom=Math.min(h,y1+halo),rows=bottom-top,n=rows*w;
   const luma=new Uint8Array(n),guide=new Uint8Array(n),plane=new Float32Array(n);
   for(let i=0;i<n;i++){const j=4*(top*w+i);luma[i]=Math.round(.2126*src[j]+.7152*src[j+1]+.0722*src[j+2]);}
   // Robust guide: an edge-aware cross average lowers guide noise but leaves
   // strong boundaries. Use the original center to reject dissimilar samples.
   for(let y=0;y<rows;y++)for(let x=0;x<w;x++){
    const i=y*w+x,v=luma[i];let sum=v*2,weight=2;
    if(x>0){const q=luma[i-1],a=1/(1+Math.abs(q-v)/22);sum+=q*a;weight+=a;}
    if(x+1<w){const q=luma[i+1],a=1/(1+Math.abs(q-v)/22);sum+=q*a;weight+=a;}
    if(y>0){const q=luma[i-w],a=1/(1+Math.abs(q-v)/22);sum+=q*a;weight+=a;}
    if(y+1<rows){const q=luma[i+w],a=1/(1+Math.abs(q-v)/22);sum+=q*a;weight+=a;}
    guide[i]=Math.round(sum/weight);
   }
   const first=(y0-top)*w,last=(y1-top)*w,count=last-first;
   const light=new Float32Array(count),red=new Float32Array(count);
   if(lumaAmount){plane.set(luma);smooth(plane,guide,rows,lumaRadius,7.5+6*lumaAmount);}
   for(let i=first;i<last;i++){const j=4*(top*w+i),actual=.2126*src[j]+.7152*src[j+1]+.0722*src[j+2];
    // Blend by amount, retaining more texture in strong high-frequency detail.
    light[i-first]=lumaAmount?actual+(plane[i]-actual)*lumaAmount:actual;
   }
   // Chroma can be smoothed substantially more than luma without blurring
   // edges in the luminance image. A narrower second pass supports local color.
   for(let channel=0;channel<2;channel++){
    const k=channel===0?0:2;
    for(let i=0;i<n;i++){const j=4*(top*w+i);plane[i]=src[j+k]-(.2126*src[j]+.7152*src[j+1]+.0722*src[j+2]);}
    if(colorAmount)smooth(plane,guide,rows,chromaRadius,5+4*colorAmount);
    for(let i=first;i<last;i++){
     const j=4*(top*w+i),actual=.2126*src[j]+.7152*src[j+1]+.0722*src[j+2],opponent=src[j+k]-actual;
     const cleaned=opponent+(plane[i]-opponent)*colorAmount;
     if(channel===0){red[i-first]=cleaned;continue;}
     if(!src[j+3])continue;
     const Y=light[i-first],R=Y+red[i-first],B=Y+cleaned,G=Y-(.2126*red[i-first]+.0722*cleaned)/.7152;
     data[j]=R;data[j+1]=G;data[j+2]=B;
    }
   }
  }
  return data;
 }
 function detailFilter(data,w,h,e,scale=1){
  denoise(data,w,h,e,scale);
  if(![e.texture,e.clarity,e.sharpness].some(Boolean))return data;
  // Sharpen the cleaned luminance, not the original noisy channels.
  const original=new Uint8ClampedArray(data),lum=i=>.2126*original[i]+.7152*original[i+1]+.0722*original[i+2];
  const rad=Math.max(1,Math.round((e.sharpRadius||1)*scale)),wide=Math.max(rad+1,Math.round(Math.max(w,h)/180));
  const sample=(x,y,dx,dy)=>4*(clamp(y+dy,0,h-1)*w+clamp(x+dx,0,w-1));
  for(let y=0;y<h;y++)for(let x=0;x<w;x++){
   const i=4*(y*w+x);if(!original[i+3])continue;const l=lum(i);
   const neighbors=[sample(x,y,-rad,0),sample(x,y,rad,0),sample(x,y,0,-rad),sample(x,y,0,rad)];
   const smooth=neighbors.reduce((a,j)=>a+lum(j),0)/4,edge=l-smooth,large=(lum(sample(x,y,-wide,0))+lum(sample(x,y,wide,0))+lum(sample(x,y,0,-wide))+lum(sample(x,y,0,wide)))/4;
   const mask=clamp((Math.abs(edge)-(e.sharpMask||0)*.12)/8);
   const delta=edge*((e.texture||0)/100+(e.sharpness||0)/100*mask)+(l-large)*(e.clarity||0)/160;
   for(let k=0;k<3;k++)data[i+k]=original[i+k]+delta;
  }
  return data;
 }
 function lensFilter(data,w,h,e){
  if(!e.lensDistortion&&!e.chromaticAberration)return;
  const src=new Uint8ClampedArray(data),k=(e.lensDistortion||0)/400,ca=(e.chromaticAberration||0)/10000;
  for(let y=0;y<h;y++)for(let x=0;x<w;x++){const u=(x+.5)/w-.5,v=(y+.5)/h-.5,r2=(u*u+v*v)*4,i=4*(y*w+x);for(let c=0;c<4;c++){const gain=1+k*r2+(c===0?ca:c===2?-ca:0)*r2;const xx=clamp((u*gain+.5)*w-.5,0,w-1),yy=clamp((v*gain+.5)*h-.5,0,h-1),x0=Math.floor(xx),y0=Math.floor(yy),x1=Math.min(w-1,x0+1),y1=Math.min(h-1,y0+1),a=xx-x0,b=yy-y0;data[i+c]=(src[4*(y0*w+x0)+c]*(1-a)+src[4*(y0*w+x1)+c]*a)*(1-b)+(src[4*(y1*w+x0)+c]*(1-a)+src[4*(y1*w+x1)+c]*a)*b;}}
 }
 function tone(data, e, width=0, height=0){
  const activeMixer=Object.entries(e.mixer).filter(([key,v])=>key in channels&&Object.values(v).some(Boolean)).map(([key,v])=>[channels[key],v]);
  if(!hasTone(e))return data;
  const gain=2**e.exposure, contrast=1+e.contrast*.008, stops=points(e);
  const exposure=Float32Array.from(linear, v=>srgb(v*gain)/255);
  const warm=e.temperature*.00145,tint=e.tint*.00115,sat=e.saturation/100, vibrance=e.vibrance/100;
  for(let i=0;i<data.length;i+=4){
   if(!data[i+3])continue;
   let r=exposure[data[i]],g=exposure[data[i+1]],b=exposure[data[i+2]];
   let l=r*.2126+g*.7152+b*.0722;
   const delta=(l-.5)*(contrast-1)+e.shadows*.003*Math.max(0,1-Math.abs(l-.22)*3.1)
    +e.highlights*.003*Math.max(0,1-Math.abs(l-.78)*3.1)+e.whites*.0035*l**4+e.blacks*.0035*(1-l)**4;
   r=curve(r+delta,stops);g=curve(g+delta,stops);b=curve(b+delta,stops);
   if(e.monochrome) r=g=b=r*.2126+g*.7152+b*.0722;
   else {
    r+=warm+tint*.45;g-=tint;b-=warm-tint*.4;
    l=r*.2126+g*.7152+b*.0722;
    const s=1+sat+vibrance*(1-clamp(Math.max(r,g,b)-Math.min(r,g,b)))*.8;
    r=clamp(l+(r-l)*s);g=clamp(l+(g-l)*s);b=clamp(l+(b-l)*s);
    if(activeMixer.length)[r,g,b]=mixColor(r,g,b,activeMixer);
   }
   const noise=e.grain?(((Math.imul(i+31,1597334677)>>>16)&255)/255-.5)*e.grain*.002:0;
   let edge=0;
   if(e.vignette&&width&&height){
    const pixel=i/4,x=pixel%width/(width/2)-1,y=Math.floor(pixel/width)/(height/2)-1;
    edge=clamp((x*x+y*y-.23)/1.77)*e.vignette*.006;
   }
   const hi=clamp((Math.max(r,g,b)-.55)/.45),recovery=(e.highlightRecovery||0)/100*.24*hi*hi;
   let local=0,localWarm=0;
   if(width&&height){const pixel=i/4,x=(pixel%width+.5)/width,y=(Math.floor(pixel/width)+.5)/height;const rr=(x-.5)**2+(y-.5)**2;
    edge-=(e.lensVignette||0)/100*rr*.5;
    for(const m of e.localMasks||[]){const dist=Math.hypot((x-m.x)/(m.radius||.15),(y-m.y)/(m.radius||.15)),q=clamp(1-dist),f=q*q*(3-2*q),weight=m.invert?1-f:f;local+=(m.exposure||0)*weight;localWarm+=(m.temperature||0)*weight*.00145;}
   }
   const lg=2**(local*.65);
   data[i]=clamp((r-recovery+localWarm)*lg+noise-edge)*255;data[i+1]=clamp((g-recovery)*lg+noise-edge)*255;data[i+2]=clamp((b-recovery-localWarm)*lg+noise-edge)*255;
  }
  return data;
 }
 function geometry(w,h,e, uncropped=false){
  const quarter=Math.abs((e.rotation/90)%2)===1, width=quarter?h:w, height=quarter?w:h;
  const angle=(e.rotation+e.straighten)*Math.PI/180;
  const straight=Math.abs(e.straighten)*Math.PI/180;
  const zoom=Math.max(Math.cos(straight)+Math.sin(straight)*width/height, Math.cos(straight)+Math.sin(straight)*height/width);
  const crop=uncropped?defaults().crop:e.crop;
  return {width,height,angle,zoom,crop,w:Math.max(1,Math.round(width*crop.w)),h:Math.max(1,Math.round(height*crop.h))};
 }
 function cropRect(x,y,w,h){
  w=clamp(w,.03,1);h=clamp(h,.03,1);
  return {x:clamp(x,0,1-w),y:clamp(y,0,1-h),w,h};
 }
 function setAspect(geometry, ratio, current){
  if(!ratio)return current;
  const target=ratio*geometry.height/geometry.width;
  let {w,h}=current;
  if(w/h>target)w=h*target;else h=w/target;
  return cropRect(current.x+(current.w-w)/2,current.y+(current.h-h)/2,w,h);
 }
 function sourcePoint(u,v,width,height,e){
  const g=geometry(width,height,e), x=(g.crop.x+u*g.crop.w-.5)*g.width, y=(g.crop.y+v*g.crop.h-.5)*g.height;
  const c=Math.cos(g.angle),s=Math.sin(g.angle);
  return {x:clamp(.5+(x*c+y*s)/(width*g.zoom)*(e.flipX?-1:1)),
          y:clamp(.5+(-x*s+y*c)/(height*g.zoom)*(e.flipY?-1:1))};
 }
 function applyStrokes(canvas, strokes){
  if(!strokes.length)return;
  const ctx=canvas.getContext('2d'),patch=document.createElement('canvas'),p=patch.getContext('2d');
  const w=canvas.width,h=canvas.height;
  for(const stroke of strokes){
   const radius=Math.max(2,Math.round(stroke.radius*Math.min(w,h))), diameter=radius*2;
   if(patch.width!==diameter){patch.width=patch.height=diameter;}
   const fade=p.createRadialGradient(radius,radius,radius*.38,radius,radius,radius);
   fade.addColorStop(0,'#000');fade.addColorStop(1,'#0000');
   for(const dab of stroke.dabs){
    const [dx,dy]=[dab.x*w,dab.y*h];
    const sx=clamp(dx+stroke.offset.x*w-radius,0,Math.max(0,w-diameter));
    const sy=clamp(dy+stroke.offset.y*h-radius,0,Math.max(0,h-diameter));
    p.globalCompositeOperation='source-over';p.clearRect(0,0,diameter,diameter);
    p.drawImage(canvas,sx,sy,diameter,diameter,0,0,diameter,diameter);
    p.globalCompositeOperation='destination-in';p.fillStyle=fade;p.fillRect(0,0,diameter,diameter);
    ctx.drawImage(patch,Math.round(dx-radius),Math.round(dy-radius));
   }
  }
 }
 function render(image, settings, {limit=0,uncropped=false,target=null}={}){
  const e=normalize(settings), iw=image.naturalWidth||image.width,ih=image.naturalHeight||image.height;
  const size=limit?Math.min(1,limit/Math.max(iw,ih)):1,w=Math.max(1,Math.round(iw*size)),h=Math.max(1,Math.round(ih*size));
  if(w*h>60_000_000||Math.max(w,h)>16384)throw Error('This photo exceeds the browser’s full-size canvas limit. You can download the original.');
  const g=geometry(w,h,e,uncropped), result=target||document.createElement('canvas');
  const identity=e.rotation===0&&!e.straighten&&!e.flipX&&!e.flipY&&g.crop.w===1&&g.crop.h===1;
  const base=identity?result:document.createElement('canvas');
  base.width=w;base.height=h;
  const ctx=base.getContext('2d',{willReadFrequently:true});
  ctx.imageSmoothingQuality='high';
  ctx.drawImage(image,0,0,w,h);
  if(hasTone(e)){
   const pixels=ctx.getImageData(0,0,w,h);
   if(e.deband)deband(pixels.data,w,h,e.deband,e.debandDirection,e);
   detailFilter(pixels.data,w,h,e,size);tone(pixels.data,e,w,h);lensFilter(pixels.data,w,h,e);ctx.putImageData(pixels,0,0);
  }
  applyStrokes(base,e.strokes);
  if(identity)return result;
  result.width=g.w;result.height=g.h;
  const out=result.getContext('2d');out.imageSmoothingQuality='high';
  out.translate(g.width*(.5-g.crop.x),g.height*(.5-g.crop.y));
  out.rotate(g.angle);out.scale(g.zoom*(e.flipX?-1:1),g.zoom*(e.flipY?-1:1));
  out.drawImage(base,-w/2,-h/2);
  base.width=base.height=0;
  return result;
 }
 const api={defaults,copy,normalize,clamp,points,tone,denoise,detailFilter,lensFilter,deband,bandEstimate,geometry,cropRect,setAspect,sourcePoint,render,channels,isNeutral,previewLimit};
 if(typeof module!=='undefined'&&module.exports)module.exports=api;
 else host.FervorBayDevelop=api;
})(typeof window!=='undefined'?window:globalThis);
