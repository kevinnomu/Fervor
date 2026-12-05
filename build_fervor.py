"""Build the Studio and its optional companion landing page from local files."""
import base64
import hashlib
import re
import art_controls
import mold_wrap
import stitch_theme
from shutil import copyfile
from pathlib import Path
from zipfile import ZipFile, ZIP_DEFLATED

from journal_devlog import render_devlog
from account_sync import apply as add_account_sync
from mold_menu import apply as group_mold_menu

ROOT = Path(__file__).resolve().parent
RELEASE = 'FERVOR_9_1_12_MVP.html'
STUDIO_PACKAGE = 'FERVOR_Studio_Offline.zip'


def apply_site_template(page, landing, filename):
    """Use the homepage shell with the article's own title, content and artwork."""
    # Company pages always open in Art, including a direct visit to an article.
    page = page.replace('data-theme="auto"><head>', 'data-theme="art"><head>', 1)
    page = re.sub(r"<script>\s*try \{\s*const theme = localStorage\.getItem\('fervor_theme_mode_v1'\);.*?</script>", '', page, count=1, flags=re.S)
    blocks = [
        r'<style>.*?</style>',
        r'<header class="masthead">.*?</header>',
        r'<script id="page-controls">.*?</script>',
        r'<script>\(\(\) => \{\s*const (?:panel|root) = document\.getElementById\(\'fv-radio\'\);.*?</script>',
    ]
    for pattern in blocks:
        shared = re.search(pattern, landing, re.S)
        if shared is None or not re.search(pattern, page, re.S):
            raise ValueError(f'Missing shared template block for {filename}: {pattern}')
        block = shared.group()
        if block.startswith('<header'):
            block = block.replace('href="#', 'href="index.html#')
            block = block.replace(f'href="{filename}"', f'href="{filename}" aria-current="page"')
        page = re.sub(pattern, lambda _: block, page, count=1, flags=re.S)
    return page.replace('href="https://www.instagram.com/kevin.nomu/">Contact', 'href="mailto:kevin.nomu@gmail.com">Contact')


def add_mold_kitchen_use(studio):
    """Include material guidance in the hosted editor and its standalone download."""
    hooks = {
        b' function createPicker(prefix){': (ROOT / 'mold-kitchen-use.js').read_bytes() + b'\n',
        b'  selectedName.textContent=shortName(selectedId);': b'  showKitchenUse(panel, selectedId, shortName(selectedId), surface);\n',
        b'/* A single material workflow in the existing Fervor inspector. */': (ROOT / 'mold-kitchen-use.css').read_bytes() + b'\n',
    }
    for marker, addition in hooks.items():
        if studio.count(marker) != 1:
            raise ValueError('Cannot locate the Mold material picker hook: ' + marker.decode())
        if addition + marker not in studio:
            studio = studio.replace(marker, addition + marker, 1)
    return studio


def apply_mold_stage_palette(studio):
    """Use the resolved Art appearance for the Mold canvas and model floor."""
    previous = (b"'--fv-stage-sky':mix(tint,'#08090b',.16),"
                b"'--fv-stage-ground':mix(tint,'#908e85',.22),"
                b"'--fv-stage-bed':mix(tint,'#cfcbc1',.13)")
    updated = (b"'--fv-stage-sky':pastel?mix(surface,'#ffffff',.38):mix(tint,'#08090b',.16),"
               b"'--fv-stage-ground':pastel?mix(surface,'#ffffff',.16):mix(tint,'#908e85',.22),"
               b"'--fv-stage-bed':pastel?raise:mix(tint,'#cfcbc1',.13)")
    if studio.count(previous) != 1:
        raise ValueError('Cannot locate the Mold stage palette in the Studio package.')
    return studio.replace(previous, updated, 1)


