import subprocess
from pathlib import Path
import unittest

class CompilerMathTests(unittest.TestCase):
    def test_math(self):
        subprocess.run(['node', str(Path(__file__).with_name('stitch-compiler-math.cjs'))], check=True)
