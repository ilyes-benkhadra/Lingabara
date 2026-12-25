"""Récrit, seulement pour la voix, les mots que le moteur lit mal. Le texte affiché ne change jamais.

Le moteur devine les sons d'après l'orthographe et se trompe sur certains mots : « dos » lu à l'anglaise, « I live » lu comme dans
« live music », « höchstens » avec un « k »… Chaque règle a été vérifiée en regardant les sons que le moteur tire de la nouvelle écriture.
Une correction ajoutée ici suffit : voix.py refait tout seul les sons dont l'écriture lue a changé.
Essai : python3 tools/prononciation.py
"""
import re

def _case(old, new):
    return new[0].upper() + new[1:] if old[0].isupper() else new


# mot -> écriture lue par la voix ; la majuscule du début est gardée
WORDS = {
    'fr': {
        # lus à l'anglaise
        'dos': 'dau', 'pull': 'pulle', 'pulls': 'pulles', 'emprunts': 'empruns', 'camping': 'campinng', 'parking': 'parkinng',
        'parkings': 'parkinng', 'foot': 'foute', 'football': 'foutebole', 'maths': 'mate', 'rythme': 'ritme', 'rythmes': 'ritmes',
        'stress': 'stresse', 'tramways': 'tramoués', 'week-end': 'ouikènde', 'week-ends': 'ouikèndes', 'baby-sitter': 'bébi-siteur',
        'assieds-toi': 'assié-toi',
        # une consonne finale en trop ou en moins, un son pris pour un autre
        'amer': 'amère', 'amers': 'amères', 'cheville': 'chevi-ye', 'chevilles': 'chevi-ye', 'suspect': 'suspè', 'suspects': 'suspè',
        'tournevis': 'tournevisse', 'chips': 'chipse', 'tempérament': 'tampéramant', 'tempéraments': 'tampéramants',
        'polyvalent': 'polivalant', 'polyvalente': 'polivalante', 'prophétie': 'proféssie', 'prophéties': 'proféssies', 'senior': 'sénior',
        'seniors': 'séniors', 'supporter': 'supportère', 'supporters': 'supportères', 'xiv': 'quatorze',
        'allons-y': 'alons-zi', 'petits-fils': 'petits-fisse',
    },
    'de': {
        'sprichst': 'sprichßt', 'höchstens': 'höhchßtens', 'höchste': 'höhchßte', 'höchsten': 'höhchßten', 'orange': 'O-rangsche',
        'orangen': 'O-rangschen', 'orangensaft': 'O-rangschen-Saft', 'nachspeise': 'nachschpeise', 'nachspeisen': 'nachschpeisen',
        'partys': 'partis', 'wachsen': 'wackßen', 'aufwachsen': 'aufwackßen', 'aufgewachsen': 'aufgewackßen',
        'hinauswachsen': 'hinauswackßen', 'hinausgewachsen': 'hinausgewackßen', 'erwachsene': 'erwackßene', 'erwachsenen': 'erwackßenen',
        'erwachsener': 'erwackßener', 'fuchs': 'Fukks', 'wuchs': 'wuhks', 'cousin': 'Ku-säng', 'cousins': 'Ku-sängs',
        'enkelin': 'Enkelinn', 'bonbon': 'Bongbong', 'bonbons': 'Bongbongs', 'heiraten': 'heirahten', 'heiratet': 'heirahtet',
        'heiratest': 'heirahtest', 'geheiratet': 'geheirahtet', 'verheiratet': 'verheirahtet', 'garage': 'Ga-rahsche',
        'garagen': 'Ga-raschen', 'gymnasien': 'Gümm-nahsjen', 'journalist': 'Schurnalist', 'journalisten': 'Schurnalisten',
        'buffet': 'Büffé', 'buffets': 'Büffehs', 'serviette': 'Serwjette', 'servietten': 'Serwjetten', 'kostüm': 'Koß-tüm',
        'kostüme': 'Koß-tüme', 'websites': 'Webseits', 'website': 'Websseit', 'recyceln': 'ri-ßaikeln', 'serien': 'Sehrjen',
        'regisseur': 'Reschi-ßör', 'regisseure': 'Reschi-ßöre', 'niveaus': 'Nivohs', 'chefin': 'Scheffin', 'französin': 'Französinn',
        'tablet': 'Tebblet', 'tablets': 'Tebblets', 'kompromiss': 'Kommpromiss', 'kompromisse': 'Kommpromisse',
        'teamfähig': 'tiemfähig', 'team': 'Tiem', 'homeoffice': 'Hohm-Offis', 'live': 'laif', 'interview': 'Interwju',
        'joggen': 'dschoggen', 'app': 'Äpp', 'apps': 'Äpps', 'budget': 'Büdschee', 'budgets': 'Büdschees', 'container': 'Kontehner',
        'engagement': 'Angasche-mang', 'revanchieren': 'rewangschieren', 'revanchiere': 'rewangschiere', 'trainerin': 'Trehnerin',
        'dinosaurier': 'Dinosaurjer', 'abonnement': 'Abonne-mang', 'abonnements': 'Abonne-mangs', 'stadion': 'Stahdjon',
        'medaille': 'Me-dallje', 'medaillen': 'Me-dalljen', 'smartphone': 'Smartfohn', 'smartphones': 'Smartfons', 'pointe': 'Poängte',
        'pointen': 'Poängten', 'malheur': 'Ma-löhr', 'service': 'Sörwis', 't-shirt': 'Ti-Schört', 't-shirts': 'Ti-Schörts', 'usa': 'U-S-A',
        'job': 'Dschopp', 'jobs': 'Dschopps', 'foul': 'Faul', 'online': 'onnlein', 'offline': 'offlein', 'e-mail': 'Iemehl',
        'e-mails': 'Iemehls', 'baby': 'Behbi', 'babys': 'Behbis', 'babysitter': 'Behbisitter', 'science-fiction': 'Saienss-Fikschen',
        'überraschungsparty': 'Überraschungsparti', 'patchworkfamilie': 'Pättschwörkfamilie', 'patchworkfamilien': 'Pättschwörkfamilien',
        'überstunde': 'Ühber-Stunde', 'überstunden': 'Ühber-Stunden', 'übersee': 'Ühbersee', 'unterlagen': 'Unnter-Lagen',
        # mots composés que le moteur coupe au mauvais endroit
        'wohngemeinschaft': 'Wohn-Gemeinschaft', 'kleingeld': 'Klein-Geld', 'stellenangebot': 'Stellen-Angebot',
        'stellenangebote': 'Stellen-Angebote', 'posteingang': 'Post-Eingang', 'posteingänge': 'Post-Eingänge', 'stadtplan': 'Stadt-Plan',
        'großstadt': 'Groß-Stadt', 'arabischkurs': 'Arabisch-Kurs', 'theaterkurs': 'Theater-Kurs', 'tanzkurs': 'Tanz-Kurs',
        'kontoauszug': 'Konto-Auszug', 'kontoauszüge': 'Konto-Auszüge', 'geldmangel': 'Geld-Mangel', 'geschirrspüler': 'Geschirr-Spüler',
        'bewusstlos': 'bewusst-los', 'meeresspiegel': 'Meeres-Spiegel', 'hitzewelle': 'Hitze-Welle', 'hitzewellen': 'Hitze-Wellen',
        'eisbär': 'Eis-Bär', 'fragebogen': 'Frage-Bogen', 'lebensstil': 'Lebens-Stil', 'lebensstile': 'Lebens-Stile',
        'bürgersteig': 'Bürger-Steig', 'bürgersteige': 'Bürger-Steige', 'altmodisch': 'alt-modisch',
    },
    'it': {'capita': 'càpita', 'persuadere': 'persuadére', 'svitano': 'svìtano'},
    'en': {'live': 'liv', 'trousers': 'trouwzers', 'scissors': 'sizzers', 'ms': 'mizz', 'protagonist': 'protaggonist',
           'protagonists': 'protaggonists'},
}

