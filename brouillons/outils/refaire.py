# refaire.py <langue> <niveau> prep|fin : prep = marque à refaire (s=None) les mots mal reconnus et met les anciens sons de côté ; fin = garde le meilleur des deux
import sys,json,glob,os,shutil
lang,lv,m=sys.argv[1:4]; S=float(os.environ.get('SEUIL','.75')); os.chdir('/home/user/lingabara')
R={}
for f in glob.glob(f'/tmp/ec.{lv}.{lang}.*.json'): R.update(json.load(open(f)))
rep=f'build/voix-{lang}.json'; old=f'/tmp/anciens.{lv}.{lang}'
D={}
for f in sorted(glob.glob(f'build/voix-{lang}*.json')): D.update(json.load(open(f)))
if m=='prep':
    os.makedirs(old,exist_ok=True); n=0
    for k,(t,s,h) in R.items():
        e=D.setdefault(k,{'t':t,'k':'word','s':None,'h':''})
        if s>=S: e['s']=s; e['h']=h
        else:
            e['s']=None; n+=1
            p=f'build/audio/{lang}/{k}.mp3'
            if os.path.exists(p): shutil.copy(p,old)
    for f in glob.glob(f'build/voix-{lang}.[0-9].json'): os.remove(f)
    json.dump(D,open(rep,'w'),ensure_ascii=False); print(lang,n,'à refaire')
else:
    P={}
    for f in sorted(glob.glob(f'build/voix-{lang}.[0-9].json')): P.update({k:v for k,v in json.load(open(f)).items() if k in R and R[k][1]<S and v['s'] is not None})
    mieux=gard=0; reste=[]
    for k,(t,s,h) in R.items():
        if s>=S: continue
        n=P.get(k)
        if n and n['s']>s: D[k]=n; mieux+=1; b=n['s']
        else:
            if os.path.exists(f'{old}/{k}.mp3'): shutil.copy(f'{old}/{k}.mp3',f'build/audio/{lang}/{k}.mp3')
            D[k]={'t':t,'k':'word','s':s,'h':h}; gard+=1; b=s
        if b<S: reste.append((b,t,D[k]['h']))
    for f in glob.glob(f'build/voix-{lang}.[0-9].json'): os.remove(f)
    json.dump(D,open(rep,'w'),ensure_ascii=False); print(lang,mieux,'améliorés',gard,'gardés; encore <',S,':',len(reste),sorted(reste))
