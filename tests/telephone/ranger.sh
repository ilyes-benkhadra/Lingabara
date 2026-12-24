#!/usr/bin/env bash
# Pousse les captures d'une plateforme dans la branche « captures », qui ne garde que la dernière série.
set -euo pipefail
quoi=$1
[ -d "captures/$quoi" ] || exit 0
depot=$(mktemp -d)
url="https://x-access-token:${GITHUB_TOKEN}@github.com/${GITHUB_REPOSITORY}.git"
git clone -q --depth 1 --branch captures-essai "$url" "$depot" 2>/dev/null || { git init -q -b captures-essai "$depot"; git -C "$depot" remote add origin "$url"; }
rm -rf "${depot:?}/$quoi" && cp -R "captures/$quoi" "$depot/$quoi"
cd "$depot"
git add -A
git -c user.name=captures -c user.email=captures@users.noreply.github.com commit -qm "Captures $quoi" || exit 0
git push -q origin captures-essai || { git pull -q --rebase origin captures-essai; git push -q origin captures-essai; }
