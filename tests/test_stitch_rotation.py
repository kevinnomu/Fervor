import subprocess
from pathlib import Path
import unittest

class StitchRotationTests(unittest.TestCase):
    def test_rotation(self):
        subprocess.run(['node', str(Path(__file__).with_name('stitch-rotation.cjs'))], check=True)
