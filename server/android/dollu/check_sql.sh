#!/usr/bin/env bash
# Essais du module SQL sur une base PostgreSQL vide, jamais sur la base en ligne : installation, règles, concordance avec coeur.js,
# foule, puis retrait complet. Usage : DOLLU_PG=postgres://… bash check_sql.sh
set -euo pipefail
cd "$(dirname "$0")"
case "$DOLLU_PG" in *127.0.0.1*|*localhost*) ;; *) echo 'Base locale seulement.'; exit 1;; esac
p() { PGOPTIONS="-c client_min_messages=${NIVEAU:-notice}" psql "$DOLLU_PG" -v ON_ERROR_STOP=1 -qAt "$@"; }
# Un contrôle qui échoue montre son erreur.
controle() { local s; s=$(NIVEAU=notice p -f "../../sql/$1" 2>&1) || { echo "$s"; exit 1; }; grep -o 'PASS.*' <<<"$s"; }
p -f essai/socle.sql 2>/dev/null
# Relancés sur une base déjà installée, les mêmes fichiers la mettent à jour sans rien perdre.
for i in 1 2; do NIVEAU=warning p -f ../../sql/community-garde.sql -f ../../sql/community-dollu.sql; done
controle check-dollu.sql
node essai/concorde.cjs "${1:-12}" "${2:-160}"
bash essai/course.sh
NIVEAU=warning p -f ../../sql/community-dollu-revert.sql -f ../../sql/community-garde-revert.sql
test "$(p -c "select count(*) from pg_class c join pg_namespace n on n.oid=c.relnamespace where n.nspname='turath_private' and (c.relname like 'dollu%' or c.relname like 'garde%')")" = 0
test "$(p -c "select count(*) from pg_proc where proname='community_dollu' or proname like 'dollu\_%' or proname like 'garde\_%'")" = 0
echo 'PASS module SQL : retrait complet, rien ne reste'
