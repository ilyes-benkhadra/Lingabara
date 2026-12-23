import { Asset } from 'expo-asset';
import { createAudioPlayer, setAudioModeAsync, type AudioPlayer } from 'expo-audio';
import { Directory, File, FileMode, Paths } from 'expo-file-system';
import * as Speech from 'expo-speech';
import type { Lang } from '../content/types';
import { findClip, SLOW, VOICE_LOCALE } from './clips';

let player: AudioPlayer | null = null;
let turn = 0;
const files = new Map<string, string>();

// La voix doit s'entendre même si l'iPhone est en mode silencieux : la personne vient d'appuyer pour écouter.
setAudioModeAsync({ playsInSilentMode: true, interruptionMode: 'duckOthers' }).catch(() => {});

async function clipFile(lang: Lang, text: string): Promise<string | null> {
  const clip = findClip(lang, text);
  if (!clip) return null;
  const known = files.get(clip.key);
  if (known) return known;
  const dir = new Directory(Paths.cache, 'voix');
  if (!dir.exists) dir.create({ intermediates: true, idempotent: true });
  const out = new File(dir, `${clip.key}-${clip.length}.mp3`);
  if (!out.exists || out.size !== clip.length) {
    const asset = Asset.fromModule(clip.pack.module);
    if (!asset.localUri) await asset.downloadAsync();
    const handle = new File(asset.localUri ?? asset.uri).open(FileMode.ReadOnly);
    try {
      handle.offset = clip.start;
      const bytes = await handle.readBytes(clip.length);
      out.create({ overwrite: true });
      out.write(bytes);
    } finally {
      handle.close();
    }
  }
  files.set(clip.key, out.uri);
  return out.uri;
}

export function stopVoice() {
  turn++;
  player?.pause();
  Speech.stop();
}

/** Lit un texte à voix haute. Utilise la voix fournie avec l'app, sinon celle du téléphone. */
export async function speak(lang: Lang, text: string, slow = false): Promise<void> {
  stopVoice();
  const mine = turn;
  let uri: string | null = null;
  try {
    uri = await clipFile(lang, text);
  } catch {
    uri = null;
  }
  if (mine !== turn) return;
  if (process.env.EXPO_PUBLIC_ESSAIS) console.log(`voix ${lang} ${uri ? 'fournie' : 'du téléphone'} : ${text}`);
  if (!uri) {
    Speech.speak(text, { language: VOICE_LOCALE[lang], rate: slow ? 0.6 : 0.9 });
    return;
  }
  if (player) player.replace({ uri });
  else {
    player = createAudioPlayer({ uri });
    if (process.env.EXPO_PUBLIC_ESSAIS) {
      player.addListener('playbackStatusUpdate', (st) => { if (st.didJustFinish) console.log(`voix entendue ${st.duration.toFixed(2)} s`); });
    }
  }
  player.shouldCorrectPitch = true;
  player.setPlaybackRate(slow ? SLOW : 1, 'high');
  player.play();
}
