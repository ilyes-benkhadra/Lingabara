import re,sys
L=sys.argv[1]; T=[x.strip() for x in open('/home/user/b2src/titles.txt',encoding='utf8')]
for n in map(int,sys.argv[2:]):
    u=(n-1)//5+1; k=(n-1)%5+1; i=0; W=[]
    for l in open(f'/home/user/b2src/{L}/u{u:02d}.txt',encoding='utf8'):
        if l.startswith('##') and not l.startswith('###'): i+=1
        elif i==k and '|' in l and '*' not in l and '___' not in l and not l.startswith(('T|','H|','!','E ','Q ','O ','#')): W.append(re.sub(r'\[.*?\]','',l.strip()).replace(' | ','='))
    print(n,T[n-1],'::',' ; '.join(W))