def build():
    with ZipFile(ROOT / STUDIO_PACKAGE) as package:
        if package.namelist() != ['FERVOR_Studio.html']:
            raise ValueError('Expected a release ZIP containing only FERVOR_Studio.html.')
        offline_studio = group_mold_menu(add_mold_kitchen_use(package.read('FERVOR_Studio.html')))
        offline_studio = add_account_sync(offline_studio)
        studio = apply_mold_stage_palette(mold_wrap.apply(art_controls.studio(offline_studio)))
        studio = stitch_theme.apply(studio)
    if b'id="fv-startup"' not in studio or b'id="fv-home-stage"' not in studio:
        raise ValueError('The release must contain the Studio loading screen and workspace.')
    landing = art_controls.company((ROOT / 'landing.html').read_text(encoding='utf-8'))
    vessels = (ROOT / 'hero-vessels.html').read_text(encoding='utf-8')
    landing = landing.replace('<!-- HERO_VESSELS -->', vessels, 1)
    dates, entries = render_devlog(ROOT / 'devlog.json')
    devlog = (ROOT / 'devlog-template.html').read_text(encoding='utf-8')
    devlog = devlog.replace('{{DATES}}', dates).replace('{{DEVLOG}}', entries)
    app_dir = ROOT / 'dist/app'
    home_dir = ROOT / 'dist/landing'
    for path in (app_dir, home_dir):
        path.mkdir(parents=True, exist_ok=True)
        for name in ('mold-demo.html', 'gallop-demo.html', 'gallop-sample.webp', 'museum-slideshow.js', 'seurat-grande-jatte.jpg', 'wheat-field-cypresses.jpg',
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
        for filename in ('art.html', 'radio.html', 'stitch.html', 'mold.html', 'guide.html', 'devlog.html', 'fer.html', 'bay.html', 'about.html'):
            content = devlog if filename == 'devlog.html' else (ROOT / filename).read_text(encoding='utf-8')
            content = apply_site_template(content, landing, filename).replace('href="index.html#about"', 'href="about.html"')
            if path == app_dir:
                content = content.replace('href="index.html', 'href="welcome.html')
            (path / filename).write_text(content, encoding='utf-8')
    (home_dir / 'fervor-share.png').write_bytes((ROOT / 'fervor-share.png').read_bytes())
    # Render the real Studio gate with the same hero artwork and responsive wordmark.
    styles = re.search(r'<style>.*?</style>', landing, re.S).group()
    signature = re.search(r'<div class="signature">.*?</h1>\s*<p class="summary">.*?</p></div>', landing, re.S).group()
    handoff = (ROOT / 'studio-hero.html').read_text(encoding='utf-8')
    entry_head = (ROOT / 'studio-entry-head.html').read_text(encoding='utf-8').replace('<!-- HOMEPAGE_STYLES -->', styles)
    entry_wall = (ROOT / 'studio-entry-wall.html').read_text(encoding='utf-8')
    for source, output in (('studio-entrance.html', 'index.html'), ('offline.html', 'offline.html')):
        page = (ROOT / source).read_text(encoding='utf-8')
        page = page.replace('<!-- ENTRY_HEAD -->', entry_head).replace('<!-- ENTRY_WALL -->', entry_wall)
        page = page.replace('<!-- HERO_VESSELS -->', vessels, 1)
        page = page.replace('<!-- HOMEPAGE_SIGNATURE -->', signature).replace('</head>', handoff + '</head>', 1)
        (app_dir / output).write_text(page, encoding='utf-8')
    # Old sign-in bookmarks use the same entrance as the company site.
    redirect = '<meta charset="utf-8"><title>FERVOR</title><script>const url=new URL("./",location.href);url.search=location.search;url.searchParams.set("entry","signin");url.hash=location.hash;location.replace(url.href)</script><a href="./">Open FERVOR</a>'
    for alias in ('signin.html', 'account-studio.html'):
        (app_dir / alias).write_text(redirect, encoding='utf-8')
    guard = b'<script>if (!window.FervorHostedSession) location.replace("./" + location.search + location.hash)</script>'
    if b'window.FervorHostedSession' not in studio:
        raise ValueError('The browser edition needs account support.')
    # Keep the caption attached to the native progress line as it aligns to the Studio logo.
    studio_styles = b'''<style>
    html[data-fv-boot="loading"] #fv-startup .fv-opening::after {
      content:"Opening Studio...";position:absolute;top:calc(100% + 22px);left:0;width:100%;
      text-align:center;font:600 13px/1.4 ui-monospace,Menlo,monospace;color:inherit;
    }
    body.fv-theme-art {
      --studio-grid-line:rgba(255,255,255,.2);
      --studio-grid-x:linear-gradient(90deg,var(--studio-grid-line) 1px,transparent 1px);
      --studio-grid-y:linear-gradient(var(--studio-grid-line) 1px,transparent 1px);
    }
    body.fv-theme-art.fv-theme-art-light {--studio-grid-line:rgba(28,22,17,.19)}
    html body.fv-theme-art #fv-art-wall::after {
      content:""!important;z-index:1;pointer-events:none;opacity:1;
      background:var(--studio-grid-x) 0 0 / 25px 25px,var(--studio-grid-y) 0 0 / 25px 25px;
    }
    html body.fv-app.fv-theme-art #fervor-bay:has(#mvp-bay-library):not([hidden]) {
      background:var(--studio-grid-x) 0 0 / 25px 25px,var(--studio-grid-y) 0 0 / 25px 25px,
        var(--fx-bg) var(--bay-wallpaper,none) center / cover no-repeat!important;
    }
    </style>'''
    # A returning account can already have a mode from before the Art-default migration.
    studio = studio.replace(b"if (!localStorage.getItem('fervor_5_8_start_in_art_v1')) mode = 'art';", b'')
    studio = studio.replace(b"localStorage.setItem(KEY,'art');localStorage.setItem(MIGRATION,'1');",
                            b"if (!localStorage.getItem(KEY)) localStorage.setItem(KEY,'art');localStorage.setItem(MIGRATION,'1');")
    studio = studio.replace(b'Opening your workspace', b'Opening Studio')
    # The entrance and Studio use the same framed wordmark as the company hero.
    marks = re.findall(r'--native-logo:(url\(data:image/png;base64,[^)]+\))', styles)
    logo_vars = '<style>:root{' + ''.join('--handoff-' + theme + ':' + image + ';'
                 for theme, image in zip(('light', 'dark', 'art'), marks[:3])) + '}</style>'
    vector = re.search(r'<svg class="mobile-wordmark".*?</svg>', signature, re.S).group()
    vector = vector.replace('class="mobile-wordmark"', 'class="handoff-vector"').encode()
    for marker in (b'<h1 id="fv-startup-title">', b'<div class="fv-home-wordmark" role="img" aria-label="FERVOR">'):
        studio = studio.replace(marker, marker + vector, 1)
    studio = studio.replace(b'function alignOpening(curtain) {',
                            b'function alignOpening(curtain) { window.alignStudioHero?.();', 1)
    demo_import = b'<script>' + (ROOT / 'demo-vessel.js').read_bytes() + b'</script>'
    studio = studio.replace(b'</head>', demo_import + studio_styles + (logo_vars + handoff).encode() + b'</head>', 1)
    # The Studio footer and its embedded template both contain the Contact link.
    studio = studio.replace(b'https://www.instagram.com/kevin.nomu/', b'mailto:kevin.nomu@gmail.com')
    resume = b'<script>' + (ROOT / 'workspace-resume.js').read_bytes() + b'</script>'
    studio = studio.replace(b'</body>\n</html>', resume + b'</body>\n</html>', 1)
    (app_dir / 'studio.html').write_bytes(studio.replace(b'<head>', b'<head>' + guard, 1))
    welcome = landing.replace('https://app.usefervor.com/offline.html', './offline.html').replace('https://app.usefervor.com', './index.html').replace(
        f'href="/{RELEASE}" download', 'href="./index.html" download="FERVOR_Studio.html"')
    (app_dir / 'welcome.html').write_text(welcome, encoding='utf-8')
    # Keep the public homepage verified for FERVOR's Google OAuth brand.
    landing = landing.replace('</head>', '<meta name="google-site-verification" content="uFmerK9e9kKx9kn0UwcuT17QfPAu49WS88f6GFX0kfI"></head>', 1)
    (home_dir / 'index.html').write_text(landing.replace(f'/{RELEASE}', './' + RELEASE), encoding='utf-8')
    (home_dir / RELEASE).unlink(missing_ok=True)
    for directory in (app_dir, home_dir):
        # Render can retain a removed static asset across deploys. Overwrite the old
        # artifact so even clients with its original filename receive only directions.
        with ZipFile(directory / STUDIO_PACKAGE, 'w', ZIP_DEFLATED) as legacy:
            legacy.writestr('Download Studio.txt',
                'Download FERVOR Studio with your Studio password at https://app.usefervor.com/offline.html\\n')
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
                    html = html.replace('</div></footer>', links + '</div></footer>', 1)
                else:
                    html = html.replace('</body>', '<footer>' + links + '</footer></body>', 1)
            page.write_text(html, encoding='utf-8')


        install_favicons(directory)


def install_favicons(directory):
    icons = ROOT / 'icons'
    for name in ('favicon.ico', 'fervor-mark.svg', 'fervor-32.png', 'apple-touch-icon.png'):
        copyfile(icons / name, directory / name)

    def icon_url(filename, mime, standalone):
        if standalone:
            encoded = base64.b64encode((icons / filename).read_bytes()).decode('ascii')
            return f'data:{mime};base64,{encoded}'
        revision = hashlib.sha256((icons / filename).read_bytes()).hexdigest()[:10]
        return f'{filename}?v={revision}'

    for page in directory.glob('*.html'):
        # The downloaded Studio must retain its icon with no adjacent asset files.
        standalone = page.name == 'studio.html'
        tags = []
        for rel, filename, mime, sizes in (
            ('icon', 'fervor-32.png', 'image/png', '32x32'),
            ('icon', 'fervor-mark.svg', 'image/svg+xml', 'any'),
            ('apple-touch-icon', 'apple-touch-icon.png', 'image/png', '180x180'),
        ):
            url = icon_url(filename, mime, standalone)
            tags.append(f'<link rel="{rel}" type="{mime}" sizes="{sizes}" href="{url}">')
        html = page.read_bytes()
        if standalone:
            # Remove the previous embedded icons in the document head.
            html = re.sub(br'<link rel="(?:icon|apple-touch-icon)"[^>]*>', b'', html, count=2)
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
