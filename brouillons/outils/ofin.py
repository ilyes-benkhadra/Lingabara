# ofin.py <dossier> : stdin, ordres exacts à retirer (sans « O »)
import sys,glob
F={f:open(f,encoding='utf8').read().split('\n') for f in glob.glob(sys.argv[1]+'/u*.txt')}
for r in sys.stdin:
    r=r.strip()
    if not r: continue
    c=0
    for f in F:
        n=[x for x in F[f] if x.strip()!='O '+r]; c+=len(F[f])-len(n); F[f]=n
    if c!=1: print('??',c,r)
for f in F: open(f,'w',encoding='utf8').write('\n'.join(F[f]))
