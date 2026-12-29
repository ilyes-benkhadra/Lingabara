#!/bin/bash
# attend la fin de l'anglais du B1, puis refait l'arabe du A2 en trois parts
cd /home/user/lingabara; export VOIX_MODELES=/root/dl/models VOIX_NIVEAU=a2 VOIX_THREADS=1
for p in 0 1 2; do VOIX_PART=$p/3 python3 tools/voix.py ar --verifier 2>/dev/null & done
wait
python3 - ar <<'P'
import json,glob,os,sys
l=sys.argv[1]; D=json.load(open(f'build/voix-{l}.json'))
for f in sorted(glob.glob(f'build/voix-{l}.[0-9].json')):
    for k,v in json.load(open(f)).items():
        if D.get(k)!=v and ('l' in v or k not in D): D[k]=v
json.dump(D,open(f'build/voix-{l}.json','w'),ensure_ascii=False)
for f in glob.glob(f'build/voix-{l}.[0-9].json'): os.remove(f)
P
echo "$(date +%H:%M) arabe fini"
