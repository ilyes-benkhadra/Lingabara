#!/usr/bin/env python3
# Retire les lignes O dont le premier mot ou les mots diffèrent de la phrase (premier mot fixe dans l'exercice).
import sys,re,glob,unicodedata
def ws(s):
    s=re.sub(r'\*([^*~]*)(~[^*]*)?\*',r'\1',s)
    return [w for w in re.sub(r'[^\w\'’\- ]',' ',s.lower()).split()]
for f in sys.argv[1:]:
    out=[];cur=None;n=0
    for l in open(f,encoding='utf8').read().split('\n'):
        if l.startswith('O '):
            a=ws(l[2:])
            if cur and (sorted(a)!=sorted(cur) or a[0]!=cur[0] or a==cur):
                n+=1; print('-',f.split('/')[-1],l); continue
        elif l.startswith('E '): cur=ws(l[2:].split(' = ')[0])
        elif ' | ' in l and not l.startswith(('T|','#')): cur=ws(l.split(' | ')[0])
        out.append(l)
    open(f,'w',encoding='utf8').write('\n'.join(out))
