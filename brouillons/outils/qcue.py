# qcue.py <niveau> <langue> : questions de grammaire à indice (posées aussi à l'écrit), en ligne courte
import sys,re,glob
LV,l=sys.argv[1:3]
for f in sorted(glob.glob(f'/home/user/{LV}src/{l}/u*.txt')):
    les=0;q=0
    for L in open(f,encoding='utf8').read().split('\n'):
        if L=='##': les+=1;q=0
        if L.startswith('Q '):
            q+=1
            if not re.search(r'\[[^\]]+\]',L.split(' = ')[0]): continue
            a,b=L[2:].split(' = ',1); t,r=b.rsplit(' > ',1); r=r.split(' / ')
            print(f'{f[-6:-4]}.{les}.{q}|{a}|{t}|{r[0]}|{" / ".join(r[1:])}')
