import { AUDIO } from '../content/generated/audio';
import { clipHash, type Lang } from '../content/types';

const clips: Partial<Record<Lang, Record<string, [number, number, number]>>> = {};

/** Where the voice of a text is: which sound pack, from which byte, over what length. */
export function findClip(lang: Lang, text: string) {
  const key = clipHash(text);
  const c = (clips[lang] ??= AUDIO[lang].clips())[key];
  if (!c) {
    if (process.env.EXPO_PUBLIC_ESSAIS) console.error(`voix absente ${lang} : ${text}`);
    return null;
  }
  return { key: `${lang}-${key}`, pack: AUDIO[lang].packs[c[0]], start: c[1], length: c[2] };
}

export const VOICE_LOCALE: Record<Lang, string> = { fr: 'fr-FR', es: 'es-ES', it: 'it-IT', de: 'de-DE', en: 'en-US', ar: 'ar-SA' };
export const SLOW = 0.72;
