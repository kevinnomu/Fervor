'use strict';

const profiles = {
  mc500: ['Janome MC500E / 500E LE', 'JEF', ['SQ14b', 'RE20b', 'SQ20b', 'RE28b'], 'RE20b'],
  mc550: ['Janome MC550E', 'DST', ['SQ14b', 'RE20b', 'SQ20b', 'RE36b'], 'RE36b'],
  mc400: ['Janome MC400E', 'JEF', ['SQ14b', 'RE20b', 'SQ20b'], 'SQ20b'],
  elna830: ['Elna eXpressive 830', 'JEF', ['SQ14b', 'RE20b', 'SQ20b', 'RE28b'], 'RE28b'],
  brother4: ['Brother PE535 / PE545 / SE600 / SE700', 'PES', ['100×100']],
  brother5: ['Brother PE800 / PE900 / SE1900 / SE2000', 'PES', ['130×180', '100×100']],
  brother6: ['Brother Innov-ís NQ1700E', 'PES', ['160×260', '130×180']],
  brotherpr: ['Brother PR680W', 'PES', ['300×200', '180×130', '100×100', '60×40']],
  aurora: ['Baby Lock Aurora / Verve', 'PES', ['100×100']],
  flare: ['Baby Lock Flare', 'PES', ['160×260']],
  bernette: ['bernette b70 DECO / b79', 'PES', ['160×260', '120×180', '50×70']],
  bernina: ['BERNINA 790 PLUS', 'EXP', ['Medium', 'Large oval']],
  pfaff: ['PFAFF creative 4.5', 'PES', ['Master', 'Elite', '120×120']],
  viking: ['Husqvarna Viking Designer Topaz 50', 'PES', ['Royal', '120×120']],
  singer: ['SINGER EM9305', 'PES', ['150×240']],
  tajima: ['Tajima SAI', 'DST', ['300×200']],
  ricoma: ['Ricoma EM-1010', 'DST', ['310×210']],
  otherDst: ['Other machine · DST', 'DST', ['Custom']],
  otherPes: ['Other machine · PES', 'PES', ['Custom']],
  otherExp: ['Other machine · EXP', 'EXP', ['Custom']]
};
const hoops = {
  RE36b: [200, 360],
  SQ14b: [140, 140],
  RE20b: [140, 200],
  SQ20b: [200, 200],
  RE28b: [200, 280],
  Medium: [100, 130],
  'Large oval': [145, 255],
  Master: [150, 240],
  Elite: [200, 260],
  Royal: [200, 360]
};
for (const [, , keys] of Object.values(profiles))
  for (const k of keys) if (k.includes('×')) hoops[k] = k.split('×').map(Number);

module.exports = { profiles, hoops };
