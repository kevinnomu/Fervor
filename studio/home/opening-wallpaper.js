// Show one attributed museum work on the home screen. The full viewer owns
// navigation and rotation after it opens.
function mountOpeningWallpaper(loadCatalog, artButton) {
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
    const previous = layer.lastElementChild;
    image.alt = '';
    layer.append(image);
    selected = work;
    home.dataset.openingArt = work.id;
    artButton.title = [work.title, work.artist, work.collection].filter(Boolean).join(' · ');
    if (matchMedia('(prefers-reduced-motion: reduce)').matches) previous?.remove();
    else image.animate([{opacity:0},{opacity:1}], {duration:previous ? 1450 : 550, easing:'ease-in-out'})
      .finished.then(() => previous?.remove());
  }

  async function start() {
    if (!active() || running || finished) return;
    running = true;
    try {
      const repo = await loadCatalog();
      if (!active()) return;
      if (!selected) {
        const poster = new Image();
        poster.src = 'wheat-field-cypresses.jpg';
        await poster.decode();
        paint(poster, repo.seeds.find(work => work.id === repo.backup));
      }
      if (!navigator.onLine || !active()) return;
      const candidates = [];
      let scanFinished = false;
      let wake;
      const scan = repo.scan({round:1 + Math.floor(Math.random()*120), limit:12, randomOrder:true,
        active:() => active() && !finished,
        onBatch(items) { candidates.push(...items); wake?.(); }
      }).finally(() => { scanFinished = true; wake?.(); });
      while (active() && !finished) {
        if (!candidates.length) {
          if (scanFinished) break;
          await new Promise(resolve => { wake = resolve; });
          continue;
        }
        const work = candidates.shift();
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
        } catch { /* Try the next museum record while the current painting stays visible. */ }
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
