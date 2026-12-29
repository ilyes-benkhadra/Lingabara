# dist.py <niveau> : lignes « fr/05:120 pour => en » : remplace une option fausse
import sys
lv=sys.argv[1]
for r in sys.stdin:
    r=r.strip()
    if not r: continue
    p,rest=r.split(' ',1); a,b=[x.strip() for x in rest.split('=>')]; la,q=p.split('/'); u,n=q.split(':'); f=f'/home/user/{lv}src/{la}/u{u}.txt'
    L=open(f,encoding='utf8').read().split('\n'); l=L[int(n)-1]; h,t=l.rsplit(' > ',1); o=[x.strip() for x in t.split(' / ')]
    assert l.startswith('Q ') and a in o[1:],(r,l); o[o.index(a,1)]=b
    good=o[0].split('~'); assert b not in good and len(set(o))==3,(r,l)
    L[int(n)-1]=h+' > '+' / '.join(o); open(f,'w',encoding='utf8').write('\n'.join(L)); print(la,L[int(n)-1])
