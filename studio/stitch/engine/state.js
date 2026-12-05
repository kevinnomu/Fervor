const $=id=>document.getElementById(id);
const canvas=$('design-canvas'),ctx=canvas.getContext('2d'), maskCanvas=document.createElement('canvas');
const maskCtx=maskCanvas.getContext('2d',{willReadFrequently:true});
const stitchPatterns=window.FervorPatterns;
const UI={width:$('size-mm'),sizeNumber:$('size-number'),threshold:$('threshold'),spacing:$('spacing'),length:$('length'),angle:$('rotation'),fillAngle:$('fill-angle'),offsetX:$('offset-x'),offsetY:$('offset-y'),brushSize:$('brush-size'),style:$('stitch-style'),hoop:$('hoop-select'),showJumps:$('show-jumps'),showArt:$('show-art'),showHoop:$('show-hoop'),showSequence:$('show-sequence-overlay')};
// 500E LE physical embroidery areas from the machine's Instruction Book, page 16.
// Stitch shortcuts apply only while Stitch is the visible workspace.
window.FervorStitchKeys=()=>{const c=document.body.classList;return !document.getElementById('fv-mold')?.open&&!window.FervorFileBrowser?.active&& !(c.contains('fervor-home-open')||c.contains('fv-vector-active')||c.contains('fv-compose-active')||c.contains('fv-radar-active'));};
const machineFiles=window.FervorMachineFiles;
const PHYSICAL_HOOPS={...machineFiles.hoops,Custom:[100,100]};
let machineId='mc500',selectedMachineHoop='RE20b';
const machine=()=>machineFiles.profiles[machineId];
function restoreMachine(id,hoop,custom,width=0){
 machineId=Object.hasOwn(machineFiles.profiles,id)?id:'mc500';
 const [,format,presets,initial]=machine();
 selectedMachineHoop=presets.includes(hoop)?hoop:(initial||presets[0]);
 PHYSICAL_HOOPS.Custom=Array.isArray(custom)&&custom.length===2&&custom.every(n=>Number.isInteger(n)&&n>=10&&n<=1000)?custom.slice():[100,100];
 const picker=$('stitch-machine'),hoops=$('physical-hoop');
 if(!picker.options.length)for(const [key,[label]] of Object.entries(machineFiles.profiles))picker.add(new Option(label,key));
 picker.value=machineId;
 hoops.replaceChildren(...presets.map(key=>{const d=PHYSICAL_HOOPS[key];return new Option(key==='Custom'?'Custom rectangular hoop':(key.includes('×')?'':key+' · ')+d.join(' × ')+' mm',key);}));
 hoops.value=selectedMachineHoop;$('custom-hoop-fields').hidden=selectedMachineHoop!=='Custom';
 $('hoop-width-mm').value=PHYSICAL_HOOPS.Custom[0];$('hoop-height-mm').value=PHYSICAL_HOOPS.Custom[1];
 const limit=Math.max(200,...presets.map(key=>PHYSICAL_HOOPS[key][0]),Number(UI.width.value)||0,Math.min(1000,Number(width)||0));
 UI.width.max=UI.sizeNumber.max=limit;
 $('sl-adv-size').hidden=format!=='JEF';
 for(const id of ['export-jef','export-jef-bottom'])$(id).textContent='Export '+format;
}
function changeMachine(id,hoop,custom){
 restoreMachine(id,hoop,custom);updateMachinePanel();render();scheduleRecentSave();
 window.dispatchEvent(new Event('fervor:machine'));
}
let readiness={ok:false,hard:[],advisory:[],bounds:null,stats:null};
function machineAssessment(evts){
 let h=PHYSICAL_HOOPS[selectedMachineHoop]||PHYSICAL_HOOPS.RE20b;
 const hard=[],advisory=[],b=calcBounds(evts),trips=JefCore.jumpRuns(evts),trimThreshold=num('seq-trim');
 const jumpsOver3=trips.filter(j=>j.distance>=3).length;
 const jumpsAboveTrim=trimThreshold>0?trips.filter(j=>j.distance>=trimThreshold).length:0;
 const jumpLength=trips.reduce((total,j)=>total+j.distance,0);
 const internalJumps=trips.filter(j=>j.from.orderKey&&j.from.orderKey===j.next.orderKey).length,externalJumps=trips.length-internalJumps;
 let prev=null,maxStitch=0,longStitches=0,shortStitches=0;
 for(const e of evts){
  if(e.type==='color'){prev=null;continue;}
  if(e.type==='stitch'&&prev){
   const d=dist(e,prev);
   maxStitch=Math.max(maxStitch,d);
   if(d>9)longStitches++;
   if(d<.25)shortStitches++;
  }
  prev=e;
 }
 // Bounds must be contained in the selected centered hoop, not merely the right total width/height.
 if(b.minx<-h[0]/2-.01||b.maxx>h[0]/2+.01||b.miny<-h[1]/2-.01||b.maxy>h[1]/2+.01)
    hard.push(`Stitch path goes outside ${selectedMachineHoop} (${h[0]} × ${h[1]} mm). Resize, rotate or reposition it, or select the larger hoop you will actually use.`);
 if(selectedMachineHoop==='Large oval'&&evts.some(e=>e.type!=='color'&&(2*e.x/h[0])**2+(2*e.y/h[1])**2>1.00001))hard.push('The stitch path crosses the oval hoop boundary.');
 if(!evts.some(e=>e.type==='stitch'))hard.push('No sewing stitches present.');
 if(longStitches)advisory.push(`${longStitches} segments exceed 9 mm; inspect long stitches before a trial sew.`);
 if(shortStitches>20)advisory.push(`${shortStitches} very short stitch movements (<0.25 mm); inspect density and possible thread buildup.`);
 if(jumpsAboveTrim)advisory.push(`${jumpsAboveTrim} jump(s) meet the assumed ${trimThreshold} mm auto-trim threshold. Change the machine's trim settings separately if needed.`);
 if(garment==='cap')advisory.push('The manual does not document assembled-cap hooping. Verify your particular cap attachment and actual safe area.');
 for(const t of textLayers)if(t.content&&t.height<5)advisory.push(`Text "${t.content.slice(0,12)}" is ${t.height} mm tall; stitch legibility needs testing.`);
 let summary={maxStitch,maxJump3:jumpsOver3,shortStitches,longStitches,jumpsAboveTrim,jumpLength,internalJumps,externalJumps};
 return {ok:hard.length===0,hard,advisory,bounds:b,stats:summary,hoop:selectedMachineHoop,dimensions:h};
}
// Janome 500E LE facts used by the Ready to Sew card (Instruction Book pp.13, 16-17, 26-30, 51-53).
const MACHINE_ADVICE={
 'structured-cap':{stabilizer:'Tear-away cap backing (firm, stable fabric).',needle:'Universal #14 or red-tip needle (heavy weight).'},
 woven:{stabilizer:'Tear-away (stable woven fabric).',needle:'Blue-tip needle for fine/medium wovens; #14 or red tip for canvas.'},
 knit:{stabilizer:'Cut-away or iron-on (knits and unstable fabrics).',needle:'Blue-tip needle.'},
 fleece:{stabilizer:'Cut-away backing plus water-soluble topping on the face, so the nap does not swallow stitches.',needle:'Universal #14 or red-tip needle.'}};
