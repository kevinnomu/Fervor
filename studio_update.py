"""Apply the studio UI update to the checksum-verified browser release."""
from pathlib import Path

ROOT = Path(__file__).resolve().parent


def update_studio(data):
    page = data.decode("utf-8")

    def change(old, new, count=1):
        nonlocal page
        if page.count(old) != count:
            raise ValueError(f"Unrecognized studio component: {old[:70]}")
        page = page.replace(old, new)

    # Stitch uses the shared Mold header layout. The playback action sits
    # beside the preview controls in both the full and compact layouts.
    change("bar.append(preview);top.classList.add('fv9111-preview-row');",
           """const views=root.querySelector('.view-switch');
 const compact=root.querySelector('.compact-view');
 (compact || views).after(preview);
 preview.classList.add('sl-chip');item.preview=preview;""")
    change("const previewAction=bar.querySelector('[data-shell-action=preview]');if(previewAction)bar.append(previewAction);", "")
    change("const preview=item.top.querySelector('[data-shell-action=preview]');if(preview)preview.disabled=!!starting;",
           "if(item.preview)item.preview.disabled=!!starting;")

    def turn_controls(scope, title):
        return (f'<div class="fv-turn-controls" role="group" aria-label="{title}">'
                f'<strong>{title}</strong><div>'
                + ''.join(f'<button class="sl-btn" type="button" data-turn="{angle}" data-scope="{scope}" aria-label="{title} {side} 90 degrees">{arrow} {side.title()} 90°</button>'
                          for angle, side, arrow in [(-90, 'left', '↶'), (90, 'right', '↷')])
                + '</div></div>')

    change('<p id="source-info">', turn_controls('design', 'Rotate design') + '<p id="source-info">')
    change('<div class="sl-lettering-size"><div class="sl-field">',
           turn_controls('lettering', 'Rotate lettering') +
           '<div class="sl-lettering-size"><div class="sl-field" hidden style="display:none!important">')
    change('<output id="text-dimensions"', '<span>Dimensions</span><output id="text-dimensions"')
    change('function updateNumbers(){', """
function quarterAngle(angle, delta) {
 return ((Number(angle) + delta + 540) % 360) - 180;
}
$('stitch-lab').addEventListener('click', event => {
 const button = event.target.closest('button[data-turn][data-scope]');
 if (!button) return;
 const delta = Number(button.dataset.turn);
 if (delta !== 90 && delta !== -90) return;
 if (button.dataset.scope === 'lettering') {
  if (selectedText >= 0) {
   captureLayerUndo();
   const layer = textLayers[selectedText];
   layer.rotation = quarterAngle(layer.rotation || 0, delta);
   setTextFields(layer);
  } else {
   $('text-rotation').value = quarterAngle($('text-rotation').value, delta);
   updateTextLabels();
  }
 } else {
  const sign = delta / 90;
  const rotateCenter = (x, y) => ({x: -sign*y, y: sign*x});
  const positions = textLayers.map(t => rotateCenter(t.x || 0, t.y || 0));
  if (positions.some(p => Math.abs(p.x) > 140 || Math.abs(p.y) > 160)) {
   alertMessage('Move the lettering closer to the hoop center before rotating the design.', true);
   return;
  }
  captureLayerUndo();
  const offset = rotateCenter(Number(UI.offsetX.value), Number(UI.offsetY.value));
  UI.offsetX.value = offset.x;
  UI.offsetY.value = offset.y;
  UI.angle.value = quarterAngle(UI.angle.value, delta);
  textLayers.forEach((t, i) => Object.assign(t, positions[i], {rotation: quarterAngle(t.rotation || 0, delta)}));
  if (selectedText >= 0) setTextFields(textLayers[selectedText]);
  updateNumbers();
 }
 refreshLayerList();
 queueRebuild();
 flushStitchGeneration();
});
function updateNumbers(){""")
    change("const bmp=textRaster(t);$('text-dimensions').textContent=bmp.W||bmp.paths?.length?`${bmp.mmW.toFixed(1)} × ${bmp.mmH.toFixed(1)} mm`:'—';",
           """const bmp=textRaster(t), radians=t.rotation*Math.PI/180;
 const c=Math.abs(Math.cos(radians)), s=Math.abs(Math.sin(radians));
 $('text-dimensions').textContent=bmp.W||bmp.paths?.length?`${(bmp.mmW*c+bmp.mmH*s).toFixed(1)} × ${(bmp.mmW*s+bmp.mmH*c).toFixed(1)} mm`:'—';""")
    change("enter.textContent='Open workspace'", "enter.textContent='Enter workspace'")
    change("create.onclick=()=>window.FervorNewProject.show('stitch')", "create.onclick=()=>window.FervorNewProject.show('mold')", 2)
    change("enter.parentElement.append(create);", "enter.parentElement.parentElement.append(create);")
    change("${artButton('slideshow','play','Play slideshow')}", "${artButton('home-settings','settings','Artwork transition settings')}")
    change("case 'wallpaper':toggleInfo(false);", """case 'home-settings':togglePanel(true);toggleInfo(false);showWallpaperOptions(true);requestAnimationFrame(()=>wallpaperSelect.focus());break;
  case 'wallpaper':toggleInfo(false);""")
    change('<output id="fv-art-home-progress" aria-live="polite"></output>', '<output id="fv-art-home-progress" hidden></output>')
    change("const form=dialog.querySelector('form');for", "const form=dialog.querySelector('form');\n" + (ROOT/'project-templates.js').read_text() + "\nfor")
    change("await window.FervorApp.adapter(kind).create(name);dialog.close();",
           "const shape=selectedTemplate;await window.FervorApp.adapter(kind).create(name);if(kind==='mold' && shape)await window.FervorMold.openBaseShape(shape);dialog.close();")
    change("show(kind='stitch'){form.elements.workspace", "show(kind='mold'){form.elements.workspace")
    change("if(!dialog.open)dialog.showModal();form.elements.name.focus();",
           "loadTemplates();if(!dialog.open)dialog.showModal();form.elements.name.focus();")
    change('function resizeHandles(bounds)', (ROOT/'stitch-sizing.js').read_text() + '\nfunction resizeHandles(bounds)')
    change("{id:'sw',x:b.minx,y:b.maxy}", "{id:'w',x:b.minx,y:(b.miny+b.maxy)/2},{id:'e',x:b.maxx,y:(b.miny+b.maxy)/2},\n {id:'sw',x:b.minx,y:b.maxy}")
    change("hit.h.id==='n'||hit.h.id==='s'?'ns-resize':hit.h.id==='nw'||hit.h.id==='se'?'nwse-resize':'nesw-resize'", 'resizeCursor(hit.h.id)', 2)
    change('function render(){let W=canvas.width', 'function render(){borderBoundsCache=null;let W=canvas.width')
    change("if(resizer){moveResize(wp,e);return;}if(tool==='select'", "if(resizer){moveResize(wp,e);showBorderSize(e,selectedLayerMetrics());return;}\n if(tool==='select'&&!e.buttons&&!dragLayer&&!marquee){\n  const tolerance=7*canvas.width/canvas.getBoundingClientRect().width/Math.max(.01,display.scale);\n  showBorderSize(e,hoverBounds(wp,tolerance));\n }else stitchSizeTip.hidden=true;\n if(tool==='select'")
    change('height:obj.height,width:obj.width,centerWorld:', "height:obj.height,width:obj.width,frame:p.kind==='text'?letteringFrame(obj):null,centerWorld:")
    change('return {...p,width:obj.width,height:obj.height,scaleX:', "return {...p,frame:p.kind==='text'?letteringFrame(obj):null,width:obj.width,height:obj.height,scaleX:")
    change('L.height=Math.max(3,Math.min(35,item.height*fy));L.width=Math.max(70,Math.min(140,(item.width||100)*fx*item.height/L.height));', 'resizeLettering(L,item.frame,fx,fy);')
    change('obj.height=Math.max(3,Math.min(35,item.height*fy));obj.width=Math.max(70,Math.min(140,(item.width||100)*fx*item.height/obj.height));', 'resizeLettering(obj,item.frame,fx,fy);')
    change("if(k==='layer-w')L.width=Math.max(70,Math.min(140,(L.width||100)*value/Math.max(.1,w)));\n   if(k==='layer-h')L.height=Math.max(3,Math.min(35,L.height*value/Math.max(.1,h)));", "if((k==='layer-w'||k==='layer-h')&&value>=1&&value<=1000)resizeLettering(L,letteringFrame(L),k==='layer-w'?value/Math.max(.01,w):1,k==='layer-h'?value/Math.max(.01,h):1);")
    change('if(e.shiftKey&&(h.length===2))', 'fx=Math.min(fx,Math.max(1,1000/d.width));fy=Math.min(fy,Math.max(1,1000/d.height));\n if(e.shiftKey&&(h.length===2))')
    change('function textTransform(t){const angle=(t.rotation||0)*Math.PI/180,c=Math.cos(angle),s=Math.sin(angle);\n return p=>({x:p.x*c-p.y*s+t.x,y:p.x*s+p.y*c+t.y});}', 'function textTransform(t){const m=letteringWorld(t);\n return p=>({x:m.a*p.x+m.c*p.y+m.e,y:m.b*p.x+m.d*p.y+m.f});}')
    change('a=-t.rotation*Math.PI/180,dx=wp.x-t.x,dy=wp.y-t.y;\n  let rx=dx*Math.cos(a)-dy*Math.sin(a),ry=dx*Math.sin(a)+dy*Math.cos(a);', 'local=letteringWorld(t).inverse().transformPoint(wp);\n  const rx=local.x,ry=local.y;')
    change('ctx.rotate(t.rotation*Math.PI/180);ctx.strokeStyle=selectionInk();', 'const m=letteringWorld(t);ctx.transform(m.a,m.b,m.c,m.d,0,0);ctx.strokeStyle=selectionInk();')
    change('const a=-(t.rotation||0)*Math.PI/180,x=p.x-t.x,y=p.y-t.y;\n return {x:x*Math.cos(a)-y*Math.sin(a),y:x*Math.sin(a)+y*Math.cos(a)};', 'const {x,y}=letteringWorld(t).inverse().transformPoint(p);return {x,y};')
    change('const stitches=lettering.sample(p,step).map(move);', 'const stitches=lettering.sample(p.map(move),step);')
    change("const bmp=textRaster(t), radians=t.rotation*Math.PI/180;\n const c=Math.abs(Math.cos(radians)), s=Math.abs(Math.sin(radians));\n $('text-dimensions').textContent=bmp.W||bmp.paths?.length?`${(bmp.mmW*c+bmp.mmH*s).toFixed(1)} × ${(bmp.mmW*s+bmp.mmH*c).toFixed(1)} mm`:'—';", "const bmp=textRaster(t);\n if(selectedText>=0)t.letteringMatrix=textLayers[selectedText]?.letteringMatrix;\n $('text-dimensions').textContent=bmp.W||bmp.paths?.length?borderSize(partBounds({kind:'text',L:t})):'—';")
    change('selectedJefLayerId!==null?selectedLayer()?.name:`Shape ${selectedObject}`', 'selectedText>=0?textLayers[selectedText]?.content:selectedJefLayerId!==null?selectedLayer()?.name:`Shape ${selectedObject}`')
    end = page.rindex('</body>')
    return (page[:end] + '<style>' + (ROOT/'studio.css').read_text() + '</style>' + page[end:]).encode()
