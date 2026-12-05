"""Install the interactive wrap relief tool in the standalone Studio."""
from pathlib import Path
import relief_update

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
        ('<button type="button" id="ms-wrap-apply">Apply straight ring</button>', ''),
        ('<label>Raised depth, mm<input id="ms-wrap-depth"', '<label>Depth, mm<input id="ms-wrap-depth"'),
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
#fv-mold [data-ms-pane="emboss"].ms-wrap-selected > :not(#ms-relief-title,.fv-relief-categories,.fv-relief-options,#ms-wrap-patterns,details:has(#ms-designs),label:has(#ms-finish)) {display:none!important}
#fv-mold #md-emboss-section.md-wrap-active > :not(.md-heading,#md-relief-feedback,.md-mark-tabs,.fv-relief-categories,.fv-relief-options,details:has(#md-mark-designs),#md-band-section){display:none!important}
#fv-mold :is(#ms-wrap-patterns,.fv-relief-categories,.fv-relief-options,.fv-relief-preview,.fv-relief-tile)[hidden],
#fv-mold .fv-relief-options button[hidden],#fv-mold #ms-logo-open,#fv-mold #md-mark-pattern,#fv-mold #md-band-apply {display:none!important}
#fv-mold .fv-relief-categories,#fv-mold .fv-relief-options{display:flex;flex-wrap:wrap;gap:5px;margin:6px 0}
#fv-mold :is(.fv-relief-categories,.fv-relief-options) button{padding:.45em .85em;border:1px solid var(--fx-line-2);border-radius:999px;color:var(--fx-text);background:var(--fx-bg)}
#fv-mold :is(.fv-relief-categories,.fv-relief-options) button[aria-pressed=true]{background:var(--fx-text);color:var(--fx-bg)}
#fv-mold :is(#md-new-project,#md-quick-project):enabled {
  --md-continue-glow:color-mix(in srgb,#c88825 55%,transparent);
  box-shadow:0 0 0 1px var(--md-continue-glow),0 0 9px 2px var(--md-continue-glow)!important;
}
#fv-mold :is(#md-new-project,#md-quick-project):enabled:is(:hover,:focus-visible) {
  box-shadow:0 0 0 2px var(--md-continue-glow),0 0 13px 3px var(--md-continue-glow)!important;
}
#ms-stage.ms-placing-wrap :is(canvas,svg) {cursor:crosshair!important}
#fv-mold .ms-wrap-action {display:flex;flex-wrap:wrap;align-items:center;gap:5px}
html body.fv-app #fv-mold .fv-custom-tools > button.md-tool-arrange[aria-pressed=true] {
  opacity:1!important;visibility:visible!important;color:var(--fx-text)!important;
  -webkit-text-fill-color:currentColor!important;background:var(--fx-bg)!important;
}
"""
    if studio.count(marker) != 1:
        raise ValueError('Missing Mold toolbar style')
    return relief_update.apply(studio.replace(marker, style + marker, 1))
