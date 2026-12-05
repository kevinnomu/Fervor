// Shared markup and keyboard labels for the home controls and the full viewer.
module.exports = function createArtControls() {
  const iconPaths = {
    previous: '<path d="m15 5-7 7 7 7"/>',
    next: '<path d="m9 5 7 7-7 7"/>',
    play: '<path d="m8 5 12 7-12 7z"/>',
    pause: '<path d="M9 5v14M15 5v14"/>',
    heart:
      '<path d="M20.8 8.7c0 4-8.8 9.7-8.8 9.7S3.2 12.7 3.2 8.7a4.4 4.4 0 0 1 8.8-.3 4.4 4.4 0 0 1 8.8.3Z"/>',
    dislike: '<circle cx="12" cy="12" r="8"/><path d="m6.4 6.4 11.2 11.2"/>',
    minus: '<path d="M5 12h14"/>',
    plus: '<path d="M5 12h14m-7-7v14"/>',
    fit: '<path d="M9 4H4v5m11-5h5v5M4 15v5h5m11-5v5h-5"/>',
    mystery:
      '<rect x="4" y="4" width="16" height="16" rx="3"/><path d="M9.5 9a2.5 2.5 0 1 1 4.2 1.8c-1.2 1-1.7 1.5-1.7 2.5m0 3.5h.01"/>',
    puzzle:
      '<path d="M9 4H4v5a2 2 0 1 1 0 4v7h6a2 2 0 1 1 4 0h6v-6a2 2 0 1 1 0-4V4h-7a2 2 0 1 1-4 0Z"/>',
    info: '<circle cx="12" cy="12" r="8"/><path d="M12 11v5m0-8h.01"/>',
    similar:
      '<rect x="8" y="8" width="12" height="12" rx="2"/><path d="M16 4H6a2 2 0 0 0-2 2v10"/>',
    gallery:
      '<rect x="3.5" y="3.5" width="6" height="6" rx="1"/><rect x="14.5" y="3.5" width="6" height="6" rx="1"/><rect x="3.5" y="14.5" width="6" height="6" rx="1"/><rect x="14.5" y="14.5" width="6" height="6" rx="1"/>',
    shuffle:
      '<path d="M3 6h2c5 0 7 12 12 12h4m-4-4 4 4-4 4M3 18h2c1.6 0 2.8-.9 4-2.5M15 7a4 4 0 0 1 2-1h4m-4-4 4 4-4 4"/>',
    refresh: '<path d="M20 10a8 8 0 1 0-.8 6M20 4v6h-6"/>',
    settings:
      '<path d="M4 6h16M4 12h16M4 18h16"/><circle cx="8" cy="6" r="2" fill="currentColor"/><circle cx="15" cy="12" r="2" fill="currentColor"/><circle cx="10" cy="18" r="2" fill="currentColor"/>',
    screen:
      '<rect x="4" y="5" width="16" height="14" rx="2"/><path d="M8 9h8v6H8z"/>',
    note: '<path d="M4 4h16v10l-6 6H4zm10 16v-6h6M8 8h8m-8 4h4"/>',
    hint: '<path d="M9 18h6m-5 3h4m-5-6c0-2.6-3-3.5-3-7a6 6 0 0 1 12 0c0 3.5-3 4.4-3 7z"/>',
    sound:
      '<path d="M4 9h4l5-4v14l-5-4H4zM16 8a6 6 0 0 1 0 8m2-10a9 9 0 0 1 0 12"/>',
    stop: '<rect x="6" y="6" width="12" height="12" rx="1"/>',
    mute: '<path d="M4 9h4l5-4v14l-5-4H4zm12 0 5 6m0-6-5 6"/>',
    exit: '<path d="m6 6 12 12M18 6 6 18"/>'
  };
  function viewerIcon(name) {
    return `<svg aria-hidden="true" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.65" stroke-linecap="round" stroke-linejoin="round">${iconPaths[name]}</svg>`;
  }
  const viewerShortcuts = {
    previous: ['←', 'Previous artwork', 'ArrowLeft'],
    next: ['→', 'Next artwork', 'ArrowRight'],
    listen: ['V', 'Listen / stop'],
    favorite: ['F', 'Favorite'],
    dislike: ['D', 'Dislike'],
    slideshow: ['S', 'Slideshow'],
    random: ['R', 'Random artwork'],
    info: ['I', 'Artwork details'],
    note: ['N', 'Artwork notes'],
    browse: ['B', 'Browse collection'],
    similar: ['L', 'More like this'],
    puzzle: ['P', 'Puzzle'],
    'mystery-puzzle': ['M', 'Mystery puzzle'],
    discover: ['1', 'Discover'],
    personal: ['2', 'For You'],
    'zoom-in': ['+', 'Zoom in', '+', '='],
    'zoom-out': ['−', 'Zoom out', '-'],
    fit: ['0', 'Fit to screen'],
    settings: ['?', 'Settings and shortcuts']
  };
  const shortcutActions = new Map(
    Object.entries(viewerShortcuts).flatMap(([action, [key, , ...inputs]]) =>
      (inputs.length ? inputs : [key]).map((input) => [
        input.toLowerCase(),
        action
      ])
    )
  );
  function shortcutTitle(action, label) {
    const shortcut = viewerShortcuts[action];
    return shortcut ? label + ' (' + shortcut[0] + ')' : label;
  }
  function viewerButton(
    action,
    icon,
    label,
    attributes = '',
    showLabel = false
  ) {
    return artControl('view', action, icon, label, attributes, showLabel);
  }
  function artControl(scope, action, icon, label, attributes, showLabel) {
    const shortcut = scope === 'view' ? viewerShortcuts[action] : null;
    const shortcutAttr = shortcut
      ? 'aria-keyshortcuts="' + (shortcut[2] || shortcut[0]) + '"'
      : '';
    const tooltip = scope === 'view' ? shortcutTitle(action, label) : label;
    return `<button type="button" data-${scope}="${action}" aria-label="${label}" title="${tooltip}" ${shortcutAttr} ${attributes}>${viewerIcon(icon)}<span data-view-label${showLabel ? '' : ' class="fv-viewer-sr"'}>${label}</span></button>`;
  }
  function artButton(action, icon, label, pressed = '', showLabel = false) {
    return artControl('art', action, icon, label, pressed, showLabel);
  }

  let dock;
  function homeDock(home) {
    if (dock) return dock;
    const stage = home.querySelector('.fv-home-stage');
    const artSlot = document.createElement('div');
    artSlot.className = 'fv-art-home-slot';
    const mini = document.createElement('div');
    mini.className = 'fv-art-home-controls fv-art-chrome';
    mini.innerHTML = `<button type="button" id="fv-art-credit-disclosure"
      aria-label="Artwork information" aria-expanded="false" aria-controls="fv-art-info-toggle">
      ${viewerIcon('info')}</button><button type="button" id="fv-art-info-toggle" aria-label="Open artwork fullscreen" title="View artwork fullscreen" aria-haspopup="dialog" aria-controls="fv-art-viewer" aria-describedby="fv-art-mini-credit">
 <strong id="fv-art-mini-title"></strong><span id="fv-art-mini-credit"></span></button>
 <div class="fv-art-mini" role="group" aria-label="Quick artwork controls">
  ${artButton('previous', 'previous', 'Previous artwork')}
  ${artButton('favorite', 'heart', 'Favorite', 'aria-pressed="false"')}
  ${artButton('dislike', 'dislike', 'Dislike', 'aria-pressed="false"')}
  ${artButton('next', 'next', 'Next artwork')}
  ${artButton('fullscreen', 'fit', 'Fullscreen')}
  ${artButton('home-settings', 'settings', 'Artwork transition settings')}
 </div><output id="fv-art-home-progress" hidden></output>`;
    artSlot.append(mini);
    const creditToggle = mini.querySelector('#fv-art-credit-disclosure');
    const creditCaption = mini.querySelector('#fv-art-info-toggle');
    function collapseCredit() {
      creditToggle.setAttribute('aria-expanded', 'false');
    }
    creditToggle.onclick = () =>
      creditToggle.setAttribute(
        'aria-expanded',
        String(creditToggle.getAttribute('aria-expanded') !== 'true')
      );
    document.addEventListener('pointerdown', (event) => {
      if (
        !creditToggle.contains(event.target) &&
        !creditCaption.contains(event.target)
      )
        collapseCredit();
    });
    mini.addEventListener('keydown', (event) => {
      if (
        event.key === 'Escape' &&
        creditToggle.getAttribute('aria-expanded') === 'true'
      ) {
        event.preventDefault();
        event.stopPropagation();
        collapseCredit();
        creditToggle.focus();
      }
    });
    matchMedia('(max-width:760px)').addEventListener('change', collapseCredit);

    const artworkAnchor = stage?.querySelector('.fv-home-ctas');
    if (artworkAnchor) artworkAnchor.after(artSlot);
    else (stage || home).append(artSlot);
    const footer = home.querySelector('.fv217-home-footer');
    function positionArtworkDock() {
      if (!artworkAnchor || !footer) return;
      const slot = artSlot.getBoundingClientRect();
      if (!slot.height) return;
      const upper = artworkAnchor.getBoundingClientRect().bottom + 16;
      const lower = footer.getBoundingClientRect().top - 10;
      const room = Math.max(130, lower - upper);
      const center = (upper + lower) / 2;
      artSlot.style.setProperty(
        '--fv-art-dock-center',
        `${center - slot.top}px`
      );
      artSlot.style.setProperty('--fv-art-dock-height', `${room}px`);
      artSlot.style.setProperty(
        '--fv-art-dock-bottom',
        `${slot.bottom - lower}px`
      );
      artSlot.style.setProperty(
        '--fv-art-details-height',
        `${Math.min(480, Math.max(235, room))}px`
      );
    }
    if (artworkAnchor && footer) {
      const dockObserver = new ResizeObserver(positionArtworkDock);
      for (const element of [home, stage, artworkAnchor, mini, footer])
        dockObserver.observe(element);
      window.addEventListener('resize', positionArtworkDock);
      window.addEventListener('scroll', positionArtworkDock, { passive: true });
    }

    dock = { mini, artSlot, positionArtworkDock };
    return dock;
  }
  return {
    homeDock,
    viewerIcon,
    viewerButton,
    artButton,
    viewerShortcuts,
    shortcutTitle,
    shortcutActions
  };
};
