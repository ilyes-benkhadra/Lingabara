#!/bin/bash
# relit chaque mot du A2 avec Whisper et refait les moins clairs, puis reprend les voix du B1
cd /home/user/lingabara; export VOIX_THREADS=1
for l in ar de fr en es it; do
  for p in 0 1 2 3; do VOIX_NIVEAU=a2 VOIX_PART=$p/4 python3 tools/voix.py $l --verifier 2>&1 | grep -v Skip & done; wait
  echo "$(date +%H:%M) $l vérifié"
done
/home/user/a2tools/voixfond.sh "fr en es it ar"
