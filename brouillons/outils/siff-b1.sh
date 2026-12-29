#!/bin/bash
# siff-b1.sh : refait les sons du B1 qui sifflent (sauf l'arabe)
cd /home/user/voixb1; export VOIX_MODELES=/root/dl/models VOIX_NIVEAU=b1 VOIX_THREADS=1
(for l in es fr; do nice -n 15 python3 tools/voix.py $l --sifflements --verifier 2>/dev/null; echo "$(date +%H:%M) $l fini"; done) &
(for l in it de; do nice -n 15 python3 tools/voix.py $l --sifflements --verifier 2>/dev/null; echo "$(date +%H:%M) $l fini"; done) &
(for l in en; do nice -n 15 python3 tools/voix.py $l --sifflements --verifier 2>/dev/null; echo "$(date +%H:%M) $l fini"; done) &
wait; echo TOUT
