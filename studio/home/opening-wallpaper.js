// Show one attributed museum work on the home screen. The full viewer owns
// navigation and rotation after it opens.
function mountOpeningWallpaper(loadCatalog, artButton, updateCredit) {
  const home = document.getElementById('fervor-home');
  const layer = document.createElement('div');
  layer.className = 'fv-opening-wallpaper';
  layer.setAttribute('aria-hidden', 'true');
  home.prepend(layer);
  let running = false;
  let finished = false;
  let selected;
  const active = () => document.body.matches('.fv-theme-art.fervor-home-open') &&
    !document.hidden && !window.FervorArt;

  function paint(image, work) {
    if (!active()) return;
    image.alt = '';
    layer.replaceChildren(image);
    selected = work;
    updateCredit(work);
    try { sessionStorage.setItem('fv-studio-opening-art', work.id); } catch { /* Storage is optional. */ }
    home.dataset.openingArt = work.id;
    artButton.title = [work.title, work.artist, work.collection].filter(Boolean).join(' · ');
    if (!matchMedia('(prefers-reduced-motion: reduce)').matches) {
      image.animate([{opacity:0},{opacity:1}], {duration:550, easing:'ease-in-out'});
    }
  }

  async function start() {
    if (!active() || running || finished) return;
    running = true;
    try {
      const repo = await loadCatalog();
      if (!navigator.onLine || !active()) return;
      let previous;
      try { previous = sessionStorage.getItem('fv-studio-opening-art'); } catch { /* Storage is optional. */ }
      let repeat;
      const candidates = [];
      let scanFinished = false;
      let wake;
      const scan = repo.scan({round:1 + Math.floor(Math.random()*120), limit:12, randomOrder:true,
        active:() => active() && !finished,
        onBatch(items) {
          for (const work of items) {
            if (work.id === previous) repeat = work;
            else candidates.push(work);
          }
          wake?.();
        }
      }).finally(() => { scanFinished = true; wake?.(); });
      while (active() && !finished) {
        if (!candidates.length) {
          if (!scanFinished) {
            await new Promise(resolve => { wake = resolve; });
            continue;
          }
          if (!repeat) break;
          candidates.push(repeat);
          repeat = null;
        }
        const [work] = candidates.splice(Math.floor(Math.random()*candidates.length),1);
        if (!work.source || !window.FervorArtQuality.known(work)) continue;
        const image = new Image();
        const timeout = setTimeout(() => image.removeAttribute('src'), 5000);
        try {
          image.src = repo.uniqueUrls(work)[0];
          await image.decode();
          if (active() && window.FervorArtQuality.check(work,image.naturalWidth,image.naturalHeight).ok) {
            paint(image, work);
            finished = true;
          }
        } catch { /* Try the next museum record while the theme color stays visible. */ }
        finally { clearTimeout(timeout); }
      }
      await scan;
    } catch (error) {
      console.debug('Home wallpaper could not load', error);
    } finally {
      running = false;
    }
  }
  new MutationObserver(start).observe(document.body,{attributes:true,attributeFilter:['class']});
  document.addEventListener('visibilitychange',start);
  window.addEventListener('online',start);
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded',start);
  else start();
  return () => selected;
}
