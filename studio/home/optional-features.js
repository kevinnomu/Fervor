// The hosted editor fetches these assets on the first gesture. The standalone
// editor carries the same sources in inert blocks for use without a connection.
(() => {
  {{FV:file:studio/home/opening-wallpaper.js}}
  const pending = new Map();
  function load(feature) {
    if (pending.has(feature)) return pending.get(feature);
    const blocks = [...document.querySelectorAll('[data-optional="' + feature + '"]')];
    const dependencies = feature === 'art' ? load('art-catalog') : Promise.resolve();
    const ready = Promise.all(blocks.map(async block => {
      if (!block.dataset.asset) return block.textContent;
      const response = await fetch(block.dataset.asset);
      if (!response.ok) throw Error('Could not load ' + feature + '. Try again.');
      return response.text();
    })).then(async sources => {
      await dependencies;
      blocks.forEach((block, index) => {
        const live = document.createElement(block.tagName);
        live.textContent = sources[index];
        block.after(live);
      });
      window.dispatchEvent(new Event('fervor:' + feature + '-ready'));
    }).catch(error => {
      pending.delete(feature);
      throw error;
    });
    pending.set(feature, ready);
    return ready;
  }

  async function openArt(button) {
    if (!document.body.classList.contains('fv-theme-art')) window.FervorTheme.set('art');
    await load('art');
    window.FervorArt.view(button, false);
  }

  const foot = document.querySelector('#fv-home-guide');
  const art = document.createElement('button');
  art.type = 'button';
  art.id = 'fv-home-art';
  art.textContent = 'Art';
  art.title = 'Open artwork';
  foot.before(art);
  const openingArtwork = mountOpeningWallpaper(async () => {
    await load('art-catalog');
    return window.FervorArtworkRepository;
  }, art);
  function report(button, error) {
    button.title = error.message;
    button.setAttribute('aria-label', error.message);
  }
  art.onclick = () => openArt(art).catch(error => report(art, error));

  const root = document.querySelector('#fv-radio');
  root.hidden = true;
  const fabrication = document.createElement('div');
  fabrication.id = 'fv84-fabrication-radio-host';
  fabrication.hidden = true;
  document.body.append(fabrication);

  function mountRadios(selectors) {
    for (const header of document.querySelectorAll(selectors)) {
      const wrap = document.createElement('div');
      wrap.className = 'fv-radio-switch';
      const button = document.createElement('button');
      button.type = 'button';
      button.className = 'fv-radio-icon';
      button.title = 'BBC radio';
      button.setAttribute('aria-label', 'BBC radio');
      button.setAttribute('aria-expanded', 'false');
      button.innerHTML = '<svg viewBox="0 0 24 24" width="17" height="17" fill="none" stroke="currentColor" stroke-width="1.6" aria-hidden="true"><path d="M4 9h16v10H4zM5 9l13-5M13 13h4m-4 3h4"/><circle cx="8" cy="14" r="2"/></svg>';
      if (header === root.parentElement) {
        wrap.classList.add('fv-radio-home-launch');
        button.append('BBC Radio');
      }
      wrap.append(button);
      header.append(wrap);
      button.onclick = async () => {
        try {
          await load('radio');
          window.FervorRadio.toggle(button);
        } catch (error) {
          report(button, error);
        }
      };
    }
  }
  mountRadios('#fervor-home .fv-home-header, #fv84-fabrication-radio-host, #fervor-bay .bay-header-actions, #stitch-lab .sl-top-right, #fervor-vector .fvv-header-actions, #fervor-compose .fvc-header-actions, #fervor-radar .fvr-head-actions, #fv-arcade .fv-arcade-head, #fv-mold .md-actions');
  window.addEventListener('fervor:art-ready', () => {
    mountRadios('#fv-art-viewer .fv-view-artwork-tools, #fv-art-puzzle .fv-art-puzzle-tools');
  });
  function storedRecords(key) {
    try {
      const records = JSON.parse(localStorage.getItem(key));
      return Array.isArray(records) ? records : [];
    } catch {
      return [];
    }
  }
  async function favoriteRecords() {
    if (window.FervorArt) return window.FervorArt.favorites();
    const records = storedRecords('fervor_art_favorites_v2');
    if (!records.length) return [];
    await load('art-catalog');
    const items = records.filter(item => item?.id && item.src)
      .map(window.FervorArtworkRepository.normalize).filter(Boolean);
    return [...new Map(items.map(item => [item.id, item])).values()];
  }
  async function restoreFavorites(records) {
    if (!records.length) return 0;
    if (window.FervorArt) return window.FervorArt.importFavorites(records);
    await load('art-catalog');
    const saved = new Map((await favoriteRecords()).map(item => [item.id, item]));
    const added = new Set();
    for (const record of records) {
      const item = window.FervorArtworkRepository.normalize(record);
      if (item && !saved.has(item.id)) {
        saved.set(item.id, item);
        added.add(item.id);
      }
    }
    if (added.size) {
      localStorage.setItem('fervor_art_favorites_v2', JSON.stringify([...saved.values()]));
      const dislikes = storedRecords('fervor_art_disliked_v1').filter(item => !added.has(item?.id));
      localStorage.setItem('fervor_art_disliked_v1', JSON.stringify(dislikes));
    }
    return added.size;
  }
  window.FervorOptional = Object.freeze({load, openingArtwork, openArt, favoriteRecords, restoreFavorites});
})();
