// A repeat is sampled in turns around the contour and across the band width.
const bandRecipes = new Map(patternIds.map(id => [id, {
  pattern: ({diamonds:'lattice', arch:'deco'})[id] || id,
  texture:'smooth', pitch:1, relief:1
}]));
function bandHeight(id, turns, across) {
  const edge = Math.min(1, Math.max(0, (1-Math.abs(across*2-1))*6));
  return edge * MoldForms.reliefAt(bandRecipes.get(id), turns, across);
}

function reliefMenu(grid, anchor, choose, canWrap) {
  const row=document.createElement('nav');
  row.className='md-wide fv-relief-categories';
  row.setAttribute('aria-label','Emboss category');
  const pane=grid.closest('[data-ms-pane="emboss"]');
  if(pane)pane.prepend(row);else anchor.before(row);
  const tiles=[...grid.querySelectorAll('[data-pattern]')];
  function tab(label,action){
    const b=document.createElement('button');b.type='button';b.textContent=label;b.onclick=action;row.append(b);return b;
  }
  const symbol=tab('Symbol',()=>grid.querySelector('[data-pattern="circle"]').click());
  const patterns=tab('Pattern',()=>choose('wrap'));
  const upload=tab('Upload',()=>choose('image'));
  for(const tile of tiles){
    const id=tile.dataset.pattern;
    if(!bandRecipes.has(id))continue;
    tile.onclick=()=>choose('wrap',id);
  }
  function sync(id,visible=true,motif=null){
    const wrapping=id==='wrap', image=id==='image';
    symbol.setAttribute('aria-pressed',String(!wrapping&&!image));
    patterns.setAttribute('aria-pressed',String(wrapping));
    upload.setAttribute('aria-pressed',String(image));
    patterns.disabled=!canWrap();
    patterns.title=patterns.disabled?'Wraparound patterns require a vessel in Shape Builder.':'';
    row.hidden=!visible;
    for(const tile of tiles){
      tile.hidden=bandRecipes.has(tile.dataset.pattern)!==wrapping;
      tile.setAttribute('aria-pressed',String(tile.dataset.pattern===(wrapping?motif:id)));
    }
    const drawer=grid.closest('details');
    drawer.querySelector('summary').textContent=wrapping?'Wraparound patterns':'Symbols';
    drawer.querySelector('.fv-relief-preview').hidden=wrapping||image;
  }
  return {sync};
}

async function readReliefImage(file) {
  const url=URL.createObjectURL(file);
  try {
    const img=new Image();img.src=url;await img.decode();
    const scale=Math.min(1,640/Math.max(img.naturalWidth,img.naturalHeight));
    const canvas=document.createElement('canvas');
    canvas.width=Math.max(1,Math.round(img.naturalWidth*scale));
    canvas.height=Math.max(1,Math.round(img.naturalHeight*scale));
    const ctx=canvas.getContext('2d');
    ctx.drawImage(img,0,0,canvas.width,canvas.height);
    const pixels=ctx.getImageData(0,0,canvas.width,canvas.height).data;
    const transparent=pixels.some((v,i)=>i%4===3&&v<32);
    const bits=Uint8Array.from({length:canvas.width*canvas.height},(_,i)=>{
      const j=i*4;
      return transparent?pixels[j+3]:255-Math.round(.2126*pixels[j]+.7152*pixels[j+1]+.0722*pixels[j+2]);
    });
    if(!bits.some(v=>v>=128))throw Error('Choose an image with a visible silhouette or darker artwork on a light background.');
    return fromLegacy(MoldEmboss.mask(bits,canvas.width,canvas.height));
  }finally{URL.revokeObjectURL(url);}
}

function uploadPreview(anchor){
  const figure=document.createElement('figure');figure.className='fv-relief-preview';figure.hidden=true;
  const canvas=document.createElement('canvas'),caption=document.createElement('figcaption');
  canvas.style.cssText='display:block;width:100%;max-width:360px;height:auto';
  figure.append(canvas,caption);anchor.before(figure);
  return (shape,name)=>{
    figure.hidden=!shape;
    if(shape){MoldEmboss.preview(canvas,shape);caption.textContent=name;canvas.setAttribute('aria-label',name+' relief silhouette');}
  };
}
