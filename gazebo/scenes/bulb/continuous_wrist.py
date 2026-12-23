"""Make a simulation copy with continuous rotation on F only."""
import argparse
from xml.etree import ElementTree as ET

def continuous(tree):
    j=tree.find(".//joint[@name='F']")
    j.set('type','continuous')
    for tag in ['lower','upper']:j.find('limit').attrib.pop(tag,None)

if __name__ == '__main__':
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument('source')
    parser.add_argument('output')
    args = parser.parse_args()
    tree = ET.parse(args.source)
    joint = tree.find("./joint[@name='F']")
    if joint is None or joint.get('type') not in ('continuous','revolute') or joint.find('limit') is None:
        parser.error('Expected a revolute or continuous F joint with a limit element')
    continuous(tree)
    with open(args.output, 'xb') as f:
        tree.write(f, encoding='utf-8', xml_declaration=True)
