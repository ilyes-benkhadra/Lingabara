#!/usr/bin/env bash
# Installs the test app on the emulator or simulator, then plays the Maestro flows.
# lancer.sh <android|iphone> [voix]: with "voix", only the Spanish lesson and the voice download.
set -uo pipefail
quoi=$1
mkdir -p "captures/$quoi"
racine=$PWD
export MAESTRO_CLI_NO_ANALYTICS=1 MAESTRO_DRIVER_STARTUP_TIMEOUT=600000
if [ "$quoi" = android ]; then
  # The emulator is slow at startup: we hide "Pixel Launcher isn't responding", which would cover the app.
  adb shell settings put global hide_error_dialogs 1
  adb shell am broadcast -a android.intent.action.CLOSE_SYSTEM_DIALOGS > /dev/null 2>&1
  sleep 20
  adb install -r sortie/essai.apk || exit 1
  adb logcat -c
  # As it goes: Android's log buffer is too short to keep everything until the end.
  adb logcat ReactNativeJS:V AndroidRuntime:E '*:S' > "captures/$quoi/journal-brut.txt" &
else
  nom=$(xcrun simctl list devices available | grep -oE 'iPhone 1[67]( Pro)? \(' | head -1 | sed 's/ ($//')
  id=$(xcrun simctl list devices available | grep -F "$nom (" | head -1 | grep -oE '[0-9A-F-]{36}')
  echo "simulateur : $nom $id"
  xcrun simctl boot "$id"; xcrun simctl bootstatus "$id" -b
  xcrun simctl install "$id" build/ios/Build/Products/Release-iphonesimulator/Lingabara.app || exit 1
  xcrun simctl spawn "$id" log stream --level info --style compact --predicate 'subsystem == "com.facebook.react.log"' > "captures/$quoi/journal-brut.txt" 2>/dev/null &
  # On first boot, the Mac builds its indexes and the simulator is very slow: we wait for the app to open before starting.
  sudo mdutil -a -i off > /dev/null 2>&1
  xcrun simctl launch "$id" app.lingabara.mobile
  for _ in $(seq 60); do grep -q 'Running "main"' "captures/$quoi/journal-brut.txt" && break; sleep 10; done
  sleep 60; uptime
  xcrun simctl io "$id" screenshot "captures/$quoi/premier-lancement.png"
  xcrun simctl terminate "$id" app.lingabara.mobile
fi
etat=0
# Maestro stores its screenshots in its own folder.
ranger() { find "$HOME/.maestro/tests" -name '*.png' -exec cp {} "captures/$quoi/" \; ; }
jouer() { # jouer <flow> [settings]: a flow and its screenshots, in captures/<platform>
  local nom=$1; shift
  local journal="captures/$quoi/maestro-$nom${1:+-$langue}.txt" essai
  for essai in 1 2 3; do
    (cd "captures/$quoi" && maestro test "$@" "$racine/tests/telephone/$nom.yaml") 2>&1 | tee "$journal"
    local fini=${PIPESTATUS[0]}
    ranger # right away: if the machine stops along the way, what is done is kept
    [ "$fini" = 0 ] && return 0
    # The tool itself crashed, which says nothing about the app: we replay. A failed flow, on the other hand, stays failed.
    grep -q 'Exception in thread\|DriverException\|XCTestDriver' "$journal" || return 1
    echo "Maestro est tombé, essai $essai"; sleep 30
  done
  return 1
}
# Cut off the internet for the app, then restore it. The iPhone simulator uses the Mac's network: there we only block GitHub.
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
lues() { # how many voices of the pack were played, according to the app's log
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
  if [ $langue = es ]; then # screenshots only: a failure here is noted, without blocking what follows
    jouer visite
  fi
  if [ $langue = ar ]; then # Arabic mixed with French and bold, page by page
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
