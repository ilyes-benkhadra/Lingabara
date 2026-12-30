"""Cherche les mots seuls dont la voix a un son en trop, au début (« trois » entendu « e-trois ») ou à la fin (« viejo » entendu « viejos »), et les refait.

    python tools/bords.py fr es it en            liste les mots touchés (build/bords-<langue>.json)
    python tools/bords.py fr es it en --refaire  les réenregistre (voix de relais, puis voix de la langue) ; un son n'est remplacé que par une prise mieux notée

VOIX_NIVEAU=a2 limite à un niveau, VOIX_PART=0/4 partage le travail entre plusieurs lancements (700 Mo de mémoire chacun, 2 Go avec --refaire).

Whisper connaît les mots de la langue et corrige ce défaut sans le dire. Ici, un modèle écrit les sons un par un, sans connaître les mots,
et on les compare à la prononciation donnée par espeak-ng. Il faut : pip install onnxruntime, apt install espeak-ng, et dans
~/dl/models/phonemes/ les fichiers model.onnx (onnx/model_quantized.onnx) et vocab.json de onnx-community/wav2vec2-lv-60-espeak-cv-ft-ONNX.
"""
import json, os, re, subprocess, sys, unicodedata
import numpy as np
import onnxruntime as ort

import voix
from nombres import spoken
from prononciation import RELAY

SEUIL = .8  # note à partir de laquelle un mot est à refaire : tout son en trop vaut 3, le reste sert à classer les prises
CLASSES = {'V': 'aeiouyøœɛɔɑɐəɜɪʊʌæɒɯʏɵɨʉɚɤ', 'S': 'pbtdkɡgqʔc', 'F': 'fvszʃʒθðxχʁhɣçβɕʑʝħʕɸ', 'N': 'mnŋɲɴ', 'L': 'lɹrɾʎwjɥɫʀɭɻʋ'}
CLASS = {c: k for k, s in CLASSES.items() for c in s}
VOICED = {'b': 'p', 'd': 't', 'ɡ': 'k', 'g': 'k', 'v': 'f', 'z': 's', 'ʒ': 'ʃ', 'ð': 'θ', 'ʁ': 'χ', 'ɣ': 'x'}
CLOSE = [{'w', 'u'}, {'w', 'ʊ'}, {'w', 'o'}, {'j', 'i'}, {'ɥ', 'y'}, {'j', 'ɪ'}, {'ɥ', 'u'}, {'β', 'b'}, {'β', 'w'}, {'v', 'b'}, {'ð', 'd'}, {'θ', 't'}, {'ʃ', 't'},
         {'ʎ', 'j'}, {'ɲ', 'j'}, {'ʎ', 'ʒ'}, {'v', 'w'}, {'m', 'b'}, {'n', 'd'}, {'l', 'd'}, {'ɾ', 'd'}, {'s', 't'}, {'ʝ', 'd'}, {'ʝ', 'ʒ'}, {'ʝ', 'j'}]
UNVOICED = set('ptkcfsʃθxχçhʔq')
R = set('ʁχrɾɹʀhx')


def sounds(s):
    return [c for c in unicodedata.normalize('NFD', s) if c in CLASS]


def expected(lang, text):
    v = 'en-us' if lang == 'en' else lang
    text = spoken(lang, text)
    out = subprocess.run(['espeak-ng', '-v', v, '-q', '--ipa', re.sub(r'[?!¿¡….]', '', text)], capture_output=True, text=True, check=True).stdout
    return sounds(re.sub(r'\([a-z-]+\)', '', out).replace('\n', ' '))


def cost(a, b):
    if a == b:
        return 0
    if VOICED.get(a, a) == VOICED.get(b, b):
        return .15
    if CLASS[a] == CLASS[b]:
        return .4 if CLASS[a] in 'VNL' else .6
    return .3 if a in R and b in R else .4 if {a, b} in CLOSE else 1.1


