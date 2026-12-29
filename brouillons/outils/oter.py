# oter.py <niveau> <langue> : enlève des ordres (lignes O) ; stdin : un ordre par ligne, ponctuation, majuscules et voyelles libres
import sys,re,glob
LV,lang=sys.argv[1:3]
H=re.compile('[\u064b-\u0652\u0670]')
def key(s):
    s=s.lower().replace('’',"'")
    if lang=='ar': s=re.sub('[أإٱآ]','ا',H.sub('',s))
    return tuple(re.sub(r'[.,!?¿¡;:"«»“”…()،؟؛–—]',' ',s).split())
W={key(l):l.strip() for l in sys.stdin if l.strip()}; vus=set(); n=0
for f in sorted(glob.glob(f'/home/user/{LV}src/{lang}/u*.txt')):
    L=open(f,encoding='utf8').read().split('\n'); out=[]
    for l in L:
        if l.startswith('O ') and key(l[2:]) in W: vus.add(key(l[2:])); n+=1; continue
        out.append(l)
    if out!=L: open(f,'w',encoding='utf8').write('\n'.join(out))
for k,v in W.items():
    if k not in vus: print('??',v)
print(lang,n,'ordres enlevés')
