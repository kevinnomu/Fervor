"""Physical units and blocked-storage behavior in the shipped offline script."""
import json
from pathlib import Path
import subprocess
import unittest

from source_build import Sources

ROOT = Path(__file__).resolve().parents[1]


class DisplayUnitTests(unittest.TestCase):
    def test_measurements_and_preferences(self):
        source = Sources(ROOT).render('studio/modules/fervor-units.js')
        script = """
const assert = require('node:assert/strict');
const vm = require('node:vm');
const source = JSON.parse(require('node:fs').readFileSync(0, 'utf8'));
for (const storageBlocked of [false, true]) {
  let saved = 'cm';
  const storage = {
    getItem() { if (storageBlocked) throw Error('blocked'); return saved; },
    setItem(key, unit) { if (storageBlocked) throw Error('blocked'); saved = unit; }
  };
  const scope = {window:{}, localStorage:storage};
  vm.runInNewContext(source, scope);
  const units = scope.window.FervorUnits;
  assert.equal(units.unit, storageBlocked ? 'mm' : 'cm');
  assert.equal(units.set('yards'), false);
  assert.equal(units.set('in'), true);
  assert.equal(saved, storageBlocked ? 'cm' : 'in');
  assert.equal(units.dimensionText('50.8 × 25.4 mm'), '2 × 1 in');
  assert.equal(units.format(645.16, 2), '1 in²');
  assert.equal(units.number(NaN), '—');
  assert.equal(units.labelText('Volume, mm³'), 'Volume, in³');
  for (const power of [1, 2, 3]) {
    assert.equal(units.toMM(1, power), 25.4 ** power);
    assert.equal(units.toDisplay(25.4 ** power, power), 1);
  }
}
"""
        subprocess.run(['node', '-e', script], input=json.dumps(source), text=True, check=True)
