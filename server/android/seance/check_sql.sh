#!/usr/bin/env bash
# Essais du module SQL sur une base PostgreSQL vide, jamais sur la base en ligne : installation, règles, concordance avec coeur.js,
# puis retrait complet. Usage : SEANCE_PG=postgres://… bash check_sql.sh
set -euo pipefail
cd "$(dirname "$0")"
case "$SEANCE_PG" in *127.0.0.1*|*localhost*) ;; *) echo 'Base locale seulement.'; exit 1;; esac
p() { PGOPTIONS="-c client_min_messages=${NIVEAU:-notice}" psql "$SEANCE_PG" -v ON_ERROR_STOP=1 -qAt "$@"; }
# Un contrôle qui échoue montre son erreur.
controle() { local s; s=$(NIVEAU=notice p -f "../../sql/$1" 2>&1) || { echo "$s"; exit 1; }; grep -o 'PASS.*' <<<"$s"; }
p -f essai/socle.sql 2>/dev/null
# Relancés sur une base déjà installée, les mêmes fichiers la mettent à jour sans rien perdre.
for i in 1 2; do NIVEAU=warning p -f ../../sql/community-garde.sql -f ../../sql/community-seance.sql; done
# Une base d'essai garde parfois les restes d'un essai interrompu.
NIVEAU=warning p -c 'truncate turath_private.seance_rooms cascade'
controle check-seance.sql
node essai/concorde.cjs "${1:-10}" "${2:-120}"
NIVEAU=warning p -f ../../sql/community-seance-revert.sql -f ../../sql/community-garde-revert.sql
test "$(p -c "select count(*) from pg_class c join pg_namespace n on n.oid=c.relnamespace where n.nspname='turath_private' and (c.relname like 'seance%' or c.relname like 'garde%')")" = 0
test "$(p -c "select count(*) from pg_proc where proname='community_seance' or proname like 'seance\_%' or proname like 'garde\_%'")" = 0
echo 'PASS module SQL : retrait complet, rien ne reste'