let densityGrid=null,showDensityMap=false;
// Thread coverage per 1 mm cell, in thread layers (0.4 mm thread). Above ~3 layers fabric puckers and needles deflect.
function coverageGrid(evts){const b=calcBounds(evts),cell=1,cols=Math.max(1,Math.ceil(b.w/cell)+2),rows=Math.max(1,Math.ceil(b.h/cell)+2);if(cols*rows>400000)return null;const g=new Float32Array(cols*rows);let prev=null;
 for(const e of evts){if(e.type==='color'){prev=null;continue;}if(e.type==='stitch'&&prev){const len=Math.hypot(e.x-prev.x,e.y-prev.y),n=Math.max(1,Math.ceil(len/.5)),inc=len/n*.4;for(let k=0;k<n;k++){const t=(k+.5)/n,x=Math.floor((prev.x+(e.x-prev.x)*t-b.minx)/cell)+1,y=Math.floor((prev.y+(e.y-prev.y)*t-b.miny)/cell)+1;g[y*cols+x]+=inc;}}prev=e;}
 let heavy=0,over=0,max=0;for(const v of g){if(v>max)max=v;if(v>3.5)over++;else if(v>2.6)heavy++;}return {g,cols,rows,minx:b.minx-cell,miny:b.miny-cell,cell,heavy,over,max};}
function drawDensityMap(xy,scale){if(!showDensityMap||!densityGrid)return;const d=densityGrid,px=d.cell*scale;ctx.save();
 for(let y=0;y<d.rows;y++)for(let x=0;x<d.cols;x++){const v=d.g[y*d.cols+x];if(v<=2.6)continue;const p=xy(d.minx+x*d.cell,d.miny+y*d.cell);ctx.fillStyle=v>3.5?'rgba(220,38,38,.55)':'rgba(245,158,11,.45)';ctx.fillRect(p.x,p.y,px+.5,px+.5);}
 ctx.font='bold 12px Calibri, Arial, sans-serif';const lx=canvas.width-262;ctx.fillStyle='rgba(0,0,0,.72)';ctx.fillRect(lx,14,248,26);ctx.fillStyle='#fff';ctx.fillText('Density: amber >2.6 · red >3.5 thread layers',lx+8,32);ctx.restore();}
