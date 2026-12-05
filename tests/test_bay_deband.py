import subprocess
from pathlib import Path
import unittest

class BayDebandTests(unittest.TestCase):
    def test_lighting_bands(self):
        subprocess.run(['node', str(Path(__file__).with_name('bay-deband.cjs'))], check=True)
