// Slice in build coordinates (Z up), then sweep the relief along the actual
// exterior contour. The Boolean union keeps the pattern in the exported solid.
function wrapContour(points) {
  const edges = [];
  let length = 0;
  points.forEach((a,i) => {
    const b = points[(i+1)%points.length], dx = b[0]-a[0], dy = b[1]-a[1];
    const size = Math.hypot(dx,dy);
    if (size < 1e-7) return;
    edges.push({a, dx:dx/size, dy:dy/size, start:length});
    length += size;
  });
  function at(distance) {
    const s = ((distance % length) + length) % length;
    let lo=0, hi=edges.length;
    while (hi-lo>1) {
      const mid=(lo+hi)>>1;
      if (edges[mid].start<=s) lo=mid; else hi=mid;
    }
    const {a,dx,dy,start}=edges[lo];
    return {x:a[0]+dx*(s-start), y:a[1]+dy*(s-start), dx,dy};
  }
  return {edges,length,at};
}

function wrapTube(kernel, contour, start, end, z, width, depth, closed) {
  // Retain every corner within this stroke, including on square profiles.
  const distances=[start,...contour.edges.map(e=>e.start).filter(s=>s>start+1e-6 && s<end-1e-6)];
  if (!closed) distances.push(end);
  const sides=24, positions=[], triangles=[];
  for (const distance of distances) {
    const sample=Math.min(contour.length*.0005,width*.12);
    const p=contour.at(distance), before=contour.at(distance-sample), after=contour.at(distance+sample);
    const dx=after.x-before.x, dy=after.y-before.y, length=Math.hypot(dx,dy)||1;
    for (let j=0;j<sides;j++) {
      const a=2*Math.PI*(j+.25)/sides, r=depth*Math.cos(a);
      positions.push(p.x+r*dy/length, p.y-r*dx/length, z+width/2*Math.sin(a));
    }
  }
  for (let i=0;i<distances.length-(closed?0:1);i++) {
    const next=(i+1)%distances.length;
    for (let j=0;j<sides;j++) {
      const k=(j+1)%sides, a=i*sides+j, b=next*sides+j, c=next*sides+k, d=i*sides+k;
      triangles.push(a,b,c,a,c,d);
    }
  }
  if (!closed) {
    const last=(distances.length-1)*sides;
    for (let j=1;j<sides-1;j++) triangles.push(0,j,j+1,last,last+j+1,last+j);
  }
  return new kernel.Manifold(new kernel.Mesh({numProp:3,vertProperties:Float32Array.from(positions),triVerts:Uint32Array.from(triangles)}));
}

// Build a closed relief band against horizontal slices of the selected mesh.
// One shared column at the seam keeps the surface watertight over a full turn.
function patternedBand(kernel, solid, height, settings, reference) {
  const {width,depth,repeats,indent,motif}=settings;
  const steps=20, count=Math.max(96,steps*repeats), vertices=[], faces=[];
  const origin=reference.at(0);
  const overlap=Math.min(.05,depth*.2);
  function quad(a,b,c,d){faces.push(a,b,c,a,c,d);}
  for(let j=0;j<=steps;j++){
    const across=j/steps, z=height+width*(across-.5);
    const slice=solid.slice(z);
    let contour;
    try{
      const loop=outerLoop(slice);
      if(!loop)throw Error('Move the entire pattern band onto the side wall.');
      contour=wrapContour(loop);
    }finally{slice.delete();}
    // The kernel may start each slice at a different vertex. Align their
    // origins to the same point before mapping distance around each loop.
    let start=0,nearest=Infinity;
    for(let k=0;k<contour.edges.length;k++){
      const e=contour.edges[k],len=(contour.edges[k+1]?.start??contour.length)-e.start;
      const t=Math.max(0,Math.min(len,(origin.x-e.a[0])*e.dx+(origin.y-e.a[1])*e.dy));
      const dist=Math.hypot(e.a[0]+t*e.dx-origin.x,e.a[1]+t*e.dy-origin.y);
      if(dist<nearest){nearest=dist;start=e.start+t;}
    }
    for(let i=0;i<count;i++){
      const u=i/count, d=start+u*contour.length, p=contour.at(d);
      const delta=contour.length/count*.25, a=contour.at(d-delta), b=contour.at(d+delta);
      const dx=b.x-a.x,dy=b.y-a.y,n=Math.hypot(dx,dy)||1;
      const v=FervorEmbossLibrary.bandHeight(motif,u*repeats,across);
      const relief=(depth+overlap)*v-overlap;
      const inside=indent?-relief:-2*overlap, outside=indent?2*overlap:relief;
      for(const r of [inside,outside])vertices.push(p.x+r*dy/n,p.y-r*dx/n,z);
      const at=2*(j*count+i),next=2*(j*count+(i+1)%count);
      if(j===0)quad(at,next,next+1,at+1);
      if(j===steps)quad(at,at+1,next+1,next);
      if(j<steps){
        const up=2*count;
        quad(at+1,next+1,next+up+1,at+up+1);
        quad(at,at+up,next+up,next);
      }
    }
  }
  const mesh=new kernel.Mesh({numProp:3,vertProperties:Float32Array.from(vertices),triVerts:Uint32Array.from(faces)});
  return new kernel.Manifold(mesh);
}

