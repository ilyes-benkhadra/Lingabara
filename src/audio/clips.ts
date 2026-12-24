import { AUDIO } from '../content/generated/audio';
import { clipHash, type Lang } from '../content/types';
import { hasPack } from './download';

const clips: Partial<Record<Lang, Record<string, number[]>>> = {};

/** Où se trouve la voix d'un texte : quel paquet de sons, à partir de quel octet, sur quelle longueur. Rien si son niveau n'est pas téléchargé. */
export function findClip(lang: Lang, text: string) {
  const key = clipHash(text);
  const c = (clips[lang] ??= AUDIO[lang].clips())[key];
  if (!c) {
    if (process.env.EXPO_PUBLIC_ESSAIS) console.error(`voix absente ${lang} : ${text}`);
    return null;
  }
  for (let i = 0; i < c.length; i += 3) {
    const pack = AUDIO[lang].packs[c[i]];
    if (hasPack(pack)) return { key: `${lang}-${key}`, pack, start: c[i + 1], length: c[i + 2] };
  }
  return null;
}

export const VOICE_LOCALE: Record<Lang, string> = { fr: 'fr-FR', es: 'es-ES', it: 'it-IT', de: 'de-DE', en: 'en-US', ar: 'ar-SA' };
export const SLOW = 0.72;
