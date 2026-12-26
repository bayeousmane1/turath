#!/usr/bin/env bash
# Essais des limites d'usage et du module SQL sur une base PostgreSQL vide, jamais sur la base en ligne : installation, règles, concordance
# avec le moteur sans Internet, foule, limites, puis retrait complet. Usage : KAMIL_PG=postgres://… [KAMIL_PG_MODULE=…/pg] bash check_sql.sh
set -euo pipefail
cd "$(dirname "$0")"
case "$KAMIL_PG" in *127.0.0.1*|*localhost*) ;; *) echo 'Base locale seulement.'; exit 1;; esac
p() { psql "$KAMIL_PG" -v ON_ERROR_STOP=1 -qAt "$@"; }
muet() { PGOPTIONS='-c client_min_messages=warning' p "$@"; }
# Un contrôle qui échoue montre son erreur.
controle() { local s; s=$(p -f "../../sql/$1" 2>&1) || { echo "$s"; exit 1; }; grep -o 'PASS.*' <<<"$s"; }
p -f essai/socle.sql 2>/dev/null
# Sans les limites, le module refuse de s'installer et ne laisse rien derrière lui.
if p -f ../../sql/community-kamil.sql >/dev/null 2>&1; then echo "Installé sans community-garde.sql"; exit 1; fi
test "$(p -c "select count(*) from pg_class c join pg_namespace n on n.oid=c.relnamespace where n.nspname='turath_private'")" = 0
# Relancés sur une base déjà installée, les mêmes fichiers la mettent à jour sans rien perdre ; un seuil réglé à la main reste tel quel.
muet -f ../../sql/community-garde.sql; p -c "update turath_private.garde_plafonds set un=77 where quoi='kamil-new'"; muet -f ../../sql/community-garde.sql
test "$(p -c "update turath_private.garde_plafonds set un=200 where quoi='kamil-new' and un=77 returning 'gardé'")" = 'gardé'
muet -f ../../sql/community-kamil.sql; muet -f ../../sql/community-kamil.sql
controle check-garde.sql
controle check-kamil.sql
node concorde.cjs "${1:-24}" "${2:-120}" | cut -c1-160
node essai/course.cjs "${3:-60}"
node essai/garde.cjs "${4:-300}"
# Retirées pendant que le module est là, les limites laissent tout passer ; remises, elles reprennent.
creer() { p -c "select set_config('request.headers','{\"cf-connecting-ip\":\"192.0.2.9\"}',false)" -c "select count(*) from generate_series(1,250) i where public.community_kamil('new',
  jsonb_build_object('admin','$1'||lpad(i::text,23,'0'),'t','Essai','r','h','m','manzil','s','[1,670,1365,2030,2933,3789,4631]'::jsonb,'g',1))?'c'" | tail -1; }
test "$(creer a)" = 200
muet -f ../../sql/community-garde-revert.sql; test "$(creer b)" = 250
muet -f ../../sql/community-garde.sql; test "$(creer c)" = 200
echo 'PASS limites retirées puis remises, le module en place'
# Retrait, les limites d'abord ou en dernier : rien ne reste.
muet -f ../../sql/community-garde-revert.sql; muet -f ../../sql/community-kamil-revert.sql; muet -f ../../sql/community-garde-revert.sql
test "$(p -c "select count(*) from pg_class c join pg_namespace n on n.oid=c.relnamespace where n.nspname='turath_private'")" = 0
test "$(p -c "select count(*) from pg_proc where proname='community_kamil' or proname like 'kamil\_%' or proname like 'garde\_%'")" = 0
echo 'PASS module SQL : retrait complet, rien ne reste'
