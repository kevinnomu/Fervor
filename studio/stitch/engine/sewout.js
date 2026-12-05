/* ---------- Realistic sew-out renderer ----------
   Fabric is drawn in millimetres, so the weave scales with zoom and moves with the design.
   Each stitch is a shaded, twisted thread sprite. Its sheen depends on the stitch direction
   relative to a fixed top-left light, as with real polyester and rayon thread. A blurred shadow
   layer seats the threads on the cloth. Short jumps the machine will not trim (below the
   jump-cut length, 3 mm by default on the 500E) are drawn as loose connecting threads. */
const FABRIC_WEAVES={'structured-cap':{kind:'twill',pitch:.3},woven:{kind:'plain',pitch:.28},knit:{kind:'knit',pitch:.55},fleece:{kind:'fleece',pitch:.5}};
const LIGHT_ANGLE=-Math.PI*.75;
let fabricTileCache=new Map();
function fabricTile(rgb,kind,px){
 const key=rgb.join(',')+'|'+kind+'|'+px.toFixed(2);if(fabricTileCache.has(key))return fabricTileCache.get(key);
 if(fabricTileCache.size>24)fabricTileCache.clear();
 const n=kind==='twill'?6:kind==='knit'?4:kind==='fleece'?1:6,size=Math.max(4,Math.round(px*n*(kind==='fleece'?24:1)));
 const t=document.createElement('canvas');t.width=size;t.height=size;const g=t.getContext('2d'),cell=size/(kind==='fleece'?24:n);
 g.fillStyle=tone(rgb,.86);g.fillRect(0,0,size,size);
 let seed=7;const rnd=()=>{seed=(seed*16807)%2147483647;return seed/2147483647;};
 if(kind==='fleece'){for(let i=0;i<size*size/9;i++){const x=rnd()*size,y=rnd()*size,r=.6+rnd()*cell*.5;g.fillStyle=rnd()>.5?`rgba(255,255,255,${.04+rnd()*.07})`:`rgba(0,0,0,${.03+rnd()*.06})`;g.beginPath();g.arc(x,y,r,0,7);g.fill();}}
 else if(kind==='knit'){
  // Stockinette: columns of V-shaped loops.
  for(let j=0;j<n;j++)for(let i=0;i<n;i++){const x=i*cell,y=j*cell;for(const side of [0,1]){const gr=g.createLinearGradient(x,y,x+cell,y+cell);gr.addColorStop(0,tone(rgb,1.08));gr.addColorStop(1,tone(rgb,.8));g.fillStyle=gr;g.beginPath();g.ellipse(x+cell*(side?.68:.32),y+cell*.5,cell*.24,cell*.46,(side?-1:1)*.42,0,7);g.fill();}}
 }else{
  // Plain weave or 2/1 twill: each crossing is a short shaded yarn float.
  for(let j=0;j<n;j++)for(let i=0;i<n;i++){const over=kind==='twill'?((i+j)%3)!==0:((i+j)%2)===0,x=i*cell,y=j*cell,v=.94+rnd()*.12;
   const gr=over?g.createLinearGradient(x,y,x,y+cell):g.createLinearGradient(x,y,x+cell,y);
   gr.addColorStop(0,tone(rgb,.86*v));gr.addColorStop(.45,tone(rgb,(over?1.06:1.0)*v));gr.addColorStop(1,tone(rgb,.84*v));g.fillStyle=gr;
   const inset=cell*.06;if(over)g.fillRect(x,y+inset,cell,cell-2*inset);else g.fillRect(x+inset,y,cell-2*inset,cell);}
  // Fibre noise breaks up the regular grid.
  for(let k=0;k<size*size/14;k++){g.fillStyle=rnd()>.5?'rgba(255,255,255,.05)':'rgba(0,0,0,.05)';g.fillRect(rnd()*size,rnd()*size,1+rnd()*cell*.6,.6);}
 }
 fabricTileCache.set(key,t);return t;}
function drawFabric(W,H,scale){
 const rgb=FABRIC_SWATCHES[previewFabric]||FABRIC_SWATCHES.linen,weave=FABRIC_WEAVES[$('fabric-type')?.value]||FABRIC_WEAVES.woven;
 ctx.fillStyle=`rgb(${rgb.join(',')})`;ctx.fillRect(0,0,W,H);
 const px=weave.pitch*scale;
 if(px>=1.6){const tile=fabricTile(rgb,weave.kind,px),pat=ctx.createPattern(tile,'repeat'),n=weave.kind==='twill'?6:weave.kind==='knit'?4:weave.kind==='fleece'?24:6;
  // Anchor the weave to the design origin so the cloth moves with the embroidery.
  if(pat.setTransform)pat.setTransform(new DOMMatrix().translate(display.cx,display.cy).scale(px*n/tile.width));
  ctx.save();ctx.globalAlpha=Math.min(.7,.3+px/14);ctx.fillStyle=pat;ctx.fillRect(0,0,W,H);ctx.restore();}
 const light=ctx.createLinearGradient(0,0,W,H);light.addColorStop(0,'rgba(255,255,255,.12)');light.addColorStop(.55,'rgba(255,255,255,0)');light.addColorStop(1,'rgba(0,0,0,.12)');ctx.fillStyle=light;ctx.fillRect(0,0,W,H);
 const vignette=ctx.createRadialGradient(W*.5,H*.45,Math.min(W,H)*.25,W*.5,H*.45,Math.max(W,H)*.75);vignette.addColorStop(0,'rgba(0,0,0,0)');vignette.addColorStop(1,'rgba(0,0,0,.14)');ctx.fillStyle=vignette;ctx.fillRect(0,0,W,H);}
// Kept for callers that still ask for a fabric canvas (e.g. PNG export of older code paths).
function wovenFabric(W,H){const c=document.createElement('canvas');c.width=W;c.height=H;return c;}
const SPRITE_L=64,SPRITE_BUCKETS=12;let spriteCache=new Map();
function threadSprite(rgb,bucket,variant,res){
 const key=rgb.join(',')+'|'+bucket+'|'+variant+'|'+res;let sp=spriteCache.get(key);if(sp)return sp;
 if(spriteCache.size>900)spriteCache.clear();
 const L=SPRITE_L,Wd=res,c=document.createElement('canvas');c.width=L;c.height=Wd;const g=c.getContext('2d');
 // Sheen: brightest when the thread runs perpendicular to the light direction.
 const theta=bucket/SPRITE_BUCKETS*Math.PI,sheen=Math.sin(theta-LIGHT_ANGLE)**2,vary=[.97,1,1.035][variant];
 const lum=(.299*rgb[0]+.587*rgb[1]+.114*rgb[2])/255,spec=(.22+.5*sheen)*(1-lum*.55);
 g.save();g.beginPath();g.roundRect?g.roundRect(0,0,L,Wd,Wd/2):g.rect(0,0,L,Wd);g.clip();
 const body=g.createLinearGradient(0,0,0,Wd);
 body.addColorStop(0,tone(rgb,.52*vary));body.addColorStop(.2,tone(rgb,(.82+.12*sheen)*vary));body.addColorStop(.42,tone(rgb,(1.02+.2*sheen)*vary));
 body.addColorStop(.62,tone(rgb,(.9+.06*sheen)*vary));body.addColorStop(.86,tone(rgb,.66*vary));body.addColorStop(1,tone(rgb,.46*vary));
 g.fillStyle=body;g.fillRect(0,0,L,Wd);
 // Plied twist: slanted fibre grooves and highlights along the thread.
 const step=Math.max(3,Wd*.85),phase=variant*step/3;g.lineWidth=Math.max(.6,Wd*.08);
 for(let x=-Wd-phase;x<L+Wd;x+=step){g.strokeStyle='rgba(0,0,0,.16)';g.beginPath();g.moveTo(x,Wd);g.lineTo(x+Wd*.75,0);g.stroke();g.strokeStyle=`rgba(255,255,255,${.05+.1*sheen})`;g.beginPath();g.moveTo(x+step*.45,Wd);g.lineTo(x+step*.45+Wd*.75,0);g.stroke();}
 // Specular stripe on the lit side.
 const hi=g.createLinearGradient(0,Wd*.22,0,Wd*.5);hi.addColorStop(0,'rgba(255,255,255,0)');hi.addColorStop(.5,`rgba(255,255,255,${spec})`);hi.addColorStop(1,'rgba(255,255,255,0)');g.fillStyle=hi;g.fillRect(0,Wd*.22,L,Wd*.28);
 // Thread ends dive into the fabric: darker and narrower at the needle points.
 const ends=g.createLinearGradient(0,0,L,0);ends.addColorStop(0,'rgba(0,0,0,.42)');ends.addColorStop(.12,'rgba(0,0,0,0)');ends.addColorStop(.88,'rgba(0,0,0,0)');ends.addColorStop(1,'rgba(0,0,0,.42)');g.fillStyle=ends;g.fillRect(0,0,L,Wd);
 g.restore();spriteCache.set(key,c);return c;}
