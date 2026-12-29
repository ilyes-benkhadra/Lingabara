#!/bin/bash
# dj.sh <lang> : lit "n; mot; mot" et n'affiche que les mots déjà enseignés
while read -r l; do echo "${l%%;*}: $(echo "${l#*;}" | python3 /home/user/a2tools/deja2.py $1 | grep -o 'DÉJÀ .* →' | sed 's/DÉJÀ //;s/ →//' | sort -u | tr '\n' ',')"; done