function outerLoop(slice){
  const area=loop=>loop.reduce((sum,p,i)=>{const q=loop[(i+1)%loop.length];return sum+p[0]*q[1]-p[1]*q[0];},0);
  return slice.toPolygons().filter(loop=>area(loop)>0).sort((a,b)=>area(b)-area(a))[0];
}

function wrapRow(kernel, solid, height, settings, preview=false) {
  const slice=solid.slice(height), strokes=[];
  try {
    const outside=outerLoop(slice);
    if (!outside) throw Error('This height misses the part. Move the ring onto its side wall.');
    const contour=wrapContour(outside), {style,width,depth,repeats,gap}=settings;
    if(settings.motif)return patternedBand(kernel,solid,height,settings,contour);
    if (style==='straight') return wrapTube(kernel,contour,0,contour.length,height,width,depth,true);
    const pitch=contour.length/repeats;
    if (style==='dotted' && pitch<=width || style==='dashed' && pitch<=gap ||
        style==='dashdot' && pitch<=width+2*gap) throw Error('The marks do not fit around this ring. Reduce their count, width, or gap.');
    const ball=style==='dashed' ? null : kernel.Manifold.sphere(1,32);
    try {
      function dot(distance) {
        const p=contour.at(distance), r=width/2;
        strokes.push(ball.transform([p.dx*r,p.dy*r,0,0, -p.dy*depth,p.dx*depth,0,0, 0,0,r,0, p.x,p.y,height,1]));
      }
      for(let i=0;i<repeats;i++) {
        const start=i*pitch;
        if(style==='dotted') dot(start+pitch/2);
        else {
          const length=style==='dashdot'?pitch-width-2*gap:pitch-gap;
          strokes.push(wrapTube(kernel,contour,start,start+length,height,width,depth,false));
          if(style==='dashdot') dot(start+length+gap+width/2);
        }
      }
      return preview ? kernel.Manifold.compose(strokes) : kernel.Manifold.union(strokes);
    } finally {ball?.delete();}
  } finally {slice.delete();for(const stroke of strokes)stroke.delete();}
}

function prepareWrap(kernel, mesh) {
  const {input,attrs,groups,id}=k5(kernel,mesh.geometry,true);
  const source=new kernel.Manifold(input);
  try{
    if(source.status()!=='NoError')throw Error('Close the model mesh before adding wraparound lines.');
    const world=mesh.matrixWorld.clone();
    const buildMatrix=new Be().makeRotationX(Math.PI/2).multiply(world);
    const build=source.transform(buildMatrix.elements);
    return {mesh,geometry:mesh.geometry,world,source,build,attrs,groups,id,toLocal:buildMatrix.invert(),
      dispose(){build.delete();source.delete();}};
  }catch(error){source.delete();throw error;}
}