// Store the lay of the yarn in RG and its rounded section in B. Both ends
// sink at needle penetrations. These measurements do not depend on thread dye.
const garmentYarnProfiles=new Map();
function garmentYarnProfile(bucket){
 if(garmentYarnProfiles.has(bucket))return garmentYarnProfiles.get(bucket);
 const c=document.createElement('canvas');c.width=64;c.height=24;
 const g=c.getContext('2d'),im=g.createImageData(c.width,c.height),theta=bucket*Math.PI/48;
 for(let y=0;y<c.height;y++)for(let x=0;x<c.width;x++){
  const t=(x+.5)/c.width,across=2*(y+.5)/c.height-1,tip=Math.min(1,Math.min(t,1-t)*18);
  const width=.57+.43*tip,section=Math.sqrt(Math.max(0,1-(across/width)**2));
  const h=section*(.25+.75*tip)*(.90+.10*Math.cos(2*Math.PI*(6*t+across*.58)));
  const k=(y*c.width+x)*4;
  im.data[k]=128+127*Math.cos(2*theta);im.data[k+1]=128+127*Math.sin(2*theta);
  im.data[k+2]=255*h;im.data[k+3]=Math.min(255,Math.max(0,(width-Math.abs(across))*1800));
 }
 g.putImageData(im,0,0);garmentYarnProfiles.set(bucket,c);return c;
}
let threadCache={key:'',events:null,count:0,layer:null,shadow:null,ox:0,oy:0,map:null};
function threadLuminance(rgb){return .299*rgb[0]+.587*rgb[1]+.114*rgb[2];}
function threadLighting(rgb,darkGrid){
 // Adapt low-contrast thread colors in the grid preview only.
 const luminance=threadLuminance(rgb);
 if(darkGrid){
  if(luminance>=148)return rgb;
  const lift=(148-luminance)/(255-luminance);
  return rgb.map(channel=>Math.round(channel+(255-channel)*lift));
 }
 if(luminance<=208)return rgb;
 return rgb.map(channel=>Math.round(channel*208/luminance));
}
function embroideryThread(block){
 return exportThreadHexes[block]||JefCore.threadHex?.(exportPalette[block]??palette[block]??1)||'#222321';
}
function previewThreadHex(block,darkGrid){
 if(window.FervorMVP?.enabled&&previewThread==='auto')return embroideryThread(block);
 if(previewThread==='custom')return previewCustom;
 if(THREAD_SWATCHES[previewThread])return THREAD_SWATCHES[previewThread];
 if(previewMode==='realistic')return embroideryThread(block);
 return THREAD_SWATCHES[previewThread]||THREAD_SWATCHES[darkGrid?'white':'charcoal'];
}
function realisticThreads(xy,renderCount,scale,darkGrid=false,textureOnly=false){
 const W=canvas.width,H=canvas.height,b=calcBounds(events),w=Math.max(1.1,Math.min(56,previewThickness*1.45*scale)),pad=Math.ceil(w*3+6);
 let lw=Math.ceil(b.w*scale)+pad*2,lh=Math.ceil(b.h*scale)+pad*2;const local=lw<=4200&&lh<=4200&&lw*lh<=12e6;
 if(!local){lw=W;lh=H;}
 const trimAt=Math.max(0,num('seq-trim')||3),hexes=exportThreadHexes.join(',')+'|'+exportPalette.join(','),fabricRgb=FABRIC_SWATCHES[previewFabric]||FABRIC_SWATCHES.linen;
 const fabricDark=previewMode==='realistic'&&threadLuminance(fabricRgb)<90;
 const key=[scale.toFixed(4),w.toFixed(2),previewThread,previewCustom,hexes,trimAt,previewMode,darkGrid,textureOnly,fabricDark,local?'L':display.cx.toFixed(1)+','+display.cy.toFixed(1),lw,lh].join('|');
 let cache=threadCache;
 const reuse=cache.events===events&&cache.key===key&&cache.layer&&renderCount>=cache.count;
 if(!reuse){const layer=document.createElement('canvas'),shadow=document.createElement('canvas');layer.width=shadow.width=lw;layer.height=shadow.height=lh;
  const ox=local?b.minx*scale-pad:0,oy=local?b.miny*scale-pad:0;
  const map=local?(x,y)=>({x:x*scale-ox,y:y*scale-oy}):(x,y)=>xy(x,y);
  if(textureOnly){
   layer.relief=document.createElement('canvas');layer.relief.width=lw;layer.relief.height=lh;
  }
  cache=threadCache={key,events,count:0,layer,shadow,ox,oy,map};}
 if(renderCount>cache.count){
  const c=cache.layer.getContext('2d'),sh=cache.shadow.getContext('2d'),map=cache.map;
  const blockColor=block=>{
   const rgb=hexToRgb(textureOnly&&previewThread==='auto'?embroideryThread(block):previewThreadHex(block,darkGrid));
   if(textureOnly)return rgb;
   return previewMode==='thread'&&previewThread==='auto'?threadLighting(rgb,darkGrid):rgb;
  };
  const res=w<=6?12:w<=14?24:w<=28?40:64;let block=0;for(let i=0;i<cache.count;i++)if(events[i].type==='color')block++;
  let rgb=blockColor(block),prior=null;
  for(let i=cache.count-1;i>=0;i--){const e=events[i];if(e.type==='color')break;if(e.type==='stitch'||e.type==='jump'){prior=e;break;}}
  sh.lineCap='round';sh.strokeStyle=fabricDark?'rgba(0,0,0,.75)':previewMode==='thread'?'rgba(0,0,0,.45)':'rgba(20,14,6,.55)';sh.lineWidth=w*1.15;sh.beginPath();
  for(let i=cache.count;i<renderCount;i++){const e=events[i];
   if(e.type==='color'){block++;rgb=blockColor(block);prior=null;continue;}
   if(!prior){prior=e;continue;}
   const dmm=Math.hypot(e.x-prior.x,e.y-prior.y);
   if(e.type==='jump'&&dmm>=trimAt&&trimAt>0){prior=e;continue;}
   const a=map(prior.x,prior.y),q=map(e.x,e.y),dx=q.x-a.x,dy=q.y-a.y,len=Math.hypot(dx,dy);prior=e;
   if(len<.05)continue;
   const loose=e.type==='jump',tw=loose?Math.max(.8,w*.55):w*(.94+((i*2654435761>>>0)%7)/70),ux=dx/len,uy=dy/len;
   // Shadow first, offset down-right (away from the light).
   sh.moveTo(a.x+w*.35,a.y+w*.5);sh.lineTo(q.x+w*.35,q.y+w*.5);
   let ang=Math.atan2(dy,dx);if(ang<0)ang+=Math.PI;const bucket=Math.round(ang/Math.PI*SPRITE_BUCKETS)%SPRITE_BUCKETS,variant=(i*7919)%3;
   const sp=threadSprite(rgb,bucket,variant,res),ext=Math.min(tw*.42,len*.5),L=len+ext*2;
   c.setTransform(ux*L/SPRITE_L,uy*L/SPRITE_L,-uy*tw/sp.height,ux*tw/sp.height,a.x-ux*ext,a.y-uy*ext);
   c.globalAlpha=loose?.85:1;c.drawImage(sp,0,-sp.height/2);
   if(textureOnly){
    const profile=garmentYarnProfile(Math.round(ang/Math.PI*48)%48),relief=cache.layer.relief.getContext('2d');
    relief.setTransform(ux*L/profile.width,uy*L/profile.width,-uy*tw/profile.height,ux*tw/profile.height,a.x-ux*ext,a.y-uy*ext);
    relief.drawImage(profile,0,-profile.height/2);
   }
  }
  c.setTransform(1,0,0,1,0,0);c.globalAlpha=1;sh.stroke();cache.count=renderCount;
 }
 if(textureOnly)return cache.layer;
 // A local layer is anchored to the design, so panning only moves where it is drawn.
 const dx=local?display.cx+cache.ox:0,dy=local?display.cy+cache.oy:0;
 ctx.save();ctx.globalAlpha=fabricDark?.7:.5;ctx.filter=`blur(${Math.max(.6,w*.45).toFixed(1)}px)`;ctx.drawImage(cache.shadow,dx,dy);ctx.restore();
 ctx.drawImage(cache.layer,dx,dy);
}
function garmentStamp(full=false){
 if(!events.length)return null;
 const count=full?events.length:simCursor;
 if(!count)return null;
 const key=[count,previewThread,previewCustom,previewThickness,exportThreadHexes.join(','),exportPalette.join(','),num('seq-trim')].join('|');
 if(stampCache?.events===events&&stampCache.key===key)return stampCache.value;
 const b=calcBounds(events),scale=Math.min(12,1600/Math.max(1,b.w,b.h));
 const layer=realisticThreads(null,count,scale,false,true);
 const image=layer.getContext('2d').getImageData(0,0,layer.width,layer.height);
 const relief=layer.relief.getContext('2d').getImageData(0,0,layer.width,layer.height);
 const value={canvas:layer,image,reliefCanvas:layer.relief,relief,width:layer.width/scale,height:layer.height/scale};
 stampCache={events,key,value};return value;
}
function syncViewButtons(){
 garmentView?.setVisible(previewMode==='garment');
 if(previewMode!=='garment'&&$('zoom-value'))$('zoom-value').textContent=Math.round(viewZoom*100)+'%';
 stitchPreview=previewMode!=='artwork';
 document.querySelectorAll('#stitch-lab .view-switch [data-view]').forEach(b=>{
  b.setAttribute('aria-pressed',String(b.dataset.view===previewMode));
 });
 $('preview-fabric-field').hidden=previewMode!=='realistic';
 $('preview-thread-field').hidden=!['thread','realistic','garment'].includes(previewMode);
 $('preview-custom-field').hidden=!['thread','realistic','garment'].includes(previewMode)||previewThread!=='custom';
 $('preview-original-field').hidden=true;
 $('preview-original').disabled=!sourceImage;
 $('preview-caption').textContent=window.FervorScreen?.active?(previewMode==='garment'?'Print on a three-dimensional garment':'Print artwork and ink separations'):STITCH_PREVIEW_LABELS[previewMode];
 render();
}
function downloadPreviewPng(){cleanCapture=true;render();canvas.toBlob(blob=>{cleanCapture=false;render();if(blob)download(blob,filename('png'),'image/png');else alertMessage('Could not generate preview PNG.',true);},'image/png');}

