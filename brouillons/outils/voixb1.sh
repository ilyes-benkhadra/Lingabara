#!/bin/bash
# voixb1.sh <niveau> "<langues>" : voix d'un niveau hors du dépôt, mots relus par reconnaissance vocale, priorité basse ; copie dans les fichiers du projet
cd /home/user/voix$1; export VOIX_MODELES=/root/dl/models VOIX_NIVEAU=$1 VOIX_THREADS=1
for l in $2; do
  for p in 0 1 2; do VOIX_PART=$p/3 nice -n 15 python3 tools/voix.py $l --verifier 2>/dev/null & done; wait
  python3 - $l <<'P'
import json,glob,os,sys
l=sys.argv[1]; b=f'build/voix-{l}.json'; D=json.load(open(b)) if os.path.exists(b) else {}
for f in sorted(glob.glob(f'build/voix-{l}.[0-9].json')): D.update({k:v for k,v in json.load(open(f)).items() if 'l' in v or k not in D})
json.dump(D,open(f'build/voix-{l}.json','w'),ensure_ascii=False)
for f in glob.glob(f'build/voix-{l}.[0-9].json'): os.remove(f)
P
  echo "$(date +%H:%M) $l fini"
done
