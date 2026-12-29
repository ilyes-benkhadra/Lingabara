# connus.py <langue> [niveaux…] : mots déjà enseignés, compacts
import sys,glob,re
L=sys.argv[1]; lv=sys.argv[2:] or ['a2','b1']
A={'es':r'^(el|la|los|las) ','it':r"^(il |lo |la |i |gli |le |l'|l’)",'de':r'^(der|die|das) ','fr':r"^(le |la |les |l'|l’)",'en':r'^(the|to|a|an) ','ar':r'^ال'}[L]
for v in lv:
    W=[]
    for f in sorted(glob.glob(f'/home/user/lingabara/content/{v}/vocab/{L}/*.txt')):
        for l in open(f,encoding='utf8'):
            if ' | ' in l and '*' not in l and l[0] not in '#':
                w=re.sub(r'\[.*?\]|\{.*?\}|\(.*?\)','',l.split(' | ')[0]).strip()
                if L=='ar': w=re.sub('[\u064b-\u0652\u0670\u0640]','',w)
                W.append(re.sub(A,'',w))
    print(v+':','; '.join(W))
