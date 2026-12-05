"""Build the Studio and its optional companion landing page from local files."""
import hashlib
import re
from showcase_build import showcase
from source_build import Sources, once, studio_document
from shutil import copyfile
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
    sources.require_once(['company-radio-guide.js'], 'company/radio.html')
    if '{{FV:' in template:
        raise ValueError(f'{source}: unresolved company include')
    return template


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
        for name in ('gallop-sample.webp', 'museum-slideshow.js', 'seurat-grande-jatte.jpg', 'wheat-field-cypresses.jpg',
                     'journal-art-viewer.webp', 'journal-about-artwork.webp', 'journal-puzzle.webp', 'kevin-nomu-portrait.jpg'):
            copyfile(ROOT / name, path / name)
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
    (app_dir / 'studio.html').write_bytes(studio.encode('utf-8'))
    welcome = landing.replace('https://app.usefervor.com/offline.html', './offline.html').replace('https://app.usefervor.com', './index.html').replace(
        f'href="/{RELEASE}" download', 'href="./index.html" download="FERVOR_Studio.html"')
    (app_dir / 'welcome.html').write_text(welcome, encoding='utf-8')
    # Keep the public homepage verified for FERVOR's Google OAuth brand.
    landing = once(landing, '</head>', '<meta name="google-site-verification" content="uFmerK9e9kKx9kn0UwcuT17QfPAu49WS88f6GFX0kfI"></head>', 'landing.html')
    (home_dir / 'index.html').write_text(landing.replace(f'/{RELEASE}', './' + RELEASE), encoding='utf-8')
    (home_dir / RELEASE).unlink(missing_ok=True)
    for directory in (app_dir, home_dir):
        # Render can retain a removed static asset across deploys. Overwrite the old
        # artifact so even clients with its original filename receive only directions.
        with ZipFile(directory / STUDIO_PACKAGE, 'w', ZIP_DEFLATED) as legacy:
            legacy.writestr(ZipInfo('Download Studio.txt'),
                'Download FERVOR Studio with your Studio password at https://app.usefervor.com/offline.html\\n', compress_type=ZIP_DEFLATED)
        for name in ('privacy.html', 'terms.html'):
            copyfile(ROOT / name, directory / name)
        for page in directory.glob('*.html'):
            if page.name in ('studio.html','privacy.html','terms.html','offline.html'):
                continue
            html = page.read_text(encoding='utf-8')
            html = re.sub(r'<a\b[^>]*>', download_link, html, flags=re.I)
            if page.name in ('index.html','welcome.html'):
                links = '<a href="https://usefervor.com/privacy.html">Privacy</a> · <a href="https://usefervor.com/terms.html">Terms</a>'
                if '</div></footer>' in html:
                    html = once(html, '</div></footer>', links + '</div></footer>', page.name)
                else:
                    html = once(html, '</body>', '<footer>' + links + '</footer></body>', page.name)
            page.write_text(html, encoding='utf-8')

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


def download_link(match):
    tag = match.group()
    target = re.search(r'\bhref="([^"]+)"', tag, re.I)
    if not target or target[1].split('?', 1)[0].rsplit('/', 1)[-1] not in (STUDIO_PACKAGE, RELEASE):
        return tag
    tag = tag[:target.start(1)] + 'https://app.usefervor.com/offline.html' + tag[target.end(1):]
    return re.sub(r'\sdownload(?:="[^"]*")?(?=[\s>])', '', tag, flags=re.I)


if __name__ == '__main__':
    build()
    print('Built dist/app and dist/landing.')