function sequenceOverlayEntries(){
 const entries=[],seen=new Set();
 for(const e of events){
  if(e.type==='color'||e.ownerId===null||e.ownerId===undefined)continue;
  const key=e.orderKey||String(e.ownerId);
  if(seen.has(key))continue;
  seen.add(key);
  entries.push({index:entries.length+1,x:e.x,y:e.y});
 }
 return entries;
}
function drawHoopOverlay(xy,scale){
 const dims=PHYSICAL_HOOPS[selectedMachineHoop]||PHYSICAL_HOOPS.RE20b;
 const left=display.cx-dims[0]*scale/2,top=display.cy-dims[1]*scale/2,w=dims[0]*scale,h=dims[1]*scale;
 ctx.save();
 ctx.setLineDash(previewMode==='realistic'?[10,6]:[8,5]);
 ctx.lineWidth=previewMode==='realistic'?2.2:1.5;
 ctx.strokeStyle=previewMode==='realistic'?'rgba(18,194,99,.95)':(document.body.classList.contains('fv-theme-dark')?'rgba(255,255,255,.86)':'#12c263');
 if(selectedMachineHoop==='Large oval'){ctx.beginPath();ctx.ellipse(left+w/2,top+h/2,w/2,h/2,0,0,Math.PI*2);ctx.stroke();}else ctx.strokeRect(left,top,w,h);
 const tag=`${selectedMachineHoop} · ${dims[0]} × ${dims[1]} mm`;
 ctx.font='bold 12px Calibri, Arial, sans-serif';
 const pad=7,tw=ctx.measureText(tag).width+pad*2,th=22;
 const tx=Math.max(8,Math.min(left,w+left-tw));
 // Keep the label clear of the floating controls over the canvas.
 const cr=canvas.getBoundingClientRect(),k=cr.width?canvas.width/cr.width:1;let clear=54;
 for(const ov of document.querySelectorAll('#stitch-lab .sl-ov-tl,#stitch-lab .sl-ov-tr')){const o=ov.getBoundingClientRect();if(!o.height)continue;const x0=(o.left-cr.left)*k,x1=(o.right-cr.left)*k;if(x1>tx&&x0<tx+tw)clear=Math.max(clear,(o.bottom-cr.top)*k+6);}
 const ty=Math.max(clear,top-th-6);
 ctx.fillStyle='rgba(0,0,0,.76)';
 ctx.fillRect(tx,ty,tw,th);
 ctx.strokeStyle=document.body.classList.contains('fv-theme-dark')&&previewMode!=='realistic'?'rgba(255,255,255,.88)':'rgba(18,194,99,.9)';
 ctx.setLineDash([]);ctx.lineWidth=1;ctx.strokeRect(tx+.5,ty+.5,tw-1,th-1);
 ctx.fillStyle='#f4fff7';
 ctx.fillText(tag,tx+pad,ty+15);
 ctx.restore();
}
function drawSequenceOverlay(xy){
 const entries=sequenceOverlayEntries();
 if(!entries.length)return;
 ctx.save();
 ctx.font='bold 12px Calibri, Arial, sans-serif';
 ctx.textAlign='center';ctx.textBaseline='middle';
 for(const item of entries){
  const p=xy(item.x,item.y),r=11;
  ctx.fillStyle='rgba(0,0,0,.80)';ctx.beginPath();ctx.arc(p.x,p.y,r,0,Math.PI*2);ctx.fill();
  ctx.strokeStyle='rgba(255,70,70,.95)';ctx.lineWidth=2;ctx.beginPath();ctx.arc(p.x,p.y,r,0,Math.PI*2);ctx.stroke();
  ctx.fillStyle='#fff';ctx.fillText(String(item.index),p.x,p.y+0.5);
 }
 const legend='Embroidery order';
 const pad=8,lh=24,lw=ctx.measureText(legend).width+pad*2;
 ctx.fillStyle='rgba(0,0,0,.76)';ctx.fillRect(14,14,lw,lh);
 ctx.strokeStyle='rgba(255,70,70,.95)';ctx.lineWidth=1;ctx.strokeRect(14.5,14.5,lw-1,lh-1);
 ctx.fillStyle='#fff';ctx.textAlign='left';ctx.fillText(legend,14+pad,26);
 ctx.restore();
}

function render(){borderBoundsCache=null;let W=canvas.width,H=canvas.height,s=getSettings();
 if(previewMode==='garment'&&garmentView){garmentView.draw(ctx,W,H,window.FervorScreen?.active?window.FervorScreen.stamp(garmentStamp()):garmentStamp());return;}const fvDarkCanvas=document.body.classList.contains('fv-theme-dark')&&previewMode!=='realistic';const draftStyle=previewMode!=='realistic'&&document.body.classList.contains('fv-theme-art-light')?getComputedStyle(canvas):null;
 ctx.clearRect(0,0,W,H);if(previewMode!=='realistic'){ctx.fillStyle=draftStyle?draftStyle.getPropertyValue('--sl-paper').trim():(fvDarkCanvas?(document.body.classList.contains('fv-theme-art')?getComputedStyle(document.body).getPropertyValue('--fx-bg').trim()||'#211b17':'#090909'):'#fff');ctx.fillRect(0,0,W,H);}
 let b=calcBounds(events),visualWidth=mode==='image'?s.width:Math.max(1,s.width),visualHeight=mode==='image'?s.width*(maskCanvas.height/Math.max(maskCanvas.width,1)):s.width*(originalBounds.height/Math.max(originalBounds.width,1));
 let extent=Math.max(Math.max(b.w,visualWidth),48),eHeight=Math.max(Math.max(b.h,visualHeight),24);
 let scale=Math.min(Math.max(1,W-75)/Math.max(extent+12,90),Math.max(1,H-75)/Math.max(eHeight+12,55))*viewZoom;display={scale,cx:W/2+viewPan.x,cy:H/2+viewPan.y};window.FervorCanvasMetrics={scale,cx:display.cx,cy:display.cy,canvasWidth:W,canvasHeight:H};window.dispatchEvent(new Event('fervor:canvas-painted'));
 if(window.FervorScreen?.active&&previewMode!=='garment'){window.FervorScreen.paint(ctx,W,H,display);return;}
 const xy=(x,y)=>({x:display.cx+x*scale,y:display.cy+y*scale});
 if(previewMode==='realistic')drawFabric(W,H,scale);
 // The drafting grid follows the design scale in all fabric-free views.
 if(previewMode!=='realistic'){ctx.save();ctx.strokeStyle=draftStyle?draftStyle.getPropertyValue('--sl-grid').trim():(fvDarkCanvas?'rgba(255,255,255,.15)':'#ededed');ctx.lineWidth=1;
 const gridStep=Math.max(10,Math.ceil(9/Math.max(.01,scale)/10)*10);for(let x=Math.floor((0-display.cx)/scale/gridStep)*gridStep;x<=Math.ceil((W-display.cx)/scale/gridStep)*gridStep;x+=gridStep){let x0=xy(x,0).x;ctx.beginPath();ctx.moveTo(x0,0);ctx.lineTo(x0,H);ctx.stroke();}
 for(let y=Math.floor((0-display.cy)/scale/gridStep)*gridStep;y<=Math.ceil((H-display.cy)/scale/gridStep)*gridStep;y+=gridStep){let y0=xy(0,y).y;ctx.beginPath();ctx.moveTo(0,y0);ctx.lineTo(W,y0);ctx.stroke();}
 // Center axes
 ctx.strokeStyle=draftStyle?draftStyle.getPropertyValue('--sl-grid-major').trim():(fvDarkCanvas?'rgba(255,255,255,.36)':'#cccccc');let o=xy(0,0);ctx.beginPath();ctx.moveTo(o.x-11,o.y);ctx.lineTo(o.x+11,o.y);ctx.moveTo(o.x,o.y-11);ctx.lineTo(o.x,o.y+11);ctx.stroke();ctx.restore();}
 if(mode==='image'){
  const preparing=previewMode==='artwork'&&!!document.querySelector('#stitch-lab.sl-guided[data-guide-step="prepare"]');
  const image=previewMode==='artwork'?(preparing&&sourceImage?sourceImage:maskCanvas):previewMode==='stitches'&&s.showArt?(sourceImage||maskCanvas):null;
  if(image){ctx.save();ctx.translate(display.cx+s.offsetX*scale,display.cy+s.offsetY*scale);ctx.rotate(s.angle*Math.PI/180);
   ctx.globalAlpha=previewMode==='artwork'?1:.20;
   ctx.filter='none';
   const dest=[-visualWidth*scale/2,-visualHeight*scale/2,visualWidth*scale,visualHeight*scale];
   if(image===sourceImage&&sourceFrame){const f=sourceFrame,w=image.naturalWidth,h=image.naturalHeight;ctx.drawImage(image,f.u*w,f.v*h,f.uw*w,f.vh*h,...dest);}
   else ctx.drawImage(image,...dest);ctx.restore();
   if(previewMode==='artwork'&&!cleanCapture){ctx.save();ctx.font='12px monospace';const legend=preparing?($('fv23-invert')?.checked?'Source artwork · light areas stitch':'Source artwork · dark areas stitch'):'Black mask = stitched area';
    ctx.fillStyle='#fff';ctx.fillRect(12,H-26,ctx.measureText(legend).width+14,20);ctx.fillStyle='#111';ctx.textBaseline='middle';ctx.fillText(legend,19,H-16);ctx.restore();}}
 }
 if(previewMode!=='realistic'&&mode==='image'&&selectedObject>0&&componentMap&&objects[selectedObject-1]){
 const obj=objects[selectedObject-1],bb=obj.bb;
 ctx.save();ctx.translate(display.cx+s.offsetX*scale,display.cy+s.offsetY*scale);ctx.rotate(s.angle*Math.PI/180);
 ctx.strokeStyle=selectionInk();ctx.globalAlpha=.6;ctx.lineWidth=1.2;ctx.setLineDash([4,4]);
 let midx=(obj.cx/maskCanvas.width-.5)*visualWidth*scale,midy=(obj.cy/maskCanvas.height-.5)*visualHeight*scale;
 ctx.translate(midx+(obj.dx||0)*scale,midy+(obj.dy||0)*scale);ctx.scale((obj.scale||100)/100,(obj.scale||100)/100);ctx.translate(-midx,-midy);
 ctx.strokeRect((bb[0]/maskCanvas.width-.5)*visualWidth*scale,(bb[1]/maskCanvas.height-.5)*visualHeight*scale,(bb[2]-bb[0]+1)/maskCanvas.width*visualWidth*scale,(bb[3]-bb[1]+1)/maskCanvas.height*visualHeight*scale);ctx.restore();}
 if(events.length&&(previewMode==='realistic'||previewMode==='thread')){
  realisticThreads(xy,simCursor,scale,previewMode==='thread'&&fvDarkCanvas);
 }
 if(events.length&&previewMode==='stitches'){ctx.save();ctx.lineWidth=1.15;let last=null,colorIndex=0;const colors=fvDarkCanvas?['#f7f7f7','#e4b99f','#a8cbef','#e7d399']:['#101d17','#a6513c','#466b86','#a28536'];
 let currentColor=threadPreviewHex(0,fvDarkCanvas)||colors[0];ctx.strokeStyle=currentColor;ctx.beginPath();
 let drawn=0,drawLimit=simCursor;for(let e of events){if(drawn++>=drawLimit)break;if(e.type==='color'){ctx.stroke();ctx.beginPath();last=null;colorIndex++;currentColor=threadPreviewHex(colorIndex,fvDarkCanvas)||colors[colorIndex%colors.length];ctx.strokeStyle=currentColor;continue;}
  let p=xy(e.x,e.y);
  if(last&&e.type==='stitch'){ctx.lineTo(p.x,p.y);}else{ctx.stroke();ctx.beginPath();ctx.moveTo(p.x,p.y);}
  last=e;
 }
 ctx.stroke();ctx.restore();
 if(s.showJumps)drawTravelPaths(xy,simCursor);
 }

 if(!cleanCapture&&simCursor>0&&simCursor<events.length&&previewMode!=='artwork'){
  let n=simCursor-1;while(n>=0&&events[n].type==='color')n--;
  if(n>=0){const pos=xy(events[n].x,events[n].y);ctx.save();ctx.lineWidth=1.8;ctx.strokeStyle='#ff7f24';ctx.fillStyle='#ffffff';ctx.beginPath();ctx.arc(pos.x,pos.y,6.2,0,Math.PI*2);ctx.fill();ctx.stroke();ctx.beginPath();ctx.moveTo(pos.x-11,pos.y);ctx.lineTo(pos.x-6,pos.y);ctx.moveTo(pos.x+6,pos.y);ctx.lineTo(pos.x+11,pos.y);ctx.moveTo(pos.x,pos.y-11);ctx.lineTo(pos.x,pos.y-6);ctx.moveTo(pos.x,pos.y+6);ctx.lineTo(pos.x,pos.y+11);ctx.stroke();ctx.restore();}
 }
 if(!cleanCapture)drawDensityMap(xy,scale);
 if(!cleanCapture&&s.showHoop)drawHoopOverlay(xy,scale);
 if(!cleanCapture&&s.showSequence)drawSequenceOverlay(xy);
 // Artwork preview shares the paths and dimensions used for embroidery.
 if(previewMode==='artwork')for(const t of textLayers){
  const geom=textRaster(t),move=textTransform(t);
  const draw=pts=>{pts.forEach((pt,i)=>{const p=xy(pt.x,pt.y);if(i)ctx.lineTo(p.x,p.y);else ctx.moveTo(p.x,p.y);});};
  ctx.save();ctx.fillStyle=ctx.strokeStyle=selectionInk();ctx.lineWidth=Math.max(1,scale*.28);ctx.lineCap='round';ctx.lineJoin='round';
  if(geom.paths){ctx.beginPath();geom.paths.forEach(path=>draw(path.map(move)));ctx.stroke();}
  else for(const rings of textRegions(t)){ctx.beginPath();rings.forEach(draw);ctx.fill('evenodd');}
  ctx.restore();
 }
 if(previewMode!=='realistic')renderTextSelections(scale);
 // manual shapes and node editing
 if(previewMode!=='realistic'&&(activeStroke||manual.length)){ctx.save();ctx.strokeStyle='#0c7c79';ctx.lineWidth=2;ctx.fillStyle='#0c7c79';const arr=activeStroke?[...manual,activeStroke]:manual;
 arr.forEach((stroke,idx)=>{let ps=stroke.map(p=>manualToWorld(p,visualWidth,visualHeight,s)).map(p=>xy(p.x,p.y));if(!ps.length)return;ctx.beginPath();ctx.moveTo(ps[0].x,ps[0].y);for(let i=1;i<ps.length;i++)ctx.lineTo(ps[i].x,ps[i].y);ctx.stroke();ps.forEach((pt,j)=>{let selected=selectedNode&&selectedNode.i===idx&&selectedNode.j===j;ctx.beginPath();ctx.arc(pt.x,pt.y,selected?5:3,0,Math.PI*2);ctx.fill();});});ctx.restore();}
 if(!cleanCapture&&tool!=='nodes')drawLayerSelection(xy,scale);if(!cleanCapture)fvNodeDraw(xy);
 if(typeof drawPartReview==='function'&&!cleanCapture)drawPartReview(xy);
 if(typeof drawNotes==='function')drawNotes(xy);
 }
