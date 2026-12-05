"""Check the production catalog against the finish settings consumed by both renderers."""
from pathlib import Path
import subprocess
import unittest

ROOT = Path(__file__).resolve().parents[1]


class MoldFinishes(unittest.TestCase):
    def test_catalog_and_processes(self):
        subprocess.run(['node', '-e', """
          const assert = require('node:assert/strict');
          global.window = global;
          global.MoldBuilderDetails = {finishes:{}};
          require('./studio/modules/mold-material-guide.js');
          require('./studio/modules/mold-look.js');
          require('./studio/mold/material-surface.js');
          const finish = (key, pitch, texture) => MoldSurface.settings(key, pitch, texture);
          for (const key of Object.keys(MoldLook.presets)) {
            assert.equal(MoldLook.presets[key].finishName, key);
            assert(Object.values(finish(key)).flat().every(Number.isFinite), key);
          }
          assert.equal(finish('fp_pla', .12).layers[0], .12);
          assert.equal(finish('fp_sls', .12).layers[0], 0);
          assert(finish('fp_resin').layers[0] < finish('fp_pla').layers[0]);
          assert(finish('fp_stoneware_body_natural_none').layers[1] >
                 finish('fp_stoneware_body_natural_clearGloss').layers[1]);
          assert.equal(finish('fp_porcelain_body_natural_clearGloss').layers[0], 0);
          assert.equal(finish('fp_porcelain_body_natural_speckled').optics[0], 1);
          assert.equal(finish('fp_porcelain_body_natural_clearGloss').optics[0], 0);
          assert(finish('fp_steel_satin').finish[0] > finish('fp_steel_matte').finish[0]);
          assert(finish('fp_glassPrint').layers[0] > finish('fp_pla').layers[0]);
          assert(finish('fp_pla', .2, 'linen').detail[1] > 0);
        """], cwd=ROOT, check=True)
