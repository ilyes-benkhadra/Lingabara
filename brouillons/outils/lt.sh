#!/bin/bash
# lt.sh <lang> <niveau> : LanguageTool sur les phrases cibles et sur les traductions, en parallèle
cd /home/user/lingabara; npx tsx /home/user/a2tools/textes.ts $1 $2 || exit 1
L=$1; [ $L = de ] && L=de-DE; [ $L = en ] && L=en-GB; B=fr; [ $1 = fr ] && B=en-GB
cd /tmp/txt; export _JAVA_OPTIONS= JAVA_TOOL_OPTIONS='-Dfile.encoding=UTF-8 -Dstdout.encoding=UTF-8'
grep -v 'm	' $1.$2.cible.tsv | split -n l/2 - c.$1. ; split -n l/2 $1.$2.base.tsv b.$1.
for f in c.$1.*; do java -Xmx2g -cp '/home/user/lt/lib/*:/home/user/lt' Check $L $f UPPERCASE_SENTENCE_START WHITESPACE_RULE UNPAIRED_BRACKETS > r.$f 2>/dev/null & done
wait
for f in b.$1.*; do java -Xmx2g -cp '/home/user/lt/lib/*:/home/user/lt' Check $B $f UPPERCASE_SENTENCE_START WHITESPACE_RULE FRENCH_WHITESPACE UNPAIRED_BRACKETS COND_VS_FUTUR OU_LEQUEL VIRG_NON_TROUVEE BARBARISME_TU VOIR_REGARDER > r.$f 2>/dev/null & done
wait; cat r.c.$1.* > $1.$2.cible.lt; cat r.b.$1.* > $1.$2.base.lt; rm -f c.$1.* b.$1.* r.?.$1.*; wc -l $1.$2.*.lt
echo "== $1 : phrases"; grep -vE '\[(Karim|Lina|Sara|Nora|Adam)\]' $1.$2.cible.lt | cut -f1-4 | head -${3:-60}
echo "== traductions"; grep -vE '\[(Karim|Lina|Sara|Nora|Adam)\]' $1.$2.base.lt | cut -f1-4 | head -${3:-60}
