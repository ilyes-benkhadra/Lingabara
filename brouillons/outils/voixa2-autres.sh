#!/bin/bash
cd /home/user/lingabara; export VOIX_MODELES=/root/dl/models VOIX_NIVEAU=a2 VOIX_THREADS=1
for l in fr en de it es; do python3 tools/voix.py $l --verifier 2>/dev/null; done; echo autres finis
