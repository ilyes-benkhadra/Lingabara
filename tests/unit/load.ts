import fs from 'node:fs';
import path from 'node:path';
import { LANGS, type Course, type Lang, type PlacementBank, type PlannedLevel } from '../../src/content/types';
import { buildIndex } from '../../src/engine/course';

const dir = path.resolve(import.meta.dirname, '../../src/content/generated');
const json = <T>(f: string): T => JSON.parse(fs.readFileSync(path.join(dir, f), 'utf8'));
export const course = (l: Lang) => json<Course>(`a1.${l}.json`);
export const bank = (l: Lang) => json<PlacementBank>(`placement.${l}.json`);
export const programme = () => json<PlannedLevel[]>('programme.json');
export const index = (l: Lang) => buildIndex(l, [course(l)]);
export { LANGS };
