# moins.py <dossier> : retire une réponse acceptée. stdin : « u01l4 texte exact de la réponse » (cherche ~réponse dans la leçon)
import re,sys
d=sys.argv[1]
for raw in sys.stdin:
    raw=raw.strip()
    if not raw: continue
    u,n,k=re.match(r'(u\d\d)l(\d) (.*)$',raw).groups(); f=f'{d}/{u}.txt'; L=open(f,encoding='utf8').read().split('\n')
    st=[i for i,x in enumerate(L) if x.strip()=='##']; a=st[int(n)-1]; b=st[int(n)] if int(n)<len(st) else len(L); c=0
    for i in range(a,b):
        y=re.sub(r'~'+re.escape(k)+r'(?=~|\*| /)','',L[i])
        if y!=L[i]: L[i]=y; c+=1
    if c!=1: print('??',c,raw)
    open(f,'w',encoding='utf8').write('\n'.join(L))
