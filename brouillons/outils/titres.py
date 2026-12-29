# titres.py <dossier> : mots annoncés après « : » dans un titre de grammaire et absents du reste du point
import re,sys,glob,unicodedata
ar=sys.argv[1].rstrip('/').endswith('ar')
def n(s): return re.sub('[\u064b-\u0652]','',s).lower().replace('’',"'") if ar else s.lower().replace('’',"'")
for f in sorted(glob.glob(sys.argv[1]+'/u*.txt')):
    les=0; L=open(f,encoding='utf8').read().split('\n'); t=None; body=[]
    def out():
        if not t or ':' not in t: return
        b=n(' '.join(body)); x=t.split(':',1)[1]
        for w in re.split(r'[,/،]| et | ou | and | or |…|\.\.\.|\+',x):
            w=re.sub(r'\(.*?\)','',w).strip(' !?.«»')
            if w and n(w) not in b: print(f[-7:-4]+f'l{les}',t[4:],'=>',w)
    for x in L+['##']:
        if x.strip()=='##': out(); t=None; body=[]; les+=1
        elif x.startswith('### '): t=x; body=[]
        elif t: body.append(x.replace('*',''))
