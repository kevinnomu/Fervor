"""Build the Studio and its optional companion landing page from local files."""
import hashlib
import re
from showcase_build import showcase
from source_build import HOSTED_GUARD, Sources, once, studio_document
from shutil import copyfile, copytree
from tempfile import TemporaryDirectory
import subprocess
from pathlib import Path
from zipfile import ZipFile, ZipInfo, ZIP_DEFLATED

from journal_devlog import render_devlog

ROOT = Path(__file__).resolve().parent
RELEASE = 'FERVOR_9_1_12_MVP.html'
STUDIO_PACKAGE = 'FERVOR_Studio_Offline.zip'


ARTICLE_PAGES = ('art.html', 'radio.html', 'stitch.html', 'mold.html', 'guide.html',
                 'devlog.html', 'fer.html', 'bay.html', 'about.html')


def company_page(source, filename=None):
    sources = Sources()
    template = (ROOT / source).read_text(encoding='utf-8')
    for name in ('style', 'header', 'controls', 'radio'):
        path = f'company/{name}.html'
        block = sources.render(path)
        if name == 'header' and filename:
            block = block.replace('href="#', 'href="index.html#')
            block = block.replace(f'href="{filename}"', f'href="{filename}" aria-current="page"')
        template = once(template, '{{FV:file:' + path + '}}', block, source)
    if filename is None:
        template = once(template, '{{FV:file:hero-vessels.html}}',
                        sources.render('hero-vessels.html'), source)
        template = once(template, '{{FV:file:company/signature.html}}',
                        sources.render('company/signature.html'), source)
        sources.require_once(['company/wordmark.svg'], 'company/signature.html')
    if '{{FV:' in template:
        raise ValueError(f'{source}: unresolved company include')
    return template


def install_raw_decoder(app_dir):
    # Pin the exact release. npm verifies registry integrity; no package scripts run.
    destination = app_dir / 'features/raw-1.6.0'
    with TemporaryDirectory() as temporary:
        subprocess.run(['npm', 'install', '--prefix', temporary, '--ignore-scripts',
                        '--no-audit', '--no-fund', '--save-exact', 'libraw-wasm@1.6.0'], check=True)
        package = Path(temporary) / 'node_modules/libraw-wasm'
        for filename in ('index.js', 'worker.js', 'libraw.js', 'libraw.wasm'):
            if not (package / 'dist' / filename).is_file():
                raise ValueError(f'RAW decoder package missing {filename}')
        copytree(package / 'dist', destination, dirs_exist_ok=True)
    (destination / 'THIRD-PARTY.txt').write_text(
        'libraw-wasm 1.6.0 (ISC), source and build instructions: '
        'https://github.com/ybouane/LibRaw-Wasm/tree/v1.6.0\\n'
        'LibRaw (CDDL 1.0 or LGPL 2.1), source and notices: https://www.libraw.org/download\\n'
        'Little CMS (MIT): https://github.com/mm2/Little-CMS\\n'
        'IJG JPEG: https://www.ijg.org/\\n', encoding='utf-8')


