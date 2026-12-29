# ajout.py <niveau> : stdin « lang/uNN | premier mot marqué (ou début de phrase…*mot) | alt~alt » ajoute des variantes acceptées à une phrase
import sys,re
lv=sys.argv[1]
for r in sys.stdin:
    r=r.strip()
    if not r or r.startswith('#'): continue
    p=[x.strip() for x in r.split('|')]
    f=f'/home/user/{lv}src/{p[0]}.txt'
    L=open(f).read().split('\n'); hit=[]
    for i,l in enumerate(L):
        if ' | ' not in l or l[:2] in('Q ','T|','E ','O ','H|'): continue
        s,t=l.split(' | ',1)
        m=re.search(r'\*([^*]+)\*',s)
        if m and (m[1].split('~')[0]==p[1] or (p[1].endswith('…') and l.startswith(p[1][:-1]))): hit.append((i,m))
    if len(hit)!=1: print('??',len(hit),r); continue
    i,m=hit[0]; A=m[1].split('~'); end=[]
    if A[-1]=='!': end=['!'];A=A[:-1]
    new=[x for x in p[2].split('~') if x not in A]
    if not new: print('déjà',r); continue
    s,t=L[i].split(' | ',1)
    s=s[:m.start()]+'*'+'~'.join(A+new+end)+'*'+s[m.end():]
    L[i]=s+' | '+t; open(f,'w').write('\n'.join(L))
