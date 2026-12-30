"""Écrit en toutes lettres les nombres que les voix anglaise et allemande lisent mal : années, heures, dates.

Le texte affiché ne change pas : seule la voix reçoit cette version.
Essai : python3 tools/nombres.py
"""
import re

EN_1 = ('zero one two three four five six seven eight nine ten eleven twelve thirteen fourteen fifteen sixteen '
        'seventeen eighteen nineteen').split()
EN_10 = 'zero ten twenty thirty forty fifty sixty seventy eighty ninety'.split()
EN_ORD = {'one': 'first', 'two': 'second', 'three': 'third', 'five': 'fifth', 'eight': 'eighth', 'nine': 'ninth', 'twelve': 'twelfth'}
EN_MONTHS = 'January|February|March|April|May|June|July|August|September|October|November|December'
DE_1 = ('null eins zwei drei vier fünf sechs sieben acht neun zehn elf zwölf dreizehn vierzehn fünfzehn sechzehn '
        'siebzehn achtzehn neunzehn').split()
DE_10 = 'null zehn zwanzig dreißig vierzig fünfzig sechzig siebzig achtzig neunzig'.split()
DE_MONTHS = 'Januar|Februar|März|April|Mai|Juni|Juli|August|September|Oktober|November|Dezember'


def en(n):
    """Nombre anglais de 0 à 99."""
    return EN_1[n] if n < 20 else EN_10[n // 10] + (f'-{EN_1[n % 10]}' if n % 10 else '')


def en_ordinal(n):
    head, dash, last = en(n).rpartition('-')
    return head + dash + (EN_ORD.get(last) or (last[:-1] + 'ieth' if last.endswith('y') else last + 'th'))


def en_year(n):
    a, b = divmod(n, 100)
    if 2000 <= n < 2010:
        return 'two thousand' + (f' and {en(b)}' if b else '')
    return f'{en(a)} hundred' if not b else f'{en(a)} oh {en(b)}' if b < 10 else f'{en(a)} {en(b)}'


def en_text(s):
    s = re.sub(r'\b(\d{3})0s\b', lambda m: re.sub('y$', 'ies', en_year(int(m[1] + '0'))), s)
    s = re.sub(rf'\b(\d{{1,2}}) (?={EN_MONTHS})', lambda m: f'the {en_ordinal(int(m[1]))} of ', s)
    s = re.sub(r'\b(\d{1,2})(?:st|nd|rd|th)\b', lambda m: en_ordinal(int(m[1])), s)
    s = re.sub(r'\b1\.(\d\d)\b(?!\d)', lambda m: f'one metre {en(int(m[1]))}', s)  # une taille
    s = re.sub(r'\b(\d{1,2})\.([0-5]\d)\b', lambda m: f'{en(int(m[1]))} {en(int(m[2]))}', s)  # une heure
    s = re.sub(r'\b(\d{1,2}) ([ap])\.m\.', lambda m: f'{en(int(m[1]))} {m[2].upper()}M', s)
    return re.sub(r'\b(1[1-9]\d\d|20\d\d)\b', lambda m: en_year(int(m[1])), s)


def de(n):
    """Nombre allemand de 0 à 99, tel qu'il s'écrit au bout d'un nombre plus grand."""
    if n < 20:
        return DE_1[n]
    one = n % 10
    return (('ein' if one == 1 else DE_1[one]) + 'und' if one else '') + DE_10[n // 10]


def de_ordinal(n):
    """« am ersten », « im zwölften » : toujours après une préposition et le datif dans le cours."""
    return {1: 'ersten', 3: 'dritten', 7: 'siebten', 8: 'achten'}.get(n) or de(n) + ('ten' if n < 20 else 'sten')


def de_text(s):
    s = re.sub(rf'\b(\d{{1,2}})\. (?={DE_MONTHS}|Jahrhundert)', lambda m: de_ordinal(int(m[1])) + ' ', s)
    return re.sub(r'\b(1[1-9])(\d\d)\b', lambda m: f'{DE_1[int(m[1])]}hundert{de(int(m[2])) if int(m[2]) else ""}', s)


def spoken(lang, s):
    s = re.sub(r'(?<=\S)\s*\([^)]*\)', '', s)  # une précision entre parenthèses se lit à l'écran, pas à voix haute : « l'enjeu (masculin) », « s'indigner (de) »
    return {'en': en_text, 'de': de_text}.get(lang, lambda x: x)(s)


if __name__ == '__main__':
    for lang, text, want in [
        ('en', 'The train leaves at 9.15.', 'The train leaves at nine fifteen.'),
        ('en', 'It was built in 1300.', 'It was built in thirteen hundred.'),
        ('en', 'It was published in 1950.', 'It was published in nineteen fifty.'),
        ('en', 'It opened in 1905 and closed in 2003.', 'It opened in nineteen oh five and closed in two thousand and three.'),
        ('en', "He's a teacher since 2018.", "He's a teacher since twenty eighteen."),
        ('en', 'The 1920s and the 1950s.', 'The nineteen twenties and the nineteen fifties.'),
        ('en', 'She was born on 4 July 1776.', 'She was born on the fourth of July seventeen seventy-six.'),
        ('en', 'By 31 March, or on 12 June.', 'By the thirty-first of March, or on the twelfth of June.'),
        ('en', 'In the 12th century.', 'In the twelfth century.'),
        ('en', "He's 1.80.", "He's one metre eighty."),
        ('en', 'From 8 a.m. to noon.', 'From eight AM to noon.'),
        ('en', 'Water boils at 100 degrees.', 'Water boils at 100 degrees.'),
        ('de', 'Ich bin 1998 geboren.', 'Ich bin neunzehnhundertachtundneunzig geboren.'),
        ('de', 'Im Jahr 1905 und 1800.', 'Im Jahr neunzehnhundertfünf und achtzehnhundert.'),
        ('de', 'Im 12. Jahrhundert, zum 31. Dezember.', 'Im zwölften Jahrhundert, zum einunddreißigsten Dezember.'),
        ('de', 'Sie ist 2010 gekommen.', 'Sie ist 2010 gekommen.'),
        ('es', 'En 1969.', 'En 1969.'),
        ('fr', "l'enjeu (masculin)", "l'enjeu"),
        ('en', 'splash out (on)', 'splash out'),
    ]:
        assert spoken(lang, text) == want, f'{spoken(lang, text)!r} au lieu de {want!r}'
    print('nombres : bon')
