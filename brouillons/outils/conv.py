# sources -> content/a2 (vocab/<lang>/uNN.txt, grammar/<lang>.txt, ordres/<lang>.txt)
import sys,os,re,glob
LV=os.environ.get('LV','a2'); SRC=f'/home/user/{LV}src'; OUT=(f'/home/user/lingabara/content/{LV}' if LV=='a2' else f'/home/user/wip/{LV}')
titles=[l.strip() for l in open(f'{SRC}/titles.txt') if l.strip()]
prog=[l.strip() for l in open('/home/user/lingabara/content/programme.txt') if l.strip() and not l.startswith('//')]
i=[k for k,l in enumerate(prog) if l.startswith('# '+LV.upper())][0]; goals=prog[i+1:i+1+int(prog[i].split('|')[1])//5]
for lang in sys.argv[1:] or ['es','it','de','en','fr','ar']:
    files=sorted(glob.glob(f'{SRC}/{lang}/u*.txt'))
    if not files: continue
    os.makedirs(f'{OUT}/vocab/{lang}',exist_ok=True); os.makedirs(f'{OUT}/grammar',exist_ok=True); os.makedirs(f'{OUT}/ordres',exist_ok=True)
    gram=[]; orders=[]
    for f in files:
        u=int(os.path.basename(f)[1:3]); out=[f'# {goals[u-1]}']; n=0; mode=None; last=None
        for raw in open(f,encoding='utf8'):
            l=raw.strip()
            if not l: continue
            if l=='##': out.append(f'## {titles[(u-1)*5+n]}'); n+=1; mode='v'; row=0; continue
            if l.startswith('### '): mode='g'; gram.append('## '+l[4:]); continue
            if l.startswith('O '):
                assert last, f'{f}: O sans phrase {l}'
                if orders and orders[-1][0]==last: orders[-1].append(l[2:])
                else: orders.append([last,l[2:]])
                continue
            if mode=='v':
                out.append(l); row+=1
                if l.count('|')!=1: print(f'{f}: colonnes {l}')
                if row%2==0: last=re.sub(r'\*([^*~]*)(~[^*]*)?\*',r'\1',l.split('|')[0].strip())
            else:
                gram.append(l)
                if l.startswith('E ') and '~' in l: print(f'ERR {f}: ~ dans un exemple {l}')
                if l.startswith('E '): last=l[2:].split(' = ')[0].strip().replace('*','')
        if n!=5: print(f'{f}: {n} leçons')
        open(f'{OUT}/vocab/{lang}/u{u:02d}.txt','w').write('\n'.join(out)+'\n')
    open(f'{OUT}/grammar/{lang}.txt','w').write('\n'.join(gram)+'\n')
    x=f'{SRC}/{lang}/extra.txt'
    if os.path.exists(x): orders+=[l.strip().split(' = ') for l in open(x,encoding='utf8') if l.strip() and not l.startswith('//')]
    seen={}
    for o in orders: seen.setdefault(o[0],[]).extend(x for x in o[1:] if x not in seen.get(o[0],[]))
    open(f'{OUT}/ordres/{lang}.txt','w').write("// Phrase du cours = autre ordre correct = autre ordre correct. Le premier mot est déjà posé dans l'exercice : il ne change pas.\n"+'\n'.join(' = '.join([k]+v) for k,v in seen.items())+'\n')
    print(lang,len(files),'unités',len([g for g in gram if g.startswith('## ')]),'points',len(seen),'ordres')