function wrappedGeometry(kernel, prepared, settings, previewOnly=false) {
  const {source,build,attrs,groups,id,toLocal,mesh}=prepared;
  const cleanup=[];
  function keep(solid){cleanup.push(solid);return solid;}
  try {
    const bounds=build.boundingBox(), start=bounds.min[2]+settings.height;
    const end=start+(settings.rows-1)*settings.spacing;
    if(start-settings.width/2<bounds.min[2] || end+settings.width/2>bounds.max[2])throw Error('Keep every ring inside the part height, including half its line width.');
    if(settings.rows>1 && settings.spacing<=settings.width)throw Error('Set ring spacing larger than line width to keep the rings separate.');
    const rows=[];
    for(let i=0;i<settings.rows;i++) rows.push(keep(wrapRow(kernel,build,start+i*settings.spacing,settings,previewOnly)));
    const pattern=rows.length===1?rows[0]:keep(kernel.Manifold.compose(rows));
    const local=keep(pattern.transform(toLocal.elements));
    if(previewOnly)return O5(local.getMesh(),[],[],0);
    // Keep the existing surface shading. The cut boundaries get independent
    // normals from the swept relief instead of averaging across the join.
    const normalIndex=attrs.findIndex(([name])=>name==='normal');
    const offset=attrs.slice(0,normalIndex).reduce((sum,[,attr])=>sum+attr.itemSize,0);
    const relief=normalIndex<0?local:keep(local.calculateNormals(offset,48));
    const result=keep(settings.indent?source.subtract(relief):source.add(relief));
    if(result.status()!=='NoError'||result.isEmpty()||(settings.indent?source.volume()-result.volume():result.volume()-source.volume())<=1e-8)throw Error('The relief did not change this surface. Try another height or a smaller line width.');
    const cleaned=keep(result.simplify(Math.min(.0002,settings.depth*.0001)/mesh.matrixWorld.getMaxScaleOnAxis()));
    // Round to the same float positions consumed by STL, then weld and
    // retriangulate any seam slivers that collapsed at that precision.
    const rounded=cleaned.getMesh();
    rounded.tolerance=.00005/mesh.matrixWorld.getMaxScaleOnAxis();
    rounded.merge();
    const printable=keep(new kernel.Manifold(rounded));
    if(printable.status()!=='NoError'||printable.isEmpty())throw Error('The wrap is too fine at this model scale.');
    return O5(printable.getMesh(),attrs,groups,id);
  } finally {for(const item of cleanup.reverse()) item.delete();}
}