def align(want, got, gap=.75):
    """Le meilleur alignement : la distance, et la suite d'opérations (m : même place, d : son oublié, i : son en trop)."""
    D = [[(j * gap, 'i') for j in range(len(got) + 1)]]
    for i, a in enumerate(want, 1):
        D.append([(i * gap, 'd')])
        for j, b in enumerate(got, 1):
            D[i].append(min((D[i - 1][j - 1][0] + cost(a, b), 'm'), (D[i - 1][j][0] + gap, 'd'), (D[i][j - 1][0] + gap, 'i')))
    i, j, ops = len(want), len(got), []
    while i or j:
        o = D[i][j][1]
        ops.append(o); i -= o != 'i'; j -= o != 'd'
    return D[-1][-1][0], ops[::-1]


def missing(want, heard):
    """Les consonnes propres à la langue qu'on n'entend pas : « fille » lu « file », « nuit » lu « ni », le z espagnol lu « s »."""
    got, n = sounds(heard), 0
    for c, near in (('θ', 'θð'), ('ɲ', 'ɲ'), ('ʎ', 'ʎjʝɟʒ'), ('j', 'jiʝ')):
        found = sum(g in near for g in got) + (c == 'ɲ' and 'n j' in heard)
        n += max(0, want.count(c) - found)
    return n + ('yi' in ''.join(want) and not re.search('[yvwbøu]ː?[iɪj]', ''.join(got)))


def voice_before(x, want, sr=16000):
    """Mesure sans modèle : la voix (en ms) placée avant la première consonne sourde. 0 s'il n'y en a pas."""
    n, h, lo, hi = int(.03 * sr), int(.01 * sr), sr // 400, sr // 70
    if not want or want[0] not in UNVOICED or len(x) < n:
        return 0
    F = [x[i:i + n] - x[i:i + n].mean() for i in range(0, len(x) - n, h)]
    top, on = max(np.sqrt(np.mean(f ** 2)) for f in F), []
    for f in F:
        c = np.correlate(f, f, 'full')[n - 1:]
        on.append(np.sqrt(np.mean(f ** 2)) >= .03 * top and c[lo:hi].max() > .45 * c[0])
    runs = []
    for i, v in enumerate(on):
        if v and runs and i - runs[-1][1] < 3:
            runs[-1][1] = i + 1
        elif v:
            runs.append([i, i + 1])
    runs = [b - a for a, b in runs if b - a >= 3]
    voiced = [c not in UNVOICED for c in want]
    return runs[0] * 10 if len(runs) > sum(b and not a for a, b in zip([False] + voiced, voiced)) else 0


class Ear:
    def __init__(self, folder=voix.MODELS + 'phonemes/'):
        o = ort.SessionOptions(); o.intra_op_num_threads = voix.THREADS
        self.run = ort.InferenceSession(folder + 'model.onnx', o, providers=['CPUExecutionProvider'])
        self.names = {v: k for k, v in json.load(open(folder + 'vocab.json')).items()}

    def hear(self, x):
        z = np.zeros(4000, np.float32)
        x = np.concatenate([z, x, z]); x = (x - x.mean()) / np.sqrt(x.var() + 1e-7)
        ids = self.run.run(None, {self.run.get_inputs()[0].name: x[None].astype(np.float32)})[0][0].argmax(-1)
        names = [self.names[int(k)] for i, k in enumerate(ids) if i == 0 or k != ids[i - 1]]
        return ' '.join(n for n in names if n[0] != '<' and n != '|')

    def grade(self, x, sr, want):
        """(note, sons en trop au début, à la fin, ce qu'on entend) ; 0 est parfait."""
        x = resample(x, sr)
        heard = self.hear(x)
        d, ops = align(want, sounds(heard))
        start = next((i for i, o in enumerate(ops) if o != 'i'), len(ops))
        end = next((i for i, o in enumerate(ops[::-1]) if o != 'i'), 0)
        lost = bool(want) and bool(ops) and (ops[0] == 'd' or (ops[-1] == 'd' and CLASS[want[-1]] in 'SFN'))
        early = 60 <= voice_before(x, want) <= 200
        return round(3 * (start > 0) + 3 * (end > 0) + 1.5 * early + 1.5 * lost + 2 * d / max(1, len(want)), 2), start, end, heard

    def rank(self, x, sr, want):
        """Pour choisir entre deux prises : la note, plus 1,2 par consonne propre à la langue qui manque."""
        g = self.grade(x, sr, want)
        return (round(g[0] + 1.2 * missing(want, g[3]), 2), *g[1:])


