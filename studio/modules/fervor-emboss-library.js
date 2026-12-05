/* Offline lettering and original relief designs; masks are the production source. */
window.FervorEmbossLibrary=(()=>{'use strict';
 const fonts=[['Cinzel','Classical'],['Cormorant Garamond','Editorial'],['Space Grotesk','Geometric'],['Archivo Black','Display'],['Great Vibes','Script'],['IBM Plex Serif','Book'],['IBM Plex Sans','Humanist'],['Copperplate,Georgia,serif','Engraver · system'],['Georgia,serif','System serif'],['Helvetica,sans-serif','System sans'],['monospace','Mono']].map(([family,style])=>({family,style}));
 const names=[['nomu-emblem','NOMU · full emblem'],['nomu','NOMU · symbol only'],['nomu-ring','NOMU · ring only'],['ginkgo','Ginkgo'],['crane','Crane'],['orbit','Orbit'],['sunburst','Sunburst'],['petal','Petal'],['diamonds','Diamond lattice'],['waves','Waves'],['herringbone','Herringbone'],['dots','Dots'],['greek','Greek key'],['checker','Checker'],['flutes','Fluted lines'],['deco','Art deco'],['rope','Rope border'],['arch','Roman arches']];
 const extra=[['chevron','Chevron'],['basket','Basket weave'],['honeycomb','Honeycomb lattice'],['scales','Scales'],['spiral','Spiral ribs'],['lattice','Cross lattice'],['scallop','Scallops'],['fan','Fan arcs'],['pyramid','Pyramid grid'],['rings','Ring cells'],['reed','Reeded lines'],['artdeco','Deco fans']];names.push(...extra);const symbols=[["fervor-wordmark","FERVOR · lettering"],["fervor-icon","FERVOR · F mark"],["circle","Circle"],["square","Square"],["triangle","Triangle"],["diamond","Diamond"],["cross","Cross"],["star","Star"],["crescent","Crescent"],["arch-single","Arch"],["oval","Oval"],["arrow","Arrow"]];symbols.push(['leaf','Leaf'],['drop','Droplet'],['hexagon','Hexagon'],['spark','Four-point star']);names.push(...symbols);const symbolIds=['nomu-emblem','nomu','nomu-ring','circle','diamond','leaf','drop','hexagon','spark','arch-single','crescent','oval','triangle','cross','arrow'];
 const patternIds=['waves','herringbone','diamonds','dots','checker','flutes','arch','basket','honeycomb','scales','scallop','reed'];
 const visibleNames=[...symbolIds,...patternIds].map(id=>names.find(([key])=>key===id));
 const cache=new Map(),ready=new Set();
 function fromLegacy(m){if(m.smoothEdges)return {w:m.width,h:m.height,bits:Uint8Array.from(MoldEmboss.coverage(m),v=>Math.round(v*255)),legacyShape:m};const bits=new Uint8Array(m.width*m.height);m.rows.forEach((r,y)=>{for(let k=0;k<r.length;k+=2)bits.fill(255,y*m.width+r[k],y*m.width+r[k+1]);});return {w:m.width,h:m.height,bits};}
 function legacy(m){return m.legacyShape||MoldEmboss.mask(m.bits,m.w,m.h);}
 function pattern(id){if(cache.has(id))return cache.get(id);if(!names.some(([k])=>k===id))throw Error('Unknown emboss design.');let out;
 if(extra.some(([k])=>k===id)){const w=256,h=256,key=id==='artdeco'?'deco':id,p={texture:'smooth',pattern:key,pitch:12,relief:1};const bits=Uint8Array.from({length:w*h},(_,i)=>MoldForms.reliefAt(p,(i%w)/4,Math.floor(i/w)/4)>.48?255:0);out=fromLegacy(MoldEmboss.mask(bits,w,h));}
 else if(['nomu','nomu-ring','nomu-emblem'].includes(id))out=fromLegacy(MoldEmboss.logo(id));else{
 const c=document.createElement('canvas');c.width=c.height=256;const x=c.getContext('2d',{willReadFrequently:true});x.strokeStyle=x.fillStyle='white';x.lineWidth=9;x.lineCap='round';x.lineJoin='round';
 const path=(pts,close=false,fill=false)=>{x.beginPath();pts.forEach((p,i)=>i?x.lineTo(...p):x.moveTo(...p));if(close)x.closePath();fill?x.fill('evenodd'):x.stroke();};
 if(['ginkgo','crane','orbit','petal'].includes(id)){const shapes=FervorExampleCatalog.artwork(id==='petal'?'flower':id);x.translate(0,25);x.scale(256/960,206/640);for(const s of shapes){x.beginPath();for(const co of s.contours){co.nodes.forEach((p,i)=>i?x.lineTo(p.x,p.y):x.moveTo(p.x,p.y));x.closePath();}x.fill('evenodd');}}
 if(id==='fervor-wordmark'){x.font='900 55px Arial,sans-serif';x.textAlign='center';x.textBaseline='middle';x.fillText('FERVOR',128,128,232);}
 if(id==='fervor-icon'){x.beginPath();x.arc(128,128,105,0,Math.PI*2);x.stroke();x.font='900 142px Arial,sans-serif';x.textAlign='center';x.textBaseline='middle';x.fillText('F',128,135);}
 if(id==='circle'){x.beginPath();x.arc(128,128,90,0,Math.PI*2);x.fill();}
 if(id==='leaf'){
   x.beginPath();x.moveTo(35,215);x.quadraticCurveTo(30,61,217,32);x.quadraticCurveTo(214,195,35,215);x.fill();
 }
 if(id==='drop'){
   x.beginPath();x.moveTo(128,19);x.bezierCurveTo(148,61,209,116,209,159);x.bezierCurveTo(209,260,47,260,47,159);x.bezierCurveTo(47,116,108,61,128,19);x.fill();
 }
 if(id==='hexagon')path([[69,27],[187,27],[245,128],[187,229],[69,229],[11,128]],true,true);
 if(id==='spark')path([[128,12],[153,102],[236,128],[153,154],[128,244],[103,154],[20,128],[103,102]],true,true);
 if(id==='square')x.fillRect(42,42,172,172);
 if(id==='triangle')path([[128,24],[230,214],[26,214]],true,true);
 if(id==='diamond')path([[128,18],[238,128],[128,238],[18,128]],true,true);
 if(id==='cross'){x.fillRect(104,22,48,212);x.fillRect(22,104,212,48);}
 if(id==='star')path(Array.from({length:10},(_,i)=>[128+(i%2?45:110)*Math.sin(i*Math.PI/5),128-(i%2?45:110)*Math.cos(i*Math.PI/5)]),true,true);
 if(id==='crescent'){x.beginPath();x.arc(121,128,99,0,Math.PI*2);x.arc(166,95,82,0,Math.PI*2,true);x.fill('evenodd');}
 if(id==='arch-single'){x.beginPath();x.moveTo(52,220);x.lineTo(52,110);x.arc(128,110,76,Math.PI,0);x.lineTo(204,220);x.stroke();}
 if(id==='oval'){x.save();x.translate(128,128);x.scale(.72,1);x.beginPath();x.arc(0,0,99,0,Math.PI*2);x.stroke();x.restore();}
 if(id==='arrow')path([[35,106],[151,106],[151,57],[227,128],[151,199],[151,150],[35,150]],true,true);
 if(id==='sunburst'){x.beginPath();x.arc(128,128,37,0,Math.PI*2);x.stroke();for(let j=0;j<20;j++){const a=j*Math.PI/10;path([[128+60*Math.cos(a),128+60*Math.sin(a)],[128+108*Math.cos(a),128+108*Math.sin(a)]]);}}
 if(id==='diamonds')for(let j=-3;j<6;j++)for(let k=-3;k<6;k++)path([[k*64,j*64+32],[k*64+32,j*64],[k*64+64,j*64+32],[k*64+32,j*64+64]],true);
 if(id==='waves')for(let y=28;y<250;y+=36){const p=[];for(let i=8;i<250;i+=2)p.push([i,y+Math.sin(i/25)*11]);path(p);}
 if(id==='herringbone')for(let y=12;y<250;y+=38)for(let k=0;k<4;k++)path([[k*64+7,y],[k*64+33,y+22],[k*64+59,y]]);
 if(id==='dots')for(let y=27;y<250;y+=49)for(let v=27;v<250;v+=49){x.beginPath();x.arc(v+(y%2?0:10),y,9,0,Math.PI*2);x.fill();}
 if(id==='greek')for(let y=20;y<250;y+=72)path([[10,y],[238,y],[238,y+48],[34,y+48],[34,y+24],[210,y+24]]);
 if(id==='checker')for(let j=0;j<6;j++)for(let k=0;k<6;k++)if((j+k)%2===0)x.fillRect(8+k*40,8+j*40,34,34);
 if(id==='flutes')for(let k=15;k<250;k+=23)path([[k,12],[k,244]]);
 if(id==='deco')for(let k=0;k<5;k++){x.beginPath();x.arc(128,225,40+k*39,Math.PI,Math.PI*2);x.stroke();} 
 if(id==='rope')for(let k=0;k<14;k++)path([[15+k*17,214],[34+k*17,192],[15+k*17,170],[34+k*17,148],[15+k*17,126],[34+k*17,104],[15+k*17,82],[34+k*17,60],[15+k*17,38]]);
 if(id==='arch')for(let y=0;y<3;y++)for(let k=0;k<4;k++){x.beginPath();x.moveTo(8+k*62,78+y*76);x.lineTo(8+k*62,36+y*76);x.arc(33+k*62,36+y*76,25,Math.PI,0);x.lineTo(58+k*62,78+y*76);x.stroke();}
 const a=x.getImageData(0,0,256,256).data;out=fromLegacy(MoldEmboss.mask(Uint8Array.from({length:65536},(_,i)=>a[i*4+3]),256,256));}
 cache.set(id,out);return out;}
 async function loadFont(family){const base=family.split(',')[0];if(!fonts.some(f=>f.family===family||f.family===base))return;if(ready.has(base))return;await document.fonts.load('600 108px "'+base+'"');await document.fonts.ready;ready.add(base);}
 function image(m){const c=document.createElement('canvas');c.width=m.w;c.height=m.h;const x=c.getContext('2d'),a=x.createImageData(m.w,m.h);for(let i=0;i<m.bits.length;i++)a.data.set([255,255,255,m.bits[i]],i*4);x.putImageData(a,0,0);return c.toDataURL();}
 function patterns(el,onSelect){
  const drawer=el.closest('details'),summary=drawer?.querySelector('summary'),buttons=[],images=new Map();
  if(drawer)drawer.open=true;
  const preview=document.createElement('figure');preview.className='fv-relief-preview';
  const img=new Image();img.alt='Selected relief pattern preview';
  const frame=document.createElement('div');frame.className='fv-relief-preview-image';frame.append(img);
  const caption=document.createElement('figcaption');caption.setAttribute('aria-live','polite');preview.append(frame,caption);el.before(preview);
  const label=document.createElement('div');label.className='fv-relief-pattern-label';label.hidden=true;
  for(const [id,name] of visibleNames){
   const src=image(pattern(id));images.set(id,src);
   const b=document.createElement('button');b.type='button';b.className='fv-relief-tile';b.dataset.pattern=id;b.setAttribute('aria-pressed','false');
   const thumb=document.createElement('div');thumb.className='fv-relief-thumb';const i=new Image();i.src=src;i.alt='';thumb.append(i);
   const t=document.createElement('span');t.textContent=name;b.append(thumb,t);
   b.onclick=()=>{select(id);onSelect(id);};buttons.push(b);el.append(b);
  }
  function select(id){const entry=names.find(([k])=>k===id)||names[0];const [key,name]=entry;
   if(summary)summary.textContent='Relief designs';img.src=images.get(key)||image(pattern(key));img.alt=name+' relief mask';
   caption.textContent=name+' · Preview of the actual relief mask. Depth and finish are set below.';
   for(const b of buttons)b.setAttribute('aria-pressed',String(b.dataset.pattern===key));
  }select(names[0][0]);return select;
 }
 function fontPicker(el,select){const list=fonts.map(f=>{const o=new Option(f.family.split(',')[0]+' · '+f.style,f.family);return o;});const old=select.value;select.replaceChildren(...list);select.value=fonts.some(f=>f.family===old)?old:'Cinzel';const buttons=[];for(const f of fonts){const b=document.createElement('button');b.type='button';b.className='fv-font-tile';b.style.setProperty('--fv-font-family',f.family);b.style.fontFamily=f.family;b.textContent=f.family.split(',')[0];b.title=f.style;b.onclick=async()=>{await loadFont(f.family);select.value=f.family;select.dispatchEvent(new Event('change',{bubbles:true}));sync();const drawer=el.closest('details');if(drawer)drawer.open=false;};buttons.push([b,f.family]);el.append(b);}function sync(){const summary=el.closest('details')?.querySelector('summary');if(summary)summary.textContent='Typeface · '+select.value.split(',')[0];for(const [b,f]of buttons)b.setAttribute('aria-pressed',String(f===select.value));}select.addEventListener('change',sync);sync();return sync;}
{{FV:file:studio/mold/relief-menu.js}} return {fonts,names,visibleNames,pattern,legacy,fromLegacy,loadFont,patterns,fontPicker,reliefMenu,bandHeight,patternIds,readReliefImage,uploadPreview};
})();
