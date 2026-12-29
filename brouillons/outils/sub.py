# sub.py <fichier> : stdin « ancien ⟹ nouveau » (une occurrence exacte)
import sys
f=sys.argv[1];s=open(f).read()
for l in sys.stdin:
    l=l.rstrip('\n')
    if not l: continue
    a,b=l.split(' ⟹ ') if ' ⟹ ' in l else (l.split(' ⟹')[0],'')
    if s.count(a)!=1: print('??',s.count(a),a); continue
    s=s.replace(a,b)
open(f,'w').write(s)