window.addEventListener('fervor:theme-change',()=>{try{render();}catch(_){}});
function toWorld(ev){let rect=canvas.getBoundingClientRect();return {x:(ev.clientX-rect.left)*canvas.width/rect.width/display.scale-display.cx/display.scale,y:(ev.clientY-rect.top)*canvas.height/rect.height/display.scale-display.cy/display.scale};}
function worldToNormalized(wp){let s=getSettings(),local=fromWorld(wp.x,wp.y,s),width=s.width,height=mode==='image'?s.width*maskCanvas.height/Math.max(maskCanvas.width,1):s.width*(originalBounds.height/originalBounds.width);return {u:local.x/width,v:local.y/height};}
function pushUndo(){if(mode!=='image')return;undoStack.push(maskCanvas.toDataURL('image/png'));if(undoStack.length>15)undoStack.shift();redoStack=[];noteUndoKind('mask');}
async function undo(){if(!undoStack.length)return;redoStack.push(maskCanvas.toDataURL('image/png'));const src=undoStack.pop();let im=await imageFrom(src);maskCtx.clearRect(0,0,maskCanvas.width,maskCanvas.height);maskCtx.drawImage(im,0,0);maskVersion++;queueRebuild();}
async function redo(){if(!redoStack.length)return;undoStack.push(maskCanvas.toDataURL('image/png'));let im=await imageFrom(redoStack.pop());maskCtx.clearRect(0,0,maskCanvas.width,maskCanvas.height);maskCtx.drawImage(im,0,0);maskVersion++;queueRebuild();}
function brushAt(wp){let s=getSettings(),p=worldToNormalized(wp),x=(p.u+.5)*maskCanvas.width,y=(p.v+.5)*maskCanvas.height;maskCtx.fillStyle=tool==='brush'?'#000':'#fff';maskCtx.beginPath();maskCtx.arc(x,y,s.brushSize/2,0,Math.PI*2);maskCtx.fill();maskVersion++;render();}
function pickNode(wp){let s=getSettings(),w=s.width,h=mode==='image'?s.width*maskCanvas.height/Math.max(maskCanvas.width,1):s.width*(originalBounds.height/originalBounds.width),best=null;
 manual.forEach((stroke,i)=>stroke.forEach((p,j)=>{let a=manualToWorld(p,w,h,s),d=dist(a,wp);if(d<1.8&&(best===null||d<best.d))best={i,j,d};}));return best;}
function startMarquee(wp,e){focusedOrderPart=null;marquee={start:wp,end:wp,additive:!!(e.shiftKey||e.metaKey||e.ctrlKey)};canvas.setPointerCapture(e.pointerId);render();}
function finishMarquee(){
 if(!marquee)return;
 const m=marquee;marquee=null;
 const rect={minx:Math.min(m.start.x,m.end.x),maxx:Math.max(m.start.x,m.end.x),miny:Math.min(m.start.y,m.end.y),maxy:Math.max(m.start.y,m.end.y)};
 if(!m.additive)selectedParts.clear();
 if(rect.maxx-rect.minx>.4&&rect.maxy-rect.miny>.4){
  const candidates=[...textLayers.map((L,id)=>({kind:'text',L,id})).filter(p=>!p.L.hidden),...jefLayers.filter(x=>!x.hidden).map(L=>({kind:'jef',id:L.id,L})),...(mode==='image'?objects.filter(x=>x.enabled).map(L=>({kind:'raster',id:L.id,L})):[])];
  for(const p of candidates){const b=partBounds(p);if(b.maxx>=rect.minx&&b.minx<=rect.maxx&&b.maxy>=rect.miny&&b.miny<=rect.maxy)selectedParts.add(partKey(p.kind,p.id));}
 }
 selectionSync();refreshLayerList();render();
 if(selectedParts.size>0)setStatus(`${selectedParts.size} parts selected`,'success');
}

