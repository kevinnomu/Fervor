// A vertical splitter on the canvas-facing edge of Shape Builder's inspector.
(() => {
  function install(panel,property){
  const grip = document.createElement('span');
  grip.className = 'md-panel-width-grip';
  grip.tabIndex = 0;
  grip.setAttribute('role', 'separator');
  grip.setAttribute('aria-orientation', 'vertical');
  grip.setAttribute('aria-controls', panel.id);
  grip.setAttribute('aria-label', 'Tools panel width');
  grip.title = 'Drag to resize tools panel · Left and Right arrow keys';
  grip.innerHTML = '<svg aria-hidden="true" width="8" height="24" viewBox="0 0 8 24" fill="currentColor"><circle cx="4" cy="5" r="1.8"/><circle cx="4" cy="12" r="1.8"/><circle cx="4" cy="19" r="1.8"/></svg>';
  panel.prepend(grip);
  const body = panel.parentElement;
  let drag;
  const clamp = (n, min, max) => Math.max(min, Math.min(n, max));
  function limits() {
    const available = body.clientWidth;
    const max = Math.min(680, Math.floor(available * (available > 900 ? .55 : .85)));
    return {min: Math.min(238, max), max};
  }
  function resize(width) {
    const {min, max} = limits();
    if (max) body.style.setProperty(property, clamp(width,min,max)+'px');
  }
  function measure() {
    if (!panel.clientWidth) return;
    const {min,max} = limits();
    grip.setAttribute('aria-valuemin',min);
    grip.setAttribute('aria-valuemax',max);
    const width = Math.round(panel.getBoundingClientRect().width);
    grip.setAttribute('aria-valuenow',width);
    grip.setAttribute('aria-valuetext',width+' pixels');
  }
  new ResizeObserver(measure).observe(panel);
  grip.onpointerdown = e => {
    if (e.button !== 0 || !e.isPrimary || drag) return;
    drag = {id:e.pointerId, x:e.clientX, width:panel.getBoundingClientRect().width};
    grip.setPointerCapture(e.pointerId);
    grip.focus({preventScroll:true});
    e.preventDefault();
  };
  grip.onpointermove = e => {
    if (drag?.id === e.pointerId) resize(drag.width + drag.x - e.clientX);
  };
  grip.onpointercancel = e => { if (drag?.id === e.pointerId) resize(drag.width); };
  grip.onlostpointercapture = () => { drag = null; };
  grip.onkeydown = e => {
    const width = panel.getBoundingClientRect().width;
    const step = e.shiftKey ? 48 : 12;
    const {min,max} = limits();
    const next = {ArrowLeft:width+step,ArrowRight:width-step,Home:min,End:max}[e.key];
    if (next === undefined) return;
    e.preventDefault();
    e.stopPropagation();
    resize(next);
  };
  }
  install(document.getElementById('md-inspector'),'--md-user-panel-width');
  for(const [id,property] of [['ms-panel','--ms-user-panel-width'],['bay-inspector','--bay-user-panel-width'],['fvv-inspector','--vector-user-panel-width']]){const p=document.getElementById(id);if(p)install(p,property);}
  install(document.getElementById('sl-inspector'),'--sl-user-panel-width');
})();
