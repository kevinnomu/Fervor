import subprocess
from pathlib import Path
import unittest

class BayDenoiseTests(unittest.TestCase):
    def test_denoise(self):
        subprocess.run(['node', str(Path(__file__).with_name('bay-denoise.cjs'))], check=True)
