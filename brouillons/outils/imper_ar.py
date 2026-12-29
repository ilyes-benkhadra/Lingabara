# phrases arabes dont la traduction marque un impératif ou un « tu/vous » : le féminin et le pluriel sont-ils acceptés ?
import sys,re,glob
lv=sys.argv[1]
H=re.compile(r'[\u064b-\u0652\u0670\u0640]')
for f in sorted(glob.glob(f'/home/user/{lv}src/ar/u*.txt')):
    w=None;mode=''
    for i,l in enumerate(open(f),1):
        l=l.rstrip('\n')
        if l=='##': mode='v';w=None;continue
        if l.startswith('### '): mode='g'
        if mode!='v' or l.startswith('O ') or ' | ' not in l: continue
        if w is None: w=l;continue
        s,t=l.split(' | ')[:2]
        m=re.search(r'\*([^*]+)\*',s); mt=re.search(r'\*([^*]+)\*',t)
        if m and mt:
            fr=t
            a=H.sub('',m[1].split('~')[0])
            verb=re.match(r'^(ا|أ|ت|\S{2,5}$)',a)
            # sujet tu/vous : le mot marqué suit tu/vous ou est à l'impératif
            before=t[:mt.start()]
            if re.search(r"\b(tu|vous|t'|ne|n')\s*$",before,re.I) or re.search(r"-(tu|vous|toi|le|la|les|moi|lui)\b",t[mt.start():mt.end()+6]) or (re.search(r"(^|[.!?,:;] ?)$",before) and re.search(r"^\*?[A-ZÉÀÊ]?\w+(e|s|ez|is|ds|ts)\b",mt[1])) or re.search(r"\b(tu|vous|te|toi)\b",mt[1]):
                print(f"{f[-7:-4]}:{i} {l}")
        w=None
