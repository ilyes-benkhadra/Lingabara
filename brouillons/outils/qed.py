# qed.py <niveau> <langue> : corrige des questions repérées par unité.leçon.question. stdin, une commande par ligne :
#   05.1.6 + x~y        ajoute des réponses acceptées
#   05.1.6 = x~y        remplace les réponses acceptées
#   05.1.6 - a => b     remplace une mauvaise réponse
#   05.1.6 [ nouvel indice        remplace l'indice
#   05.1.6 q ancien => nouveau    remplace dans la phrase ; t … => … dans la traduction
import sys,re
LV,l=sys.argv[1:3]; F={}; n=0
def load(u):
    if u not in F: F[u]=open(f'/home/user/{LV}src/{l}/u{u}.txt',encoding='utf8').read().split('\n')
    return F[u]
for raw in sys.stdin:
    raw=raw.rstrip('\n')
    if not raw.strip() or raw[0]=='#': continue
    m=re.match(r'(\d\d)\.(\d)\.(\d) (\S) ?(.*)$',raw)
    if not m: print('?? format',raw); continue
    u,le,q,op,arg=m[1],int(m[2]),int(m[3]),m[4],m[5].strip()
    L=load(u); les=0;c=0;ix=None
    for i,x in enumerate(L):
        if x=='##': les+=1;c=0
        if x.startswith('Q '):
            c+=1
            if les==le and c==q: ix=i
    if ix is None: print('?? introuvable',raw); continue
    a,b=L[ix][2:].split(' = ',1); t,r=b.rsplit(' > ',1); r=r.split(' / ')
    if op=='+':
        have=r[0].split('~')
        for x in arg.split('~'):
            x=x.strip()
            if x and x not in have: have.append(x)
        r[0]='~'.join(have)
        for d in r[1:]:
            if d in have: print('!! réponse aussi parmi les fausses',raw)
    elif op=='=': r[0]=arg
    elif op=='-':
        o,w=[x.strip() for x in arg.split('=>')]
        if o not in r[1:]: print('?? fausse absente',raw,r); continue
        r[r.index(o,1)]=w
        if len(set(r[1:]))<len(r[1:]) or w in r[0].split('~'): print('!! double',raw,r)
    elif op=='[':
        if not re.search(r'\[[^\]]*\]',a): a=a+' ['+arg+']'
        else: a=re.sub(r'\[[^\]]*\]',lambda _:'['+arg+']',a)
    elif op in 'qt':
        o,w=[x.strip() for x in arg.split('=>')]; s=a if op=='q' else t
        if s.count(o)!=1: print('?? texte',raw,s); continue
        s=s.replace(o,w)
        if op=='q': a=s
        else: t=s
    else: print('?? op',raw); continue
    L[ix]='Q '+a+' = '+t+' > '+' / '.join(r); n+=1
for u,L in F.items(): open(f'/home/user/{LV}src/{l}/u{u}.txt','w',encoding='utf8').write('\n'.join(L))
print(l,n,'corrections')
