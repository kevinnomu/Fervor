// Both editors use the same stamp masks and the same two relief categories.
function reliefMenu(grid, anchor, choose, canWrap) {
  const row=document.createElement('div'), choices=document.createElement('div');
  row.className='md-switch md-wide fv-relief-categories';
  row.setAttribute('role','group');row.setAttribute('aria-label','Emboss category');
  choices.className='md-wide fv-relief-options';
  anchor.before(row,choices);
  const tiles=[...grid.querySelectorAll('[data-pattern]')];
  function button(host,label,action){
    const b=document.createElement('button');b.type='button';b.textContent=label;b.onclick=action;host.append(b);return b;
  }
  const symbol=button(row,'Symbol',()=>tiles.find(t=>t.dataset.pattern==='circle').click());
  const patternTab=button(row,'Pattern',()=>canWrap()?choose('wrap'):tiles.find(t=>t.dataset.pattern==='waves').click());
  const wrap=button(choices,'Wrap around',()=>choose('wrap'));
  const upload=button(row,'Upload',()=>choose('image'));
  function sync(id,visible=true){
    const patterned=id==='wrap'||patternIds.includes(id);
    for(const [b,on] of [[symbol,!patterned&&id!=='image'],[patternTab,patterned],[wrap,id==='wrap']])b.setAttribute('aria-pressed',String(on));
    row.hidden=!visible;wrap.hidden=!patterned||!canWrap();
    upload.setAttribute('aria-pressed',String(id==='image'));
    choices.hidden=!visible||wrap.hidden;
    for(const tile of tiles){
      tile.hidden=patternIds.includes(tile.dataset.pattern)!==patterned;
      tile.setAttribute('aria-pressed',String(tile.dataset.pattern===id));
    }
    const drawer=grid.closest('details');
    drawer.querySelector('summary').textContent=patterned?'Pattern stamps':'Symbols';
    drawer.querySelector('.fv-relief-preview').hidden=id==='wrap'||id==='image';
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
