#!/usr/bin/env bash
# Installe l'app d'essai sur l'émulateur ou le simulateur, puis joue les parcours Maestro.
# lancer.sh <android|iphone> [voix] : avec « voix », seulement la leçon d'espagnol et le téléchargement des voix.
set -uo pipefail
quoi=$1
mkdir -p "captures/$quoi"
racine=$PWD
export MAESTRO_CLI_NO_ANALYTICS=1 MAESTRO_DRIVER_STARTUP_TIMEOUT=600000
if [ "$quoi" = android ]; then
  # L'émulateur est lent au démarrage : on cache « Pixel Launcher ne répond pas », qui couvrirait l'app.
  adb shell settings put global hide_error_dialogs 1
  adb shell am broadcast -a android.intent.action.CLOSE_SYSTEM_DIALOGS > /dev/null 2>&1
  sleep 20
  adb install -r sortie/essai.apk || exit 1
  adb logcat -c
  # Au fil de l'eau : la mémoire du journal d'Android est trop courte pour tout garder jusqu'à la fin.
  adb logcat ReactNativeJS:V AndroidRuntime:E '*:S' > "captures/$quoi/journal-brut.txt" &
else
  nom=$(xcrun simctl list devices available | grep -oE 'iPhone 1[67]( Pro)? \(' | head -1 | sed 's/ ($//')
  id=$(xcrun simctl list devices available | grep -F "$nom (" | head -1 | grep -oE '[0-9A-F-]{36}')
  echo "simulateur : $nom $id"
  xcrun simctl boot "$id"; xcrun simctl bootstatus "$id" -b
  xcrun simctl install "$id" build/ios/Build/Products/Release-iphonesimulator/Lingabara.app || exit 1
  xcrun simctl spawn "$id" log stream --level info --style compact --predicate 'subsystem == "com.facebook.react.log"' > "captures/$quoi/journal-brut.txt" 2>/dev/null &
  # Au premier démarrage, le Mac range ses index et le simulateur est très lent : on attend que l'app s'ouvre avant de commencer.
  sudo mdutil -a -i off > /dev/null 2>&1
  xcrun simctl launch "$id" app.lingabara.mobile
  for _ in $(seq 60); do grep -q 'Running "main"' "captures/$quoi/journal-brut.txt" && break; sleep 10; done
  sleep 60; uptime
  xcrun simctl io "$id" screenshot "captures/$quoi/premier-lancement.png"
  xcrun simctl terminate "$id" app.lingabara.mobile
fi
etat=0
# Maestro range ses captures dans son propre dossier.
ranger() { find "$HOME/.maestro/tests" -name '*.png' -exec cp {} "captures/$quoi/" \; ; }
jouer() { # jouer <parcours> [réglages] : un parcours et ses captures, dans captures/<plateforme>
  local nom=$1; shift
  local journal="captures/$quoi/maestro-$nom${1:+-$langue}.txt" essai
  for essai in 1 2 3; do
    (cd "captures/$quoi" && maestro test "$@" "$racine/tests/telephone/$nom.yaml") 2>&1 | tee "$journal"
    local fini=${PIPESTATUS[0]}
    ranger # tout de suite : si la machine s'arrête en route, ce qui est fait est gardé
    [ "$fini" = 0 ] && return 0
    # L'outil lui-même est tombé, sans rien dire de l'app : on rejoue. Un parcours raté, lui, reste raté.
    grep -q 'Exception in thread\|DriverException\|XCTestDriver' "$journal" || return 1
    echo "Maestro est tombé, essai $essai"; sleep 30
  done
  return 1
}
# Couper internet pour l'app, puis le remettre. Le simulateur d'iPhone passe par le réseau du Mac : on n'y bloque que GitHub.
couper() {
  if [ "$quoi" = android ]; then adb shell svc wifi disable; adb shell svc data disable
  else
    { dig +short github.com; dig +short release-assets.githubusercontent.com; dig +short objects.githubusercontent.com; } | grep -E '^[0-9.]+$' | sort -u > /tmp/github.txt
    printf 'table <github> persist file "/tmp/github.txt"\nblock return quick proto tcp from any to <github>\n' | sudo pfctl -q -f - && sudo pfctl -q -e
  fi
}
remettre() {
  if [ "$quoi" = android ]; then adb shell svc wifi enable; adb shell svc data enable; sleep 15
  else sudo pfctl -q -d; fi
}
lues() { # combien de voix du paquet ont été lues, d'après le journal de l'app
  grep -c 'voix es fournie' "captures/$quoi/journal-brut.txt"
}
voix() {
  jouer voix-1-annuler || return 1
  couper
  jouer voix-2-coupure || { remettre; return 1; }
  remettre
  jouer voix-3-reprise || return 1
  couper
  local avant; avant=$(lues)
  jouer voix-4-hors-ligne && jouer voix-5-supprimer
  local fini=$?
  remettre
  echo "voix téléchargées lues sans internet : $(($(lues) - avant))" | tee "captures/$quoi/voix.txt"
  [ "$fini" = 0 ] && [ "$(lues)" -gt "$avant" ]
}
for langue in es ar; do
  jouer lecon -e LANGUE=$langue || etat=1
  if [ $langue = es ] && [ -f src/content/generated/a2.es.json ]; then voix || etat=1; fi
  [ "${2:-}" = voix ] && break
  if [ $langue = es ]; then # seulement des captures : un raté ici est noté, sans bloquer la suite
    jouer visite
  fi
  if [ $langue = ar ]; then # l'arabe mêlé au français et au gras, page par page
    jouer grammaire
  fi
done
if [ "$quoi" = android ]; then
  mv "captures/$quoi/journal-brut.txt" "captures/$quoi/journal.txt"
else
  grep -F 'react.log' "captures/$quoi/journal-brut.txt" | head -3000 > "captures/$quoi/journal.txt"; rm -f "captures/$quoi/journal-brut.txt"
fi
grep -c 'voix entendue' "captures/$quoi/journal.txt"
exit $etat
