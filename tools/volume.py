"""Met toutes les voix au même volume : -16 LUFS (norme BS.1770), crêtes sous -1 dBTP, sans saturation.

    python tools/volume.py            met au niveau les sons de build/audio qui n'y sont pas
    python tools/volume.py --mesurer  mesure les sons livrés et ceux de build/audio, sans rien changer

Un son déjà au niveau n'est pas touché : relancer la commande ne réencode rien.
"""
import glob, json, os, sys
from concurrent.futures import ProcessPoolExecutor
import numpy as np
from scipy.ndimage import minimum_filter1d
from scipy.signal import lfilter, resample_poly

LOUDNESS = -16.0
CEILING = 10 ** (-2 / 20)  # avant l'encodage : le mp3 remonte un peu les crêtes, elles restent sous -1 dB
NEAR = .7                  # un son à moins de 0,7 LU de la cible est laissé tel quel


def k_weight(x, sr):
    """Les deux filtres de la norme, recalculés pour la fréquence du son."""
    k, q = np.tan(np.pi * 1681.974450955533 / sr), .7071752369554196
    vh = 10 ** (3.999843853973347 / 20); vb = vh ** .4996667741545416
    a0 = 1 + k / q + k * k
    x = lfilter([(vh + vb * k / q + k * k) / a0, 2 * (k * k - vh) / a0, (vh - vb * k / q + k * k) / a0], [1, 2 * (k * k - 1) / a0, (1 - k / q + k * k) / a0], x)
    k, q = np.tan(np.pi * 38.13547087602444 / sr), .5003270373238773
    a0 = 1 + k / q + k * k
    return lfilter([1, -2, 1], [1, 2 * (k * k - 1) / a0, (1 - k / q + k * k) / a0], x)


def loudness(x, sr):
    """Volume intégré en LUFS. Un son de moins de 0,4 s est mesuré sur toute sa durée."""
    y = k_weight(np.asarray(x, np.float64), sr) ** 2
    n, h = int(.4 * sr), int(.1 * sr)
    if len(y) <= n:
        p = np.array([y.mean()]) if len(y) else np.array([0.])
    else:
        c = np.concatenate([[0], np.cumsum(y)])
        i = np.arange(0, len(y) - n + 1, h)
        p = (c[i + n] - c[i]) / n
    lufs = lambda v: -.691 + 10 * np.log10(max(v, 1e-12))
    p = p[p > 10 ** ((-70 + .691) / 10)]
    if not len(p):
        return -99.
    p = p[p > p.mean() * .1]
    return lufs(p.mean())


def true_peak(x):
    return float(np.abs(resample_poly(np.asarray(x, np.float64), 4, 1)).max()) if len(x) else 0.


def limit(x, sr, ceiling=CEILING):
    """Baisse en douceur les seules crêtes qui dépassent : pas de saturation."""
    over = np.abs(resample_poly(x, 4, 1))[:4 * len(x)].reshape(-1, 4).max(1)
    n = int(.004 * sr) | 1
    need = minimum_filter1d(np.minimum(1, ceiling / np.maximum(over, 1e-9)), 2 * n + 1)
    w = np.hanning(2 * n + 3)[1:-1]
    gain = np.convolve(np.pad(need, n, mode='edge'), w / w.sum(), 'valid')
    return x * gain


def level(x, sr, target=LOUDNESS):
    """Le même son à -16 LUFS."""
    x = np.asarray(x, np.float64)
    if loudness(x, sr) < -60:
        return x.astype(np.float32)
    db, y = target - loudness(x, sr), x
    for _ in range(6):
        y = limit(x * 10 ** (db / 20), sr)
        gap = target - loudness(y, sr)
        if abs(gap) < .1:
            break
        db += gap
    return y.astype(np.float32)


def measure(path):
    from voix import load
    x = load(path)
    return path, loudness(x, 24000), 20 * np.log10(max(true_peak(x), 1e-6)), len(x) / 24000


def write(x, sr, path):
    """Enregistre le son à -16 LUFS. L'encodage déplace un peu le volume : on relit, et on corrige."""
    from voix import load, save
    aim = LOUDNESS
    for _ in range(4):
        save(level(x, sr, aim), sr, path)
        gap = LOUDNESS - loudness(load(path), 24000)
        if abs(gap) < .2:
            break
        aim += gap


def adjust(path):
    from voix import load
    x = load(path)
    if abs(loudness(x, 24000) - LOUDNESS) <= NEAR and true_peak(x) <= 10 ** (-.9 / 20):
        return 0
    write(x, 24000, path)
    return 1


def table(rows):
    print(f"{'langue':8}{'sons':>7}{'moyenne':>9}{'5 %':>7}{'95 %':>7}{'min':>7}{'max':>7}{'crête max':>11}")
    langs = sorted({p.split('/')[-2] for p, *_ in rows})
    for l in [*langs, 'tout'] if len(langs) > 1 else langs:
        r = [x for x in rows if l in ('tout', x[0].split('/')[-2])]
        v, c = np.array([x[1] for x in r]), max(x[2] for x in r)
        print(f'{l:8}{len(r):7}{v.mean():9.1f}{np.percentile(v, 5):7.1f}{np.percentile(v, 95):7.1f}{v.min():7.1f}{v.max():7.1f}{c:11.1f}')


if __name__ == '__main__':
    names = [a for a in sys.argv[1:] if not a.startswith('--')] or ['*']
    files = sorted(f for n in names for f in glob.glob(f'build/audio/{n}/*.mp3'))
    with ProcessPoolExecutor() as pool:
        if '--mesurer' not in sys.argv:
            print(sum(pool.map(adjust, files, chunksize=20)), 'sons remis au niveau sur', len(files))
        table(list(pool.map(measure, files, chunksize=20)))
