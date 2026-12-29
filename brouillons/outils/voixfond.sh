#!/bin/bash
# produit les voix manquantes en fond, quatre lancements d'un fil chacun, priorité basse
cd /home/user/lingabara; export VOIX_THREADS=1
for l in ${1:-de fr en es it ar}; do
  for p in 0 1 2 3; do VOIX_PART=$p/4 nice -n 15 python3 tools/voix.py $l & done; wait
  echo "$(date +%H:%M) $l fini"
done
