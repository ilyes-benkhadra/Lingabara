# artic.py <langue> < sortie de accepte.ts : lignes où un mot variable (article, déterminant, préposition contractée) précède le trou
import sys,re
D={'en':r"\b(a|an) ___",
'fr':r"(\b(le|la|ce|cet|cette|un|une|du|de|au|mon|ma|ton|ta|son|sa|quel|quelle|que|je|ne|se|me|te|si|très|notre|votre|leur|aucun|aucune|chaque|tout|toute|petit|petite|grand|grande|bon|bonne|vieux|vieil|vieille|nouveau|nouvel|nouvelle|beau|bel|belle|premier|première|même|jolie?|les|des|ces|mes|tes|ses|quels|quelles|tous|toutes)|[ldjnsmtcLDJ]['’]|qu['’]) ?___",
'es':r"\b(el|la|los|las|un|una|unos|unas|este|esta|ese|esa|aquel|aquella|del|al|mucho|mucha|muchos|muchas|poco|poca|otro|otra|algún|alguna|ningún|ninguna|nuestro|nuestra|mi|tu|su|buen|buena|gran|primer|primera|nuevo|nueva|cuánto|cuánta|todo|toda|qué|y|o) ___",
'it':r"(\b(il|lo|la|i|gli|le|un|uno|una|del|dello|della|dei|degli|delle|al|allo|alla|ai|agli|alle|nel|nello|nella|nei|negli|nelle|dal|dallo|dalla|dai|sul|sullo|sulla|sui|quel|quello|quella|quei|quegli|questo|questa|bel|bello|bella|nessun|nessuna|mio|mia|tuo|tua|suo|sua|nostro|nostra|molto|molta|buon|buona|vero|vera|di|e) |[a-zA-Z]['’])___",
'de':r"\b(der|die|das|den|dem|des|ein|eine|einen|einem|einer|eines|kein|keine|keinen|keinem|mein|meine|meinen|meinem|meiner|dein|deine|deinen|deinem|sein|seine|seinen|seinem|ihr|ihre|ihren|ihrem|unser|unsere|unseren|euer|eure|euren|dieser|diese|dieses|diesen|diesem|im|am|zum|zur|vom|beim|ins|ans|aufs|welche[rsnm]?|jede[rsnm]?|\w+e[rnms]?) ___"}
for l in sys.stdin:
    p=l.rstrip('\n').split(' | ')
    if len(p)>2 and re.search(D[sys.argv[1]],p[1],re.I): print(l.rstrip())
