// Preview-space lengths are millimetres. These are representative finish samples.
module.exports = function createFinishSettings(getMaterialGuide) {
  // pitch, bead height, grain spacing, grain height, directional stretch, pigment variation
  const sample = (pitch, bead, grain, depth, stretch = 1, pigment = 0) => [
    pitch,
    bead,
    grain,
    depth,
    stretch,
    pigment
  ];
  const smooth = sample(0, 0, 0.55, 0.001);
  const polished = sample(0, 0, 0.19, 0.0009, 4);
  const brushed = sample(0, 0, 0.16, 0.013, 22);
  const blasted = sample(0, 0, 0.22, 0.015);
  const fineBlast = sample(0, 0, 0.075, 0.0017);
  const fired = sample(0, 0, 0.44, 0.023, 1, 0.12);
  const glazing = sample(0, 0, 1.2, 0.008);
  const process = {
    pla: sample(0.2, 0.018, 0.31, 0.002),
    petg: sample(0.2, 0.017, 0.29, 0.0015),
    asa: sample(0.2, 0.017, 0.29, 0.003),
    abs: sample(0.2, 0.018, 0.3, 0.0025),
    tpu: sample(0.2, 0.021, 0.32, 0.004),
    nylon: sample(0.2, 0.016, 0.31, 0.003),
    pc: sample(0.2, 0.017, 0.29, 0.002),
    pp: sample(0.2, 0.016, 0.3, 0.002),
    cf: sample(0.2, 0.013, 0.22, 0.005, 1.9, -0.045),
    wood: sample(0.2, 0.01, 0.24, 0.004, 1.4, -0.075),
    metalFilled: sample(0.2, 0.015, 0.29, 0.009, 1, 0.08),
    sinterSteel: sample(0.16, 0.011, 0.22, 0.011),
    resin: sample(0.05, 0.0016, 0.32, 0.0012),
    tough: sample(0.05, 0.0016, 0.31, 0.0012),
    flexResin: sample(0.05, 0.0018, 0.31, 0.002),
    castResin: sample(0.05, 0.0012, 0.3, 0.001),
    sls: sample(0, 0, 0.26, 0.024, 1, 0.055),
    lpbfTi: sample(0, 0, 0.31, 0.035),
    lpbfSteel: sample(0, 0, 0.3, 0.029),
    paste: sample(1.3, 0.12, 0.68, 0.035, 1, 0.12),
    glassPate: sample(0, 0, 0.63, 0.044, 1, 0.08),
    glassPrint: sample(2.4, 0.23, 0.8, 0.002),
    glassBlown: sample(0, 0, 5.2, 0.016, 1.8),
    glassSlump: sample(0, 0, 3.4, 0.008),
    glassKiln: sample(0, 0, 1.8, 0.007),
    glassLostWax: sample(0, 0, 1.2, 0.006)
  };
  const metals = new Set([
    'titanium',
    'silver',
    'bronze',
    'steel',
    'aluminum',
    'gold',
    'copper',
    'sinterSteel',
    'lpbfTi',
    'lpbfSteel'
  ]);
  const filament = new Set([
    'pla',
    'petg',
    'asa',
    'abs',
    'tpu',
    'nylon',
    'pc',
    'pp',
    'cf',
    'wood',
    'metalFilled',
    'sinterSteel'
  ]);
  const textures = {
    pebbled: [0.48, 0.011, 1],
    hammered: [1.7, 0.007, 1],
    woven: [0.18, 0.006, 2],
    sand: [0.23, 0.019, 1],
    orange: [0.55, 0.012, 1],
    brushed: [0.15, 0.012, 22],
    linen: [0.17, 0.009, 3],
    leather: [0.34, 0.012, 1],
    bark: [0.4, 0.018, 6],
    stone: [0.46, 0.021, 1],
    stippling: [0.27, 0.014, 1],
    water: [1.7, 0.003, 2],
    knurl: [0.18, 0.004, 2]
  };

  // IDs are shared by the material field and the finer detail on a modeled texture.
  const grain = {
    smooth: 0,
    clay: 1,
    powder: 2,
    frit: 3,
    brushed: 4,
    fibre: 5,
    aggregate: 6,
    hide: 7,
    cloth: 8
  };
  const textureGrain = {
    sand: grain.powder,
    brushed: grain.brushed,
    bark: grain.fibre,
    leather: grain.hide,
    stone: grain.aggregate,
    linen: grain.cloth,
    woven: grain.cloth
  };

  function settings(key, spacing, texture) {
    const guide = getMaterialGuide();
    const id = guide.profileForFinish(key);
    let base = process[id] || smooth;
    let character = grain.smooth;
    if (id === 'sls' || id === 'lpbfTi' || id === 'lpbfSteel') character = grain.powder;
    if (id === 'cf' || id === 'wood') character = grain.fibre;
    if (id === 'glassPate') character = grain.frit;
    if (id === 'metalFilled' || id === 'paste') character = grain.aggregate;
    if (key === 'graphite') base = sample(0, 0, 0.3, 0.012, 1, 0.06);
    if (key.startsWith('enamel')) base = glazing;
    if (metals.has(id)) {
      if (key === 'fp_steel_black_pvd') base = fineBlast;
      else if (key.includes('polished') || key === 'polishedTitanium') base = polished;
      else if (key.endsWith('_matte')) base = blasted;
      else if (key.endsWith('_satin') || key === 'titanium') base = brushed;
      else if (id === 'aluminum') base = sample(0, 0, 0.12, 0.0028, 9);
      else if (id === 'bronze' && key !== 'brass') base = sample(0, 0, 0.22, 0.0045, 2.8);
      else if (!process[id]) base = sample(0, 0, 0.19, 0.0018, 1.2);
    }
    if (base === brushed || (id === 'aluminum' && base[4] === 9)) character = grain.brushed;
    if (base === polished) character = grain.smooth;
    if (base === blasted || base === fineBlast) character = grain.powder;
    if (guide.ceramicIds.has(id)) {
      const unglazed =
        /_none$|_unglazed$/.test(key) ||
        ['clay', 'bisque', 'stonewareCharcoal'].includes(key) ||
        (key === 'fp_' + id && id !== 'porcelain');
      base = unglazed ? fired : glazing;
      if (unglazed) {
        character = grain.clay;
        const grainSize = {
          earthenware: 0.52,
          stoneware: 0.38,
          porcelain: 0.16,
          ceramicResin: 0.13
        }[id];
        base = [0, 0, grainSize, grainSize * 0.052, 1, 0.1];
      }
      if (/_clearMatte$|_clearSatin$|_satin$/.test(key)) base = sample(0, 0, 0.33, 0.009);
      if (key.endsWith('_speckled')) base = sample(0, 0, 0.67, 0.009, 1, 0.55);
      if (key.includes('_body_speckledStoneware_') && /_(none|clearGloss|clearSatin|clearMatte)$/.test(key)) {
        base = sample(0, 0, 0.56, unglazed ? 0.017 : 0.004, 1, 0.46);
      }
      if (key.endsWith('_reactive') || key.endsWith('_ash') || key.endsWith('_rustCream'))
        base = sample(0, 0, 2.4, 0.013, 1.4, 0.22);
      // A clay extrusion profile specifies deposited coils. A standalone terracotta
      // or stoneware swatch specifies the body only and need not imply an extrusion.
      if (key.startsWith('fp_') && ['earthenware', 'stoneware'].includes(id))
        // The finished vessel retains a shallow trace of the deposited coil.
        base = [1.0, unglazed ? 0.009 : 0.0016, ...base.slice(2)];
      if (id === 'ceramicResin') base = [0.05, 0.0014, ...base.slice(2)];
    }
    if (guide.glassIds.has(id) && key.includes('frosted') && id !== 'glassPate')
      base = [base[0], base[1], 0.22, 0.015, 1, 0.015];
    const values = base.slice();
    if (filament.has(id) && values[0] && Number.isFinite(spacing) && spacing > 0) {
      values[1] *= spacing / values[0];
      values[0] = spacing;
    }
    const detail = Object.hasOwn(textures, texture) ? textures[texture] : [1, 0, 1];
    const optics = [
      (key.endsWith('_speckled') || (key.includes('_body_speckledStoneware_') && /_(none|clearGloss|clearSatin|clearMatte)$/.test(key))) ? 1 : 0,
      key.endsWith('_rustCream') ? 2 : /_(reactive|ash)$/.test(key) ? 1 : 0,
      key.endsWith('_celadon') ? 1 : 0
    ];
    const pool = /_(celadon|honey|ash|reactive|rustCream)$/.test(key) || key === 'earthenwareGlaze';
    return {
      layers: values.slice(0, 4),
      finish: values.slice(4),
      optics,
      detail,
      character: [
        character,
        textureGrain[texture] || 0,
        Number(pool),
        Number(guide.glassIds.has(id))
      ]
    };
  }

  return settings;
};
