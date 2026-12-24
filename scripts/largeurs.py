"""Mesure les lettres des polices de l'app et écrit src/ui/largeurs.ts, qui sert à ne couper aucun mot dans les tableaux et les grands titres.
`pip install fonttools`, puis `python3 scripts/largeurs.py`. À relancer si une police change.
"""
from pathlib import Path

from fontTools.ttLib import TTFont

LATIN = Path('node_modules/@expo-google-fonts/atkinson-hyperlegible-next')
LATIN = [LATIN / '400Regular/AtkinsonHyperlegibleNext_400Regular.ttf', LATIN / '700Bold/AtkinsonHyperlegibleNext_700Bold.ttf']
TITLE = Path('node_modules/@expo-google-fonts/gabarito')
TITLE = [TITLE / '600SemiBold/Gabarito_600SemiBold.ttf', TITLE / '700Bold/Gabarito_700Bold.ttf']
ARABIC = [Path('assets/fonts/LingabaraNaskh_500Medium.ttf'), Path('assets/fonts/LingabaraNaskh_700Bold.ttf')]
CHARS = [chr(c) for c in (*range(0x21, 0x7F), *range(0xA1, 0x180), *range(0x2010, 0x2027), 0x20AC, 0x2192)]
LETTERS = [chr(c) for c in range(0x60C, 0x66E) if not 0x64B <= c <= 0x652]


def widest(fonts, chars):
    """Largeur de chaque lettre, en millièmes de la taille du texte : la plus grande des deux graisses."""
    out = {}
    for path in fonts:
        font = TTFont(path)
        cmap, em = font.getBestCmap(), font['head'].unitsPerEm
        for c in chars:
            if ord(c) in cmap:
                out[c] = max(out.get(c, 0), round(font['hmtx'][cmap[ord(c)]][0] * 1000 / em))
    return out


def by_width(widths):
    """{ largeur: lettres } : bien plus court à écrire qu'une ligne par lettre."""
    groups = {}
    for c, w in sorted(widths.items()):
        groups.setdefault(w, []).append(c)
    return '\n'.join(f'  [{w}, {"".join(cs)!r}],' if "'" not in cs else f'  [{w}, "{"".join(cs)}"],' for w, cs in sorted(groups.items()))


Path('src/ui/largeurs.ts').write_text(f'''// Fichier généré par scripts/largeurs.py. Ne pas modifier à la main.
/** Largeur des lettres, en millièmes de la taille du texte : [largeur, lettres]. Les lettres arabes sont mesurées seules, leur forme la plus large. */
export const WIDTHS: [number, string][] = [
{by_width({**widest(LATIN, CHARS), **widest(ARABIC, LETTERS)})}
];
/** La même chose pour la police des titres. */
export const TITLE_WIDTHS: [number, string][] = [
{by_width(widest(TITLE, CHARS))}
];
''')
