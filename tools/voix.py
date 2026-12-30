"""Génère la voix de chaque mot et de chaque phrase (build/clips.json -> build/audio/<langue>/<clé>.mp3).

Voix libres, sans coût à l'usage : Kokoro 82M (fr, es, it, en), Supertonic 3 (ar) et Piper (de), via sherpa-onnx 1.13.
Les mots que la voix lit mal sont récrits dans prononciation.py ; une règle ajoutée là fait refaire les sons concernés.
Avec --verifier, chaque mot isolé est relu par une reconnaissance vocale (Whisper) ; si elle ne le reconnaît pas,
le script essaie d'autres débits et garde la meilleure prise. Les scores vont dans build/voix-<langue>.json.

La voix ajoute parfois un « s » après une voyelle finale (« el amigo » devient « el amigos »). Chaque prise est mesurée : on en cherche une
sans sifflement, sinon on coupe juste après la voyelle. Avec --sifflements, seuls les fichiers déjà faits qui ont ce défaut sont refaits.

Avec --reprendre, chaque son arabe mal reconnu a droit à d'autres prises ; il n'est remplacé que par une prise mieux reconnue.
"""
import functools, glob, json, os, re, shutil, subprocess, sys, unicodedata, zlib
from difflib import SequenceMatcher
import numpy as np
import sherpa_onnx as so

from nombres import spoken
from prononciation import RELAY, spell
from volume import write

MODELS = os.environ.get('VOIX_MODELES', os.path.expanduser('~/dl/models')) + '/'
THREADS = int(os.environ.get('VOIX_THREADS', '2'))
HISS = 15  # millisecondes de sifflement : à partir de 25 environ, on entend un « s »
VOICES = {'fr': [30], 'es': [28, 29], 'it': [35, 36], 'en': [3, 16], 'de': [0], 'ar': [0]}
# Voix de l'arabe, essayée d'abord pour les mots seuls : la voix de la langue y ajoute souvent un son au début ou à la fin (« trois » entendu « e-trois »).
# En allemand, sa voix à elle dit les mots seuls trop vite (« ruhig » en 220 ms) : sur 30 mots courts, le grand logiciel en comprend 21, et les 30 avec celle-ci à 0,8.
RELAIS = {'fr': 2, 'es': 2, 'it': 2, 'en': 2, 'de': 2}
K = {'fr': 'fr', 'es': 'es', 'it': 'it', 'en': 'en-us'}


def engine(lang, relay=False):
    """La fonction qui lit un texte : lire(texte, voix, vitesse) rend le son et sa fréquence."""
    if tuple(map(int, so.__version__.split('.')[:2])) not in [(1, 13)]:  # avant, pas d'arabe ; la version 2 saute des mots dans les autres langues
        raise SystemExit('Installer sherpa-onnx 1.13 (pip install "sherpa-onnx~=1.13.8")')
    relay = relay or lang == 'ar'
    if relay:
        d = MODELS + 'sherpa-onnx-supertonic-3-tts-int8-2026-05-11/'
        m = so.OfflineTtsModelConfig(num_threads=THREADS, supertonic=so.OfflineTtsSupertonicModelConfig(
            duration_predictor=d + 'duration_predictor.int8.onnx', text_encoder=d + 'text_encoder.int8.onnx',
            vector_estimator=d + 'vector_estimator.int8.onnx', vocoder=d + 'vocoder.int8.onnx', tts_json=d + 'tts.json',
            unicode_indexer=d + 'unicode_indexer.bin', voice_style=d + 'voice.bin'))
    elif lang in K:
        d = MODELS + 'kokoro-multi-lang-v1_0/'
        m = so.OfflineTtsModelConfig(num_threads=THREADS, kokoro=so.OfflineTtsKokoroModelConfig(
            model=d + 'model.onnx', voices=d + 'voices.bin', tokens=d + 'tokens.txt',
            data_dir=d + 'espeak-ng-data', lexicon=d + 'lexicon-us-en.txt', lang=K[lang]))
    else:
        n = 'de_DE-thorsten-high'
        d = MODELS + f'vits-piper-{n}/'
        m = so.OfflineTtsModelConfig(num_threads=THREADS, vits=so.OfflineTtsVitsModelConfig(
            model=d + n + '.onnx', tokens=d + 'tokens.txt', data_dir=d + 'espeak-ng-data'))
    tts = so.OfflineTts(so.OfflineTtsConfig(model=m))

    def read(text, sid, speed):
        if relay:
            how = so.GenerationConfig()
            how.sid, how.speed, how.num_steps, how.extra = sid, speed, 16, {'lang': lang}
            a = tts.generate(text, how)
        else:
            a = tts.generate(text, sid=sid, speed=speed)
        x = np.asarray(a.samples, np.float32)
        return (soften(x, a.sample_rate) if relay and lang != 'ar' else x), a.sample_rate
    return read


