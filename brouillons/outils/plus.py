# plus.py <dossier source de la langue> : ajoute des réponses justes. stdin, une ligne par ajout :
#   u01l4 pendant => durant~autre            (mot étoilé d'une phrase de la leçon, sans harakat pour l'arabe)
#   u04l4 G durée => durant                  (question de grammaire : réponse attendue ou indice entre crochets)
import re,sys
d=sys.argv[1]; F={}
nh=lambda s: re.sub('[\u064b-\u0652\u0670]','',s) if d.rstrip('/').endswith('ar') else s
ok=0
for raw in sys.stdin:
    raw=raw.strip()
    if not raw or raw.startswith('#'): continue
    m=re.match(r'(u\d\d)l(\d) (G )?(.*?) => (.*)$',raw)
    if not m: print('?? forme',raw); continue
    u,n,g,k,new=m.groups(); n=int(n); f=f'{d}/{u}.txt'
    L=F.setdefault(f,open(f,encoding='utf8').read().split('\n'))
    st=[i for i,x in enumerate(L) if x.strip()=='##']; a=st[n-1]; b=st[n] if n<len(st) else len(L)
    k=nh(k.strip()); hits=[]
    for i in range(a,b):
        x=L[i]
        if g:
            if x.startswith('Q '):
                right=x.rsplit(' > ',1)[1].split(' / ')[0]; cue=(re.search(r'\[([^\]]*)\]',x) or [0,''])[1]
                if nh(right.split('~')[0].strip())==k or nh(cue)==k or (nh(x[2:]).startswith(k) and len(k)>8): hits.append(i)
        else:
            if '|' in x and not x.startswith(('T|','Q ','E ','O ','!')):
                mm=re.search(r'\*([^*]*)\*',x.split('|')[0])
                if mm and nh(mm[1].split('~')[0].strip())==k: hits.append(i)
    if g and len(hits)>1:
        h2=[i for i in hits if nh((re.search(r'\[([^\]]*)\]',L[i]) or [0,''])[1])!='']
        hits=h2 or hits
    if len(hits)!=1: print('??',len(hits),raw); continue
    i=hits[0]; x=L[i]; alts=[y.strip() for y in new.split('~') if y.strip()]
    if g:
        left,opts=x.rsplit(' > ',1); o=opts.split(' / '); have=[y.strip() for y in o[0].split('~')]
        for y in alts:
            if y in [z.strip() for z in o[1:]]: print('!! option fausse',y,':',x)
            elif y in have: print('déjà',y,raw)
            else: have.append(y)
        o[0]='~'.join(have); L[i]=left+' > '+' / '.join(o)
    else:
        mm=re.search(r'\*([^*]*)\*',x); have=[y.strip() for y in mm[1].split('~')]
        for y in alts:
            if y in have: print('déjà',y,raw)
            else: have.append(y)
        if '!' in have: have.remove('!'); have.append('!')
        L[i]=x[:mm.start()]+'*'+'~'.join(have)+'*'+x[mm.end():]
    ok+=1
for f,L in F.items(): open(f,'w',encoding='utf8').write('\n'.join(L))
print(ok,'lignes changées')
