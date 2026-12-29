# thes.py <niveau> <langue> : phrases à trou où un synonyme du dictionnaire commence par la lettre affichée et n'est pas accepté
import sys,re,glob,unicodedata,pickle,os
lv,lg=sys.argv[1:3]
D='/root/dl/mythes/x/usr/share/mythes/'
F={'fr':'thes_fr.dat','de':'th_de_DE_v2.dat','es':'th_es_ES_v2.dat','it':'th_it_IT_v2.dat','en':'th_en_US_v2.dat','ar':'th_ar_EG_v2.dat'}[lg]
raw=open(D+F,'rb').read()
enc=raw.split(b'\n',1)[0].decode().strip()
L=raw.decode('latin-1' if '8859' in enc else 'utf-8',errors='replace').split('\n')[1:]
def nz(s):
    if lg=='ar':
        s=re.sub(r'[\u064b-\u0652\u0670\u0640]','',s); s=re.sub('[أإآٱ]','ا',s); return s
    s=s.lower()
    return s
def na(s): return ''.join(c for c in unicodedata.normalize('NFD',s) if unicodedata.category(c)!='Mn')
T={}
i=0
while i<len(L):
    if '|' not in L[i]: i+=1; continue
    h,n=L[i].rsplit('|',1)
    try:n=int(n)
    except: i+=1; continue
    out=[]
    for k in range(n):
        i+=1
        if i>=len(L): break
        for w in L[i].split('|')[1:]:
            if re.search(r'generic term|antonym|related term|similar term|Oberbegriff|Unterbegriff|Antonym|Contrario|contrario',w): 
                if 'similar term' not in w: continue
            w=re.sub(r'\([^)]*\)','',w).strip()
            if w: out.append(w)
    T.setdefault(nz(h).replace('-',' ').strip(),[]).extend(out); i+=1
ART={'fr':r"^(le |la |les |l'|un |une |se |s')",'de':r"^(der |die |das |sich |ein |eine )",'es':r"^(el |la |los |las |un |una )",'it':r"^(il |lo |la |i |gli |le |l'|un |una |un')",'en':r"^(the |a |an |to )",'ar':r'^ال'}[lg]
def lem(w):
    w=re.sub(r'\([^)]*\)','',w).strip(); w=nz(w); w=re.sub(ART,'',w)
    r=[w]
    if lg in('es','it') and w.endswith('se'): r.append(w[:-2])
    if lg=='it' and w.endswith('si'): r+= [w[:-2]+'e',w[:-1]+'e']
    return r
def fl(s):
    s=nz(s); s=re.sub(r'[^\w]','',s); return s[:1]
sys.path.insert(0,'/root/dl/wf')
from wordfreq import zipf_frequency as Z
MIN={'fr':3.0,'es':3.0,'it':3.0,'de':2.8,'en':3.0,'ar':2.8}[lg]
if len(sys.argv)>3: MIN=float(sys.argv[3])
tot=0
for f in sorted(glob.glob(f'/home/user/{lv}src/{lg}/u*.txt')):
    n=0;mode='';w=None
    for l in open(f):
        l=l.rstrip('\n')
        if l=='##': n+=1;mode='v';w=None;continue
        if l.startswith('### '): mode='g'
        if mode!='v' or l.startswith('O ') or ' | ' not in l: continue
        if w is None: w=l;continue
        m=re.search(r'\*([^*]+)\*',l.split(' | ')[0])
        head=re.sub(r'\[[^\]]*\]|\{[^}]*\}','',w.split(' | ')[0])
        if m:
            acc=[x for x in m[1].split('~') if x!='!']
            first=acc[-0] if acc else ''
            c=[]
            for h in head.split('~'):
                for k in lem(h):
                    c+=T.get(k,[])
            heads={k for h in head.split('~') for k in lem(h)}
            A=[na(nz(re.sub(ART,'',nz(x.lstrip('='))))) for x in acc]
            keep=[]
            for x in dict.fromkeys(c):
                xx=re.sub(ART,'',nz(x))
                if xx in heads: continue
                if fl(xx)!=fl(re.sub(ART,'',nz(first))) : continue
                if Z(nz(xx),lg)<MIN: continue
                y=na(xx)
                if any(a[:max(4,len(y)-3)]==y[:max(4,len(y)-3)] for a in A): continue
                keep.append(x)
            if keep: tot+=1; print(f"{f[-7:-4]} {l.split(' | ')[0]} <{w.split(' | ')[1]}> ⇒ {', '.join(keep)}")
        w=None
print(tot)
