"""Donne à la voix arabe les sons exacts d'un texte vocalisé, au lieu de la laisser les deviner.

Le moteur devine mal l'arabe : « السِّلْك » sortait « assalk », « هَذَا » avec un « a » court. Ici chaque lettre et chaque signe écrit
devient un son : chadda (consonne tenue), voyelles longues, article, lettres emphatiques. Les symboles sont ceux que les voix Piper arabes
ont appris (alphabet phonétique d'espeak, un point après la voyelle d'une emphatique).
Essai : python3 tools/phonemes_ar.py
"""
import re

FATHA, DAMMA, KASRA, SHADDA, SUKUN, DAGGER = '\u064e', '\u064f', '\u0650', '\u0651', '\u0652', '\u0670'
TANWIN = {'\u064b': 'a', '\u064c': 'u', '\u064d': 'i'}
SHORT = {FATHA: 'a', DAMMA: 'u', KASRA: 'i'}
SIGNS = set(SHORT) | set(TANWIN) | {SHADDA, SUKUN, DAGGER}
LETTERS = {
    'ء': 'ʔ', 'أ': 'ʔ', 'إ': 'ʔ', 'ؤ': 'ʔ', 'ئ': 'ʔ', 'ب': 'b', 'ت': 't', 'ث': 'θ', 'ج': 'dʒ', 'ح': 'ħ', 'خ': 'χ', 'د': 'd', 'ذ': 'ð',
    'ر': 'r', 'ز': 'z', 'س': 's', 'ش': 'ʃ', 'ص': 's̪', 'ض': 'dˤ', 'ط': 't̪', 'ظ': 'ðˤ', 'ع': 'ʕ', 'غ': 'ɣ', 'ف': 'f', 'ق': 'q', 'ك': 'k',
    'ل': 'l', 'م': 'm', 'ن': 'n', 'ه': 'h', 'و': 'w', 'ي': 'j', 'ة': 't',
}
EMPHATIC = {'s̪', 'dˤ', 't̪', 'ðˤ'}
# Mots dont l'écriture courante cache une voyelle longue. On les récrit avec elle ; un préfixe (و, ف, ب, ل, ك) peut précéder.
HIDDEN = [(re.compile(a), b) for a, b in [
    (r'هَذَا(?![\u0600-\u065f])', 'هَاذَا'), (r'هَذِهِ', 'هَاذِهِ'), (r'هَذَيْنِ', 'هَاذَيْنِ'), (r'هَذَانِ', 'هَاذَانِ'), (r'هَؤُلَاءِ', 'هَاؤُلَاءِ'), (r'هَكَذَا', 'هَاكَذَا'),
    (r'ذَلِكَ', 'ذَالِكَ'), (r'أُولَئِكَ', 'أُلَائِكَ'), (r'لَكِنَّ', 'لَاكِنَّ'), (r'لَكِنْ', 'لَاكِنْ'), (r'إِلَه(?!\u0652)', 'إِلَاه'), (r'الرَّحْمَن(?!\u064e?ا)', 'الرَّحْمَان'),
    (r'لَّه(?=[\u064e\u064f\u0650\u0652]?(?:[^\w\u064b-\u0652]|$))', 'لَّاه'),
]]


def _letters(word):
    """« سِّ » -> ('س', chadda, voyelle). L'ordre des signes dans le fichier ne compte pas."""
    out = []
    for c in word:
        if c in SIGNS:
            if out:
                if c == SHADDA:
                    out[-1][1] = True
                else:
                    out[-1][2] += c
        elif c == 'آ':
            out += [['أ', False, FATHA], ['ا', False, '']]
        elif c in LETTERS or c in 'اىٱ':
            out.append([c, False, ''])
    return out


