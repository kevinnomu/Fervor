// Both editors use the same stamp masks and the same two relief categories.
function reliefMenu(grid, anchor, choose, canWrap, allowImage=false) {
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
  const upload=allowImage?button(choices,'Your logo…',()=>choose('image')):null;
  function sync(id,visible=true){
    const patterned=id==='wrap'||patternIds.includes(id);
    for(const [b,on] of [[symbol,!patterned],[patternTab,patterned],[wrap,id==='wrap']])b.setAttribute('aria-pressed',String(on));
    row.hidden=!visible;wrap.hidden=!patterned||!canWrap();
    if(upload){upload.hidden=patterned;upload.setAttribute('aria-pressed',String(id==='image'));}
    choices.hidden=!visible||(wrap.hidden&&(!upload||upload.hidden));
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
