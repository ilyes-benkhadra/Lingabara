"""Generates the voice of each word and each sentence (build/clips.json -> build/audio/<language>/<key>.mp3).

Free voices, with no usage cost: Kokoro 82M (fr, es, it, en), Nabra 82M (ar) and Piper (de), through sherpa-onnx.
With --verifier, each isolated word is checked by speech recognition (Whisper); if it does not recognize the word,
the script tries other speeds and keeps the best take. The scores go to build/voix-<language>.json.

The voice sometimes adds an "s" after a final vowel ("el amigo" becomes "el amigos"). Each take is measured: we look for one
without hissing, otherwise we cut right after the vowel. With --sifflements, only existing files with this defect are redone.
"""
import glob, json, os, re, subprocess, sys, unicodedata, zlib
from difflib import SequenceMatcher
import numpy as np
import sherpa_onnx as so

MODELS = os.environ.get('VOIX_MODELES', os.path.expanduser('~/dl/models')) + '/'
THREADS = int(os.environ.get('VOIX_THREADS', '2'))
HISS = 15  # milliseconds of hissing: from about 25, one hears an "s"
VOICES = {'fr': [30], 'es': [28, 29], 'it': [35, 36], 'en': [3, 16], 'de': [0], 'ar': [0]}
K = {'fr': 'fr', 'es': 'es', 'it': 'it', 'en': 'en-us'}


# Words the engine reads badly: how to spell them so that it says them well. The displayed text does not change.
SPELL = {'fr': [(r'\bpull(s?)\b(?!-)', r'pulle\1'), (r'\bamer(s?)\b', r'amère\1')]}


def spell(lang, text):
    for a, b in SPELL.get(lang, []):
        text = re.sub(a, b, text)
    return text


def engine(lang):
    if lang == 'ar':
        d = MODELS + 'nabra-82m-arabic-int8/'
        m = so.OfflineTtsModelConfig(num_threads=THREADS, kokoro=so.OfflineTtsKokoroModelConfig(
            model=d + 'model.int8.onnx', voices=d + 'voices.bin', tokens=d + 'tokens.txt', data_dir=d + 'espeak-ng-data'))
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
    return so.OfflineTts(so.OfflineTtsConfig(model=m))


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
    rms = np.sqrt((x ** 2).mean())
    x *= min(0.11 / max(rms, 1e-6), 0.89 / max(np.abs(x).max(), 1e-6))
    f = int(.01 * sr)
    x[:f] *= np.linspace(0, 1, f); x[-3 * f:] *= np.linspace(1, 0, 3 * f)
    return x


def without_breath(x, sr):
    """The Arabic voice often starts with a short breath, then a silence, then the word: we remove that breath."""
    w = int(sr * .01)
    e = np.array([np.sqrt(np.mean(x[i:i + w] ** 2)) for i in range(0, len(x) - w, w)])
    e = np.convolve(e, np.ones(3) / 3, 'same')
    loud = e > .13 * e.max()
    i = int(np.argmax(loud))
    j = i
    while j < len(loud) and loud[j]:
        j += 1
    k = j
    while k < len(loud) and not loud[k]:
        k += 1
    if i < 20 and j - i <= 26 and e[i:j].max(initial=0) < .6 * e.max() and k - j >= 3 and len(loud) - k > 18:
        return x[max(0, k - 3) * w:]
    # Same thing for a very faint murmur, followed by a real silence.
    e = np.array([np.sqrt(np.mean(x[i:i + w] ** 2)) for i in range(0, len(x) - w, w)])
    on = e > .05 * e.max()
    i = int(np.argmax(on))
    j = i + int(np.argmin(on[i:]))
    k = j + int(np.argmax(on[j:]))
    if 3 <= j - i <= 20 and k - j >= 3 and e[i:j].max() < .35 * e.max() and k < .6 * len(e) and len(e) - k > 18:
        return x[max(0, k - 3) * w:]
    return x


def middle_of_three(x, sr):
    """Splits "word, word, word" at the silences and returns the second one. Empty if three clean pieces are not found."""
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


# Texts that end with a spoken vowel. In French and English, spelling does not always tell: only the sure endings.
OPEN = {
    'es': r'[aeiouáéíóúü]$', 'it': r"[aeiouàèéìòù]'?$", 'de': r'[aeiouäöü]$',
    'fr': r'([aéèêiouyâîôû]|ais|ait|ez|on|an|in|ien|un|ant|eux|ois|oix|ami|[^aeiou]et)$', 'en': r'([aio]|[^aeiou]y|[aeo]y|ow|ew|aw|ee)$',
}


def ends_open(lang, text):
    return lang in OPEN and bool(re.search(OPEN[lang], re.sub(r'[^\w\']+$', '', text.lower())))


def hiss(x, sr):
    """The hissing after the last vowel: its duration in milliseconds, and where the vowel ends."""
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
    """Cuts right after the vowel, fading the sound over 40 ms."""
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
                    '-codec:a', 'libmp3lame', '-b:a', '32k', '-write_xing', '0', '-id3v2_version', '0', path], input=pcm, check=True)