def resample(x, sr):
    n = int(len(x) * 16000 / sr)
    if sr > 16000:  # filtre simple contre le repliement
        X = np.fft.rfft(x); X[int(len(X) * 16000 / sr):] = 0; x = np.fft.irfft(X, len(x))
    return np.interp(np.arange(n) * sr / 16000, np.arange(len(x)), x).astype(np.float32)


def main(lang, redo):
    level = os.environ.get('VOIX_NIVEAU')
    part, parts = map(int, os.environ.get('VOIX_PART', '0/1').split('/'))
    words = sorted({(c['key'], c['text']) for c in json.load(open('build/clips.json')) if c['lang'] == lang and c['kind'] != 'sentence' and (level is None or c['level'] == level)})[part::parts]
    ear, say, rows, done = Ear(), None, [], 0
    for key, text in words:
        p = f'build/audio/{lang}/{key}.mp3'
        if not os.path.exists(p):
            continue
        want = expected(lang, text)
        now = ear.grade(voix.load(p), 24000, want)
        if now[0] < SEUIL and not missing(want, now[3]):
            continue
        best = (ear.rank(voix.load(p), 24000, want) if redo else now, None, 0)
        if redo and lang in voix.RELAIS:
            say = say or [voix.engine(lang, True), voix.engine(lang)]
            read, own = spoken(lang, text), voix.VOICES[lang][0]
            other, usual = RELAY.get(lang, {}).get(read, read), voix.respelled(lang, text) or read
            other = voix.silent_r(other) if lang == 'fr' else other
            cap = lambda t, end: t[0].upper() + t[1:].rstrip('.!?…') + end
            # la voix de relais d'abord, puis la voix de la langue : sa dixième prise est souvent propre
            takes = [(0, cap(t, '.'), voix.RELAIS[lang], v) for t, v in dict.fromkeys([(read, .8), (read, .85), (read, .75), (read, .8)] if lang == 'de' else [(read, .9), (other, .9), (other, 1.0), (other, .85)])]
            takes += [(1, t, own, v) for v in ((.7, .65, .6) if lang == 'de' else (.9, 1.0, .8)) for t in (usual + '.', usual, cap(usual, ' !'), usual + '…')]
            for who, t, sid, speed in takes:
                x, sr = say[who](t, sid, speed)
                x = voix.clean(x, sr)
                if len(x) < .15 * sr:
                    continue
                if voix.ends_open(lang, text) and voix.hiss(x, sr)[0] >= voix.HISS:
                    x = voix.cut_hiss(x, sr)
                g = ear.rank(x, sr, want)
                if g[0] < best[0][0]:
                    best = (g, x, sr)
                if g[0] < .3:
                    break
            if best[1] is not None:
                voix.write(best[1], best[2], p); done += 1
        rows.append({'cle': key, 'texte': text, 'avant': now, 'apres': best[0]})
        print(lang, text, '|', *now, '→', *best[0], flush=True)
    json.dump(rows, open(f'build/bords-{lang}{"" if parts == 1 else f".{part}"}.json', 'w'), ensure_ascii=False)
    print(lang, len(words), 'mots,', len(rows), 'touchés,', done, 'refaits', flush=True)


if __name__ == '__main__':
    for l in [a for a in sys.argv[1:] if not a.startswith('--')]:
        main(l, '--refaire' in sys.argv)
