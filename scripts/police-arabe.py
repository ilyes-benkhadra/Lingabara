"""Makes the two fonts for Arabic text (assets/fonts) from Noto Naskh Arabic. `pip install fonttools`.

Noto reserves a lot of room below the line. On iPhone, a line of French containing Arabic therefore sat higher
than the others. We remove the same height at the top and at the bottom: at the size where Arabic is mixed with French
(1.38 times, see src/ui/Text.tsx), it then goes down as far as the text font. The letters do not change.
"""
from pathlib import Path

from fontTools.ttLib import TTFont

SOURCE = Path('node_modules/@expo-google-fonts/noto-naskh-arabic')
BODY = Path('node_modules/@expo-google-fonts/atkinson-hyperlegible-next/400Regular/AtkinsonHyperlegibleNext_400Regular.ttf')
RATIO = 1.38

body = TTFont(BODY)
below = -body['hhea'].descent / body['head'].unitsPerEm / RATIO

for style, weight in (('500Medium', 'Medium'), ('700Bold', 'Bold')):
    font = TTFont(SOURCE / style / f'NotoNaskhArabic_{style}.ttf')
    hhea, os2 = font['hhea'], font['OS/2']
    cut = -hhea.descent - round(below * font['head'].unitsPerEm)
    hhea.ascent -= cut
    hhea.descent += cut
    os2.sTypoAscender, os2.sTypoDescender = hhea.ascent, hhea.descent
    # A name of its own: iPhone does not accept two fonts with the same name.
    names = {1: 'Lingabara Naskh', 2: weight, 3: f'LingabaraNaskh-{weight}', 4: f'Lingabara Naskh {weight}', 6: f'LingabaraNaskh-{weight}', 16: 'Lingabara Naskh', 17: weight}
    for record in list(font['name'].names):
        if record.nameID in names:
            font['name'].setName(names[record.nameID], record.nameID, record.platformID, record.platEncID, record.langID)
    out = Path('assets/fonts') / f'LingabaraNaskh_{style}.ttf'
    font.save(out)
    print(out, 'ascendante', hhea.ascent, 'descendante', hhea.descent)
