#!/bin/bash
# refaire.sh <niveau> "<langues>" : attend la fin de la relecture puis refait les mots mal reconnus
cd /home/user/lingabara
while ! grep -q ' ar$' /tmp/ec.log; do sleep 15; done
for l in $2; do python3 /home/user/a2tools/refaire.py $l $1 prep
 for p in 0 1 2 3; do VOIX_MODELES=/root/dl/models VOIX_NIVEAU=$1 VOIX_THREADS=1 VOIX_PART=$p/4 python3 tools/voix.py $l --verifier 2>/dev/null & done; wait
 python3 /home/user/a2tools/refaire.py $l $1 fin; date +"%H:%M $l"; done
