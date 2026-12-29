import type { Lang } from '../content/types';

export const HARAKAT = /[\u064B-\u0652\u0670\u0640]/g;
export const stripHarakat = (s: string) => s.replace(HARAKAT, '');
/** Retire les étoiles qui marquent le mot étudié. */
export const plain = (s: string) => s.replace(/\*/g, '');
/** Mots des indications, en français ou en anglais : « sans pluriel », « au singulier », « feminine »… */
const HINT = /^(?:aux?|du|sans|avec|toujours|surtout|souvent|parfois|seulement|aussi|pluriel|singulier|féminin|masculin|neutre|invariable|article|ou|et|no|with|without|always|mostly|often|usually|only|also|plural|singular|feminine|masculine|neuter|or|and|the)$/i;
const isHint = (s: string) => s.split(/\s+/).every((w) => HINT.test(w));
/**
 * Ce que la voix lit d'une forme utile : seulement ce qui est dans la langue étudiée. Rien pour « sans pluriel », « le lenzuola »
 * pour « pluriel : le lenzuola ». Une traduction se met entre parenthèses, elle n'est jamais lue.
 */
export function spokenForm(n: string): string {
  const all = n.replace(/\s*\([^)]*\)/g, '').trim();
  const parts = all.split(/\s*[;,،]\s*/).filter(Boolean);
  const said = parts.flatMap((p) => {
    const [label, form] = p.split(/\s+:\s+/);
    const x = form === undefined || !isHint(label) ? label : form;
    return isHint(x) ? [] : [x];
  });
  return said.join() === parts.join() ? all : said.join(', ');
}
/** Ce que la voix lit d'une traduction : sans les précisions entre parenthèses. */
export const spokenMeaning = (w: { g: string; gsay?: string }): string => w.gsay ?? w.g.replace(/\s*\([^)]*\)/g, '').trim();
export const isArabic = (s: string) => /[\u0600-\u06FF]/.test(s);

