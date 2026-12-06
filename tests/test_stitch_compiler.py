import subprocess
from pathlib import Path
import unittest

class CompilerLabTests(unittest.TestCase):
    def test_compiler(self):
        subprocess.run(['node', str(Path(__file__).with_name('stitch-compiler.cjs'))], check=True)
