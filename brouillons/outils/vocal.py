# vocal.py <niveau> : mots arabes vocalisés autrement que d'habitude (corpus A1+A2+niveau) ; sort les formes rares du niveau
import re,sys,glob
from collections import defaultdict,Counter
lv=sys.argv[1]
W=re.compile('[\u0621-\u0652\u0670\u0671]+')
H='\u064b-\u0652\u0670'
def base(w): # sans la voyelle finale ni l'article/particules
    w=re.sub('[%s]+$'%H,'',w)
    return w
nh=lambda s:re.sub('[%s]'%H,'',s)
D=defaultdict(Counter); ex={}
src=[(f,0) for f in glob.glob('/home/user/lingabara/content/a[12]/**/ar*',recursive=True)+glob.glob('/home/user/lingabara/content/a[12]/vocab/ar/*.txt') if f.endswith('.txt')]
src+=[(f,1) for f in sorted(glob.glob(f'/home/user/{lv}src/ar/*.txt'))]
for f,mine in src:
    for i,l in enumerate(open(f,encoding='utf8'),1):
        l=l.replace('*','').replace('ـ','')
        for w in W.findall(l):
            if len(nh(w))<3 or not re.search('[%s]'%H,w): continue
            w=re.sub('^(وَ|فَ)(?=[^\u0640]{3})','',w)
            b=base(w); b=re.sub('^(ال)','ال',b)
            D[nh(b)][b]+=1
            if mine: ex.setdefault(b,(f[-7:],i,l.strip()[:110]))
mine=lambda v:v in ex
n=0
for k,c in sorted(D.items()):
    if len(c)<2: continue
    top=c.most_common(1)[0]
    for v,m in c.items():
        if m<=int(sys.argv[2]) and top[1]>=int(sys.argv[3]) and v in ex and v!=top[0]:
            print(v,m,'|',top[0],top[1],'|',*ex[v][:2],ex[v][2][:80]); n+=1
print(n)
