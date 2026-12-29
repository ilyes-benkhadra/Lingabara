import { Asset } from 'expo-asset';
import { baseOf, isHosted, type Lang, type VoicePack } from '../content/types';
import { quiet } from './sounds';
import { findClip, SLOW, VOICE_LOCALE } from './clips';
import { packBytes } from './packs.web';

const packs = new Map<string, Promise<ArrayBuffer>>();
const urls = new Map<string, string>();
let audio: HTMLAudioElement | null = null;
let turn = 0;

function loadPack(pack: VoicePack) {
  if (isHosted(pack)) return packBytes(pack);
  let p = packs.get(pack.id);
  if (!p) {
    p = fetch(Asset.fromModule(pack.module).uri).then((r) => {
      if (!r.ok) throw new Error(`voix ${pack.id} : ${r.status}`);
      return r.arrayBuffer();
    });
    p.catch(() => packs.delete(pack.id));
    packs.set(pack.id, p);
  }
  return p;
}

export function stopVoice() {
  turn++;
  audio?.pause();
  if ('speechSynthesis' in window) window.speechSynthesis.cancel();
}

export async function speak(lang: Lang, text: string, slow = false, meaning = false): Promise<void> {
  stopVoice();
  const mine = turn;
  const clip = findClip(lang, text, meaning);
  let url = clip && urls.get(clip.key);
  if (clip && !url) {
    try {
      const data = await loadPack(clip.pack);
      url = URL.createObjectURL(new Blob([data.slice(clip.start, clip.start + clip.length)], { type: 'audio/mpeg' }));
      urls.set(clip.key, url);
    } catch {
      url = undefined;
    }
  }
  if (mine !== turn) return;
  quiet();
  if (!url) {
    if (!('speechSynthesis' in window)) return;
    const u = new SpeechSynthesisUtterance(text);
    u.lang = VOICE_LOCALE[meaning ? baseOf(lang) : lang];
    u.rate = slow ? 0.6 : 0.9;
    window.speechSynthesis.speak(u);
    return;
  }
  audio ??= new Audio();
  audio.src = url;
  audio.volume = 1;
  audio.playbackRate = slow ? SLOW : 1;
  // Le navigateur refuse de jouer un son avant le premier toucher : ce n'est pas une erreur.
  await audio.play().catch(() => {});
}
