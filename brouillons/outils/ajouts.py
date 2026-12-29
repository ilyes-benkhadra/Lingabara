# ajouts.py <ancien dossier> <nouveau dossier> : montre seulement les réponses ajoutées, avec la phrase
import sys,re,glob,difflib,os
a,b=sys.argv[1:3]; H=re.compile('[\u064b-\u0652\u0670]')
for f in sorted(glob.glob(b+'/u*.txt')):
    A=open(a+'/'+os.path.basename(f),encoding='utf8').read().split('\n'); B=open(f,encoding='utf8').read().split('\n')
    for t,i,j,k,l in difflib.SequenceMatcher(None,A,B,autojunk=False).get_opcodes():
        if t=='equal': continue
        old=set(re.split(r'[~*|/>\[\] ]+',' '.join(A[i:j])))
        for x in B[k:l]:
            if x.startswith('O '): continue
            if x.startswith('Q '):
                s,_,o=x.partition(' > '); s=s[2:]; tr=re.split(r' = ',s); o=o.split(' / ')[0]
                print(os.path.basename(f)[1:3],'Q',H.sub('',tr[0]),'>',H.sub('',o))
            elif '*' in x or '~' in x or ' | ' in x:
                p=x.split(' | ')[0] if ' | ' in x else x.split(' = ')[0]
                print(os.path.basename(f)[1:3],H.sub('',p))
