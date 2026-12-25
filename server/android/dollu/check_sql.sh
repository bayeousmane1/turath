#!/usr/bin/env bash
# Essais du module SQL sur une base PostgreSQL vide, jamais sur la base en ligne : installation, règles, concordance avec coeur.js,
# foule, puis retrait complet. Usage : DOLLU_PG=postgres://… bash check_sql.sh
set -euo pipefail
cd "$(dirname "$0")"
case "$DOLLU_PG" in *127.0.0.1*|*localhost*) ;; *) echo 'Base locale seulement.'; exit 1;; esac
p() { PGOPTIONS='-c client_min_messages=notice' psql "$DOLLU_PG" -v ON_ERROR_STOP=1 -qAt "$@"; }
p -f essai/socle.sql 2>/dev/null
p -f ../../sql/community-dollu.sql
# Relancé sur une base déjà installée, le même fichier la met à jour sans rien perdre.
p -f ../../sql/community-dollu.sql 2>/dev/null
p -f ../../sql/check-dollu.sql 2>&1 | grep -o 'PASS.*'
node essai/concorde.cjs "${1:-12}" "${2:-160}"
p -c 'truncate turath_private.dollu_limits'
bash essai/course.sh
p -f ../../sql/community-dollu-revert.sql
test "$(p -c "select count(*) from pg_class c join pg_namespace n on n.oid=c.relnamespace where n.nspname='turath_private' and c.relname like 'dollu%'")" = 0
test "$(p -c "select count(*) from pg_proc where proname='community_dollu' or proname like 'dollu_%'")" = 0
echo 'PASS module SQL : retrait complet, rien ne reste'
