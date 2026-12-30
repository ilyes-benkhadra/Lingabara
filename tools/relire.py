"""Après bords.py --refaire : relit avec Whisper les mots refaits et met leur note à jour dans build/voix-<langue>.json.

    python tools/relire.py fr <dossier>   <dossier> contient les sons d'avant (<clé>.mp3)

Un mot refait que le logiciel ne comprend plus du tout, alors qu'il comprenait l'ancien, reprend son ancien son.
"""
import glob, json, shutil, sys
import numpy as np

import voix
from nombres import spoken

lang, before = sys.argv[1:3]
small, turbo = voix.asr_engine(lang, 'small'), voix.asr_engine(lang, 'turbo')


def heard(path, text):
    x, best = voix.load(path), (-1, '')
    for asr in (small, turbo):
        st, z = asr.create_stream(), np.zeros(9600, np.float32)
        st.accept_waveform(24000, np.concatenate([z, x, z])); asr.decode_stream(st)
        got = st.result.text.strip()
        best = max(best, (round(voix.score(lang, text, got), 2), got))
        if best[0] >= .99:
            break
    return best


done, back, low = {}, 0, []
for f in [f'build/voix-{lang}.json', *sorted(glob.glob(f'build/voix-{lang}.?.json'))]:
    done.update(json.load(open(f)))
rows = [r for f in glob.glob(f'build/bords-{lang}*.json') for r in json.load(open(f)) if r['apres'] != r['avant']]
for r in rows:
    k, text = r['cle'], spoken(lang, r['texte'])
    new = heard(f'build/audio/{lang}/{k}.mp3', text)
    if new[0] < .85:
        old = heard(f'{before}/{k}.mp3', text)
        if old[0] > new[0] + .1:
            shutil.copyfile(f'{before}/{k}.mp3', f'build/audio/{lang}/{k}.mp3'); new = old; back += 1
    if new[0] < .99:
        low.append((r['texte'], *new))
    done.setdefault(k, {'t': r['texte'], 'k': 'word'}).update(s=new[0], h=new[1])
json.dump(done, open(f'build/voix-{lang}.json', 'w'), ensure_ascii=False)
print(lang, len(rows), 'relus,', back, 'anciens remis,', len(low), 'mal reconnus :', low, flush=True)
