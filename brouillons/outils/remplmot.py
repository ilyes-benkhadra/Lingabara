# remplmot.py <fichier> : blocs de 3 lignes « lang/uNN | mot actuel » / nouvelle ligne de mot / nouvelle phrase ; remplace le mot, sa phrase et ses O
import sys,re
L=[x.rstrip('\n') for x in open(sys.argv[1],encoding='utf8') if x.strip()]
for i in range(0,len(L),3):
    f,w=[x.strip() for x in L[i].split(' | ')]; p=f'/home/user/b2src/{f}.txt'
    S=open(p,encoding='utf8').read().split('\n')
    k=[j for j,x in enumerate(S) if re.match(re.escape(w)+r'(~[^|]*)?(\[.*?\])?(~[^|]*)? \| ',x) and '*' not in x]
    if len(k)!=1: print('??',f,w,len(k)); continue
    j=k[0]; e=j+2
    while S[e].startswith('O '): e+=1
    print(f,'|',S[j],'→',L[i+1]); S[j:e]=[L[i+1],L[i+2]]
    open(p,'w',encoding='utf8').write('\n'.join(S))