# des passages où le même mot se lit de deux façons : (ce qu'on cherche, ce que la voix lit)
SILENT = {'lait': 'lai', 'pont': 'pon', 'front': 'fron', 'cours': 'cour', 'parcours': 'parcour', 'discours': 'discour', 'secours': 'secour',
          'mois': 'moi', 'repas': 'repa', 'matelas': 'matela', 'pays': 'péi', 'nez': 'né', 'bains': 'bain', 'londres': 'londre'}
SILENT_BEFORE_VERB = {'attend': 'attan', 'plaît': 'plai', 'là-bas': 'là-ba', 'clés': 'clé', 'jeunes': 'jeune', 'touches': 'touche',
                      'habitants': 'habitant', 'abeilles': 'abeille', 'mariés': 'marié', 'viens': 'vien'}
PASSAGES = {
    'fr': [
        # pas de liaison entre un nom au singulier et la suite : « le lait | est bon »
        (r'\b(%s)(?= [aeiouyâàéèêîôûœh])' % '|'.join(SILENT), lambda m: _case(m[1], SILENT[m[1].lower()])),
        (r'\b(%s)(?= (?:est|il y a|et ceux)\b)' % '|'.join(SILENT_BEFORE_VERB), lambda m: _case(m[1], SILENT_BEFORE_VERB[m[1].lower()])),
        (r'\b([Ll]a|les|trois|milliers de) vis\b', r'\1 visse'),
        (r'\bfils(?= et\b)', 'fisse'), (r"\bqu'hier\b", "qu'ière"), (r"\b[Jj]'crois\b", 'jcrois'), (r'\bà jeun\b', 'à jhun'),
        (r'\b(pour )?les os\b', r'\1les ô'),
        # « plus » : on entend le « s » quand il veut dire davantage
        (r'\b([Dd]ormir|travailler|recyclons|euros de|heure de|une de|et, de) plus\b', r'\1 plusse'), (r'^de plus$', 'de plusse'),
        (r"\b([Cc]'est|écoute|J'ai|gagne|apprend) plus (?=qu)", r'\1 plusse '),
    ],
    'en': [
        (r'^close$', 'cloze'),
        (r'\b[Cc]lose(?= (?:the|that|this|your|my|it|them)\b)', 'cloze'), (r'\bhad to close\b', 'had to cloze'),
        (r"(?<!It's )(?<!it's )(?<!can be )\bused to\b", 'yoost to'), (r"\b([Dd]id (?:you|she|he|they)|[Dd]idn't) use to\b", r'\1 yooce to'),
        (r'\bread(?= (?:your (?:comment|email)|my messages|an interesting))', 'red'), (r'\band read it\b', 'and red it'),
        (r'\b([Ss]he) read(?= the letter)', r'\1 red'), (r'^graduate$', 'gradjuate'), (r'^bow$', 'bough'), (r'^insult$', 'in-sult'),
        (r'^protest$', 'pretest'),
    ],
}
KEEP_LIVES = re.compile(r"\b(?:our|their|your|many|three|save|saved|nine|people's) lives\b")


