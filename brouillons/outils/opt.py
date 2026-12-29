# opt.py <dossier> : remplace la fin « > réponses / fausse / fausse » d'une question. stdin : début de Q (après « Q ») => nouvelle fin
import sys,glob
R=[l.rstrip('\n').split(' => ') for l in sys.stdin if ' => ' in l]; vu=set()
for f in glob.glob(sys.argv[1]+'/u*.txt'):
    L=open(f,encoding='utf8').read().split('\n'); ch=False
    for i,l in enumerate(L):
        if not l.startswith('Q '): continue
        for a,b in R:
            if l[2:].startswith(a): L[i]=l.rsplit(' > ',1)[0]+' > '+b; vu.add(a); ch=True
    if ch: open(f,'w',encoding='utf8').write('\n'.join(L))
print(len(vu),'faits ; non trouvés :',[a for a,b in R if a not in vu])