def write_editors(document, app_dir):
    offline_dir = ROOT / 'dist/offline'
    offline_dir.mkdir(exist_ok=True)
    offline = once(document, HOSTED_GUARD, '', 'offline Studio')
    (offline_dir / 'FERVOR_Studio.html').write_text(offline, encoding='utf-8')

    assets = app_dir / 'features'
    assets.mkdir(exist_ok=True)

    pattern = re.compile(
        r'<(script|style)([^>]*?)data-optional="(art|art-catalog|art-dock|radio)"([^>]*)>(.*?)</\1>', re.S)
    # These self-contained scripts install the museum adapters used by both the
    # wallpaper and gallery. Fetch them together and preserve their initialization order.
    catalog_order = ('js-art-quality', 'js-art-index', 'js-art-contemporary', 'js-art-repository')
    catalog = {}
    for match in pattern.finditer(document):
        tag, _, feature, rest, source = match.groups()
        if feature == 'art-catalog':
            name = re.search(r' id="([^"]+)"', rest)[1]
            if tag != 'script' or name in catalog:
                raise ValueError(f'Invalid catalog module: {name}')
            catalog[name] = source
    if set(catalog) != set(catalog_order):
        raise ValueError('Unexpected museum catalog modules')

    def external_asset(match):
        tag, attributes, feature, rest, source = match.groups()
        opening = f'<{tag}{attributes}data-optional="{feature}"{rest}'
        if feature == 'art-catalog':
            if f' id="{catalog_order[0]}"' not in rest:
                return f'{opening} data-bundled></{tag}>'
            source = ';\n'.join(catalog[name] for name in catalog_order)
        extension = 'js' if tag == 'script' else 'css'
        digest = hashlib.sha256(source.encode()).hexdigest()[:16]
        name = f'{feature}-{digest}.{extension}'
        (assets / name).write_text(source, encoding='utf-8')
        return f'{opening} data-asset="features/{name}"></{tag}>'

    hosted = pattern.sub(external_asset, document)
    (app_dir / 'studio.html').write_text(hosted, encoding='utf-8')


def build():
    studio = studio_document()
    landing = company_page('landing.html')
    dates, entries = render_devlog(ROOT / 'devlog.json')
    articles = {}
    for name in ARTICLE_PAGES:
        source = 'devlog-template.html' if name == 'devlog.html' else name
        page = company_page(source, name)
        if name == 'devlog.html':
            page = once(page, '{{DATES}}', dates, source)
            page = once(page, '{{DEVLOG}}', entries, source)
        articles[name] = page.replace('href="index.html#about"', 'href="about.html"')
    app_dir = ROOT / 'dist/app'
    home_dir = ROOT / 'dist/landing'
    for path in (app_dir, home_dir):
        path.mkdir(parents=True, exist_ok=True)
        for widget in ('mold-demo.html', 'gallop-demo.html'):
            (path / widget).write_text(showcase(widget), encoding='utf-8')
        for name in ('gallop-sample.webp', 'seurat-grande-jatte.jpg', 'wheat-field-cypresses.jpg',
                     'journal-art-viewer.webp', 'journal-about-artwork.webp', 'journal-puzzle.webp', 'kevin-nomu-portrait.jpg'):
            copyfile(ROOT / name, path / name)
        for source, target in (
            ('company/optional-controls.js', 'company-optional-controls.js'),
            ('company/radio.js', 'company-radio.js'),
            ('company/radio.css', 'company-radio.css'),
            ('company/slideshow.css', 'company-slideshow.css'),
            ('museum-slideshow.js', 'museum-slideshow.js'),
            ('company/wallpaper.js', 'company-wallpaper.js'),
        ):
            (path / target).write_text(Sources().render(source), encoding='utf-8')
        gallery = path / 'about-art'
        gallery.mkdir(exist_ok=True)
        for photograph in (ROOT / 'about-art').glob('*.jpg'):
            copyfile(photograph, gallery / photograph.name)
        examples = path / 'product-examples'
        examples.mkdir(exist_ok=True)
        for example in (ROOT / 'product-examples').glob('*.jpg'):
            copyfile(example, examples / example.name)
        copyfile(ROOT / 'product-journal.css', path / 'product-journal.css')
        sample_dir = path / 'gallop-samples'
        sample_dir.mkdir(exist_ok=True)
        for sample in (ROOT / 'gallop-samples').glob('*.webp'):
            copyfile(sample, sample_dir / sample.name)
        for filename, content in articles.items():
            if path == app_dir:
                content = content.replace('href="index.html', 'href="welcome.html')
            (path / filename).write_text(content, encoding='utf-8')
    (home_dir / 'fervor-share.png').write_bytes((ROOT / 'fervor-share.png').read_bytes())
    # Render the real Studio gate with the same hero artwork and responsive wordmark.
    styles = Sources().render('company/style.html')
    signature = Sources().render('company/signature.html')
    handoff = (ROOT / 'studio-hero.html').read_text(encoding='utf-8')
    entry_head = once((ROOT / 'studio-entry-head.html').read_text(encoding='utf-8'),
                      '<!-- HOMEPAGE_STYLES -->', styles, 'studio-entry-head.html')
    entry_wall = (ROOT / 'studio-entry-wall.html').read_text(encoding='utf-8')
    for source, output in (('studio-entrance.html', 'index.html'), ('offline.html', 'offline.html')):
        page = (ROOT / source).read_text(encoding='utf-8')
        if source == 'studio-entrance.html':
            page = once(page, '<!-- HERO_VESSELS -->', Sources().render('hero-vessels.html'), source)
        for marker, value in (('<!-- ENTRY_HEAD -->', entry_head), ('<!-- ENTRY_WALL -->', entry_wall),
                              ('<!-- HOMEPAGE_SIGNATURE -->', signature), ('</head>', handoff + '</head>')):
            page = once(page, marker, value, source)
        (app_dir / output).write_text(page, encoding='utf-8')
    # Old sign-in bookmarks use the same entrance as the company site.
    redirect = '<meta charset="utf-8"><title>FERVOR</title><script>const url=new URL("./",location.href);url.search=location.search;url.searchParams.set("entry","signin");url.hash=location.hash;location.replace(url.href)</script><a href="./">Open FERVOR</a>'
    for alias in ('signin.html', 'account-studio.html'):
        (app_dir / alias).write_text(redirect, encoding='utf-8')
    write_editors(studio, app_dir)
    install_raw_decoder(app_dir)
    welcome = landing.replace('https://app.usefervor.com/offline.html', './offline.html').replace(
        'https://app.usefervor.com', './index.html')
    (app_dir / 'welcome.html').write_text(welcome, encoding='utf-8')
    # Keep the public homepage verified for FERVOR's Google OAuth brand.
    landing = once(landing, '</head>', '<meta name="google-site-verification" content="uFmerK9e9kKx9kn0UwcuT17QfPAu49WS88f6GFX0kfI"></head>', 'landing.html')
    (home_dir / 'index.html').write_text(landing, encoding='utf-8')
    (home_dir / RELEASE).unlink(missing_ok=True)
    for directory in (app_dir, home_dir):
        # Render can retain a removed static asset across deploys. Overwrite the old
        # artifact so even clients with its original filename receive only directions.
        with ZipFile(directory / STUDIO_PACKAGE, 'w', ZIP_DEFLATED) as legacy:
            legacy.writestr(ZipInfo('Download Studio.txt'),
                'Request a copy of the offline FERVOR Studio app at https://app.usefervor.com/offline.html\\n', compress_type=ZIP_DEFLATED)
        for name in ('privacy.html', 'terms.html'):
            copyfile(ROOT / name, directory / name)
        install_favicons(directory)


