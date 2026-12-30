"""Run after build.sh. No robot or running Gazebo instance is required."""
import csv
import os
from pathlib import Path
import subprocess
import tempfile
import unittest
from xml.etree import ElementTree as ET

ROOT = Path(__file__).resolve().parent


class Crosswind(unittest.TestCase):
    def test_scenes(self):
        # Stub only the simulator, so the real launcher composes every world.
        with tempfile.TemporaryDirectory() as folder:
            stub = Path(folder) / 'gz'
            stub.write_text('#!/bin/bash\ncat "${!#}"\n')
            stub.chmod(0o755)
            env = dict(os.environ, PATH=folder + ':' + os.environ['PATH'])
            worlds = list(ROOT.glob('scenes/*/L*/world.sdf'))
            self.assertEqual(len(worlds), 15)
            for source in worlds:
                task, level = source.parts[-3:-1]
                for args in [[], ['--tool'], ['--tool', '--e5'], ['--e5']]:
                    with self.subTest(task=task, level=level, args=args):
                        out = subprocess.check_output(
                            ['bash', 'run.sh', task, level, *args, '-s'],
                            cwd=ROOT, env=env, text=True)
                        world = ET.fromstring(out.split('\n', 1)[1]).find('world')
                        fan = world.find("model[@name='e5_fan']")
                        self.assertEqual(fan is not None, '--e5' in args)
                        self.assertEqual(world.find("model[@name='aerial_manipulator_0']") is not None, '--tool' in args)
                        if fan is None:
                            continue
                        xyz = lambda node: list(map(float, node.findtext('pose').split()[:3]))
                        x, y, z = xyz(world.find('include'))
                        fx, fy, fz = xyz(fan)
                        self.assertEqual((fx, fz), (x, z))
                        self.assertGreater(fy, y + 1.3)
                        self.assertIsNotNone(world.find("plugin[@name='w2::Crosswind']"))
                        self.assertIsNotNone(world.find("model[@name='e5_rotor']"))
                        arrows = [m for m in world.findall('model') if m.get('name').startswith('e5_flow_')]
                        self.assertEqual(len(arrows), 12)

    def test_wind(self):
        out = subprocess.check_output(
            ['bash', 'run.sh', 'wipe', 'L2', '--e5', '--tool', '-s', '-r', '--iterations', '2500'],
            text=True, cwd=ROOT, timeout=60)
        with (Path(out.split('Logs: ')[1].splitlines()[0]) / 'wind.csv').open() as f:
            rows = list(csv.DictReader(f))
        self.assertGreater(len(rows), 200)
        for row in rows:
            self.assertAlmostEqual(float(row['ramp']), min(1., float(row['t']) / 5), delta=.001)
        full = [float(r['vy']) for r in rows if float(r['ramp']) == 1]
        self.assertLess(abs(sum(full) / len(full) + 6), 1.5)
        self.assertGreater(max(full) - min(full), .1)


if __name__ == '__main__':
    unittest.main()
