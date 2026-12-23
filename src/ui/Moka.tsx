import { useEffect, useState } from 'react';
import { AccessibilityInfo, Animated, Easing, Platform, View } from 'react-native';
import Svg, { Circle, Ellipse, G, Path } from 'react-native-svg';
import { MASCOT } from '../brand';

// Moka, dessiné pour cette app. Pour changer une pose, voir POSES tout en bas.
const FUR = '#BC8E66';
const SHADE = '#B08259';
const DARK = '#8E6547';
const LIGHT = '#D3AA83';
const INK = '#3B2A22';
const YUZU = '#FFD05A';
const LEAF = '#6FB48F';

const EYES = {
  sleepy: (
    <>
      <Path d="M123 69 Q124.5 61 132 60.5 Q139.5 61 139.5 68 Q139 76 131.5 76 Q124 76 123 69Z" fill={INK}/>
      <Circle cx="134.5" cy="67" r="2.2" fill="#fff"/>
      <Path d="M118 69 Q123 58.5 133 58.5 Q140 59 143 63" stroke={DARK} strokeWidth="4" fill="none" strokeLinecap="round"/>
    </>
  ),
  happy: (
    <>
      <Path d="M121 70 Q131 58 141 70" stroke={INK} strokeWidth="5" fill="none" strokeLinecap="round"/>
    </>
  ),
  closed: (
    <>
      <Path d="M121 65 Q131 73 141 65" stroke={INK} strokeWidth="4.5" fill="none" strokeLinecap="round"/>
    </>
  ),
  open: (
    <>
      <Ellipse cx="131" cy="66" rx="7" ry="8.5" fill={INK}/>
      <Circle cx="133.5" cy="63" r="2.5" fill="#fff"/>
    </>
  ),
  sad: (
    <>
      <Path d="M121 60 Q130 54 139 57" stroke={DARK} strokeWidth="4" fill="none" strokeLinecap="round"/>
      <Ellipse cx="131" cy="69" rx="6" ry="6.5" fill={INK}/>
      <Circle cx="130" cy="72" r="2" fill="#fff"/>
    </>
  ),
} as const;

const MOUTHS = {
  calm: (
    <>
      <Path d="M208 100 Q197 108 178 104" stroke={INK} strokeWidth="4" fill="none" strokeLinecap="round"/>
    </>
  ),
  smile: (
    <>
      <Path d="M207 98 Q196 114 172 103" stroke={INK} strokeWidth="4" fill="none" strokeLinecap="round"/>
    </>
  ),
  open: (
    <>
      <Path d="M206 98 Q192 104 172 101 Q174 118 189 118 Q203 117 206 98Z" fill={INK}/>
      <Path d="M180 112 Q188 107 197 111 Q193 118 188 118 Q183 117 180 112Z" fill="#E88F84"/>
    </>
  ),
  flat: (
    <>
      <Path d="M207 104 Q196 101 180 107" stroke={INK} strokeWidth="4" fill="none" strokeLinecap="round"/>
    </>
  ),
} as const;

type Eyes = keyof typeof EYES;
type Mouth = keyof typeof MOUTHS;

function Head({ eyes, mouth, ear = 0 }: { eyes: Eyes; mouth: Mouth; ear?: number }) {
  return (
    <>
      <G transform={`rotate(${ear} 104 40)`}>
      <Ellipse cx="105" cy="37" rx="10" ry="12" fill={DARK}/>
      </G>
      <Path d="M58 84 C56 52 82 38 112 38 C132 38 146 43 162 47 C172 49 186 47 198 51 C212 56 217 68 216 84 C215 104 208 119 184 123 C160 127 142 128 118 134 C84 142 60 118 58 84Z" fill={FUR}/>
      <Path d="M176 48.5 C186 47 192 48 198 51 C212 56 217 68 216 84 C215.5 92 214 99 211 105 C200 101 182 92 176 78 C172 68 172 56 176 48.5Z" fill={DARK}/>
      <Ellipse cx="205" cy="68" rx="4" ry="5.5" transform="rotate(-18 205 68)" fill={INK}/>
      <Ellipse cx="189" cy="63" rx="3.2" ry="5" transform="rotate(14 189 63)" fill={INK}/>
      <G transform={`rotate(${ear} 82 52)`}>
      <Ellipse cx="80" cy="47" rx="12.5" ry="14.5" fill={FUR}/>
      <Ellipse cx="81" cy="49" rx="6.5" ry="8.5" fill={DARK}/>
      </G>
      {EYES[eyes]}
      {MOUTHS[mouth]}
      <Circle cx="126" cy="22" r="17" fill={YUZU}/>
      <Path d="M116 13 Q121 8 128 9" stroke="#FFE59B" strokeWidth="4" fill="none" strokeLinecap="round"/>
      <Path d="M126 7 Q128 -5 143 -4 Q142 7 126 7Z" fill={LEAF}/>
    </>
  );
}

