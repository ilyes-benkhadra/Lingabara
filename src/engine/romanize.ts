// Écrit un texte arabe vocalisé en lettres latines, pour aider à lire au début.
const C: Record<string, string> = {
  ب: 'b', ت: 't', ث: 'th', ج: 'j', ح: 'ḥ', خ: 'kh', د: 'd', ذ: 'dh', ر: 'r', ز: 'z', س: 's', ش: 'ch', ص: 'ṣ', ض: 'ḍ',
  ط: 'ṭ', ظ: 'ẓ', ع: 'ʿ', غ: 'gh', ف: 'f', ق: 'q', ك: 'k', ل: 'l', م: 'm', ن: 'n', ه: 'h', و: 'w', ي: 'y',
  ء: 'ʾ', أ: 'ʾ', إ: 'ʾ', ؤ: 'ʾ', ئ: 'ʾ',
};
const SUN = 'تثدذرزسشصضطظلن';
const FATHA = '\u064E', DAMMA = '\u064F', KASRA = '\u0650', SHADDA = '\u0651', SUKUN = '\u0652';
const AN = '\u064B', UN = '\u064C', IN = '\u064D', DAGGER = '\u0670';
const V: Record<string, string> = { [FATHA]: 'a', [DAMMA]: 'ou', [KASRA]: 'i', [AN]: 'an', [UN]: 'oun', [IN]: 'in' };
const LONG: Record<string, string> = { a: 'â', ou: 'oû', i: 'î' };

interface Letter { c: string; shadda: boolean; v: string; sukun: boolean; dagger: boolean }

function letters(word: string): Letter[] {
  const out: Letter[] = [];
  for (const ch of word) {
    const last = out[out.length - 1];
    if (ch === SHADDA) { if (last) last.shadda = true; }
    else if (ch === SUKUN) { if (last) last.sukun = true; }
    else if (ch === DAGGER) { if (last) last.dagger = true; }
    else if (V[ch]) { if (last) last.v = V[ch]; }
    else if (ch !== '\u0640') out.push({ c: ch, shadda: false, v: '', sukun: false, dagger: false });
  }
  return out;
}

/** Mots très courants dont la voyelle longue ne s'écrit pas. */
const HIDDEN: [RegExp, string][] = [
  [/^هَذَا$/, 'hâdhâ'], [/^هَذِهِ$/, 'hâdhihi'], [/^ذَلِكَ$/, 'dhâlika'], [/^لَكِنْ$/, 'lâkin'], [/^لَكِنَّ/, 'lâkinna'], [/^لِذَلِكَ$/, 'lidhâlika'], [/^اللهِ?$/, 'allâh'],
];

function word(w: string, first: boolean): string {
  for (const [re, r] of HIDDEN) if (re.test(w)) return r;
  const ls = letters(w);
  if (!ls.length) return ''; // de la ponctuation seule
  let out = '';
  let prevV = '';
  let i = 0;
  // article : ال, avec assimilation devant les lettres solaires ; و ف ب ك ل peuvent le précéder
  const article = (at: number) => ls[at]?.c === 'ا' && !ls[at].v && ls[at + 1]?.c === 'ل' && ls[at + 2]
    && (!ls[at + 1].v || (ls[at + 1].v === 'i' && ls[at + 2].c === 'ا'));
  const pre = ls.length > 3 && 'وفبك'.includes(ls[0].c) && ls[0].v && article(1) ? 1 : 0;
  if (pre) { out = C[ls[0].c] + ls[0].v; i = 1; }
  if (article(i)) {
    const next = ls[i + 2];
    const sun = SUN.includes(next.c) && next.shadda;
    out += (pre ? '' : 'a') + (sun ? C[next.c] : 'l') + '-';
    i += 2;
    next.shadda = false;
  } else if (ls[0].c === 'ل' && ls[0].v === 'i' && ls[1]?.c === 'ل' && !ls[1].v && ls[2]) { // لِلْـ : pour le
    const sun = SUN.includes(ls[2].c) && ls[2].shadda;
    out = 'li' + (sun ? C[ls[2].c] : 'l') + '-';
    i = 2;
    ls[2].shadda = false;
  } else if (ls[0].c === 'ا' && !ls[0].v && ls[1]?.c === 'ل' && ls[1].shadda) { // الَّذِي, الَّتِي
    out = 'a';
    i = 1;
  }
  for (; i < ls.length; i++) {
    const L = ls[i];
    const { c } = L;
    const start = out === '' || out.endsWith('-');
    if (c === 'آ') { out += start ? 'â' : 'ʾâ'; prevV = ''; continue; }
    if (c === 'ى') { out = lengthen(out, 'a'); prevV = ''; continue; }
    if (c === 'ة') { out += L.v ? 't' + L.v : ''; prevV = ''; continue; }
    if (c === 'ا') {
      if (start) { out += L.v || (first ? 'i' : ''); prevV = ''; continue; }
      if (prevV === 'a') out = lengthen(out, 'a');
      if (L.v === 'an') out += 'an';
      prevV = ''; continue;
    }
    if (c === 'و' && prevV === 'ou' && !L.v && !L.shadda) { out = lengthen(out, 'ou'); prevV = ''; continue; }
    if (c === 'ي' && prevV === 'i' && !L.v && !L.shadda) { out = lengthen(out, 'i'); prevV = ''; continue; }
    let k = C[c] ?? c;
    if (k === 'ʾ' && start) k = '';
    out += (L.shadda ? k.replace(/^(..?)$/, '$1$1') : k) + L.v;
    prevV = L.v;
    if (L.dagger) { out = L.v === 'a' ? lengthen(out, 'a') : out + 'â'; prevV = ''; }
    if (L.v === 'an' && ls[i + 1]?.c === 'ا') i++;
  }
  return out;
}
const lengthen = (s: string, v: string) => (s.endsWith(v) ? s.slice(0, -v.length) + LONG[v] : s + LONG[v]);

export function romanize(text: string): string {
  return text.replace(/\*/g, '').split(/(\s+)/).map((part, i) => {
    if (!/[\u0600-\u06FF]/.test(part)) return part;
    const m = part.match(/^([^\u0621-\u0652\u0670]*)(.*?)([^\u0621-\u0652\u0670]*)$/s)!;
    const end = m[3].replace('؟', '?').replace('،', ',').replace('؛', ';').replace('ـ', '');
    const r = word(m[2], true);
    return m[1] + (r === 'allâh' ? 'Allâh' : r) + end;
  }).join('');
}
