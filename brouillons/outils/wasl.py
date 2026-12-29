# Hamza de liaison : au milieu d'une phrase, اِ/اُ devient ا, et le soukoun qui précède devient une voyelle.
import sys,re
AR='\u0621-\u0652\u0670\u0671'
def seg(s):
    # mot + espace + alif de liaison voyellé -> alif nu
    s=re.sub('(?<=['+AR+'_])(\\*?~? \\*?)ا[\u0650\u064F](?=['+AR+'])',lambda m:m.group(1)+'ا',s)
    def g(m):
        w=m.group(1); v='\u064F' if re.search('(ه|ك|ت)[\u064F\u0650]م$',w) else '\u0650'
        if re.search('ه\u0650م$',w): v='\u0650'
        if re.search('(^|[^'+AR+'])م\u0650ن$',w): v='\u064E' if m.group(3).startswith('ال') else '\u0650'
        if re.search('[\u064E]و$',w): v='\u064F' if len(re.sub('[^\u0621-\u064A]','',w))>2 else '\u0650'
        return w+v+m.group(2)+m.group(3)
    s=re.sub('((?:^|(?<=[^'+AR+']))['+AR+']*['+AR+'])\u0652(\\*? \\*?)(ا(?![\u064E\u064B])[^\u0627 ]|ال)',g,s)
    return s
def fix(l):
    if l.startswith('### ') or l.startswith('##'): return l
    if l.startswith('T|') or l.startswith('! '): return '|'.join(seg(c) for c in l.split('|'))
    if l.startswith('Q '):
        body,opt=l.split(' > ',1)
        body=seg(body)
        m=re.search('(.)?\\s*___',body[2:]); pre=body[2:].split('___')[0].strip()
        if pre and pre[-1] not in '،.؟!:':
            opt=re.sub('(^|[/~] ?)ا[\u0650\u064F]',lambda m:m.group(1)+'ا',opt)
        return body+' > '+opt
    return seg(l)
if __name__=='__main__':
    for f in sys.argv[1:]:
        a=open(f,encoding='utf8').read().split('\n'); b=[fix(l) for l in a]
        n=0
        for x,y in zip(a,b):
            if x!=y: n+=1; print(f[-7:],y[:110])
        open(f,'w',encoding='utf8').write('\n'.join(b))
