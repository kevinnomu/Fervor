'use strict';

function writeExp({ moves }) {
  const out = [];
  for (const [type, x, y] of moves) {
    if (type === 'color') out.push(128, 1, 0, 0);
    else if (type === 'trim') out.push(128, 128, 7, 0);
    else {
      if (type === 'jump') out.push(128, 4);
      out.push(x & 255, -y & 255);
    }
  }
  return Uint8Array.from(out);
}

module.exports = writeExp;
