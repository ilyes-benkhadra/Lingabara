import re,sys,glob
n=0
for d in sys.argv[1:]:
    for f in sorted(glob.glob(d+'/u*.txt')):
        for i,l in enumerate(open(f),1):
            if not l.startswith('Q ') or not re.search(r'\[[^\]]+\] =',l): continue
            o=[x.strip() for x in l.rsplit(' > ',1)[1].split(' / ')]
            k=lambda s: re.sub(r"['’\s\-]",'',s.lower())
            good=[k(x) for x in o[0].split('~')]
            if any(k(x) in good for x in o[1:]): print(f'{f}:{i}: {l.strip()}'); n+=1
print(n,'à corriger')
