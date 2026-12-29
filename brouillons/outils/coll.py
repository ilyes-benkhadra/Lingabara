import re,sys
p=sys.argv[1]; L=open(p).read().split('\n')
for i,l in enumerate(L):
    if l.startswith(('T|','!','Q','#')) or '**' in l: continue
    l=re.sub('لِـ\\*ال','*لِل',l)
    l=re.sub('([وف]\u064E)\\*ا[\u0650\u064F]','\\1*ا',l)
    L[i]=re.sub('([بلسفكو][\u064E\u0650])ـ\\*','*\\1',l)
open(p,'w').write('\n'.join(L))
