import subprocess
from pathlib import Path
import unittest

class BayRawTests(unittest.TestCase):
    def test_raw_routes(self):
        subprocess.run(['node', str(Path(__file__).with_name('bay-raw.cjs'))], check=True)
