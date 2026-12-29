#!/bin/bash
# bat.sh <lang> : supprime les lignes provisoires et contrôle
export LV=b2
sed -i '/ | [xy]$/d' /home/user/b2src/$1/*.txt
/home/user/a2tools/b1.sh $1 | tail -n +2
tail -1 /tmp/voixb1.log; date -u +%H:%M
