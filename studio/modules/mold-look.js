/* Model-space key light and editable surface previews; no network dependencies. */
window.MoldLook = (() => {
  const clamp = (n, lo, hi, fallback) =>
    Number.isFinite(+n) ? Math.min(hi, Math.max(lo, +n)) : fallback;
  const defaults = { azimuth: -55, elevation: 50, brightness: 1 };
  function light(v) {
    v = v || {};
    return {
      azimuth: clamp(v.azimuth, -180, 180, defaults.azimuth),
      elevation: clamp(v.elevation, -20, 90, defaults.elevation),
      brightness: clamp(v.brightness, 0, 3, 1)
    };
  }
  function direction(v) {
    const a = light(v),
      az = (a.azimuth * Math.PI) / 180,
      el = (a.elevation * Math.PI) / 180;
    return [Math.sin(az) * Math.cos(el), -Math.cos(az) * Math.cos(el), Math.sin(el)];
  }
  const hex = (rgb) =>
    '#' +
    rgb
      .map((v) =>
        Math.round(v * 255)
          .toString(16)
          .padStart(2, '0')
      )
      .join('');
  const names = {
    maple: 'Maple',
    oak: 'Oak',
    walnut: 'Walnut',
    stonewareCream: 'Cream glazed stoneware',
    stonewareSage: 'Sage glazed stoneware',
    stonewareCharcoal: 'Charcoal stoneware',
    boneChina: 'Bone china',
    ceramicWhite: 'Gloss white ceramic',
    ceramicBlue: 'Cobalt glazed ceramic',
    earthenwareGlaze: 'Honey glazed earthenware',
    bisque: 'Unglazed bisque',
    enamelCream: 'Cream enamel',
    enamelNavy: 'Navy enamel',
    clay: 'Terracotta',
    chalk: 'Porcelain',
    graphite: 'Graphite',
    titanium: 'Brushed titanium',
    polishedTitanium: 'Polished titanium',
    steel: 'Stainless steel',
    aluminum: 'Aluminium',
    bronze: 'Bronze',
    brass: 'Brass',
    copper: 'Copper',
    silver: 'Silver',
    gold: 'Gold'
  };
  const presets = {
    maple: { wood: 'maple', color: '#d5b88c', metalness: 0, roughness: 0.55 },
    oak: { wood: 'oak', color: '#b98b5a', metalness: 0, roughness: 0.6 },
    walnut: { wood: 'walnut', color: '#714c38', metalness: 0, roughness: 0.5 },
    clay: { color: '#c97552', metalness: 0, roughness: 0.64 },
    chalk: { color: '#f8f6f0', metalness: 0, roughness: 0.18 },
    graphite: { color: '#636663', metalness: 0, roughness: 0.64 }
  };
  for (const [k, v] of Object.entries(MoldBuilderDetails.finishes))
    presets[k] = { color: hex(v.color), metalness: v.metalness, roughness: v.roughness };
  for (const p of Object.values(window.MoldMaterialGuide?.profiles || {})) names[p.finish] = p.name;

  // A fabrication assignment constrains appearance. Custom colors are visual
  // requests only, and only offered for media commonly sold pigmented.
  const tintable = new Set([
    'pla',
    'petg',
    'asa',
    'abs',
    'tpu',
    'nylon',
    'pc',
    'pp',
    'resin',
    'tough',
    'flexResin'
  ]);
  const realMetals = new Set([
    'titanium',
    'silver',
    'bronze',
    'steel',
    'aluminum',
    'gold',
    'copper',
    'lpbfTi',
    'lpbfSteel',
    'sinterSteel'
  ]);
  const ceramics = MoldMaterialGuide.ceramicIds,
    glass = MoldMaterialGuide.glassIds;
  const surfaceKeys = new Map();
  function addFinish(id, suffix, label, color, roughness, metalness, extra = {}) {
    const k = 'fp_' + id + '_' + suffix;
    names[k] = label;
    presets[k] = { color, roughness, metalness, ...extra };
    MoldMaterialGuide.registerFinish(k, id);
    MoldBuilderDetails.finishes[k] = {
      color: [1, 3, 5].map((i) => parseInt(color.slice(i, i + 2), 16) / 255),
      roughness,
      metalness,
      ...extra
    };
    return k;
  }
  // Screen swatches from the Bambu Lab PLA Basic filament hex chart.
  const filamentColors = [
    ['Jade White', '#FFFFFF'],
    ['Beige', '#F7E6DE'],
    ['Light Gray', '#D1D3D5'],
    ['Silver', '#A6A9AA'],
    ['Gray', '#8E9089'],
    ['Dark Gray', '#545454'],
    ['Black', '#000000'],
    ['Cocoa Brown', '#6F5034'],
    ['Brown', '#9D432C'],
    ['Bronze', '#847D48'],
    ['Gold', '#E4BD68'],
    ['Yellow', '#F4EE2A'],
    ['Sunflower Yellow', '#FEC600'],
    ['Pumpkin Orange', '#FF9016'],
    ['Orange', '#FF6A13'],
    ['Red', '#C12E1F'],
    ['Maroon Red', '#9D2235'],
    ['Pink', '#F55A74'],
    ['Hot Pink', '#F5547C'],
    ['Magenta', '#EC008C'],
    ['Purple', '#5E43B7'],
    ['Indigo Purple', '#482960'],
    ['Blue', '#0A2989'],
    ['Cobalt Blue', '#0056B8'],
    ['Cyan', '#0086D6'],
    ['Blue Grey', '#5B6579'],
    ['Turquoise', '#00B1B7'],
    ['Bright Green', '#BECF00'],
    ['Bambu Green', '#00AE42'],
    ['Mistletoe Green', '#3F8E43']
  ];
  const generalPigments = new Set([
    'Black',
    'Jade White',
    'Gray',
    'Red',
    'Orange',
    'Yellow',
    'Blue',
    'Mistletoe Green'
  ]);
  const pigments = {};
  for (const p of Object.values(window.MoldMaterialGuide?.profiles || {})) {
    if (tintable.has(p.id)) {
      pigments[p.id] = {};
      for (const [name, color] of filamentColors) {
        if (p.id !== 'pla' && !generalPigments.has(name)) continue;
        const key = addFinish(
          p.id,
          'pigment_' + name.toLowerCase().replaceAll(' ', '_'),
          name,
          color,
          presets[p.finish].roughness,
          0
        );
        pigments[p.id][key] = { name, color };
      }
    }
    if (realMetals.has(p.id)) {
      for (const [k, label, r] of [
        ['matte', 'Matte / blasted', 0.7],
        ['satin', 'Satin / brushed', 0.35],
        ['polished', 'Polished', 0.13]
      ])
        addFinish(p.id, k, label, p.color, r, 1);
    } else if (ceramics.has(p.id)) {
      addFinish(p.id, 'unglazed', 'Unglazed / natural', p.color, 0.76, 0);
      addFinish(p.id, 'satin', 'Satin glaze', p.color, 0.42, 0);
      addFinish(p.id, 'gloss', 'Clear glossy glaze', p.color, 0.17, 0);
    } else if (tintable.has(p.id)) {
      addFinish(p.id, 'matte', 'Matte finish', p.color, 0.72, 0);
      addFinish(p.id, 'satin', 'Satin finish', p.color, 0.44, 0);
    }
  }
  names.fp_steel_polished = 'Polished stainless steel';
  // Neutral dark coating over fine bead-blasted steel. Color reference:
  // Ionbond Decobond Dark Black, L* 33, a* 0, b* 0.5.
  addFinish('steel', 'black_pvd', 'Satin black PVD', '#4e4e4d', 0.43, 0.78);
  // Body pigment and glaze are separate project parameters. Named combined presets
  // use the existing renderer/undo system and never enter the fabrication dimensions.
  const M = MoldMaterialGuide;
  function mixHex(a, b, t) {
    if (!b || !t) return a;
    return (
      '#' +
      [1, 3, 5]
        .map((i) =>
          Math.round(
            parseInt(a.slice(i, i + 2), 16) * (1 - t) + parseInt(b.slice(i, i + 2), 16) * t
          )
            .toString(16)
            .padStart(2, '0')
        )
        .join('')
    );
  }
  for (const p of Object.values(M.profiles)) {
    if (ceramics.has(p.id)) {
      for (const body of M.bodyKeys(p.id))
        for (const glaze of M.glazeKeys(p.id)) {
          const b = M.bodyPalette[body],
            g = M.glazePalette[glaze],
            key = addFinish(
              p.id,
              'body_' + body + '_' + glaze,
              b.name + ' · ' + g.name,
              mixHex(b.color || p.color, g.color, g.mix),
              g.roughness,
              0
            );
          surfaceKeys.set(key, { body, glaze });
        }
    }
    if (glass.has(p.id)) {
      const processRoughness = presets[p.finish].roughness;
      for (const type of M.glassKeys(p.id)) {
        const g = M.glassPalette[type];
        const roughness = Math.max(processRoughness, g.roughness);
        const key = addFinish(p.id, 'glass_' + type, g.name, g.color, roughness, 0, {
          opacity: g.opacity
        });
        surfaceKeys.set(key, { glass: type });
      }
      const selected = 'fp_' + p.id + '_glass_' + M.defaultSurface(p.id).glass;
      Object.assign(presets[p.finish], presets[selected]);
      Object.assign(MoldBuilderDetails.finishes[p.finish], MoldBuilderDetails.finishes[selected]);
    }
  }
  for (const [key, preset] of Object.entries(presets)) preset.finishName = key;
  function finishKey(config) {
    const c = M.normalize(config);
    if (!c) return null;
    const v = M.surfaceFor(c.id, c.surface);
    return v
      ? v.glass
        ? 'fp_' + c.id + '_glass_' + v.glass
        : 'fp_' + c.id + '_body_' + v.body + '_' + v.glaze
      : M.profiles[c.id].finish;
  }
  function selectFinish(key, previous) {
    const id = M.profileForFinish(key);
    if (!id) return M.normalize(previous);
    const c = M.select(id, previous);
    if (surfaceKeys.has(key)) return M.normalize({ ...c, surface: surfaceKeys.get(key) });
    if (ceramics.has(id)) {
      // Preserve old named finishes and infer only when the mapping is explicit.
      const natural = { body: 'natural', glaze: 'none' },
        known = {
          clay: natural,
          bisque: natural,
          chalk: { body: 'natural', glaze: 'clearGloss' },
          boneChina: { body: 'ivory', glaze: 'clearGloss' },
          ceramicWhite: { body: 'natural', glaze: 'white' },
          ceramicBlue: { body: 'natural', glaze: 'cobalt' },
          stonewareCream: { body: 'ivory', glaze: 'clearGloss' },
          stonewareSage: { body: 'sage', glaze: 'clearGloss' },
          stonewareCharcoal: { body: 'charcoal', glaze: 'none' },
          earthenwareGlaze: { body: 'natural', glaze: 'honey' }
        };
      const legacy =
        known[key] ||
        {
          ['fp_' + id + '_unglazed']: natural,
          ['fp_' + id + '_satin']: { body: 'natural', glaze: 'clearSatin' },
          ['fp_' + id + '_gloss']: { body: 'natural', glaze: 'clearGloss' }
        }[key];
      return M.normalize({ ...c, surface: legacy || M.defaultSurface(id) });
    }
    return M.normalize({ ...c, surface: M.defaultSurface(id) });
  }
  function setOptics(m, patch) {
    if (patch.wood) MoldSurface.clear(m);
    window.FervorWood?.apply(m, patch.wood, patch.woodSeed);
    if (!patch.wood) MoldSurface.apply(m, patch);
    const opacity = patch.opacity ?? 1,
      transparent = opacity < 0.999;
    if (m.transparent !== transparent || m.depthWrite === transparent) m.needsUpdate = true;
    m.opacity = opacity;
    m.transparent = transparent;
    m.depthWrite = !transparent;
  }
  function policy(config) {
    const c = window.MoldMaterialGuide?.normalize(config);
    if (!c)
      return {
        assigned: false,
        tint: true,
        free: true,
        keys: Object.keys(presets),
        note: 'Unassigned concept preview · unrestricted appearance. Select a fabrication material to constrain finishes.'
      };
    const keys = Object.keys(presets).filter((k) => MoldMaterialGuide.profileForFinish(k) === c.id);
    const tint = tintable.has(c.id);
    return {
      assigned: true,
      tint,
      free: false,
      keys,
      note: realMetals.has(c.id)
        ? 'Natural alloy color · choose a surface finish. Arbitrary color and metalness are locked.'
        : ceramics.has(c.id)
          ? 'Use Ceramic body & glaze in the fabrication material panel for separate body color and glaze. Actual results require studio confirmation.'
          : glass.has(c.id)
            ? 'Use Glass appearance in the fabrication panel for color and translucency. Optical preview only.'
            : tint
              ? 'Pigmented media · choose a finish and preview color. Confirm the selected color is sold by your supplier.'
              : 'Material-specific appearance · use the available finishes; arbitrary recoloring is locked.'
    };
  }
  function fillSelect(select, config, selected) {
    const p = policy(config),
      keys = p.keys.filter(
        (k) => !surfaceKeys.get(k)?.body || k === selected || k === finishKey(config)
      ),
      signature = String(config?.id || '') + '|' + keys.join(',');
    if (select.dataset.finishPolicy !== signature) {
      select.replaceChildren();
      const option = (host, key, label) => {
        const o = document.createElement('option');
        o.value = key;
        o.textContent = label;
        host.append(o);
      };
      if (p.tint)
        option(
          select,
          'custom',
          p.assigned ? 'Custom pigment preview' : 'Custom concept appearance'
        );
      if (!p.assigned) {
        MoldMaterialGuide.appendProfiles(select, true);
        const free = keys.filter((k) => !MoldMaterialGuide.profileForFinish(k));
        if (free.length) {
          const g = document.createElement('optgroup');
          g.label = 'Concept previews · no fabrication process';
          for (const key of free) option(g, key, names[key] || key);
          select.append(g);
        }
      } else {
        const base = MoldMaterialGuide.profiles[config.id].finish;
        if (keys.includes(base)) option(select, base, 'Default material finish');
        for (const key of keys.filter((k) => k !== base)) option(select, key, names[key] || key);
      }
      select.dataset.finishPolicy = signature;
    }
    let old = Array.from(select.options).find((o) => o.dataset.existingFinish),
      visible = Array.from(select.options).some(
        (o) => !o.dataset.existingFinish && o.value === selected
      );
    if (!visible) {
      if (!old) {
        old = document.createElement('option');
        old.dataset.existingFinish = 'true';
        old.disabled = true;
        select.prepend(old);
      }
      old.value = selected || 'existing';
      old.textContent = keys.includes(selected)
        ? 'Existing · ' + (names[selected] || selected)
        : 'Existing appearance · choose compatible finish';
    } else old?.remove();
    select.value = selected || 'existing';
    return p;
  }
  function allowedPatch(config, patch) {
    const p = policy(config);
    if (!p.assigned) return true;
    const k = Object.keys(presets).find((k) => presets[k] === patch);
    return k
      ? p.keys.includes(k)
      : p.tint &&
          Object.keys(patch || {}).length === 1 &&
          /^#[0-9a-f]{6}$/i.test(patch.color || '');
  }
  function builderFinish(material, config) {
    const c = window.MoldMaterialGuide?.normalize(config);
    return (
      presets[material] ||
      (material === 'custom' && c ? presets[MoldMaterialGuide.profiles[c.id].finish] : null)
    );
  }
  function syncInspector(select, color, rough, metal, config, selected) {
    const p = fillSelect(select, config, selected);
    color.disabled = !p.tint;
    color.parentElement.hidden = !p.tint;
    for (const el of [rough, metal].filter(Boolean)) {
      el.disabled = !p.free;
      el.hidden = !p.free;
      if (el.previousElementSibling) el.previousElementSibling.hidden = !p.free;
    }
    return p;
  }
  function material(root, get) {
    let first;
    root?.traverse((o) => {
      if (!first && o.isMesh) first = [].concat(get(o) || []).find((m) => m?.color);
    });
    if (!first) return null;
    const v = {
      color: '#' + first.color.getHexString(),
      metalness: first.metalness ?? 0,
      roughness: first.roughness ?? 0.64
    };
    const cfg = root?.userData?.fervorFabrication,
      match = (k) => {
        const a = presets[k];
        return (
          a &&
          a.color.toLowerCase() === v.color.toLowerCase() &&
          Math.abs(a.metalness - v.metalness) < 0.015 &&
          Math.abs(a.roughness - v.roughness) < 0.015 &&
          Math.abs((a.opacity ?? 1) - (first.opacity ?? 1)) < 0.015
        );
      };
    const selected = finishKey(cfg), authored = first.userData?.moldSurface?.finishName;
    // Preserve explicit finish identity even when two clay/glaze recipes have identical RGB.
    v.preset = match(authored)
      ? authored
      : match(selected)
        ? selected
        : policy(cfg).keys.find(match) || Object.keys(presets).find(match) || 'custom';
    return v;
  }
  function changes(root, get, patch) {
    const items = [];
    root.traverse((o) => {
      if (!o.isMesh) return;
      const before = get(o),
        list = [].concat(before || []);
      if (!list.some((m) => m?.color)) return;
      const after = list.map((m) => {
        if (!m?.color) return m;
        const n = m.clone();
        if (patch.color !== undefined) n.color.set(patch.color);
        if (patch.metalness !== undefined && 'metalness' in n)
          n.metalness = clamp(patch.metalness, 0, 1, 0);
        if (patch.roughness !== undefined && 'roughness' in n)
          n.roughness = clamp(patch.roughness, 0.04, 1, 0.64);
        if (
          Object.hasOwn(patch, 'opacity') ||
          (Object.hasOwn(patch, 'metalness') && Object.hasOwn(patch, 'roughness'))
        )
          setOptics(n, {
            ...patch,
            surfaceTexture: m.userData.moldSurface?.surfaceTexture,
            layerPitch: m.userData.moldSurface?.layerPitch
          });
        else if (m.userData.moldSurface) MoldSurface.apply(n, m.userData.moldSurface);
        else if (m.userData.fervorWood)
          FervorWood.apply(n, m.userData.fervorWood, m.userData.woodSeed);
        n.needsUpdate = true;
        return n;
      });
      items.push({ mesh: o, before, after: Array.isArray(before) ? after : after[0] });
    });
    return items;
  }
  const panels = [],
    mounted = new Map();
  function closeAll() {
    panels.forEach((x) => x.close());
  }
  function mount(prefix, opts) {
    if (mounted.has(prefix)) return mounted.get(prefix);
    const stage = document.getElementById(prefix + '-stage'),
      rail = stage?.parentElement?.querySelector('.md-rail');
    if (!stage || !rail) return;
    let panel = document.createElement('section');
    panel.className = 'md-look-tool';
    panel.hidden = true;
    panel.setAttribute('aria-label', 'Model appearance');
    stage.append(panel);
    let open = null,
      buttonMap = {};
    const floating = panel,
      lightViews = new Map();
    const icon = {
      light:
        '<circle cx="12" cy="12" r="4"/><path d="M12 2v3m0 14v3M2 12h3m14 0h3M4.9 4.9 7 7m10 10 2.1 2.1M19.1 4.9 17 7M7 17l-2.1 2.1"/>',
      material: '<path d="m12 3 9 5-9 5-9-5 9-5Zm-9 5v8l9 5 9-5V8M12 13v8"/>'
    };
    const close = () => {
      lightViews.delete(floating);
      open = null;
      panel.hidden = true;
      for (const b of Object.values(buttonMap)) b.setAttribute('aria-pressed', 'false');
    };
    panels.push({ close });
    function button(kind, label) {
      let b = document.getElementById(prefix + '-' + kind + '-tool');
      if (!b) {
        b = document.createElement('button');
        b.type = 'button';
        b.id = prefix + '-' + kind + '-tool';
        b.className = 'sl-tool md-appearance-tool';
        b.title = label + ' · preview settings';
        b.setAttribute('aria-label', label);
        b.innerHTML =
          '<svg width="19" height="19" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">' +
          icon[kind] +
          '</svg><span>' +
          (kind === 'light' ? 'Light' : label) +
          '</span>';
        rail.insertBefore(b, rail.children[2] || null);
      }
      b.setAttribute('aria-pressed', 'false');
      buttonMap[kind] = b;
      b.onclick = () => {
        if (
          prefix === 'ms' &&
          kind === 'material' &&
          window.FervorMVP?.enabled &&
          window.FervorMaterialPicker?.open('ms')
        )
          return;
        if (open === kind) {
          close();
          return;
        }
        closeAll();
        open = kind;
        b.setAttribute('aria-pressed', 'true');
        panel.hidden = false;
        render(kind);
      };
    }
    function render(kind, panel = floating) {
      function header(label) {
        if (panel !== floating) {
          panel.replaceChildren();
          const h = document.createElement('h2');
          h.textContent = label;
          panel.append(h);
          return;
        }
        panel.innerHTML =
          '<header><strong>' +
          label +
          '</strong><button type="button" data-close-look aria-label="Close ' +
          label +
          '">×</button></header>';
        panel.querySelector('[data-close-look]').onclick = close;
      }
      function range(label, key, min, max, step, value) {
        const row = document.createElement('label');
        row.className = 'md-look-range';
        row.innerHTML =
          '<span>' +
          label +
          ' <output></output></span><input type="range" aria-label="' +
          label +
          '" min="' +
          min +
          '" max="' +
          max +
          '" step="' +
          step +
          '">';
        const input = row.querySelector('input'),
          out = row.querySelector('output');
        input.dataset.look = key;
        input.value = value;
        panel.append(row);
        return { input, out };
      }
      if (kind === 'light') {
        header('Lighting');
        let v = light(opts.getLight());
        const pad = document.createElement('div');
        pad.className = 'md-light-pad';
        pad.setAttribute('aria-label', 'Drag to position the light');
        pad.innerHTML =
          '<span class="md-light-cross"></span><span class="md-light-handle" aria-hidden="true"></span>';
        panel.append(pad);
        const az = range('Azimuth', 'azimuth', -180, 180, 1, v.azimuth),
          el = range('Elevation', 'elevation', -20, 90, 1, v.elevation),
          power = range('Brightness', 'brightness', 0, 3, 0.05, v.brightness);
        const sync = () => {
          az.input.value = v.azimuth;
          el.input.value = v.elevation;
          power.input.value = v.brightness;
          az.out.value = Math.round(v.azimuth) + '°';
          el.out.value = Math.round(v.elevation) + '°';
          power.out.value = Math.round(v.brightness * 100) + '%';
          const dot = pad.querySelector('.md-light-handle');
          dot.style.left = ((v.azimuth + 180) / 360) * 100 + '%';
          dot.style.top = ((90 - v.elevation) / 110) * 100 + '%';
        };
        lightViews.set(panel, (value) => {
          v = light(value);
          sync();
        });
        const change = (patch) => {
          v = light({ ...v, ...patch });
          opts.setLight(v);
          for (const update of lightViews.values()) update(v);
        };
        for (const [key, row] of [
          ['azimuth', az],
          ['elevation', el],
          ['brightness', power]
        ])
          row.input.oninput = () => change({ [key]: +row.input.value });
        let pointer = null;
        function move(e) {
          const r = pad.getBoundingClientRect();
          change({
            azimuth: Math.round(clamp((e.clientX - r.left) / r.width, 0, 1, 0.5) * 360 - 180),
            elevation: Math.round(90 - clamp((e.clientY - r.top) / r.height, 0, 1, 0.5) * 110)
          });
        }
        pad.onpointerdown = (e) => {
          pointer = e.pointerId;
          pad.setPointerCapture(pointer);
          move(e);
          e.preventDefault();
        };
        pad.onpointermove = (e) => {
          if (e.pointerId === pointer) move(e);
        };
        pad.onpointerup = pad.onpointercancel = () => {
          pointer = null;
        };
        const reset = document.createElement('button');
        reset.type = 'button';
        reset.className = 'md-pill';
        reset.textContent = 'Reset lighting';
        reset.onclick = () => change(defaults);
        panel.append(reset);
        const note = document.createElement('p');
        note.textContent =
          'Drag the light position or adjust the angles. Lighting affects the preview, not the fabricated geometry.';
        panel.append(note);
        sync();
      } else {
        header('Material');
        const v = opts.getMaterial();
        if (!v) {
          panel.append('No editable surface in this model.');
          return;
        }
        const label = document.createElement('label');
        label.className = 'md-look-field';
        label.textContent = 'Finish';
        const select = document.createElement('select');
        select.setAttribute('aria-label', 'Material finish');
        const pol = fillSelect(select, opts.getFabrication?.(), v.preset);
        label.append(select);
        panel.append(label);
        const col = document.createElement('label');
        col.className = 'md-look-field';
        col.textContent = 'Base color';
        const color = document.createElement('input');
        color.type = 'color';
        color.value = v.color;
        color.setAttribute('aria-label', 'Base color');
        col.append(color);
        panel.append(col);
        col.hidden = !pol.tint;
        color.disabled = !pol.tint;
        const rough = range('Roughness', 'roughness', 0.04, 1, 0.01, v.roughness),
          metal = range('Metalness', 'metalness', 0, 1, 0.01, v.metalness);
        for (const row of [rough, metal]) {
          row.input.disabled = !pol.free;
          row.input.parentElement.hidden = !pol.free;
        }
        function showValues() {
          rough.out.value = (+rough.input.value).toFixed(2);
          metal.out.value = (+metal.input.value).toFixed(2);
        }
        showValues();
        select.onchange = () => {
          if (
            !presets[select.value] ||
            !allowedPatch(opts.getFabrication?.(), presets[select.value])
          )
            return;
          opts.setMaterial(presets[select.value]);
          render(kind);
        };
        color.oninput = () => {
          if (policy(opts.getFabrication?.()).tint) opts.setMaterial({ color: color.value });
        };
        color.onchange = () => {
          if (!policy(opts.getFabrication?.()).tint) return;
          opts.setMaterial({ color: color.value });
          render(kind);
        };
        for (const [key, row] of [
          ['roughness', rough],
          ['metalness', metal]
        ]) {
          row.input.oninput = showValues;
          row.input.onchange = () => {
            if (!policy(opts.getFabrication?.()).free) return;
            opts.setMaterial({ [key]: +row.input.value });
            render(kind);
          };
        }
        const note = document.createElement('p');
        note.textContent =
          policy(opts.getFabrication?.()).note +
          ' Preview only; applies to editable mesh surfaces.';
        panel.append(note);
      }
    }
    button('light', 'Lighting');
    if (opts.getMaterial) button('material', 'Material');
    for (const e of [
      'pointerdown',
      'pointermove',
      'pointerup',
      'pointercancel',
      'click',
      'dblclick',
      'wheel',
      'keydown'
    ])
      panel.addEventListener(e, (ev) => {
        ev.stopPropagation();
        if (e === 'keydown' && ev.key === 'Escape') {
          ev.preventDefault();
          close();
        }
      });
    rail.addEventListener('click', (e) => {
      if (!e.target.closest('#' + prefix + '-light-tool,#' + prefix + '-material-tool')) close();
    });
    document.getElementById('fv-mold').addEventListener('click', (e) => {
      if (e.target.closest('#ms-tabs,#md-home,#ms-back-edit')) close();
    });
    const api = {
      close,
      refresh() {
        if (open) render(open);
        if (prefix === 'ms' && lightViews.has(document.getElementById('ms-inline-light')))
          lightViews.get(document.getElementById('ms-inline-light'))(opts.getLight());
      },
      inlineLight(host) {
        render('light', host);
      }
    };
    mounted.set(prefix, api);
    return api;
  }
  return {
    inlineLight(prefix, host) {
      mounted.get(prefix)?.inlineLight(host);
    },
    defaults,
    light,
    direction,
    material,
    changes,
    finishKey,
    selectFinish,
    setOptics,
    mount,
    closeAll,
    presets,
    names,
    pigments,
    policy,
    fillSelect,
    allowedPatch,
    builderFinish,
    syncInspector,
    refresh(prefix) {
      mounted.get(prefix)?.refresh();
    }
  };
})();
