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

    camera_start = '<select id="ms-camera" class="md-pill" aria-label="Camera view">'
    change(camera_start, '<span class="studio-camera-picker">' + camera_start)
    change('<option value="back">Back</option></select>\n <button id="ms-spin"',
           '<option value="back">Back</option></select></span>\n <button id="ms-spin"')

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
    change("secondary.hidden=true;secondary.style.setProperty", """
const workspaceTitle=document.createElement('h2');
workspaceTitle.className='studio-heading';workspaceTitle.textContent='Workspaces';
const workspaceCards=document.createElement('nav');
workspaceCards.className='fv8-choice-grid studio-cards';workspaceCards.setAttribute('aria-label','Open a workspace');
for(const item of grid.querySelectorAll('.fv8-choice-item')){
 const button=item.querySelector('button');
 button.className='studio-card';button.append(item.querySelector('.fv8-choice-caption'));workspaceCards.append(button);
}
const toolbar=document.createElement('div');toolbar.className='studio-actions';toolbar.append(create,samples);
choice.classList.add('studio-launcher');
grid.replaceWith(workspaceTitle,workspaceCards,toolbar);
secondary.hidden=true;secondary.style.setProperty""")
    change("mold.focus({preventScroll:true});};", "(choice.querySelector('[data-workspace=mold]')||mold).focus({preventScroll:true});};")
    end = page.rindex('</body>')
    return (page[:end] + '<style>' + (ROOT/'studio.css').read_text() + '</style>' + page[end:]).encode()
