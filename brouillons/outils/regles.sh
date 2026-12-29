#!/bin/bash
# regles.sh <dossier> : textes de grammaire seuls (sans exemples ni questions)
for f in $1/u*.txt; do awk '/^### /{p=1} /^## *$/{p=0} p&&!/^(E|Q|O) /' $f; done
