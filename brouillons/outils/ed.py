import sys
def sub(f,L):
    s=open(f).read()
    for a,b in L:
        if a not in s: print('ABSENT',a); continue
        s=s.replace(a,b)
    open(f,'w').write(s)
def bloc(f,deb,fin,new):
    s=open(f).read()
    if deb not in s: print('ABSENT',deb); return
    i=s.index(deb); j=s.index(fin,i+1); open(f,'w').write(s[:i]+new+s[j:])
