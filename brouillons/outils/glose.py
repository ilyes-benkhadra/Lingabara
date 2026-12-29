# glose.py : stdin « lv lang leçon | mot (début de ligne) | nouvelle traduction »
import sys,re
for l in sys.stdin:
    l=l.strip()
    if not l: continue
    k,w,g=[x.strip() for x in l.split(' | ')]; lv,lg,n=k.split(); n=int(n); u=(n-1)//5+1; i=(n-1)%5+1
    f=f'/home/user/{lv}src/{lg}/u{u:02d}.txt'; L=open(f).read().split('\n'); c=0; h=[]
    for j,x in enumerate(L):
        if x=='##': c+=1; mode='v'; w0=None; continue
        if c!=i: continue
        if x.startswith('### '): mode='g'
        if mode!='v' or x.startswith('O ') or ' | ' not in x: continue
        if w0 is None:
            w0=x
            if re.match(re.escape(w)+r'($|[ ~\[\{(])',x.split(' | ')[0]): h.append(j)
        else: w0=None
    if len(h)!=1: print('??',l,len(h)); continue
    p=L[h[0]].split(' | '); print(lg,n,p[0],':',p[1],'->',g); p[1]=g; L[h[0]]=' | '.join(p); open(f,'w').write('\n'.join(L))
