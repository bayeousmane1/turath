#!/usr/bin/env bash
# Essais du module SQL sur une base PostgreSQL vide, jamais sur la base en ligne : installation, règles, concordance avec coeur.js,
# puis retrait complet. Usage : SEANCE_PG=postgres://… bash check_sql.sh
set -euo pipefail
cd "$(dirname "$0")"
case "$SEANCE_PG" in *127.0.0.1*|*localhost*) ;; *) echo 'Base locale seulement.'; exit 1;; esac
p() { PGOPTIONS='-c client_min_messages=notice' psql "$SEANCE_PG" -v ON_ERROR_STOP=1 -qAt "$@"; }
p -f essai/socle.sql 2>/dev/null
p -f ../../sql/community-seance.sql
# Relancé sur une base déjà installée, le même fichier la met à jour sans rien perdre.
p -f ../../sql/community-seance.sql 2>/dev/null
# Une base d'essai garde parfois les restes d'un essai interrompu.
p -c 'truncate turath_private.seance_rooms cascade' -c 'truncate turath_private.seance_limits'
p -f ../../sql/check-seance.sql 2>&1 | grep -o 'PASS.*'
node essai/concorde.cjs "${1:-10}" "${2:-120}"
p -f ../../sql/community-seance-revert.sql
test "$(p -c "select count(*) from pg_class c join pg_namespace n on n.oid=c.relnamespace where n.nspname='turath_private' and c.relname like 'seance%'")" = 0
test "$(p -c "select count(*) from pg_proc where proname='community_seance' or proname like 'seance\_%'")" = 0
echo 'PASS module SQL : retrait complet, rien ne reste'
