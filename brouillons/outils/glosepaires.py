# glosepaires.py <niveau> <langue> : dans une même leçon, deux traductions synonymes (dictionnaire de la langue des explications) sans sens commun
import sys,re,glob
lv,lg0=sys.argv[1:3]
sys.argv=['x',lv,'en' if lg0=='fr' else 'fr']
exec(open('/home/user/a2tools/thes.py').read().split("def fl(s)")[0])
def fold(s): return na(s.lower()).strip()
def senses(g):
    out=set()
    for x in re.split(r'[,;]',re.sub(r'\([^)]*\)','',g)):
        x=re.sub(r"^(to |the |a |an |le |la |les |l'|un |une |se |s')",'',x.strip().lower())
        if x: out.add(x.strip())
    return out
W=[]
for f in sorted(glob.glob(f'/home/user/{lv}src/{lg0}/u*.txt')):
    n=0;mode='';w=None;u=int(f[-6:-4])
    for l in open(f):
        l=l.rstrip('\n')
        if l=='##': n+=1;mode='v';w=None;continue
        if l.startswith('### '): mode='g'
        if mode!='v' or l.startswith('O ') or ' | ' not in l: continue
        if w is None: w=l;continue
        h,g=w.split(' | ')[:2]
        W.append(((u-1)*5+n,re.sub(r'\[[^\]]*\]|\{[^}]*\}','',h),g)); w=None
S={k:{re.sub(ART,'',nz(re.sub(r'\([^)]*\)','',x))).strip() for x in v} for k,v in T.items()}
c=0
for i,a in enumerate(W):
    for b in W[i+1:]:
        if b[0]!=a[0]: break
        A,B=senses(a[2]),senses(b[2])
        if A&B: continue
        if any(y in S.get(x,()) and x in S.get(y,()) for x in A for y in B):
            c+=1; print(f"L{a[0]} {a[1]} <{a[2]}>  ≈  {b[1]} <{b[2]}>")
print(c)
