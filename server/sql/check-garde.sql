-- Contrôles des limites d'usage, sur une base d'essai (jamais en ligne) : psql -v ON_ERROR_STOP=1 -f check-garde.sql. Tout est annulé à la fin.
do $$begin
 if exists(select 1 from pg_roles where rolname='supabase_admin') and current_setting('turath.essai',true) is distinct from 'oui' then
  raise exception 'Ce contrôle est réservé à une base d''essai. Rien n''a été fait.'; end if;
end$$;
begin;
create function pg_temp.vient(p text) returns void language sql as $$select set_config('request.headers',jsonb_build_object('cf-connecting-ip',p)::text,true)$$;
do $$
declare k bytea; t text; r jsonb; j date:=(now() at time zone 'utc')::date; n integer:=0;
begin
 -- L'empreinte : la même pour une même adresse. L'en-tête posé par l'hébergeur l'emporte sur celui que l'appareil peut écrire.
 perform pg_temp.vient('192.0.2.1'); k:=turath_private.garde_cle();
 assert octet_length(k)=32 and k=turath_private.garde_cle(); n:=n+1;
 perform pg_temp.vient('192.0.2.2'); assert turath_private.garde_cle()<>k; n:=n+1;
 perform set_config('request.headers','{"cf-connecting-ip":"192.0.2.1","x-forwarded-for":"198.51.100.9"}',true); assert turath_private.garde_cle()=k; n:=n+1;
 perform set_config('request.headers','{"x-forwarded-for":"192.0.2.1, 198.51.100.9"}',true); assert turath_private.garde_cle()=k; n:=n+1;
 -- Adresse absente ou illisible : pas d'empreinte, et pas d'erreur.
 foreach t in array array['','{}','[]','pas du JSON','{"cf-connecting-ip":""}','{"cf-connecting-ip":"inconnue"}','{"cf-connecting-ip":{"a":1}}'] loop
  perform set_config('request.headers',t,true); assert turath_private.garde_cle() is null,t;
 end loop; n:=n+1;
 -- En IPv6, un même réseau (/48) est une seule connexion ; une adresse IPv4 écrite en IPv6 reste seule.
 perform pg_temp.vient('2001:db8:1:a::1'); k:=turath_private.garde_cle();
 perform pg_temp.vient('2001:db8:1:b:c:d:e:f'); assert turath_private.garde_cle()=k;
 perform pg_temp.vient('2001:db8:2::1'); assert turath_private.garde_cle()<>k; n:=n+1;
 perform pg_temp.vient('::ffff:192.0.2.1'); k:=turath_private.garde_cle();
 perform pg_temp.vient('::ffff:192.0.2.2'); assert turath_private.garde_cle()<>k; n:=n+1;

 insert into turath_private.garde_plafonds(quoi,un,tous,jours) values('essai-un',3,100,1),('essai-tous',10,5,1),('essai-mois',100,100,30),('essai-place',90,90,null);
 -- La limite d'une connexion est exacte. Un refus n'écrit rien, et ne gêne pas la connexion voisine.
 perform pg_temp.vient('192.0.2.1'); k:=turath_private.garde_cle();
 assert turath_private.garde_passe('essai-un') and turath_private.garde_passe('essai-un',2) and not turath_private.garde_passe('essai-un') and not turath_private.garde_passe('essai-un'); n:=n+1;
 assert (select c.n from turath_private.garde_connexions c where c.cle=k and c.quoi='essai-un')=3 and (select x.n from turath_private.garde_totaux x where x.quoi='essai-un')=3; n:=n+1;
 perform pg_temp.vient('192.0.2.2'); assert turath_private.garde_passe('essai-un',3); n:=n+1;
 perform pg_temp.vient('192.0.2.3'); assert not turath_private.garde_passe('essai-un',4) and turath_private.garde_passe('essai-un',3); n:=n+1;
 -- Le total vaut pour tous.
 perform pg_temp.vient('192.0.2.1'); assert turath_private.garde_passe('essai-tous',3);
 perform pg_temp.vient('192.0.2.2'); assert turath_private.garde_passe('essai-tous',2) and not turath_private.garde_passe('essai-tous');
 perform pg_temp.vient('192.0.2.3'); assert not turath_private.garde_passe('essai-tous');
 assert (select x.n from turath_private.garde_totaux x where x.quoi='essai-tous')=5; n:=n+1;
 -- Le total atteint, chaque connexion garde sa petite part du jour, exactement, sans prendre celle des autres. Celle qui l'a déjà dépassée attend demain.
 update turath_private.garde_plafonds set garanti=2 where quoi='essai-tous';
 perform pg_temp.vient('192.0.2.1'); assert not turath_private.garde_passe('essai-tous');
 perform pg_temp.vient('192.0.2.3'); assert not turath_private.garde_passe('essai-tous',3) and turath_private.garde_passe('essai-tous') and turath_private.garde_passe('essai-tous') and not turath_private.garde_passe('essai-tous');
 perform pg_temp.vient('192.0.2.4'); assert turath_private.garde_passe('essai-tous',2) and not turath_private.garde_passe('essai-tous');
 assert (select x.n from turath_private.garde_totaux x where x.quoi='essai-tous')=9; n:=n+1;
 -- Une part gardée ne dépasse jamais la limite d'une connexion, et la place de la base n'en a pas.
 update turath_private.garde_plafonds set garanti=50 where quoi='essai-tous';
 perform pg_temp.vient('192.0.2.5'); assert turath_private.garde_passe('essai-tous',10) and not turath_private.garde_passe('essai-tous');
 begin update turath_private.garde_plafonds set garanti=1 where quoi='essai-place'; raise exception 'accepté'; exception when check_violation then null; end;
 update turath_private.garde_plafonds set garanti=0 where quoi='essai-tous'; n:=n+1;
 -- Sans adresse : aucune limite par connexion, le total tient toujours, sans part gardée.
 perform set_config('request.headers','',true);
 for i in 1..30 loop assert turath_private.garde_passe('essai-un',3); end loop;
 assert turath_private.garde_passe('essai-un') and not turath_private.garde_passe('essai-un') and not turath_private.garde_passe('essai-tous');
 assert (select x.n from turath_private.garde_totaux x where x.quoi='essai-un')=100; n:=n+1;
 -- Une action sans ligne dans le tableau n'a pas de limite et n'est pas comptée ; ce qui ne pèse rien passe toujours.
 assert turath_private.garde_passe('essai-inconnu',9000000000) and turath_private.garde_passe('essai-un',0) and turath_private.garde_passe('essai-un',null) and turath_private.garde_passe('essai-un',-5);
 assert not exists(select 1 from turath_private.garde_totaux x where x.quoi='essai-inconnu') and (select x.n from turath_private.garde_totaux x where x.quoi='essai-un')=100; n:=n+1;
 -- Trente jours glissants : le trentième jour compte, le trente et unième non.
 insert into turath_private.garde_totaux(quoi,jour,n) values('essai-mois',j-29,60),('essai-mois',j-30,1000);
 perform pg_temp.vient('192.0.2.1'); assert turath_private.garde_pris('essai-mois',30)=60 and turath_private.garde_passe('essai-mois',40) and not turath_private.garde_passe('essai-mois'); n:=n+1;
 -- Ce qui est présent dans la base : une seule connexion n'en prend jamais plus des deux tiers.
 assert not turath_private.garde_passe('essai-place',61) and turath_private.garde_passe('essai-place',60); n:=n+1;
 -- Les empreintes de la veille s'effacent à la première demande du jour ; les totaux restent un mois.
 insert into turath_private.garde_connexions(jour,cle,quoi,n) values(j-1,k,'essai-un',3),(j-1,'\x00','essai-tous',1);
 insert into turath_private.garde_totaux(quoi,jour,n) values('essai-un',j-31,1),('essai-un',j-32,1);
 perform pg_temp.vient('192.0.2.9'); perform turath_private.garde_passe('essai-un');
 assert not exists(select 1 from turath_private.garde_connexions c where c.jour<j) and (select min(x.jour) from turath_private.garde_totaux x)=j-31; n:=n+1;
 -- Une réponse part toujours, sans être comptée, jusqu'à 16 Kio juste. Un octet de plus : elle est comptée à son poids exact, puis refusée comme le reste.
 insert into turath_private.garde_plafonds(quoi,un,tous,jours) values('essai-lu',20000,90000,1);
 r:=jsonb_build_object('t',repeat('a',16375)); assert octet_length(r::text)=16384 and turath_private.garde_rend(r,'essai-lu')=r and turath_private.garde_rend(null) is null;
 -- Ce qui compte est le texte envoyé, pas la place prise en mémoire.
 r:=(select jsonb_agg(i) from generate_series(1,2600) i); assert pg_column_size(r)>16384 and turath_private.garde_rend(r,'essai-lu')=r;
 assert turath_private.garde_pris('essai-lu',1)=0; n:=n+1;
 r:=jsonb_build_object('t',repeat('a',16376)); assert turath_private.garde_rend(r,'essai-lu')=r;
 assert turath_private.garde_pris('essai-lu',1)=16385; n:=n+1;
 assert turath_private.garde_rend(r,'essai-lu')='{"e":"busy"}' and turath_private.garde_rend('{"v":1}','essai-lu')='{"v":1}';
 assert turath_private.garde_pris('essai-lu',1)=16385; n:=n+1;
 -- Trois cents personnes derrière une seule adresse : un Dollu de 20 pages les plus lourdes possibles (430 Ko, un tiers de plus une fois envoyées), et leurs appareils, tiennent dans les limites d'une connexion.
 assert (select least(un,tous) from turath_private.garde_plafonds where quoi='dollu-lu')>=300::bigint*20*(430000*4/3+100) and (select min(un) from turath_private.garde_plafonds where quoi in('appareils','lignes'))>=10*900; n:=n+1;
 -- En un jour, une seule connexion ne prend jamais tout le quota du mois (5 Go) ; le total atteint, un lecteur ouvre encore ces 20 pages.
 assert (select sum(un) from turath_private.garde_plafonds where quoi like '%-lu')<4500000000 and (select garanti from turath_private.garde_plafonds where quoi='dollu-lu')>=20*(430000*4/3+100); n:=n+1;
 -- L'administration voit où en est chaque limite ; personne d'autre ne voit ni n'appelle rien.
 assert (select count(*) from turath_private.garde_etat)=(select count(*) from turath_private.garde_plafonds) and (select pour_cent from turath_private.garde_etat where quoi='essai-tous')=380; n:=n+1;
 assert not exists(select 1 from pg_proc p,unnest(array['anon','authenticated']) q where p.pronamespace='turath_private'::regnamespace and p.proname like 'garde\_%' and has_function_privilege(q,p.oid,'execute')); n:=n+1;
 assert not exists(select 1 from pg_class c,unnest(array['anon','authenticated']) q where c.relnamespace='turath_private'::regnamespace and c.relname like 'garde\_%' and c.relkind in('r','v')
  and (has_table_privilege(q,c.oid,'select,insert,update,delete,truncate') or c.relkind='r' and not c.relrowsecurity)); n:=n+1;
 raise notice 'PASS check-garde : % contrôles',n;
end $$;
rollback;
