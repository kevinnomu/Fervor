'use strict';

// Machine movements are relative and measured in tenths of a millimetre.
function collect(events, limit, cuts) {
  let x = 0,
    y = 0,
    minX = 0,
    minY = 0,
    maxX = 0,
    maxY = 0,
    colors = 1,
    sewn = 0;
  const moves = [];
  for (const [i, event] of events.entries()) {
    if (event.type === 'color') {
      moves.push(['color', 0, 0]);
      colors++;
      continue;
    }
    if (event.type !== 'stitch' && event.type !== 'jump') continue;
    if (cuts.has(i)) moves.push(['trim', 0, 0]);
    const targetX = Math.round(event.x * 10),
      targetY = Math.round(event.y * 10);
    if (
      !Number.isFinite(targetX) ||
      !Number.isFinite(targetY) ||
      Math.max(Math.abs(targetX), Math.abs(targetY)) > 50000
    )
      throw Error('Invalid machine coordinate.');
    const dx = targetX - x,
      dy = targetY - y,
      steps = Math.ceil(Math.max(Math.abs(dx), Math.abs(dy)) / limit);
    const startX = x,
      startY = y;
    // Round absolute positions before taking each delta so the last move
    // reaches the requested endpoint even when a jump spans several records.
    for (let n = 1; n <= steps; n++) {
      const nextX = startX + Math.round((dx * n) / steps),
        nextY = startY + Math.round((dy * n) / steps);
      moves.push([event.type, nextX - x, nextY - y]);
      x = nextX;
      y = nextY;
      if (event.type === 'stitch') sewn++;
    }
    minX = Math.min(minX, targetX);
    minY = Math.min(minY, targetY);
    maxX = Math.max(maxX, targetX);
    maxY = Math.max(maxY, targetY);
  }
  if (!sewn) throw Error('The design contains no sewing movements.');
  return { moves, minX, minY, maxX, maxY, x, y, colors };
}

module.exports = collect;
