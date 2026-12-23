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
      {name === 'tips' && <><Path {...s} fill={fill ?? 'none'} d="M4 5.5c3-1.4 5.5-1 8 .8 2.5-1.8 5-2.2 8-.8v13c-3-1.3-5.5-1-8 .8-2.5-1.8-5-2.1-8-.8z" /><Path {...s} d="M12 6.5v12" /></>}
      {name === 'friends' && <><Circle {...s} cx="9" cy="8" r="3.6" fill={fill ?? 'none'} /><Path {...s} d="M2.8 20c.3-4 2.8-6 6.2-6s5.9 2 6.2 6" /><Path {...s} d="M15.8 4.8a3.5 3.5 0 0 1 0 6.5M18.2 14.7c1.9.8 2.9 2.6 3 5.3" /></>}
      {name === 'me' && <><Circle {...s} cx="12" cy="8" r="4" fill={fill ?? 'none'} /><Path {...s} d="M4.5 20.5c.5-4.3 3.4-6.5 7.5-6.5s7 2.2 7.5 6.5" /></>}
      {name === 'speaker' && <><Path {...s} fill={fill ?? 'none'} d="M4 9.5h3.5L12 5.5v13l-4.5-4H4z" /><Path {...s} d="M15.5 9.2c1.3 1.7 1.3 3.9 0 5.6M18.3 6.5c2.7 3.2 2.7 7.8 0 11" /></>}
      {name === 'slow' && <><Path {...s} d="M3.5 16.5h11.5c3 0 5-2 5-4.5S18.2 8 16.2 8" /><Path {...s} fill={fill ?? 'none'} d="M4.5 16.5c0-5 2.8-8 6.2-8s5.8 3 5.8 8" /><Path {...s} d="M7 16.5V19M13.5 16.5V19" /></>}
      {name === 'check' && <Path {...s} strokeWidth={3.2} d="M5 12.8 10 17.5 19.5 7" />}
      {name === 'cross' && <Path {...s} strokeWidth={3.2} d="M6.5 6.5l11 11M17.5 6.5l-11 11" />}
      {name === 'close' && <Path {...s} strokeWidth={2.8} d="M6 6l12 12M18 6 6 18" />}
      {name === 'lock' && <><Rect {...s} x="5" y="10.5" width="14" height="10" rx="2.6" fill={fill ?? 'none'} /><Path {...s} d="M8 10.5V8a4 4 0 0 1 8 0v2.5" /></>}
      {name === 'back' && <Path {...s} strokeWidth={2.8} d="M15 5l-7 7 7 7" />}
      {name === 'next' && <Path {...s} strokeWidth={2.8} d="M9 5l7 7-7 7" />}
      {name === 'down' && <Path {...s} strokeWidth={2.8} d="M5 9l7 7 7-7" />}
      {name === 'flame' && <><Circle cx="12" cy="13.5" r="7.5" fill={fill ?? C.yuzu} stroke={color} strokeWidth={2.2} /><Path {...s} d="M12 6c0-2 1.2-3.5 3.5-3.5C15.5 4.8 14.2 6 12 6z" fill={C.leafEdge} /></>}
      {name === 'clock' && <><Circle {...s} cx="12" cy="12" r="8.5" fill={fill ?? 'none'} /><Path {...s} d="M12 7.5V12l3 2" /></>}
      {name === 'gear' && <><Path {...s} d="M4 7h9M17.5 7H20M4 17h2.5M11 17h9" /><Circle {...s} cx="15.2" cy="7" r="2.3" fill={fill ?? 'none'} /><Circle {...s} cx="8.8" cy="17" r="2.3" fill={fill ?? 'none'} /></>}
      {name === 'plus' && <Path {...s} strokeWidth={3} d="M12 5v14M5 12h14" />}
      {name === 'trash' && <Path {...s} d="M4.5 7h15M9.5 7V4.5h5V7M6.5 7l.8 12.5h9.4L17.5 7M10.2 11v5M13.8 11v5" />}
      {name === 'swap' && <Path {...s} d="M7 4 3.5 7.5 7 11M3.5 7.5H17M17 13l3.5 3.5L17 20M20.5 16.5H7" />}
      {name === 'flag' && <><Path {...s} d="M6 21V4" /><Path {...s} fill={fill ?? 'none'} d="M6 4.5c4-2 7 2 12 0v8.5c-5 2-8-2-12 0z" /></>}
      {name === 'star' && <Path {...s} fill={fill ?? 'none'} d="M12 3.5l2.6 5.4 5.9.8-4.3 4.1 1 5.9L12 16.9l-5.2 2.8 1-5.9L3.5 9.7l5.9-.8z" />}
      {name === 'delete' && <><Path {...s} d="M8.5 5.5H20v13H8.5L3 12z" /><Path {...s} d="M11.5 9.5l5 5M16.5 9.5l-5 5" /></>}
      {name === 'search' && <><Circle {...s} cx="10.5" cy="10.5" r="6.5" /><Path {...s} d="M15.5 15.5 20.5 20.5" /></>}
      {name === 'soon' && <><Path {...s} d="M7 3.5h10M7 20.5h10M8 3.5c0 5 8 5.5 8 8.5s-8 3.5-8 8.5M16 3.5c0 5-8 5.5-8 8.5s8 3.5 8 8.5" /></>}
      {name === 'eye' && <><Path {...s} d="M2.5 12c2.5-4.3 5.7-6.5 9.5-6.5s7 2.2 9.5 6.5c-2.5 4.3-5.7 6.5-9.5 6.5S5 16.3 2.5 12z" /><Circle cx="12" cy="12" r="2.8" fill={color} /></>}
    </Svg>
  );
}
