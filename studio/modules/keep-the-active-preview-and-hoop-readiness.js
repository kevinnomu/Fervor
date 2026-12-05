// Keep the active preview and hoop readiness within reach at every window width.
(() => {
  const bar = document.querySelector('#stitch-lab .sl-guided-bar');
  const lab = bar.closest('#stitch-lab');
  const views = bar.querySelector('.view-switch');
  const buttons = [...views.querySelectorAll('[data-view]')];
  const chooser = document.createElement('select');
  chooser.className = 'sl-chip compact-view';
  chooser.setAttribute('aria-label', 'Preview view');
  for (const button of buttons) chooser.add(new Option(button.textContent, button.dataset.view));
  views.after(chooser);
  chooser.onchange = () => buttons.find(b => b.dataset.view === chooser.value)?.click();
  function sync() { chooser.value = buttons.find(b => b.getAttribute('aria-pressed') === 'true')?.dataset.view || 'thread'; }
  new MutationObserver(sync).observe(views, {subtree:true, attributes:true, attributeFilter:['aria-pressed']});
  sync();

  const more = document.createElement('details');
  more.className = 'stitch-bar-more';
  more.innerHTML = '<summary class="sl-chip" aria-label="More preview controls">More</summary><div class="stitch-bar-menu"></div>';
  bar.append(more);
  const menu = more.lastElementChild;
  const movable = ['.sl-stats','#sl-tool-mode','.sl-preview-tools .sl-pop-wrap','.garment-hoops-wrap'].map(selector => {
    const element = bar.querySelector(selector);
    const home = document.createComment(selector);
    element.before(home);
    return {element, home};
  });
  let layout = -1;
  function setMode(level) {
    if (layout === level) return;
    const guided = lab.classList.contains('sl-guided');
    movable.forEach(({element, home}, i) => {
      const collapse = (i === 0 && !guided && level >= 1) || (i === 1 && level >= 1) || (i >= 2 && level >= 3 && (!guided || getComputedStyle(views.parentElement).display !== 'none'));
      if (collapse) {if(element.parentElement!==menu)menu.append(element);} else if(home.nextSibling!==element)home.after(element);
    });
    bar.dataset.widthMode = String(level);
    more.hidden = !menu.childElementCount;
    layout = level;
  }
  function fits() {
    const r = bar.getBoundingClientRect();
    const visible = [...bar.children].filter(el => el.offsetWidth);
    return visible.every(el => el.getBoundingClientRect().right <= r.right - 2 && el.scrollWidth <= el.clientWidth + 2);
  }
  function measure() {
    if (!bar.clientWidth) return;
    for (let level=0; level<4; level++) { setMode(level); if (fits()) break; }
  }
  let frame;
  function schedule() { cancelAnimationFrame(frame); frame=requestAnimationFrame(measure); }
  new ResizeObserver(schedule).observe(bar);
  // Exclude our own DOM relocations from the measurement observer.
  const stats = movable[0].element;
  const counts = [...stats.querySelectorAll('strong'),bar.querySelector('#hoop-fit-status'),bar.querySelector('#garment-hoop-count')];
  const observer = new MutationObserver(schedule);
  for (const count of counts) observer.observe(count,{subtree:true,characterData:true,childList:true});
  new MutationObserver(() => {layout=-1; schedule();}).observe(lab,{attributes:true,attributeFilter:['class','data-guide-step']});
  document.fonts?.ready.then(schedule);
  document.addEventListener('pointerdown', e => {if (!more.contains(e.target)) more.open=false;});
  document.addEventListener('keydown', e => {if (e.key==='Escape' && more.open) {more.open=false;more.firstElementChild.focus();}});
  menu.addEventListener('click',e=>{if(e.target.closest('#inspect-stitches,#inspect-jumps,#sl-tool-mode'))more.open=false;});
  schedule();
})();