// The path editor edits source geometry, so rebuild, simulation and export share the result.
let fvNodeSelection=null,fvNodeDrag=null,fvNodeRound=false,fvNodeRadius=4,fvNodeStrength=.35,fvNodePointer=null;
function fvNodeRecord(){
 if(!fvNodeSelection)return null;const n=fvNodeSelection,L=n.kind==='raster'?objects.find(o=>o.id===n.id):jefLayers.find(o=>o.id===n.id);
 if(!L||(n.kind==='raster'?!L.enabled:L.hidden))return null;
 const paths=n.kind==='raster'?L.fvNodeRings:(L.fvSource?.rings||L.paths),path=paths?.[n.ring];
 return path?{...n,node:Math.max(0,Math.min(n.node,path.length-1)),L,paths,path,shape:n.kind==='raster'||!!L.fvSource}:null;
}
function fvNodeWorld(p,r){
 if(r.kind==='jef')return layerPointWorld(p,r.L);
 const s=getSettings(),w=s.width,h=w*maskCanvas.height/maskCanvas.width,L=r.L,c={x:(L.cx/maskCanvas.width-.5)*w,y:(L.cy/maskCanvas.height-.5)*h},z=(L.scale||100)/100;
 return transformPoint({x:c.x+(p.x*w-c.x)*z*(L.stretchX||1)+(L.dx||0),y:c.y+(p.y*h-c.y)*z*(L.stretchY||1)+(L.dy||0)},0,0,s);
}
function fvNodeLocal(p,r){
 const s=getSettings(),q=fromWorld(p.x,p.y,s),L=r.L;
 if(r.kind==='jef'){
  const k=mode==='jef'?s.width/originalBounds.width:1,c=L.center||{x:0,y:0},a=-(L.rotation||0)*Math.PI/180,x=q.x/k-c.x-(L.dx||0),y=q.y/k-c.y-(L.dy||0);
  return {x:c.x+(x*Math.cos(a)-y*Math.sin(a))/(L.scaleX||1),y:c.y+(x*Math.sin(a)+y*Math.cos(a))/(L.scaleY||1)};
 }
 const w=s.width,h=w*maskCanvas.height/maskCanvas.width,c={x:(L.cx/maskCanvas.width-.5)*w,y:(L.cy/maskCanvas.height-.5)*h},z=(L.scale||100)/100;
 return {x:(c.x+(q.x-c.x-(L.dx||0))/(z*(L.stretchX||1)))/w,y:(c.y+(q.y-c.y-(L.dy||0))/(z*(L.stretchY||1)))/h};
}
function fvNodeClosed(r){return r.shape&&r.path.length>3&&dist(r.path[0],r.path.at(-1))<1e-7;}
function fvNodeSet(r,i,p){const closed=fvNodeClosed(r),last=r.path.length-1;r.path[i]=p;if(closed&&i===0)r.path[last]={...p};else if(closed&&i===last)r.path[0]={...p};}
function fvNodeCommit(){const r=fvNodeRecord();if(r?.L.fvSource){if(r.L.fvSource.curves){r.L.fvSource.curves[r.ring]=fvFitContour(r.path);r.L.fvSource.curveOrigin='edited-contour';}delete r.L.fvSource.oval;delete r.L.fvSource.nomuProfile;r.L.fvRecipe.nomuReference=false;fvRegenerateLayer(r.L);}fvNodeDrag=null;refreshLayerList();rebuild();fvNodeUI();}
function fvStartPart(){
 const parts=selectedPartRecords();
 return parts.length===1?parts[0]:null;
}
function fvStartEditable(r){return r&&(r.kind==='raster'?r.L.enabled:!!r.L.fvSource);}
function fvStartAnchor(r){return r?.kind==='raster'?r.L.startPoint:r?.L.fvRecipe?.startPoint;}
function fvUpdateStart(part,point){
 if(!fvStartEditable(part))return;
 captureLayerUndo();
 if(part.kind==='raster')part.L.startPoint=point;
 else{
  part.L.fvRecipe={...part.L.fvRecipe,startPoint:point};
  fvRegenerateLayer(part.L);
 }
 rebuild();
}
function fvStartClick(wp){
 if(!fvNodeChoose(wp)){
  setStatus('Click an artwork edge or stitch path to select its part.');return;
 }
 const r=fvNodeRecord();
 if(!fvStartEditable(r)){setStatus('This imported part preserves the original needle order.');return;}
 const hit=fvNearestOnRings([r.path.map(p=>fvNodeWorld(p,r))],wp);
 if(hit)fvUpdateStart(r,fvNodeLocal(hit.q,r));
}
function fvStartCurrentNode(){
 const r=fvNodeRecord();
 if(!fvStartEditable(r))return;
 fvUpdateStart(r,{...r.path[r.node]});
 setTool('start');
}
function fvStartDraw(xy){
 const r=fvStartPart(),key=r?(r.kind==='raster'?'shape:':'jef:')+r.id:null;
 let first=null,last=null;
 for(const e of events){
  if(e.type==='color'||key&&e.orderKey!==key)continue;
  first??=e;last=e;
 }
 const detail=$('fv-start-status');
 const anchor=fvStartAnchor(r);
 detail.textContent=!first?'Add stitches to see their start and finish.':
  !r?'Design start and finish · click a part edge to choose its entry.':
  !fvStartEditable(r)?'Original stitch order · view only.':
  anchor?'Custom entry · marker shows the actual stitch start.':'Automatic entry · click the part edge to change it.';
 $('fv-start-reset').disabled=!anchor||!fvStartEditable(r);
 if(!first)return;
 const pixelRatio=canvas.width/Math.max(1,canvas.getBoundingClientRect().width);
 function marker(p,label,color,xOffset){
  const q=xy(p.x,p.y),radius=5*pixelRatio;
  ctx.beginPath();ctx.arc(q.x,q.y,radius,0,Math.PI*2);
  ctx.fillStyle=color;ctx.fill();ctx.strokeStyle='#18120f';ctx.lineWidth=2*pixelRatio;ctx.stroke();
  ctx.font=`600 ${11*pixelRatio}px "Courier New",monospace`;
  ctx.textAlign=xOffset>0?'left':'right';ctx.textBaseline='middle';
  ctx.lineWidth=3*pixelRatio;ctx.strokeText(label,q.x+xOffset*pixelRatio,q.y);
  ctx.fillText(label,q.x+xOffset*pixelRatio,q.y);
 }
 ctx.save();
 marker(last,'Finish','#ffcb83',-10);
 marker(first,'Start','#9be4f3',10);
 ctx.restore();
}
function fvNodeUI(){const tray=$('fv-node-tray');if(!tray)return;tray.hidden=tool!=='nodes';$('fv-start-tray').hidden=tool!=='start';const r=fvNodeRecord();$('fv-node-start').disabled=!fvStartEditable(r);$('fv-node-status').textContent=r?`${r.shape?'Outline':'Needle points'} · ${r.path.length-(fvNodeClosed(r)?1:0)} nodes · point ${r.node+1}`:'Click a shape or stitch run';for(const id of ['fv-node-insert','fv-node-delete','fv-node-smooth'])$(id).disabled=!r||(id==='fv-node-smooth'&&!r.shape);}
function fvNodeDraw(xy){if(tool==='start'){fvStartDraw(xy);return;}if(tool!=='nodes')return;
 if(fvNodeRound&&fvNodePointer){const p=xy(fvNodePointer.x,fvNodePointer.y),radius=fvNodeRadius*display.scale;ctx.save();ctx.strokeStyle='#3985ff';ctx.fillStyle='#3985ff12';ctx.lineWidth=1.3;ctx.beginPath();ctx.arc(p.x,p.y,radius,0,Math.PI*2);ctx.fill();ctx.stroke();ctx.setLineDash([2,4]);ctx.beginPath();ctx.arc(p.x,p.y,radius*.55,0,Math.PI*2);ctx.stroke();ctx.restore();}
 const r=fvNodeRecord();if(!r)return;
 const pts=r.path.map(p=>{const q=fvNodeWorld(p,r);return xy(q.x,q.y);}),ratio=canvas.width/Math.max(1,canvas.getBoundingClientRect().width),size=6*ratio;
 ctx.save();ctx.strokeStyle='#3985ff';ctx.lineWidth=1.5*ratio;ctx.beginPath();pts.forEach((p,i)=>i?ctx.lineTo(p.x,p.y):ctx.moveTo(p.x,p.y));ctx.stroke();
 const end=pts.length-(fvNodeClosed(r)?1:0);let prev=null;
 for(let i=0;i<end;i++){const q=pts[i];if(q.x<0||q.y<0||q.x>canvas.width||q.y>canvas.height)continue;if(i!==r.node&&prev&&dist(q,prev)<size*1.3)continue;ctx.fillStyle=i===r.node?'#3985ff':'#fff';if(fvNodeRound){ctx.beginPath();ctx.arc(q.x,q.y,size*.55,0,Math.PI*2);ctx.fill();ctx.stroke();}else{ctx.fillRect(q.x-size/2,q.y-size/2,size,size);ctx.strokeRect(q.x-size/2,q.y-size/2,size,size);}prev=q;}ctx.restore();fvNodeUI();
}
function fvNodeTolerance(){return 10*canvas.width/Math.max(1,canvas.getBoundingClientRect().width)/display.scale;}
function fvNodeChoose(wp){
 let best=null;const limit=fvNodeTolerance();
 for(const L of jefLayers.filter(l=>!l.hidden)){const paths=L.fvSource?.rings||L.paths;paths.forEach((path,ring)=>{const r={kind:'jef',id:L.id,L};for(let i=0;i<path.length-1;i++){const hit=fvNearestOnRings([[fvNodeWorld(path[i],r),fvNodeWorld(path[i+1],r)]],wp);if(hit&&hit.d<limit&&(!best||hit.d<best.d))best={kind:'jef',id:L.id,ring,node:i,d:hit.d};}});}
 if(!best){const id=hitLayer(wp),L=jefLayers.find(l=>l.id===id);if(L){const paths=L.fvSource?.rings||L.paths;let d=Infinity;paths.forEach((path,ring)=>{const hit=fvNearestOnRings([path.map(p=>layerPointWorld(p,L))],wp);if(hit&&hit.d<d){d=hit.d;best={kind:'jef',id,ring,node:hit.i};}});}}
 if(best){fvNodeSelection=best;selectJefLayer(best.id);return true;}
 if(mode==='image'){
  const id=hitRasterWorld(wp),o=objects.find(o=>o.id===id&&o.enabled);if(o){
   const w=getSettings().width,h=w*maskCanvas.height/maskCanvas.width;
   // Creating an exact outline cache changes no stitches; the first edit creates the undo entry.
   if(!o.fvNodeRings)o.fvNodeRings=objectRings(o,w,h).map(r=>r.map(p=>({x:p.x/w,y:p.y/h})));
   let ring=0,bd=Infinity;o.fvNodeRings.forEach((path,i)=>{const r={kind:'raster',id,L:o},hit=fvNearestOnRings([path.map(p=>fvNodeWorld(p,r))],wp);if(hit&&hit.d<bd){bd=hit.d;ring=i;}});
   fvNodeSelection={kind:'raster',id,ring,node:0};selectObject(id);return true;
  }
 }
 return false;
}
function fvNodeDown(e,wp){
 fvNodePointer=wp;
 if(fvNodeRound){if(!fvNodeRecord())fvNodeChoose(wp);const r=fvNodeRecord();if(!r)return;captureLayerUndo();fvNodeDrag={pointerId:e.pointerId,before:snapshotLayerState(),moved:false,round:true,last:wp};canvas.setPointerCapture(e.pointerId);fvNodeRoundAt(r,wp);render();e.preventDefault();return;}
 let r=fvNodeRecord(),hit=null;
 if(r){const limit=fvNodeTolerance();r.path.forEach((p,i)=>{const d=dist(fvNodeWorld(p,r),wp);if(d<limit&&(!hit||d<hit.d))hit={i,d};});}
 if(hit){fvNodeSelection.node=hit.i;captureLayerUndo();fvNodeDrag={pointerId:e.pointerId,before:snapshotLayerState(),moved:false};canvas.setPointerCapture(e.pointerId);}
 else{fvNodeChoose(wp);fvNodeDrag=null;}
 render();fvNodeUI();e.preventDefault();
}
function fvNodeMove(e,wp){fvNodePointer=wp;const r=fvNodeRecord();if(!r||!fvNodeDrag||fvNodeDrag.pointerId!==e.pointerId){if(fvNodeRound)render();return;}
 if(fvNodeDrag.round){if(dist(wp,fvNodeDrag.last)>=.08){fvNodeRoundAt(r,wp);fvNodeDrag.last=wp;}}else fvNodeSet(r,r.node,fvNodeLocal(wp,r));fvNodeDrag.moved=true;render();}