def asr_engine(lang, size):
    if size == 'omni':  # écrit ce qu'il entend lettre par lettre : en arabe, bien plus sûr que Whisper, qui saute des lettres d'un mot seul
        d = MODELS + 'sherpa-onnx-omnilingual-asr-1600-languages-300M-ctc-int8-2025-11-12/'
        return so.OfflineRecognizer.from_omnilingual_asr_ctc(model=d + 'model.int8.onnx', tokens=d + 'tokens.txt', num_threads=THREADS)
    d = MODELS + f'sherpa-onnx-whisper-{size}/{size}-'
    return so.OfflineRecognizer.from_whisper(encoder=d + 'encoder.int8.onnx', decoder=d + 'decoder.int8.onnx',
                                             tokens=d + 'tokens.txt', language=lang, num_threads=THREADS)


def norm(s, lang):
    if lang == 'ar':
        s = re.sub('[\u064b-\u0652\u0670\u0640]', '', s)
        s = re.sub('[أإآ]', 'ا', s).replace('ة', 'ه').replace('ى', 'ي')
    s = unicodedata.normalize('NFD', s.lower())
    return re.sub(r'[^\w]', '', ''.join(c for c in s if not unicodedata.combining(c)))


def clean(x, sr):
    x = np.asarray(x, dtype=np.float32)
    if not len(x):
        return x
    e = np.abs(x) > 0.012 * max(1e-6, np.abs(x).max())
    i = np.flatnonzero(e)
    a, b = max(0, i[0] - int(.05 * sr)), min(len(x), i[-1] + int(.12 * sr))
    x = x[a:b].copy()
    x *= .5 / max(np.abs(x).max(), 1e-6)  # le volume final est réglé à l'enregistrement (volume.py)
    f = int(.01 * sr)
    x[:f] *= np.linspace(0, 1, f); x[-3 * f:] *= np.linspace(1, 0, 3 * f)
    return x


def soften(x, sr, level=-10):
    """La voix de relais a des « s » plus forts que ses voyelles : ramène l'aigu (au-dessus de 4 kHz) à `level` dB sous la voyelle la plus forte."""
    n = 512 if sr > 30000 else 256
    h = n // 4
    w = np.hanning(n + 1)[:n]
    y = np.concatenate([np.zeros(n), np.asarray(x, dtype=np.float64), np.zeros(2 * n)])
    at = range(0, len(y) - n, h)
    F = np.fft.rfft(np.stack([y[i:i + n] * w for i in at]), axis=1)
    f = np.fft.rfftfreq(n, 1 / sr)
    power = np.abs(F) ** 2
    high, low = power[:, f > 4000].sum(1), power[:, f <= 4000].sum(1)
    gain = np.minimum(1, np.sqrt(low.max() * 10 ** (level / 10) / np.maximum(high, 1e-12)))
    gain = np.convolve(np.pad(gain, 2, mode='edge'), np.ones(5) / 5, 'valid')
    F *= 1 - np.clip((f - 3000) / 1000, 0, 1)[None] * (1 - gain[:, None])
    out = np.zeros(len(y))
    for i, frame in zip(at, np.fft.irfft(F, n, axis=1)):
        out[i:i + n] += frame * w
    return (out[n:n + len(x)] / 1.5).astype(np.float32)


def middle_of_three(x, sr):
    """Coupe « mot, mot, mot » aux silences et rend le deuxième. Vide si on ne trouve pas trois morceaux nets."""
    w = int(sr * .01)
    e = np.array([np.sqrt(np.mean(x[i:i + w] ** 2)) for i in range(0, len(x) - w, w)])
    loud = e > .06 * e.max()
    parts, start, quiet = [], None, 0
    for i, on in enumerate(np.append(loud, [False] * 12)):
        if on:
            if start is None:
                start = i
            quiet = 0
        elif start is not None:
            quiet += 1
            if quiet >= 9:
                parts.append((start, i - quiet + 1)); start = None
    parts = [p for p in parts if p[1] - p[0] >= 8]
    if len(parts) != 3:
        return x[:0]
    a, b = parts[1]
    return x[max(0, a - 2) * w:(b + 5) * w]


