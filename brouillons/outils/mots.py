# mots.py <langue> [niveau] : stdin « u01l2 | ancien mot | nouveau mot | sens | phrase | traduction » ; remplace le mot dans la source ; refuse un mot déjà enseigné (préfixe ! = homographe accepté)
import re,sys,glob
L=sys.argv[1]; LV=sys.argv[2] if len(sys.argv)>2 else 'b2'
src=open('/home/user/a2tools/deja2.py',encoding='utf8').read().split("for lv in (")[0].replace("L=sys.argv[1]; LV=sys.argv[2] if len(sys.argv)>2 else 'b2'","")
exec(src)
C={}
for lv in ('a1','a2','b1','b2','c1'):
    if lv>=LV: break
    for f in sorted(glob.glob(f'/home/user/lingabara/content/{lv}/vocab/{L}/*.txt')): lit(f,lv+f[-8:-4])
B={}; 
for f in sorted(glob.glob(f'/home/user/{LV}src/{L}/u*.txt')):
    for l in open(f,encoding='utf8'):
        if '|' in l and not l.startswith(('T|','!','E ','Q ','O ')) and '*' not in l and '___' not in l:
            for w in l.split('|')[0].split('~'): B.setdefault(N(w),[]).append(f[-7:-4])
ok=0; T={}
for l in sys.stdin:
    l=l.rstrip('\n')
    if not l.strip(): continue
    p=[x.strip() for x in l.split(' | ')]
    if len(p)!=6: print('FORMAT',l[:100]); continue
    loc,old,new,sens,ph,tr=p; forc=new.startswith('!'); new=new.lstrip('!'); u,le=loc.split('l'); le=int(le)
    if '*' not in ph or '*' not in tr: print('ÉTOILE',l[:100]); continue
    k=[N(w) for w in new.split('~')]
    d=[(w,D.get(w) or B.get(w)) for w in k if w in D or w in B]
    if d and not forc: print('DÉJÀ',loc,old,'→',d); continue
    f=f'/home/user/{LV}src/{L}/{u}.txt'; s=T.get(f) or open(f,encoding='utf8').read().split('\n')
    idx=[i for i,x in enumerate(s) if x.strip()=='##']; a=idx[le-1]; z=idx[le] if le<len(idx) else len(s)
    i=next((i for i in range(a,z) if ' | ' in s[i] and '*' not in s[i] and old in [x.strip() for x in re.sub(r'\[.*?\]|\(.*?\)','',s[i].split(' | ')[0]).split('~')]),None)
    if i is None: print('ABSENT',loc,old); continue
    s[i]=f'{new} | {sens}'; s[i+1]=f'{ph} | {tr}'; T[f]=s; ok+=1
    for w in k: B.setdefault(w,[]).append(u)
for f,s in T.items(): open(f,'w',encoding='utf8').write('\n'.join(s))
print(ok,'remplacés')
