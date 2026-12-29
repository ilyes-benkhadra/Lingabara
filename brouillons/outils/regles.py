"""Insère les phrases de règle juste après le titre « ### ». usage : regles.py <dossier source> <fichier>"""
import sys,re,os
d,f=sys.argv[1:3]
par={}
for l in open(f,encoding='utf8'):
    l=l.rstrip('\n')
    if not l: continue
    k,t=l.split(' ',1); m=re.match(r'u(\d+)l(\d+)$',k); par.setdefault(int(m[1]),{})[int(m[2])]=t
n=0
for u,ls in par.items():
    p=os.path.join(d,'u%02d.txt'%u); L=open(p,encoding='utf8').read().split('\n'); out=[]; le=0; fait=set()
    for i,x in enumerate(L):
        if x.startswith('##') and not x.startswith('###'): le+=1
        out.append(x)
        if x.startswith('### ') and le in ls and le not in fait:
            assert L[i+1]!=ls[le], (u,le,'déjà')
            out.append(ls[le]); fait.add(le); n+=1
    if set(ls)-fait: print('?? manquants',u,set(ls)-fait)
    open(p,'w',encoding='utf8').write('\n'.join(out))
print(n,'phrases ajoutées')
