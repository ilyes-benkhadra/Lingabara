# ed.py <fichier> : stdin blocs « <<<\nancien\n===\nnouveau\n>>> » ; ou lignes « - mot » pour ôter un mot et sa phrase
import sys,re
p=sys.argv[1]; t=open(p,encoding='utf8').read(); s=sys.stdin.read()
for m in re.finditer(r'<<<\n(.*?)\n===\n(.*?)\n?>>>',s,re.S):
    a,b=m[1],m[2]; c=t.count(a)
    if c!=1: print('??',c,a[:80]); continue
    t=t.replace(a,b)
s=re.sub(r'<<<\n.*?>>>','',s,flags=re.S)
for l in s.split('\n'):
    if l.startswith('- '):
        L=t.split('\n'); i=[k for k,x in enumerate(L) if x.startswith(l[2:]) and '*' not in x and ' | ' in x]
        if len(i)!=1: print('?? mot',len(i),l); continue
        j=i[0]+1
        while j<len(L) and ('*' in L[j] and ' | ' in L[j] or L[j].startswith('O ')) and not L[j].startswith('###'): j+=1
        t='\n'.join(L[:i[0]]+L[j:])
    elif ' => ' in l:
        a,b=l.split(' => ',1); c=t.count(a)
        if c!=1: print('??',c,a[:80]); continue
        t=t.replace(a,b)
open(p,'w',encoding='utf8').write(t)
