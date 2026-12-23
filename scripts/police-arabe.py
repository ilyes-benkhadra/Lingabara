"""Fabrique les deux polices des textes arabes (assets/fonts) à partir de Noto Naskh Arabic. `pip install fonttools`.

Noto réserve beaucoup de place sous la ligne. Sur iPhone, une ligne de français qui contient de l'arabe remontait donc
par rapport aux autres. On retire la même hauteur en haut et en bas : à la taille où l'arabe est mêlé au français
(1,38 fois, voir src/ui/Text.tsx), il descend alors autant que la police des textes. Les lettres ne changent pas.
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
    # Un nom à elle : iPhone n'accepte pas deux polices du même nom.
    names = {1: 'Lingabara Naskh', 2: weight, 3: f'LingabaraNaskh-{weight}', 4: f'Lingabara Naskh {weight}', 6: f'LingabaraNaskh-{weight}', 16: 'Lingabara Naskh', 17: weight}
    for record in list(font['name'].names):
        if record.nameID in names:
            font['name'].setName(names[record.nameID], record.nameID, record.platformID, record.platEncID, record.langID)
    out = Path('assets/fonts') / f'LingabaraNaskh_{style}.ttf'
    font.save(out)
    print(out, 'ascendante', hhea.ascent, 'descendante', hhea.descent)
