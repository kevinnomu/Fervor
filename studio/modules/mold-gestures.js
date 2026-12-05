window.MoldGestures = {
  capture(element, down, finish, move) {
    const id = down.pointerId,
      button = [1, 4, 2, 8, 16][down.button] || 1;
    const listeners = new AbortController();
    const options = { capture: true, signal: listeners.signal };
    function end() {
      listeners.abort();
      if (element.hasPointerCapture(id)) element.releasePointerCapture(id);
      finish(down);
    }
    function released(event) {
      if (event.pointerId === id) end();
    }
    // A fresh press can also recover a release missed outside the window.
    window.addEventListener('pointerdown', released, options);
    for (const type of ['pointerup', 'pointercancel'])
      window.addEventListener(type, released, options);
    element.addEventListener(
      'lostpointercapture',
      (event) => {
        if (event.target === element) released(event);
      },
      options
    );
    window.addEventListener(
      'pointermove',
      (event) => {
        if (event.pointerId !== id) return;
        if (event.pointerType !== 'touch' && !(event.buttons & button)) {
          end();
          return;
        }
        move?.(event);
      },
      options
    );
    window.addEventListener('blur', end, { signal: listeners.signal });
    document.addEventListener(
      'visibilitychange',
      () => {
        if (document.hidden) end();
      },
      options
    );
    // Redrawing an SVG under a finger can invalidate its native capture target.
    // The window listeners still own the drag and its release in that case.
    try {
      element.setPointerCapture(id);
    } catch (error) {
      if (error.name !== 'NotFoundError' && error.name !== 'InvalidStateError') throw error;
    }
  },
  bind(el, actions) {
    let last = 0,
      kind = '',
      scale = 0,
      ignorePinchUntil = 0;
    const listen = (name, fn) =>
      el.addEventListener(
        name,
        (e) => {
          if (el.id === 'md-stage' && e.target.closest?.('#md-sim-panel')) return;
          fn(e);
        },
        { capture: true, passive: false }
      );
    const take = (e) => {
      e.preventDefault();
      e.stopImmediatePropagation();
    };
    listen('wheel', (e) => {
      const now = performance.now(),
        x = e.deltaX,
        y = e.deltaY;
      if (e.ctrlKey) {
        take(e);
        if (!scale && now > ignorePinchUntil)
          actions.zoom(Math.exp(-Math.max(-80, Math.min(80, y)) * 0.015));
        return;
      }
      if (now - last > 180 || !kind)
        kind =
          e.deltaMode ||
          (!x && Number.isInteger(y) && Math.abs(y) >= 48 && (y % 100 === 0 || y % 120 === 0))
            ? 'wheel'
            : 'pad';
      last = now;
      take(e);
      if (kind === 'wheel') {
        actions.zoom(Math.exp(-Math.sign(y) * 0.13));
        return;
      }
      if (e.shiftKey) actions.pan(x, y);
      else actions.orbit(x, y);
    });
    listen('gesturestart', (e) => {
      take(e);
      scale = e.scale || 1;
    });
    listen('gesturechange', (e) => {
      take(e);
      if (scale && e.scale > 0) {
        actions.zoom(e.scale / scale);
        scale = e.scale;
      }
    });
    listen('gestureend', (e) => {
      take(e);
      scale = 0;
      ignorePinchUntil = performance.now() + 120;
    });
  },
  three(el, controls, stop) {
    function finish() {
      controls.dispatchEvent({ type: 'end' });
    }
    this.bind(el, {
      orbit(x, y) {
        stop?.();
        controls.rotateLeft(x * 0.007);
        controls.rotateUp(y * 0.007);
        finish();
      },
      pan(x, y) {
        stop?.();
        controls.pan(-x, -y);
        finish();
      },
      zoom(f) {
        stop?.();
        const cam = controls.object,
          d = cam.position.clone().sub(controls.target),
          r = Math.max(controls.minDistance, Math.min(controls.maxDistance, d.length() / f));
        cam.position.copy(controls.target).add(d.setLength(r));
        controls.update();
        finish();
      }
    });
  }
};
