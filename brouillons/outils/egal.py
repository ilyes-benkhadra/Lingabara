# egal.py <dossier> : indices égaux à la réponse, ou réponse unique identique à une option fausse
import re,sys,glob,unicodedata
def k(s): return re.sub(r"[\u064b-\u0652\u0670]",'',s).strip().lower()
n=0
for f in sorted(glob.glob(sys.argv[1]+'/u*.txt')):
    for i,l in enumerate(open(f,encoding='utf8'),1):
        if not l.startswith('Q '): continue
        q,o=l.rsplit(' > ',1); m=re.search(r'\[([^\]]*)\] = ',q); O=[x.strip() for x in o.split(' / ')]
        good=[k(x) for x in O[0].split('~')]
        if m and k(re.split(r'[,(+]',m[1])[0]) in good: print(f'{f[-7:]}:{i} INDICE {l.strip()}'); n+=1
        if len(O)!=3 or any(k(x) in good for x in O[1:]) or k(O[1])==k(O[2]): print(f'{f[-7:]}:{i} OPTIONS {l.strip()}'); n+=1
print(n)
