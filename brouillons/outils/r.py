# r.py : stdin « fichier ⟹ ancien ⟹ nouveau », une occurrence exacte
import sys
for l in sys.stdin:
    l=l.rstrip('\n')
    if not l: continue
    f,a,b=l.split(' ⟹ '); f=f+'.txt'; s=open(f).read(); n=s.count(a)
    if n!=1: print('??',f,a,n); continue
    open(f,'w').write(s.replace(a,b))
