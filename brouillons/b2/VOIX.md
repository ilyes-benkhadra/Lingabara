# Fabriquer les voix du B2 sur une autre machine

Les textes sont définitifs dans `content/b2`. Il y a environ 37 000 sons. Une machine à 4 processeurs en fait environ 1 500 par heure : partager par langue.

1. Prendre la branche, et y cacher le A2 et le B1 (aucune modification à envoyer) : `rm -rf content/a2 content/b1`.
2. Outils : `apt-get update && apt-get install -y ffmpeg espeak-ng`, `pip install "sherpa-onnx~=1.13.8" onnxruntime numpy`, `npm ci`.
3. Modèles dans `~/dl/models/`, depuis huggingface.co (nom du dossier = nom du dépôt) :
   - `csukuangfj/kokoro-multi-lang-v1_0` (fr, es, it, en), `csukuangfj/vits-piper-de_DE-thorsten-high` (de) ;
   - `csukuangfj2/sherpa-onnx-supertonic-3-tts-int8-2026-05-11` (arabe, et voix de relais des mots seuls) ;
   - `csukuangfj/sherpa-onnx-whisper-small` et `-turbo` (fichiers `*.int8.onnx` et `*tokens.txt`) ;
   - `csukuangfj/sherpa-onnx-omnilingual-asr-1600-languages-300M-ctc-int8-2025-11-12` (arabe).
4. Liste des sons : `npx tsx scripts/clips.ts`.
5. Reprendre ce qui est déjà fait : `tar xf /mnt/project-files/voix/b2/<langue>.tar -C build/` s'il existe.
6. Lancer 4 parts (2,9 Go de mémoire chacune, rien d'autre de lourd à côté) :
   `for i in 0 1 2 3; do VOIX_PART=$i/4 VOIX_THREADS=1 VOIX_NIVEAU=b2 python3 tools/voix.py <langue> --verifier > build/journal-<langue>.$i.txt 2>&1 & done; wait`
   Une part arrêtée se relance seule avec la même commande : le partage est stable et rien n'est refait.
7. Sauvegarder au moins toutes les 30 minutes : `cd build && tar cf /tmp/<langue>.tar audio/<langue> voix-<langue>*.json && cp /tmp/<langue>.tar /mnt/project-files/voix/b2/`.
