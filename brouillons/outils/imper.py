import sys,re,glob
lv=sys.argv[1]
for f in sorted(glob.glob(f'/home/user/{lv}src/fr/u*.txt')):
    w=None;mode=''
    for i,l in enumerate(open(f),1):
        l=l.rstrip('\n')
        if l=='##': mode='v';w=None;continue
        if l.startswith('### '): mode='g'
        if mode!='v' or l.startswith('O ') or ' | ' not in l: continue
        if w is None: w=l;continue
        s=l.split(' | ')[0]; m=re.search(r'(.*)\*([^*]+)\*(.*)',s)
        g=w.split(' | ')[1]
        if m and g.startswith('to ') :
            pre=m[1]; st=m[2]
            if (pre=='' or re.search(r"(^|[:,;] |et |puis )(ne |n')?((te|vous|le|la|les|lui|me|nous|se|en|y) )?$",pre,re.I)) and not re.search(r'(^|~)\S+(er|ir|re)(~|$)',st.split('~')[0]):
                print(f"{f[-7:-4]}:{i} {l}")
        w=None
