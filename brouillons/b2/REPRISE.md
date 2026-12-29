# B2 : où reprendre (arrêt du 29 décembre 2026)

Rien du B2 n'est encore dans `content/b2`, donc rien n'est dans l'app. Les 150 leçons sont écrites dans les six langues (10 mots, un point de grammaire et 8 questions par leçon).

| Langue | Écrit | Relu | Reste à faire |
|---|---|---|---|
| Français | 150 | en entier | `accepte.ts` après la génération |
| Anglais | 150 | oui, sans relecture finale d'ensemble | `accepte.ts`, `synrefus.py` |
| Allemand | 150 | oui | une dernière relecture d'ensemble |
| Espagnol | 150 | correcteur LanguageTool seulement | ordres, `formes.py`, `egal.py` (59 indices qui donnent la réponse), questions, relecture complète |
| Italien | 150 | correcteur LanguageTool seulement | ordres, `formes.py`, `egal.py` (39 indices), questions, relecture complète |
| Arabe | 150 | mots, phrases et règles des unités 1 à 5, questions des unités 1 à 6 | relecture des unités suivantes, ordres |

## Dernières modifications, pas encore contrôlées
Le 25 décembre, 28 mots déjà enseignés sous une forme voisine ont été remplacés (19 en arabe, 3 en espagnol, 2 en allemand, 3 en anglais, 1 en français). La conversion les accepte, mais les contrôles de langue n'ont pas été relancés dessus. À refaire :
- arabe : `car.sh` sur toutes les unités ;
- espagnol, unité 28 leçon 3 : « andarse con rodeos » répète « dar rodeos » (leçon 2), à remplacer ;
- arabe : `الْمَنَاعَة` (u23, leçon 2) a la même traduction que `الْحَصَانَة` (u12, leçon 4), l'immunité ; préciser les deux sens.

`quasi.py` (mots presque identiques à un mot déjà enseigné) n'a été lancé que sur le B2, jamais sur le A2 ni le B1.
