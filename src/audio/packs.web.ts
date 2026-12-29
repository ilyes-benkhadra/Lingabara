// La version pour navigateur, qui sert aux essais : les paquets sont gardés par le navigateur.
import { VOICES_URL } from '../config';
import type { HostedPack } from '../content/types';

const packUrl = (p: HostedPack) => `${VOICES_URL}/voix-${p.level.toLowerCase()}/${p.file}`;
const store = () => caches.open('voix');

export async function savedPacks(known: HostedPack[]): Promise<HostedPack[]> {
  const c = await store();
  const byUrl = new Map(known.map((p) => [packUrl(p), p]));
  const found: HostedPack[] = [];
  for (const r of await c.keys()) {
    const p = byUrl.get(r.url);
    if (p) found.push(p);
    else await c.delete(r);
  }
  return found;
}

export async function savePack(p: HostedPack, onBytes: (n: number) => void, signal: AbortSignal): Promise<void> {
  const r = await fetch(packUrl(p), { signal });
  if (!r.ok || !r.body) throw new Error(`voix ${p.id} : ${r.status}`);
  const reader = r.body.getReader();
  const parts: Uint8Array<ArrayBuffer>[] = [];
  let n = 0;
  for (let x = await reader.read(); !x.done; x = await reader.read()) {
    parts.push(x.value);
    onBytes((n += x.value.length));
  }
  if (n !== p.size) throw new Error(`paquet abîmé : ${p.file}`);
  await (await store()).put(packUrl(p), new Response(new Blob(parts)));
}

export async function packBytes(p: HostedPack): Promise<ArrayBuffer> {
  const r = await (await store()).match(packUrl(p));
  if (!r) throw new Error(`voix ${p.id} absente`);
  return r.arrayBuffer();
}

export async function removePacks(packs: HostedPack[]): Promise<void> {
  const c = await store();
  for (const p of packs) await c.delete(packUrl(p));
}

export const freeSpace = () => Infinity;
