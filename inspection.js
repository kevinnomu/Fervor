(() => {
  const by = id => document.getElementById(id);
  const stage = by('ms-stage'), result = by('ms-measure-result');
  const axis = by('ms-section-axis'), depth = by('ms-section-depth'), flip = by('ms-section-flip');
  const viewport = () => window.FervorMoldStudio?.inspectionViewport();
  const svgNS = 'http://www.w3.org/2000/svg';
  const overlay = document.createElementNS(svgNS,'svg');
  overlay.id='ms-measure-overlay';overlay.setAttribute('aria-hidden','true');
  stage.append(overlay);
  const line=document.createElementNS(svgNS,'line');
  const markers=[0,1].map(()=>{const dot=document.createElementNS(svgNS,'circle');dot.setAttribute('r','4');return dot;});
  overlay.append(line,...markers);
  let mode=null,points=[],start=null,bounds=null;
  function clear(){
    points=[];start=null;result.textContent='Select the first point on the model.';project();
  }
  function project(){
    const vp=viewport();
    overlay.style.display=mode==='measure' && points.length?'block':'none';
    if(mode!=='measure'||!vp||!points.length)return;
    const size=stage.getBoundingClientRect();
    const xy=points.map(({mesh,local})=>{
      const position=mesh.localToWorld(local.clone()).project(vp.camera);
      return {x:(position.x+1)*size.width/2,y:(1-position.y)*size.height/2,visible:Math.abs(position.z)<=1};
    });
    markers.forEach((dot,i)=>{
      dot.style.display=xy[i]?.visible?'':'none';
      if(xy[i]){dot.setAttribute('cx',xy[i].x);dot.setAttribute('cy',xy[i].y);}
    });
    line.style.display=xy.length===2&&xy.every(p=>p.visible)?'':'none';
    xy.forEach((p,i)=>{line.setAttribute('x'+(i+1),p.x);line.setAttribute('y'+(i+1),p.y);});
  }
  function section(){
    const vp=viewport();
    if(mode!=='section'||!bounds||!vp)return;
    const key=axis.value,low=bounds.min[key],high=bounds.max[key];
    const level=low+(high-low)*Number(depth.value)/100;
    by('ms-section-value').textContent=vp.sectionPlane(key,level,flip.checked)?level.toFixed(2)+' mm':'Section preview requires WebGL';
  }
  function reset(){
    if(mode==='section')viewport()?.sectionPlane(null);
    mode=null;bounds=null;clear();
    delete stage.dataset.inspection;
  }
  function select(name){
    reset();
    if(name!=='measure'&&name!=='section')return;
    const vp=viewport();if(!vp?.previewRoot)return;
    mode=name;stage.dataset.inspection=name;
    if(name==='section'){bounds=vp.sectionBounds();section();}
  }
  stage.addEventListener('pointerdown',event=>{
    if(mode==='measure'&&event.button===0&&event.isPrimary&&event.target.matches('canvas,svg[aria-label="Interactive 3D model"]'))
      start={x:event.clientX,y:event.clientY,id:event.pointerId};
  },true);
  stage.addEventListener('pointercancel',()=>{start=null;});
  stage.addEventListener('pointerup',event=>{
    if(mode!=='measure'||start?.id!==event.pointerId)return;
    const down=start;start=null;
    if(Math.hypot(event.clientX-down.x,event.clientY-down.y)>4)return;
    const hit=viewport().pick(event);if(!hit)return;
    if(points.length===2)points=[];
    points.push({mesh:hit.object,local:hit.object.worldToLocal(hit.point.clone())});
    if(points.length===1)result.textContent='Select the second point on the model.';
    else{
      const [a,b]=points.map(p=>p.mesh.localToWorld(p.local.clone()));
      result.textContent=a.distanceTo(b).toFixed(2)+' mm';
    }
    project();
  },true);
  by('ms-measure-clear').onclick=clear;
  for(const control of [axis,depth,flip])control.addEventListener('input',section);
  by('ms-section-end').onclick=event=>{
    const floating=event.currentTarget.closest('.fv-tool-settings:popover-open');
    if(floating)floating.querySelector('header button').click();
    else by('ms-subnav').querySelector('[data-ms-select="orbit"]').click();
  };
  window.addEventListener('fervor:workspace-change',reset);
  window.FervorInspection={select,reset,project};
})();