def _word(word, before, last, definite):
    """Les sons d'un mot. before : dernier son du mot d'avant (None en début de phrase). last : dernier mot avant une pause.
    definite : nom avec article ; devant une pause, il perd sa dernière voyelle (« إِلَى السُّوقِ. » finit par « souq »), comme le cours l'explique."""
    ls, out = _letters(word), []
    vowel_before = bool(before) and before[-1] in 'aiuː'
    i = 0

    def short(v):
        out.append(v)

    if ls and ls[0][0] in 'اٱ':
        sign = ls[0][2]
        article = len(ls) > 2 and ls[1][0] == 'ل' and not ls[1][1] and (ls[2][1] or ls[1][2] in (SUKUN, KASRA, ''))
        if before is None:
            out += ['ʔ', SHORT.get(sign[:1], 'a' if article or ls[1:2] and ls[1][0] == 'ل' and ls[1][1] else 'i')]
        elif not vowel_before:
            out += [SHORT.get(sign[:1], 'a' if article else 'i')]
        i = 1
        if article and ls[2][1] and ls[1][2] in (SUKUN, ''):  # lettre solaire : le « l » ne se dit pas
            i = 2
    n = len(ls)
    while i < n:
        c, double, sign = ls[i]
        end = i == n - 1
        nxt = ls[i + 1] if not end else None
        prev = out[-1] if out else ''
        if c in 'اى' and not (c == 'ى' and sign):
            if prev == 'a':
                out[-1] = 'aː'
            i += 1
            continue
        if c == 'و' and not sign and not double and prev == 'u':
            out[-1] = 'uː'
            i += 1
            if i == n - 1 and ls[i][0] == 'ا' and not ls[i][2]:  # alif muet de ـوا
                i += 1
            continue
        if c == 'ي' and not sign and not double and prev == 'i':
            out[-1] = 'iː'
            i += 1
            continue
        if c == 'ة' and (not sign or last and end):
            i += 1
            continue
        # بِالْبَيْتِ, وَالسُّوق, لِلسُّوق : l'article après un mot d'une lettre
        s = LETTERS['ي' if c == 'ى' else c]
        if s in ('w', 'j') and not double and sign in ('', SUKUN) and prev == 'a':
            out.append('u' if s == 'w' else 'i')  # diphtongues « au », « ai », comme la voix les a apprises
            i += 1
            continue
        out += [s, s] if double else [s]
        v = next((x for x in sign if x in SHORT), None)
        t = next((x for x in sign if x in TANWIN), None)
        if DAGGER in sign:
            out.append('aː')
        elif v and not (last and end and definite):
            short(SHORT[v])
        elif t:
            if last and end and TANWIN[t] != 'a':
                pass
            elif last and (end or nxt[0] in 'اى') and TANWIN[t] == 'a':
                out += ['a', 'n'] if not (nxt and nxt[0] == 'ى') else ['aː']
            else:
                out += [TANWIN[t], 'n']
            if nxt and nxt[0] in 'اى' and i + 2 == n:
                i += 1
        i += 1
    return out


PAUSE = re.compile(r'[.!?؟،,؛;:…«»"()]')


def sounds(text, pause=True):
    """Liste de mots, chaque mot étant une liste de sons ; ',' et '.' marquent les pauses."""
    text = text.replace('ـ', '')
    for a, b in HIDDEN:
        text = a.sub(b, text)
    # l'alif de l'article, ou d'un mot comme اسْم, ne se dit pas après un préfixe d'une lettre
    text = re.sub('(?<![\\w\u064b-\u0652])((?:[وف]َ)?[وفبلك][\u064e\u0650])ا(?=ل[\u0652\u0650]|ل\\w\u0651|ل\\w[\u064b-\u0650]\u0651|[سبمثن]\u0652|ت\u0651|ت[\u064e-\u0650]\u0651)', '\\1ٱ', text)
    parts = re.findall('[\\w\u064b-\u0652\u0670ٱ]+|[.!?؟،,؛;:…]', text)
    out, before = [], None
    for k, p in enumerate(parts):
        if PAUSE.match(p):
            out.append([',' if p in '،,؛;:' else '.'])
            before = None
            continue
        last = pause and (k + 1 == len(parts) or bool(PAUSE.match(parts[k + 1])))
        q = _prefix(p)
        w = _word(q, before, last, definite='ٱ' in p or bool(re.match('(?:[وف]َ)?(?:ال[\u0652\u0650]?\\w|لِل)', p)))
        if not w:
            continue
        # « fī l-bayt » : la voyelle longue s'abrège devant l'article
        if before and before.endswith('ː') and out and len(w) > 1 and w[0][0] not in 'aiuʔ' and w[1][0] not in 'aiu':
            out[-1][-1] = out[-1][-1][0]
        out.append(w)
        before = w[-1]
    return out