function readyToSewHTML(){const esc=v=>String(v).replace(/[&<>"]/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;'}[c]));
 const stitches=[],trimAt=num('seq-trim')||3;let block=0,count=0,trims=0,prev=null,travel=0;
 for(const e of events){if(e.type==='color'){stitches.push(count);count=0;block++;prev=null;continue;}if(e.type==='stitch'){if(travel>=trimAt)trims++;travel=0;count++;}else if(e.type==='jump'&&prev)travel+=Math.hypot(e.x-prev.x,e.y-prev.y);prev=e;}stitches.push(count);
 const total=stitches.reduce((a,b)=>a+b,0),spm=+$('sim-machine-speed')?.value||600,secs=typeof simTimes!=='undefined'&&simTimes?.length?simTimes[simTimes.length-1]:total/spm*60,b=readiness.bounds||calcBounds(events),h=readiness.dimensions||[140,200];
 const state=!readiness.ok?'blocked':readiness.advisory.length?'review':'passed',label={blocked:'Blocked',review:'Needs review',passed:'Passed'}[state],action={blocked:readiness.hard[0]||'Fix the issue above before exporting.',review:'Export is allowed. Check the notes below, then stitch a test sample.',passed:'Ready to export. Still test on scrap fabric first.'}[state];
 const swatch=i=>embroideryThread(i);
 const colors=stitches.map((n,i)=>`<li><span class="fv-rts-swatch" style="background:${esc(swatch(i))}"></span>${i+1}. JEF ${esc(exportPalette[i]??1)}<span>${n.toLocaleString()} ST</span></li>`).join('');
 const advice=MACHINE_ADVICE[$('fabric-type')?.value]||MACHINE_ADVICE.woven,dense=densityGrid&&(densityGrid.over>0||densityGrid.heavy>40);
 const allowance=b.minx-5<-h[0]/2||b.maxx+5>h[0]/2||b.miny-5<-h[1]/2||b.maxy+5>h[1]/2;
 const mins=Math.max(1,Math.round(secs/60));
 return `<div class="fv-rts-head"><span class="fv-rts-badge ${state}">${label}</span><span>${esc(action)}</span></div>
 <dl class="fv-rts-grid"><div><dt>Hoop</dt><dd>${esc(readiness.hoop)} · ${h.join('×')} mm</dd></div><div><dt>Design</dt><dd>${b.w.toFixed(1)} × ${b.h.toFixed(1)} mm</dd></div><div><dt>Speed</dt><dd>${spm} spm</dd></div><div><dt>Colours</dt><dd>${stitches.length}</dd></div><div><dt>Stitches</dt><dd>${total.toLocaleString()}</dd></div><div><dt>Sew time</dt><dd>≈ ${mins} min</dd></div><div><dt>Trims</dt><dd>${trims} (jumps ≥ ${trimAt} mm)</dd></div><div><dt>Max layers</dt><dd>${densityGrid?densityGrid.max.toFixed(1):'—'}</dd></div></dl>
 <ol class="fv-rts-colors">${colors}</ol>
 ${machineId!=='mc500'?'<ul class="fv-rts-advice"><li>Confirm the hoop at the machine and trace the perimeter before sewing. Set the needle, thread colors and trimming for your machine.</li></ul>':`<ul class="fv-rts-advice"><li><b>Stabilizer:</b> ${esc(advice.stabilizer)}${dense?' This design is dense, so add a second layer of stabilizer or use a thicker one.':''}</li><li><b>Needle:</b> ${esc(advice.needle)} Use Janome embroidery bobbin thread, or fit the high-tension bobbin holder for other bobbin threads.</li><li><b>On the machine:</b> set the maximum speed to ${spm} spm (400–860; 600 is the machine default). Thread Cutting <i>Easy</i> trims jumps of 3 mm or more and at colour changes. To use FERVOR's cut markers, turn on <i>Advanced → Cutting Command</i>.</li><li><b>Positioning:</b> the machine's fine adjustment only allows ±5 mm and ±5°, so place the design here. Run <i>Trace</i> before sewing${allowance?'. The design is within 5 mm of the hoop edge, so the machine will reduce its basting allowance':''}.</li></ul>`}
 <button type="button" class="btn soft" id="fv-density-toggle" aria-pressed="${showDensityMap}">${showDensityMap?'Hide':'Show'} density map</button>`;}
function updateMachinePanel(){
 readiness=machineAssessment(events);densityGrid=coverageGrid(events);
 if(densityGrid?.over)readiness.advisory.push(`${densityGrid.over} mm² carry more than 3.5 thread layers. Expect puckering or needle deflection; reduce density or overlap, or add stabilizer.`);
 let panel=$('machine-check');let st=readiness.ok?'Within selected hoop':'Outside selected hoop';
 panel.className='readiness '+(readiness.ok?'good':'bad');
 panel.innerHTML='<strong>'+st+' · '+readiness.hoop+' · '+readiness.dimensions.join(' × ')+' mm</strong>'+
 '<span>Extent: '+readiness.bounds.w.toFixed(1)+' × '+readiness.bounds.h.toFixed(1)+' mm · max stitch '+readiness.stats.maxStitch.toFixed(1)+' mm</span>'+
 (readiness.hard.length?'<ul>'+readiness.hard.map(v=>'<li>'+v+'</li>').join('')+'</ul>':'')+
 (readiness.advisory.length?'<ul>'+readiness.advisory.map(v=>'<li>'+v+'</li>').join('')+'</ul>':'');
 let card=$('fv-ready-to-sew');if(!card&&panel){card=document.createElement('section');card.id='fv-ready-to-sew';card.className='fv-ready-to-sew';card.setAttribute('aria-label','Ready to sew summary');panel.before(card);}
 if(card){card.innerHTML=readyToSewHTML();card.querySelector('#fv-density-toggle')?.addEventListener('click',()=>{showDensityMap=!showDensityMap;updateMachinePanel();render();});}
 const fvFit=$('fervor-fit-summary');if(fvFit){fvFit.textContent=(!readiness.ok?'Blocked':readiness.advisory.length?'Needs review':'Passed')+(readiness.ok?` · ${selectedMachineHoop} · ${readiness.bounds.w.toFixed(1)} × ${readiness.bounds.h.toFixed(1)} mm`:` · check the ${selectedMachineHoop} hoop`);fvFit.classList.toggle('fv-fit-error',!readiness.ok);}
 const hoopChip=$('hoop-fit-status');
 const hasStitches=events.some(e=>e.type==='stitch');
 if(hoopChip){hoopChip.textContent=!hasStitches?selectedMachineHoop+' · EMPTY':readiness.ok?'✓ WITHIN '+selectedMachineHoop+' HOOP':'! CHECK '+selectedMachineHoop+' HOOP';hoopChip.classList.toggle('fit-pass',hasStitches&&readiness.ok);hoopChip.classList.toggle('fit-alert',hasStitches&&!readiness.ok);}
 $('export-jef').disabled=!readiness.ok;
 $('export-jef-bottom').disabled=!readiness.ok;
}
const DEFAULTS={width:100,threshold:165,spacing:.38,length:3.2,angle:0,fillAngle:0,offsetX:0,offsetY:0,brushSize:6,style:'auto',hoop:'auto',underlayType:'auto',fabricType:'structured-cap',pullComp:.2,satinOverlap:.25,satinDirection:'auto',showJumps:false,showArt:true,showHoop:true,showSequence:false,crossEnabled:false,crossSpacing:1.0,crossAngle:90,crossMode:'overlay',seqConnect:true,seqMaxLink:14,seqOrder:'nearest',seqTrim:3};
let sourceImage=null,sourceDataUrl=null,sourceName='GALLOP',mode='image',originalJef=null,imported=[],palette=[1],originalBounds={width:100,height:30,center:{x:0,y:0}},events=[],manual=[],activeStroke=null,selectedNode=null;
let tool='select',lastStats=null,undoStack=[],redoStack=[],generationTimer=null,paintInProgress=false,dragNode=false,display={scale:1,cx:canvas.width/2,cy:canvas.height/2};
let maskData=null,maskVersion=0,computedVersion=-1;
const DEFAULT_PREVIEW_MODE='thread';
const STITCH_PREVIEW_LABELS={
 thread:'Realistic thread on the drafting grid',
 realistic:'Thread and fabric simulation',
 garment:'Embroidery on a three-dimensional garment',
 stitches:'Stitch geometry · actual needle paths',
 artwork:'Original artwork for cleanup'
};
let previewMode=DEFAULT_PREVIEW_MODE,stitchPreview=true,viewZoom=1.0;
let garmentView=null,hoopSwitching=false,stampCache=null;
let fitOnNextRebuild=false;
let viewPan={x:0,y:0},panGesture=null,spaceHeld=false,snapEnabled=true;
let previewFabric='linen',previewThread='auto',previewThickness=.38,previewOriginal=false,previewCustom='#b44835';
const FABRIC_SWATCHES={linen:[233,226,211],navy:[36,49,67],black:[33,35,37],forest:[42,65,53],sand:[192,166,130],gray:[179,182,177]};
const THREAD_SWATCHES={charcoal:'#222321',cream:'#e8dcc3',white:'#f4f5ed',gold:'#c89b46',red:'#b7523b',green:'#315f3b',blue:'#3269a5'};
let fabricCache={key:null,canvas:null};let cleanCapture=false;
// Indexed mask objects support individual stitch strategy and selective removal.
let objects=[], componentMap=null, selectedObject=-1,objectVersion=-1, objectOverrides={},smallArea=.18, garment='cap';