def main(lang, check, redo=False):
    """check=False: one take per text, fast. check=True: rechecks the words not yet verified and redoes the least clear ones. redo=True: redoes the ones that hiss."""
    clips = [c for c in json.load(open('build/clips.json')) if c['lang'] == lang]
    done = {}
    todo = []
    os.makedirs(f'build/audio/{lang}', exist_ok=True)
    part, parts = map(int, os.environ.get('VOIX_PART', '0/1').split('/'))  # to share the work between several runs
    rep = f'build/voix-{lang}.json' if parts == 1 else f'build/voix-{lang}.{part}.json'
    for f in sorted(glob.glob(f'build/voix-{lang}*.json')):
        done.update(json.load(open(f)))
    for c in clips:
        p = f"build/audio/{lang}/{c['key']}.mp3"
        d = done.get(c['key'])
        if redo:
            if not (os.path.exists(p) and ends_open(lang, c['text']) and hiss(load(p), 24000)[0] >= HISS):
                continue
        elif d and os.path.exists(p) and not (check and d['s'] is None and c['kind'] != 'sentence'):
            continue
        if c['key'] not in {t['key'] for t in todo}:
            todo.append(c)
    todo = todo[part::parts]
    print(lang, len(todo), 'à refaire' if redo else 'à vérifier' if check else 'à faire', flush=True)
    if not todo:
        return
    tts = engine(lang)
    if check:
        quick, careful = asr_engine(lang, 'small'), asr_engine(lang, 'turbo')

    def hear(x, sr, asr):
        st = asr.create_stream()
        z = np.zeros(int(.4 * sr), np.float32)
        parts = [z, x, z]
        if lang == 'ar' and len(x) < 1.6 * sr:  # Whisper has trouble recognizing an isolated Arabic word: we repeat it
            parts = [z, x, z[:len(z) // 2], x, z[:len(z) // 2], x, z]
        st.accept_waveform(sr, np.concatenate(parts))
        asr.decode_stream(st)
        return st.result.text.strip()

    def score(want, got):
        a, b = norm(want, lang), norm(got, lang)
        if re.search(r'\d', got) and not re.search(r'\d', want):
            return 1.0
        if a and a in b:
            return 1.0
        if lang == 'ar' and len(a) and len(b) > 1.5 * len(a):
            return max(SequenceMatcher(None, a, b[i:i + len(a)]).ratio() for i in range(len(b) - len(a) + 1))
        return SequenceMatcher(None, a, b).ratio()

    for n, c in enumerate(todo):
        text = c['text']
        v = VOICES[lang]
        short = c['kind'] != 'sentence'
        sid = v[0] if short else v[zlib.crc32(c['key'].encode()) % len(v)]
        end = '' if re.search(r'[.!?؟…]$', text) else '.'
        tries = [(text + end, .88, False), (text, .8, False), (text + end, 1.0, False)] if short else [(text, .92, False), (text, .85, False)]
        if lang == 'ar' and short:
            tries = [(text + end, .75, False), (text + end, .9, False), (text, .75, False)]
        if short:  # a very short word comes out better in the middle of a repetition: we keep the middle one
            again = text.rstrip('.!?')
            comma = '،' if lang == 'ar' else ','
            tries += [(f'{again}{comma} {again}{comma} {again}.', .85, True), (f'{again}. {again}. {again}.', .9, True)]
        elif redo:
            tries += [(text, 1.0, False), (text, .8, False)]
        opened = ends_open(lang, text)
        best = (-1, None, 0, '')
        spare = None  # a hissing take, cut after the vowel, in case they all hiss
        if short and check:  # as a last resort, the language's second voice
            tries = [(*t, sid) for t in tries] + [(*t, x) for x in v if x != sid for t in tries[:3]]
        else:
            tries = [(*t, sid) for t in tries]
        for t, sp, middle, who in tries:
            a = tts.generate(spell(lang, t), sid=who, speed=sp)
            x = np.asarray(a.samples, np.float32)
            if lang == 'ar':
                x = without_breath(x, a.sample_rate)
            if middle:
                x = middle_of_three(x, a.sample_rate)
            x = clean(x, a.sample_rate) if len(x) else x
            if not len(x):
                continue
            if opened and hiss(x, a.sample_rate)[0] >= HISS:
                spare = spare or (None, cut_hiss(x, a.sample_rate), a.sample_rate, '')
                continue
            if not check or not short:
                best = (None, x, a.sample_rate, ''); break
            ok = .99 if short else .8
            got = hear(x, a.sample_rate, quick)
            s = score(text, got)
            if s < ok:  # the small model is in doubt: we ask the large one
                got2 = hear(x, a.sample_rate, careful)
                s2 = score(text, got2)
                if s2 > s:
                    s, got = s2, got2
            if s > best[0]:
                best = (s, x, a.sample_rate, got)
            if s >= ok:
                break
        if best[1] is None or (spare and best[0] is not None and best[0] < .8):
            best = spare
        save(best[1], best[2], f"build/audio/{lang}/{c['key']}.mp3")
        done[c['key']] = {'t': text, 'k': c['kind'], 's': None if best[0] is None else round(best[0], 2), 'h': best[3]}
        if n % 50 == 49:
            json.dump(done, open(rep, 'w'), ensure_ascii=False); print(lang, n + 1, '/', len(todo), flush=True)
    json.dump(done, open(rep, 'w'), ensure_ascii=False)
    print(lang, 'fini', flush=True)


if __name__ == '__main__':
    langs = [a for a in sys.argv[1:] if not a.startswith('--')] or ['ar', 'de', 'fr', 'es', 'it', 'en']
    for l in langs:
        main(l, '--verifier' in sys.argv, '--sifflements' in sys.argv)
