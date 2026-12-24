#!/usr/bin/env bash
# Essais du module SQL sur une base PostgreSQL vide, jamais sur la base en ligne : installation, règles, concordance avec le moteur
# sans Internet, foule, puis retrait complet. Usage : KAMIL_PG=postgres://… [KAMIL_PG_MODULE=…/pg] bash check_sql.sh
set -euo pipefail
cd "$(dirname "$0")"
case "$KAMIL_PG" in *127.0.0.1*|*localhost*) ;; *) echo 'Base locale seulement.'; exit 1;; esac
p() { psql "$KAMIL_PG" -v ON_ERROR_STOP=1 -qAt "$@"; }
p -f essai/socle.sql 2>/dev/null
p -f ../../sql/community-kamil.sql
# Relancé sur une base déjà installée, le même fichier la met à jour sans rien perdre.
PGOPTIONS='-c client_min_messages=warning' p -f ../../sql/community-kamil.sql
p -f ../../sql/check-kamil.sql | tail -1
node concorde.cjs "${1:-24}" "${2:-120}" | cut -c1-160
p -c 'truncate turath_private.kamil_limits'
node essai/course.cjs "${3:-60}"
p -f ../../sql/community-kamil-revert.sql
test "$(p -c "select count(*) from pg_class c join pg_namespace n on n.oid=c.relnamespace where n.nspname='turath_private' and c.relname like 'kamil%'")" = 0
test "$(p -c "select count(*) from pg_proc where proname='community_kamil' or proname like 'kamil_%'")" = 0
echo 'PASS module SQL : retrait complet, rien ne reste'