def install_favicons(directory):
    icons = ROOT / 'icons'
    for name in ('favicon.ico', 'fervor-mark.svg', 'fervor-32.png', 'apple-touch-icon.png'):
        copyfile(icons / name, directory / name)

    def icon_url(filename):
        revision = hashlib.sha256((icons / filename).read_bytes()).hexdigest()[:10]
        return f'{filename}?v={revision}'

    for page in directory.glob('*.html'):
        # The downloaded Studio must retain its icon with no adjacent asset files.
        if page.name == 'studio.html':
            continue
        tags = []
        for rel, filename, mime, sizes in (
            ('icon', 'fervor-32.png', 'image/png', '32x32'),
            ('icon', 'fervor-mark.svg', 'image/svg+xml', 'any'),
            ('apple-touch-icon', 'apple-touch-icon.png', 'image/png', '180x180'),
        ):
            url = icon_url(filename)
            tags.append(f'<link rel="{rel}" type="{mime}" sizes="{sizes}" href="{url}">')
        html = page.read_bytes()
        charset = re.search(br'<meta charset="utf-8"\s*/?>', html, re.I)
        if charset is None:
            raise ValueError(f'Missing document charset in {page.name}')
        start = charset.end()
        page.write_bytes(html[:start] + ''.join(tags).encode() + html[start:])


if __name__ == '__main__':
    build()
    print('Built dist/app and dist/landing.')
