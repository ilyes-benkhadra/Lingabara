import Svg, { Circle, Path, Rect } from 'react-native-svg';
import { C } from './theme';

export type IconName =
  | 'path' | 'cards' | 'tips' | 'friends' | 'me' | 'speaker' | 'slow' | 'check' | 'cross' | 'lock' | 'back' | 'close' | 'next' | 'down'
  | 'flame' | 'clock' | 'gear' | 'plus' | 'trash' | 'swap' | 'flag' | 'star' | 'delete' | 'search' | 'soon' | 'eye';

/** Icônes dessinées pour l'app : trait rond et épais, lisible en petit. */
export function Icon({ name, size = 26, color = C.ink, fill }: { name: IconName; size?: number; color?: string; fill?: string }) {
  const s = { stroke: color, strokeWidth: 2.4, strokeLinecap: 'round', strokeLinejoin: 'round', fill: 'none' } as const;
  return (
    <Svg width={size} height={size} viewBox="0 0 24 24" accessibilityElementsHidden importantForAccessibility="no-hide-descendants">
      {name === 'path' && <><Path {...s} d="M6 20c5 0 4-5 7-6s6-1 6-5-4-5-8-5" /><Circle cx="6" cy="20" r="1.6" fill={color} /><Circle {...s} cx="8" cy="4.4" r="2.2" fill={fill ?? 'none'} /></>}
      {name === 'cards' && <><Rect {...s} x="3.5" y="7.5" width="12" height="13" rx="2.6" fill={fill ?? 'none'} /><Path {...s} d="M8 4.2 18 3.5a2.4 2.4 0 0 1 2.5 2.2l.7 9.6" /></>}
      {name === 'tips' && <><Path {...s} fill={fill ?? 'none'} d="M4 5.5c3-1.4 5.500-1 8 .8 2.500-1.800 5-2.200 8-.8v13c-3-1.300-5.500-1-8 .8-2.500-1.800-5-2.100-8-.8z" /><Path {...s} d="M12 6.500v12" /></>}
      {name === 'friends' && <><Circle {...s} cx="9" cy="8" r="3.600" fill={fill ?? 'none'} /><Path {...s} d="M2.800 20c.3-4 2.800-6 6.200-6s5.900 2 6.200 6" /><Path {...s} d="M15.800 4.800a3.500 3.500 0 0 1 0 6.500M18.200 14.700c1.900.8 2.900 2.600 3 5.300" /></>}
      {name === 'me' && <><Circle {...s} cx="12" cy="8" r="4" fill={fill ?? 'none'} /><Path {...s} d="M4.500 20.500c.5-4.300 3.400-6.500 7.500-6.500s7 2.200 7.500 6.500" /></>}
      {name === 'speaker' && <><Path {...s} fill={fill ?? 'none'} d="M4 9.500h3.500L12 5.500v13l-4.500-4H4z" /><Path {...s} d="M15.500 9.200c1.300 1.700 1.300 3.900 0 5.600M18.300 6.500c2.700 3.200 2.700 7.800 0 11" /></>}
      {name === 'slow' && <><Path {...s} d="M3.500 16.500h11.500c3 0 5-2 5-4.500S18.200 8 16.200 8" /><Path {...s} fill={fill ?? 'none'} d="M4.500 16.500c0-5 2.800-8 6.200-8s5.800 3 5.800 8" /><Path {...s} d="M7 16.500V19M13.500 16.500V19" /></>}
      {name === 'check' && <Path {...s} strokeWidth={3.200} d="M5 12.800 10 17.500 19.500 7" />}
      {name === 'cross' && <Path {...s} strokeWidth={3.200} d="M6.500 6.500l11 11M17.500 6.500l-11 11" />}
      {name === 'close' && <Path {...s} strokeWidth={2.800} d="M6 6l12 12M18 6 6 18" />}
      {name === 'lock' && <><Rect {...s} x="5" y="10.500" width="14" height="10" rx="2.600" fill={fill ?? 'none'} /><Path {...s} d="M8 10.500V8a4 4 0 0 1 8 0v2.500" /></>}
      {name === 'back' && <Path {...s} strokeWidth={2.800} d="M15 5l-7 7 7 7" />}
      {name === 'next' && <Path {...s} strokeWidth={2.800} d="M9 5l7 7-7 7" />}
      {name === 'down' && <Path {...s} strokeWidth={2.800} d="M5 9l7 7 7-7" />}
      {name === 'flame' && <><Circle cx="12" cy="13.500" r="7.500" fill={fill ?? C.yuzu} stroke={color} strokeWidth={2.200} /><Path {...s} d="M12 6c0-2 1.200-3.500 3.500-3.500C15.500 4.800 14.200 6 12 6z" fill={C.leafEdge} /></>}
      {name === 'clock' && <><Circle {...s} cx="12" cy="12" r="8.500" fill={fill ?? 'none'} /><Path {...s} d="M12 7.500V12l3 2" /></>}
      {name === 'gear' && <><Path {...s} d="M4 7h9M17.500 7H20M4 17h2.500M11 17h9" /><Circle {...s} cx="15.200" cy="7" r="2.300" fill={fill ?? 'none'} /><Circle {...s} cx="8.800" cy="17" r="2.300" fill={fill ?? 'none'} /></>}
      {name === 'plus' && <Path {...s} strokeWidth={3} d="M12 5v14M5 12h14" />}
      {name === 'trash' && <Path {...s} d="M4.500 7h15M9.500 7V4.500h5V7M6.500 7l.8 12.500h9.400L17.500 7M10.200 11v5M13.800 11v5" />}
      {name === 'swap' && <Path {...s} d="M7 4 3.500 7.500 7 11M3.500 7.500H17M17 13l3.500 3.500L17 20M20.500 16.500H7" />}
      {name === 'flag' && <><Path {...s} d="M6 21V4" /><Path {...s} fill={fill ?? 'none'} d="M6 4.500c4-2 7 2 12 0v8.500c-5 2-8-2-12 0z" /></>}
      {name === 'star' && <Path {...s} fill={fill ?? 'none'} d="M12 3.500l2.600 5.400 5.900.8-4.300 4.100 1 5.900L12 16.900l-5.200 2.800 1-5.900L3.500 9.700l5.900-.8z" />}
      {name === 'delete' && <><Path {...s} d="M8.500 5.500H20v13H8.500L3 12z" /><Path {...s} d="M11.500 9.500l5 5M16.500 9.500l-5 5" /></>}
      {name === 'search' && <><Circle {...s} cx="10.500" cy="10.500" r="6.500" /><Path {...s} d="M15.500 15.500 20.500 20.500" /></>}
      {name === 'soon' && <><Path {...s} d="M7 3.500h10M7 20.500h10M8 3.500c0 5 8 5.500 8 8.500s-8 3.500-8 8.500M16 3.500c0 5-8 5.500-8 8.500s8 3.500 8 8.500" /></>}
      {name === 'eye' && <><Path {...s} d="M2.500 12c2.500-4.300 5.700-6.500 9.500-6.500s7 2.200 9.500 6.500c-2.500 4.300-5.700 6.500-9.500 6.500S5 16.300 2.500 12z" /><Circle cx="12" cy="12" r="2.800" fill={color} /></>}
    </Svg>
  );
}
