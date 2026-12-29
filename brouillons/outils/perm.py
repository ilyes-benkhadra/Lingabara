# perm.py <niveau> [langue] : ajoute des ordres. stdin : « segment|segment|segment » (toutes les permutations, premier fixe)
# ou « segment|segment = 132 1324 » (seulement celles-là). Les harakat et la ponctuation ne comptent pas dans la saisie.
import sys,re,glob,itertools
sys.path.insert(0,'/home/user/a2tools'); import wasl
LV=sys.argv[1]; lang=sys.argv[2] if len(sys.argv)>2 else 'ar'
base=f'/home/user/{LV}src/{lang}/'
H=re.compile('[\u064b-\u0652\u0670]')
def n(s): return re.sub(r'\s+',' ',re.sub('[أإٱآ]','ا',H.sub('',re.sub(r'[.,!?¿¡;:"«»“”…()،؟؛–]',' ',s)))).strip()
def plain(l):
    if l.startswith('E '): l=l[2:].split(' = ')[0]
    elif ' | ' in l and not l.startswith(('Q ','O ','T|','!','#')): l=l.split(' | ')[0]
    else: return None
    return re.sub(r'\*([^*]*)\*',lambda m:m[1].split('~')[0],l).strip()
F={f:open(f,encoding='utf8').read().split('\n') for f in sorted(glob.glob(base+'u*.txt'))}
IDX={}
for f,L in F.items():
    for i,l in enumerate(L):
        p=plain(l)
        if p and ' ' in p: IDX.setdefault(n(p),(f,i))
add={}; tot=0
for raw in sys.stdin:
    raw=raw.strip()
    if not raw or raw.startswith('#'): continue
    seg,_,want=raw.partition(' = '); S=[x.strip() for x in seg.split('|')]
    key=n(' '.join(S))
    if key not in IDX: print('?? introuvable',raw); continue
    f,i=IDX[key]; p=plain(F[f][i]); fin=re.search(r'[.!؟?…]+$',p); fin=fin[0] if fin else ''
    W=[w for w in p.split() if n(w)]
    W=[re.sub(r'[.!؟?…،:–]+$','',w) for w in W]
    seqs=[]; k=0
    for s in S: c=len(n(s).split()); seqs.append(W[k:k+c]); k+=c
    assert k==len(W),raw
    if want: perms=[[int(c)-1 for c in w] for w in want.split()]
    else: perms=[[0]+list(q) for q in itertools.permutations(range(1,len(S)))]
    have=set(); j=i+1
    while j<len(F[f]) and F[f][j].startswith('O '): have.add(n(F[f][j][2:])); j+=1
    for q in perms:
        ws=[]
        for t in q: ws+=[dict(w=w,nx=(seqs[t]+(seqs[t+1] if t+1<len(seqs) else []))[c+1:c+2]) for c,w in enumerate(seqs[t])]
        out=[]
        for a,b in zip(ws,ws[1:]+[None]):
            w=a['w']; nx=a['nx'][0] if a['nx'] else ''
            if lang=='ar' and w[-1] in 'ُِ' and nx.startswith('ا') and not (b and b['w'].startswith('ا')) and len(out)<2 and (w.endswith('تِ') or not out or n(out[-1]) in('لا','لم')) and w[-1]=='ِ': w=w[:-1]+'ْ'
            out.append(w)
        o=' '.join(out)+fin
        if lang=='ar': o=wasl.seg(o)
        if n(o)==key or n(o) in have: continue
        if sorted(n(o).split())!=sorted(key.split()): print('!!',o); continue
        have.add(n(o)); add.setdefault((f,j),[]).append('O '+o); tot+=1; print(o)
for (f,j),v in sorted(add.items(),key=lambda x:(x[0][0],-x[0][1])): F[f][j:j]=v
for f,L in F.items(): open(f,'w',encoding='utf8').write('\n'.join(L))
print(tot,'ordres ajoutés')
