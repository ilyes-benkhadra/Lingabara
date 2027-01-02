import type { Lang } from '../content/types';
import { plain, stripHarakat } from './text';

// In Spanish, Italian and Arabic, the verb can do without a subject, but "Yo vivo aquí" is as good as "Vivo aquí".
// When the answer to write starts the sentence, we therefore also accept the verb with its pronoun.

type Person = 'je' | 'tu' | 'il' | 'elle' | 'nous' | 'vous' | 'ils' | 'elles';
/** The pronouns of a grammatical person, and the form the verb must have: "Me gusta" translates "J'aime", but is not in the first person. */
type Rule = [pronouns: string[], verb: RegExp];

const RULES: Partial<Record<Lang, Record<Person, Rule>>> = {
  es: {
    je: [['yo'], /([oéí]|oy|^he|^fui|^hice|^tuve|^quisiera|[aeiu]ría)$/], tu: [['tú'], /s(te)?$/], il: [['él'], /[aeéíó]$/], elle: [['ella'], /[aeéíó]$/],
    nous: [['nosotros', 'nosotras'], /mos$/], ils: [['ellos'], /n$/], elles: [['ellas'], /n$/],
    vous: [['usted', 'ustedes', 'vosotros', 'vosotras'], /([aeé]|n|is)$/],
  },
  it: {
    je: [['io'], /(o|rei)$/], tu: [['tu'], /i$/], il: [['lui'], /[aeèàò]$/], elle: [['lei'], /[aeèàò]$/],
    nous: [['noi'], /mo$/], vous: [['voi', 'lei'], /[aeèà]$/], ils: [['loro'], /no$/], elles: [['loro'], /no$/],
  },
  ar: {
    je: [['أنا'], /^[أآ]|ت$/], tu: [['أنت'], /^ت|ت$/], il: [['هو'], /^ي|^زال$/], elle: [['هي'], /^ت|ت$/],
    nous: [['نحن'], /^ن|نا$/], vous: [['أنتم', 'أنت'], /^ت.*(ون|ين)$|تم$/], ils: [['هم'], /(ون|وا)$/], elles: [['هن'], /ن$/],
  },
};
const PERSON = /^(?:est-ce qu(?:e |'))?(je |j'|tu |il |elle |on |nous |vous |ils |elles )/;
const INVERTED = /-(je|tu|t-il|il|t-elle|elle|t-on|on|nous|vous|ils|elles)\b/;
/** "Il pleut", "il y a", "il est midi": this "il" refers to nobody. */
const NOBODY = /^(?:est-ce qu')?il (?:n'|ne )?(?:faut|y a|fait|pleut|neige|est (?:déjà )?(?:\d|une? |deux|trois|quatre|cinq|six|sept|huit|neuf|dix|onze|midi|minuit|tôt|tard|possible|important|interdit|nécessaire))/;
/** Words that slip in before the verb. */
const BEFORE = /^(?:no|non|me|te|se|nos|os|lo|la|le|los|las|les|mi|ti|si|ci|vi|li|لا|لم|لن|سوف|ما) /;
/** "Me duele", "mi piace": the subject is the thing, not the person. */
const THING = /^(?:no |non )?(?:me|te|le|nos|os|les|mi|ti|ci|vi|gli|le) /;

/** An adverb follows the subject without changing form: "Ella siempre llega a tiempo". */
const ADVERB = /^(?:siempre|nunca|ya|también|sempre|già|anche|دائما|أحيانا|كثيرا|عادة)$/;
/** "Me gustaría", "عندي", "يجب": these phrases do not have the person as their subject. */
const NO_SUBJECT = /^(?:gust|encant|duel|piac|عند|لدي|لدى|علي|يجب|اسم|ل(?:ي|ك|ه|ها|نا|هم)$)/;

/** The correct answers of a sentence to complete, with and without a subject pronoun. `before`: the start of the sentence; `translation`: its translation. */
export function withSubject(lang: Lang, before: string, translation: string, answers: string[]): string[] {
  const rules = RULES[lang];
  const said = plain(translation).toLowerCase().replace(/’/g, "'").trim();
  if (!rules || /\p{L}/u.test(before) || NOBODY.test(said)) return answers;
  const who = (said.match(PERSON) ?? said.match(INVERTED))?.[1].replace(/^t-/, '').trim();
  if (!who) return answers;
  const [pronouns, form] = rules[(who === "j'" ? 'je' : who === 'on' ? 'nous' : who) as Person];
  const third = who === 'il' || who === 'elle';
  const named = new Set(Object.values(rules).flatMap(([p]) => p));
  const more = answers.flatMap((a) => {
    let verb = stripHarakat(a).toLowerCase();
    if (named.has(verb.split(' ')[0]) || BEFORE.test(`${verb} `) && !verb.includes(' ') || third && THING.test(verb)) return [];
    while (BEFORE.test(verb)) verb = verb.replace(BEFORE, '');
    verb = verb.split(' ')[0].replace(/^س(?=[أتين])/, '');
    return !NO_SUBJECT.test(verb) && (form.test(verb) || ADVERB.test(verb)) ? pronouns.map((p) => `${p} ${a}`) : [];
  });
  return [...answers, ...more];
}
