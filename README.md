# Lingabara

App iPhone et Android pour apprendre le français, l'espagnol, l'italien, l'allemand, l'anglais et l'arabe littéraire, du vrai débutant jusqu'au C2 (niveau A1 écrit, la suite est prévue). Les explications sont en français, et en anglais pour apprendre le français.

Une leçon : dix mots, un point de grammaire, des exercices (20 mots, les nouveaux et ceux d'avant avec les ratés en premier, et 4 questions de grammaire) à réussir à 90 %, puis la révision des leçons d'avant. À la fin d'un niveau, un examen de 50 mots et 10 phrases ouvre le suivant.

## Essayer sur ton téléphone

**Android** : sur le téléphone, télécharge [Lingabara.apk](../../releases/latest/download/Lingabara.apk), ouvre le fichier, puis accepte l'installation.

**iPhone** (et Android) depuis un PC Windows, avec l'app gratuite Expo Go :

1. Installe [Node.js](https://nodejs.org) (version LTS) et [Git](https://git-scm.com/download/win) sur le PC.
2. Installe **Expo Go** sur le téléphone, et crée un compte gratuit sur [expo.dev](https://expo.dev). Connecte-toi dans Expo Go.
3. Dans un terminal (PowerShell) :
   ```
   git clone https://github.com/ilyes-benkhadra/Lingabara.git
   cd Lingabara
   npm install
   npx expo login
   npx expo start
   ```
4. Mets le PC et le téléphone sur le même Wi-Fi, puis lis le QR code avec l'appareil photo de l'iPhone, ou depuis Expo Go sur Android.

Si le téléphone ne trouve pas le PC, lance `npx expo start --tunnel`.

**Dans un navigateur** : `npm run web`.

## Où est quoi

| Dossier | Contenu |
| --- | --- |
| `content/` | mots, grammaire, test de niveau, programme (voir [content/LISEZMOI.md](content/LISEZMOI.md)) |
| `src/engine/` | progression, exercices, révision espacée, sans aucun écran |
| `src/app/`, `src/ui/` | écrans et dessins, dont la mascotte |
| `src/audio/`, `assets/` | voix et sons ; les voix des niveaux après le A1 se téléchargent dans l'app (voir [content/LISEZMOI.md](content/LISEZMOI.md)) |
| `src/sync/`, `supabase/` | comptes, amis, base de données |
| `tests/` | essais : moteur, serveur, navigateur, téléphones |
| `src/brand.ts` | nom de l'app et de la mascotte |

## Vérifier

```
npm run verifier        types et moteur
```

Les essais complets dans un navigateur (`tests/web/`), le serveur en local (`tests/serveur/pile.mjs`) et les essais sur émulateurs (`.github/workflows/telephones.yml`) expliquent leur lancement en tête de fichier.

## Comptes

Un pseudo et un mot de passe, sans nom ni e-mail. Avant 15 ans, l'accord d'un parent est demandé. Aucune table n'est lisible directement : tout passe par des fonctions qui ne rendent que les données de la personne connectée. La clé dans `src/config.ts` est publique par nature ; aucune clé secrète ne doit entrer dans ce dépôt.

## Origine des éléments

- Mascotte, icône et sons : créés pour l'app (`src/ui/Moka.tsx`, `tools/sons.py`).
- Voix : [Kokoro 82M](https://huggingface.co/hexgrad/Kokoro-82M) (fr, es, it, en), [Supertonic 3](https://huggingface.co/Supertone/supertonic-3) (ar, et environ un mot seul sur trois en fr, es, it et en ; licence OpenRAIL-M) et [Piper thorsten](https://huggingface.co/rhasspy/piper-voices/tree/main/de/de_DE/thorsten/high) (de), générées une fois pour toutes par `tools/voix.py`.
- Révision espacée : [FSRS](https://github.com/open-spaced-repetition/ts-fsrs).
- Polices : Gabarito, Atkinson Hyperlegible Next, Noto Naskh Arabic (licence OFL). `assets/fonts` contient une version de Noto Naskh Arabic aux marges réduites, faite par `scripts/police-arabe.py`.
