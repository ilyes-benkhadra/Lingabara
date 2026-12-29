# mesure-s.py <dossier> <niveau> <langues…> : compte les sons qui finissent par un sifflement alors que le texte finit par une voyelle
import sys,json,os; from concurrent.futures import ProcessPoolExecutor
d,lv=sys.argv[1:3]; os.chdir(d); sys.path.insert(0,'/home/user/lingabara/tools'); import voix
C=[c for c in json.load(open('build/clips.json')) if c['level']==lv]
def f(c):
    p=f"build/audio/{c['lang']}/{c['key']}.mp3"
    return c['lang'],c['key'],c['text'],(voix.hiss(voix.load(p),24000)[0] if os.path.exists(p) else -1)
if __name__=='__main__':
    for l in sys.argv[3:]:
        T=[c for c in C if c['lang']==l and voix.ends_open(l,c['text'])]
        with ProcessPoolExecutor(3) as ex: R=list(ex.map(f,T,chunksize=20))
        b=[r for r in R if r[3]>=15]; print(l,'finissent par une voyelle',len(T),'absents',sum(r[3]<0 for r in R),'sifflent',len(b),[r[2] for r in b[:8]],flush=True)
        json.dump([r[1] for r in b],open(f'/tmp/siffle-{lv}-{l}.json','w'))