VOWELS = '\u064b-\u0650'  # tanwin et voyelles brèves


def _arabic(text):
    """L'arabe vocalisé est exact mais le moteur l'attend dans un autre ordre et bute sur quelques lettres muettes."""
    text = re.sub(f'([{VOWELS}])\u0651', '\u0651\\1', text)  # chedda avant la voyelle : sinon la voyelle est sautée
    text = re.sub(r'\u0629(?=[^\w\u064b-\u0652]|$)', '', text)  # ة en pause : « a », pas « at »
    text = re.sub(r'\u0643(?=[^\w\u064b-\u0652]|$)', '\u0643\u0652', text)  # ك final sans voyelle : pas « ka »
    for a, b in (('\u064c', '\u064f'), ('\u064d', '\u0650'), ('\u064b\u0627?', '\u064e')):  # كٌ : « koun », pas « kaoun »
        text = re.sub('\u0643' + a, '\u0643' + b + '\u0646\u0652', text)
    text = re.sub(r'\u064b\u0649|(?<=\u0623)\u064b', '\u064e\u0646\u0652', text)  # مُسْتَشْفًى et خَطَأً : « an »
    text = re.sub(r'(\u0648[\u064f\u0652]?)\u0627(?=[^\w\u064b-\u0652]|$)', r'\1', text)  # alif muet de ـوا
    text = re.sub(f'(^|[^\\w{VOWELS}\u0651\u0652])((?:[\u0648\u0641]\u064e)?(?:\u0628\u0650|\u0643\u064e)|[\u0648\u0641]\u064e)\u0627\u0644'
                  f'(?:\u0652|(?=\\w\u0651))', _article, text)  # بِالْ : l'alif ne se dit pas
    text = re.sub(r'\u0628\u0650\u0627\u0644\u0650\u0627(?=\w)', '\u0628\u0650\u0644\u0650', text)  # بِالِا : « bili »
    text = re.sub(r'\u0644\u0650\u0644\u0650\u0627(?=\w)', '\u0644\u0650\u0644\u0650', text)  # لِلِا : « lili »
    text = re.sub(r'\u0627\u0644\u0650\u0627(?=\w)', '\u0627\u064e\u0644\u0650', text)  # الِا : « ali »
    text = re.sub(f'(^|[^\\w{VOWELS}\u0651\u0652])([\u0648\u0641\u0628\u0644\u0643][\u064e\u0650])\u0627(?=[^\\W\u0621\u0644]\u0652|\u062a\u0651)', r'\1\2', text)  # بِاسْمِ
    # au début, alif d'appui sans voyelle écrite : « i »
    return re.sub(r'(^|[.!?؟،:]\s+)\u0627(?=(?!\u0644)\w[\u0651\u0652])', '\\1\u0625\u0650', text)


