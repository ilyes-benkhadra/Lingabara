#!/usr/bin/env bash
# Installe l'app d'essai sur l'émulateur ou le simulateur, puis joue les parcours Maestro.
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
else
  nom=$(xcrun simctl list devices available | grep -oE 'iPhone 1[67]( Pro)? \(' | head -1 | sed 's/ ($//')
  id=$(xcrun simctl list devices available | grep -F "$nom (" | head -1 | grep -oE '[0-9A-F-]{36}')
  echo "simulateur : $nom $id"
  xcrun simctl boot "$id"; xcrun simctl bootstatus "$id" -b
  xcrun simctl install "$id" build/ios/Build/Products/Release-iphonesimulator/Lingabara.app || exit 1
  xcrun simctl spawn "$id" log stream --level info --style compact --predicate 'subsystem == "com.facebook.react.log"' > "captures/$quoi/journal-brut.txt" 2>/dev/null &
fi
etat=0
jouer() { # un parcours et ses captures, dans captures/<plateforme>
  (cd "captures/$quoi" && maestro test "$racine/tests/telephone/$1.yaml") 2>&1 | tee "captures/$quoi/maestro-$1.txt"
  return "${PIPESTATUS[0]}"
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
  if [ "$quoi" = android ]; then adb logcat -d; else cat "captures/$quoi/journal-brut.txt"; fi | grep -c 'voix es fournie'
}
voix() {
  [ "$quoi" = android ] && adb emu network speed hsdpa # assez lent pour voir l'avancée
  jouer voix-1-annuler || return 1
  couper
  jouer voix-2-coupure || { remettre; return 1; }
  remettre
  [ "$quoi" = android ] && adb emu network speed full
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
  (cd "captures/$quoi" && maestro test -e LANGUE=$langue "$racine/tests/telephone/lecon.yaml") 2>&1 | tee "captures/$quoi/maestro-$langue.txt"
  [ "${PIPESTATUS[0]}" = 0 ] || etat=1
  if [ $langue = es ] && [ -f src/content/generated/a2.es.json ]; then voix || etat=1; fi
  if [ $langue = es ]; then # seulement des captures : un raté ici est noté, sans bloquer la suite
    (cd "captures/$quoi" && maestro test "$racine/tests/telephone/visite.yaml") 2>&1 | tee "captures/$quoi/maestro-visite.txt"
  fi
  if [ $langue = ar ]; then # l'arabe mêlé au français et au gras, page par page
    (cd "captures/$quoi" && maestro test "$racine/tests/telephone/grammaire.yaml") 2>&1 | tee "captures/$quoi/maestro-grammaire.txt"
  fi
  # Maestro range ses captures dans son propre dossier.
  find "$HOME/.maestro/tests" -name '*.png' -exec cp {} "captures/$quoi/" \;
done
if [ "$quoi" = android ]; then
  adb logcat -d | grep -E 'ReactNativeJS|AndroidRuntime|FATAL' > "captures/$quoi/journal.txt"
else
  grep -F 'react.log' "captures/$quoi/journal-brut.txt" | head -3000 > "captures/$quoi/journal.txt"; rm -f "captures/$quoi/journal-brut.txt"
fi
grep -c 'voix entendue' "captures/$quoi/journal.txt"
exit $etat