def _prefix(word):
    """بِٱلْبَيْتِ -> بِلْبَيْتِ ; وَٱلسُّوق -> وَسُّوق (le « l » se fond dans la lettre solaire)."""
    word = re.sub('ٱل\u0652?(?=\\w[\u064b-\u0650]?\u0651)', '', word)
    # لِلسُّوقِ : même chose sans alif écrit
    word = re.sub('(?<=^ل\u0650)ل\u0652?(?=[تثدذرزسشصضطظلن][\u064b-\u0650]?\u0651)', '', word)
    return word[0] + word[1:].replace('ٱ', '') if word else word


def syllables(w):
    """Où porte l'accent : dernière syllabe si elle est très longue, sinon l'avant-dernière si elle est longue, sinon celle d'avant."""
    nuclei = [k for k, s in enumerate(w) if s[0] in 'aiu' and not (k and w[k - 1] == 'a' and s in 'iu')]
    if len(nuclei) < 2:
        return nuclei[0] if nuclei else None

    def weight(j):
        a = nuclei[j]
        b = nuclei[j + 1] if j + 1 < len(nuclei) else len(w)
        coda = b - a - 1 - (1 if b < len(w) else 0)
        return 1 + (w[a].endswith('ː')) + coda
    if weight(len(nuclei) - 1) >= 3:
        return nuclei[-1]
    if weight(len(nuclei) - 2) >= 2 or len(nuclei) == 2:
        return nuclei[-2]
    return nuclei[-3]


def phonemes(text, geminate='double', pause=True):
    """Le texte prêt pour la voix, dans son alphabet."""
    out = []
    for w in sounds(text, pause):
        if w in ([','], ['.']):
            if out:
                out[-1] += w[0]
            continue
        accent, s, emph = syllables(w), '', False
        for k, x in enumerate(w):
            if x[0] in 'aiu':
                glide = k and w[k - 1] == 'a' and x in 'iu'
                s += ('ˈ' if k == accent else '') + x[0] + ('.' if emph else '') + x[1:]
                if not glide:
                    emph = emph and k + 1 < len(w) and w[k + 1] in 'iu'
            else:
                if geminate == 'long' and k and w[k - 1] == x:
                    s += 'ː'
                else:
                    s += x
                emph = x in EMPHATIC
        out.append(s)
    return ' '.join(out)


if __name__ == '__main__':
    for t in 'الضَّيْف|السِّلْك|قَلَى|كَبِرَ|كَبِير|أَسَّسَ|الطَّعَام|اِسْتَمْتَعَ بِـ|الرِّئَة|السِّلْكُ قَصِيرٌ جِدًّا.|أَرْسِلْ سِيرَتَكَ الذَّاتِيَّةَ إِلَى الشَّرِكَةِ.|أَسْكُنُ فِي بَيْتٍ كَبِيرٍ.|أَشْرَبُ الْقَهْوَةَ كُلَّ صَبَاحٍ.|هَذَا كِتَابٌ.|أَذْهَبُ بِالسَّيَّارَةِ.|ذَهَبُوا إِلَى السُّوقِ.|بِسْمِ اللَّهِ|مَا اسْمُكَ؟|وَالْبِنْتُ لِلسُّوقِ|مُسْتَشْفًى|خَطَأً|صَوْت|آدَم|شُكْرًا|لِلْأَوْلَادِ|هَلِ الْبَابُ مَفْتُوحٌ؟|يَوْم'.split('|'):
        print(t, '\t', phonemes(t))
