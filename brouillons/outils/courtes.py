# courtes.py <dossier> [u..] : phrases de 4 à 7 mots sans ligne O (exercice « remettre dans l'ordre »)
import re,glob,sys
sel=sys.argv[2:]
for f in sorted(glob.glob(sys.argv[1]+'/u*.txt')):
    if sel and f[-7:-4] not in sel: continue
    out=[]; L=open(f).read().split('\n')
    for i,l in enumerate(L):
        if l.startswith(('Q ','O ','T|','!','#')) : continue
        if l.startswith('E '): s=l[2:].split(' = ')[0]
        elif ' | ' in l and '*' in l.split(' | ')[0]: s=l.split(' | ')[0]
        else: continue
        if i+1<len(L) and L[i+1].startswith('O '): continue
        s=re.sub(r'\*([^*~]*)(~[^*]*)?\*',r'\1',s)
        n=len([w for w in re.split(r"\s+",s.strip()) if re.search(r'\w',w)])
        if 4<=n<=7: out.append(s.strip())
    print(f[-7:-4],' / '.join(out))
