import subprocess
from pathlib import Path
import unittest

class StitchCurveTests(unittest.TestCase):
    def test_curves(self):
        subprocess.run(['node', str(Path(__file__).with_name('stitch-curves.cjs'))], check=True)
