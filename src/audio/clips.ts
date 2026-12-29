import { AUDIO } from '../content/generated/audio';
import { baseOf, clipHash, meaningClip, type Lang } from '../content/types';

const clips: Partial<Record<Lang, Record<string, [number, number, number]>>> = {};

/**
 * Où se trouve la voix d'un texte : quel paquet de sons, à partir de quel octet, sur quelle longueur.
 * `meaning` : le texte est une traduction, dite dans la langue des explications.
 */
export function findClip(lang: Lang, text: string, meaning = false) {
  const key = clipHash(meaning ? meaningClip(baseOf(lang), text) : text);
  const c = (clips[lang] ??= AUDIO[lang].clips())[key];
  if (!c) {
    if (process.env.EXPO_PUBLIC_ESSAIS) console.error(`voix absente ${lang} : ${text}`);
    return null;
  }
  return { key: `${lang}-${key}`, pack: AUDIO[lang].packs[c[0]], start: c[1], length: c[2] };
}

export const VOICE_LOCALE: Record<Lang, string> = { fr: 'fr-FR', es: 'es-ES', it: 'it-IT', de: 'de-DE', en: 'en-US', ar: 'ar-SA' };
export const SLOW = 0.72;
