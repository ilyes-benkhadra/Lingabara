# indice.py [--ar] <fichiers> : en arabe, retire l'indice nominal identique (sans voyelles) à la bonne réponse ; signale < 2 indices par leçon
import re,sys
H=re.compile('[\u064B-\u0652\u0670\u0640]')
n=lambda s:re.sub(r"[-'’ ]",'',H.sub('',s)).lower().strip()
for f in sys.argv[1:]:
    L=open(f).read().split('\n'); les=0; c={}
    for i,l in enumerate(L):
        if l.startswith('##') and not l.startswith('###'): les+=1; c[les]=0
        m=re.match(r'Q (.*?) \[([^\]]*)\] = (.*) > (.*)$',l)
        if not m: continue
        ok=[n(x) for x in m[4].split(' / ')[0].split('~')]
        if n(m[2]) in ok and not m[2].endswith('َ'): L[i]=f'Q {m[1]} = {m[3]} > {m[4]}'
        else: c[les]+=1
    for k,v in c.items():
        if v<2: print(f[-10:],'leçon',k,':',v,'indice')
    open(f,'w').write('\n'.join(L))
