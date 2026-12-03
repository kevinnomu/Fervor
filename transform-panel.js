// Inserted inside the Model editor so a completed gesture uses its normal undo and save path.
const transformAxes=['x','y','z'];
const transformGroups=new Map();
const axisVectors=[[-.91,.41],[0,-1],[.91,.41]];
const transformHost=Ee('ground').parentElement;
const plateButton=Ee('ground');
transformHost.replaceChildren();
function getAxis(mode,axis){
 const root=Ie.root;
 return mode==='rotate'?Dt.radToDeg(root.rotation[axis]):(mode==='scale'?root.scale:root.position)[axis];
}
function setAxis(mode,axis,value){
 if(mode==='rotate')Ie.root.rotation[axis]=Dt.degToRad(value);
 else (mode==='scale'?Ie.root.scale:Ie.root.position)[axis]=value;
 Ie.root.updateMatrixWorld(true);zt.draw();
}
function activateAxisMode(mode){va=mode;zt?.setMode('transform',mode);}
function z3(){
 if(!Ie)return;
 for(const [mode,group] of transformGroups){
  for(const axis of transformAxes)group.inputs[axis].value=+getAxis(mode,axis).toFixed(4);
  group.section.dataset.active=String(mode===va);
 }
}
function Y5(mode){va=mode;Qr('transform');z3();}
const ringAngles=[-55,0,55];
function axisGraphic(mode,index){
 const axis=transformAxes[index],[dx,dy]=axisVectors[index];
 const shape=mode==='rotate'
  ? '<ellipse cx="0" cy="0" rx="37" ry="12" transform="rotate('+ringAngles[index]+')"/>'
  : '<path d="M0 0 L40 0"/>'+(mode==='translate'?'<path class="axis-tip" d="M34 -4 L43 0 L34 4Z"/>':'<rect class="axis-tip" x="34" y="-4" width="8" height="8"/>');
 const angle=mode==='rotate'?0:Math.atan2(dy,dx)*180/Math.PI;
 const label=mode==='rotate'?[[24,-28],[47,1],[-24,-28]][index]:[dx*53,dy*48];
 return '<g class="axis-'+axis+'" data-axis="'+axis+'"><title>Drag '+axis.toUpperCase()+'</title><g transform="rotate('+angle+')"><g class="axis-hit">'+shape+'</g>'+shape+'</g><text x="'+label[0]+'" y="'+label[1]+'">'+axis.toUpperCase()+'</text></g>';
}
for(const [mode,name,unit] of [['translate','Move','mm'],['rotate','Rotate','°'],['scale','Scale','×']]){
 const section=document.createElement('section');section.className='fv-transform-group';section.dataset.transform=mode;
 section.innerHTML='<header><h3>'+name+'</h3><small>'+unit+'</small></header><svg viewBox="-75 -57 150 91" aria-label="'+name+' axis diagram"><g class="axis-origin"><path d="M-7 -4 0 -8 7 -4 7 4 0 8 -7 4Z"/></g>'+transformAxes.map((_,i)=>axisGraphic(mode,i)).join('')+'</svg><div class="fv-coordinate-row"></div>';
 const inputs={},row=section.querySelector('.fv-coordinate-row'),svg=section.querySelector('svg');
 for(const axis of transformAxes){
  const label=document.createElement('label'),input=document.createElement('input');
  label.className='axis-'+axis;label.append(axis.toUpperCase(),input);input.type='number';input.step='any';input.setAttribute('aria-label',name+' '+axis.toUpperCase());if(mode==='scale')input.min='0.0001';
  inputs[axis]=input;row.append(label);if(mode==='translate')window.FervorUnits?.setInputKind(input,1);
  input.onfocus=()=>activateAxisMode(mode);
  input.onchange=()=>{const value=input.valueAsNumber;if(!Ie||!Number.isFinite(value)||(mode==='scale'&&value<=0)){z3();return;}
   if(value===getAxis(mode,axis))return;const before=Ca(Ie.root);setAxis(mode,axis,value);ir({type:'transform',before,after:Ca(Ie.root)});};
  input.onkeydown=e=>{if(e.key==='Enter'){e.preventDefault();input.blur();}if(e.key==='Escape'){z3();input.blur();}};
 }
 let drag;
 const point=e=>new DOMPoint(e.clientX,e.clientY).matrixTransform(svg.getScreenCTM().inverse());
 const ringAngle=(p,i)=>{const a=ringAngles[i]*Math.PI/180,c=Math.cos(a),s=Math.sin(a);return Math.atan2((-p.x*s+p.y*c)/12,(p.x*c+p.y*s)/37);};
 svg.onpointerdown=e=>{const handle=e.target.closest('[data-axis]');if(!Ie||!handle||drag||e.button!==0)return;
  e.preventDefault();activateAxisMode(mode);const axis=handle.dataset.axis,i=transformAxes.indexOf(axis),p=point(e);
  drag={id:e.pointerId,axis,i,p,angle:ringAngle(p,i),degrees:0,start:getAxis(mode,axis),doc:Ie,before:Ca(Ie.root)};
  svg.setPointerCapture(e.pointerId);handle.classList.add('is-dragging');};
 svg.onpointermove=e=>{if(!drag||e.pointerId!==drag.id||Ie!==drag.doc)return;
  const p=point(e),[dx,dy]=axisVectors[drag.i],distance=(p.x-drag.p.x)*dx+(p.y-drag.p.y)*dy;
  let value;
  if(mode==='rotate'){const a=ringAngle(p,drag.i),d=a-drag.angle;drag.degrees+=Math.atan2(Math.sin(d),Math.cos(d))*180/Math.PI;drag.angle=a;value=drag.start+drag.degrees;}
  else value=mode==='scale'?Math.max(.0001,Math.min(10000,drag.start*Math.exp(distance/65))):drag.start+distance*.4;
  setAxis(mode,drag.axis,value);z3();};
 function finish(e,cancel){
  if(!drag||e.pointerId!==drag.id)return;const last=drag;drag=null;svg.querySelector('.is-dragging')?.classList.remove('is-dragging');
  if(Ie!==last.doc)return;
  if(cancel){setAxis(mode,last.axis,last.start);z3();}
  else if(last.start!==getAxis(mode,last.axis))ir({type:'transform',before:last.before,after:Ca(Ie.root)});
 }
 svg.onpointerup=e=>finish(e,false);svg.onpointercancel=svg.onlostpointercapture=e=>finish(e,true);
 if(mode==='translate')section.append(plateButton);
 if(mode==='translate'){
  const updateUnit=()=>{section.querySelector('header small').textContent=window.FervorUnits?.unit||'mm';};
  updateUnit();window.addEventListener('fervor:units-change',updateUnit);
 }
 transformHost.append(section);transformGroups.set(mode,{section,inputs});
}
