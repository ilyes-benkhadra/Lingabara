import { Asset } from 'expo-asset';
import { createAudioPlayer, setAudioModeAsync, type AudioPlayer } from 'expo-audio';
import { File, FileMode } from 'expo-file-system';
import * as Speech from 'expo-speech';
import { baseOf, isHosted, type Lang, type VoicePack } from '../content/types';
import { quiet } from './sounds';
import { findClip, SLOW, VOICE_LOCALE } from './clips';
import { clipsFolder, packFile } from './packs';

let player: AudioPlayer | null = null;
let turn = 0;

// La voix doit s'entendre même si l'iPhone est en mode silencieux : la personne vient d'appuyer pour écouter.
setAudioModeAsync({ playsInSilentMode: true, interruptionMode: 'duckOthers' }).catch(() => {});

async function sourceOf(pack: VoicePack): Promise<File> {
  if (isHosted(pack)) return packFile(pack);
  const asset = Asset.fromModule(pack.module);
  if (!asset.localUri) await asset.downloadAsync();
  return new File(asset.localUri ?? asset.uri);
}

async function clipFile(lang: Lang, text: string, meaning: boolean): Promise<string | null> {
  const clip = findClip(lang, text, meaning);
  if (!clip) return null;
  const dir = clipsFolder();
  if (!dir.exists) dir.create({ intermediates: true, idempotent: true });
  const out = new File(dir, `${clip.key}-${clip.length}.mp3`);
  if (!out.exists || out.size !== clip.length) {
    const handle = (await sourceOf(clip.pack)).open(FileMode.ReadOnly);
    try {
      handle.offset = clip.start;
      const bytes = await handle.readBytes(clip.length);
      out.create({ overwrite: true });
      out.write(bytes);
    } finally {
      handle.close();
    }
  }
  return out.uri;
}

export function stopVoice() {
  turn++;
  player?.pause();
  Speech.stop();
}

/**
 * Lit un texte à voix haute. Utilise la voix fournie avec l'app, sinon celle du téléphone.
 * `meaning` : le texte est la traduction d'un mot de `lang`, à lire dans la langue des explications.
 */
export async function speak(lang: Lang, text: string, slow = false, meaning = false): Promise<void> {
  stopVoice();
  const mine = turn;
  let uri: string | null = null;
  try {
    uri = await clipFile(lang, text, meaning);
  } catch {
    uri = null;
  }
  if (mine !== turn) return;
  const locale = VOICE_LOCALE[meaning ? baseOf(lang) : lang];
  quiet();
  if (process.env.EXPO_PUBLIC_ESSAIS) console.log(`voix ${lang} ${uri ? 'fournie' : 'du téléphone'} : ${text}`);
  if (!uri) {
    Speech.speak(text, { language: locale, rate: slow ? 0.6 : 0.9 });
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
  player.volume = 1;
  player.play();
}
