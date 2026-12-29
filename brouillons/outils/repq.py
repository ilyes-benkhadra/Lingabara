# repq.py <niveau> : stdin « lang/uNN | morceau de question | ancienne fin | nouvelle fin » : change les options d'une question de grammaire
import sys
lv=sys.argv[1]
for r in sys.stdin:
    r=r.rstrip('\n')
    if not r.strip(): continue
    f,q,a,b=[x.strip() for x in r.split(' | ')]
    p=f'/home/user/{lv}src/{f}.txt'; L=open(p,encoding='utf8').read().split('\n')
    k=[i for i,l in enumerate(L) if l.startswith('Q ') and q in l and a in l]
    if len(k)!=1: print('?',len(k),r); continue
    L[k[0]]=L[k[0]].replace(a,b,1); open(p,'w',encoding='utf8').write('\n'.join(L))
