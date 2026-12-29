# ecoute2.py <langue> <part/parts> <niveau> : relit les mots déjà enregistrés (petit modèle, puis grand si doute). N'enregistre rien d'autre qu'une note.
import sys,os,json,subprocess,re
sys.argv,av=[sys.argv[0]],sys.argv[1:]
os.environ.setdefault('VOIX_THREADS','1'); os.chdir('/home/user/lingabara'); sys.path.insert(0,'tools')
import numpy as np, voix as V
from difflib import SequenceMatcher
lang=av[0]; p,n=map(int,av[1].split('/')); lv=av[2]
C={c['key']:c for c in json.load(open('build/clips.json')) if c['lang']==lang and c['level']==lv and c['kind']!='sentence'}
T=list(C.values())[p::n]; q=V.asr_engine(lang,'small'); g=V.asr_engine(lang,'turbo')
def hear(x,asr):
    sr=16000; z=np.zeros(int(.4*sr),np.float32); parts=[z,x,z]
    if lang=='ar' and len(x)<1.6*sr: parts=[z,x,z[:len(z)//2],x,z[:len(z)//2],x,z]
    st=asr.create_stream(); st.accept_waveform(sr,np.concatenate(parts)); asr.decode_stream(st); return st.result.text.strip()
def score(w,got):
    a,b=V.norm(w,lang),V.norm(got,lang)
    if re.search(r'\d',got) and not re.search(r'\d',w): return 1.0
    if a and a in b: return 1.0
    if lang=='ar' and len(a) and len(b)>1.5*len(a): return max(SequenceMatcher(None,a,b[i:i+len(a)]).ratio() for i in range(len(b)-len(a)+1))
    return SequenceMatcher(None,a,b).ratio()
R={}
for i,c in enumerate(T):
    f=f"build/audio/{lang}/{c['key']}.mp3"
    if not os.path.exists(f): R[c['key']]=(c['text'],0,'absent'); continue
    x=np.frombuffer(subprocess.run(['ffmpeg','-v','error','-i',f,'-f','s16le','-ar','16000','-ac','1','-'],capture_output=True).stdout,'<i2').astype(np.float32)/32768
    h=hear(x,q); s=score(c['text'],h)
    if s<.99:
        h2=hear(x,g); s2=score(c['text'],h2)
        if s2>s: s,h=s2,h2
    R[c['key']]=(c['text'],round(s,2),h)
    if i%25==24: json.dump(R,open(f'/tmp/ec.{lv}.{lang}.{p}.json','w'),ensure_ascii=False)
json.dump(R,open(f'/tmp/ec.{lv}.{lang}.{p}.json','w'),ensure_ascii=False); print(lang,p,len(R),'fini')
