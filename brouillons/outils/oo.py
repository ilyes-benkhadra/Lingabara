# oo.py <dossier> : retire les lignes O qui commencent par un des débuts lus sur stdin
import sys,glob
b=[x.strip() for x in sys.stdin if x.strip()]; vu=set()
for f in glob.glob(sys.argv[1]+'/u*.txt'):
    L=open(f,encoding='utf8').read().split('\n'); M=[]
    for l in L:
        k=[x for x in b if l.startswith('O '+x)]
        if k: vu.update(k)
        else: M.append(l)
    if len(M)!=len(L): open(f,'w',encoding='utf8').write('\n'.join(M))
print(len(vu),'retirés ;','non trouvés :',[x for x in b if x not in vu])