const BODIES = {
  assis: (
    <>
      <Path d="M60 86 C26 112 8 156 14 196 C17 214 30 220 48 220 L140 220 C160 220 166 206 164 190 C160 162 156 140 146 118Z" fill={FUR}/>
      <Path d="M92 220 C84 176 100 132 147 120 C157 142 161 166 164 190 C166 206 160 220 140 220Z" fill={LIGHT}/>
      <Path d="M22 208 C14 176 40 158 64 166 C88 174 92 200 84 220 L44 220 C32 220 24 216 22 208Z" fill={SHADE}/>
      <Path d="M46 212 q17.0 -14 34 0 v4 q0 5 -5 5 h-24 q-5 0 -5 -5z" fill={DARK}/>
      <Path d="M108 140 C104 168 106 196 106 214 L130 214 C130 192 134 168 136 146Z" fill={FUR}/>
      <Path d="M134 140 C134 168 138 196 140 214 L162 214 C162 192 160 168 154 138Z" fill={SHADE}/>
      <Path d="M104 212 q13.0 -14 26 0 v4 q0 5 -5 5 h-16 q-5 0 -5 -5z" fill={DARK}/>
      <Path d="M138 212 q13.0 -14 26 0 v4 q0 5 -5 5 h-16 q-5 0 -5 -5z" fill={DARK}/>
    </>
  ),
  bras: (
    <>
      <Path d="M60 86 C26 112 8 156 14 196 C17 214 30 220 48 220 L140 220 C160 220 166 206 164 190 C160 162 156 140 146 118Z" fill={FUR}/>
      <Path d="M92 220 C84 176 100 132 147 120 C157 142 161 166 164 190 C166 206 160 220 140 220Z" fill={LIGHT}/>
      <Path d="M22 208 C14 176 40 158 64 166 C88 174 92 200 84 220 L44 220 C32 220 24 216 22 208Z" fill={SHADE}/>
      <Path d="M46 212 q17.0 -14 34 0 v4 q0 5 -5 5 h-24 q-5 0 -5 -5z" fill={DARK}/>
      <Path d="M142 172 C160 166 178 158 190 148 C199 141 192 128 181 132 C166 138 148 142 134 146Z" fill={SHADE}/>
      <Ellipse cx="188" cy="139" rx="11" ry="10.5" fill={DARK}/>
      <Path d="M104 146 C112 168 132 182 152 180 C166 178 176 172 182 164 C188 155 178 146 170 151 C158 158 146 156 138 142Z" fill={FUR}/>
      <Ellipse cx="177" cy="158" rx="11" ry="10.5" fill={DARK}/>
    </>
  ),
  livre: (
    <>
      <Path d="M60 86 C26 112 8 156 14 196 C17 214 30 220 48 220 L140 220 C160 220 166 206 164 190 C160 162 156 140 146 118Z" fill={FUR}/>
      <Path d="M92 220 C84 176 100 132 147 120 C157 142 161 166 164 190 C166 206 160 220 140 220Z" fill={LIGHT}/>
      <Path d="M22 208 C14 176 40 158 64 166 C88 174 92 200 84 220 L44 220 C32 220 24 216 22 208Z" fill={SHADE}/>
      <Path d="M46 212 q17.0 -14 34 0 v4 q0 5 -5 5 h-24 q-5 0 -5 -5z" fill={DARK}/>
    </>
  ),
  eau: (
    <>
      <Path d="M58 90 C20 96 -10 120 -18 152 L190 152 C186 130 166 118 146 116Z" fill={FUR}/>
    </>
  ),
  couche: (
    <>
      <Path d="M20 196 C10 150 60 120 116 128 C160 134 178 160 178 196 C178 212 168 220 150 220 L44 220 C28 220 22 212 20 196Z" fill={FUR}/>
      <Path d="M34 214 C40 190 74 186 92 200 L96 220 L44 220Z" fill={SHADE}/>
      <Path d="M60 212 q18.0 -14 36 0 v4 q0 5 -5 5 h-26 q-5 0 -5 -5z" fill={DARK}/>
    </>
  ),
} as const;

