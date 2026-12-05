/* Present the completed application, not its intermediate parser/layout states.
   Readiness is local: no artwork, radio, network request or font is awaited. */
(() => {
  'use strict';
  const root = document.documentElement;
  let state = 'loading', endSeen = false, domSeen = document.readyState !== 'loading';
  let finishing = false, failure = '', watchdog;
  const diagnostics = [];
  const started = performance.now();

  // Match the existing theme controller's saved mode, Art migration and palette
  // without writing preferences. The theme controller remains their owner.
  try {
    let mode = localStorage.getItem('fervor_theme_mode_v1') || 'art';
    
    const dark = mode === 'art' || mode === 'dark' || (mode === 'auto' && matchMedia('(prefers-color-scheme: dark)').matches);
    let background = dark ? '#0c0c0c' : '#ffffff';
    if (mode === 'art') {
      const palette = ['#211b17', '#39302a', '#48352f', '#423029', '#343b31', '#293b39', '#303b46', '#3e3543', '#46413a', '#2f3032'];
      const tint = String(localStorage.getItem('fervor_art_tint_v9') || '').toLowerCase();
      background = palette[0];
      if (/^#[0-9a-f]{6}$/.test(tint)) {
        const rgb = hex => [1, 3, 5].map(i => parseInt(hex.slice(i, i + 2), 16));
        const saved = rgb(tint), distance = hex => rgb(hex).reduce((sum, c, i) => sum + (c - saved[i]) ** 2, 0);
        background = palette.reduce((best, hex) => distance(hex) < distance(best) ? hex : best, background);
      }
    }
    root.style.setProperty('--fv-startup-bg', background);
    root.style.setProperty('--fv-startup-ink', dark ? '#fff8f1' : '#141414');
    root.style.setProperty('--fv-startup-scheme', dark ? 'dark' : 'light');
  } catch (_) { /* Storage can be unavailable; the Art defaults still render. */ }

  // Keep the entrance's last frame while the application initializes in this document.
  const handoff = window.fervorOpeningFrame;
  const entryProgress = Math.max(0, Math.min(1, handoff?.logoProgress || 0));
  if (handoff) {
    root.style.setProperty('--fv-ink-edge',entryProgress*100+'%');
    root.style.setProperty('--fv-ink-solid',(entryProgress*100-4)+'%');
    root.dataset.fvHandoff = handoff.theme;
    for (const [name,value] of Object.entries({
      left:handoff.left,top:handoff.top,width:handoff.width,height:handoff.height,
      'vessel-x':handoff.vesselX,'vessel-y':handoff.vesselY,'vessel-size':handoff.vesselSize
    })) root.style.setProperty('--opening-'+name, value+'px');
    root.style.setProperty('--opening-delay', Math.min(0,handoff.entryTime-performance.now())+'ms');
    root.style.setProperty('--opening-font',handoff.labelFont);
    root.style.setProperty('--fv-startup-bg',handoff.background);
    root.style.setProperty('--fv-startup-ink',handoff.ink);
  }
  const reducedMotion = matchMedia('(prefers-reduced-motion: reduce)');
  const skipMotion = () => reducedMotion.matches || document.hidden;
  let lastHeroKey, homeMounted = false;
  let target = entryProgress, displayed = entryProgress, previousTime = 0, progressFrame = 0, resolveFull;
  const fullMark = new Promise(resolve => { resolveFull = resolve; });

  function drawProgress(time) {
    cancelAnimationFrame(progressFrame);
    progressFrame = 0;
    const shell = document.getElementById('fv-startup');
    if (!shell) return;
    const elapsed = previousTime ? Math.min(50, time - previousTime) : 16;
    previousTime = time;
    // Wait for the real home layout before the first visible letter.
    if (!homeMounted) return;
    alignOpening(shell);
    displayed = skipMotion() ? target : Math.min(target, displayed + elapsed / 680);
    const percent = displayed * 100;
    shell.style.setProperty('--fv-ink-edge', percent + '%');
    shell.style.setProperty('--fv-ink-solid', (percent - 4 * (1 - displayed)) + '%');
    if (displayed === 1) resolveFull();
    if (displayed < target) progressFrame = requestAnimationFrame(drawProgress);
  }

  function progress(value) {
    const studioProgress = Math.min(1, Math.max(0, Number(value) || 0));
    target = Math.max(target, entryProgress + (1-entryProgress)*studioProgress);
    document.getElementById('fv-startup-progress')?.setAttribute('aria-valuenow', String(Math.round(target * 100)));
    if (!progressFrame) {
      previousTime = 0;
      drawProgress(performance.now());
    }
  }

  function skipPendingProgress() { if (skipMotion()) drawProgress(performance.now()); }
  document.addEventListener('visibilitychange', skipPendingProgress);
  reducedMotion.addEventListener('change', skipPendingProgress);

  // The home owns its type and stripe treatment, including theme and phone styles.
  // Sample the mounted mark so those styles also describe the last loading frame.
  function matchHomeStyle(title, hero) {
    function copy(from, to, properties) {
      const style = getComputedStyle(from);
      for (const property of properties) to.style.setProperty(property, style.getPropertyValue(property));
    }
    copy(hero, title, ['background', 'border', 'border-radius', 'box-shadow', 'filter', 'backdrop-filter', 'padding', 'color']);
    copy(hero.querySelector('strong'), title.querySelector('strong'), [
      'font-family', 'font-weight', 'font-size', 'font-style', 'line-height', 'letter-spacing',
      'color', '-webkit-text-fill-color', '-webkit-text-stroke', 'paint-order', 'text-shadow', 'filter'
    ]);
  }

  function alignOpening(curtain) {
    window.alignStudioHero?.();
    const hero = document.querySelector('#fv-home-stage .fv-home-main .fv-home-wordmark');
    const box = hero?.getBoundingClientRect();
    if (!document.body.classList.contains('fervor-home-open') || !box?.width || !box.height) return false;
    const opening = curtain.querySelector('.fv-opening');
    const title = curtain.querySelector('h1');
    const key = [box.width, box.height, innerWidth, innerHeight, document.body.className].join('|');
    if (key !== lastHeroKey) {
      matchHomeStyle(title, hero);
      lastHeroKey = key;
    }
    const sameViewport = handoff && innerWidth === handoff.viewportWidth && innerHeight === handoff.viewportHeight;
    const position = key => sameViewport ? handoff[key] : box[key];
    opening.style.transform = 'none';
    opening.style.width = position('width') + 'px';
    title.style.height = position('height') + 'px';
    opening.style.left = position('left') + 'px';
    opening.style.top = position('top') + 'px';
    curtain.dataset.aligned = '';
    return true;
  }

  function revealHome(curtain) {
    const atHome = alignOpening(curtain);
    if (atHome) root.setAttribute('data-fv-hero-entry', '');
    let frame = 0;
    function remove() {
      curtain.remove();
      root.removeAttribute('data-fv-handoff');
      delete window.fervorOpeningFrame;
      root.removeAttribute('data-fv-hero-entry');
      document.removeEventListener('visibilitychange', onChange);
      reducedMotion.removeEventListener('change', onChange);
      cancelAnimationFrame(frame);
    }
    function onChange() { if (skipMotion()) remove(); }
    if (skipMotion()) { remove(); return; }
    const hold = handoff ? 180 : atHome ? 420 : 0;
    const start = performance.now();
    const rail = curtain.querySelector('[role=progressbar]');
    function draw(time) {
      const elapsed = time - start;
      const t = Math.min(1, Math.max(0, (elapsed - hold) / 480));
      const blend = t * t * (3 - 2 * t);
      if (atHome && !alignOpening(curtain)) { remove(); return; }
      curtain.style.setProperty('--fv-veil', String(1 - blend));
      const loaderOpacity = String(Math.max(0, 1 - elapsed / 180));
      rail.style.opacity = loaderOpacity;
      curtain.style.setProperty('--loading-opacity', loaderOpacity);
      if (!atHome) curtain.querySelector('.fv-opening').style.opacity = String(1 - blend);
      if (t === 1) remove();
      else frame = requestAnimationFrame(draw);
    }
    document.addEventListener('visibilitychange', onChange);
    reducedMotion.addEventListener('change', onChange);
    draw(start);
  }

  function paintStatus() {
    root.setAttribute('data-fv-boot', state);
    const shell = document.getElementById('fv-startup');
    if (!shell) return;
    shell.setAttribute('aria-busy', String(state === 'loading' || state === 'waiting'));
    const status = document.getElementById('fv-startup-status');
    if (handoff) {
      // Anchor the real label to the logo exactly as on the entrance page.
      // Recovery messages stay with the retry button and diagnostics.
      if (state === 'loading') shell.querySelector('.fv-opening').append(status);
      else if (state !== 'ready') shell.querySelector('.fv-startup-content').insertBefore(status, document.getElementById('fv-startup-reload'));
    }
    status.textContent = state === 'error'
      ? window.FervorMVP?.enabled && window.FervorProfiles?.error
        ? window.FervorProfiles.error
        : 'Fervor could not finish opening. Reload to try again.'
      : state === 'waiting'
        ? 'Opening is taking longer than expected. You can wait or reload.'
        : 'Opening Studio…';
    const reload = document.getElementById('fv-startup-reload');
    reload.hidden = state !== 'waiting' && state !== 'error';
    reload.onclick = () => location.reload();
    const details = document.getElementById('fv-startup-details');
    details.hidden = state !== 'error';
    document.getElementById('fv-startup-diagnostic').textContent = diagnostics.join('\n');
  }

  function describe(error) {
    return String(error && error.message || error || 'Unknown startup error').slice(0, 1200);
  }

  function fail(error) {
    if (state === 'ready') return;
    const message = describe(error);
    if (diagnostics.length < 8 && !diagnostics.includes(message)) diagnostics.push(message);
    failure = failure || message;
    state = 'error';
    clearTimeout(watchdog);
    paintStatus();
    window.dispatchEvent(new CustomEvent('fervor:startup-error', {detail: {message}}));
  }

  // A broken inline initializer must not be mistaken for successful startup.
  // Image/audio resource failures are deliberately excluded from this gate.
  function onError(event) {
    if (event.target !== window) return;
    fail(event.error || event.message || 'An application script could not initialize.');
  }
  function onRejection(event) { fail(event.reason); }
  window.addEventListener('error', onError);
  window.addEventListener('unhandledrejection', onRejection);

  function afterLayout() {
    if (document.hidden) return Promise.resolve();
    return new Promise(resolve => {
      let first = 0, second = 0;
      function done() {
        cancelAnimationFrame(first); cancelAnimationFrame(second);
        document.removeEventListener('visibilitychange', hidden);
        resolve();
      }
      function hidden() { if (document.hidden) done(); }
      document.addEventListener('visibilitychange', hidden);
      // Existing DOMContentLoaded handlers and ResizeObserver/RAF layout work
      // finish before the frame in which the application becomes visible.
      first = requestAnimationFrame(() => { second = requestAnimationFrame(done); });
    });
  }

  async function finish() {
    if (!endSeen || !domSeen || finishing || failure) return;
    finishing = true;
    try {
      for (const [name, method] of [['FervorApp', 'execute'], ['FervorSuite', 'open'], ['FervorTheme', 'get'], ['FervorChrome', 'sync'], ['FervorProjectSave', 'prompt']]) {
        if (typeof window[name]?.[method] !== 'function') throw Error(name + ' did not initialize.');
      }
      if(window.FervorMVP?.enabled){await window.FervorMVPShell?.initialized;if(!window.FervorMVPShell?.ready||!document.querySelector('#fv-workspace-choice .fv8-choice-grid'))throw Error('The MVP workspace controls did not initialize.');}else if (!document.querySelector('#fv-workspace-choice .fv8-choice-grid')) throw Error('The home workspace controls did not initialize.');
      const initialized = window.FervorWorkspace?.initialized;
      if (!initialized || typeof initialized.then !== 'function') throw Error('The workspace did not initialize.');
      progress(.94);
      await afterLayout();
      if (failure) return;
      homeMounted = true;
      progress(.94);
      await initialized;
      if (failure) return;
      const curtain = document.getElementById('fv-startup');
      progress(1);
      await fullMark;
      if (failure) return;
      document.removeEventListener('visibilitychange', skipPendingProgress);
      reducedMotion.removeEventListener('change', skipPendingProgress);
      state = 'ready';
      curtain.inert = true;
      curtain.setAttribute('aria-hidden', 'true');
      revealHome(curtain);
      clearTimeout(watchdog);
      window.removeEventListener('error', onError);
      window.removeEventListener('unhandledrejection', onRejection);
      paintStatus();
      window.dispatchEvent(new CustomEvent('fervor:ready', {detail: {elapsed: performance.now() - started}}));
    } catch (error) { fail(error); }
  }

  document.addEventListener('DOMContentLoaded', () => { domSeen = true; finish(); }, {once: true});
  // A slow or interrupted load gets an actionable screen. Completion remains
  // possible if the local initialization eventually succeeds; time never grants
  // readiness or exposes partially mounted controls.
  watchdog = setTimeout(() => {
    if (state !== 'loading') return;
    state = 'waiting';
    paintStatus();
  }, 15000);
  window.FervorStartup = Object.freeze({
    mount(){
      if (handoff) {
        const shell = document.getElementById('fv-startup');
        for (const [name,value] of Object.entries(handoff.markVars)) shell.style.setProperty(name,value);
      }
      paintStatus();progress(.06);
    },
    progress,
    complete() { progress(.88);endSeen = true; finish(); },
    get state() { return state; }
  });
  if (window.FervorProfiles?.error) fail(window.FervorProfiles.error);
})();
