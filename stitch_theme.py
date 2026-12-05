"""Apply the selected Art Light palette to the embroidery drafting workspace."""


def apply(studio):
    def replace(before, after):
        nonlocal studio
        before = before.encode()
        if studio.count(before) != 1:
            raise ValueError('Unexpected Stitch theme template: ' + before[:70].decode())
        studio = studio.replace(before, after.encode(), 1)

    marker = 'body.fv-theme-art #fervor-vector{--vv-canvas-paper:'
    replace(marker, """body.fv-theme-art-light #stitch-lab{
 --sl-bg:var(--fx-bg);--sl-raise:var(--fx-raise);--sl-hover:var(--fx-hover);
 --sl-line:var(--fx-line);--sl-line-2:var(--fx-line-2);--sl-strong:var(--fx-strong);
 --sl-text:var(--fx-text);--sl-muted:var(--fx-muted);--sl-faint:var(--fx-faint);
 --sl-accent:var(--fx-accent);--sl-ink:var(--fx-ink);
}
""" + marker)
    marker = "ctx.clearRect(0,0,W,H);if(previewMode!=='realistic'){ctx.fillStyle="
    old_paper = "fvDarkCanvas?(document.body.classList.contains('fv-theme-art')?getComputedStyle(document.body).getPropertyValue('--fx-bg').trim()||'#211b17':'#090909'):'#fff'"
    new_paper = "draftStyle?draftStyle.getPropertyValue('--sl-paper').trim():(" + old_paper + ")"
    replace(marker + old_paper,
            "const draftStyle=previewMode!=='realistic'&&document.body.classList.contains('fv-theme-art-light')?getComputedStyle(canvas):null;\n "
            + marker + new_paper)
    for fallback, token in (("fvDarkCanvas?'rgba(255,255,255,.15)':'#ededed'", '--sl-grid'),
                            ("fvDarkCanvas?'rgba(255,255,255,.36)':'#cccccc'", '--sl-grid-major')):
        replace('ctx.strokeStyle=' + fallback,
                "ctx.strokeStyle=draftStyle?draftStyle.getPropertyValue('" + token + "').trim():(" + fallback + ")")
    return studio