const BOOK = (
  <>
    <Path d="M112 150 L160 162 L208 146 L208 192 L160 208 L112 196Z" fill="#2C6E9F"/>
    <Path d="M116 146 Q142 146 160 158 L160 202 Q140 190 116 190Z" fill="#fff"/>
    <Path d="M204 142 Q178 144 160 158 L160 202 Q180 188 204 186Z" fill="#EAF4FB"/>
    <Path d="M126 157 Q140 158 150 164 M126 167 Q140 168 150 174 M194 153 Q180 156 170 163 M194 163 Q180 166 170 173" stroke="#A5D0EE" strokeWidth="3" fill="none" strokeLinecap="round"/>
    <Ellipse cx="114" cy="176" rx="10" ry="9" fill={DARK}/>
    <Ellipse cx="206" cy="170" rx="9" ry="9" fill={DARK}/>
  </>
);

/** Pose, cadre du dessin et expression. `blink` : ferme les yeux de temps en temps. */
const POSES = {
  assis: { body: 'assis', eyes: 'sleepy', mouth: 'calm', box: [0, -8, 232, 232], blink: true },
  bravo: { body: 'bras', eyes: 'happy', mouth: 'open', box: [0, -8, 232, 232], blink: false },
  oups: { body: 'assis', eyes: 'sad', mouth: 'flat', ear: -22, lean: 5, box: [0, -8, 232, 232], blink: false },
  lit: { body: 'livre', eyes: 'open', mouth: 'calm', lean: 8, box: [0, -8, 232, 232], blink: true },
  bain: { body: 'eau', eyes: 'closed', mouth: 'smile', box: [-20, -8, 244, 160], blink: false },
  dort: { body: 'couche', eyes: 'closed', mouth: 'calm', box: [10, 78, 246, 148], blink: false },
} as const satisfies Record<string, {
  body: keyof typeof BODIES; eyes: Eyes; mouth: Mouth; ear?: number; lean?: number; box: readonly [number, number, number, number]; blink: boolean;
}>;
export type Pose = keyof typeof POSES;

export function useReducedMotion() {
  const [off, setOff] = useState(false);
  useEffect(() => {
    AccessibilityInfo.isReduceMotionEnabled().then(setOff).catch(() => {});
    const sub = AccessibilityInfo.addEventListener('reduceMotionChanged', setOff);
    return () => sub.remove();
  }, []);
  return off;
}

/** Le capybara. `width` donne sa largeur, la hauteur suit. */
export function Moka({ pose = 'assis', width = 150, still }: { pose?: Pose; width?: number; still?: boolean }) {
  const p: (typeof POSES)[Pose] = POSES[pose];
  const [x, y, w, h] = p.box;
  const calm = useReducedMotion() || still;
  const [breath] = useState(() => new Animated.Value(0));
  const [shut, setShut] = useState(false);

  useEffect(() => {
    if (calm) return;
    const half = (toValue: number) => Animated.timing(breath, {
      toValue, duration: 1700, easing: Easing.inOut(Easing.sin), useNativeDriver: Platform.OS !== 'web',
    });
    const loop = Animated.loop(Animated.sequence([half(1), half(0)]));
    loop.start();
    return () => loop.stop();
  }, [calm, breath]);

  useEffect(() => {
    if (calm || !p.blink) return;
    let t: ReturnType<typeof setTimeout>;
    const wait = () => { t = setTimeout(() => { setShut(true); t = setTimeout(() => { setShut(false); wait(); }, 150); }, 2600 + Math.random() * 2600); };
    wait();
    return () => { clearTimeout(t); setShut(false); };
  }, [calm, p.blink]);

  const lean = 'lean' in p ? p.lean : 0;
  const ear = 'ear' in p ? p.ear : 0;
  const move = pose === 'bain' ? 3 : 2;
  const head = <Head eyes={shut ? 'closed' : p.eyes} mouth={p.mouth} ear={ear} />;
  return (
    <View style={{ width, height: (width * h) / w, overflow: 'hidden' }} accessible accessibilityRole="image" accessibilityLabel={MASCOT}>
      <Animated.View style={{ transform: [{ translateY: breath.interpolate({ inputRange: [0, 1], outputRange: [0, move] }) }] }}>
        <Svg width={width} height={(width * h) / w} viewBox={`${x} ${y} ${w} ${h}`}>
          {BODIES[p.body]}
          <G transform={pose === 'dort' ? 'translate(34 90) rotate(3 90 110)' : `rotate(${lean} 90 110)`}>{head}</G>
          {pose === 'lit' && BOOK}
        </Svg>
      </Animated.View>
    </View>
  );
}
