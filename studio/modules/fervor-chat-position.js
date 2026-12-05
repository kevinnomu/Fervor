// A conversation opens above Prompt. Unpinning only changes the panel's placement.
window.FervorChatPosition = function(panel, stage, control, title, icon, undock) {
  let position = null, drag = null;
  function clamp() {
    if (!position || panel.hidden || panel.dataset.layout !== 'floating') return;
    const bounds = stage.getBoundingClientRect(), box = panel.getBoundingClientRect();
    if (!bounds.width || !bounds.height) return;
    position.x = Math.max(0, Math.min(position.x, bounds.width - box.width));
    position.y = Math.max(0, Math.min(position.y, bounds.height - box.height));
    panel.style.setProperty('--dc-left', position.x + 'px');
    panel.style.setProperty('--dc-top', position.y + 'px');
  }
  function set(free) {
    if (free) {
      const bounds = stage.getBoundingClientRect(), box = panel.getBoundingClientRect();
      position = {x: box.left - bounds.left, y: box.top - bounds.top};
    } else { position = null; drag = null; }
    panel.toggleAttribute('data-free', free);
    title.tabIndex = 0;
    title.title = 'Move chat · drag or use arrow keys';
    control.setAttribute('aria-pressed', String(!free));
    icon(control, free ? 'pin' : 'unpin', free ? 'Pin chat above Prompt' : 'Unpin to move chat');
    clamp();
  }
  title.addEventListener('pointerdown', e => {
    if (e.button !== 0) return;
    undock();if(!position)set(true);
    drag = {id:e.pointerId, x:e.clientX-position.x, y:e.clientY-position.y};
    title.setPointerCapture(e.pointerId); e.preventDefault();
  });
  title.addEventListener('pointermove', e => {
    if (!drag || e.pointerId !== drag.id) return;
    position = {x:e.clientX-drag.x, y:e.clientY-drag.y}; clamp();
  });
  for (const type of ['pointerup','lostpointercapture','pointercancel']) title.addEventListener(type, () => {drag=null;});
  title.addEventListener('keydown', e => {
    const dir = {ArrowLeft:[-1,0],ArrowRight:[1,0],ArrowUp:[0,-1],ArrowDown:[0,1]}[e.key];
    if (!dir) return;
    undock();if(!position)set(true);
    e.preventDefault(); const step=e.shiftKey?32:8;
    position.x+=dir[0]*step;position.y+=dir[1]*step;clamp();
  });
  const boundsObserver = new ResizeObserver(()=>requestAnimationFrame(clamp)); boundsObserver.observe(stage);boundsObserver.observe(panel);
  set(false);
  return {reset:()=>set(false), toggle:()=>set(!position)};
};
