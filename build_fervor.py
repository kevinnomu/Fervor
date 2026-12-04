"""Build the Studio and its optional companion landing page from local files."""
from shutil import copyfile
from subprocess import run
from pathlib import Path
from zipfile import ZipFile

from guide_update import devlog_html

ROOT = Path(__file__).resolve().parent
RELEASE = 'FERVOR_9_1_12_MVP.html'
STUDIO_PACKAGE = 'FERVOR_Studio_Offline.zip'


def build():
    with ZipFile(ROOT / STUDIO_PACKAGE) as package:
        if package.namelist() != ['FERVOR_Studio.html']:
            raise ValueError('Expected a release ZIP containing only FERVOR_Studio.html.')
        studio = package.read('FERVOR_Studio.html')
    if b'id="fv-startup"' not in studio or b'id="fv-home-stage"' not in studio:
        raise ValueError('The release must contain the Studio loading screen and workspace.')
    landing = (ROOT / 'landing.html').read_text(encoding='utf-8')
    guide = devlog_html().replace('<h2>Studio devlog and guide</h2>',
                                  '<h1>FERVOR Studio devlog and guide</h1>')
    guide_page = (ROOT / 'devlog-template.html').read_text().replace('{{DEVLOG}}', guide)
    app_dir = ROOT / 'dist/app'
    home_dir = ROOT / 'dist/landing'
    for path in (app_dir, home_dir):
        path.mkdir(parents=True, exist_ok=True)
        for name in ('mold-demo.html', 'museum-slideshow.js', 'seurat-grande-jatte.jpg', 'wheat-field-cypresses.jpg'):
            copyfile(ROOT / name, path / name)
        for filename in ('art.html', 'radio.html', 'stitch.html', 'mold.html', 'guide.html'):
            content = (ROOT / filename).read_text(encoding='utf-8')
            if path == app_dir:
                content = content.replace('href="index.html', 'href="welcome.html')
            (path / filename).write_text(content, encoding='utf-8')
        (path / 'devlog.html').write_text(guide_page, encoding='utf-8')
    (home_dir / 'devlog.html').write_bytes((home_dir / 'guide.html').read_bytes())
    (home_dir / 'fervor-share.png').write_bytes((ROOT / 'fervor-share.png').read_bytes())
    (app_dir / 'index.html').write_bytes(studio)
    copyfile(ROOT / 'signin.html', app_dir / 'signin.html')
    with (ROOT / 'account-profiles.patch').open('rb') as changes:
        run(['patch', '-s', '-f', '-o', str(app_dir / 'account-studio.html'),
             str(app_dir / 'index.html')], stdin=changes, check=True)
    welcome = landing.replace('https://app.usefervor.com', './index.html').replace(
        f'href="/{RELEASE}" download', 'href="./index.html" download="FERVOR_Studio.html"')
    (app_dir / 'welcome.html').write_text(welcome, encoding='utf-8')
    (home_dir / 'index.html').write_text(landing.replace(f'/{RELEASE}', './' + RELEASE), encoding='utf-8')
    (home_dir / RELEASE).unlink(missing_ok=True)
    for directory in (app_dir, home_dir):
        copyfile(ROOT / STUDIO_PACKAGE, directory / STUDIO_PACKAGE)


if __name__ == '__main__':
    build()
    print('Built dist/app and dist/landing.')
