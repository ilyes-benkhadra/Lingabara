# sansregle.py <dossier> [v] : points de grammaire sans phrase d'explication
import sys,glob
n=0
for f in sorted(glob.glob(sys.argv[1]+'/u*.txt')):
    L=open(f,encoding='utf8').read().split('\n'); les=0
    for i,l in enumerate(L):
        if l.strip()=='##': les+=1
        if l.startswith('### '):
            if L[i+1].startswith(('T|','!','E ','Q ')):
                n+=1
                if len(sys.argv)>2:
                    j=i+1; t=[]
                    while j<len(L) and L[j].startswith(('T|','!')): t.append(L[j][:150]); j+=1
                    print(f"{f[-7:-4]}l{les} {l[4:]}"); print('   '+' // '.join(t))
print(n)
