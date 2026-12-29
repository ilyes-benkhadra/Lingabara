#!/bin/bash
# suite-voix.sh : finit les sons du A2 qui sifflent, puis les voix du B1 (tout reprend là où ça s'est arrêté)
cd /home/user/lingabara
export VOIX_MODELES=/root/dl/models
(for l in es fr it de en; do VOIX_NIVEAU=a2 VOIX_THREADS=1 nice -n 10 python3 tools/voix.py $l --sifflements --verifier 2>/dev/null; done > /tmp/voixa2s.log; echo A2 fini >> /tmp/voixa2s.log) &
/home/user/a2tools/voixb1.sh b1 "it es en fr de ar" > /tmp/voixb1.log 2>&1
wait
