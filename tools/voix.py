"""Génère la voix de chaque mot et de chaque phrase (build/clips.json -> build/audio/<langue>/<clé>.mp3).

Voix libres, sans coût à l'usage : Kokoro 82M (fr, es, it, en), Supertonic 3 (ar) et Piper (de), via sherpa-onnx 1.13.
Les mots que la voix lit mal sont récrits dans prononciation.py ; une règle ajoutée là fait refaire les sons concernés.
Avec --verifier, chaque mot isolé est relu par une reconnaissance vocale (Whisper) ; si elle ne le reconnaît pas,
le script essaie d'autres débits et garde la meilleure prise. Les scores vont dans build/voix-<langue>.json.

La voix ajoute parfois un « s » après une voyelle finale (« el amigo » devient « el amigos »). Chaque prise est mesurée : on en cherche une
sans sifflement, sinon on coupe juste après la voyelle. Avec --sifflements, seuls les fichiers déjà faits qui ont ce défaut sont refaits.
"""
import glob, json, os, re, subprocess, sys, unicodedata, zlib
from difflib import SequenceMatcher
import numpy as np
import sherpa_onnx as so

from nombres import spoken
from prononciation import spell
from volume import write

MODELS = os.environ.get('VOIX_MODELES', os.path.expanduser('~/dl/models')) + '/'
THREADS = int(os.environ.get('VOIX_THREADS', '2'))
HISS = 15  # millisecondes de sifflement : à partir de 25 environ, on entend un « s »
VOICES = {'fr': [30], 'es': [28, 29], 'it': [35, 36], 'en': [3, 16], 'de': [0], 'ar': [0]}
K = {'fr': 'fr', 'es': 'es', 'it': 'it', 'en': 'en-us'}


def engine(lang):
    """La fonction qui lit un texte : lire(texte, voix, vitesse) rend le son et sa fréquence."""
    if tuple(map(int, so.__version__.split('.')[:2])) not in [(1, 13)]:  # avant, pas d'arabe ; la version 2 saute des mots dans les autres langues
        raise SystemExit('Installer sherpa-onnx 1.13 (pip install "sherpa-onnx~=1.13.8")')
    if lang == 'ar':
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
        if lang == 'ar':
            how = so.GenerationConfig()
            how.sid, how.speed, how.num_steps, how.extra = sid, speed, 16, {'lang': 'ar'}
            a = tts.generate(text, how)
        else:
            a = tts.generate(text, sid=sid, speed=speed)
        return np.asarray(a.samples, np.float32), a.sample_rate
    return read


def asr_engine(lang, size):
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


def respelled(lang, text):
    """L'écriture donnée à la voix quand elle diffère du texte (voir prononciation.py), sinon None."""
    base = spoken(lang, text)
    read = spell(lang, base)
    return None if read == base else read


