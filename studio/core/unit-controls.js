/* Shared display-unit preference. Every existing fabrication API continues to consume millimetres. */
'use strict';
module.exports = function createUnitControls(makeConversions) {
  const key = 'fervor-display-units-v1';
  let unit = 'mm';
  const { names, hasUnit, precise, toDisplay, toMM, number, format, dimensionText, labelText } =
    makeConversions(() => unit);
  try {
    const saved = localStorage.getItem(key);
    if (hasUnit(saved)) unit = saved;
  } catch {
    // Storage can be unavailable in offline documents. Start in millimetres.
  }
  const records = new Map(),
    texts = new Map(),
    menus = new Set();
  let started = false,
    observer;
  const ids = new Set(
    'md-part-x md-part-y md-part-width md-strength md-brush md-width md-height md-wall md-base md-lip-width md-lip-height md-handle-span md-handle-reach md-handle-thickness md-relief md-pitch md-mark-size md-mark-height md-mark-rise md-set-layer md-spacing ms-signet-wall ms-signet-faceWidth ms-signet-faceLength ms-signet-recess ms-signet-edge ms-diameter ms-strength ms-cut-mm ms-width ms-height ms-offset-x ms-offset-y ms-depth ms-ring-diameter ms-ring-height ms-ring-wall ms-node-radius ms-image-depth ms-type-width ms-type-depth garment-x garment-y garment-width size-number vector-design-width offset-x offset-y hoop-width-mm hoop-height-mm prepare-clean-area layer-outline-width layer-x layer-y layer-w layer-h shape-x shape-y text-height text-track text-line-gap text-x text-y text-border-width text-spacing create-width create-height border-width-mm fvv-design-mm fvv-export-mm fv-emblem-width fv-oval-width fv-sew-limit'.split(
      ' '
    )
  );
  function power(el) {
    if (el.dataset.fvPower !== undefined) return +el.dataset.fvPower || 0;
    if (el.id === 'prepare-clean-area') return 2;
    if (
      ids.has(el.id) ||
      /(?:-repeat-size|-nomu-height|-relief-size|-relief-nomu-height)$/.test(el.id)
    )
      return 1;
    return 0;
  }
  function descriptor(el, k) {
    for (let p = Object.getPrototypeOf(el); p; p = Object.getPrototypeOf(p)) {
      const d = Object.getOwnPropertyDescriptor(p, k);
      if (d?.get && d?.set) return d;
    }
    return null;
  }
  function attach(el) {
    if (records.has(el) || el.type !== 'number' || !power(el)) return;
    const d = {};
    for (const k of ['value', 'valueAsNumber', 'min', 'max', 'step']) d[k] = descriptor(el, k);
    if (Object.values(d).some((x) => !x)) return;
    const rec = { el, d, p: power(el), raw: {}, shown: {} };
    for (const k of ['value', 'min', 'max', 'step']) rec.raw[k] = d[k].get.call(el);
    records.set(el, rec);
    const read = (k) => {
      const v = d[k].get.call(el);
      if (v !== rec.shown[k]) {
        rec.raw[k] = v === '' || v === 'any' || !Number.isFinite(+v) ? v : precise(toMM(+v, rec.p));
        rec.shown[k] = v;
      }
      return rec.raw[k];
    };
    const write = (k, v) => {
      rec.raw[k] = String(v);
      const raw = rec.raw[k],
        out =
          k === 'step' && unit !== 'mm' && rec.p
            ? 'any'
            : raw === '' || raw === 'any' || !Number.isFinite(+raw) || unit === 'mm' || !rec.p
              ? raw
              : precise(toDisplay(+raw, rec.p));
      d[k].set.call(el, out);
      rec.shown[k] = d[k].get.call(el);
    };
    rec.capture = () => {
      for (const k of ['value', 'min', 'max', 'step']) read(k);
    };
    rec.render = () => {
      for (const k of ['min', 'max', 'step', 'value']) write(k, rec.raw[k]);
    };
    for (const k of ['value', 'min', 'max', 'step'])
      Object.defineProperty(el, k, {
        configurable: true,
        get() {
          return read(k);
        },
        set(v) {
          write(k, v);
        }
      });
    Object.defineProperty(el, 'valueAsNumber', {
      configurable: true,
      get() {
        const v = read('value');
        return v === '' ? NaN : +v;
      },
      set(v) {
        if (!Number.isFinite(v) && !Number.isNaN(v)) throw TypeError('Invalid number');
        write('value', Number.isNaN(v) ? '' : v);
      }
    });
    rec.render();
  }
  // Transform fields sometimes represent degrees or scale factors. Capture the old representation before switching.
  function setInputKind(el, p) {
    const r = records.get(el);
    if (r) {
      r.capture();
      r.p = p;
      el.dataset.fvPower = String(p);
      r.render();
    } else {
      el.dataset.fvPower = String(p);
      if (p) attach(el);
    }
  }
  const outputs =
    '#md-dims,#md-scale-bar,#md-plate,#md-slice-source,#ms-spec-x,#ms-spec-y,#ms-spec-z,#ms-grid-note,#ms-xhint,#design-size,#stitched-area-detail,#garment-measure,#garment-width-label,#preview-thickness-label,#fervor-fit-summary,#fit-message,#border-status,#text-dimensions,#ai-configuration,#fv-node-status,#md-guide-panel header strong,#md-stage svg text,.fv905-shape-group article p,.sl-plan-summary,.fv-ready-to-sew,.sl-value,output,[id$="-out"],#physical-hoop option,#garment-select option,#fv27-trim-min-distance option,#seq-trim option,#fvv-export-size';
  function textNode(n, mode) {
    if (n.nodeType !== 3) return;
    if (
      n.parentElement?.closest(
        '#ms-xhint,#md-guide-panel header strong,#md-width-label,#md-height-label'
      )
    )
      mode = 'label';
    const old = texts.get(n);
    const raw = old && n.data === old.shown ? old.raw : n.data;
    let shown = mode === 'label' ? labelText(raw) : dimensionText(raw);
    if (mode === 'label' && /\d\s*mm/.test(raw)) shown = dimensionText(raw);
    if (!old && raw === shown && !/\bmm\b|millimet/i.test(raw)) return;
    texts.set(n, { raw, shown, mode });
    if (n.data !== shown) n.data = shown;
  }
  function walkText(el, mode) {
    if (!el) return;
    const w = document.createTreeWalker(el, NodeFilter.SHOW_TEXT);
    for (let n = w.nextNode(); n; n = w.nextNode())
      if (!n.parentElement?.closest('script,style,textarea,[contenteditable=true]'))
        textNode(n, mode);
  }
  function labels(el) {
    if (!power(el)) return;
    for (const l of el.labels || []) walkText(l, 'label');
  }
  function scan(el) {
    if (el.nodeType !== 1) return;
    if (el.matches('input[type=number]')) {
      attach(el);
      labels(el);
    }
    for (const i of el.querySelectorAll('input[type=number]')) {
      attach(i);
      labels(i);
    }
    if (el.matches(outputs)) walkText(el, 'dimension');
    for (const e of el.querySelectorAll(outputs)) walkText(e, 'dimension');
  }
  function changeText(n) {
    const el = n.nodeType === 3 ? n.parentElement : n;
    if (!el) return;
    if (n.nodeType === 3) {
      const tracked = texts.get(n);
      if (tracked) {
        textNode(n, tracked.mode);
        return;
      }
      const label = el.closest('label');
      if (label?.control && power(label.control)) {
        textNode(n, 'label');
        return;
      }
      if (el.closest(outputs)) textNode(n, 'dimension');
      return;
    }
    scan(el);
    const label = el.closest('label');
    if (label?.control && power(label.control)) walkText(label, 'label');
    const out = el.closest(outputs);
    if (out) walkText(out, 'dimension');
  }
  function refresh() {
    for (const r of records.values()) {
      if (!r.el.isConnected) {
        records.delete(r.el);
        continue;
      }
      r.render();
    }
    for (const [n, t] of texts) {
      if (!n.isConnected) {
        texts.delete(n);
        continue;
      }
      textNode(n, t.mode);
    }
    for (const menu of menus) {
      if (!menu.isConnected) {
        menus.delete(menu);
        continue;
      }
      menu.value = unit;
    }
    document
      .querySelectorAll('#md-width-label,#md-height-label')
      .forEach((e) => walkText(e, 'label'));
  }
  function set(u) {
    if (!hasUnit(u)) return false;
    if (u === unit) return true;
    for (const r of records.values()) r.capture();
    unit = u;
    try {
      localStorage.setItem(key, u);
    } catch {
      // The active document keeps the preference in memory when saving fails.
    }
    if (started) refresh();
    else for (const r of records.values()) r.render();
    if (typeof dispatchEvent === 'function')
      dispatchEvent(new CustomEvent('fervor:units-change', { detail: { unit } }));
    return true;
  }
  function menu(host) {
    const label = document.createElement('label');
    label.className = 'fv-unit-menu';
    const title = document.createElement('span');
    title.textContent = 'Measurement units';
    const select = document.createElement('select');
    select.setAttribute('aria-label', 'Measurement units across Fervor');
    for (const [value, name] of Object.entries(names)) {
      const opt = document.createElement('option');
      opt.value = value;
      opt.textContent = name + ' (' + value + ')';
      select.append(opt);
    }
    select.value = unit;
    select.addEventListener('change', () => set(select.value));
    menus.add(select);
    const hint = document.createElement('small');
    hint.textContent = 'Display only · fabrication files keep their physical scale';
    label.append(title, select, hint);
    host.prepend(label);
  }
  function discardDetachedFields() {
    for (const r of records.values()) if (!r.el.isConnected) records.delete(r.el);
    for (const n of texts.keys()) if (!n.isConnected) texts.delete(n);
  }
  function start() {
    if (started) return;
    started = true;
    scan(document.body);
    observer = new MutationObserver((list) => {
      let removed = false;
      for (const m of list) {
        if (m.type === 'characterData') changeText(m.target);
        else {
          for (const n of m.addedNodes) changeText(n);
          if (m.removedNodes.length) removed = true;
        }
      }
      if (removed) {
        discardDetachedFields();
      }
    });
    observer.observe(document.body, { childList: true, subtree: true, characterData: true });
    window.addEventListener('fervor:workspace-change', () => {
      discardDetachedFields();
    });
  }
  return {
    get unit() {
      return unit;
    },
    set,
    toDisplay,
    toMM,
    number,
    format,
    dimensionText,
    labelText,
    menu,
    start,
    setInputKind
  };
};
