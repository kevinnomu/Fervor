'use strict';

// The five ternary digits occupy three DST record bytes, interleaved by axis.
const digitBytes = [0, 1, 0, 1, 2];
const xBits = [
  [0, 1],
  [0, 1],
  [2, 3],
  [2, 3],
  [2, 3]
];
const yBits = [
  [7, 6],
  [7, 6],
  [5, 4],
  [5, 4],
  [5, 4]
];
function dstMove(bytes, value, bits) {
  // Balanced ternary expresses every signed movement from -121 through +121.
  for (let i = 0; i < 5; i++) {
    const digit = ((((value + 1) % 3) + 3) % 3) - 1;
    if (digit) bytes[digitBytes[i]] |= 1 << bits[i][digit > 0 ? 0 : 1];
    value = (value - digit) / 3;
  }
}
function writeDst(plan, label) {
  const commands = [];
  for (const [type, x, y] of plan.moves) {
    if (type === 'color') commands.push([0, 0, 195]);
    else if (type === 'trim') commands.push([0, 0, 131], [0, 0, 131], [0, 0, 131]);
    else {
      const rec = [0, 0, type === 'jump' ? 131 : 3];
      dstMove(rec, x, xBits);
      dstMove(rec, -y, yBits);
      commands.push(rec);
    }
  }
  const num = (n, w) => String(n).padStart(w, ' '),
    signed = (n) => (n < 0 ? '-' : '+') + num(Math.abs(n), 5);
  const fields = [
    'LA:' + label.padEnd(16),
    'ST:' + num(commands.length, 7),
    'CO:' + num(plan.colors - 1, 3),
    '+X:' + num(plan.maxX, 5),
    '-X:' + num(-plan.minX, 5),
    '+Y:' + num(-plan.minY, 5),
    '-Y:' + num(plan.maxY, 5),
    'AX:' + signed(plan.x),
    'AY:' + signed(-plan.y),
    'MX:' + signed(0),
    'MY:' + signed(0),
    'PD:******'
  ];
  const head = new TextEncoder().encode(fields.join('\r') + '\r\x1a');
  const bytes = new Uint8Array(512 + 3 * (commands.length + 1));
  bytes.fill(32, 0, 512);
  bytes.set(head);
  commands.push([0, 0, 243]);
  commands.forEach((cmd, i) => bytes.set(cmd, 512 + 3 * i));
  return bytes;
}

function readDst(buffer) {
  const b = new Uint8Array(buffer);
  if (b.length < 515 || b[0] !== 76 || b[1] !== 65 || b[2] !== 58)
    throw Error('Invalid DST header.');
  const events = [],
    palette = [1];
  let x = 0,
    y = 0,
    zero = 0,
    ended = false,
    stitches = 0;
  let xmin = Infinity,
    xmax = -Infinity,
    ymin = Infinity,
    ymax = -Infinity;
  const weight = (byte, p, n) => ((byte >> p) & 1) - ((byte >> n) & 1);
  for (let i = 512; i + 2 < b.length; i += 3) {
    const a = b[i],
      d = b[i + 1],
      c = b[i + 2];
    if (c === 0xf3) {
      ended = true;
      break;
    }
    if ((c & 3) !== 3 || events.length >= 2000000) throw Error('Invalid or oversized DST design.');
    if ((c & 0xc3) === 0xc3) {
      events.push({ type: 'color', x, y });
      palette.push(1);
      zero = 0;
      continue;
    }
    const dx =
      weight(a, 0, 1) +
      3 * weight(d, 0, 1) +
      9 * weight(a, 2, 3) +
      27 * weight(d, 2, 3) +
      81 * weight(c, 2, 3);
    const dy =
      weight(a, 7, 6) +
      3 * weight(d, 7, 6) +
      9 * weight(a, 5, 4) +
      27 * weight(d, 5, 4) +
      81 * weight(c, 5, 4);
    const jump = !!(c & 0x80);
    if (jump && !dx && !dy) {
      if (++zero === 3) {
        events.push({ type: 'jump', x, y, trimFromSource: true });
        zero = 0;
      }
      continue;
    }
    zero = 0;
    x += dx;
    y -= dy;
    events.push({ type: jump ? 'jump' : 'stitch', x, y });
    if (!jump) stitches++;
    xmin = Math.min(xmin, x);
    xmax = Math.max(xmax, x);
    ymin = Math.min(ymin, y);
    ymax = Math.max(ymax, y);
  }
  if (!ended || !stitches) throw Error('Incomplete DST design or no sewing stitches.');
  const cx = (xmin + xmax) / 2,
    cy = (ymin + ymax) / 2;
  for (const e of events) {
    e.x = (e.x - cx) / 10;
    e.y = (e.y - cy) / 10;
  }
  return {
    sourceFormat: 'DST',
    events,
    palette,
    colors: palette.length,
    colorChanges: palette.length - 1,
    hoopCode: 'auto',
    width: (xmax - xmin) / 10,
    height: (ymax - ymin) / 10,
    center: { x: 0, y: 0 }
  };
}

module.exports = { writeDst, readDst };
