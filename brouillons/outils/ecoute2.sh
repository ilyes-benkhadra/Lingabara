#!/bin/bash
for l in ${2:-de fr es it en ar}; do for p in 0 1 2 3; do python3 /home/user/a2tools/ecoute2.py $l $p/4 $1 2>/dev/null & done; wait; date +"%H:%M $l"; done
