"""Run after building the three public outputs. Uses only Python's standard library."""
from pathlib import Path
import re
from tempfile import TemporaryDirectory
import unittest
from zipfile import ZipFile

from source_build import ROOT, HOSTED_GUARD, Sources, once, studio_document


class AssemblyTests(unittest.TestCase):
    def test_required_slot(self):
        for template in ('none', 'slot slot'):
            with self.subTest(template=template), self.assertRaisesRegex(ValueError, 'page.html'):
                once(template, 'slot', 'content', 'page.html')

    def test_invalid_source_chain(self):
        with TemporaryDirectory() as directory:
            root = Path(directory)
            for value in ['{{FV:file:missing.js}}', '{{FV:file:a.js}}',
                          '{{FV:file:../outside}}', '{{FV:unknown:file}}']:
                (root / 'a.js').write_text(value)
                with self.subTest(value=value), self.assertRaisesRegex(ValueError, 'a.js'):
                    Sources(root).render('a.js')

    def test_missing_nested_feature(self):
        with TemporaryDirectory() as directory:
            sources = Sources(Path(directory))
            sources.expand('plain markup', 'radio.html')
            with self.assertRaisesRegex(ValueError, 'radio.html.*guide.js.*found 0'):
                sources.require_once(['guide.js'], 'radio.html')

    def test_removed_or_duplicated_include(self):
        with TemporaryDirectory() as directory:
            root = Path(directory)
            studio = root / 'studio'
            studio.mkdir()
            (studio / 'shared-inputs.json').write_text('[]')
            (studio / 'tool.js').write_text('openTool()')
            for template, error in [('page', 'unused'), ('{{FV:file:studio/tool.js}}' * 2, 'Duplicate')]:
                (studio / 'document.html').write_text(template)
                with self.subTest(error=error), self.assertRaisesRegex(ValueError, error):
                    studio_document(root)


class ReleaseTests(unittest.TestCase):
    def test_offline_and_hosted_entry(self):
        app = ROOT / 'dist/app'
        document = (app / 'studio.html').read_text()
        self.assertEqual(document.count(HOSTED_GUARD), 1)
        self.assertIn('id="fv-startup"', document.replace(HOSTED_GUARD, '', 1))
        request_page = (app / 'offline.html').read_text()
        self.assertIn('href="mailto:kevin.nomu@gmail.com?subject=FERVOR%20offline%20app%20request">Request download app</a>', request_page)
        self.assertNotIn('/api/account/offline-download', request_page)
        self.assertNotIn('type="password"', request_page)
        for path in (app / 'welcome.html', ROOT / 'dist/landing/index.html'):
            self.assertRegex(path.read_text(), r'href="[^"]*offline\.html">Request download app</a>')
        for directory in (app, ROOT / 'dist/landing'):
            with ZipFile(directory / 'FERVOR_Studio_Offline.zip') as archive:
                self.assertEqual(archive.namelist(), ['Download Studio.txt'])
                self.assertIn(b'app.usefervor.com/offline.html', archive.read('Download Studio.txt'))

    def test_optional_studio_assets_are_on_demand_and_available_offline(self):
        app = ROOT / 'dist/app'
        hosted = (app / 'studio.html').read_text()
        offline = (ROOT / 'dist/offline/FERVOR_Studio.html').read_text()
        self.assertNotIn(HOSTED_GUARD, offline)
        self.assertNotIn('data-asset="features/', offline)
        pattern = r'<(script|style)\b([^>]*data-optional="([^"]+)"[^>]*) data-asset="(features/[^"]+)"></\1>'
        blocks = re.findall(pattern, hosted)
        self.assertEqual({feature for _, _, feature, _ in blocks}, {'art', 'art-catalog', 'art-dock', 'radio'})
        self.assertEqual(sum(feature == 'art-catalog' for _, _, feature, _ in blocks), 1)
        for tag, attrs, feature, asset in blocks:
            with self.subTest(asset=asset):
                self.assertIn('type="text/plain"' if tag == 'script' else 'media="not all"', attrs)
                payload = (app / asset).read_text()
                self.assertTrue(payload.strip())
                if feature == 'art-catalog':
                    originals = re.findall(r'<script[^>]*data-optional="art-catalog"[^>]*>(.*?)</script>', offline, re.S)
                    self.assertEqual(payload, ';\n'.join(originals))
                else:
                    self.assertIn(payload, offline)
                self.assertNotIn(payload, hosted)

    def test_site_assets_and_templates(self):
        for folder in ('app', 'landing', 'demo'):
            root = ROOT / 'dist' / folder
            pages = list(root.glob('*.html'))
            self.assertTrue(pages, folder)
            for path in pages:
                text = path.read_text()
                self.assertNotIn('{{FV:', text, path.name)
                if path.name == 'studio.html':
                    continue
                for asset in re.findall(r'(?:product-examples|about-art|gallop-samples)/[\w.-]+\.(?:jpg|webp)', text):
                    self.assertTrue((root / asset).is_file(), f'{path.name}: {asset}')

    def test_public_pages_avoid_direct_app_downloads(self):
        for directory in ('app', 'landing'):
            for page in (ROOT / 'dist' / directory).glob('*.html'):
                if page.name == 'studio.html':
                    continue
                targets = re.findall(r'<a\b[^>]*?href="([^"]+)"', page.read_text(), re.I)
                for target in targets:
                    name = target.split('?', 1)[0].rsplit('/', 1)[-1]
                    self.assertNotIn(name, ('FERVOR_9_1_12_MVP.html', 'FERVOR_Studio_Offline.zip'), page.name)

    def test_demo_assets_are_current(self):
        import hashlib
        demo = ROOT / 'dist/demo'
        shell = (demo / 'index.html').read_text()
        for name in ('mold-demo', 'gallop-demo'):
            content = (demo / (name + '.html')).read_bytes()
            version = hashlib.sha256(content).hexdigest()[:12]
            asset = f'{name}.{version}.html'
            self.assertEqual(shell.count(f'data-source="{asset}"'), 1)
            self.assertEqual((demo / asset).read_bytes(), content)
