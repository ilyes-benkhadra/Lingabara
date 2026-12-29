# synrefus.py <niveau> <langue> : mots enseignés avec un synonyme dont la phrase n'accepte pas (ou pas autant de) variantes
import sys,re,glob
lv,lg=sys.argv[1:3]
for f in sorted(glob.glob(f'/home/user/{lv}src/{lg}/u*.txt')):
    n=0;mode='';w=None
    for l in open(f):
        l=l.rstrip('\n')
        if l=='##': n+=1;mode='v';w=None;continue
        if l.startswith('### '): mode='g'
        if mode!='v' or l.startswith('O ') or ' | ' not in l: continue
        if w is None: w=l;continue
        m=re.search(r'\*([^*]+)\*',l.split(' | ')[0])
        head=re.sub(r'\[[^\]]*\]|\{[^}]*\}','',w.split(' | ')[0])
        ns=len(head.split('~')); na=len([x for x in m[1].split('~') if x!='!' and not x.startswith('=')]) if m else 0
        if ns>1:
            star=m[1].split('~')[0]
            base=head.split('~')[0]
            same=star.lower()==base.lower() or star.lower()==re.sub(r"^(el|la|los|las|il|lo|i|gli|le|les|l'|der|die|das|the|un|une) ?",'',base.lower())
            if '!' in m[1].split('~') or (not same and na<ns): print(f'{f[-7:-4]}l{n} {w}  ||  {l}')
        w=None
