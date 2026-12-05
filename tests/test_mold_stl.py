"""Measure the shipped writer's millimetre geometry independently of the preview."""
from collections import Counter
from math import hypot, pi
import struct
import subprocess
import unittest

from source_build import Sources


class MoldStlTests(unittest.TestCase):
    def test_hollow_cylinder(self):
        source = Sources().render('studio/modules/mold-mesh.js')
        script = """
global.window = global;
require('node:vm').runInThisContext(require('node:fs').readFileSync(0, 'utf8'));
const cup = {mode:'vessel', profile:Array(9).fill(20), height:30, hollow:true, wall:2, base:3};
process.stdout.write(Buffer.from(MoldMesh.stl(MoldMesh.vessel(cup))));
"""
        data = subprocess.run(['node', '-e', script], input=source.encode(),
                              capture_output=True, check=True).stdout
        count, = struct.unpack_from('<I', data, 80)
        self.assertEqual(len(data), 84 + 50 * count)
        edges, vertices = Counter(), set()
        volume = 0
        for row in struct.iter_unpack('<12fH', data[84:]):
            a, b, c = row[3:6], row[6:9], row[9:12]
            vertices.update((a, b, c))
            edges.update(((a, b), (b, c), (c, a)))
            self.assertAlmostEqual(hypot(*row[:3]), 1, places=5)
            volume += (a[0] * (b[1]*c[2] - b[2]*c[1])
                       + a[1] * (b[2]*c[0] - b[0]*c[2])
                       + a[2] * (b[0]*c[1] - b[1]*c[0])) / 6

        # Every directed triangle edge has exactly one oppositely wound neighbor.
        self.assertTrue(all(n == 1 and edges[b, a] == 1 for (a, b), n in edges.items()))
        x, y, z = zip(*vertices)
        self.assertEqual((min(x), max(x), min(y), max(y), min(z), max(z)),
                         (-20, 20, -20, 20, 0, 30))
        self.assertEqual(sorted(h for a, b, h in vertices if a == b == 0), [0, 3])
        self.assertEqual({round(hypot(a, b), 4) for a, b, h in vertices if h == 30}, {18, 20})
        ideal_volume = pi * (20**2 * 30 - 18**2 * 27)
        # The circular edges of a binary STL are inscribed polygons.
        self.assertAlmostEqual(volume / ideal_volume, 1, delta=0.0002)