# Les textes qui finissent par une voyelle à l'oral. En français et en anglais, l'orthographe ne le dit pas toujours : seulement les fins sûres.
OPEN = {
    'es': r'[aeiouáéíóúü]$', 'it': r"[aeiouàèéìòù]'?$", 'de': r'[aeiouäöü]$',
    'fr': r'([aéèêiouyâîôû]|ais|ait|ez|on|an|in|ien|un|ant|eux|ois|oix|ami|[^aeiou]et)$', 'en': r'([aio]|[^aeiou]y|[aeo]y|ow|ew|aw|ee)$',
}


# Whisper écrit « 3 » pour ثلاثة : c'est bien reconnu, mais seulement si le texte parle d'un nombre.
NUMBER = re.compile('واحد|اثن|ثان|ثلاث|ثالث|اربع|رابع|خمس|خامس|ست|ساد|سبع|سابع|ثمان|ثامن|تسع|تاسع|عشر|مئ|الف|نصف|اول')


def ends_open(lang, text):
    return lang in OPEN and bool(re.search(OPEN[lang], re.sub(r'[^\w\']+$', '', text.lower())))


def hiss(x, sr):
    """Le sifflement après la dernière voyelle : sa durée en millisecondes, et l'endroit où finit la voyelle."""
    n, h = int(.02 * sr), int(.005 * sr)
    if len(x) < 5 * n:
        return 0, len(x)
    power = np.abs(np.fft.rfft(np.stack([x[i:i + n] * np.hanning(n) for i in range(0, len(x) - n, h)]), axis=1)) ** 2
    f = np.fft.rfftfreq(n, 1 / sr)
    low, high = power[:, (f > 100) & (f < 1000)].sum(1), power[:, (f > 3500) & (f < 9500)].sum(1)
    vowel = np.flatnonzero((low > low.max() * 10 ** -2.2) & (low > high))
    if not len(vowel):
        return 0, len(x)
    e = vowel[-1]
    noisy = (high[e + 1:] > 3 * low[e + 1:]) & (high[e + 1:] > power.sum(1).max() * 10 ** -3.2)
    return int(noisy.sum() * 5), e * h + n // 2


def cut_hiss(x, sr):
    """Coupe juste après la voyelle, en baissant le son sur 40 ms."""
    _, end = hiss(x, sr)
    x, f = x[:end + int(.01 * sr)].copy(), int(.04 * sr)
    x[-f:] *= np.linspace(1, 0, f)
    return np.concatenate([x, np.zeros(int(.08 * sr), np.float32)])


def load(path):
    raw = subprocess.run(['ffmpeg', '-v', 'error', '-i', path, '-f', 's16le', '-ac', '1', '-ar', '24000', '-'], capture_output=True, check=True).stdout
    return np.frombuffer(raw, '<i2').astype(np.float32) / 32768


def save(x, sr, path):
    pcm = (x * 32767).astype('<i2').tobytes()
    subprocess.run(['ffmpeg', '-v', 'error', '-y', '-f', 's16le', '-ar', str(sr), '-ac', '1', '-i', '-', '-ar', '24000',
                    '-codec:a', 'libmp3lame', '-b:a', '40k', '-write_xing', '0', '-id3v2_version', '0', path], input=pcm, check=True)


# Ce que Whisper peut écrire quand la dernière voyelle brève, ou le tanwin, s'entend bien.
ENDINGS = {'\u064e': 'اه', '\u064f': 'و', '\u0650': 'ي', '\u064b': 'ن', '\u064c': 'ن', '\u064d': 'ن'}


