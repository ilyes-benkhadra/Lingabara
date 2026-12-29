# lire.py <dossier de langue> <unités…> : vocabulaire et règles sans questions ni ordres, pour relecture
import sys
for u in sys.argv[2:]:
    print('#### u'+u); w=None; mode=''
    for l in open(f'{sys.argv[1]}/u{u}.txt'):
        l=l.rstrip('\n')
        if l=='##': mode='v';w=None;continue
        if l.startswith('### '): mode='g'
        if mode=='v':
            if l.startswith('O '): continue
            if w is None: w=l.split(' | ')[0]+' = '+l.split(' | ')[1]; continue
            print(w+' ¦ '+l); w=None; continue
        if l.startswith(('Q ','O ')): continue
        print(l)
