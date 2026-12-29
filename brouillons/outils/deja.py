# dit quels mots arabes candidats sont déjà enseignés (sans voyelles, sans article)
import re,sys,glob
P=re.compile(r' (ب|ل|على|عن|من|الى|في|مع|ك|حول)$')
N=lambda s:P.sub('',re.sub('^ال','',re.sub('[إأآٱ]','ا',re.sub('[\u064b-\u0652\u0670\u0640]','',s)).strip()))
D={}
niv='A1'; vu=0
for l in open('/tmp/ar-connus.txt',encoding='utf8'):
    m=re.match(r'u(\d+): (.*)',l)
    if not m: continue
    if int(m[1])<vu: niv='A2'
    vu=int(m[1])
    for w in re.split(r', | / ',m[2]): D.setdefault(N(w),f'{niv} u{m[1]} {w}')
for lv in ('b1','b2','c1','c2'):
  for f in sorted(glob.glob(f'/home/user/{lv}src/ar/u*.txt')):
    for l in open(f,encoding='utf8'):
        if '|' in l and not l.startswith('T|') and '*' not in l:
            for w in l.split('|')[0].split('~'):
                D.setdefault(N(re.split(r'\[',w)[0]),f[-15:-4]+' '+l.strip()[:70])
c=[w.strip() for w in sys.stdin.read().replace('\n','،').split('،') if w.strip()]
for w in c:
    if N(w) in D: print('DÉJÀ',w,'→',D[N(w)])
print(len(c),'candidats')
