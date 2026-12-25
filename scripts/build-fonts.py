"""Builds the app's three font files: Bricolage Grotesque (Latin, digits) merged with a
subset of Noto Sans SC (Chinese), one file per weight, each its own family name.

  python3 build-fonts.py <bricolage package dir> <noto sans sc package dir> <app root> <out dir>

Chinese covers GB2312 level 1 (3,755 everyday characters), the fish-radical block and every
character found in src/. Anything else falls back to the phone's own font.
"""
import os, re, sys
from fontTools import subset
from fontTools.merge import Merger
from fontTools.ttLib import TTFont

BRIC, NOTO, APP, OUT = sys.argv[1:5]
WEIGHTS = {  # name: (Bricolage file, Noto Sans SC file)
    'Medium': ('500Medium/BricolageGrotesque_500Medium.ttf', '500Medium/NotoSansSC_500Medium.ttf'),
    'Bold': ('700Bold/BricolageGrotesque_700Bold.ttf', '700Bold/NotoSansSC_700Bold.ttf'),
    'Black': ('800ExtraBold/BricolageGrotesque_800ExtraBold.ttf', '900Black/NotoSansSC_900Black.ttf'),
}

def wanted():
    chars = set()
    for hi in range(0xB0, 0xD8):  # GB2312 level 1
        for lo in range(0xA1, 0xFF):
            try:
                chars.add(ord(bytes([hi, lo]).decode('gb2312')))
            except UnicodeDecodeError:
                pass
    chars.update(range(0x9C7C, 0x9CE3))  # fish radical, simplified
    for lo, hi in [(0xA0, 0x17F), (0x2000, 0x206F), (0x2100, 0x218F), (0x2190, 0x21FF), (0x2200, 0x22FF),
                   (0x2460, 0x24FF), (0x25A0, 0x25FF), (0x2600, 0x26FF), (0x3000, 0x303F), (0xFF00, 0xFFEF)]:
        chars.update(range(lo, hi + 1))
    for root, _, files in os.walk(os.path.join(APP, 'src')):
        for name in files:
            if name.endswith(('.ts', '.tsx', '.json')):
                with open(os.path.join(root, name), encoding='utf-8') as f:
                    chars.update(ord(c) for c in f.read() if ord(c) > 0x7F)
    return chars

def build(weight, bric_file, noto_file):
    latin = TTFont(os.path.join(BRIC, bric_file))
    have = set(latin.getBestCmap())
    cjk = TTFont(os.path.join(NOTO, noto_file))
    opts = subset.Options(layout_features=[], hinting=False, notdef_outline=True, glyph_names=False,
                          drop_tables=['GSUB', 'GPOS', 'GDEF', 'BASE', 'STAT', 'vhea', 'vmtx', 'gasp', 'prep'],
                          name_IDs=[0], legacy_cmap=False)
    sub = subset.Subsetter(opts)
    sub.populate(unicodes=wanted() - have)
    sub.subset(cjk)
    for tag in ('STAT', 'gasp', 'prep'):
        if tag in latin:
            del latin[tag]
    tmp = [os.path.join(OUT, f'.{weight}-{i}.ttf') for i in (0, 1)]
    latin.save(tmp[0]); cjk.save(tmp[1])
    font = Merger().merge(tmp)
    for p in tmp:
        os.remove(p)

    # One line box for both scripts: Latin capitals and Chinese sit near its middle.
    hhea, os2 = font['hhea'], font['OS/2']
    hhea.ascent, hhea.descent, hhea.lineGap = 1040, -320, 0
    os2.sTypoAscender, os2.sTypoDescender, os2.sTypoLineGap = 1040, -320, 0
    os2.usWinAscent, os2.usWinDescent = 1160, 400
    os2.fsSelection |= 1 << 7  # use typo metrics
    # Each weight is its own regular family, so no platform fakes a bold on top of it.
    os2.usWeightClass = 400
    os2.fsSelection = (os2.fsSelection & ~0b100001) | 0b1000000
    font['head'].macStyle = 0
    family, ps = f'BaitBox {weight}', f'BaitBox-{weight}'
    name = font['name']
    name.names = [n for n in name.names if n.nameID in (0, 13, 14)]
    for nid, text in [(1, family), (2, 'Regular'), (3, ps), (4, family), (5, 'Version 1.0'), (6, ps)]:
        name.setName(text, nid, 3, 1, 0x409)
        name.setName(text, nid, 1, 0, 0)
    path = os.path.join(OUT, f'{ps}.ttf')
    font.save(path)
    print(path, os.path.getsize(path), 'bytes', len(font.getBestCmap()), 'characters')

os.makedirs(OUT, exist_ok=True)
for weight, files in WEIGHTS.items():
    build(weight, *files)
