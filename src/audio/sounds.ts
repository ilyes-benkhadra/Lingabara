import { createAudioPlayer, type AudioPlayer } from 'expo-audio';
import * as Haptics from 'expo-haptics';
import { Platform } from 'react-native';
import { getState } from '../state/store';

const FILES = {
  tap: require('../../assets/sounds/tap.mp3'),
  right: require('../../assets/sounds/juste.mp3'),
  wrong: require('../../assets/sounds/faux.mp3'),
  flip: require('../../assets/sounds/carte.mp3'),
  step: require('../../assets/sounds/etape.mp3'),
  lesson: require('../../assets/sounds/lecon.mp3'),
  unit: require('../../assets/sounds/unite.mp3'),
  level: require('../../assets/sounds/niveau.mp3'),
  retry: require('../../assets/sounds/refaire.mp3'),
} as const;
export type Sound = keyof typeof FILES;

const players: Partial<Record<Sound, AudioPlayer>> = {};

const buzz: Partial<Record<Sound, () => Promise<void>>> = {
  right: () => Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light),
  wrong: () => Haptics.notificationAsync(Haptics.NotificationFeedbackType.Warning),
  lesson: () => Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success),
  unit: () => Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success),
  level: () => Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success),
};

/** Volume des sons de l'app : sous la voix, qui est à pleine force. */
const LOUD = 0.6;
/** Volume auquel tombe un son encore en cours quand la voix commence : on l'entend finir sans qu'il la couvre. */
const UNDER_VOICE = 0.08;

/** La voix commence : le son de réussite ou d'erreur qui dure encore passe derrière elle. */
export function quiet() {
  for (const p of Object.values(players)) {
    try { if (p.playing) p.volume = UNDER_VOICE; } catch { /* lecteur déjà libéré */ }
  }
}

export function play(name: Sound) {
  const { settings } = getState();
  if (settings.haptics && Platform.OS !== 'web') buzz[name]?.().catch(() => {});
  if (!settings.sounds) return;
  try {
    const p = (players[name] ??= createAudioPlayer(FILES[name]));
    p.volume = LOUD;
    p.seekTo(0).catch(() => {});
    p.play();
  } catch {
    // Un son d'ambiance qui ne se joue pas ne doit jamais gêner la leçon.
  }
}
