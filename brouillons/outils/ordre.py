# ordre.py <langue> [fichier] : lit « phrase affichée => autre ordre » (plusieurs séparés par |) et ajoute les lignes O sous la phrase dans les sources
import sys,re,glob,os
lang=sys.argv[1]
base=f"/home/user/{os.environ.get('LV','a2')}src/{lang}/"
files={f:open(f).read().split('\n') for f in sorted(glob.glob(base+'u*.txt'))}
def norm(s): return re.sub(r'\s+',' ',s).strip()
def plain(line):
    l=line
    if l.startswith('E '): l=l[2:].split(' = ')[0]
    elif ' | ' in l: l=l.split(' | ')[0]
    else: return None
    l=re.sub(r'\*([^*]*)\*',lambda m:m.group(1).split('~')[0],l)
    return norm(l)
mots=lambda s:sorted(re.sub(r'[.,;:!?¡¿„“"«»…]','',s).lower().split())
n=0
for raw in sys.stdin:
    raw=raw.strip()
    if not raw: continue
    a,b=raw.split(' => ',1)
    a=norm(a); done=False
    for o in b.split(' | '):
        if mots(o)!=mots(a): print('!! mots',a,'=>',o); 
        if mots(o)!=mots(a) : continue
        if o.split()[0].strip('¡¿.,').lower()!=a.split()[0].strip('¡¿.,').lower(): print('!! premier mot',o); continue
        ok=False
        for f,ls in files.items():
            for i,l in enumerate(ls):
                if l.startswith(('Q ','O ','T|','!','#')): continue
                if plain(l)==a:
                    j=i+1
                    while j<len(ls) and ls[j].startswith('O '):
                        if norm(ls[j][2:])==norm(o): ok=True
                        j+=1
                    if not ok: ls.insert(j,'O '+o); n+=1; ok=True
                    break
            if ok: break
        if not ok: print('!! introuvable',a)
for f,ls in files.items(): open(f,'w').write('\n'.join(ls))
print(lang,n,'ordres ajoutés')
