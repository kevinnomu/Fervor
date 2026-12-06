import subprocess
from pathlib import Path
import unittest

class StitchRailTests(unittest.TestCase):
    def test_rail_geometry(self):
        subprocess.run(['node', str(Path(__file__).with_name('stitch-rails.cjs'))], check=True)
