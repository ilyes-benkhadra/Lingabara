# formes.py <niveau> <langue> : options et mots absents des listes de fréquence (formes peut-être inexistantes)
import sys,re,glob
sys.path.append('/home/user/wf')
from wordfreq import zipf_frequency as z
LV,l=sys.argv[1:3]
for f in sorted(glob.glob(f'/home/user/{LV}src/{l}/u*.txt')):
    for i,L in enumerate(open(f,encoding='utf8'),1):
        if not L.startswith('Q '): continue
        q,r=L.strip().rsplit(' > ',1)
        for k,o in enumerate(re.split(r' / |~',r)):
            for w in re.findall(r"[^\W\d_]+",o):
                if z(w,l)==0: print(f'{f[-6:-4]}:{i} {w}   | {L[2:].split(" = ")[0]} > {r}')
