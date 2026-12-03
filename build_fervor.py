"""Build the Studio and its optional companion landing page from local files."""
from hashlib import sha256
from pathlib import Path
from zipfile import ZIP_DEFLATED, ZipFile

from guide_update import devlog_html
from studio_update import update_studio

ROOT = Path(__file__).resolve().parent
RELEASE = 'FERVOR_9_1_12_MVP.html'
BASE_DIGEST = 'e1d7aa72423afcc2d24be3d807098f018ab79d2de5acb6c71e1ca078a57f3092'
EDITOR_DIGEST = 'ed61bcd7892be88c4820c916fb731dafd8c22dd814a000375ae1aa9e20fc055a'


def build():
    base = (ROOT / RELEASE).read_bytes()
    if sha256(base).hexdigest() != BASE_DIGEST:
        raise ValueError('Pinned Studio release has changed.')
    marker = b'<script data-fv-preview="fv-preview-block-56">'
    start = base.index(marker) + len(marker)
    end = base.index(b'</script>', start)
    if sha256(base[start:end]).hexdigest() != EDITOR_DIGEST:
        raise ValueError('Unexpected editor component.')
    editor = (ROOT / 'design-editor.js').read_bytes()
    if b'</script>' in editor.lower():
        raise ValueError('Editor contains a closing script tag.')
    studio = update_studio(base[:start] + editor + base[end:])
    # Keep the shared parts clipboard within the Studio's own origin.
    clipboard_host = b'function partsClipboardHost(){\n let host=window;\n while(host!==host.parent){\n  try { if(!host.parent.document) break; } catch { break; }\n  host=host.parent;\n }\n return host;\n}\n'
    studio = studio.replace(b'function copySelectedParts()', clipboard_host + b'function copySelectedParts()')
    studio = studio.replace(b'window.top.fervorPartsClipboard', b'partsClipboardHost().fervorPartsClipboard')
    bridge = (ROOT / 'company-theme.js').read_bytes()
    before, closing, after = studio.rpartition(b'</body>')
    if not closing:
        raise ValueError('Missing Studio document body.')
    studio = before + b'<script>' + bridge + b'</script>' + closing + after
    landing = (ROOT / 'landing.html').read_text(encoding='utf-8')
    guide = devlog_html().replace('<h2>Studio devlog and guide</h2>',
                                  '<h1>FERVOR Studio devlog and guide</h1>')
    guide_page = (ROOT / 'devlog-template.html').read_text().replace('{{DEVLOG}}', guide)
    app_dir = ROOT / 'dist/app'
    home_dir = ROOT / 'dist/landing'
    for path in (app_dir, home_dir):
        path.mkdir(parents=True, exist_ok=True)
        for filename in ('art.html', 'radio.html', 'stitch.html', 'mold.html', 'guide.html'):
            content = (ROOT / filename).read_text(encoding='utf-8')
            if path == app_dir:
                content = content.replace('href="index.html', 'href="welcome.html')
            (path / filename).write_text(content, encoding='utf-8')
        (path / 'devlog.html').write_text(guide_page, encoding='utf-8')
    (home_dir / 'devlog.html').write_bytes((home_dir / 'guide.html').read_bytes())
    (home_dir / 'fervor-share.png').write_bytes((ROOT / 'fervor-share.png').read_bytes())
    (app_dir / 'index.html').write_bytes(studio)
    welcome = landing.replace('https://app.usefervor.com', './index.html').replace(
        f'href="/{RELEASE}" download', 'href="./index.html" download="FERVOR_Studio.html"')
    (app_dir / 'welcome.html').write_text(welcome, encoding='utf-8')
    (home_dir / 'index.html').write_text(landing.replace(f'/{RELEASE}', './' + RELEASE), encoding='utf-8')
    (home_dir / RELEASE).unlink(missing_ok=True)
    for directory in (app_dir, home_dir):
        with ZipFile(directory / 'FERVOR_Studio_Offline.zip', 'w', ZIP_DEFLATED) as archive:
            archive.writestr('FERVOR_Studio.html', studio)


if __name__ == '__main__':
    build()
    print('Built dist/app and dist/landing.')
