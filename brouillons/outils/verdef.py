# verdef.py <langue> <fichier de défauts> <dump> : pour chaque réponse « refusée » des tableaux C et D, vérifie qu'elle est maintenant acceptée
import sys,re,unicodedata
lang,df,dump=sys.argv[1:4]
def n(s):
    s=re.sub('[\u064b-\u0652\u0670]','',s); s=re.sub('[أإآ]','ا',s)
    s=unicodedata.normalize('NFC',s.lower()); return re.sub(r"[^\w]",'',s)
D={};cur=None
for l in open(dump):
    if l.startswith('== '): cur=l[3:].strip(); D[cur]=[]
    else: D[cur].append(l.rstrip('\n'))
sec=None; ok=0
noms={'Français':'fr','Espagnol':'es','Italien':'it','Allemand':'de','Anglais':'en','Arabe':'ar'}
for l in open(df):
    if l.startswith('## '): sec=l[3]
    if l.startswith('### '):
        sec=l[4:6]; sl=next((v for k,v in noms.items() if k in l),None)
    if sec not in('C','D1','D2','D3','D4','D5','D6','D7') or not l.startswith('| ') or l.startswith('| Où'): continue
    c=[x.strip() for x in l.strip().strip('|').split(' | ')]
    lead=c[0].split(',')[0].split()
    if lead[0] in noms.values(): lg,u=lead[0],lead[1]
    else: lg,u=sl,lead[0]
    if lg!=lang: continue
    m=re.match(r'u(\d+)l(\d+)',u); key='u%02dl%s'%(int(m[1]),m[2])
    if sec=='C': ph,exp,ref=c[1],c[2],c[3]; refs=[re.sub(r'\(.*?\)?$','',ref).strip()]
    else:
        i=next(i for i,x in enumerate(c) if '**' in x); ph=c[i]; ref=c[i+2]; refs=re.split(r', ',ref)
    if sec=='C':
        a,b=(ph.split('___')+[''])[:2]; b=re.sub(r'\s*\[.*','',b); cand=[x for x in D[key] if x.startswith('G') and n(a)[-12:] in n(x) and n(b)[:12] in n(x)]
    else:
        a,b=ph.split('**')[0],ph.split('**')[2]; cand=[x for x in D[key] if not x.startswith('G') and n(a)[-14:] in n(x.split('«')[0]) and n(b)[:14] in n(x.split('»')[1])]
    if not cand: print('?? introuvable',key,ph[:90],'| refusé',refs); continue
    acc=[n(y.strip('=')) for x in cand for y in x.split('«')[1].split('»')[0].split('~')]
    for r in refs:
        if n(r) in acc: ok+=1
        else: print('NON',key,ph[:80],'| refusé',r,'| accepté',cand[0].split('«')[1].split('»')[0])
print(lang,ok,'réglés')
