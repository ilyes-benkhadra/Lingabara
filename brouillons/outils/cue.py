# cue.py <niveau> : lignes « fr/01:198 => nouvel indice [=> réponses justes en plus] »
import sys,re
lv=sys.argv[1]
for r in sys.stdin:
    r=r.strip()
    if not r: continue
    p=[x.strip() for x in r.split('=>')]; la,rest=p[0].split('/'); u,n=rest.split(':'); f=f'/home/user/{lv}src/{la}/u{u}.txt'
    L=open(f,encoding='utf8').read().split('\n'); i=int(n)-1; l=L[i]
    assert l.startswith('Q '),(r,l)
    l=re.sub(r'\[[^\]]*\]( = )',lambda m:(f'[{p[1]}]'+m[1]) if p[1] else m[1].lstrip(' ') and ' = ',l,count=1).replace('  =',' =')
    if len(p)>2: a,b=l.rsplit(' > ',1); o=b.split(' / '); o[0]+='~'+p[2]; l=a+' > '+' / '.join(o)
    L[i]=l; open(f,'w',encoding='utf8').write('\n'.join(L)); print(la,l[:170])
