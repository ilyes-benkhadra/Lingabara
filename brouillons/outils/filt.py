import subprocess,re,sys
for l in open(sys.argv[1]):
    p=[x.strip() for x in l.split(';')]
    r=subprocess.run(['python3','/home/user/a2tools/deja2.py',sys.argv[2]],input='; '.join(p[1:]),text=True,capture_output=True).stdout
    d=re.findall(r'DÉJÀ (.*?) →',r)
    print(p[0],'LIBRES:', '; '.join(x for x in dict.fromkeys(p[1:]) if x not in d), '|| DÉJÀ:', '; '.join(dict.fromkeys(d)))
