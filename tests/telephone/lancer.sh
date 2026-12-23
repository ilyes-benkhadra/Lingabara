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
for langue in es ar; do
  (cd "captures/$quoi" && maestro test -e LANGUE=$langue "$racine/tests/telephone/lecon.yaml") 2>&1 | tee "captures/$quoi/maestro-$langue.txt"
  [ "${PIPESTATUS[0]}" = 0 ] || etat=1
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
