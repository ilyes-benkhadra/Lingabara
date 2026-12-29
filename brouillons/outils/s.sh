s () 
{ 
    f=$1;
    shift;
    for e in "$@";
    do
        grep -qF -- "${e%%=>*}" $f || echo "?? $f ${e%%=>*}";
        python3 - "$f" "${e%%=>*}" "${e#*=>}" <<'P'
import sys
f,a,b=sys.argv[1:]; t=open(f,encoding='utf8').read(); open(f,'w',encoding='utf8').write(t.replace(a,b,1))
P

    done
}
sa () 
{ 
    d=$1;
    shift;
    for e in "$@";
    do
        a="${e%%=>*}";
        b="${e#*=>}";
        f=$(grep -lF -- "$a" $d/u*.txt | head -1);
        if [ -z "$f" ]; then
            echo "?? $a";
        else
            python3 - "$f" "$a" "$b" <<'P'
import sys
f,a,b=sys.argv[1:]; t=open(f,encoding='utf8').read(); open(f,'w',encoding='utf8').write(t.replace(a,b,1))
P

        fi;
    done
}
rmO(){ f=$1; shift; for x in "$@"; do python3 - "$f" "$x" <<'P'
import sys
f,x=sys.argv[1:]; t=open(f,encoding='utf8').read(); L='\nO '+x+'\n'
if L not in t: print('?? O',x)
else: open(f,'w',encoding='utf8').write(t.replace(L,'\n',1))
P
done; }
