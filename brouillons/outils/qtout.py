# qtout.py <niveau> <langue> <de> <a> : toutes les questions de grammaire, en ligne courte
import sys,re,glob
LV,l,a,b=sys.argv[1],sys.argv[2],int(sys.argv[3]),int(sys.argv[4])
for f in sorted(glob.glob(f'/home/user/{LV}src/{l}/u*.txt')):
    if not a<=int(f[-6:-4])<=b: continue
    les=0
    for L in open(f,encoding='utf8').read().split('\n'):
        if L=='##': les+=1;q=0
        if L.startswith('Q '):
            q+=1; x,y=L[2:].split(' = ',1); t,r=y.rsplit(' > ',1)
            if q==1: print(f'={f[-6:-4]}.{les}')
            print(f'{q} {x} ={t}> {r}')
