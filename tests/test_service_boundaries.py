"""Run the isolated service contracts alongside the release tests."""
from pathlib import Path
import subprocess
import unittest


class ServiceBoundaries(unittest.TestCase):
    def test_services(self):
        subprocess.run(['node', '--test', Path(__file__).with_name('service-boundaries.cjs')],
                       check=True)
