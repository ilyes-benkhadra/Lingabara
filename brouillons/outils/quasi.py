# quasi.py <langue> [niveau] : mots du niveau presque identiques (forme proche) à un mot déjà enseigné, ou à un autre mot du même niveau, avec un sens en commun
import re,sys,glob,difflib,unicodedata
L=sys.argv[1]; LV=sys.argv[2] if len(sys.argv)>2 else 'b2'
src=open('/home/user/a2tools/deja2.py').read().split('c=[w.strip()')[0]
sys.argv=['x',L,LV]
W=[]  # (niveau, forme, sens)
exec(src.split('D={}')[0])
def lit(f,niv):
    n=0
    for l in open(f,encoding='utf8'):
        if l.startswith('##') and not l.startswith('###'): n+=1
        if '|' in l and not l.startswith(('T|','H|','!','E ','Q ','O ')) and '*' not in l and '___' not in l:
            p=l.strip().split('|')
            W.append((niv+'l'+str(n),N(p[0].split('~')[0]),p[0].strip(),p[1].strip()))
COL={'fr':0,'es':1,'it':2,'de':3,'en':4,'ar':5}[L]
for f in sorted(glob.glob('/home/user/lingabara/content/a1/vocab/u*.txt')):
    for l in open(f,encoding='utf8'):
        p=l.split('|')
        if len(p)==6 and '*' not in l: W.append(('a1'+f[-8:-4],N(p[COL].split('~')[0]),p[COL].strip(),(p[4] if L=='fr' else p[0]).strip()))
for lv in ('a2','b1'):
    if lv>=LV: break
    for f in sorted(glob.glob(f'/home/user/{lv}src/{L}/u*.txt')): lit(f,lv+f[-8:-4])
k=len(W)
for f in sorted(glob.glob(f'/home/user/{LV}src/{L}/u*.txt')): lit(f,LV+f[-8:-4])
def S(g):
    g=re.sub(r'\(.*?\)','',g.lower().replace('’',"'"))
    out=set()
    for s in g.split(','):
        for w in re.split(r"[^a-zà-ÿœ-]+",s):
            if len(w)>3 and w not in ('être','avoir','faire','dans','pour','avec','sans','quelque','chose','some','something','with','from','have','that','make','mettre','prendre','donner','very','plus'): out.add(w[:6])
    return out
seen=0
for i in range(k,len(W)):
    a=W[i]; sa=S(a[3])
    for b in W[:i]:
        if a[1]==b[1]: r=1
        else:
            if abs(len(a[1])-len(b[1]))>4: 
                continue
            m=difflib.SequenceMatcher(None,a[1],b[1])
            if m.quick_ratio()<.78: continue
            r=m.ratio()
        if r>=.78 and (r==1 or sa&S(b[3])):
            seen+=1; print(f'{a[0]} {a[2]} <{a[3]}>  ≈  {b[0]} {b[2]} <{b[3]}>')
print(seen)
