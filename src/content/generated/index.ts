// Fichier généré par scripts/build-content.ts. Ne pas modifier à la main.
import type { Course, Lang, LevelId, PlacementBank, PlannedLevel } from '../types';

export const COURSES: Record<Lang, Partial<Record<LevelId, () => Course>>> = {
  fr: { A1: () => require('./a1.fr.json'), A2: () => require('./a2.fr.json'), B1: () => require('./b1.fr.json') },
  es: { A1: () => require('./a1.es.json'), A2: () => require('./a2.es.json'), B1: () => require('./b1.es.json') },
  it: { A1: () => require('./a1.it.json'), A2: () => require('./a2.it.json'), B1: () => require('./b1.it.json') },
  de: { A1: () => require('./a1.de.json'), A2: () => require('./a2.de.json'), B1: () => require('./b1.de.json') },
  en: { A1: () => require('./a1.en.json'), A2: () => require('./a2.en.json'), B1: () => require('./b1.en.json') },
  ar: { A1: () => require('./a1.ar.json'), A2: () => require('./a2.ar.json'), B1: () => require('./b1.ar.json') },
};

export const PLACEMENT: Record<Lang, () => PlacementBank> = {
  fr: () => require('./placement.fr.json'),
  es: () => require('./placement.es.json'),
  it: () => require('./placement.it.json'),
  de: () => require('./placement.de.json'),
  en: () => require('./placement.en.json'),
  ar: () => require('./placement.ar.json'),
};

export const PROGRAMME: PlannedLevel[] = require('./programme.json');
