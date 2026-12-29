#!/usr/bin/env bash
# Essais de Tawfeex sur une base PostgreSQL vide, jamais sur la base en ligne : installation, relance, règles, foule, annulation puis remise.
# Usage : TAWFEEX_PG=postgres://… bash essai-tawfeex.sh
set -euo pipefail
cd "$(dirname "$0")"
case "$TAWFEEX_PG" in *127.0.0.1*|*localhost*) ;; *) echo 'Base locale seulement.'; exit 1;; esac
base="${TAWFEEX_PG%/*}/tawfeex_essai"
# Les textes s'y trient comme sur la base en ligne : l'ordre des noms et les index qui servent en dépendent.
psql "$TAWFEEX_PG" -v ON_ERROR_STOP=1 -qAt -c 'set client_min_messages=warning' -c 'drop database if exists tawfeex_essai' -c "create database tawfeex_essai template template0 encoding 'UTF8' locale_provider icu icu_locale 'en-US' locale 'C.UTF-8'"
p() { PGOPTIONS='-c client_min_messages=warning' psql "$base" -v ON_ERROR_STOP=1 -qAt "$@"; }
p -f essai/hebergeur.sql
# Sans ce dont il dépend, le module refuse de s'installer et ne laisse rien derrière lui.
if p -f community-tawfeex.sql >/dev/null 2>&1; then echo 'Installé sans ses fondations'; exit 1; fi
for m in foundation moderation-search invitations-rich-chat admin-console account-requests market forum practice open reviews ask garde; do p -f community-$m.sql >/dev/null; done
origine() { for c in market forum open reviews ask garde; do s=$(p -f check-$c.sql 2>&1) || { echo "check-$c.sql $1 : $s"; exit 1; }; done; }
# Avec lui, puis une fois annulé, les essais des modules d'origine passent toujours : une version plus ancienne de l'application n'est pas gênée.
p -f community-tawfeex.sql >/dev/null; origine 'avec Tawfeex'
p -f community-tawfeex-revert.sql >/dev/null; origine 'après annulation'
test "$(p -c "select count(*) from pg_proc where proname like 'tawfeex%'")" = 0
echo 'PASS les modules d’origine marchent comme avant, Tawfeex installé puis annulé'
# Ce qui existait avant lui : une question, une réponse, un livre, un j'aime.
p -f essai/avant-tawfeex.sql >/dev/null
avant="$(p -f essai/empreinte-tawfeex.sql)"
p -f community-tawfeex.sql >/dev/null; p -f community-tawfeex.sql >/dev/null
test "$(p -f essai/empreinte-tawfeex.sql)" = "$avant"
echo 'PASS installé deux fois sur une base déjà remplie : publications, réponses, comptes et messages inchangés'
s=$(p -f check-tawfeex.sql 2>&1) || { echo "$s"; exit 1; }; grep -o 'PASS.*' <<<"$s"
# Une foule : quarante membres aiment, gardent, répondent et votent en même temps sur la même publication.
p -f essai/foule-tawfeex.sql >/dev/null
for i in $(seq 1 40); do
 p -c "select public.essai_geste($i)" >/dev/null & done; wait
test "$(p -c "select aimes||' '||reponses||' '||echos from turath_private.market_posts where title='Foule'")" = '40 40 237'
test "$(p -c "select utiles from turath_private.forum_answers where body='Première'")" = 40
test "$(p -c "select count(*) from turath_private.tawfeex_avis where post=(select id from turath_private.market_posts where title='Foule') and sorte in ('aime','reponse')")" = 2
echo 'PASS quarante personnes en même temps : comptes exacts, aucun blocage, deux avis seulement pour l’auteur'
# La même personne appuie trente fois au même instant : la limite du jour tient, sans blocage.
for i in $(seq 1 30); do
 p -c "select public.essai_publier($i)" >/dev/null 2>&1 & done; wait
test "$(p -c "select count(*) from turath_private.market_posts where title like 'Ensemble %'")" = 20
echo 'PASS trente envois au même instant : vingt publications, pas une de plus'
p -c "delete from turath_private.market_posts where title like 'Ensemble %'"
# Annulé sur une base pleine, l'ancien fil se lit toujours ; remis, tout revient.
p -f community-tawfeex-revert.sql >/dev/null
test "$(p -c "select set_config('request.jwt.claims','{\"role\":\"authenticated\",\"sub\":\"dddddddd-0000-4000-8000-000000000001\",\"aal\":\"aal1\"}',false)" -c "select x->>'likes'||' '||(x->>'answers') from jsonb_array_elements(public.community_forum('feed')) x where x->>'title'='Foule'" | tail -n 1)" = '40 40'
p -f community-tawfeex.sql >/dev/null
test "$(p -c "select aimes||' '||reponses||' '||echos from turath_private.market_posts where title='Foule'")" = '40 40 237'
s=$(p -f check-tawfeex.sql 2>&1) || { echo "$s"; exit 1; }
# Ce qui se passe pendant l'annulation compte aussi : un j'aime retiré, une réponse cachée, un merci de plus.
p -f community-tawfeex-revert.sql >/dev/null
p -c "delete from turath_private.market_reactions where kind='like' and actor='dddddddd-0000-4000-8000-000000000007'" -c "update turath_private.forum_answers set hidden=true where body='Réponse 9'" \
 -c "delete from turath_private.forum_votes where actor='dddddddd-0000-4000-8000-000000000003'"
p -f community-tawfeex.sql >/dev/null
test "$(p -c "select aimes||' '||reponses||' '||echos from turath_private.market_posts where title='Foule'")" = '39 39 233'
test "$(p -c "select utiles from turath_private.forum_answers where body='Première'")" = 39
echo 'PASS annulé puis remis sur une base pleine : rien n’est perdu, et les comptes suivent ce qui s’est passé entre-temps'
# Limites d'usage retirées : Tawfeex se lit, s'écrit et montre sa santé, sans aucune limite. Remises, tout est comme avant.
moi="select set_config('request.jwt.claims','{\"role\":\"authenticated\",\"sub\":\"dddddddd-0000-4000-8000-000000000001\",\"aal\":\"aal1\"}',false)"
p -f community-garde-revert.sql >/dev/null
test "$(p -c "$moi" -c "select jsonb_array_length(public.tawfeex('fil','{\"mode\":\"recents\"}')->'posts')>0" | tail -n 1)" = t
test "$(p -c "$moi" -c "select turath_private.tawfeex_rend('{\"a\":1}')::text" | tail -n 1)" = '{"a": 1}'
p -f community-garde.sql >/dev/null; p -f community-tawfeex.sql >/dev/null
s=$(p -f check-tawfeex.sql 2>&1) || { echo "$s"; exit 1; }
echo 'PASS limites d’usage retirées puis remises : Tawfeex continue'
psql "$TAWFEEX_PG" -qAt -c 'drop database tawfeex_essai'
