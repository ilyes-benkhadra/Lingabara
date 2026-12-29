# premieres lignes de tableau qui ressemblent a un titre
import re,glob,sys
MOTS=r'^(personne|verbe|adjectif|nom|situation|masculin|féminin|masculine|feminine|singulier|pluriel|singular|plural|infinitif|infinitive|présent|present|passé|forme|sens|exemple|cas|temps|english|français|person|quand|direct|sujet|subject|genre|affirmatif|négatif|positive|avant|statement|question|question word)$'
fs=sys.argv[1:]
for f in fs:
    L=open(f,encoding='utf8').read().split('\n')
    for i,x in enumerate(L):
        if x.startswith('T|') and not L[i-1][:2] in('T|','H|'):
            c=[y.strip() for y in x[2:].split('|')]; n=[y.strip() for y in L[i+1][2:].split('|')] if L[i+1].startswith('T|') else []
            k=sum(bool(re.match(MOTS,y.lower())) for y in c)
            un=all(' ' not in y and '-' not in y and '→' not in y and '*' not in y for y in c)
            if c[0]=='' or k>=2 or (un and len(c)>=3): print(f.replace('/home/user/','').replace('grammar/',''),i+1,x[2:],' // ',L[i+1][2:])
