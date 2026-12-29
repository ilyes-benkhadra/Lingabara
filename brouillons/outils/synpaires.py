# synpaires.py <niveau> <langue> : deux mots enseignés synonymes d'après le dictionnaire, mais sans sens commun dans leurs traductions
import sys,re,glob,subprocess
sys.argv=[sys.argv[0]]+sys.argv[1:]
src=open('/home/user/a2tools/thes.py').read().split("def fl(s)")[0]
exec(src)
def fold(s): return na(s.lower()).strip()
def senses(g):
    out=set()
    for x in re.split(r'[,;]',re.sub(r'\([^)]*\)','',g)):
        x=re.sub(r"^(to |the |a |an |le |la |les |l'|un |une |se |s')",'',x.strip().lower())
        if x: out.add(fold(x))
    return out
W=[]
for f in sorted(glob.glob(f'/home/user/{lv}src/{lg}/u*.txt')):
    n=0;mode='';w=None;u=int(f[-6:-4])
    for l in open(f):
        l=l.rstrip('\n')
        if l=='##': n+=1;mode='v';w=None;continue
        if l.startswith('### '): mode='g'
        if mode!='v' or l.startswith('O ') or ' | ' not in l: continue
        if w is None: w=l;continue
        h,g=w.split(' | ')[:2]
        h=re.sub(r'\[[^\]]*\]|\{[^}]*\}','',h)
        W.append(((u-1)*5+n,h,g,{k for x in h.split('~') for k in lem(x)})); w=None
idx={}
for i,x in enumerate(W):
    for k in x[3]: idx.setdefault(k,[]).append(i)
seen=set();c=0
for i,x in enumerate(W):
    for k in x[3]:
        for y in T.get(k,[]):
            for y2 in lem(y):
              for j in idx.get(y2,[]):
                p=(min(i,j),max(i,j))
                if i==j or p in seen: continue
                seen.add(p); a,b=W[p[0]],W[p[1]]
                if a[0]!=b[0]: continue
                if senses(a[2])&senses(b[2]) or a[3]&b[3]: continue
                c+=1; print(f"L{a[0]} {a[1]} <{a[2]}>  ≈  L{b[0]} {b[1]} <{b[2]}>")
print(c)
