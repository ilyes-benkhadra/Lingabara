# jiddan.py <niveau> : enlève les ordres où جِدًّا n'est plus juste après le mot qu'il renforce
import sys,re,glob
LV=sys.argv[1]; n=0
def w(s): return [x for x in re.sub(r'[.,!?()،؟؛«»–:…*]',' ',re.sub(r'~[^*]*\*','*',s)).split()]
for f in sorted(glob.glob(f'/home/user/{LV}src/ar/u*.txt')):
    out=[]; cur=None; ch=0
    for l in open(f,encoding='utf8').read().split('\n'):
        if l.startswith('O ') and cur and 'جِدًّا' in cur:
            a=w(l[2:]); i=a.index('جِدًّا') if 'جِدًّا' in a else -1
            if i>=0 and (i==0 or a[i-1]!=cur[cur.index('جِدًّا')-1]): ch+=1; print(f[-7:-4],l); continue
        elif l.startswith('E '): cur=w(l[2:].split(' = ')[0])
        elif ' | ' in l and l[0] not in 'QOTH!#': cur=w(l.split(' | ')[0])
        out.append(l)
    if ch: open(f,'w',encoding='utf8').write('\n'.join(out)); n+=ch
print(LV,n)
