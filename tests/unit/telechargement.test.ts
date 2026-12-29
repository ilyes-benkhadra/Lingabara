// Le téléchargement des voix d'un niveau, avec un faux téléphone et un faux réseau.
import { beforeEach, describe, expect, test, vi } from 'vitest';
import type { HostedPack } from '../../src/content/types';

const net = vi.hoisted(() => ({ asked: [] as string[], disk: new Set<string>(), room: Infinity, down: () => false as boolean, hang: false }));
const kept = vi.hoisted(() => new Map<string, string>());

vi.mock('@react-native-async-storage/async-storage', () => ({
  default: { getItem: async (k: string) => kept.get(k) ?? null, setItem: async (k: string, v: string) => { kept.set(k, v); } },
}));
vi.mock('../../src/content/generated/audio', () => {
  const packs = (lang: string) => [
    { id: `a1-${lang}-u01`, lang, level: 'A1', size: 5_000_000, module: 1 },
    ...['A2', 'B1'].flatMap((level) => [1, 2, 3].map((u) => ({ id: `${level}-${lang}-u0${u}`, lang, level, size: 1_000_000, file: `${lang}-u0${u}.pack`, md5: 'x' }))),
  ];
  const clips = () => ({});
  return { AUDIO: Object.fromEntries(['fr', 'es', 'it', 'de', 'en', 'ar'].map((l) => [l, { clips, packs: packs(l) }])) };
});
vi.mock('../../src/audio/packs', () => ({
  savedPacks: async (known: HostedPack[]) => known.filter((p) => net.disk.has(p.id)),
  savePack: async (p: HostedPack, onBytes: (n: number) => void, signal: AbortSignal) => {
    net.asked.push(p.id);
    onBytes(p.size / 2);
    if (net.hang) await new Promise((_, no) => signal.addEventListener('abort', () => no(new Error('annulé'))));
    if (net.down()) throw new Error('réseau');
    await Promise.resolve();
    if (signal.aborted) throw new Error('annulé');
    net.disk.add(p.id);
  },
  removePacks: async (packs: HostedPack[]) => { for (const p of packs) net.disk.delete(p.id); },
  freeSpace: () => net.room,
}));

type Voices = typeof import('../../src/audio/download');
/** Rouvre l'app : la mémoire vive est vide, le téléphone a gardé ses fichiers. */
const open = async (): Promise<Voices> => {
  vi.resetModules();
  const v = await import('../../src/audio/download');
  await v.loadVoices();
  return v;
};

beforeEach(() => {
  vi.useFakeTimers();
  Object.assign(net, { asked: [], room: Infinity, down: () => false, hang: false });
  net.disk.clear();
  kept.clear();
});

describe('téléchargement des voix', () => {
  test('le A1 est toujours là, le A2 non', async () => {
    const v = await open();
    expect(v.voicesReady('es', 'A1')).toBe(true);
    expect(v.voicesReady('es', 'A2')).toBe(false);
    expect([...v.mutedLevels('es')]).toEqual(['A2', 'B1']);
  });

  test('un seul niveau, dans une seule langue, et il reste là quand on rouvre l\'app', async () => {
    let v = await open();
    await v.download('es', 'A2');
    expect(net.asked).toEqual(['A2-es-u01', 'A2-es-u02', 'A2-es-u03']);
    expect(v.levelVoices('es', 'A2')).toMatchObject({ size: 3_000_000, got: 3_000_000, running: false, trouble: null });
    net.down = () => true;
    v = await open();
    expect(v.voicesReady('es', 'A2')).toBe(true);
    expect(v.voicesReady('es', 'B1')).toBe(false);
    expect(v.voicesReady('it', 'A2')).toBe(false);
  });

  test('une petite coupure passe inaperçue', async () => {
    const v = await open();
    let n = 0;
    net.down = () => ++n === 2;
    const d = v.download('es', 'A2');
    await vi.advanceTimersByTimeAsync(1500);
    await d;
    expect(v.voicesReady('es', 'A2')).toBe(true);
    expect(net.asked.filter((x) => x === 'A2-es-u02').length).toBe(2);
  });

  test('une longue coupure garde ce qui est arrivé, même app fermée, et la reprise ne prend que le reste', async () => {
    let v = await open();
    net.down = () => net.disk.size >= 2;
    const d = v.download('es', 'A2');
    await vi.advanceTimersByTimeAsync(5000);
    await d;
    expect(v.levelVoices('es', 'A2')).toMatchObject({ got: 2_000_000, running: false, trouble: 'reseau' });
    v = await open();
    expect(v.levelVoices('es', 'A2')).toMatchObject({ got: 2_000_000, trouble: null });
    net.down = () => false;
    net.asked = [];
    await v.download('es', 'A2');
    expect(net.asked).toEqual(['A2-es-u03']);
    expect(v.voicesReady('es', 'A2')).toBe(true);
  });

  test('une connexion qui ne répond plus est vue comme une coupure', async () => {
    const v = await open();
    net.hang = true;
    const d = v.download('es', 'A2');
    await vi.advanceTimersByTimeAsync(70_000);
    await d;
    expect(net.asked.length).toBe(3);
    expect(v.levelVoices('es', 'A2').trouble).toBe('reseau');
  });

  test('annuler arrête tout de suite et garde les paquets arrivés', async () => {
    const v = await open();
    net.disk.add('A2-es-u01');
    await v.loadVoices();
    net.hang = true;
    const d = v.download('es', 'A2');
    expect(v.levelVoices('es', 'A2')).toMatchObject({ running: true, got: 1_500_000 });
    v.cancelDownload();
    await d;
    expect(v.levelVoices('es', 'A2')).toMatchObject({ running: false, got: 1_000_000, trouble: null });
    expect(net.asked).toEqual(['A2-es-u02']);
  });

  test('un seul téléchargement à la fois', async () => {
    const v = await open();
    net.hang = true;
    const first = v.download('es', 'A2');
    net.hang = false;
    await Promise.all([first, v.download('it', 'A2')]);
    expect(v.voicesReady('it', 'A2')).toBe(true);
    expect(v.levelVoices('es', 'A2')).toMatchObject({ running: false, got: 0, trouble: null });
  });

  test('pas assez de place : rien n\'est téléchargé, et on le dit', async () => {
    const v = await open();
    net.room = 10_000_000;
    await v.download('es', 'A2');
    expect(net.asked).toEqual([]);
    expect(v.levelVoices('es', 'A2').trouble).toBe('place');
  });

  test('supprimer un niveau ne touche ni aux autres niveaux ni aux autres langues, et se retient', async () => {
    let v = await open();
    await v.download('es', 'A2');
    await v.download('es', 'B1');
    await v.download('it', 'A2');
    await v.removeVoices('es', 'A2');
    expect([...net.disk].sort()).toEqual(['A2-it-u01', 'A2-it-u02', 'A2-it-u03', 'B1-es-u01', 'B1-es-u02', 'B1-es-u03']);
    v = await open();
    expect(v.voicesReady('es', 'A2')).toBe(false);
    expect(v.wasRemoved('es', 'A2')).toBe(true);
    await v.download('es', 'A2');
    expect(v.wasRemoved('es', 'A2')).toBe(false);
  });
});