const ARTICLES: Record<Lang, RegExp> = {
  fr: /^(?:(?:les?|la|une?|des|du) |l')/,
  es: /^(?:el|la|los|las|una?|unos|unas) /,
  it: /^(?:(?:il|lo|la|i|gli|le|una?|uno) |l'|un')/,
  de: /^(?:der|die|das|den|dem|des|eine?|einen|einem|einer) /,
  en: /^(?:the|an?) /,
  ar: /^ال/,
};

/** Forme comparable d'une réponse : ni majuscule, ni ponctuation, mais les accents comptent. */
export function norm(lang: Lang, s: string): string {
  let x = s.normalize('NFC').toLowerCase()
    .replace(/[’‘`´]/g, "'")
    .replace(/[.,!?¿¡;:"«»“”…()،؟؛]/g, ' ')
    .replace(/[-‐‑–—]/g, ' ');
  if (lang === 'ar') x = stripHarakat(x).replace(/[أإٱآ]/g, 'ا');
  if (lang === 'de') x = x.replace(/ß/g, 'ss').replace(/ä/g, 'ae').replace(/ö/g, 'oe').replace(/ü/g, 'ue');
  return x.replace(/\s+/g, ' ').replace(/' /g, "'").trim();
}

export function splitArticle(lang: Lang, s: string): [string, string] {
  const x = norm(lang, s);
  const m = x.match(ARTICLES[lang]);
  return m && x.length > m[0].length + 1 ? [m[0], x.slice(m[0].length)] : ['', x];
}

/** Les sens d'une traduction, sans article ni précision : « la classe, le cours » donne classe et cours. */
export const meanings = (base: Lang, g: string): string[] =>
  g.replace(/\([^)]*\)/g, '').split(',').map((x) => splitArticle(base, x)[1].replace(/^(se |s')/, '')).filter(Boolean);

const noAccent = (s: string) => s.normalize('NFD').replace(/[\u0300-\u036f]/g, '');

/**
 * Deux écritures d'un même mot, justes l'une et l'autre : orthographe britannique et américaine, rectifications françaises
 * de 1990 (« sûr », « mûr » et « dû » gardent leur accent), formes en un ou deux mots. Elles comptent pareil dans toutes les questions écrites.
 */
const SPELLINGS: Record<Lang, [RegExp, string][]> = {
  fr: [
    [/œ/g, 'oe'], [/æ/g, 'ae'], [/î/g, 'i'], [/û(?!r?(?: |$))/g, 'u'], [/(^|[ '])clef/g, '$1clé'], [/évén/g, 'évèn'], [/oignon/g, 'ognon'],
    [/week end/g, 'weekend'], [/pique nique/g, 'piquenique'], [/porte monnaie/g, 'portemonnaie'], [/tee shirt/g, 't shirt'],
    [/e mail/g, 'email'], [/basket ball/g, 'basketball'], [/foot ball/g, 'football'],
  ],
  es: [
    [/(^| )sólo( |$)/g, '$1solo$2'], [/(^| )é(st[eao]s?|s[eao]s?)( |$)/g, '$1e$2$3'], [/(^| )aquél/g, '$1aquel'],
    [/setiembre/g, 'septiembre'], [/(^| )a (?:dónde|donde)( |$)/g, '$1adónde$2'], [/(^| )en seguida/g, '$1enseguida'],
    [/quizás/g, 'quizá'], [/video/g, 'vídeo'], [/futbol/g, 'fútbol'], [/período/g, 'periodo'], [/e mail/g, 'email'],
  ],
  it: [
    [/buon giorno/g, 'buongiorno'], [/buona sera/g, 'buonasera'], [/buona notte/g, 'buonanotte'], [/dopo domani/g, 'dopodomani'],
    [/week end/g, 'weekend'], [/ciliege/g, 'ciliegie'], [/iogurt/g, 'yogurt'], [/e mail/g, 'email'], [/(^| )t shirt/g, '$1tshirt'], [/(^| )th[eè]( |$)/g, '$1tè$2'],
  ],
  de: [
    [/zuhause/g, 'zu hause'], [/nachhause/g, 'nach hause'], [/tschuess/g, 'tschues'], [/jogurt/g, 'joghurt'], [/frisoer/g, 'friseur'],
    [/photo/g, 'foto'], [/spagetti/g, 'spaghetti'], [/portmonee/g, 'portemonnaie'], [/e mail/g, 'email'],
  ],
  en: [
    [/(^| )(col|neighb|fav|flav|hon|lab|hum|harb|rum|behavi)our/g, '$1$2or'], [/(^| )(cent|theat|met|lit|kilomet|centimet)re(s?)( |$)/g, '$1$2er$3$4'],
    [/(^| )grey/g, '$1gray'], [/(travel|cancel|model|label|jewel)l(ed|ing|er)/g, '$1$2'], [/jewellery/g, 'jewelry'], [/programme/g, 'program'],
    [/pyjama/g, 'pajama'], [/(organ|real|recogn|apolog|memor)is(e|ed|es|ing)( |$)/g, '$1iz$2$3'], [/practis/g, 'practic'], [/licence/g, 'license'],
    [/yoghurt/g, 'yogurt'], [/doughnut/g, 'donut'], [/(^| )okay( |$)/g, '$1ok$2'], [/cheque/g, 'check'], [/good night/g, 'goodnight'],
    [/good bye/g, 'goodbye'], [/e mail/g, 'email'], [/tee shirt/g, 't shirt'], [/(^| )tshirt/g, '$1t shirt'], [/ice cream/g, 'icecream'],
    [/(^| )per cent/g, '$1percent'], [/(^| )no one( |$)/g, '$1noone$2'],
    // formes courtes : « I'd like » et « I would like » se valent
    [/(^| )(won't)( |$)/g, '$1will not$3'], [/(^| )(can't|cannot)( |$)/g, '$1can not$3'], [/(^| )shan't/g, '$1shall not'], [/n't( |$)/g, ' not$1'],
    [/'m( |$)/g, ' am$1'], [/'re( |$)/g, ' are$1'], [/'ll( |$)/g, ' will$1'], [/'ve( |$)/g, ' have$1'], [/'d( |$)/g, ' would$1'],
    [/'s got( |$)/g, ' has got$1'], [/(^| )let's( |$)/g, '$1let us$2'], [/(^| )(he|she|it|that|what|where|who|how|there|here|name)'s( |$)/g, '$1$2 is$3'],
  ],
  ar: [
    [/مئة/g, 'مائة'], [/مسئول/g, 'مسؤول'], [/شئون/g, 'شؤون'], [/انكليز/g, 'انجليز'], [/انجلترا/g, 'انكلترا'], [/اوربا/g, 'اوروبا'], [/اوربي/g, 'اوروبي'],
    [/موسيقا( |$)/g, 'موسيقى$1'], [/كيلوجرام/g, 'كيلوغرام'], [/(^| )جرام/g, '$1غرام'],
  ],
};
/** Forme d'une réponse où toutes les écritures justes d'un mot se confondent. */
export const spelled = (lang: Lang, s: string): string =>
  SPELLINGS[lang].reduce((x, [from, to]) => x.replace(from, to), lang === 'en' ? noAccent(norm(lang, s)) : norm(lang, s)).replace(/\s+/g, ' ').replace(/'$/, '').trim();

/** Ce qu'on entend d'un mot français : « fatigué » et « fatiguée », « seul » et « seule » ne se distinguent pas. */
const heard = (w: string) => w.replace(/[sx]$/, '').replace(/([éiu])e$/, '$1').replace(/[èe]re$/, 'er').replace(/([lr])\1?e$/, '$1').replace(/([éiu])s$/, '$1');
/** À la dictée, deux réponses justes qui s'entendent pareil comptent toutes les deux. */
export const soundsLike = (lang: Lang, a: string, b: string): boolean => {
  const [x, y] = [spelled(lang, a), spelled(lang, b)];
  return x === y || (lang === 'fr' && x.split(' ').map(heard).join(' ') === y.split(' ').map(heard).join(' '));
};

export type TypedResult = { ok: boolean; hint?: 'accent' | 'article' };

/** Corrige une réponse tapée. L'article peut manquer, sauf si la question porte dessus (`wrong`) ; un article faux est une faute. */
export function checkTyped(lang: Lang, typed: string, accepted: string[], wrong: string[] = []): TypedResult {
  const t = spelled(lang, typed);
  if (!t) return { ok: false };
  const [ta, tw] = splitArticle(lang, t);
  let hint: TypedResult['hint'];
  for (const a of accepted) {
    const n = spelled(lang, a);
    if (n === t) return { ok: true };
    const [aa, aw] = splitArticle(lang, n);
    if (aa && !ta && aw === t && !wrong.some((w) => spelled(lang, w) === t)) return { ok: true, hint: 'article' };
    if (aw === tw && ta && aa && ta !== aa) hint = 'article';
    else if (lang !== 'ar' && noAccent(n) === noAccent(t)) hint ??= 'accent';
  }
  return { ok: false, hint };
}

/**
 * La première lettre d'un mot à écrire dans une phrase, montrée pour qu'un synonyme juste ne soit pas compté faux.
 * Un premier mot d'une lettre (« à gauche ») et l'article arabe الـ ne distinguent rien : la lettre qui les suit vient avec.
 * Vide quand la réponse n'a qu'une lettre, elle la donnerait.
 */
export function firstLetter(lang: Lang, word: string): string {
  const w = lang === 'ar' ? stripHarakat(word) : word;
  const start = lang === 'ar' && /^ال\p{L}{2}/u.test(w) ? w.slice(0, 3) : w.match(/^(?:\p{L} )?\p{L}/u)?.[0] ?? '';
  return (w.match(/\p{L}/gu) ?? []).length > 1 ? start : '';
}

/** Coupe « Je *mange* du pain. » en trois morceaux : avant, mot marqué, après. */
export function splitMarked(s: string): [string, string, string] {
  const a = s.indexOf('*');
  const b = s.indexOf('*', a + 1);
  return a < 0 || b < 0 ? [s, '', ''] : [s.slice(0, a), s.slice(a + 1, b), s.slice(b + 1)];
}

/** Phrase à trou complétée, le mot trouvé entre étoiles. Après une élision, le mot suivant est collé : « l'*eau* », mais « un po' di sale ». */
export const fill = ([before, after]: [string, string], word: string): string =>
  `${before}*${word}*${/['’]$/.test(word) && !/^po['’]$/.test(word) ? after.replace(/^ (?=[aeiouyhàâéèêëîïôûœ])/i, '') : after}`;

/** Mots d'une phrase, sans la ponctuation du bord. */
export const tokens = (s: string) =>
  plain(s).split(/\s+/).map((w) => w.replace(/^[¿¡«"“(]+|[.,!?…»"”);:،؟؛]+$/g, '')).filter(Boolean);
