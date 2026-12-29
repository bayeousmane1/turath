-- Retire les comptes d'exemple de Tawfeex, tout ce qu'ils ont écrit et leur mot de passe. Les vrais membres gardent leurs publications, leurs messages et leurs réservations entre eux ;
-- ce qu'ils avaient aimé ou gardé parmi les exemples disparaît avec lui. À lancer avant community-tawfeex-revert.sql. Relancer community-tawfeex-exemples.sql les fait revenir.
begin;
delete from auth.users where id between '00000000-0000-4000-8000-000000000000'::uuid and '00000000-0000-4000-8000-0000000000ff'::uuid and email like '%.test';
delete from vault.secrets where name='tawfeex-exemples';
drop function if exists turath_private.tawfeex_exemples_regir(jsonb,uuid),turath_private.tawfeex_exemples_neuf(),turath_private.tawfeex_exemples_creer(),turath_private.tawfeex_exemples_medias(jsonb),
 turath_private.tawfeex_exemples_repliques(),turath_private.tawfeex_exemples_reponses(),turath_private.tawfeex_exemples_textes(),turath_private.tawfeex_exemples_gens(),
 turath_private.tawfeex_exemples_fichiers(),turath_private.tawfeex_exemples_echanges(),turath_private.tawfeex_exemples_questions(),turath_private.tawfeex_exemples_partages(),turath_private.tawfeex_exemples_annonces(),
 turath_private.tawfeex_exemples_comptes();
commit;
