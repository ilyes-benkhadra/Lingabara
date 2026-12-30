# Brouillons : sources des leçons A2, B1 et B2

Ces fichiers ne sont pas dans l'app : l'app lit `content/`. Ils servent à reprendre la rédaction.

- `a2/`, `b1/`, `b2/` : sources des leçons, par langue et par unité, avec le plan de grammaire (`PLAN.md`) et les titres (`titles.txt`).
- `outils/` : conversion et contrôles. Les scripts TypeScript portent `.txt` en plus pour que `tsc` ne les compile pas ici.

## Remettre en place
Les outils attendent ces chemins fixes, avec le dépôt dans `/home/user/lingabara` :

```
cd /home/user/lingabara/brouillons
for n in a2 b1 b2; do mkdir -p /home/user/${n}src; cp -r $n/. /home/user/${n}src/; done
mkdir -p /home/user/a2tools; cp outils/* /home/user/a2tools/
cd /home/user/a2tools; for f in *.ts.txt *.mts.txt; do mv "$f" "${f%.txt}"; done
cp dj.sh filt.py mots_l.py /tmp/; cp bat.sh /home/user/b2src/
```

- A2 : `LV=a2 python3 /home/user/a2tools/conv.py <langue>` écrit dans `content/a2`.
- B1 et B2 : `LV=b1 /home/user/a2tools/b1.sh <langue>` écrit dans `/home/user/wip/b1`, à copier dans `content/b1` (de même pour le B2).
- Ensuite `npm run contenu`, puis les tests.

`content/a2` correspondait exactement aux sources d'ici le 29 décembre 2026. **Pour le B1, `content/b1` fait foi** : corrections, synonymes, ordres de mots et récaps y ont été faits directement (30 décembre 2026). Ne pas relancer la conversion du B1, elle effacerait ce travail.

## État
- **A2** (80 leçons par langue) : textes corrigés après le deuxième contrôle. Voix refaites sauf l'arabe, refait à moitié avec l'ancienne voix.
- **B1** (120 leçons par langue) : textes corrigés, récaps écrits. Voix hors de git : voir `/mnt/project-files/voix/b1/LISEZ-MOI.md`.
- **B2** (150 leçons par langue) : voir `b2/REPRISE.md`.
