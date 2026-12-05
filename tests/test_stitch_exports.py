"""Read the shipping machine files with an independent embroidery implementation."""
import hashlib
import json
from pathlib import Path
import re
import subprocess
from tempfile import TemporaryDirectory
import unittest

from pyembroidery import COLOR_CHANGE, END, JUMP, STITCH, TRIM, read

ROOT = Path(__file__).resolve().parents[1]
FIXTURES = ROOT / 'tests/fixtures/stitch'
FORMATS = ('jef', 'pes', 'dst', 'exp')


def event(kind, x, y, **flags):
    return dict(type=kind, x=x, y=y, **flags)


def load(path):
    return read(str(path))


def path_commands(pattern):
    """The reference PEC writer adds a zero-length needle drop after travel and a cut at color change."""
    previous = (0, 0)
    result = []
    for x, y, command in pattern.stitches:
        if command != TRIM and (command != STITCH or (x, y) != previous):
            result.append((x, y, command))
        previous = (x, y)
    return result


class StitchExports(unittest.TestCase):
    @classmethod
    def setUpClass(cls):
        cls.scratch = TemporaryDirectory()
        cls.addClassCleanup(cls.scratch.cleanup)
        cls.output = Path(cls.scratch.name)
        built = (ROOT / 'dist/app/studio.html').read_text()
        scripts = []
        for name in ('js-core-jef', 'js-machine-files'):
            script = cls.output / (name + '.js')
            source, = re.findall(fr'<script id="{name}"[^>]*>(.*?)</script>', built, re.S)
            script.write_text(source)
            scripts.append(script)
        samples = {
            'two-colour': {'events': [
                event('jump', -1.8, 1.3), event('stitch', 1.2, -1.4), event('stitch', 3.1, .9),
                event('color', 3.1, .9), event('jump', -2, -.8), event('stitch', .4, 1.9)]},
            'long-travel': {'events': [
                event('stitch', 1, -1), event('jump', -30, 20, trimFromSource=True),
                event('stitch', -29, 19)], 'cuts': [1]},
            'empty': {'events': []},
        }
        subprocess.run(['node', ROOT / 'tests/write_stitch_samples.cjs', cls.output, *scripts],
                       input=json.dumps(samples), text=True, check=True)

    def test_design_matches_reference_files(self):
        for extension in FORMATS:
            with self.subTest(extension=extension):
                filename = f'two-colour.{extension}'
                actual = load(self.output / filename)
                reference = load(FIXTURES / filename)
                self.assertEqual(path_commands(actual), path_commands(reference))
                self.assertEqual(actual.bounds(), reference.bounds())
                self.assertEqual(actual.stitches[-1], [4, 19, END])
                self.assertEqual(len([p for p in actual.stitches if p[2] == STITCH]), 3)
                self.assertEqual(sum(p[2] == COLOR_CHANGE for p in actual.stitches), 1)
                self.assertEqual([t.hex_color() for t in actual.threadlist],
                                 [t.hex_color() for t in reference.threadlist])

    def test_exact_release_bytes(self):
        expected = json.loads((FIXTURES / 'release-fc6b3b8-sha256.json').read_text())
        for name, digest in expected.items():
            with self.subTest(name=name):
                self.assertEqual(hashlib.sha256((self.output / name).read_bytes()).hexdigest(), digest)

    def test_long_travel_and_cut(self):
        for extension in FORMATS:
            with self.subTest(extension=extension):
                stitches = load(self.output / f'long-travel.{extension}').stitches
                sewn = [p[:2] for p in stitches if p[2] == STITCH]
                self.assertEqual(sewn, [[10, -10], [-290, 190]])
                self.assertEqual(stitches[-1], [-290, 190, END])
                self.assertIn([10, -10, TRIM], stitches)
                jumps = [p for p in stitches if p[2] == JUMP]
                self.assertEqual(jumps[-1][:2], [-300, 200])
                x, y = 10, -10
                for nx, ny, _ in jumps:
                    self.assertLessEqual(max(abs(nx-x), abs(ny-y)), 127)
                    x, y = nx, ny
