"""Install the interactive wrap relief tool in the standalone Studio."""
from pathlib import Path

ROOT = Path(__file__).resolve().parent


def apply(studio):
    start = studio.index(b'// Slice in build coordinates (Z up)')
    last = b'  return {refresh};\n})();'
    end = studio.index(last, start) + len(last)
    studio = studio[:start] + (ROOT / 'wrap-lines.js').read_bytes() + studio[end:]
    hooks = [
        ('function k5(s,e){let t=e.attributes.position,n=Object.entries(e.attributes).filter(([u])=>["uv","uv1","color"].includes(u))',
         'function k5(s,e,keepNormals=false){let t=e.attributes.position,n=Object.entries(e.attributes).filter(([u])=>["uv","uv1","color"].includes(u)||(keepNormals&&u==="normal"))'),
        ('return r.computeVertexNormals(),r.computeBoundingBox(),r.computeBoundingSphere(),r}function D4',
         'return (r.attributes.normal?r.normalizeNormals():r.computeVertexNormals()),r.computeBoundingBox(),r.computeBoundingSphere(),r}function D4'),
        ('<button type="button" id="ms-wrap-apply">',
         '<button type="button" id="ms-wrap-place" aria-pressed="false">Place on model</button><button type="button" id="ms-wrap-apply">'),
        ('function Qr(s){window.FervorModelPanels?.select(s);',
         'function Qr(s){Ee("stage").dispatchEvent(new Event("fv-leave-wrap"));window.FervorModelPanels?.select(s);'),
        ('async function di(s){let e=++H5;',
         'async function di(s){Ee("stage").dispatchEvent(new Event("fv-leave-wrap"));let e=++H5;'),
        ("'sculpt','sculpt','#ms-wrap-patterns h2'", "'sculpt','emboss','#ms-wrap-patterns h2'"),
        ("        if(match[2]==='transform') {",
         "        if(match.at(-1)==='#ms-wrap-patterns h2'){const mark=inspector.querySelector('#ms-mark');mark.value='wrap';mark.onchange();}\n"
         "        if(match[2]==='transform') {"),
        ("on?'Finish arranging tools':'Arrange tools'", "on?'Done':'Arrange tools'"),
    ]
    for old, new in hooks:
        if studio.count(old.encode()) != 1:
            raise ValueError('Missing unique Mold hook ' + old)
        studio = studio.replace(old.encode(), new.encode(), 1)
    marker = b'/* Tool selection uses one rounded surface around the icon and its label. */'
    style = b"""
#fv-mold [data-ms-pane="emboss"].ms-wrap-selected > :not(#ms-relief-title,#ms-mark-row,#ms-wrap-patterns) {display:none!important}
#fv-mold #ms-wrap-patterns[hidden] {display:none!important}
#ms-stage.ms-placing-wrap :is(canvas,svg) {cursor:crosshair!important}
#fv-mold .ms-wrap-action {display:flex;flex-wrap:wrap;align-items:center;gap:5px}
#fv-mold #ms-wrap-place[aria-pressed=true] {outline:2px solid currentColor;outline-offset:-3px}
html body.fv-app #fv-mold .fv-custom-tools > button.md-tool-arrange[aria-pressed=true] {
  opacity:1!important;visibility:visible!important;color:var(--fx-text)!important;
  -webkit-text-fill-color:currentColor!important;background:var(--fx-bg)!important;
}
"""
    if studio.count(marker) != 1:
        raise ValueError('Missing Mold toolbar style')
    return studio.replace(marker, style + marker, 1)
