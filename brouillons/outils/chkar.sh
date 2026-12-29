cd /home/user/b1src
for u in "$@"; do f=ar/$u.txt; python3 /tmp/coll.py $f; python3 ../a2tools/wasl.py $f; python3 ../a2tools/waslq.py $f; python3 ../a2tools/arab.py $f | grep -vE 'الـ :|(ُونَ|ِينَ) :'; python3 ../a2tools/indice.py $f; done
python3 ../a2tools/courtes.py ar "$@"
../a2tools/b1.sh ar > /tmp/ck; for u in "$@"; do grep "DOUBLE $u" /tmp/ck; done; grep -E 'ERR|mots$|unités|questions|SANS' /tmp/ck
python3 ../a2tools/casse.py ar
