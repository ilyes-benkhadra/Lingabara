# Vérifie la vocalisation de l'arabe : chaque consonne porte un signe, soleil + chadda, options distinctes sans voyelles, etc.
import sys,re,glob
H='\u064B\u064C\u064D\u064E\u064F\u0650\u0651\u0652\u0670'
SUN='تثدذرزسشصضطظلن'
CONS='ءآأؤإئبةتثجحخدذرزسشصضطظعغفقكلمنهوي'
strip=lambda s:re.sub('['+H+'\u0640]','',s)
def words(s): return re.findall('[\u0621-\u0652\u0670\u0671]+',s)
def bad(w, pause):
    """raison d'un défaut de vocalisation, ou None"""
    cl=re.findall('([\u0621-\u064A\u0671])(['+H+'\u0640]*)',w)
    n=len(cl)
    # ordre chadda/voyelle indifférent
    for i,(c,h) in enumerate(cl):
        prev=cl[i-1] if i else None; nxt=cl[i+1] if i+1<n else None
        ph=prev[1] if prev else ''
        if c=='\u0640': continue
        if c=='ى':
            if h and h not in('\u064B',): return f'ى porte {h!r}'
            if 'َ' not in ph and 'ً' not in ph: return 'ى sans fatha avant'
            continue
        if c=='ا':
            if h and i>0: return 'alif porte un signe au milieu'
            if i>0 and prev and not h:
                if not ('َ' in ph or 'ً' in ph or prev[0]=='و' or (i==1 and prev[0] in 'وفبكل') or (i==2 and prev[0] in 'وفبكل')): return 'alif sans fatha avant'
            continue
        if c=='آ': continue
        if not h:
            if i==n-1:
                if c in 'وي' : 
                    if (c=='و' and 'ُ' in ph) or (c=='ي' and 'ِ' in ph): continue
                if pause: continue
                return f'finale {c} sans voyelle'
            if c=='و' and 'ُ' in ph and 'ْ' not in ph: continue
            if c=='ي' and 'ِ' in ph: continue
            if c=='ل' and nxt and i<=3 and prev and prev[0]=='ا' and 'ّ' in nxt[1]: continue # article solaire
            if c=='ل' and nxt and prev and prev[0] in 'لا' and 'ّ' in nxt[1]: continue
            return f'{c} sans signe (lettre {i+1})'
        if h=='ّ' and i==n-1 and pause: continue
        if h=='ّ': return f'{c} chadda sans voyelle'
        if len(h)>2 or (len(h)==2 and 'ّ' not in h): return f'{c} signes {len(h)}'
        if 'ّ' in h and i==0 : return 'chadda initiale'
        if c=='ة' and i<n-1: return 'ة au milieu'
        if h=='ً' and c not in 'ةء' and i==n-1 : return 'tanwin -an sans alif'
        if h=='ْ' and nxt and nxt[1]=='ْ' and nxt[0]!='ا': return 'deux soukouns'
    # article
    m=re.match('^(?:[وف]َ)?(?:[بك]ِ|كَ)?ا(َ?)ل(ْ?)([\u0621-\u064A])(['+H+']*)',w)
    if m and not re.match('^ال(تَق|تِق|تَح|تِح|تَز|تِز)',strip(w)):
        c,h,s=m.group(3),m.group(4),m.group(2)
        if c in SUN and 'ّ' not in h and not s: return 'soleil sans chadda'
        if c in SUN and s and c!='ل' and not re.match('^(?:[وف]َ)?ا[ِ]?لْت',w): return 'soleil avec soukoun'
        if c not in SUN and c!='ا' and not s: return 'lune sans soukoun'
    if 'َُ' in w or 'ُِ' in w: return 'double voyelle'
    return None
if __name__=='__main__':
    for f in sys.argv[1:]:
        for n,l in enumerate(open(f,encoding='utf8'),1):
            l=l.rstrip('\n')
            if l.startswith('O '): 
                pass
            for w in words(re.sub(r'\[[^\]]*\]','',l).replace('*','')):
                if strip(w)=='ـ' or len(strip(w))<2: continue
                b=bad(w,True if '|' in l and '*' not in l else False)
                if b: print(f'{f[-10:]}:{n} {w} : {b}')
            if l.startswith('Q '):
                o=[x.strip() for x in l.split(' > ')[1].split(' / ')]
                k=[strip(y.strip()).replace('أ','ا').replace('إ','ا').replace('آ','ا') for x in o for y in x.split('~')]
                if len(set(k))!=len(k): print(f'{f[-10:]}:{n} options identiques sans voyelles : {o}')
            # phrases : initiale alif sans voyelle
            m=re.match('^(?:[EOQ] )?\\*?(ا[^لَُِ])',l)
            if m: print(f'{f[-10:]}:{n} alif initial sans voyelle : {l[:30]}')
