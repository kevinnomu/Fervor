'use strict';

// Fixed Brother PEC thread chart in machine index order.
const pecColors =
  'dcdcdc 1a0a94 0f75ff 00934c babdfe ec0000 e4995a cc48ab fdc4fa dd84cd 6bd38a e4a945 ffbd42 ffe600 6cd900 c1a941 b5ad97 ba9c5f faf59e 808080 000000 001cdf df00b8 626262 69260d ff0060 bf8200 f39178 ff6805 f0f0f0 c832cd b0bf9b 65bfeb ffba04 fff06c feca15 f38101 37a923 23465f a6a695 cebfa6 96aa02 ffe3c6 ff99d7 007004 edccfb c089d8 e7d9b4 e90e86 cf6829 408615 db1797 ffa704 b9ffff 228927 b612cd 00aa00 fea9dc fed510 0097df ffff84 cfe774 ffc864 ffc8c8 ffc8c8'.split(
    ' '
  );
function nearestPec(hex) {
  const rgb = (s) => [0, 2, 4].map((i) => parseInt(s.slice(i, i + 2), 16));
  const wanted = rgb((hex || '#000000').slice(1));
  let best = 20,
    dist = Infinity;
  for (let i = 1; i < pecColors.length; i++) {
    const color = rgb(pecColors[i]);
    const d = color.reduce((s, v, j) => s + (v - wanted[j]) ** 2, 0);
    if (d < dist) {
      dist = d;
      best = i;
    }
  }
  return best;
}
function writePes(plan, label, palette) {
  if (plan.colors > 255) throw Error('PES supports at most 255 color blocks in this writer.');
  const prefix = 22,
    header = new Uint8Array(prefix + 512);
  header.set(new TextEncoder().encode('#PES0001'));
  header[8] = prefix;
  header.fill(32, prefix);
  header.set(new TextEncoder().encode('LA:' + label.padEnd(16) + '\r'), prefix);
  header.set([255, 255, 0, 6, 38], prefix + 31);
  header[48 + prefix] = plan.colors - 1;
  for (let i = 0; i < plan.colors; i++) header[prefix + 49 + i] = nearestPec(palette[i]);
  const records = [],
    width = plan.maxX - plan.minX,
    height = plan.maxY - plan.minY;
  const pictures = new Uint8Array(228 * (plan.colors + 1)),
    scale = Math.min(42 / (width || 1), 32 / (height || 1));
  const pixel = (x, y) => [
    Math.round(23.5 + (x - (plan.minX + plan.maxX) / 2) * scale),
    Math.round(18.5 + (y - (plan.minY + plan.maxY) / 2) * scale)
  ];
  function coordinate(n, flags) {
    if (!flags && n >= -64 && n < 64) records.push(n & 127);
    else records.push(128 | flags | ((n >> 8) & 15), n & 255);
  }
  let color = 0,
    x = 0,
    y = 0;
  for (const [type, dx, dy] of plan.moves) {
    if (type === 'color') {
      records.push(254, 176, color++ % 2 ? 1 : 2);
      continue;
    }
    const flags = type === 'trim' ? 32 : type === 'jump' ? 16 : 0;
    coordinate(dx, flags);
    coordinate(dy, flags);
    if (type === 'stitch') {
      const [a, b] = pixel(x, y),
        [c, d] = pixel(x + dx, y + dy),
        n = Math.max(1, Math.abs(c - a), Math.abs(d - b));
      for (let j = 0; j <= n; j++) {
        const col = Math.round(a + ((c - a) * j) / n),
          row = Math.round(b + ((d - b) * j) / n),
          offset = row * 6 + (col >> 3),
          bit = 1 << col % 8;
        pictures[offset] |= bit;
        pictures[(color + 1) * 228 + offset] |= bit;
      }
    }
    x += dx;
    y += dy;
  }
  records.push(255, 0);
  const size = 16 + records.length;
  if (size > 0xffffff) throw Error('PES stitch block is too large.');
  const out = new Uint8Array(header.length + size + pictures.length);
  out.set(header);
  let p = header.length;
  out.set(
    [
      0,
      0,
      size & 255,
      (size >> 8) & 255,
      size >> 16,
      49,
      255,
      240,
      width & 255,
      width >> 8,
      height & 255,
      height >> 8,
      224,
      1,
      176,
      1
    ],
    p
  );
  out.set(records, p + 16);
  out.set(pictures, p + size);
  return out;
}

module.exports = {
  writePes,
  pecColor: (index) => (pecColors[index] ? '#' + pecColors[index] : null)
};
