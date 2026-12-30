"""Phrases qui commencent par une voyelle qu'on ne devrait pas entendre : « E… Rendez le dossier ».

    VOIX_NIVEAU=b1 python tools/debuts.py fr            liste les cas dans build/debuts-fr.json
    VOIX_NIVEAU=b1 python tools/debuts.py fr --refaire  réenregistre ceux de la liste : première prise propre, sinon la moins gênante

Même modèle que bords.py (écriture des sons entendus). Seule la première seconde et demie est écoutée. VOIX_PART=0/4 partage la recherche.
"""
import glob, json, os, sys, zlib
import numpy as np

import voix
from bords import Ear, expected, resample, sounds
from nombres import spoken

VOWELS = set('aeiouyɐɑɒæɔəɚɘɛɜɤɨɪʊʉʌøœɵɯ')


def extra(ear, x, sr, want):
    """La voyelle entendue avant la première consonne, ou rien."""
    got = sounds(ear.hear(resample(x[:int(1.5 * sr)], sr)))
    return bool(got) and got[0][0] in VOWELS


def look(lang):
    level, (part, parts) = os.environ.get('VOIX_NIVEAU'), map(int, os.environ.get('VOIX_PART', '0/1').split('/'))
    ear, out, n = Ear(), [], 0
    for key, text in sorted({(c['key'], c['text']) for c in json.load(open('build/clips.json')) if c['lang'] == lang and c['kind'] == 'sentence' and level in (None, c['level'])})[part::parts]:
        want, p = expected(lang, text), f'build/audio/{lang}/{key}.mp3'
        if not want or want[0][0] in VOWELS or want[0][0] in 'jwʔ' or not os.path.exists(p):
            continue
        n += 1
        if extra(ear, voix.load(p), 24000, want):
            out.append([key, text])
    json.dump(out, open(f'build/debuts-{lang}{"" if parts == 1 else f".{part}"}.json', 'w'), ensure_ascii=False)
    print(lang, n, 'phrases,', len(out), 'avec une voyelle avant la première consonne', flush=True)


def redo(lang):
    ear, say, asr, left = Ear(), voix.engine(lang), voix.asr_engine(lang, 'small'), []
    rows = [tuple(r) for f in glob.glob(f'build/debuts-{lang}*.json') for r in json.load(open(f))]

    def heard(x, sr, text):
        st, z = asr.create_stream(), np.zeros(int(.4 * sr), np.float32)
        st.accept_waveform(sr, np.concatenate([z, x, z])); asr.decode_stream(st)
        return voix.score(lang, text, st.result.text.strip())

    for key, text in rows:
        p, want, plain = f'build/audio/{lang}/{key}.mp3', expected(lang, text), spoken(lang, text)
        read, v = voix.respelled(lang, text) or plain, voix.VOICES[lang]
        sid = v[zlib.crc32(key.encode()) % len(v)]
        base = heard(voix.load(p), 24000, plain)
        for who, speed in [(sid, s) for s in (.95, .89, 1.0, .85, .98, .82, 1.04)] + [(o, s) for o in v if o != sid for s in (.92, 1.0, .85)]:
            x, sr = say(read, who, speed)
            x = voix.clean(x, sr)
            if len(x) and not extra(ear, x, sr, want) and not (voix.ends_open(lang, text) and voix.hiss(x, sr)[0] >= voix.HISS) and heard(x, sr, plain) >= base - .03:
                voix.write(x, sr, p)
                break
        else:
            left.append([key, text])
    json.dump(left, open(f'build/debuts-{lang}.reste.json', 'w'), ensure_ascii=False)
    print(lang, len(rows), 'phrases,', len(rows) - len(left), 'refaites, restent :', [t for _, t in left], flush=True)


if __name__ == '__main__':
    for l in [a for a in sys.argv[1:] if not a.startswith('--')]:
        (redo if '--refaire' in sys.argv else look)(l)