// One weighted, simultaneous pass; endpoints stay fixed and closed rings remain welded.
function fvSmoothBrush(points,center,radius,strength,closed){
 const n=points.length-(closed?1:0);if(n<3)return points.map(p=>({...p}));
 const out=points.slice(0,n).map((p,i)=>{if(!closed&&(i===0||i===n-1))return {...p};const d=Math.hypot(p.x-center.x,p.y-center.y);if(d>=radius)return {...p};const a=points[(i+n-1)%n],b=points[(i+1)%n],weight=strength*Math.pow(1-d/radius,2);return {x:p.x+((a.x+b.x)/2-p.x)*weight,y:p.y+((a.y+b.y)/2-p.y)*weight};});
 if(closed)out.push({...out[0]});return out;
}
function fvNodeRoundAt(r,wp){const world=r.path.map(p=>fvNodeWorld(p,r)),points=fvSmoothBrush(world,wp,fvNodeRadius,fvNodeStrength,fvNodeClosed(r));r.paths[r.ring]=points.map(p=>fvNodeLocal(p,r));if(fvNodeDrag)fvNodeDrag.moved=true;}
function fvNodeToggleRound(){if(fvNodeDrag)fvNodeCommit();fvNodeRound=!fvNodeRound;spaceHeld=false;const button=$('fv-node-round');button?.setAttribute('aria-pressed',String(fvNodeRound));if(button)button.textContent=fvNodeRound?'Round brush · On':'Round brush · Off';$('fv-node-brush-options').hidden=!fvNodeRound;canvas.style.cursor=fvNodeRound?'none':'default';render();}

function fvNodeInsert(wp=null){const r=fvNodeRecord();if(!r)return;let i=Math.min(r.node,r.path.length-2),p;
 if(wp){const hit=fvNearestOnRings([r.path.map(p=>fvNodeWorld(p,r))],wp);if(!hit||hit.d>fvNodeTolerance())return;i=hit.i;p=fvNodeLocal(hit.q,r);}
 else p={x:(r.path[i].x+r.path[i+1].x)/2,y:(r.path[i].y+r.path[i+1].y)/2};
 captureLayerUndo();r.path.splice(i+1,0,p);fvNodeSelection.node=i+1;fvNodeCommit();
}
function fvNodeDelete(){const r=fvNodeRecord();if(!r)return;const closed=fvNodeClosed(r),n=r.path.length-(closed?1:0);if(n<=(closed?3:2)){setStatus('Keep at least '+(closed?3:2)+' points in this path');return;}
 captureLayerUndo();const i=closed?r.node%n:r.node;if(closed)r.path.pop();r.path.splice(i,1);if(closed)r.path.push({...r.path[0]});fvNodeSelection.node=Math.min(i,r.path.length-(closed?2:1));fvNodeCommit();
}
function fvNodeSmooth(){const r=fvNodeRecord();if(!r||!r.shape)return;const closed=fvNodeClosed(r),n=r.path.length-(closed?1:0),i=r.node%n;if(!closed&&(i===0||i===n-1))return;
 captureLayerUndo();const a=r.path[(i+n-1)%n],b=r.path[(i+1)%n],p=r.path[i];fvNodeSet(r,i,{x:(a.x+2*p.x+b.x)/4,y:(a.y+2*p.y+b.y)/4});fvNodeCommit();
}
function fvNodeKey(e){if(tool==='start'&&e.key==='Escape'){setTool('select');return true;}
 if(tool!=='nodes'||e.target?.matches('input,textarea,select,[contenteditable]'))return false;
 if(e.key==='['||e.key===']'){fvNodeRadius=Math.max(.5,Math.min(20,fvNodeRadius+(e.key===']'?.5:-.5)));$('fv-node-radius').value=fvNodeRadius;$('fv-node-radius-out').textContent=fvNodeRadius+' mm';render();return true;}
 if(e.key==='Escape'){if(fvNodeDrag){restoreLayerState(fvNodeDrag.before);fvNodeDrag=null;}else{fvNodeSelection=null;setTool('select');}render();return true;}
 if(e.key==='Delete'||e.key==='Backspace'){fvNodeDelete();return true;}
 if(['ArrowLeft','ArrowRight','ArrowUp','ArrowDown'].includes(e.key)){const r=fvNodeRecord();if(!r)return true;const p=fvNodeWorld(r.path[r.node],r),step=e.shiftKey?1:.1;captureLayerUndo();p.x+=e.key==='ArrowLeft'?-step:e.key==='ArrowRight'?step:0;p.y+=e.key==='ArrowUp'?-step:e.key==='ArrowDown'?step:0;fvNodeSet(r,r.node,fvNodeLocal(p,r));fvNodeCommit();return true;}
 return false;
}

function setTool(v){const route=tool==='start'||v==='start';if(v==='text'){window.FervorStitchInspector?.(true);switchTab('text');}if(fvNodeDrag)fvNodeCommit();tool=v;fvNodeUI();syncNoteToolbar();for(let b of document.querySelectorAll('[data-tool]'))b.classList.toggle('chosen',b.dataset.tool===tool);
 // The blank-canvas card steps aside while a drawing tool is in use.
 $('stitch-lab')?.classList.toggle('sl-drawing',tool!=='select'&&tool!=='pan');canvas.style.cursor=tool==='nodes'&&fvNodeRound?'none':tool==='pan'?'grab':tool==='brush'||tool==='erase'?'crosshair':tool==='line'||tool==='text'||tool==='split'||tool==='marquee'||tool==='start'||tool==='note'?'crosshair':'default';$('edit-hint').textContent=tool==='nodes'?'Drag nodes · double-click edge to add · Space: round brush · [ / ]: radius · Delete point · ⌘/Ctrl+Z undo':tool==='pan'?'Drag the canvas to pan · Space-drag from any tool · two-finger scroll on trackpad.':tool==='line'?'Click to place points. Double-click or press Enter to finish.':tool==='brush'?'Paint black pixels directly onto the artwork.':tool==='erase'?'Erase unwanted details. Ctrl/⌘+Z to undo.':tool==='text'?'Click in the canvas to place or move lettering.':tool==='split'?'Drag a rectangle around stitches to cut into a separate movable layer.':tool==='marquee'?'Press and drag across the design to select multiple parts. Hold Shift to add to the selection.':tool==='note'?'Click to add a note. Drag its pin or title to move it.':tool==='start'?'Click a shape edge to choose where it starts sewing. Use Nodes to start from an exact node.':'Drag empty space to box-select. Drag a selected part to move it.';if(route)render();}
