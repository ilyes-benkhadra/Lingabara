cd /home/user/b2src
export LV=b2
for u in "$@"; do f=ar/$u.txt; python3 ../a2tools/wasl.py $f; python3 ../a2tools/waslq.py $f; python3 ../a2tools/arab.py $f | grep -vE 'الـ :|(ُونَ|ِينَ) :'; python3 ../a2tools/indice.py $f; done
./bat.sh ar > /tmp/ck; for u in "$@"; do grep "DOUBLE $u" /tmp/ck; done; grep -E 'ERR|mots$|unités|questions|SANS|rror' /tmp/ck; grep -vE "DOUBLE" /tmp/ck | head -20
python3 ../a2tools/casse.py ar | tail -5