def main(lang, check, redo=False):
    """check=False : une prise par texte, vite. check=True : relit les mots pas encore vérifiés et refait les moins clairs. redo=True : refait ceux qui sifflent."""
    level = os.environ.get('VOIX_NIVEAU')  # « a2 » : seulement les sons de ce niveau
    clips = [c for c in json.load(open('build/clips.json')) if c['lang'] == lang and (level is None or c['level'] == level)]
    done = {}
    todo = []
    os.makedirs(f'build/audio/{lang}', exist_ok=True)
    part, parts = map(int, os.environ.get('VOIX_PART', '0/1').split('/'))  # pour partager le travail entre plusieurs lancements
    rep = f'build/voix-{lang}.json' if parts == 1 else f'build/voix-{lang}.{part}.json'
    for f in sorted(glob.glob(f'build/voix-{lang}*.json')):
        done.update(json.load(open(f)))
    for c in clips:
        p = f"build/audio/{lang}/{c['key']}.mp3"
        d = done.get(c['key'])
        if d is None and os.path.exists(p):  # un son livré, ressorti des paquets : il est bon tant que son texte ne change pas
            d = done[c['key']] = {'t': c['text'], 'k': c['kind'], 's': 'livré', 'h': '', 'l': respelled(lang, c['text'])}
        if redo:
            if not (os.path.exists(p) and ends_open(lang, c['text']) and hiss(load(p), 24000)[0] >= HISS):
                continue
        elif d and os.path.exists(p) and d.get('l') == respelled(lang, c['text']) and not (check and d['s'] is None and c['kind'] != 'sentence'):
            continue
        if c['key'] not in {t['key'] for t in todo}:
            todo.append(c)
    todo = todo[part::parts]
    print(lang, len(todo), 'à refaire' if redo else 'à vérifier' if check else 'à faire', flush=True)
    if not todo:
        return
    say = engine(lang)
    if check:
        quick, careful = asr_engine(lang, 'small'), asr_engine(lang, 'turbo')

    def hear(x, sr, asr):
        st = asr.create_stream()
        z = np.zeros(int(.4 * sr), np.float32)
        parts = [z, x, z]
        if lang == 'ar' and len(x) < 1.6 * sr:  # Whisper reconnaît mal un mot arabe seul : on le lui répète
            parts = [z, x, z[:len(z) // 2], x, z[:len(z) // 2], x, z]
        st.accept_waveform(sr, np.concatenate(parts))
        asr.decode_stream(st)
        return st.result.text.strip()

    def score(want, got):
        a, b = norm(want, lang), norm(got, lang)
        if re.search(r'\d', got) and not re.search(r'\d', want):
            return 1.0
        if lang == 'ar':  # le mot exact, dit une ou plusieurs fois : « ذهبت » n'est pas « ذهب » ; un tanwin peut s'écrire avec un noun
            heard = re.split(r'[\s،,.!?؟]+', got)
            size = len(want.split())
            said = {b, *(norm(''.join(heard[i:i + size]), lang) for i in range(len(heard) - size + 1))}
            wants = {a, a + 'ن'} if re.search('[\u064b-\u064d]\u0627?[.!؟]?$', want) else {a}
            return max(SequenceMatcher(None, x, y).ratio() for x in wants for y in said)
        if a and a in b:
            return 1.0
        return SequenceMatcher(None, a, b).ratio()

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
            again = read.rstrip('.!?')
            tries += [(f'{again}, {again}, {again}.', .85, True), (f'{again}. {again}. {again}.', .9, True)]
        elif redo:
            tries += [(read, 1.0, False), (read, .8, False)]
        opened = ends_open(lang, text)
        best = (-1, None, 0, '')
        spare = None  # une prise qui siffle, coupée après la voyelle, pour le cas où toutes siffleraient
        if short and check:  # en dernier recours, la deuxième voix de la langue
            tries = [(*t, sid) for t in tries] + [(*t, x) for x in v if x != sid for t in tries[:3]]
        else:
            tries = [(*t, sid) for t in tries]
        for t, sp, middle, who in tries:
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
            s = score(text, got)
            if s < ok:  # le petit modèle doute : on demande l'avis du grand
                got2 = hear(x, sr, careful)
                s2 = score(text, got2)
                if s2 > s:
                    s, got = s2, got2
            if s > best[0]:
                best = (s, x, sr, got)
            if s >= ok:
                break
        if best[1] is None or (spare and best[0] is not None and best[0] < .8):
            best = spare
        write(best[1], best[2], f"build/audio/{lang}/{c['key']}.mp3")
        done[c['key']] = {'t': c['text'], 'k': c['kind'], 's': None if best[0] is None else round(best[0], 2), 'h': best[3]}
        if read != text:
            done[c['key']]['l'] = read
        if n % 50 == 49:
            json.dump(done, open(rep, 'w'), ensure_ascii=False); print(lang, n + 1, '/', len(todo), flush=True)
    json.dump(done, open(rep, 'w'), ensure_ascii=False)
    print(lang, 'fini', flush=True)


if __name__ == '__main__':
    langs = [a for a in sys.argv[1:] if not a.startswith('--')] or ['ar', 'de', 'fr', 'es', 'it', 'en']
    for l in langs:
        main(l, '--verifier' in sys.argv, '--sifflements' in sys.argv)
