'use strict';
const factors = { mm: 1, cm: 10, in: 25.4 };
const names = { mm: 'Millimetres', cm: 'Centimetres', in: 'Inches' };

// Values sent to fabrication stay in millimetres. Apply the same factor to
// each axis of a measurement, including squared and cubed units.
function createDisplayUnits(currentUnit) {
  const factor = (u = currentUnit(), p = 1) => factors[u] ** p;
  const toDisplay = (n, p = 1, u = currentUnit()) => n / factor(u, p),
    toMM = (n, p = 1, u = currentUnit()) => n * factor(u, p);
  const precise = (n) => String(+n.toPrecision(14));
  const number = (n, p = 1, u = currentUnit()) =>
    Number.isFinite(+n)
      ? String(+toDisplay(+n, p, u).toFixed(u === 'mm' ? 4 : u === 'cm' ? 5 : 6))
      : '—';
  const suffix = (p = 1, u = currentUnit()) => u + (p === 2 ? '²' : p === 3 ? '³' : '');
  const format = (n, p = 1, u = currentUnit()) => number(n, p, u) + ' ' + suffix(p, u);
  const dimensionText = (s, u = currentUnit()) =>
    u === 'mm'
      ? s
      : String(s).replace(
          /(-?\d+(?:\.\d+)?(?:\s*[×x]\s*-?\d+(?:\.\d+)?)*)(\s*)mm([²³]?)(?![\w/])/g,
          (m, d, space, p) =>
            d
              .split(/\s*[×x]\s*/)
              .map((v) => number(+v, p === '²' ? 2 : p === '³' ? 3 : 1, u))
              .join(' × ') +
            (space || ' ') +
            suffix(p === '²' ? 2 : p === '³' ? 3 : 1, u)
        );
  const labelText = (s, u = currentUnit()) =>
    u === 'mm'
      ? s
      : String(s)
          .replace(/\bmm([²³]?)(?![\w/])/g, (_, p) => u + p)
          .replace(/\bmillimet(?:re|er)s?\b/gi, names[u].toLowerCase());
  return {
    names,
    hasUnit: (unit) => Object.hasOwn(factors, unit),
    precise,
    toDisplay,
    toMM,
    number,
    format,
    dimensionText,
    labelText
  };
}
module.exports = createDisplayUnits;
