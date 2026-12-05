// Keep canvas sizing independent of font metrics. The stored matrix acts in
// lettering coordinates so subsequent rotation turns the entire edited object.
function letteringFrame(layer) {
 const values = layer.letteringMatrix;
 if (!Array.isArray(values) || values.length !== 4 || !values.every(Number.isFinite)) {
  return new DOMMatrix();
 }
 const [a,b,c,d] = values;
 if (a*d-b*c < 1e-8) return new DOMMatrix();
 return new DOMMatrix([a,b,c,d,0,0]);
}
function letteringWorld(layer) {
 return new DOMMatrix().translate(layer.x,layer.y).rotate(layer.rotation || 0).multiply(letteringFrame(layer));
}
function resizeLettering(layer, initial, fx, fy) {
 const angle = layer.rotation || 0;
 const basis = new DOMMatrix().rotate(-angle).scale(fx,fy).rotate(angle).multiply(initial);
 layer.letteringMatrix = [basis.a,basis.b,basis.c,basis.d];
}
function resizeCursor(handle) {
 if(handle==='rotate')return 'grab';
 if (handle === 'w' || handle === 'e') return 'ew-resize';
 if (handle === 's' || handle === 'n') return 'ns-resize';
 return handle === 'nw' || handle === 'se' ? 'nwse-resize' : 'nesw-resize';
}
function borderSize(bounds) {
 const raw = (bounds.maxx-bounds.minx).toFixed(1)+' × '+(bounds.maxy-bounds.miny).toFixed(1)+' mm';
 return window.FervorUnits?.dimensionText(raw) || raw;
}
const stitchSizeTip = document.createElement('span');
stitchSizeTip.id = 'stitch-object-measure';
stitchSizeTip.setAttribute('role','tooltip');
stitchSizeTip.style.cssText = 'position:fixed;pointer-events:none;z-index:1000;background:#201e1c;color:#fff;padding:4px 8px;border:1px solid #aaa;border-radius:4px;font:600 12px/1.35 monospace;white-space:nowrap';
stitchSizeTip.hidden = true;
$('stitch-lab').append(stitchSizeTip);
let borderBoundsCache;
function hoverBounds(wp, tolerance) {
 const near = b => b && wp.x >= b.minx-tolerance && wp.x <= b.maxx+tolerance &&
  wp.y >= b.miny-tolerance && wp.y <= b.maxy+tolerance &&
  Math.min(Math.abs(wp.x-b.minx), Math.abs(wp.x-b.maxx), Math.abs(wp.y-b.miny), Math.abs(wp.y-b.maxy)) <= tolerance;
 const selected = selectedParts.size ? selectedLayerMetrics() : null;
 if (near(selected)) return selected;
 if (!borderBoundsCache) {
  borderBoundsCache = [
   ...textLayers.filter(t=>!t.hidden && t.content).map(L=>partBounds({kind:'text',L})),
   ...jefLayers.filter(L=>!L.hidden).map(L=>partBounds({kind:'jef',L})),
   ...(mode==='image' ? objects.filter(L=>L.enabled).map(L=>partBounds({kind:'raster',L})) : [])
  ];
 }
 return borderBoundsCache.find(near);
}
function showBorderSize(event, bounds) {
 stitchSizeTip.hidden = !bounds;
 if (!bounds) return;
 const label = borderSize(bounds);
 if (stitchSizeTip.textContent !== label) stitchSizeTip.textContent = label;
 stitchSizeTip.style.left = Math.max(4,Math.min(innerWidth-stitchSizeTip.offsetWidth-4,event.clientX+14))+'px';
 stitchSizeTip.style.top = Math.max(4,event.clientY-stitchSizeTip.offsetHeight-8)+'px';
}
canvas.addEventListener('pointerleave',()=>{stitchSizeTip.hidden=true;});
canvas.addEventListener('pointercancel',()=>{stitchSizeTip.hidden=true;});
canvas.addEventListener('pointerdown',()=>{stitchSizeTip.hidden=true;});
