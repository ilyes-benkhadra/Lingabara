# alt.py <niveau> <langue> : ajoute des ordres. stdin : une phrase par ligne (autre ordre, ponctuation et majuscules libres) ;
# la phrase du cours est retrouvée par ses mots (même ensemble, même premier mot). Préfixe « uXXlY| » accepté.
import sys,re,glob
LV,lang=sys.argv[1:3]; base=f'/home/user/{LV}src/{lang}/'
H=re.compile('[\u064b-\u0652\u0670]')
def key(s):
    s=s.lower().replace('’',"'")
    if lang=='ar': s=re.sub('[أإٱآ]','ا',H.sub('',s))
    return re.sub(r'[.,!?¿¡;:"«»“”…()،؟؛–—]',' ',s).split()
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
        if p:
            k=key(p)
            if 4<=len(k)<=8: IDX.setdefault((k[0],tuple(sorted(k))),[]).append((f,i,p))
n=0; add={}
for raw in sys.stdin:
    raw=raw.strip()
    if not raw or raw.startswith('#'): continue
    s=re.sub(r'^u\d+l\d+\|','',raw); k=key(s); hit=IDX.get((k[0],tuple(sorted(k))))
    if not hit: print('??',raw); continue
    for f,i,p in hit:
        have=[key(p)]; j=i+1
        while j<len(F[f]) and F[f][j].startswith('O '): have.append(key(F[f][j][2:])); j+=1
        have+=[key(x) for x in add.get((f,i),[])]
        if k in have: continue
        # reprend les mots exacts de la phrase du cours
        pool=[re.sub(r'^[«"“¿¡(]+|[.,!?;:"»”…)،؟؛]+$','',w) for w in p.split() if key(w)]
        out=[]
        for w in k:
            q=next(x for x in pool if key(x)==[w]); pool.remove(q); out.append(q)
        fin=re.search(r'[.!؟?…]+$',p); add.setdefault((f,i),[]).append(' '.join(out)+(fin[0] if fin else '')); n+=1
for (f,i),v in sorted(add.items(),key=lambda x:-x[0][1]):
    j=i+1
    while j<len(F[f]) and F[f][j].startswith('O '): j+=1
    F[f][j:j]=['O '+x for x in v]
for f,L in F.items(): open(f,'w',encoding='utf8').write('\n'.join(L))
print(lang,n,'ordres ajoutés')
