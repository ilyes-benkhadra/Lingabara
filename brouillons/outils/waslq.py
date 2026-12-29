# Voyelle d'appui dans les questions à trou : l'option juste devant un alif de liaison, ou le mot avant le trou
import re,sys
def appui(m): # mot finissant par sukun
    w=m
    if re.search(r'(هُمْ|كُمْ|تُمْ)$',w): return w[:-1]+'ُ'
    if re.search(r'^مِنْ$',w): return w[:-1]+'ِ'
    return w[:-1]+'ِ'
for f in sys.argv[1:]:
    out=[]
    for n,l in enumerate(open(f),1):
        if l.startswith('Q '):
            m=re.match(r'Q (.*?)( \[[^\]]*\])? = (.*) > (.*)\n',l)
            if not m: out.append(l); print('??',n,l); continue
            q,ind,tr,opts=m.groups(); ind=ind or ''
            o=[[v for v in x.strip().split('~')] for x in opts.split(' / ')]
            new=l
            if re.search(r'___ +ا',q) and any(v.endswith('ْ') for x in o for v in x):
                suiv=re.search(r'___ +(\S+)',q).group(1)
                if True:
                    o=[[ (('مِنَ' if v=='مِنْ' and suiv.startswith('ال') else appui(v)) if v.endswith('ْ') else v) for v in x] for x in o]
            if o[0][0].startswith('ا') and not o[0][0].startswith(('اَ','اِ','اُ')) and re.search(r'ْ ___',q):
                q=re.sub(r'(\S*ْ) ___',lambda m:appui(m.group(1))+' ___',q)
            new='Q '+q+ind+' = '+tr+' > '+' / '.join('~'.join(x) for x in o)+'\n'
            if new!=l: print(f[-7:-4],n,new.strip()[:170])
            l=new
        out.append(l)
    open(f,'w').write(''.join(out))
