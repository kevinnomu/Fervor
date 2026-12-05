export function openRadio() {
  const panel = document.getElementById('fv-radio');
  const transport = panel.querySelector('[data-transport]');
  const modes = [...panel.querySelectorAll('[data-mode]')];
  const status = panel.querySelector('.radio-state');
  const fallback = panel.querySelector('.radio-fallback');
  const timer = panel.querySelector('select');
  const remaining = panel.querySelector('output');
  const album = panel.querySelector('#radio-album');
  const albumToggle = panel.querySelector('[data-album-toggle]');
  const albumPlayer = album.querySelector('[data-album-player]');
  const albumPlay = album.querySelector('[data-album-play]');
  const previousSong = album.querySelector('[data-album-prev]');
  const nextSong = album.querySelector('[data-album-next]');
  previousSong.addEventListener('click', () => albumWidget?.prev());
  nextSong.addEventListener('click', () => albumWidget?.next());
  let widgetApi, albumWidget;
  function getWidgetApi() {
    if (window.SC?.Widget) return Promise.resolve(window.SC.Widget);
    if (!widgetApi) {
      widgetApi = new Promise((resolve, reject) => {
        const script = document.createElement('script');
        script.src = 'https://w.soundcloud.com/player/api.js';
        script.onload = () => resolve(window.SC.Widget);
        script.onerror = () => {
          script.remove();
          widgetApi = null;
          reject(new Error('SoundCloud unavailable'));
        };
        document.head.append(script);
      });
    }
    return widgetApi;
  }
  albumPlay.addEventListener('click', () => albumWidget?.toggle());
  const timerControl = timer.closest('label');
  const api = 'https://fervor-design-chat.onrender.com/api/radio';
  const streams = {
    bulletin: [api + '/bulletin/play'],
    live: ['https://stream.live.vc.bbcmedia.co.uk/bbc_world_service']
  };
  if (new Audio().canPlayType('application/vnd.apple.mpegurl')) {
    streams.live.push('https://a.files.bbci.co.uk/media/live/manifesto/audio/simulcast/hls/nonuk/sbr_low/ak/bbc_world_service.m3u8');
  }
  const names = {live:'Live', bulletin:'Hourly News'};
  let mode = 'live', audio = null, state = 'idle', attempt = 0, connectTimer;
  let deadline = 0, sleepTick;

{{FV:file:company-radio-guide.js}}
  function display(next, message) {
    state = next;
    updateGuide();
    const active = next === 'playing' || next === 'loading';
    for (const button of modes) {
      button.setAttribute('aria-pressed', String(active && mode === button.dataset.mode));
    }
    transport.textContent = active ? 'Ⅱ' : '▶';
    transport.title = (active ? 'Pause ' : 'Play ') + names[mode];
    transport.setAttribute('aria-label', transport.title);
    status.textContent = message;
    fallback.hidden = next !== 'error';
    fallback.href = mode === 'live' ? 'https://www.bbc.com/audio/play/live/bbc_world_service' : 'https://www.bbc.com/audio/brand/p002vsmz';
  }
  function release() {
    ++attempt;
    clearTimeout(connectTimer);
    if (!audio) return;
    const old = audio;
    audio = null;
    old.onplaying = old.onended = old.onerror = null;
    old.pause();
    old.removeAttribute('src');
    old.load();
  }
  function play(index = 0) {
    const token = ++attempt;
    const player = audio || new Audio();
    audio = player;
    const current = () => attempt === token && player === audio;
    const failed = () => {
      if (!current()) return;
      release();
      if (index + 1 < streams[mode].length) play(index + 1);
      else display('error', names[mode] + ' is temporarily unavailable.');
    };
    display('loading', mode === 'live' ? 'Connecting…' : 'Loading latest bulletin…');
    player.onerror = failed;
    player.onplaying = () => {
      if (!current()) return;
      clearTimeout(connectTimer);
      display('playing', mode === 'live' ? 'On air' : 'Latest BBC News bulletin');
    };
    player.onended = () => {
      if (!current()) return;
      release();
      display('idle', 'Broadcast ended.');
    };
    if (!player.hasAttribute('src')) player.src = streams[mode][index];
    clearTimeout(connectTimer);
    connectTimer = setTimeout(failed, mode === 'live' ? 15000 : 45000);
    player.play().catch(failed);
  }
  function pause(message = 'Paused') {
    ++attempt;
    clearTimeout(connectTimer);
    if (mode === 'live') release();
    else if (audio) {
      audio.onplaying = audio.onerror = audio.onended = null;
      audio.pause();
    }
    display('paused', message);
  }
  function setAlbum(open) {
    if (open === !album.hidden) return;
    if (open) {
      release();
      deadline = 0;
      timer.value = '0';
      updateTimer();
    }
    album.hidden = !open;
    albumToggle.setAttribute('aria-expanded', String(open));
    timerControl.hidden = transport.hidden = programmeToggle.hidden = open;
    programme.hidden = open || programmeToggle.getAttribute('aria-expanded') === 'false';
    if (open) {
      const frame = document.createElement('iframe');
      frame.title = 'Junior Mesa — eye/spy/skinwalker on SoundCloud';
      frame.allow = 'autoplay; encrypted-media';
      frame.src = 'https://w.soundcloud.com/player/?url=https%3A//api.soundcloud.com/playlists/soundcloud%253Aplaylists%253A2318455908&color=%2388847c&auto_play=false&show_comments=false&show_reposts=false&visual=false';
      frame.tabIndex = -1;
      albumPlayer.append(frame);
      previousSong.disabled = nextSong.disabled = albumPlay.disabled = true;
      albumPlay.setAttribute('aria-label', albumPlay.title = 'Loading…');
      const unavailable = () => {
        if (!frame.isConnected) return;
        previousSong.disabled = nextSong.disabled = albumPlay.disabled = true;
        albumPlay.setAttribute('aria-label', albumPlay.title = 'Unavailable');
      };
      getWidgetApi().then(Widget => {
        if (!frame.isConnected) return;
        const widget = Widget(frame);
        albumWidget = widget;
        const label = text => {
          if (!frame.isConnected) return;
          previousSong.disabled = nextSong.disabled = albumPlay.disabled = false;
          albumPlay.setAttribute('aria-label', albumPlay.title = text);
        };
        widget.bind(Widget.Events.READY, () => label('Play'));
        widget.bind(Widget.Events.PLAY, () => label('Pause'));
        widget.bind(Widget.Events.PAUSE, () => label('Play'));
        widget.bind(Widget.Events.FINISH, () => label('Play'));
        widget.bind(Widget.Events.ERROR, unavailable);
      }).catch(unavailable);
    } else {
      albumWidget = null;
      albumPlayer.replaceChildren();
    }
    display('idle', '');
  }
  albumToggle.addEventListener('click', () => setAlbum(album.hidden));
  function select(next) {
    setAlbum(false);
    setRadioExpanded(true);
    if (mode === next && (state === 'playing' || state === 'loading')) return pause();
    if (mode !== next) release();
    mode = next;
    play();
  }
  for (const button of modes) button.addEventListener('click', () => select(button.dataset.mode));
  transport.addEventListener('click', () => select(mode));

  function updateTimer() {
    clearTimeout(sleepTick);
    const left = deadline - Date.now();
    if (deadline && left <= 0) {
      deadline = 0;
      timer.value = '0';
      pause('Sleep timer ended.');
    }
    remaining.textContent = deadline ? Math.ceil(left / 60000) + 'm' : '';
    if (deadline) sleepTick = setTimeout(updateTimer, Math.min(left, left % 60000 || 60000));
  }
  timer.addEventListener('change', () => {
    deadline = Number(timer.value) ? Date.now() + Number(timer.value) * 60000 : 0;
    updateTimer();
  });
  document.addEventListener('visibilitychange', updateTimer);

  window.addEventListener('pagehide', () => {
    setAlbum(false);
    release();
    deadline = 0;
    timer.value = '0';
    updateTimer();
    display('idle', '');
  });
  display('idle', '');

  setRadioExpanded(true);
  updateGuide();
}
