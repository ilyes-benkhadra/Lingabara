"""Fabrique les sons de l'app. Tout est synthétisé ici : lames de bois et kalimba, sans aucun échantillon extérieur.

    python tools/sons.py        (écrit assets/sounds/*.mp3, demande numpy et ffmpeg)
"""
import os
import subprocess
import wave

import numpy as np

SR = 44100
ROOT = os.path.join(os.path.dirname(__file__), '..')
NOTES = {'C': 0, 'D': 2, 'E': 4, 'F': 5, 'G': 7, 'A': 9, 'B': 11}


def hz(n):
    """'G5' ou 'F#4' en fréquence."""
    return 440 * 2 ** ((NOTES[n[0]] + (1 if '#' in n else 0) + 12 * (int(n[-1]) + 1) - 69) / 12)


def pluck(f, dur=0.9, bright=1.0, wood=1.0):
    """Lame de kalimba : fondamentale longue, partiels inharmoniques courts, petit choc de bois."""
    t = np.arange(int(SR * dur)) / SR
    y = np.sin(2 * np.pi * f * t) * np.exp(-t * 5.2)
    y += 0.34 * bright * np.sin(2 * np.pi * f * 2.003 * t) * np.exp(-t * 9)
    y += 0.16 * bright * np.sin(2 * np.pi * f * 5.42 * t) * np.exp(-t * 26)
    y += 0.30 * wood * np.sin(2 * np.pi * (f * 0.5 * t + 5 * np.exp(-t * 90) / 90)) * np.exp(-t * 55)
    a = int(SR * 0.0025)
    y[:a] *= np.linspace(0, 1, a)
    return y


def drop(f0, f1, dur, k=30, amp=1.0):
    """Goutte d'eau : une note qui glisse."""
    t = np.arange(int(SR * dur)) / SR
    f = f1 + (f0 - f1) * np.exp(-t * k)
    y = np.sin(2 * np.pi * np.cumsum(f) / SR) * np.exp(-t * 14)
    a = int(SR * 0.003)
    y[:a] *= np.linspace(0, 1, a)
    return amp * y


def mix(parts, tail=0.25, room=0.18):
    n = int(SR * (max(t + len(y) / SR for t, y, _ in parts) + tail))
    out = np.zeros(n)
    for t, y, g in parts:
        i = int(SR * t)
        out[i:i + len(y)] += g * y
    for d, g in ((0.031, 1.0), (0.047, 0.7), (0.071, 0.5), (0.113, 0.3)):  # petite pièce
        k = int(SR * d)
        out[k:] += room * g * out[:-k]
    out *= 0.82 / np.max(np.abs(out))
    f = int(SR * 0.08)
    out[-f:] *= np.linspace(1, 0, f)
    return out


def run(notes, step, gain=1.0, start=0.0, **k):
    return [(start + i * step, pluck(hz(n), **k), gain) for i, n in enumerate(notes)]


SOUNDS = {
    'tap': mix([(0, drop(720, 420, 0.09, 60), 1)], 0.02, 0.05),
    'carte': mix([(0, drop(500, 760, 0.12, 40), 0.8), (0.05, drop(760, 900, 0.09, 50), 0.4)], 0.03, 0.08),
    # juste : quarte montante puis octave légère, la réponse arrive avant qu'on y pense
    'juste': mix([(0, pluck(hz('D5'), 0.5), 0.7), (0.085, pluck(hz('A5'), 0.9, 1.1), 1), (0.17, pluck(hz('D6'), 0.8, 0.6, 0.2), 0.35)]),
    # faux : deux notes basses et rondes, sans agressivité
    'faux': mix([(0, pluck(hz('F4'), 0.5, 0.3, 1.4), 1), (0.13, pluck(hz('C#4'), 0.7, 0.2, 1.4), 0.9)], 0.1, 0.1),
    'etape': mix(run(['A4', 'D5', 'F#5'], 0.09)),
    'refaire': mix(run(['F#5', 'D5', 'E5'], 0.13, bright=0.5)),
    'lecon': mix(run(['D5', 'F#5', 'A5', 'B5'], 0.1) + [(0.5, pluck(hz(n), 1.5), g) for n, g in (('D4', .7), ('A4', .6), ('D5', .7), ('F#5', .6), ('D6', .8))]
                 + [(0.62, drop(900, 1500, 0.2, 18), 0.16), (0.74, drop(1100, 1900, 0.2, 18), 0.12)], 0.4),
    'unite': mix(run(['D5', 'A5', 'F#5', 'B5', 'A5', 'D6'], 0.105) + [(0.72, pluck(hz(n), 1.7), g) for n, g in (('G4', .7), ('B4', .6), ('D5', .6), ('G5', .6))]
                 + [(1.05, pluck(hz(n), 1.9), g) for n, g in (('D4', .8), ('A4', .6), ('F#5', .6), ('A5', .6), ('D6', .8))]
                 + [(1.2 + i * .09, drop(900 + 200 * i, 1500 + 260 * i, .2, 18), .13) for i in range(4)], 0.5),
    'niveau': mix(run(['D5', 'E5', 'F#5', 'A5', 'B5', 'D6'], 0.09) + [(0.66 + i * .34, pluck(hz(n), 2.0), .55) for i, c in
                 enumerate((('G4', 'B4', 'D5', 'B5'), ('A4', 'C#5', 'E5', 'C#6'), ('D4', 'A4', 'F#5', 'A5', 'D6'))) for n in c]
                 + run(['A5', 'D6', 'F#6', 'A6'], 0.085, 0.4, 1.5, wood=0.1) + [(1.6 + i * .08, drop(800 + 220 * i, 1500 + 280 * i, .22, 18), .12) for i in range(6)], 0.6),
}

if __name__ == '__main__':
    out = os.path.join(ROOT, 'assets', 'sounds')
    os.makedirs(out, exist_ok=True)
    for name, y in SOUNDS.items():
        wav = os.path.join(out, f'{name}.wav')
        with wave.open(wav, 'wb') as w:
            w.setnchannels(1); w.setsampwidth(2); w.setframerate(SR)
            w.writeframes((y * 32767).astype('<i2').tobytes())
        subprocess.run(['ffmpeg', '-y', '-loglevel', 'error', '-i', wav, '-b:a', '96k', os.path.join(out, f'{name}.mp3')], check=True)
        os.remove(wav)
        print(f'{name:8} {len(y) / SR:.2f} s  crête {np.max(np.abs(y)):.2f}')