def spellings(text):
    """Les écritures justes d'un texte arabe entendu : « امسي » pour أَمْسِ, « كبيرن » pour كَبِيرٌ, « سنتن » pour سَنَةٌ."""
    a = norm(text, 'ar')
    if re.search('[^\u064b]ى$', text):  # « سقا » s'entend comme سَقَى
        return {a, a[:-1] + 'ا'}
    if text.endswith('ـ'):  # « نصح بي » s'entend comme نَصَحَ بِـ
        return {a, a + 'ي'}
    last = re.search('([\u064b-\u0650])\u0651?[اى]?[^\\w]*$', text)
    if not last:
        return {a}
    stem = {a, a[:-1] + 'ت'} if a.endswith('ه') else {a, re.sub('[اي]$', '', a)} if last[1] == '\u064b' else {a}
    ends = ENDINGS[last[1]]
    return {a} | {x + e for x in stem for e in ([ends, 'ا' + ends + 'ا', 'ا' + ends] if last[1] == '\u064b' else [ends, 'وا'] if last[1] == '\u064f' else ends)}


def score(lang, want, got):
    """À quel point le texte entendu est le bon, de 0 à 1."""
    if re.search(r'\d', got) and not re.search(r'\d', want):
        if lang == 'ar':
            return 1.0 if NUMBER.search(norm(want, lang)) else .5
        if len(want.split()) > 3 or not ipa(lang, want):
            return 1.0
        return SequenceMatcher(None, ipa(lang, want), ipa(lang, got)).ratio()  # « neu » entendu « 9 » : ce n'est pas le même son
    a, b = norm(want, lang), norm(got, lang)
    if lang == 'ar':  # le mot exact, dit une ou plusieurs fois : « ذهبت » n'est pas « ذهب »
        heard, size = re.split(r'[\s،,.!?؟]+', got), len(want.split())
        said = {b, *(norm(''.join(heard[i:i + size]), lang) for i in range(len(heard) - size + 1))}
        return max(SequenceMatcher(None, x, y).ratio() for x in spellings(want) for y in said)
    if a and ends_open(lang, want) and re.search(a + 'e?s$', b):  # « llenos » pour « lleno » : la prise siffle, ou s'arrête trop net
        return .9
    if a and a in b:
        return 1.0
    if a != b and lang in 'fr en es it de'.split() and ipa(lang, want) == ipa(lang, got) != '':  # « fermé » pour « fermer » : le même son
        return 1.0
    return SequenceMatcher(None, a, b).ratio()


@functools.lru_cache(None)
def ipa(lang, text):
    """Les sons d'un texte selon espeak-ng, sans accent ni pause ; vide si espeak-ng n'est pas installé."""
    if not shutil.which('espeak-ng'):
        return ''
    out = subprocess.run(['espeak-ng', '-v', 'en-us' if lang == 'en' else lang, '-q', '--ipa', '--', re.sub(r'[?!¿¡….()]', '', text)], capture_output=True, text=True).stdout
    return re.sub(r'\([a-z-]+\)|[\sˈˌː‿-]', '', out)


def silent_r(text):
    """« fermer » donné comme « fermé » à la voix de relais, qui lit parfois le r. Seulement si les deux s'entendent pareil : pas « la mer »."""
    return re.sub(r"(?<!\b(?:le|un|du) )\b(?!amer|supporter$|supporter,)(\w{2,})er\b(?!\s+[aeiouyhàâéèêëîïôûœæ])", lambda m: m[1] + 'é' if ipa('fr', m[0]) == ipa('fr', m[1] + 'é') != '' else m[0], text)


def hurried(text, x, sr):
    """Un mot arabe dit plus vite que le plus rapide des mots de l'extrait retenu : moins de 98 ms par lettre."""
    w = int(sr * .01)
    e = np.array([np.sqrt(np.mean(x[i:i + w] ** 2)) for i in range(0, len(x) - w, w)])
    on = np.flatnonzero(e > .05 * e.max())
    return (on[-1] - on[0]) * 10 < 98 * len(re.findall('[\u0621-\u064a]', text))


def respelled(lang, text):
    """L'écriture donnée à la voix quand elle diffère du texte (voir prononciation.py), sinon None."""
    base = spoken(lang, text)
    read = spell(lang, base)
    return None if read == base else read


