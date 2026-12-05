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
#fv-mold #md-lip-tiles{display:grid;grid-template-columns:repeat(3,minmax(0,1fr));gap:5px;margin:8px 0}
#fv-mold #md-lip-tiles button{display:grid;justify-items:center;align-content:start;min-width:0;padding:3px;background:var(--fx-bg);color:var(--fx-text);border:1px solid var(--fx-line-2);border-radius:6px;font:inherit}
#fv-mold #md-lip-tiles svg{width:100%;max-width:70px;height:42px}
#fv-mold #md-lip-tiles path{fill:var(--fx-raise,var(--fx-bg));stroke:currentColor;stroke-width:1.7;stroke-linejoin:round}
#fv-mold #md-lip-tiles button[aria-pressed=true]{outline:2px solid currentColor;outline-offset:-2px}
#fv-mold #md-handle-controls label[hidden]{display:none!important}
html body.fv-app #fv-mold #md-inspector .md-shape-sections{grid-template-columns:repeat(3,minmax(0,1fr))}
#fv-mold #md-inspector .md-tabs:not(:has(#md-form-tab[aria-pressed=true]))>#md-form-sections{display:none}
#fv-mold #md-lip-pane[hidden],#fv-mold #md-open-handles[hidden]{display:none!important}
#fv-mold .fv-relief-categories{display:flex;align-items:stretch;gap:0;border-bottom:1px solid var(--fx-line);background:var(--fx-bg)}
#fv-mold #ms-panel [data-ms-pane=emboss]>.fv-relief-categories{margin:-14px -12px 12px}
html body.fv-app #fv-mold nav.fv-relief-categories>button{position:relative;flex:1 1 0;min-width:0;min-height:34px;margin:0;padding:7px 4px!important;border:0!important;border-radius:0!important;box-shadow:none!important;background:transparent!important;color:var(--fx-text)!important;font:var(--fv-inspector-tab-type,650 11px monospace)!important;cursor:pointer}
#fv-mold nav.fv-relief-categories>button+button::before{content:'';position:absolute;left:0;top:50%;transform:translate(-50%,-50%);width:3px;height:3px;border-radius:50%;background:var(--fx-muted)}
#fv-mold nav.fv-relief-categories>button[aria-pressed=true]{text-decoration:underline!important;text-decoration-thickness:2px!important;text-underline-offset:5px}
#fv-mold :is(#md-new-project,#md-quick-project):enabled {
  --md-continue-glow:rgba(255,255,255,.85);
  box-shadow:0 0 0 1px var(--md-continue-glow),0 0 9px 2px var(--md-continue-glow)!important;
}
#fv-mold :is(#md-new-project,#md-quick-project):enabled:is(:hover,:focus-visible) {
  box-shadow:0 0 0 2px var(--md-continue-glow),0 0 13px 3px var(--md-continue-glow)!important;
}
html body.fv-app:not(.fv-theme-dark,.fv-theme-art) #fv-mold :is(#md-new-project,#md-quick-project):enabled,
html body.fv-app.fv-theme-art-light #fv-mold :is(#md-new-project,#md-quick-project):enabled{border:2px solid #277442!important}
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
