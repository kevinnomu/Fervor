"""Exercise the built shell with services installed both before and after startup."""
from pathlib import Path
import subprocess
import unittest

from source_build import ROOT, Sources


class WorkspaceAdapters(unittest.TestCase):
    def test_registration_and_deferred_commands(self):
        subprocess.run(['node', Path(__file__).with_name('workspace-adapters.cjs')],
                       input=Sources(ROOT).render('studio/suite/workspace-adapters.js'),
                       cwd=ROOT, text=True, check=True)
