import { getLocales } from 'expo-localization';
import type { Base, Lang } from './content/types';
import { baseOf } from './content/types';
import type { Estimate } from './engine/progress';
import { useApp } from './state/store';

/** Tant qu'aucune langue n'est choisie, on suit celle du téléphone. */
export const deviceBase = (): Base => (getLocales()[0]?.languageCode === 'fr' ? 'fr' : 'en');

/** Langue des explications et des boutons : l'anglais pour apprendre le français, sinon le français. */
export function useBase(): Base {
  const lang = useApp((s) => s.lang);
  return lang ? baseOf(lang) : deviceBase();
}

/** L('Continuer', 'Continue') rend le texte dans la bonne langue. */
export function useL() {
  const b = useBase();
  return (fr: string, en: string) => (b === 'fr' ? fr : en);
}

export const LANG_NAMES: Record<Lang, { fr: string; en: string; own: string }> = {
  fr: { fr: 'Français', en: 'French', own: 'Français' },
  es: { fr: 'Espagnol', en: 'Spanish', own: 'Español' },
  it: { fr: 'Italien', en: 'Italian', own: 'Italiano' },
  de: { fr: 'Allemand', en: 'German', own: 'Deutsch' },
  en: { fr: 'Anglais', en: 'English', own: 'English' },
  ar: { fr: 'Arabe', en: 'Arabic', own: 'العربية' },
};

export const levelName = (l: Estimate, b: Base) => (l === 'A0' ? (b === 'fr' ? 'Débutant' : 'Beginner') : l);

export function minutes(seconds: number, b: Base): string {
  const m = Math.round(seconds / 60);
  if (m < 60) return `${m} min`;
  const h = Math.floor(m / 60);
  const r = m % 60;
  return b === 'fr' ? `${h} h${r ? ` ${String(r).padStart(2, '0')}` : ''}` : `${h} h${r ? ` ${r} min` : ''}`;
}

/** 19 Mo, 1,2 Mo : on arrondit toujours vers le haut. */
export function megabytes(bytes: number, b: Base): string {
  const mb = bytes / 1_000_000;
  const n = mb >= 10 ? String(Math.ceil(mb)) : (Math.ceil(mb * 10) / 10).toFixed(1).replace('.0', '');
  return b === 'fr' ? `${n.replace('.', ',')} Mo` : `${n} MB`;
}
