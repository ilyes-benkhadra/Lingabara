#!/usr/bin/env python3
# rempl.py <dossier langue> < blocs : "u15l3 mot" puis ligne mot, ligne phrase, lignes O ; blocs séparés par une ligne vide.
import sys,re,os
d=sys.argv[1]
for b in re.split(r'\n\s*\n',sys.stdin.read().strip()):
    L=b.split('\n'); m=re.match(r'u(\d+)l(\d+) (.*)',L[0])
    if not m: print('?? ',L[0]); continue
    f=f'{d}/u{int(m[1]):02d}.txt'; x=open(f,encoding='utf8').read().split('\n')
    les=0; i0=None; gram=False
    for i,l in enumerate(x):
        if l.startswith('##') and not l.startswith('###'): les+=1; gram=False
        if l.startswith('###'): gram=True
        if les==int(m[2]) and not gram and ' | ' in l:
            w=re.split(r'[~\[{]',l.split(' | ')[0])[0].strip()
            if w==m[3].strip() and '*' not in l.split(' | ')[0]: i0=i; break
    if i0 is None: print('introuvable',L[0]); continue
    j=i0+2
    while j<len(x) and x[j].startswith('O '): j+=1
    x[i0:j]=L[1:]
    open(f,'w',encoding='utf8').write('\n'.join(x))
