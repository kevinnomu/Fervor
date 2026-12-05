"""Render the shared Mold and Stitch pages for the homepage or interactive demo."""
import re
from source_build import ROOT, Sources, once

VARIANT = re.compile(r'\{\{FV:if-demo:([\w-]+)\}\}(.*?)\{\{FV:else\}\}(.*?)\{\{FV:end\}\}', re.S)
VARIANTS = {
    'mold-demo.html': {'layout', 'stylesheet', 'shape-panels', 'initialize-shape', 'tool-menu',
                       'mark-summary', 'vessel-specs', 'grid'},
    'gallop-demo.html': {'layout', 'stylesheet', 'website-link', 'stitch-controls', 'plan-specs',
                         'show-styles', 'show-edit', 'resize'},
}


def showcase(filename, stylesheet=None):
    template = (ROOT / filename).read_text(encoding='utf-8')
    seen = set()

    def choose(match):
        name, demo, company = match.groups()
        if name in seen:
            raise ValueError(f'{filename}: duplicate demo section {name}')
        seen.add(name)
        return demo if stylesheet is not None else company

    html = VARIANT.sub(choose, template)
    expected = VARIANTS[filename]
    if seen != expected:
        raise ValueError(f'{filename}: missing {sorted(expected-seen)}, unexpected {sorted(seen-expected)}')
    if stylesheet is not None:
        html = once(html, '{{DEMO_STYLESHEET}}', stylesheet, filename)
    sources = Sources()
    document = sources.expand(html, filename)
    if stylesheet is not None:
        required = (['demo/emboss.js', 'shared/wrapped-geometry.js', 'demo/shape-panels.html',
                     'demo/vessel-controls.js', 'demo/shape-layout.js', 'demo/shape-surface.js']
                    if filename == 'mold-demo.html' else ['demo/stitch-controls.js'])
        sources.require_once(required, filename)
    return document