def main(lang, check, redo=False, again=False):
    """check=False : une prise par texte, vite. check=True : relit les mots pas encore vérifiés et refait les moins clairs. redo=True : refait ceux qui sifflent.
    again=True : essaie de faire mieux pour ceux que la reconnaissance vocale comprend mal."""
    level = os.environ.get('VOIX_NIVEAU')  # « a2 » : seulement les sons de ce niveau
    clips = [c for c in json.load(open('build/clips.json')) if c['lang'] == lang and (level is None or c['level'] == level)]
    if os.environ.get('VOIX_GENRE'):  # « mots » : seulement les mots seuls et leurs précisions ; « phrases » : seulement les phrases
        clips = [c for c in clips if (c['kind'] == 'sentence') == (os.environ['VOIX_GENRE'] == 'phrases')]
    done = {}
    todo = []
    os.makedirs(f'build/audio/{lang}', exist_ok=True)
    # VOIX_PART=0/4, 1/4… : partage le travail entre plusieurs lancements, chacun avec son fichier. Relancer ensuite sans VOIX_PART les réunit.
    part, parts = map(int, os.environ.get('VOIX_PART', '0/1').split('/'))
    whole = f'build/voix-{lang}.json'
    pieces = sorted(glob.glob(f'build/voix-{lang}.*.json'))
    rep = whole if parts == 1 else f'build/voix-{lang}.{part}.json'
    if again and rep in pieces:
        raise SystemExit(f'Relancer d\'abord sans VOIX_PART : python tools/voix.py {lang}')
    for f in [whole, *pieces]:
        if os.path.exists(f):
            done.update(json.load(open(f)))
    if parts == 1 and pieces:
        json.dump(done, open(whole, 'w'), ensure_ascii=False)
        for f in pieces:
            os.remove(f)
    mine = json.load(open(rep)) if rep in pieces and parts > 1 else {}
    for c in clips:
        p = f"build/audio/{lang}/{c['key']}.mp3"
        d = done.get(c['key'])
        if d is None and os.path.exists(p):  # un son livré, ressorti des paquets : il est bon tant que son texte ne change pas
            d = done[c['key']] = {'t': c['text'], 'k': c['kind'], 's': 'livré', 'h': '', 'l': respelled(lang, c['text'])}
        if again:
            if not d or not isinstance(d['s'], (int, float)):
                continue
            word = c['kind'] != 'sentence'
            if score(lang, c['text'], d['h']) >= (.99 if word else .9) and not (word and hurried(c['text'], load(p), 24000)):
                continue
        elif redo:
            if not (os.path.exists(p) and ends_open(lang, c['text']) and hiss(load(p), 24000)[0] >= HISS):
                continue
        elif d and os.path.exists(p) and d.get('l') == respelled(lang, c['text']) and not (check and d['s'] is None and c['kind'] != 'sentence'):
            continue
        if c['key'] not in {t['key'] for t in todo}:
            todo.append(c)
    todo = [c for c in todo if int(c['key'], 16) % parts == part]  # un partage stable : une part peut être arrêtée et relancée seule
    todo = todo[:int(os.environ.get('VOIX_LOT', len(todo)))]  # VOIX_LOT=150 : s'arrête après 150 sons, pour rendre la mémoire ; relancer jusqu'à « fini » sans rien à faire
    print(lang, len(todo), 'à reprendre' if again else 'à refaire' if redo else 'à vérifier' if check else 'à faire', flush=True)
    if not todo:
        return
    say, relay = engine(lang), None
    if check:
        quick, careful = asr_engine(lang, 'omni' if lang == 'ar' else 'small'), asr_engine(lang, 'turbo')

    def hear(x, sr, asr):
        st = asr.create_stream()
        z = np.zeros(int(.4 * sr), np.float32)
        parts = [z, x, z]
        if lang == 'ar' and asr is careful and len(x) < 1.6 * sr:  # Whisper reconnaît mal un mot arabe seul : on le lui répète
            parts = [z, x, z[:len(z) // 2], x, z[:len(z) // 2], x, z]
        st.accept_waveform(sr, np.concatenate(parts))
        asr.decode_stream(st)
        return st.result.text.strip()

    for n, c in enumerate(todo):
        text = spoken(lang, c['text'])
        read = respelled(lang, c['text']) or text
        v = VOICES[lang]
        short = c['kind'] != 'sentence'
        sid = v[0] if short else v[zlib.crc32(c['key'].encode()) % len(v)]
        end = '' if re.search(r'[.!?؟…]$', text) else '.'
        tries = [(read + end, .88, False), (read, .8, False), (read + end, 1.0, False)] if short else [(read, .92, False), (read, .85, False)]
        if lang == 'ar':  # une diction posée ; la voix ne fait jamais deux fois la même prise ; une consonne finale nue peut prendre un soukoun
            bare = re.sub('(?<=[\u0621-\u0648])(\u0651?)$', '\\1\u0652', read) if short and not re.search('[اةىوي]$', read) else read
            tries = [(read + end, .83, False), (bare + end, .83, False), (read + end, .77, False), (bare + end, .77, False)]
        elif short:  # un mot très court sort mieux au milieu d'une répétition : on garde celui du milieu
            word = read.rstrip('.!?')
            tries += [(f'{word}, {word}, {word}.', .85, True), (f'{word}. {word}. {word}.', .9, True)]
            if lang == 'de':
                tries = [(t, round(sp * .8, 2), middle) for t, sp, middle in tries]
        elif redo:
            tries += [(read, 1.0, False), (read, .8, False)]
        if again:  # plus lent encore, et sans signe sur la consonne finale quand il ne change pas ce qu'on entend
            plain = re.sub('[\u0651\u0652]+$', '', read)
            tries = [(t + end, sp, False) for sp in (.77, .7, .63) for t in dict.fromkeys((plain, read))]
        opened = ends_open(lang, text)
        old = done[c['key']] if again else None
        best = (score(lang, text, old['h']) if again else -1, None, 0, '')
        if again and short and hurried(text, load(f"build/audio/{lang}/{c['key']}.mp3"), 24000):
            best = (min(best[0], .98), None, 0, '')
        spare = None  # une prise qui siffle, coupée après la voyelle, pour le cas où toutes siffleraient
        if short and check:  # en dernier recours, la deuxième voix de la langue
            tries = [(*t, sid) for t in tries] + [(*t, x) for x in v if x != sid for t in tries[:3]]
            if lang in RELAIS:
                word = RELAY.get(lang, {}).get(text, read).rstrip('.!?')
                word = silent_r(word) if lang == 'fr' else word
                tries = [(word[0].upper() + word[1:] + '.', sp, False, None) for sp in ((.8, .9, .7) if lang == 'de' else (.9, 1.0, .85))] + tries
        else:
            tries = [(*t, sid) for t in tries]
        for t, sp, middle, who in tries:
            if who is None:  # le relais n'est chargé que s'il sert
                relay = relay or engine(lang, True)
                x, sr = relay(t, RELAIS[lang], sp)
            else:
                x, sr = say(t, who, sp)
            if middle:
                x = middle_of_three(x, sr)
            x = clean(x, sr)
            if not len(x):
                continue
            if opened and hiss(x, sr)[0] >= HISS:
                spare = spare or (None, cut_hiss(x, sr), sr, '')
                continue
            if not check or not (short or lang == 'ar'):  # une phrase est claire d'elle-même, sauf en arabe
                best = (None, x, sr, ''); break
            ok = .99 if short else .9
            got = hear(x, sr, quick)
            s = score(lang, text, got)
            if s < ok:  # le premier modèle doute : on demande l'avis du grand
                got2 = hear(x, sr, careful)
                s2 = score(lang, text, got2)
                if s2 > s:
                    s, got = s2, got2
            if lang == 'ar' and short and hurried(text, x, sr):  # bien reconnu mais trop vite : on cherche une prise plus posée
                s = min(s, .98)
            if s > best[0]:
                best = (s, x, sr, got)
            if s >= ok:
                break
        if again and best[1] is None:  # aucune prise n'est meilleure : on garde l'ancienne
            continue
        if best[1] is None or (spare and best[0] is not None and best[0] < .8):
            best = spare
        write(best[1], best[2], f"build/audio/{lang}/{c['key']}.mp3")
        done[c['key']] = {'t': c['text'], 'k': c['kind'], 's': None if best[0] is None else round(best[0], 2), 'h': best[3]}
        if read != text:
            done[c['key']]['l'] = read
        mine[c['key']] = done[c['key']]
        if n % 10 == 9:
            json.dump(done if parts == 1 else mine, open(rep, 'w'), ensure_ascii=False); print(lang, n + 1, '/', len(todo), flush=True)
    json.dump(done if parts == 1 else mine, open(rep, 'w'), ensure_ascii=False)
    print(lang, 'fini', flush=True)


if __name__ == '__main__':
    langs = [a for a in sys.argv[1:] if not a.startswith('--')] or ['ar', 'de', 'fr', 'es', 'it', 'en']
    for l in langs:
        again = '--reprendre' in sys.argv
        main(l, again or '--verifier' in sys.argv, '--sifflements' in sys.argv, again)
