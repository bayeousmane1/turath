#!/usr/bin/env bash
# Runs one Gradle task. Starts again only when a download was refused by a
# repository (429, dropped connection); a real build error fails at once.
set -uo pipefail
log=$(mktemp)
for essai in 1 2 3; do
  gradle --no-daemon "$@" 2>&1 | tee "$log" && exit 0
  grep -qE "Could not (GET|HEAD|resolve)|status code (429|5[0-9][0-9])|Connection reset|Read timed out" "$log" || exit 1
  [ "$essai" = 3 ] || { echo "Dépôt Maven indisponible, nouvel essai dans $((essai * 60)) s."; sleep $((essai * 60)); }
done
exit 1
