# deja2.py <langue> [niveau en cours] : dit quels mots candidats (stdin, un par ligne ou séparés par ;) sont déjà enseignés
import re,sys,glob,unicodedata
L=sys.argv[1]; LV=sys.argv[2] if len(sys.argv)>2 else 'b2'
ART={'es':r'^(el|la|los|las|un|una) ','it':r"^(il |lo |la |i |gli |le |l'|un |una )",'de':r'^(der|die|das|sich) ','fr':r"^(le |la |les |l'|l’|un |une |se |s'|s’)",'en':r'^(the|to|a|an) ','ar':r'^ال'}[L]
def N(s):
    s=re.sub(r'\[.*?\]|\(.*?\)|\{.*?\}','',s).strip().lower()
    if L=='ar':
        s=re.sub('[إأآٱ]','ا',re.sub('[\u064b-\u0652\u0670\u0640]','',s)); s=re.sub(r' (ب|ل|على|عن|من|الى|في|مع|ك|حول)$','',s)
    if L=='es' : s=re.sub(r'(ar|er|ir|ír)se$',r'\1',s)
    return re.sub(ART,'',s).strip()
D={}
def lit(f,niv):
    for l in open(f,encoding='utf8'):
        if '|' in l and not l.startswith(('T|','!','E ','Q ','O ')) and '*' not in l and '___' not in l:
            for w in l.split('|')[0].split('~'):
                D.setdefault(N(w),f'{niv} {l.strip()[:60]}')
COL={'fr':0,'es':1,'it':2,'de':3,'en':4,'ar':5}[L]
for f in sorted(glob.glob('/home/user/lingabara/content/a1/vocab/u*.txt')):
    for l in open(f,encoding='utf8'):
        p=l.split('|')
        if len(p)==6 and '*' not in l:
            for w in p[COL].split('~'): D.setdefault(N(w),'a1'+f[-8:-4]+' '+p[COL].strip()[:60])
for lv in ('a1','a2','b1','b2','c1'):
    if lv>=LV: break
    for f in sorted(glob.glob(f'/home/user/lingabara/content/{lv}/vocab/{L}/*.txt')): lit(f,lv+f[-8:-4])
if L=='ar' or True:
    for f in sorted(glob.glob(f'/home/user/{LV}src/{L}/u*.txt')): lit(f,LV+f[-8:-4])
c=[w.strip() for w in re.split(r'[\n;]',sys.stdin.read()) if w.strip() and not w.startswith('#')]
vus={}; n=0
for w in c:
    k=N(w)
    if k in vus: print('RÉPÉTÉ',w)
    vus[k]=1
    if k in D: print('DÉJÀ',w,'→',D[k]); n+=1
print(len(c),'candidats,',n,'déjà vus,',len(D),'mots connus')
