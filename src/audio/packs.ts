// Les paquets de voix téléchargés, rangés sur le téléphone. La version pour navigateur est dans packs.web.ts.
import { Directory, File, Paths } from 'expo-file-system';
import { VOICES_URL } from '../config';
import type { HostedPack } from '../content/types';

export const packUrl = (p: HostedPack) => `${VOICES_URL}/voix-${p.level.toLowerCase()}/${p.file}`;

// Le dossier des documents, et pas le cache : le téléphone n'y fait jamais le ménage tout seul, la voix reste là sans internet.
const home = () => new Directory(Paths.document, 'voix');
const folder = (p: HostedPack) => new Directory(home(), p.level.toLowerCase());
export const packFile = (p: HostedPack) => new File(folder(p), p.file);

/** Les extraits déjà sortis de leur paquet pour être lus. Le téléphone peut les effacer, ils se refont. */
export const clipsFolder = () => new Directory(Paths.cache, 'voix');

const drop = (x: File | Directory) => { if (x.exists) x.delete(); };

/** Parmi tous les paquets que cette version de l'app connaît, ceux qui sont là et entiers. Le reste du dossier est effacé. */
export async function savedPacks(known: HostedPack[]): Promise<HostedPack[]> {
  if (!home().exists) return [];
  const byName = new Map(known.map((p) => [packFile(p).name, p]));
  const found: HostedPack[] = [];
  for (const level of home().list()) {
    if (!(level instanceof Directory)) continue;
    for (const f of level.list()) {
      const p = f instanceof File ? byName.get(f.name) : undefined;
      if (p && f.size === p.size) found.push(p);
      else drop(f);
    }
  }
  return found;
}

/** Un paquet n'est rangé sous son nom qu'une fois entier et vérifié : une coupure ne laisse jamais un paquet abîmé. */
export async function savePack(p: HostedPack, onBytes: (n: number) => void, signal: AbortSignal): Promise<void> {
  folder(p).create({ intermediates: true, idempotent: true });
  const partial = () => new File(folder(p), `${p.file}.part`);
  // Aux essais automatiques, le réseau est trop rapide pour annuler ou couper à temps : on laisse passer deux secondes par paquet.
  if (process.env.EXPO_PUBLIC_ESSAIS) await new Promise((r) => setTimeout(r, 2000));
  try {
    const got = await File.downloadFileAsync(packUrl(p), partial(), { idempotent: true, signal, onProgress: (e) => onBytes(e.bytesWritten) });
    if (signal.aborted) throw new Error('annulé');
    if (got.size !== p.size || got.md5 !== p.md5) throw new Error(`paquet abîmé : ${p.file}`);
    got.moveSync(packFile(p), { overwrite: true });
  } finally {
    drop(partial());
  }
}

export async function removePacks(packs: HostedPack[]): Promise<void> {
  for (const p of packs) drop(packFile(p));
  drop(clipsFolder());
}

export const freeSpace = () => Paths.availableDiskSpace;
