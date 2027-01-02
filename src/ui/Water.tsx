import { View } from 'react-native';
import Svg, { Path } from 'react-native-svg';
import { Moka, type Pose } from './Moka';
import { C } from './theme';

/** Moka in its hot bath: the water takes up the full width, without a frame. */
export function Water({ pose = 'bain', height = 170, bleed = 20 }: { pose?: Pose; height?: number; bleed?: number }) {
  const w = height * 1.2;
  const water = height * 0.3;
  return (
    <View style={{ height, marginHorizontal: -bleed, overflow: 'hidden' }}>
      <View style={{ position: 'absolute', left: 0, right: 0, bottom: 0, height: water, backgroundColor: C.sky2 }} />
      <View style={{ position: 'absolute', left: 0, right: 0, bottom: water * 0.62, alignItems: 'center' }}><Moka pose={pose} width={w} /></View>
      <View style={{ position: 'absolute', left: 0, right: 0, bottom: 0, height: water * 0.74, backgroundColor: C.sky2 }} />
      <View style={{ position: 'absolute', left: 0, right: 0, bottom: 0, alignItems: 'center' }}>
        <Svg width={w * 1.6} height={water * 0.95} viewBox="0 0 400 60">
          <Path d="M92 12 q14 -9 28 0 t28 0 M236 9 q14 -9 28 0 t28 0 M40 34 q12 -8 24 0 t24 0 M170 36 q14 -9 28 0 t28 0 M300 38 q12 -8 24 0 t24 0" stroke={C.white} strokeWidth={4.5} strokeLinecap="round" fill="none" opacity={0.75} />
        </Svg>
      </View>
    </View>
  );
}
