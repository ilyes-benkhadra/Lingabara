import sys,re,glob
lv,lg=sys.argv[1:3]
for f in sorted(glob.glob(f'/home/user/{lv}src/{lg}/u*.txt')):
    w=None;mode=''
    for i,l in enumerate(open(f),1):
        l=l.rstrip('\n')
        if l=='##': mode='v';w=None;continue
        if l.startswith('### '): mode='g'
        if mode!='v' or l.startswith('O ') or ' | ' not in l: continue
        if w is None: w=l;continue
        s,t=l.split(' | ')[:2]
        m=re.search(r'\*([^*]+)\*',t)
        if m and re.search(r"\b(vous|votre|vos)\b|\w[^c]ez\b",m[1],re.I) and 'chez' not in m[1]: print(f"{f[-7:-4]}:{i} {l}")
        w=None
