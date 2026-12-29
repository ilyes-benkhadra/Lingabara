# rep.py <niveau> : remplacements exacts. stdin : « langue/uNN ⟹ ancien ⟹ nouveau » (une fois chacun ; signale 0 ou plusieurs)
import sys
LV=sys.argv[1]; n=0
for raw in sys.stdin:
    raw=raw.rstrip('\n')
    if not raw.strip() or raw.startswith('#'): continue
    p=raw.split(' ⟹ ')
    if len(p)!=3: print('?? format',raw[:80]); continue
    f=f'/home/user/{LV}src/{p[0].strip()}.txt'; s=open(f,encoding='utf8').read(); a,b=p[1],p[2]
    a=a.replace('⏎','\n'); b=b.replace('⏎','\n')
    c=s.count(a)
    if c!=1: print('??',c,'fois :',p[0],a[:90]); continue
    open(f,'w',encoding='utf8').write(s.replace(a,b)); n+=1
print(n,'remplacements')