/* v2.13 viewport panning + stitch-object alignment. All alignment acts on editable geometry, never on export coordinates alone. */
function localDelta(dx,dy,kind){
 const s=getSettings(),a=s.angle*Math.PI/180,c=Math.cos(a),v=Math.sin(a),k=kind==='jef'&&mode==='jef'?Math.max(.001,s.width/Math.max(.001,originalBounds.width)):1;
 return {x:(dx*c+dy*v)/k,y:(-dx*v+dy*c)/k};
}
function pickedParts(){
 const parts=selectedPartRecords();if(parts.length)return parts.map(p=>({kind:p.kind,object:p.L,box:partBounds(p)}));
 const t=selectedText>=0?textLayers[selectedText]:null;
 if(!t)return [];
 const glyph=textRaster(t),w=glyph.mmW,h=glyph.mmH;
 return [{kind:'text',object:t,box:{minx:t.x-w/2,maxx:t.x+w/2,miny:t.y-h/2,maxy:t.y+h/2}}];
}
function moveObject(item,dx,dy){
 if(Math.abs(dx)<.0001&&Math.abs(dy)<.0001)return;
 if(item.kind==='text'){item.object.x=+(item.object.x+dx).toFixed(3);item.object.y=+(item.object.y+dy).toFixed(3);return;}
 const d=localDelta(dx,dy,item.kind);
 item.object.dx=+((item.object.dx||0)+d.x).toFixed(3);
 item.object.dy=+((item.object.dy||0)+d.y).toFixed(3);
}
// Nudge in canvas/world millimetres, using the same transforms as dragging.
let nudgeGesture=null;
function nudgeSelectedParts(e){
 const direction={ArrowLeft:[-1,0],ArrowRight:[1,0],ArrowUp:[0,-1],ArrowDown:[0,1]}[e.key];
 if(!direction||e.altKey||e.metaKey||e.ctrlKey||e.isComposing)return false;
 if(!['select','text'].includes(tool)||document.body.classList.contains('fv-bay-active'))return false;
 if(e.target?.closest?.('input,textarea,select,[contenteditable],[role="textbox"],[role="tab"],[role="slider"]')||document.querySelector('dialog[open]'))return false;
 const items=pickedParts();if(!items.length)return false;
 const signature=items.map(item=>item.object);
 if(!e.repeat||!nudgeGesture||nudgeGesture.key!==e.key||signature.length!==nudgeGesture.items.length||signature.some((item,i)=>item!==nudgeGesture.items[i])){
  captureLayerUndo();nudgeGesture={key:e.key,items:signature};
 }
 const step=e.shiftKey?1:.1;
 for(const item of items)moveObject(item,direction[0]*step,direction[1]*step);
 if(selectedText>=0&&textLayers[selectedText])setTextFields(textLayers[selectedText]);
 refreshLayerList();queueRebuild();scheduleRecentSave();
 setStatus(`Moved ${items.length} object${items.length===1?'':'s'} · ${step.toFixed(1)} mm`,'success');
 return true;
}
window.addEventListener('keyup',e=>{if(e.key.startsWith('Arrow'))nudgeGesture=null;});
window.addEventListener('blur',()=>{nudgeGesture=null;});
function partPosition(b,mode){
 if(mode==='left')return b.minx;if(mode==='right')return b.maxx;if(mode==='top')return b.miny;if(mode==='bottom')return b.maxy;
 if(mode==='hcenter')return (b.minx+b.maxx)/2;
 if(mode==='vcenter')return (b.miny+b.maxy)/2;
 return 0;
}
function alignParts(cmd){
 const items=pickedParts();if(!items.length){alertMessage('Select an embroidery part first. Shift-click or Box select for multiple parts.',true);return false;}
 const box=(item)=>item.box;let n=0;
 if(cmd==='hoop-x'||cmd==='hoop-y'||cmd==='hoop-both'){
   const bounds={minx:Math.min(...items.map(x=>x.box.minx)),maxx:Math.max(...items.map(x=>x.box.maxx)),miny:Math.min(...items.map(x=>x.box.miny)),maxy:Math.max(...items.map(x=>x.box.maxy))};
   const dx=cmd==='hoop-y'?0:-partPosition(bounds,'hcenter');
   const dy=cmd==='hoop-x'?0:-partPosition(bounds,'vcenter');
   captureLayerUndo();for(const item of items){moveObject(item,dx,dy);n++;}
 }else if(['left','right','top','bottom','hcenter','vcenter'].includes(cmd)){
   if(items.length<2){alertMessage('Select two or more parts. The first selected part is the alignment reference.',true);return false;}
   captureLayerUndo();
   const anchor=partPosition(box(items[0]),cmd);
   for(const item of items.slice(1)){const delta=anchor-partPosition(box(item),cmd);moveObject(item,['left','right','hcenter'].includes(cmd)?delta:0,['top','bottom','vcenter'].includes(cmd)?delta:0);n++;}
 }else if(cmd==='distribute-x'||cmd==='distribute-y'){
   if(items.length<3){alertMessage('Select at least three parts to distribute.',true);return false;}
   const ax=cmd==='distribute-x',sorted=[...items].sort((a,b)=>partPosition(a.box,ax?'hcenter':'vcenter')-partPosition(b.box,ax?'hcenter':'vcenter'));
   const start=partPosition(sorted[0].box,ax?'hcenter':'vcenter'),end=partPosition(sorted.at(-1).box,ax?'hcenter':'vcenter');
   captureLayerUndo();
   for(let i=1;i<sorted.length-1;i++){const delta=start+(end-start)*i/(sorted.length-1)-partPosition(sorted[i].box,ax?'hcenter':'vcenter');moveObject(sorted[i],ax?delta:0,ax?0:delta);n++;}
 }
 refreshLayerList();queueRebuild();setStatus(`Aligned ${n} part${n===1?'':'s'}`,'success');return true;
}
function snapDragged(){
 if(!snapEnabled)return false;
 const items=pickedParts();if(items.length!==1)return false;
 const moving=items[0];const b=moving.box;
 const others=[];if(moving.kind==='text'){
   for(const p of [...jefLayers.map(x=>({kind:'jef',L:x})),...(mode==='image'?objects.filter(x=>x.enabled).map(x=>({kind:'raster',L:x})):[])])others.push(partBounds(p));
 }else{
   for(const p of [...jefLayers.map(x=>({kind:'jef',id:x.id,L:x})),...(mode==='image'?objects.filter(x=>x.enabled).map(x=>({kind:'raster',id:x.id,L:x})):[])]){
    if(p.kind===moving.kind&&p.L===moving.object)continue;others.push(partBounds(p));
   }
 }
 const find=(axis)=>{
   const modes=axis==='x'?['left','hcenter','right']:['top','vcenter','bottom'];
   const value=(x,k)=>partPosition(x,k),candidates=[];
   for(const b2 of others)for(const m of modes)candidates.push({v:value(b2,m),priority:1});
   let best=null,limit=Math.max(.25,8/Math.max(.01,display.scale));
   for(const m of modes){const at=value(b,m);for(const candidate of [...candidates,...(m===(axis==='x'?'hcenter':'vcenter')?[{v:0,priority:0}]:[])]){const d=candidate.v-at;if(Math.abs(d)<=limit&&(!best||Math.abs(d)<Math.abs(best.d)))best={d};}}
   return best?.d||0;
 };
 const dx=find('x'),dy=find('y');if(!dx&&!dy)return false;
 moveObject(moving,dx,dy);refreshLayerList();queueRebuild();return true;
}
function setPan(dx,dy){viewPan.x+=dx;viewPan.y+=dy;render();}
window.FervorTools={align:alignParts,setSnap(value){snapEnabled=!!value;return snapEnabled;},getSnap:()=>snapEnabled,setTool,createShape:(kind,w,h,outline,options)=>createStitchedShape(kind,w,h,outline,options),getSelectionCount:()=>pickedParts().length,panBy:setPan};
window.addEventListener('keydown',e=>{if(window.FervorStitchKeys&&!window.FervorStitchKeys())return;if(tool==='nodes'&&e.code==='Space'&&!e.target?.matches?.('input,textarea,select,[contenteditable]')&&!e.altKey&&!e.metaKey&&!e.ctrlKey){if(!e.repeat)fvNodeToggleRound();e.preventDefault();e.stopImmediatePropagation();return;}if(e.code==='Space'&&!e.repeat&&!e.target?.matches?.('input,textarea,select,[contenteditable]')&&!e.altKey&&!e.metaKey&&!e.ctrlKey){if(tool==='nodes'){fvNodeToggleRound();e.preventDefault();e.stopImmediatePropagation();return;}spaceHeld=true;canvas.style.cursor='grab';e.preventDefault();}},true);
window.addEventListener('keyup',e=>{if(e.code==='Space'){spaceHeld=false;if(!panGesture)canvas.style.cursor=tool==='nodes'&&fvNodeRound?'none':tool==='pan'?'grab':'default';}},true);
window.addEventListener('blur',()=>{spaceHeld=false;panGesture=null;});
canvas.addEventListener('pointercancel',()=>{panGesture=null;canvas.style.cursor=tool==='pan'?'grab':'default';});

