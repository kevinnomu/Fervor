// Keep the launch buttons usable while their optional assets are loading.
function activateOnClick(container, scriptPath, stylesheet, start) {
  if (!container) return;
  async function open(event) {
    const button = event.target.closest('button');
    if (!button || !container.contains(button) || container.hasAttribute('aria-busy')) return;
    container.setAttribute('aria-busy', 'true');
    const style = stylesheet ? document.createElement('link') : null;
    try {
      const styled = style && new Promise((resolve, reject) => {
        style.rel = 'stylesheet';
        style.href = stylesheet;
        style.onload = resolve;
        style.onerror = reject;
        document.head.append(style);
      });
      const [feature] = await Promise.all([import(scriptPath), styled]);
      await start(feature, button);
      container.removeEventListener('click', open);
    } catch {
      style?.remove();
      button.title = 'Could not load. Click to retry.';
    } finally {
      container.removeAttribute('aria-busy');
    }
  }
  container.addEventListener('click', open);
}
activateOnClick(document.querySelector('[data-radio-disclosure]'), './company-radio.js', './company-radio.css',
  feature => feature.openRadio());
let wallpaper;
function loadWallpaper() {
  if (!wallpaper) {
    wallpaper = import('./company-wallpaper.js').then(module => module.openWallpaper())
      .catch(error => { wallpaper = null; throw error; });
  }
  return wallpaper;
}
function syncWallpaper() {
  if (document.documentElement.dataset.theme === 'art') loadWallpaper().catch(() => {});
}
new MutationObserver(syncWallpaper).observe(document.documentElement, {attributes:true, attributeFilter:['data-theme']});
window.addEventListener('online', syncWallpaper);
syncWallpaper();
activateOnClick(document.querySelector('.art-playback'), './museum-slideshow.js', null,
  async (feature, button) => feature.openSlideshow(await loadWallpaper(), button.hasAttribute('data-art-play')));
