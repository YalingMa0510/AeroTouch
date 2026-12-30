"""Compose a preview without modifying archived worlds or tool models."""
from math import cos, sin, tau, pi, hypot
from pathlib import Path
import sys
from xml.etree import ElementTree as ET

DARK = '.035 .049 .063'
STEEL = '.16 .20 .23'
ORANGE = '1 .205 .025'
CYAN = '.02 .70 .98'


def add(parent, tag, text=None, **attrs):
    node = ET.SubElement(parent, tag, attrs)
    if text is not None:
        node.text = str(text)
    return node


def numbers(values):
    return ' '.join(f'{v:.7g}' for v in values)


def model(world, name, xyz, moving=False):
    body = add(world, 'model', name=name)
    add(body, 'pose', numbers((*xyz, 0, 0, 0)))
    add(body, 'static', 'false' if moving else 'true')
    link = add(body, 'link', name='body')
    if moving:
        add(link, 'gravity', 'false')
        add(link, 'kinematic', 'true')
    return link


def visual(link, name, pos, shape, color, rot=(0, 0, 0)):
    v = add(link, 'visual', name=name)
    add(v, 'pose', numbers((*pos, *rot)))
    g = add(v, 'geometry')
    if isinstance(shape, str):
        add(add(g, 'mesh'), 'uri', shape)
    elif len(shape) == 2:
        cylinder = add(g, 'cylinder')
        add(cylinder, 'radius', shape[0])
        add(cylinder, 'length', shape[1])
    else:
        add(add(g, 'box'), 'size', numbers(shape))
    mat = add(v, 'material')
    for tag in ['ambient', 'diffuse']:
        add(mat, tag, color + ' 1')
    if color == ORANGE:
        add(mat, 'emissive', '.43 .055 .003 1')
    if color == CYAN:
        add(mat, 'emissive', '0 .32 .52 1')
        add(v, 'cast_shadows', 'false')


def rings(folder, name, profiles):
    """Revolve closed (radius, axial offset) profiles around the Y axis."""
    path = folder / (name + '.obj')
    steps = 96
    color = DARK if name == 'shroud' else STEEL
    path.with_suffix('.mtl').write_text(
        f'newmtl {name}\nKa {color}\nKd {color}\nKs .04 .04 .04\n')
    with path.open('w') as f:
        print(f'mtllib {name}.mtl\no {name}\nusemtl {name}', file=f)
        base = 1
        for profile in profiles:
            for r, y in profile:
                for i in range(steps):
                    a = tau * i / steps
                    print('v', numbers((r*cos(a), y, r*sin(a))), file=f)
            for j, (r, y) in enumerate(profile):
                r1, y1 = profile[(j+1) % len(profile)]
                dr, dy = r1-r, y1-y
                norm = hypot(dr, dy)
                for i in range(steps):
                    angle = tau * (i+.5) / steps
                    print('vn', numbers((dy*cos(angle)/norm, -dr/norm, dy*sin(angle)/norm)), file=f)
                    a = base + j*steps
                    b = base + (j+1) % len(profile)*steps
                    k = (i+1) % steps
                    for face in [(a+i, b+i, b+k), (a+i, b+k, a+k)]:
                        print('f', *(f'{v}//{a+i}' for v in face), file=f)
            base += len(profile)*steps
    return path.name


def fan(world, folder, center):
    frame = model(world, 'e5_fan', center)
    drum = rings(folder, 'shroud', [[(.478, -.16), (.49, -.15), (.49, .15),
                                     (.478, .16), (.44, .16), (.44, -.16)]])
    visual(frame, 'shroud', (0, 0, 0), drum, DARK)
    profiles = []
    for side in [-1, 1]:
        for i in range(1, 12):
            r = i * .04
            y = side * .163
            profiles.append([(r+.003, y-.003), (r+.003, y+.003),
                             (r-.003, y+.003), (r-.003, y-.003)])
        for i in range(10):
            visual(frame, f'guard_{side}_{i}', (0, side*.17, 0), (.008, .008, .90),
                   DARK, (0, i*pi/10, 0))
    visual(frame, 'grille', (0, 0, 0), rings(folder, 'grille', profiles), STEEL)
    visual(frame, 'motor', (0, .1, 0), (.105, .28), DARK, (pi/2, 0, 0))
    visual(frame, 'cap', (0, -.18, 0), (.074, .022), STEEL, (pi/2, 0, 0))
    visual(frame, 'axle', (0, -.194, 0), (.029, .01), ORANGE, (pi/2, 0, 0))
    rotor = model(world, 'e5_rotor', center, True)
    for i in range(7):
        a = tau*i/7
        visual(rotor, f'blade_{i}', (.252*sin(a), -.062, .252*cos(a)),
               (.132, .019, .335), ORANGE, (0, a, .33))
    bottom = .0105 - center[2]
    for side in [-1, 1]:
        x = side*.33
        visual(frame, f'foot_{side}', (x, 0, bottom+.022), (.085, .72, .044), DARK)
        visual(frame, f'leg_{side}', (x, 0, (bottom-.32)/2), (.056, .056, -bottom-.32), STEEL)
        visual(frame, f'mount_{side}', (x, -.04, -.33), (.044, .11), DARK, (pi/2, 0, 0))
        visual(frame, f'bolt_{side}', (x, -.102, -.33), (.019, .018), ORANGE, (pi/2, 0, 0))
    for i, z in enumerate([bottom+.15, -.54]):
        visual(frame, f'brace_{i}', (0, 0, z), (.66, .042, .044), DARK)


def crosswind(world, folder):
    board = next(n for n in world.findall('include') if n.findtext('uri') == 'model://task_pegboard')
    x, y, z = map(float, board.findtext('pose').split()[:3])
    fan(world, folder, (x, y+2.15, z))
    # Stand slightly to the right of the board to see into the outlet.
    world.find('gui/plugin/camera_pose').text = '-1.54 -2.76 2.27 0 0.218 0.65'
    add(add(world, 'wind'), 'linear_velocity', '0 0 0')
    plugin = add(world, 'plugin', filename='libCrosswind.so', name='w2::Crosswind')
    add(plugin, 'outlet_y', y+1.64)
    # Projection onto four rows ahead of the fixtures keeps the work surface readable.
    for row in range(4):
        for column in range(3):
            pos = (x-.34, y+1.44-column-(row % 2)*.46, z+(row-1.5)*.205)
            link = model(world, f'e5_flow_{row}_{column}', pos, True)
            visual(link, 'stream', (0, .014, 0), (.010, .258, .010), CYAN)
            for sign in [-1, 1]:
                visual(link, f'tip_{sign}', (0, -.082, sign*.023),
                       (.013, .092, .014), CYAN, (sign*.56, 0, 0))


if __name__ == '__main__':
    source, output = map(Path, sys.argv[1:3])
    tree = ET.parse(source / 'world.sdf')
    world = tree.find('world')
    if '--tool' in sys.argv:
        world.append(ET.parse(source / 'tool.sdf').find('model'))
    if '--e5' in sys.argv:
        crosswind(world, output.parent)
    tree.write(output, encoding='utf-8')
