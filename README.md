# Lingabara

**English** | [Français](README.fr.md)

iPhone and Android app for learning French, Spanish, Italian, German, English and Modern Standard Arabic, from complete beginner to C2 (level A1 is written, the rest is planned). The explanations are in French, and in English for learning French.

A lesson: ten words, one grammar point, exercises (20 words, the new ones and earlier ones with the missed ones first, and 4 grammar questions) to pass at 90%, then a review of earlier lessons. At the end of a level, an exam of 50 words and 10 sentences unlocks the next one.

## Try it on your phone

**Android**: on the phone, download [Lingabara.apk](../../releases/latest/download/Lingabara.apk), open the file, then accept the installation.

**iPhone** (and Android) from a Windows PC, with the free Expo Go app:

1. Install [Node.js](https://nodejs.org) (LTS version) and [Git](https://git-scm.com/download/win) on the PC.
2. Install **Expo Go** on the phone, and create a free account on [expo.dev](https://expo.dev). Sign in to Expo Go.
3. In a terminal (PowerShell):
   ```
   git clone https://github.com/ilyes-benkhadra/Lingabara.git
   cd Lingabara
   npm install
   npx expo login
   npx expo start
   ```
4. Put the PC and the phone on the same Wi-Fi network, then scan the QR code with the iPhone's camera, or from Expo Go on Android.

If the phone cannot find the PC, run `npx expo start --tunnel`.

**In a browser**: `npm run web`.

## Where things are

| Folder | Contents |
| --- | --- |
| `content/` | words, grammar, placement test, syllabus (see [content/LISEZMOI.md](content/LISEZMOI.md), in French) |
| `src/engine/` | progress, exercises, spaced repetition, without any screen |
| `src/app/`, `src/ui/` | screens and drawings, including the mascot |
| `src/audio/`, `assets/` | voices and sounds |
| `src/sync/`, `supabase/` | accounts, friends, database |
| `tests/` | tests: engine, server, browser, phones |
| `src/brand.ts` | name of the app and of the mascot |

## Checks

```
npm run verifier        types and engine
```

The full browser tests (`tests/web/`), the local server (`tests/serveur/pile.mjs`) and the emulator tests (`.github/workflows/telephones.yml`) explain how to run them at the top of each file.

## Accounts

A username and a password, with no name or e-mail. Under 15, a parent's consent is required. No table can be read directly: everything goes through functions that only return the signed-in person's data. The key in `src/config.ts` is public by nature; no secret key may enter this repository.

## Origin of the assets

- Mascot, icon and sounds: created for the app (`src/ui/Moka.tsx`, `tools/sons.py`).
- Voices: [Kokoro 82M](https://huggingface.co/hexgrad/Kokoro-82M) (fr, es, it, en), [Nabra 82M](https://huggingface.co/oddadmix/Nabra-82M-v0.1) (ar) and [Piper thorsten](https://huggingface.co/rhasspy/piper-voices/tree/main/de/de_DE/thorsten/high) (de), generated once and for all by `tools/voix.py`.
- Spaced repetition: [FSRS](https://github.com/open-spaced-repetition/ts-fsrs).
- Fonts: Gabarito, Atkinson Hyperlegible Next, Noto Naskh Arabic (OFL license). `assets/fonts` contains a version of Noto Naskh Arabic with reduced margins, made by `scripts/police-arabe.py`.