const wrapPanel=(()=>{
  const panel=Ee('wrap-patterns'), part=Ee('wrap-part'), status=Ee('wrap-result');
  const input=name=>Ee('wrap-'+name);
  let meshes=[], style='straight', motif=null, busy=false;
  let preview=null, previewGeometry=null, timer, revision=0;
  let prepared=null, placing=false, pinned=false, pointer=null, placementDoc=null;
  const stage=Ee('stage');
  function releasePrepared(){prepared?.dispose();prepared=null;}
  function removePreview(){
    if(!preview)return;
    preview.removeFromParent();
    preview.geometry.dispose();
    preview.material.dispose();
    preview=null;
    previewGeometry=null;
    zt?.draw();
  }
  function clearPreview(){
    ++revision;clearTimeout(timer);timer=null;removePreview();
  }
  function readSettings() {
    const settings={style,motif,indent:Ee('finish').value==='-1'};
    for(const name of ['height','width','depth','rows','spacing','repeats','gap']){
      const field=input(name);
      if(!field.parentElement.hidden && !field.validity.valid)throw Error('Check '+field.parentElement.firstChild.textContent.trim()+'.');
      settings[name]=field.parentElement.hidden ? Number(field.defaultValue) : field.valueAsNumber;
    }
    return settings;
  }
  function schedulePreview() {
    if(timer!=null)return;
    const token=revision,doc=Ie;
    if(busy||!doc||(!placing&&!panel.getClientRects().length))return;
    timer=setTimeout(async()=>{
      try {
        const kernel=await eh();
        if(token!==revision||doc!==Ie||(!placing&&!panel.getClientRects().length))return;
        const mesh=meshes[part.selectedIndex];
        if(!mesh)return;
        const settings=readSettings(),before=mesh.geometry;
        doc.root.updateWorldMatrix(true,true);
        if(prepared?.mesh!==mesh||prepared.geometry!==before||!prepared.world.equals(mesh.matrixWorld)){
          releasePrepared();prepared=prepareWrap(kernel,mesh);
        }
        const geometry=wrappedGeometry(kernel,prepared,settings,true);
        removePreview();
        // Keep the guide beside the document in the viewport. Saves and
        // exports traverse the document only, so a preview cannot be baked in.
        const parent=doc.root.parent;
        if(!parent){geometry.dispose();return;}
        preview=new Ce(geometry,new tn({color:0xffb75e,depthWrite:false,polygonOffset:true,polygonOffsetFactor:-1,polygonOffsetUnits:-1}));
        previewGeometry=before;
        preview.name='Wraparound placement preview';
        preview.matrixAutoUpdate=false;
        preview.matrix.copy(parent.matrixWorld).invert().multiply(mesh.matrixWorld);
        parent.add(preview);
        zt.draw();
        status.textContent='Preview on '+(mesh.name||'selected part')+' at '+settings.height+' mm. '+'Click the surface to place it.';
      }catch(error){if(token===revision){removePreview();status.textContent=error.message||'Unable to preview this ring.';}}
      finally{if(token===revision)timer=null;}
    },24);
  }
  // A preview belongs only to the visible tool and current document.
  new IntersectionObserver(entries=>{if(!entries[0]?.isIntersecting&&!placing){clearPreview();releasePrepared();}}).observe(panel);
  function controls() {
    for(const button of panel.querySelectorAll('[data-wrap-style]'))button.setAttribute('aria-pressed',String(!motif&&button.dataset.wrapStyle===style));
    panel.querySelector('.ms-wrap-action').hidden=!!motif;
    panel.querySelector('ellipse').setAttribute('stroke-dasharray',{straight:'none',dotted:'.1 5',dashed:'8 4',dashdot:'8 4 .1 4'}[style]);
    input('repeats').parentElement.hidden=!motif&&style==='straight';
    input('gap').parentElement.hidden=!!motif||(style!=='dashed'&&style!=='dashdot');
    input('spacing').parentElement.hidden=input('rows').valueAsNumber<=1;
  }
  function defaultHeight(){
    const mesh=meshes[part.selectedIndex];
    if(!mesh)return;
    mesh.updateWorldMatrix(true,false);
    const size=F5(mesh).getSize(new F());
    input('height').value=+(size.y/2).toFixed(3);
    status.textContent='Follows the outer contour at the selected height.';
  }
  function refresh(root) {
    const next=[];
    root.traverse(mesh=>{if(mesh.isMesh && mesh.geometry?.attributes.position?.count)next.push(mesh);});
    if(next.length===meshes.length && next.every((m,i)=>m===meshes[i])){
      if(preview && meshes[part.selectedIndex]?.geometry!==previewGeometry)clearPreview();
      return;
    }
    if(placing&&placementDoc!==Ie)setPlacement(false);
    releasePrepared();meshes=next;
    part.replaceChildren(...meshes.map((m,i)=>new Option(m.name||'Part '+(i+1),String(i))));
    part.parentElement.hidden=meshes.length<2;
    clearPreview();
    if(meshes.length>1){
      root.updateWorldMatrix(true,true);
      const bounds=meshes.map(m=>F5(m).getSize(new F()).lengthSq());
      part.selectedIndex=bounds.indexOf(Math.max(...bounds));
    }
    defaultHeight();
  }
  function setPlacement(on){
    clearPreview();releasePrepared();
    placing=on;pinned=false;pointer=null;placementDoc=on?Ie:null;
    stage.classList.toggle('ms-placing-wrap',on);
    if(_a==='emboss')zt?.setMode(on?'wrap':mark.value==='wrap'?'orbit':'emboss');
    if(on){
      zt?.hideIndicator();
      status.textContent='Click the surface to place the wrap. Drag before releasing to adjust its height.';
      xn(status.textContent);
    }
  }
  function track(event){
    const hit=zt.pick(event),index=hit?meshes.indexOf(hit.object):-1;
    if(index<0)return false;
    const mesh=meshes[index];part.selectedIndex=index;
    const box=prepared?.mesh===mesh&&prepared.geometry===mesh.geometry&&prepared.world.equals(mesh.matrixWorld)?
      prepared.build.boundingBox():null;
    const base=box?box.min[2]:F5(mesh).min.y;
    const height=Math.round((hit.point.y-base)*1000)/1000;
    if(input('height').valueAsNumber!==height||!preview){
      input('height').value=height;schedulePreview();
    }
    return true;
  }
  const canvasEvent=e=>e.target.matches('canvas,svg')||e.target.closest('svg')?.parentElement===stage;
  stage.addEventListener('pointermove',e=>{
    if(placing&&Ie===placementDoc&&canvasEvent(e)&&(!pinned||pointer===e.pointerId)&&
       (pointer===e.pointerId||e.buttons===0)&&e.isPrimary)track(e);
  },true);
  stage.addEventListener('pointerdown',e=>{
    if(busy||!placing||Ie!==placementDoc||!canvasEvent(e)||e.button!==0||!e.isPrimary)return;
    if(track(e)){pointer=e.pointerId;pinned=true;e.target.setPointerCapture(e.pointerId);e.preventDefault();e.stopPropagation();}
  },true);
  stage.addEventListener('pointerup',e=>{
    if(pointer!==e.pointerId)return;
    pointer=null;e.preventDefault();e.stopPropagation();
    if(track(e))commitWrap();else{clearPreview();status.textContent='Click the outer surface to place the wrap.';}
  },true);
  stage.addEventListener('pointercancel',()=>{pointer=null;},true);
  stage.addEventListener('keydown',e=>{if(placing&&e.key==='Escape'){e.preventDefault();e.stopPropagation();setPlacement(false);}});
  for(const button of panel.querySelectorAll('[data-wrap-style]'))button.onclick=()=>{
    style=button.dataset.wrapStyle;motif=null;menu.sync('wrap');controls();setPlacement(true);schedulePreview();
  };
  part.onchange=()=>{pinned=true;defaultHeight();schedulePreview();};
  panel.addEventListener('input',event=>{
    if(event.target.tagName!=='INPUT')return;
    if(event.target===input('height'))pinned=true;
    controls();schedulePreview();
  });
  input('height').addEventListener('keydown',e=>{
    if(e.key==='Enter'&&mark.value==='wrap'){e.preventDefault();commitWrap();}
  });
  async function commitWrap(){
    const doc=Ie, mesh=meshes[part.selectedIndex];
    if(busy)return;
    if(!doc||!mesh){status.textContent='Open a model with a mesh to apply a ring.';return;}
    clearPreview();releasePrepared();pinned=true;
    let settings;
    try {settings=readSettings();} catch(error){status.textContent=error.message;return;}
    busy=true;
    status.textContent='Building wraparound geometry…';
    const before=mesh.geometry;
    try {
      const kernel=await eh();
      if(Ie!==doc||mesh.geometry!==before||!doc.root.getObjectById(mesh.id))throw Error('The model changed. Choose the part again.');
      if(mesh.isSkinnedMesh||mesh.geometry.morphAttributes.position?.length)throw Error('Bake the animated part before adding wraparound lines.');
      doc.root.updateMatrixWorld(true);
      const basis=prepareWrap(kernel,mesh);
      let after;
      try{after=wrappedGeometry(kernel,basis,settings);}finally{basis.dispose();}
      const edit={type:'geometry',mesh,before,after};
      Hr(edit,true);ir(edit);
      status.textContent=settings.rows+' '+(settings.rows===1?'ring':'rings')+' applied. Undo is available.';
    } catch(error){status.textContent=error.message;}
    finally{busy=false;}
  };
  controls();
  const mark=Ee('mark'), emboss=mark.closest('[data-ms-pane]');
  Ee('mark-row').after(panel);
  panel.hidden=true;
  mark.add(new Option('Wrap around','wrap'));
  const grid=Ee('designs'), drawer=grid.closest('details');
  const previewUpload=FervorEmbossLibrary.uploadPreview(drawer);
  const menu=FervorEmbossLibrary.reliefMenu(grid,Ee('mark-row'),(id,selected)=>{
    if(id==='image'){Ee('logo-file').click();return;}
    if(selected)motif=selected;
    controls();mark.value=id;mark.onchange();
  },()=>true);
  const changeMark=mark.onchange;
  let lastMark='pattern';
  mark.onchange=()=>{
    const wrap=mark.value==='wrap';
    previewUpload(mark.value==='image'&&R3?FervorEmbossLibrary.legacy(R3):null,Ee('logo-open').textContent);
    panel.hidden=!wrap;
    emboss.classList.toggle('ms-wrap-selected',wrap);
    clearPreview();releasePrepared();
    if(wrap){
      drawer.hidden=grid.hidden=false;drawer.open=true;menu.sync('wrap',true,motif);setPlacement(true);return;
    }
    if(placing)setPlacement(false);
    if(_a==='emboss')zt?.setMode('emboss');
    lastMark=mark.value;changeMark.call(mark);
    const text=mark.value==='text';
    drawer.hidden=grid.hidden=text||mark.value==='image';
    menu.sync(mark.value==='pattern'?E3:mark.value,!text);
  };
  Ee('finish').addEventListener('change',()=>{if(placing){clearPreview();schedulePreview();}});
  stage.addEventListener('fv-leave-wrap',()=>{
    if(mark.value==='wrap'){
      mark.value=lastMark;
      panel.hidden=true;emboss.classList.remove('ms-wrap-selected');
      setPlacement(false);
    }else{clearPreview();releasePrepared();}
  });
  return {refresh};
})();