canvas.addEventListener('pointerdown',e=>{
 if(tool==='pan'||spaceHeld||e.button===1){panGesture={pointerId:e.pointerId,x:e.clientX,y:e.clientY};canvas.style.cursor='grabbing';canvas.setPointerCapture(e.pointerId);e.preventDefault();return;}
 const wp=toWorld(e);if(tool==='note'){if(e.button===0)addCanvasNote(wp);return;}if(tool==='nodes'){fvNodeDown(e,wp);return;}if(tool==='start'){fvStartClick(wp);return;}if(startResize(e,wp))return;if(tool==='marquee'){startMarquee(wp,e);return;}if(tool==='split'&&selectedJefLayerId!==null){if(selectedJefLayerId===null){alertMessage('Select a stitch layer first, then drag a box around the portion to separate.',true);return;}splitBox={start:wp,end:wp};canvas.setPointerCapture(e.pointerId);render();return;}if(tool==='brush'||tool==='erase'){if(mode!=='image')return;pushUndo();paintInProgress=true;canvas.setPointerCapture(e.pointerId);brushAt(wp);return;}
 if(tool==='text'){if(selectedText<0)addText(wp);else{captureLayerUndo();textLayers[selectedText].x=+wp.x.toFixed(1);textLayers[selectedText].y=+wp.y.toFixed(1);setTextFields(textLayers[selectedText]);queueRebuild();}return;}
 if(tool==='line'){let p=worldToNormalized(wp);if(!activeStroke)activeStroke=[];activeStroke.push(p);render();return;}
 if(tool==='select'){const ti=textHitTest(wp);if(ti<0&&jefLayers.length&&startImportedDrag(wp,e))return;else if(globalMove){dragLayer={kind:'all',start:wp,x:+UI.offsetX.value,y:+UI.offsetY.value};canvas.setPointerCapture(e.pointerId);return;}if(ti>=0){if(e.shiftKey||e.metaKey||e.ctrlKey||multiSelectionMode){selectPart('text',ti,e);return;}if(selectedParts.size>1&&selectedParts.has(partKey('text',ti))){multiDragStart(wp,e);return;}selectText(ti);captureLayerUndo();dragText={i:ti,dx:textLayers[ti].x-wp.x,dy:textLayers[ti].y-wp.y};canvas.setPointerCapture(e.pointerId);return;}if(mode==='image'){let s=getSettings(),p=worldToNormalized(wp),ix=Math.floor((p.u+.5)*maskCanvas.width),iy=Math.floor((p.v+.5)*maskCanvas.height);let id=hitRasterWorld(wp);if(id>0){if(e.shiftKey||e.metaKey||e.ctrlKey||multiSelectionMode){selectPart('raster',id,e);return;}
 if(selectedParts.size>1&&selectedParts.has(partKey('raster',id))){multiDragStart(wp,e,false);return;}
 selectPart('raster',id);captureLayerUndo();dragLayer={kind:'shape',id,start:fromWorld(wp.x,wp.y,s),dx:objects[id-1].dx||0,dy:objects[id-1].dy||0,scale:objects[id-1].scale||100};canvas.setPointerCapture(e.pointerId);return;}}selectedNode=pickNode(wp);if(selectedNode){dragNode=true;canvas.setPointerCapture(e.pointerId);render();return;}startMarquee(wp,e);}
});
canvas.addEventListener('pointermove',e=>{
 if(panGesture){const g=panGesture;if(g.pointerId===e.pointerId){const r=canvas.getBoundingClientRect();setPan((e.clientX-g.x)*canvas.width/r.width,(e.clientY-g.y)*canvas.height/r.height);g.x=e.clientX;g.y=e.clientY;}return;}
 const wp=toWorld(e);if(tool==='nodes'){fvNodeMove(e,wp);return;}if(resizer){moveResize(wp,e);if(resizer.handle!=='rotate')showBorderSize(e,selectedLayerMetrics());else stitchSizeTip.hidden=true;return;}
 if(tool==='select'&&!e.buttons&&!dragLayer&&!marquee){
  const tolerance=7*canvas.width/canvas.getBoundingClientRect().width/Math.max(.01,display.scale);
  showBorderSize(e,hoverBounds(wp,tolerance));
 }else stitchSizeTip.hidden=true;
 if(tool==='select'&&!dragLayer&&!marquee){const hit=hitResizeHandle(wp);canvas.style.cursor=hit?(resizeCursor(hit.h.id)):'default';}if(marquee){marquee.end=wp;render();return;}if(splitBox){splitBox.end=wp;render();return;}if(dragLayer){updateLayerDrag(wp);return;}if(dragText){let t=textLayers[dragText.i];if(t){t.x=+(wp.x+dragText.dx).toFixed(1);t.y=+(wp.y+dragText.dy).toFixed(1);setTextFields(t);render();}return;}if(paintInProgress){brushAt(wp);return;}
 if(dragNode&&selectedNode){Object.assign(manual[selectedNode.i][selectedNode.j],worldToNormalized(wp));render();}
});
canvas.addEventListener('pointerup',()=>{if(panGesture){panGesture=null;canvas.style.cursor=tool==='pan'||spaceHeld?'grab':'default';return;}if(tool==='nodes'){if(fvNodeDrag)fvNodeCommit();return;}if(endResize())return;if(marquee){finishMarquee();return;}if(splitBox&&splitBox.end){finishBoxSplit();return;}if(dragLayer){const kind=dragLayer.kind;dragLayer=null;if(kind==='shape'||kind==='jef'||kind==='group')snapDragged();queueRebuild();}if(dragText){dragText=null;snapDragged();queueRebuild();}if(paintInProgress){paintInProgress=false;queueRebuild();}if(dragNode){dragNode=false;queueRebuild();}});
canvas.addEventListener('dblclick',e=>{if(tool==='nodes'){if(!fvNodeRound)fvNodeInsert(toWorld(e));return;}finishLine();});
canvas.addEventListener('pointercancel',()=>{cancelRotation();if(fvNodeDrag){const before=fvNodeDrag.before;fvNodeDrag=null;restoreLayerState(before);}});
function finishLine(){if(activeStroke&&activeStroke.length>1){manual.push(activeStroke);queueRebuild();}activeStroke=null;render();}
window.addEventListener('keydown',e=>{if(window.FervorStitchKeys&&!window.FervorStitchKeys())return;let tag=(document.activeElement?.tagName||'').toLowerCase();if(tag==='input'||tag==='textarea'||tag==='select'||document.activeElement?.isContentEditable)return;
 if(fvNodeKey(e)){e.preventDefault();e.stopImmediatePropagation();return;}
 if(nudgeSelectedParts(e)){e.preventDefault();e.stopImmediatePropagation();return;}
 if(e.key==='Escape'&&openedNote){openedNote=null;render();return;}
 if((e.metaKey||e.ctrlKey)&&e.key.toLowerCase()==='a'){e.preventDefault();selectAllParts();return;}
 if((e.metaKey||e.ctrlKey)&&e.key.toLowerCase()==='c'){e.preventDefault();copySelectedParts();return;}
 if((e.metaKey||e.ctrlKey)&&e.key.toLowerCase()==='v'){e.preventDefault();pasteCopiedParts();return;}
 if(e.key==='Escape'&&(selectedParts.size||focusedOrderPart)){clearPartSelection();return;}
if((e.ctrlKey||e.metaKey)&&e.key.toLowerCase()==='s'){e.preventDefault();exportProject();return;}if(e.key.toLowerCase()==='j'&&!e.ctrlKey&&!e.metaKey){$('show-jumps').checked=!$('show-jumps').checked;render();return;}if(e.key==='Enter'&&activeStroke)finishLine();if(e.key==='Escape'){activeStroke=null;splitBox=null;marquee=null;render();}if((e.key==='Delete'||e.key==='Backspace')&&selectedParts.size){e.preventDefault();deleteSelectedParts();}if((e.ctrlKey||e.metaKey)&&e.key.toLowerCase()==='z'){e.preventDefault();if(e.shiftKey){const k=redoKinds.pop();if(k==='mask'&&redoStack.length){undoKinds.push(k);redo();}else{if(k)undoKinds.push(k);undoLayers(true);}}else{const k=undoKinds.pop();if(k==='mask'&&undoStack.length){redoKinds.push(k);undo();}else{if(k)redoKinds.push(k);undoLayers(false);}}}});
async function loadJef(buffer,name){scanRevision++;stitchSubject=null;window.FervorVision?.panel($('sl-analysis'),null);try{stitchOrderKeys=[];
 let j=JefCore.parse(buffer);return await loadStitchPattern(j,name,'JEF');}
 catch(e){alertMessage('Could not read this JEF: '+e.message,true);setStatus('JEF import failed','error');return false;}}
async function loadPes(buffer,name){try{stitchOrderKeys=[];const j=/\.dst$/i.test(name)?window.FervorMachineFiles.readDst(buffer):window.NOMU_PES.parse(buffer);return await loadStitchPattern(j,name,j.sourceFormat);}
 catch(e){alertMessage('Could not read '+name+': '+e.message,true);setStatus('Stitch file import failed','error');return false;}}
async function loadStitchPattern(j,name,format){if(!hoopSwitching)garmentView?.restore();clearTimeout(recentSaveTimer);recentSaveTimer=null;currentProjectId=null;openedVersion=null;try{optimizeActive=false;optimizePrevious=null;$('fv26-revert-plan').hidden=true;$('fv26-fix-report').hidden=true;stitchChat=window.FervorDesignChat?.book();restoreNotes();mode='jef';vectorHandoff=false;sourceName=name.replace(/\.(jef|pes|pec|dst)$/i,'');imported=j.events;palette=j.palette;originalJef=null;originalBounds={width:j.width,height:j.height,center:j.center};manual=[];textLayers=[];selectedText=-1;refreshTextPicker();activeStroke=null;selectedNode=null;
 jefLayers=scanStitchLayers(j);for(const L of jefLayers)L.threadCode=j.palette[L.colorIndex]??1;selectedJefLayerId=jefLayers[0]?.id??null;selectedParts=selectedJefLayerId===null?new Set():new Set([partKey('jef',selectedJefLayerId)]);layerHistory=[];futureLayerHistory=[];
 setSettings({...DEFAULTS,width:Math.max(20,Math.round(j.width*10)/10),hoop:String(j.hoopCode)});syncMode();refreshLayerList();previewMode=DEFAULT_PREVIEW_MODE;syncViewButtons();fitOnNextRebuild=true;queueRebuild();switchTab('layers');setStatus(format+' imported','success');window.dispatchEvent(new Event('fervor-stitch-file-imported'));
 alertMessage(`Loaded ${jefLayers.length} independently editable ${format} stitch runs (${j.events.filter(e=>e.type==='stitch').length.toLocaleString()} stitches). Export as JEF or save a Stitch project; source file stays unchanged.`);
 scheduleRecentSave();return true;
 }catch(e){alertMessage('Could not edit '+format+': '+e.message,true);setStatus('Import failed','error');return false;}}

async function handleUpload(file){if(!file)return;if(/\.fer$/i.test(file.name))return window.FervorDocument.openFile(file).catch(e=>alertMessage(e.message,true));window.FervorFocus?.exit?.();let name=file.name;
 if(garmentView?.multi&&document.body.classList.contains('fv18-empty')&&/\.(svg|png|jpe?g|webp|gif|bmp|jef|dst|pes|pec)$/i.test(name))return window.FervorWorkspace.addImage(file);
 if(window.FervorDocs?.ready){await window.FervorDocs.beforeOpen(name.replace(/\.[^.]+$/,''));}
 document.body.classList.remove('fv18-empty');
 if(/\.jef$/i.test(name))return loadJef(await file.arrayBuffer(),name);
 if(/\.(pes|pec|dst)$/i.test(name))return loadPes(await file.arrayBuffer(),name);
 if(/\.emb$/i.test(name))return alertMessage('Wilcom EMB is a proprietary editable design file; this app cannot decode it natively. Export it as PES or JEF in Wilcom/Hatch and open the exported machine file here. Keep the original EMB for full editing.',true);
 if(/\.json$/i.test(name))return loadProject(await file.text());
 if(!/\.(svg|png|jpg|jpeg|webp|gif|bmp)$/i.test(name))return alertMessage('Use PNG, JPG, PES/PEC, JEF or saved Stitch JSON.',true);
 UI.threshold.value=DEFAULTS.threshold;updateNumbers();
 const loaded=await loadImage(await readAsDataUrl(file),name.replace(/\.[^.]+$/,''));
 if(loaded)window.dispatchEvent(new Event('fervor-artwork-imported'));
 return loaded;}