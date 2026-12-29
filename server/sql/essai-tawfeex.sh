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
if p -f community-tawfeex-exemples.sql >/dev/null 2>&1; then echo 'Exemples installés sans Tawfeex'; exit 1; fi
origine() { for c in market forum open reviews ask garde; do s=$(p -f check-$c.sql 2>&1) || { echo "check-$c.sql $1 : $s"; exit 1; }; done; }
# Les fonctions et les règles d'accès d'avant, mot pour mot. Un seul mot a le droit de changer : un code de refus que l'hébergeur relançait sans fin.
# « plat » et « mots_rayon » restent après l'annulation : la colonne de recherche, gardée elle aussi, en dépend.
fonctions() { p -c "select md5(string_agg(x,'|' order by x)) from (select p.oid::regprocedure::text||md5(replace(pg_get_functiondef(p.oid),'40001','23514')) as x from pg_proc p join pg_namespace n on n.oid=p.pronamespace
  where n.nspname in ('public','turath_private','turath_reader') and p.prokind='f' and p.proname not in ('plat','mots_rayon') and not exists(select from pg_depend d where d.objid=p.oid and d.deptype='e')
  union all select concat_ws('~',schemaname,tablename,policyname,roles::text,cmd,qual,with_check) from pg_policies) z"; }
origines="$(fonctions)"
# Avec lui, puis une fois annulé, les essais des modules d'origine passent toujours : une version plus ancienne de l'application n'est pas gênée.
p -f community-tawfeex.sql >/dev/null; origine 'avec Tawfeex'
p -f community-tawfeex-revert.sql >/dev/null; origine 'après annulation'
test "$(p -c "select count(*) from pg_proc where proname like 'tawfeex%'")" = 0
test "$(fonctions)" = "$origines"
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
# Deux réponses d'une même personne reçoivent des mercis au même instant : son total les compte tous.
for i in $(seq 1 39); do
 p -c "select public.essai_merci($i)" >/dev/null & done; wait
test "$(p -c "select m.utiles||' '||(select sum(b.utiles) from turath_private.forum_answers b where b.author=m.qui) from turath_private.tawfeex_membres m where m.qui='dddddddd-0000-4000-8000-000000000040'")" = '39 39'
echo 'PASS trente-neuf mercis au même instant sur deux réponses de la même personne : aucun de perdu'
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
# Les remettre suffit : celles de Tawfeex reviennent avec les autres, à la mesure de la formule en cours, sans rien relancer d'autre.
limites() { p -c "select string_agg(quoi||' '||un||' '||tous||' '||garanti,', ' order by quoi) from turath_private.garde_plafonds where quoi in ('dollu-lu','tawfeex-lu','tawfeex-photos')"; }
p -f community-garde.sql >/dev/null
test "$(limites)" = 'dollu-lu 3500000000 3800000000 12000000, tawfeex-lu 150000000 3000000000 6000000, tawfeex-photos 2500000000 5000000000 0'
p -c "select turath_private.tawfeex_formule('pro')" >/dev/null; pro="$(limites)"; test "$pro" = 'dollu-lu 15000000000 60000000000 12000000, tawfeex-lu 1500000000 120000000000 6000000, tawfeex-photos 120000000000 240000000000 0'
p -f community-garde-revert.sql >/dev/null; p -f community-garde.sql >/dev/null; test "$(limites)" = "$pro"
p -f community-garde.sql >/dev/null; p -f community-tawfeex.sql >/dev/null; test "$(limites)" = "$pro"
p -c "select turath_private.tawfeex_formule('gratuite')" >/dev/null
s=$(p -f check-tawfeex.sql 2>&1) || { echo "$s"; exit 1; }
echo 'PASS limites d’usage retirées puis remises : Tawfeex continue'
# Les comptes d'exemple, sur cette base pleine : installés deux fois, puis Tawfeex relancé par-dessus. Rien de ce que les vrais membres ont écrit ne change.
exemples() { p -c "select (select count(*) from auth.users where id between '00000000-0000-4000-8000-000000000000' and '00000000-0000-4000-8000-0000000000ff')||' '||(select count(*) from pg_proc where proname like 'tawfeex_exemples_%')||' '||(select count(*) from vault.secrets)"; }
sans="$(fonctions)"; avant="$(p -f essai/empreinte-tawfeex.sql)"; test "$(exemples)" = '0 0 0'
p -f community-tawfeex-exemples.sql >/dev/null; p -f community-tawfeex-exemples.sql >/dev/null
s=$(p -f check-tawfeex-exemples.sql 2>&1) || { echo "$s"; exit 1; }; grep -o 'PASS.*' <<<"$s"
p -f community-tawfeex.sql >/dev/null; s=$(p -f check-tawfeex-exemples.sql 2>&1) || { echo "$s"; exit 1; }
# Tawfeex ne s'annule pas tant qu'ils sont là : l'ancienne application les montrerait sans rien savoir d'eux.
if p -f community-tawfeex-revert.sql >/dev/null 2>&1; then echo 'Tawfeex annulé avec ses exemples'; exit 1; fi
p -f community-tawfeex-exemples-revert.sql >/dev/null; p -f community-tawfeex-exemples-revert.sql >/dev/null
test "$(exemples)" = '0 0 0'; test "$(fonctions)" = "$sans"; test "$(p -f essai/empreinte-tawfeex.sql)" = "$avant"
s=$(p -f check-tawfeex.sql 2>&1) || { echo "$s"; exit 1; }
echo 'PASS comptes d’exemple installés deux fois puis retirés : ni compte, ni fonction, ni mot de passe ne reste, et les vrais membres gardent tout'
psql "$TAWFEEX_PG" -qAt -c 'drop database tawfeex_essai'
