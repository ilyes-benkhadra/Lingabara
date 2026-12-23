# Écrire le contenu

Ajouter un niveau ne demande que des fichiers ici. L'app lit ce qui existe : un niveau sans dossier s'affiche « à venir », un niveau avec dossier devient jouable, avec ses tests d'unité et son examen.

```
content/
  programme.txt            les six niveaux, leur nombre de leçons, l'objectif de chaque unité
  placement/<langue>.txt   questions du test de niveau, de A2 à C2
  a1/
    vocab/u01.txt …        les mots, communs aux six langues, un fichier par unité
    vocab/ar/u00.txt       unité propre à une langue (l'alphabet arabe)
    grammar/<langue>.txt   les points de grammaire, un par leçon, dans l'ordre
```

Pour le A2 : créer `content/a2/vocab/` et `content/a2/grammar/`, puis lancer `npm run contenu`. Rien à changer dans `src/`.

## Vocabulaire

```
# Objectif de l'unité | Unit goal
## Titre de la leçon | Lesson title
français | espagnol | italien | allemand | anglais | arabe
*Phrase* fr | *Frase* es | … dans le même ordre, le mot étudié entre étoiles
```

Dix mots par leçon, deux lignes par mot. Dans une case :

| Signe | Sens |
| --- | --- |
| `hola~buenos días` | autre réponse acceptée |
| `tarde{tard}` | traduction propre à cette langue |
| `el libro[los libros]` | forme utile affichée sous le mot (pluriel, féminin…) |
| `ب<بَاءْ>` | ce que dit la voix, si ce n'est pas le texte |
| `!mot` | ne pas enseigner ce mot dans cette langue (doublon) |
| `@` en début de ligne | la ligne présente une lettre |

L'arabe s'écrit avec toutes ses voyelles : la voix et la transcription en dépendent.

## Grammaire

```
## Titre du point
Une ou deux phrases d'explication, avec du **gras**.
T| tableau | sur | plusieurs colonnes
! Un piège à éviter.
E Exemple avec le *point* entre étoiles. = Traduction.
Q Phrase avec ___ . = Traduction. > bonne réponse / fausse / fausse
```

Trois exemples et au moins huit questions par point, pour que « refaire avec de nouvelles questions » soit possible. Un indice entre crochets rend la question posable à l'écrit : `Q Yo ___ pan. [comer] = … > como / come / comen`.

## Test de niveau

```
## B1
Phrase avec ___ . > bonne réponse / fausse / fausse / fausse
```

Huit questions par niveau. Une seule réponse doit être possible.

## Fabriquer

```
npm run contenu -- --sans-voix   vérifie tout et écrit src/content/generated/ (les voix absentes sont permises)
npx tsx scripts/clips.ts         liste les textes à lire dans build/clips.json
python tools/voix.py es it       fabrique les voix qui manquent (modèles à télécharger, voir tools/voix.py)
npm run contenu                  fabrique tout et range les voix dans assets/audio/
npm run verifier                 types et essais automatiques
```

Un texte modifié change de voix tout seul : seul ce qui manque est refait. En attendant, l'app utilise la voix du téléphone.