def _article(m):
    return m[1] + m[2] + ('\u0644\u0652' if m[0].endswith('\u0652') else '')


def spell(lang, text):
    """Ce que la voix doit lire à la place de `text`."""
    if lang == 'ar':
        return _arabic(text)
    for a, b in PASSAGES.get(lang, []):
        text = re.sub(a, b, text, flags=re.I if callable(b) else 0)
    words = WORDS.get(lang)
    if words:
        text = re.sub(r"[^\W\d_]+(?:-[^\W\d_]+)*", lambda m: _case(m[0], words[m[0].lower()]) if m[0].lower() in words else m[0], text)
    if lang == 'en' and not KEEP_LIVES.search(text):
        text = re.sub(r'\blives\b', 'livs', text)
    return text


if __name__ == '__main__':
    for lang, text, want in [
        ('fr', 'Le lait est bon pour les os.', 'Le lai est bon pour les ô.'), ('fr', "J'ai mal au dos.", "J'ai mal au dau."),
        ('fr', 'Ton pull est chaud.', 'Ton pulle est chaud.'), ('fr', "L'homme qu'elle attend est là.", "L'homme qu'elle attan est là."),
        ('fr', 'La vis ? Donne-la-moi !', 'La visse ? Donne-la-moi !'), ('fr', 'Vis comme si', 'Vis comme si'), ('fr', 'de plus', 'de plusse'),
        ('fr', 'Je ne fume plus.', 'Je ne fume plus.'), ('fr', 'Allons-y !', 'Alons-zi !'), ('fr', 'Le mois est long.', 'Le moi est long.'),
        ('fr', 'le mois', 'le mois'), ('en', 'He lives in Madrid.', 'He livs in Madrid.'), ('en', 'It is changing our lives.', 'It is changing our lives.'),
        ('en', 'We used to live here.', 'We yoost to liv here.'), ('en', "It's used to measure.", "It's used to measure."),
        ('en', "Did you use to play?", 'Did you yooce to play?'), ('en', 'Close the door.', 'cloze the door.'), ('en', 'close-knit', 'close-knit'),
        ('de', 'die Orange', 'die O-rangsche'), ('it', 'capita a tutti', 'càpita a tutti'), ('es', 'el pull', 'el pull'),
        ('ar', 'مُعَل\u0650\u0651م', 'مُعَل\u0651\u0650م'), ('ar', 'سَارَة', 'سَارَ'), ('ar', 'سَنَةٌ', 'سَنَةٌ'), ('ar', 'السَّمَك', 'الس\u0651\u064eمَكْ'),
        ('ar', 'وَصَلُوا مَعَهَا.', 'وَصَلُو مَعَهَا.'), ('ar', 'أَهْلًا وَسَهْلًا', 'أَهْلًا وَسَهْلًا'), ('ar', 'بِالْقَلَمِ', 'بِلْقَلَمِ'),
        ('ar', 'ابْنِي', 'إِبْنِي'), ('ar', 'الْبَيْتُ', 'الْبَيْتُ'), ('ar', 'مَلِكٌ', 'مَلِكُنْ'),
    ]:
        assert spell(lang, text) == want, f'{spell(lang, text)!r} au lieu de {want!r}'
    print('prononciation : bon')
