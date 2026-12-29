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
    recap/<langue>.txt     le récap de grammaire de chaque leçon
    ordres/<langue>.txt    les autres ordres corrects des phrases à remettre en ordre
  a2/ …
    vocab/<langue>/u01.txt les mots d'une langue, un fichier par unité
    grammar/  ordres/      comme au A1
```

À partir du A2, chaque langue a ses propres fichiers de mots : les mots et les phrases sont écrits pour elle, pas traduits d'une autre langue. Les unités et leurs objectifs, eux, restent les mêmes partout.

Pour ajouter un niveau : créer `content/<niveau>/vocab/<langue>/` et `content/<niveau>/grammar/`, puis lancer `npm run contenu`. Rien à changer dans `src/`.

## Vocabulaire

```
# Objectif de l'unité | Unit goal
## Titre de la leçon | Lesson title
français | espagnol | italien | allemand | anglais | arabe
*Phrase* fr | *Frase* es | … dans le même ordre, le mot étudié entre étoiles
```

Dix mots par leçon, deux lignes par mot. Un fichier propre à une langue n'a que deux colonnes, la langue apprise puis celle des explications (l'anglais pour le français, le français pour les autres) :

```
aîné[aînée] | eldest
Ma sœur *aînée* est médecin. | My *eldest* sister is a doctor.
```

Dans une case :

| Signe | Sens |
| --- | --- |
| `hola~buenos días` | autre réponse acceptée |
| `tarde{tard}` | traduction propre à cette langue |
| `el libro[los libros]` | forme utile affichée sous le mot (pluriel, féminin…) |
| `il nipote[i nipoti (aussi : le neveu)]` | indication ou traduction entre parenthèses dans la forme utile : affichée, jamais lue par la voix |
| `ب<بَاءْ>` | ce que dit la voix, si ce n'est pas le texte (dans la case de la traduction aussi : `b<b, comme dans bateau>`) |
| `!mot` | ne pas enseigner ce mot dans cette langue (doublon) |
| `@` en début de ligne | la ligne présente une lettre |

Dans une case de phrase :

| Signe | Sens |
| --- | --- |
| `Le *cours* commence.` | le mot étudié, qui devient le trou à l'écrit |
| `Le *cours~leçon* commence.` | autre mot juste dans ce trou, accepté à l'écrit |
| `J'aime la *mer~=mère*.` | s'entend pareil et donne une autre phrase possible : juste à la dictée, faux avec la traduction |
| `Le *cours~!* commence.` | les synonymes du mot (`hola~buenos días`) ne vont pas dans cette phrase : seuls ceux écrits ici comptent |
| `La casa es *grande*.{La maison est *grande*.}` | traduction de cette phrase, quand elle ne dit pas la même chose que les autres |

La phrase française sert de traduction aux cinq autres langues, et la phrase anglaise à la française. Dès qu'une case dit autre chose, même un détail (« très » ou « trop », « il » ou « tu »), sa propre traduction se met entre accolades : en français, ou en anglais dans la case française.

L'arabe s'écrit avec toutes ses voyelles : la voix et la transcription en dépendent.

## Grammaire

```
## Titre du point
Une ou deux phrases d'explication, avec du **gras**.
H| titres | des | colonnes
T| tableau | sur | plusieurs colonnes
! Un piège à éviter.
E Exemple avec le *point* entre étoiles. = Traduction.
Q Phrase avec ___ . = Traduction. > bonne réponse / fausse / fausse
```

La ligne `H|` est facultative : elle s'affiche en titre, au-dessus des lignes `T|`.

Trois exemples et au moins huit questions par point, pour que « refaire avec de nouvelles questions » soit possible. Un indice entre crochets rend la question posable à l'écrit : `Q Yo ___ pan. [comer] = … > como / come / comen`. Plusieurs réponses justes à l'écrit se séparent par `~` : `> cooking~to cook / cook / cooks`.

## Récap de grammaire

Toutes les règles de la leçon en court, chacune avec un exemple traduit. Il dit la même chose que le cours et tient sur un écran ou presque.

```
## u01l1
T
R **Ser** = être : qui on est. > Soy estudiante.
R Règle en court. > Phrase nouvelle. = Sa traduction.
```

La ligne `T` est facultative : le récap montre alors aussi le tableau du cours. L'exemple reprend une phrase de la leçon, ou du même niveau, et sa traduction vient avec ; une phrase qui n'est nulle part dans le cours porte la sienne. La fabrication s'arrête s'il manque un récap, un exemple ou une traduction.

## Phrases à remettre en ordre

Toute phrase de 4 à 7 mots (mots et exemples de grammaire) sert aussi à l'exercice « remets dans l'ordre ». Le premier mot est donné. Si d'autres ordres sont corrects, ils s'écrivent dans `ordres/<langue>.txt`, une phrase par ligne :

```
// commentaire
Wir sehen im Wohnzimmer einen Film. = Wir sehen einen Film im Wohnzimmer.
phrase du cours = autre ordre = autre ordre
```

Chaque ordre doit employer exactement les mêmes mots et commencer par le même : la fabrication s'arrête sinon.

## Test de niveau

```
## B1
Phrase avec ___ . > bonne réponse / fausse / fausse / fausse
```

Huit questions par niveau. Une seule réponse doit être possible.

## Fabriquer

```
npm run contenu -- --sans-voix   vérifie tout et écrit src/content/generated/ (les voix absentes sont permises)
npx tsx scripts/voix.ts reprendre   dans un dossier neuf : reprend les voix déjà faites, pour ne rien refaire
npx tsx scripts/clips.ts es it   liste les textes à lire dans build/clips.json (toutes les langues si rien n'est précisé)
python tools/voix.py es it       fabrique les voix qui manquent (modèles à télécharger, voir tools/voix.py)
python tools/voix.py ar --reprendre   redonne une chance aux sons arabes mal reconnus ou dits trop vite
python tools/bords.py es it --refaire   refait les mots seuls qui ont un son en trop au début ou à la fin
python tools/volume.py           met tous les sons au même volume (-16 LUFS), sans toucher à ceux qui y sont
npm run contenu                  fabrique tout et range les voix : le A1 dans assets/audio/, les autres niveaux dans build/voix/
npm run verifier                 types et essais automatiques
```

Un texte modifié change de voix tout seul : seul ce qui manque est refait. En attendant, l'app utilise la voix du téléphone.

La traduction de chaque mot a aussi sa voix, en français (en anglais dans le cours de français). C'est le son du même mot dans le cours de cette langue ; il est recopié dans les paquets de la langue étudiée, pour qu'un niveau téléchargé soit complet.

### Voix des niveaux après le A1

Elles ne vont ni dans l'app ni dans le dépôt : l'app les télécharge à l'entrée du niveau, un paquet par unité et par langue. Elles sont rangées gratuitement dans les versions GitHub `voix-a2`, `voix-b1`… Pour les y mettre, une fois `npm run contenu` passé sans son manquant :

```
npx tsx scripts/voix.ts preparer
cd build/depot && git init -b voix && git add -A && git commit -m "Voix" && git push -f https://github.com/ilyes-benkhadra/Lingabara.git voix
```

`.github/workflows/voix.yml` ajoute alors les paquets qui manquent. À faire avant de livrer une app qui en a besoin. Le nom d'un paquet change avec son contenu : une app installée garde les siens, et une nouvelle version ne reprend que les unités corrigées.
