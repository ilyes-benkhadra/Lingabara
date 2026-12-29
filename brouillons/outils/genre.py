# genre.py <niveau> <langue> : mot marqué au masculin ou au féminin alors que rien, dans la phrase, ne montre peut-être le genre de « je/tu/nous/vous »
import sys,re,glob
lv,lg=sys.argv[1:3]
P={'es':r'\b(estoy|soy|eres|estás|somos|estamos|sois|estáis|me|te|nos|os|he|has|hemos|quedé|fui|sentí|siento|era|estaba|seré|estaré|sería|estaría|ser|estar|sentirse|sentirme|ve|voy|sé|estés|esté|sea|seas|usted|vuelvo|salí|llegué|contigo|conmigo)\b',
'it':r"\b(sono|sei|siamo|siete|mi|ti|ci|vi|ero|eri|sarò|sarei|essere|sentirmi|sento|sentivo|rimasto|rimasta|stato|stata|sii|sia|resto|ho|hai|abbiamo|avete|m'|t'|v')\b",
'fr':r"\b(je|j'|tu|nous|vous|me|m'|te|t'|on|être|sois|soyez|moi|toi)",
'ar':r'(أَنَا|كُنْتُ|كُنْتَ|أَنْتَ|لَسْتُ|لَسْتَ|كُنَّا|أَكُونَ|تَكُونَ|كُنْ |نَحْنُ|بَقِيتُ|أَكُنْ|تَكُنْ|تُ )'}[lg]
def sw(w):
    if lg=='es' :
        return [w[:-1]+'o'] if w.endswith('a') else [w[:-1]+'a'] if w.endswith('o') else [w[:-2]+'os'] if w.endswith('as') else [w[:-2]+'as'] if w.endswith('os') else []
    if lg=='it':
        return [w[:-1]+'o'] if w.endswith('a') else [w[:-1]+'a'] if w.endswith('o') else [w[:-1]+'e',w[:-2]+'he'] if w.endswith('i') else [w[:-1]+'i',w[:-2]+'i'] if w.endswith('e') else []
    return []
for f in sorted(glob.glob(f'/home/user/{lv}src/{lg}/u*.txt')):
    w=None;mode=''
    for i,l in enumerate(open(f),1):
        l=l.rstrip('\n')
        if l=='##': mode='v';w=None;continue
        if l.startswith('### '): mode='g'
        if mode!='v' or l.startswith('O ') or ' | ' not in l: continue
        if w is None: w=l;continue
        s=l.split(' | ')[0]; m=re.search(r'\*([^*]+)\*',s)
        head=w.split(' | ')[0]
        if m and re.search(P,s,re.I):
            A=[x for x in m[1].split('~')]; a=A[0]
            if lg in('es','it'):
                # adjectif ou participe : la tête n'a pas d'article
                if not re.match(r"(el|la|los|las|il|lo|i|gli|le|l'|un|una) ?",head) or re.match(r"(l')",head) is None and ' ' not in head:
                    h=re.sub(r'\[.*','',head)
                    if sw(a.split()[0]) and not re.search(r'(ar|er|ir|are|ere|ire|rsi|rse)$',h.split('~')[0].split(' ')[0]) and not any(x in A for x in sw(a)) : print(f"{f[-7:-4]}:{i} {l}  <{head}>")
            elif lg=='fr':
                h=re.sub(r'\[.*','',head)
                if not re.match(r"(le|la|les|l'|un|une) ?",head) and not re.search(r'(er|ir|re)( |$|~|\()',h) and not any(x!=a and (x[:-1]==a or a[:-1]==x or x[:4]==a[:4]) for x in A[1:]): print(f"{f[-7:-4]}:{i} {l}  <{head}>")
            else:
                if re.search('ة',a) is None and re.match(r'^[^ال]?',a) and re.search('[ٌٍاً]$|ًا$|ٌ$|ٍ$',a) and not head.startswith('ال') and not any('ة' in x for x in A): print(f"{f[-7:-4]}:{i} {l}")
        w=None
