#!/usr/bin/env bash
# Construit la page de l'application, sans Android, dans un dossier à part : environ une minute.
# Usage : bash server/android/construire.sh <dossier>     puis ouvrir <dossier>/turath-v041/dist/index.html
#         python3 server/android/verifier.py <dossier> livres      pour essayer une rubrique dans un navigateur
set -euo pipefail
depot=$(cd "$(dirname "$0")/../.." && pwd)
dossier=${1:?Indiquer un dossier de travail}
mkdir -p "$dossier"; dossier=$(cd "$dossier" && pwd)
case "$depot/" in "$dossier"/*) echo 'Le dossier de travail doit être hors du dépôt.' >&2; exit 1;; esac
cd "$dossier"; rm -rf turath-v041
(cd "$depot" && echo 'a54b5b0b9d35edb828bc68ee5c8dfacb7378c1f4f51b87328ad284588036ad04  TURATH-source-0.4.1.zip' | sha256sum -c -)
mkdir turath-v041; unzip -q "$depot/TURATH-source-0.4.1.zip" -d turath-v041; cd turath-v041
for retouche in micro-v090 fenetre-v090 ecoute-v090 prayer-v043 speed-v044; do python3 "$depot/patches/$retouche.py"; done
cp "$depot/lab/fast-guard-differential.test.cjs" .
npm pack pdfjs-dist@5.4.624 --ignore-scripts >/dev/null 2>&1
mkdir -p node_modules/pdfjs-dist
tar -xzf pdfjs-dist-5.4.624.tgz --strip-components=1 -C node_modules/pdfjs-dist
sha256sum quran-data.json quran-preview-nc.json > "$dossier/coran.sha256"
python3 quran-extract.py >/dev/null
sha256sum -c "$dossier/coran.sha256"
python3 "$depot/server/android/poser.py" .
if [ "${ESSAIS:-1}" = 1 ]; then python3 "$depot/server/android/poser.py" . --essais; fi
node build.cjs
