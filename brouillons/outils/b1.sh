#!/bin/bash
# b1.sh <langue> : convertit et contrôle un niveau en cours (LV, b1 par défaut), sauvegarde les sources
export LV=${LV:-b1}; cd /home/user/lingabara
python3 /home/user/a2tools/conv.py $1; npx tsx /home/user/a2tools/check.ts $1 | grep -v 'points de grammaire'
mkdir -p /mnt/project-files/redaction/$LV/$1; cp /home/user/${LV}src/$1/*.txt /mnt/project-files/redaction/$LV/$1/; cp /home/user/${LV}src/*.* /mnt/project-files/redaction/$LV/ 2>/dev/null; cp -r /home/user/a2tools /mnt/project-files/redaction/ 
true
