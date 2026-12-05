  const reliefHost=$('emboss-section'), bands=$('band-section'), designGrid=$('mark-designs');
  const markTabs=$('mark-text').parentElement;
  markTabs.classList.add('md-mark-tabs');
  $('mark-text').textContent='Typography';$('mark-logo').textContent='Emboss';$('mark-pattern').hidden=true;
  const canWrapBand=()=>p.mode==='vessel'&&!FervorUtensils.has(p);
  const reliefMenu=FervorEmbossLibrary.reliefMenu(designGrid,markTabs.nextElementSibling,chooseBuilderRelief,canWrapBand);
  designGrid.closest('details').before(bands);
  bands.open=true;
  bands.querySelector('summary').textContent='Wrap around';
  bands.querySelector('.md-hint').textContent='Choose a style and finish, then click the vessel where the band should go.';
  function syncBuilderRelief(){
    const wrap=wrapArmed&&canWrapBand();
    const text=markKind==='text'&&!wrap;
    reliefHost.classList.toggle('md-wrap-active',wrap);
    pressed($('mark-text'),text);pressed($('mark-logo'),!text);
    reliefMenu.sync(wrap?'wrap':markPattern,!text);
    bands.hidden=!wrap;
    if(wrap){designGrid.hidden=false;designGrid.closest('details').hidden=false;}
  }
  function chooseBuilderRelief(id){
    if(id!=='wrap'||!canWrapBand())return;
    setView(false);placing=false;wrapArmed=true;
    $('band-select').value='new';bands.open=true;
    syncBuilderRelief();reliefStatus('Click the vessel at the height of the wrap.');
  }
  $('mark-logo').onclick=()=>{wrapArmed=false;designGrid.querySelector('[data-pattern="circle"]').click();};
  const chooseText=$('mark-text').onclick;
  $('mark-text').onclick=()=>{wrapArmed=false;placing=false;chooseText();syncBuilderRelief();};
  $('band-style').onchange=()=>{if(canWrapBand()){wrapArmed=true;reliefStatus('Click the vessel to place this wrap.');}};
  $('band-z').addEventListener('keydown',e=>{
    if(e.key==='Enter'&&wrapArmed){e.preventDefault();if(commitBand())$('band-select').value='new';}
  });
  const stageForWrap=$('stage');
  let bandPointer=null;
  const onCanvas=e=>!e.target.closest('button,input,select,.fv-tool-settings')&&wrapArmed&&pane==='surface'&&canWrapBand()&&!player.active;
  stageForWrap.addEventListener('pointerdown',e=>{
    if(!onCanvas(e)||!e.isPrimary||e.button!==0||spaceHeld)return;
    if(!surfaceHit(e)){reliefStatus('Click the outer wall of the vessel.');return;}
    bandPointer=e.pointerId;stageForWrap.setPointerCapture(bandPointer);e.preventDefault();e.stopImmediatePropagation();
  },true);
  stageForWrap.addEventListener('pointerup',e=>{
    if(bandPointer!==e.pointerId)return;
    bandPointer=null;e.preventDefault();e.stopImmediatePropagation();
    if(!onCanvas(e))return;
    const hit=surfaceHit(e);
    if(!hit){reliefStatus('Click the outer wall of the vessel.');return;}
    $('band-z').value=+hit[1].toFixed(2);
    if(commitBand())$('band-select').value='new';
  },true);
  stageForWrap.addEventListener('pointercancel',()=>{bandPointer=null;});
  syncBuilderRelief();
