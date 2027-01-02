/** Colors and sizes. Only one yellow: it always shows the next thing to do. */
export const C = {
  ink: '#17334B',
  soft: '#486378',
  faint: '#6C8496',
  paper: '#F5FAFD',
  white: '#FFFFFF',
  mist: '#E3F1FA',
  sky: '#C3E1F5',
  sky2: '#A5D0EE',
  blue: '#86C3EA',
  blueEdge: '#5A9FCB',
  deep: '#2C6E9F',
  line: '#D3E4EF',
  yuzu: '#FFD873',
  yuzuEdge: '#E2B03A',
  yuzuSoft: '#FFF3CF',
  leaf: '#CDECDD',
  leafEdge: '#8CCBAC',
  leafInk: '#1A5B43',
  coral: '#FBD9D3',
  coralEdge: '#E9A69B',
  coralInk: '#8A3023',
} as const;

export const R = { s: 12, m: 18, l: 26 } as const;
export const F = {
  title: 'Gabarito_700Bold',
  titleMid: 'Gabarito_600SemiBold',
  body: 'AtkinsonHyperlegibleNext_400Regular',
  bodyBold: 'AtkinsonHyperlegibleNext_700Bold',
  ar: 'LingabaraNaskh_500Medium',
  arBold: 'LingabaraNaskh_700Bold',
  /** In the input field, which has no set line height, the original font with all its room. */
  arInput: 'NotoNaskhArabic_500Medium',
} as const;

/** Maximum content width, for tablets and the web. */
export const MAX = 560;
/** Margin on each side of a page. */
export const GUTTER = 20;
/** Arabic mixed with French is written larger, to be just as easy to read. */
export const ARABIC_SIZE = 1.38;
