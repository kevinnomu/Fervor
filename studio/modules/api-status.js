// All Prompt panels share the same readiness check, including while the host wakes.
(() => {
  'use strict';
  let state = navigator.onLine ? 'online' : 'offline';
  let pending;

  function publish(next) {
    if (state === next) return;
    state = next;
    window.dispatchEvent(new Event('fervor:connection-status'));
  }

  function refresh() {
    const service = window.FervorPublicChat;
    if (!navigator.onLine || !service?.enabled) {
      pending?.controller.abort();
      pending = null;
      publish(navigator.onLine ? 'online' : 'offline');
      return Promise.resolve(false);
    }
    if (pending) return pending.promise;
    const check = {controller:new AbortController()};
    pending = check;
    check.promise = (async () => {
      const timeout = setTimeout(() => check.controller.abort(), 75000);
      let ready = false;
      try {
        const response = await service.request('/api/chat-status', {signal:check.controller.signal});
        ready = response.ok && (await response.json()).ai_ready === true;
      } catch {
        // A disconnected device can still run its built-in editing commands.
      } finally {
        clearTimeout(timeout);
      }
      if (pending !== check) return false;
      pending = null;
      publish(navigator.onLine ? (ready ? 'connected' : 'online') : 'offline');
      return ready;
    })();
    if (state !== 'connected') publish('connecting');
    return check.promise;
  }

  window.FervorConnection = Object.freeze({
    get state() { return state; },
    get label() {
      if (state === 'offline') return 'Offline · on-device tools available';
      if (state === 'connected') return 'Online · design API connected';
      if (state === 'connecting') return 'Connecting to the design API…';
      return window.FervorPublicChat?.enabled ? 'Online · design API disconnected' : 'Online · on-device editing';
    },
    refresh
  });
  let homeStatus = document.getElementById('fv-home-connection');
  if (homeStatus) {
    if (window.FervorPublicChat) {
      const button = document.createElement('button');
      button.type = 'button';
      button.id = homeStatus.id;
      button.className = homeStatus.className;
      button.setAttribute('aria-haspopup', 'dialog');
      button.addEventListener('click', () => window.FervorPublicChat.configure());
      homeStatus.replaceWith(button);
      homeStatus = button;
    }
    function updateHomeStatus() {
      const service = window.FervorPublicChat;
      const action = service?.enabled ? 'Design AI settings' : 'Connect design AI';
      const label = [window.FervorConnection.label, service && action].filter(Boolean).join(' · ');
      homeStatus.dataset.connection = state;
      homeStatus.setAttribute('aria-label', label);
      homeStatus.dataset.tooltip = label;
    }
    window.addEventListener('fervor:connection-status', updateHomeStatus);
    window.addEventListener('fervor:connection', updateHomeStatus);
    updateHomeStatus();
  }
  for (const event of ['online', 'offline', 'fervor:connection']) window.addEventListener(event, refresh);
  document.addEventListener('visibilitychange', () => { if (!document.hidden) refresh(); });
  setInterval(() => { if (!document.hidden && window.FervorPublicChat?.enabled) refresh(); }, 60000);
  refresh();
})();
