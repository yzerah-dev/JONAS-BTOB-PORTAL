-- =========================================================
-- Espace administrateur du site de commande Jonas — base Supabase « JONAS BUSINESS »
-- À exécuter une fois (SQL Editor). Ne modifie aucune table existante :
-- ajoute une table de comptes du site et des fonctions réservées aux administrateurs.
--
-- Principe : seuls les e-mails présents et actifs dans public.lea_admins, connectés
-- avec Supabase Auth (Google), obtiennent des données. Les clients du site n'ont
-- accès à rien de tout cela (RLS activée, aucune politique publique).
-- =========================================================

-- 1. L'utilisateur connecté est-il administrateur ?
create or replace function public.est_admin()
returns boolean
language sql stable security definer set search_path = public
as $$
  select exists (
    select 1 from public.lea_admins a
    where a.actif and lower(a.email) = lower(coalesce(auth.jwt() ->> 'email', ''))
  );
$$;
revoke all on function public.est_admin() from public;
grant execute on function public.est_admin() to authenticated;

-- 2. Comptes clients du site (identifiant, e-mail, objectif annuel, accord pour les notifications)
create table if not exists public.site_comptes (
  num_client      text primary key,
  identifiant     text,
  email           text,
  objectif_annuel numeric,
  push_accepte    boolean not null default false,
  derniere_connexion timestamptz,
  maj_le          timestamptz not null default now()
);
alter table public.site_comptes enable row level security;
drop policy if exists site_comptes_admin on public.site_comptes;
create policy site_comptes_admin on public.site_comptes
  for all to authenticated using (public.est_admin()) with check (public.est_admin());

-- 3. Listing clients : groupe (catégorie tarifaire), code, identifiant, e-mail,
--    dernière connexion, CA des 12 derniers mois, objectif.
create or replace function public.admin_clients()
returns table (
  num_client text, societe text, categorie text, bloque boolean, ville text, vrp text, commercial text,
  identifiant text, email text, derniere_connexion timestamptz,
  ca_12_mois numeric, nb_commandes bigint, derniere_commande date, objectif_annuel numeric, push_accepte boolean
)
language plpgsql stable security definer set search_path = public
as $$
begin
  if not public.est_admin() then raise exception 'acces refuse'; end if;
  return query
  with ca as (
    select c.num_client,
      sum((l.quantite - coalesce(l.qt_annulee, 0)) * l.prix_unitaire
          * (1 - coalesce(l.remise, 0) / 100) * (1 - coalesce(l.remise2, 0) / 100)) as ca,
      count(distinct c.num_commande) as nb,
      max(c.date_commande) as derniere
    from public.lea_commandes c
    join public.lea_lignes_cde l on l.num_commande = c.num_commande
    where not coalesce(c.est_devis, false) and c.date_commande >= current_date - interval '12 months'
    group by c.num_client
  )
  select k.num_client, k.societe, k.categorie, k.bloque, k.ville, k.vrp, a.commercial,
         s.identifiant, coalesce(s.email, u.email::text), coalesce(u.last_sign_in_at, s.derniere_connexion),
         round(coalesce(ca.ca, 0), 2), coalesce(ca.nb, 0), ca.derniere, s.objectif_annuel, coalesce(s.push_accepte, false)
  from public.lea_clients k
  left join ca on ca.num_client = k.num_client
  left join public.site_comptes s on s.num_client = k.num_client
  left join public.lea_attribution a on a.num_client = k.num_client
  left join auth.users u on lower(u.email) = lower(s.email)
  order by coalesce(ca.ca, 0) desc;
end;
$$;
revoke all on function public.admin_clients() from public;
grant execute on function public.admin_clients() to authenticated;

-- 4. Référencement d'un client : les références achetées sur 12 mois.
create or replace function public.admin_referencement(p_num_client text)
returns table (reference text, description text, quantite numeric, ca numeric, nb_commandes bigint, derniere_commande date)
language plpgsql stable security definer set search_path = public
as $$
begin
  if not public.est_admin() then raise exception 'acces refuse'; end if;
  return query
  select l.reference, max(l.description),
         sum(l.quantite - coalesce(l.qt_annulee, 0)),
         round(sum((l.quantite - coalesce(l.qt_annulee, 0)) * l.prix_unitaire
               * (1 - coalesce(l.remise, 0) / 100) * (1 - coalesce(l.remise2, 0) / 100)), 2),
         count(distinct c.num_commande), max(c.date_commande)
  from public.lea_commandes c
  join public.lea_lignes_cde l on l.num_commande = c.num_commande
  where c.num_client = p_num_client and not coalesce(c.est_devis, false)
    and c.date_commande >= current_date - interval '12 months'
  group by l.reference
  order by 4 desc;
end;
$$;
revoke all on function public.admin_referencement(text) from public;
grant execute on function public.admin_referencement(text) to authenticated;

-- 5. Objectif annuel / identifiant / e-mail d'un client (saisis dans l'espace administrateur)
create or replace function public.admin_maj_compte(p_num_client text, p_objectif numeric, p_identifiant text, p_email text)
returns void
language plpgsql security definer set search_path = public
as $$
begin
  if not public.est_admin() then raise exception 'acces refuse'; end if;
  insert into public.site_comptes (num_client, objectif_annuel, identifiant, email, maj_le)
  values (p_num_client, p_objectif, nullif(p_identifiant, ''), nullif(p_email, ''), now())
  on conflict (num_client) do update
    set objectif_annuel = excluded.objectif_annuel, identifiant = excluded.identifiant,
        email = excluded.email, maj_le = now();
end;
$$;
revoke all on function public.admin_maj_compte(text, numeric, text, text) from public;
grant execute on function public.admin_maj_compte(text, numeric, text, text) to authenticated;

-- 6. Grilles tarifaires (remplace le fichier statique data/grilles-erp.json en production)
create or replace function public.admin_grilles()
returns table (categorie text, reference text, pv_ht numeric)
language plpgsql stable security definer set search_path = public
as $$
begin
  if not public.est_admin() then raise exception 'acces refuse'; end if;
  return query select p.categorie, p.reference, p.pv_ht from public.lea_prix p;
end;
$$;
revoke all on function public.admin_grilles() from public;
grant execute on function public.admin_grilles() to authenticated;

-- 7. « Piloter mon activité » : référencement déclaré par chaque client
--    (permanent, alerte retour en stock, quantité par commande, forecast annuel, fréquence)
create table if not exists public.site_referencement (
  num_client  text not null,
  reference   text not null,
  permanent   boolean not null default false,
  alerte      boolean not null default false,
  qte_commande numeric,
  unite       text check (unite in ('colis', 'palette')),
  forecast_annuel numeric,          -- en pièces
  frequence_jours integer,
  maj_le      timestamptz not null default now(),
  primary key (num_client, reference)
);
alter table public.site_referencement enable row level security;
-- Les administrateurs voient tout ; chaque client ne verra que ses lignes quand les comptes clients existeront
drop policy if exists site_referencement_admin on public.site_referencement;
create policy site_referencement_admin on public.site_referencement
  for all to authenticated using (public.est_admin()) with check (public.est_admin());

-- Besoins agrégés pour les achats
create or replace function public.admin_besoins()
returns table (reference text, clients bigint, permanents bigint, alertes bigint, forecast_annuel numeric)
language plpgsql stable security definer set search_path = public
as $$
begin
  if not public.est_admin() then raise exception 'acces refuse'; end if;
  return query
  select r.reference, count(*), count(*) filter (where r.permanent), count(*) filter (where r.alerte), coalesce(sum(r.forecast_annuel), 0)
  from public.site_referencement r group by r.reference;
end;
$$;
revoke all on function public.admin_besoins() from public;
grant execute on function public.admin_besoins() to authenticated;

-- 8. Sorties de caisse des clients (sell-out), reçues par e-mail (Apps Script) ou par API (Edge Function)
create table if not exists public.site_sorties_caisse (
  id          bigint generated always as identity primary key,
  num_client  text not null,
  jour        date not null,
  code        text not null,          -- EAN ou référence telle qu'envoyée par la caisse
  reference   text,                   -- référence Jonas retrouvée (EAN → lea_articles)
  quantite    numeric not null,
  montant_ttc numeric,
  source      text not null default 'email',   -- email | api | site
  fichier     text,
  recu_le     timestamptz not null default now()
);
create index if not exists site_sorties_caisse_client_jour on public.site_sorties_caisse (num_client, jour);
alter table public.site_sorties_caisse enable row level security;
drop policy if exists site_sorties_caisse_admin on public.site_sorties_caisse;
create policy site_sorties_caisse_admin on public.site_sorties_caisse
  for all to authenticated using (public.est_admin()) with check (public.est_admin());

-- Retrouve la référence Jonas à partir d'un EAN ou d'une référence
create or replace function public.reference_jonas(p_code text)
returns text language sql stable security definer set search_path = public as $$
  select a.reference from public.lea_articles a
  where a.reference = p_code
     or ltrim(regexp_replace(coalesce(a.ean, ''), '\D', '', 'g'), '0') = ltrim(regexp_replace(p_code, '\D', '', 'g'), '0')
  limit 1;
$$;
revoke all on function public.reference_jonas(text) from public, anon;
create or replace function public.sorties_caisse_reference() returns trigger language plpgsql as $$
begin
  if new.reference is null then new.reference := public.reference_jonas(new.code); end if;
  return new;
end; $$;
drop trigger if exists sorties_caisse_reference on public.site_sorties_caisse;
create trigger sorties_caisse_reference before insert on public.site_sorties_caisse
  for each row execute function public.sorties_caisse_reference();

-- Clé d'API par client (envoi direct par l'éditeur de caisse) : seule l'empreinte est stockée
alter table public.site_comptes add column if not exists api_cle_sha256 text;

-- Ventes en caisse par produit, 8 dernières semaines (pour l'admin et les besoins d'achat)
create or replace function public.admin_sorties_caisse(p_num_client text default null)
returns table (num_client text, reference text, quantite numeric, montant_ttc numeric, premier_jour date, dernier_jour date)
language plpgsql stable security definer set search_path = public as $$
begin
  if not public.est_admin() then raise exception 'acces refuse'; end if;
  return query
  select s.num_client, s.reference, sum(s.quantite), sum(s.montant_ttc), min(s.jour), max(s.jour)
  from public.site_sorties_caisse s
  where s.reference is not null and s.jour >= current_date - 56 and (p_num_client is null or s.num_client = p_num_client)
  group by s.num_client, s.reference;
end; $$;
revoke all on function public.admin_sorties_caisse(text) from public;
grant execute on function public.admin_sorties_caisse(text) to authenticated;

-- 9. Connexion de la caisse par clé API : le client donne la clé de son logiciel de caisse,
--    Jonas récupère ses ventes chaque nuit. La clé est chiffrée dans Supabase Vault.
create table if not exists public.site_connexions_caisse (
  id          bigint generated always as identity primary key,
  num_client  text not null,
  logiciel    text not null,
  boutique    text,                       -- identifiant de boutique / compte, si le logiciel en demande un
  secret_id   uuid not null,              -- clé API chiffrée (vault.secrets)
  statut      text not null default 'a_valider' check (statut in ('a_valider', 'active', 'connecteur_a_faire', 'erreur', 'suspendue')),
  derniere_recuperation timestamptz,
  derniere_erreur text,
  cree_le     timestamptz not null default now(),
  unique (num_client, logiciel)
);
alter table public.site_connexions_caisse enable row level security;
drop policy if exists site_connexions_caisse_admin on public.site_connexions_caisse;
create policy site_connexions_caisse_admin on public.site_connexions_caisse
  for select to authenticated using (public.est_admin());

-- Enregistrement (appelé uniquement par la fonction connecter-caisse, avec la clé service)
create or replace function public.caisse_enregistrer(p_num_client text, p_logiciel text, p_boutique text, p_cle text, p_statut text)
returns bigint language plpgsql security definer set search_path = public, vault as $$
declare v_secret uuid; v_id bigint;
begin
  select secret_id into v_secret from public.site_connexions_caisse where num_client = p_num_client and logiciel = p_logiciel;
  if v_secret is null then
    v_secret := vault.create_secret(p_cle, 'caisse-' || p_num_client || '-' || p_logiciel || '-' || gen_random_uuid(), 'Clé API caisse');
  else
    perform vault.update_secret(v_secret, p_cle);
  end if;
  insert into public.site_connexions_caisse (num_client, logiciel, boutique, secret_id, statut)
  values (p_num_client, p_logiciel, nullif(p_boutique, ''), v_secret, p_statut)
  on conflict (num_client, logiciel) do update set boutique = excluded.boutique, statut = excluded.statut, derniere_erreur = null
  returning id into v_id;
  return v_id;
end; $$;
revoke all on function public.caisse_enregistrer(text, text, text, text, text) from public, anon, authenticated;
grant execute on function public.caisse_enregistrer(text, text, text, text, text) to service_role;

-- Lecture des connexions actives avec leur clé déchiffrée (fonction recuperer-caisses, clé service uniquement)
create or replace function public.caisse_a_recuperer()
returns table (id bigint, num_client text, logiciel text, boutique text, cle text, derniere_recuperation timestamptz)
language sql security definer set search_path = public, vault as $$
  select c.id, c.num_client, c.logiciel, c.boutique, s.decrypted_secret, c.derniere_recuperation
  from public.site_connexions_caisse c join vault.decrypted_secrets s on s.id = c.secret_id
  where c.statut = 'active';
$$;
revoke all on function public.caisse_a_recuperer() from public, anon, authenticated;
grant execute on function public.caisse_a_recuperer() to service_role;

-- Jeton qui protège l'appel nocturne (gardé dans Vault)
create or replace function public.caisse_jeton() returns text language sql security definer set search_path = vault as $$
  select decrypted_secret from vault.decrypted_secrets where name = 'cron_caisse_jeton' limit 1;
$$;
revoke all on function public.caisse_jeton() from public, anon, authenticated;
grant execute on function public.caisse_jeton() to service_role;
do $$ begin
  if not exists (select 1 from vault.secrets where name = 'cron_caisse_jeton') then
    perform vault.create_secret(replace(gen_random_uuid()::text || gen_random_uuid()::text, '-', ''), 'cron_caisse_jeton', 'Jeton de la récupération nocturne des caisses');
  end if;
end $$;

-- Espace administrateur : liste et validation des caisses connectées
create or replace function public.admin_caisses()
returns table (id bigint, num_client text, societe text, logiciel text, boutique text, statut text, derniere_recuperation timestamptz, derniere_erreur text, cree_le timestamptz)
language plpgsql stable security definer set search_path = public as $$
begin
  if not public.est_admin() then raise exception 'acces refuse'; end if;
  return query select c.id, c.num_client, k.societe, c.logiciel, c.boutique, c.statut, c.derniere_recuperation, c.derniere_erreur, c.cree_le
  from public.site_connexions_caisse c left join public.lea_clients k on k.num_client = c.num_client order by c.cree_le desc;
end; $$;
revoke all on function public.admin_caisses() from public;
grant execute on function public.admin_caisses() to authenticated;
create or replace function public.admin_caisse_statut(p_id bigint, p_statut text)
returns void language plpgsql security definer set search_path = public as $$
begin
  if not public.est_admin() then raise exception 'acces refuse'; end if;
  update public.site_connexions_caisse set statut = p_statut where id = p_id;
end; $$;
revoke all on function public.admin_caisse_statut(bigint, text) from public;
grant execute on function public.admin_caisse_statut(bigint, text) to authenticated;

-- 10. Activité des clients et archivage des inactifs (36 mois sans commande)
--     Données initiales : historique ERP complet (tools/activite_clients.py) ; ensuite mises à jour
--     chaque nuit à partir de lea_commandes (tâche pg_cron « archiver-clients-inactifs », 3 h 47).
--     Voir la migration « site_archivage_clients » : table site_activite_clients, fonctions
--     archiver_clients_inactifs(mois), admin_archiver_client(num, 'archive' | 'actif' | 'auto'),
--     et admin_clients() qui renvoie derniere_commande, archive, archive_force, nb_commandes_total.

-- 11. Images produit créées par l'IA (espace administrateur → fiche produit → « Créer une image avec l'IA »)
--     Migration « site_images_ia » : bucket public site-photos-ia + journal site_images_ia.
--     Fonction Edge « generer-image » (OpenAI gpt-image-1) : réservée aux administrateurs (est_admin),
--     clé OpenAI dans le secret OPENAI_API_KEY de la fonction (Supabase → Edge Functions → Secrets).

-- 12. Stock du soir pour le site (migration « site_stock_du_jour ») : fonction publique stock_du_jour()
--     → { stock_au, stock: { référence: stock disponible } }, lue par le site à chaque ouverture. Aucun prix.

-- =========================================================
-- 13. Photos du jour (lecture publique, sans prix)
--     Migration « site_photos_du_jour » : chemins des photos de lea_photos,
--     triés par rang, limités aux références de lea_articles.
--     Le site les lit au démarrage (CONFIG.photosEnDirect) et garde les photos
--     du fichier si Supabase ne répond pas.
-- =========================================================
create or replace function public.photos_du_jour()
returns json language sql stable security definer set search_path = public as $$
  select json_build_object(
    'maj', (select max(updated_at) from public.lea_photos),
    'photos', coalesce((
      select json_object_agg(reference, chemins) from (
        select ph.reference, json_agg(ph.path order by ph.rang, ph.path) chemins
        from public.lea_photos ph
        where ph.reference in (select a.reference from public.lea_articles a)
        group by ph.reference) t), '{}'::json));
$$;
revoke all on function public.photos_du_jour() from public;
grant execute on function public.photos_du_jour() to anon, authenticated;

-- =========================================================
-- 14. Historique de commandes du client (migration « site_historique_client »)
--     historique_client(p_num_client) : commandes ERP (lea_commandes + lea_lignes_cde), hors devis,
--     quantités annulées déduites, pièces converties en colis / palettes (lea_articles), SANS aucun prix.
--     - client connecté : ses propres commandes (e-mail du compte = site_comptes.email) ;
--     - administrateur : celles du client demandé (aperçu « comme le client ») ;
--     - sans connexion : refusé (réservé au rôle authenticated) → le site garde l'historique de démonstration.
--     Définition complète : voir la migration appliquée dans Supabase.
-- =========================================================

-- =========================================================
-- 15. Connexion client (migration « site_mon_compte »)
--     mon_compte() : le client connecté (Google ou lien e-mail, Supabase Auth) est reconnu par son e-mail,
--     qui doit être saisi par Jonas dans le listing clients (site_comptes.email, via admin_maj_compte).
--     Renvoie n° client, société, groupe tarifaire et les prix HT de ce groupe (lea_prix) ; met à jour
--     derniere_connexion. Client bloqué ou e-mail inconnu : rien. Réservé au rôle authenticated.
-- =========================================================

-- =========================================================
-- 16. Demandes d'adhésion (migration « site_demandes_adhesion »)
--     Table site_demandes_adhesion (lecture / mise à jour : administrateurs seulement).
--     demande_adhesion(...) : dépôt public (anon) avec contrôle des champs, champ piège anti-robot,
--     3 demandes max par e-mail et par jour. Le site est fermé aux visiteurs non connectés :
--     ils ne voient que la connexion et ce formulaire. En acceptant une demande dans l'admin,
--     on saisit le n° client ERP : l'e-mail est enregistré dans site_comptes et la connexion s'ouvre.
-- =========================================================

-- =========================================================
-- 17. Catalogue privé (migrations « site_catalogue_prive » et « site_stock_photos_reserves »)
--     Tables site_catalogue_meta / site_catalogue_articles (lecture directe : administrateurs seulement).
--     site_acces_catalogue() : équipe Jonas (est_admin) ou client reconnu par son e-mail et non bloqué.
--     catalogue_site()  : catalogue complet (prixVente retiré pour les clients, qui reçoivent leurs prix par mon_compte).
--     arrivages_site()  : arrivages prévus (lea_arrivages).
--     stock_du_jour(), photos_du_jour() : désormais réservés aux mêmes comptes (plus d'accès public).
--     admin_publier_catalogue(lot, articles, meta, fin) : publication par paquets depuis l'espace admin
--     (bouton « Publier le catalogue » du tableau de bord, fichier data/catalogue-erp.json de tools/sync_erp.py).
--     Le premier chargement (3 955 articles, 18/12/2026) a été fait par une fonction provisoire à jeton, supprimée ensuite.
-- =========================================================

-- =========================================================
-- 18. Catalogue vivant, connecteurs, showroom (migration « site_catalogue_vivant_connecteurs_rdv »)
--     catalogue_site() fusionne à chaque appel la dernière publication avec lea_articles (désignation, EAN,
--     colisage, stock), lea_pvttc (PVC) et lea_prix (MAA26, équipe seulement) ; les articles en stock chez Léa
--     absents de la publication sont ajoutés automatiquement (« nouveauLea »).
--     admin_etat_connecteurs() : dernière exécution des connecteurs de Léa (lea_sync_log), photos, tâches du site.
--     site_rendez_vous + demande_rendez_vous(...) : demandes de visite du showroom (public), gérées dans l'admin.
-- =========================================================

-- =========================================================
-- 19. Traductions des noms de produits (migration « site_traductions »)
--     site_traductions (type produit|categorie, clé = texte français affiché, langue, texte).
--     traductions_site(langue) : lecture par le site (comptes ayant accès au catalogue).
--     admin_enregistrer_traductions(type, langue, {fr: trad}) et admin_noms_a_traduire(langue, [noms]) : équipe Jonas.
-- =========================================================

-- =========================================================
-- 20. Arrivages réservés à des groupes (migration « site_arrivages_par_groupe »)
--     site_reglages (clé arrivages_categories = ["1MGSA", …]) : réglée depuis l'admin › Ports & clients.
--     arrivages_site() ne renvoie les arrivages qu'à l'équipe Jonas et aux clients de ces groupes ({autorise:false} sinon).
-- =========================================================

-- =========================================================
-- 21. Franco par livraison (migration « franco_par_groupe »)
--     site_reglages (clé franco_par_groupe = {"defaut":2500,"groupes":{}}) : réglée depuis l'admin › Ports & clients.
--     mon_compte() renvoie en plus « franco » : montant du groupe du client, sinon montant par défaut.
--     Le panier regroupe les lignes par date de livraison ; chaque livraison doit atteindre ce franco (commande bloquée sinon).
-- =========================================================

-- =========================================================
-- 22. Minimum de vente par groupe (migration « site_minimums_vente »)
--     site_minimums (categorie, reference, minimum, pas) en pièces, arrondis au colis ; réglés dans l'admin › fiche produit.
--     Le colisage réel reste affiché ; la vente au colis passe à minimum, puis minimum + n × pas.
--     mon_compte() renvoie « minimums » : {reference: {min, pas}} pour le groupe du client.
-- =========================================================

-- =========================================================
-- 23. Connexion par e-mail, n° client ou identifiant (migrations « admin_importer_comptes », « compte_choisi_par_numero », « num_client_session »)
--     Fonction Edge lien-connexion (verify_jwt false) : n° client / identifiant → e-mail de site_comptes → lien magique ;
--     renvoie seulement l'adresse masquée. Met à jour site_comptes.derniere_demande.
--     num_client_session() : compte de la session (e-mail partagé → dernière demande, puis dernière connexion) ;
--     utilisé par mon_compte, historique_client et arrivages_site.
--     admin_importer_comptes(p_lignes jsonb, p_remplacer bool) : import en lot depuis l'admin › Ports & clients.
--     Index unique sur lower(identifiant).
-- =========================================================

-- =========================================================
-- 24. CIF Trade Pal (migration « cif_trade_pal »)
--     site_cif (reference, prix € HT / pce, pieces_palette facultatif) : importé depuis l'admin › Ports & clients.
--     site_reglages « cif » = {palettesConteneur: 24, delaiMinMois: 3, delaiMaxMois: 6}.
--     mon_compte() renvoie « cif » et « cif_reglages ». Minimum : 1 conteneur 40' HC complet par port de départ.
-- =========================================================

-- =========================================================
-- 25. À la une (migration « a_la_une ») : site_reglages « a_la_une » = ["REF1", …] (5 produits mis en avant sur l'accueil),
--     réglé dans l'admin › Ports & clients ; renvoyé au client par mon_compte (« a_la_une »).
-- =========================================================

-- =========================================================
-- 26. Carrousel de l'accueil (migration « carrousel_accueil ») : site_reglages « carrousel » =
--     [{type: produit|collection, cible, titre, etiquette, couleur, image}, …] réglé dans l'admin › Ports & clients ;
--     renvoyé au client par mon_compte (« carrousel »). Vide = 3 visuels par défaut.
-- =========================================================

-- =========================================================
-- 27. Direct Usine (migration « site_fob_produits ») : site_fob = produits FOB créés dans l'admin (à l'unité ou par Excel)
--     ou compléments des produits FOB de l'ERP (port, prix FOB / 20', colisage, volume, MOQ, saison, thématique,
--     délai de chargement, photos). fob_site() les renvoie aux comptes reconnus. Délai ≤ 30 j = « Prêt à charger ».
--     Fonction Edge generer-image (v2) : préréglage « pack_marque » (emballage redessiné à la marque choisie, logo facultatif).
-- =========================================================

-- =========================================================
-- 28. Sourcing depuis le téléphone (migration « sourcing_mobile ») : #/admin/sourcing
--     site_fob + colonnes internes fournisseur, note, cree_par (non renvoyées par fob_site) ;
--     bucket public « site-fob » pour les photos, écriture réservée aux administrateurs (est_admin()).
-- =========================================================

-- =========================================================
-- 29. Appli (migration « otp_essais ») : connexion par code à 6 chiffres (fonction lien-connexion v4, champ « code »),
--     5 essais faux au plus par compte et par quart d'heure (site_comptes.otp_essais, otp_essai_le).
--     Le modèle d'e-mail « Magic Link » de Supabase doit contenir {{ .Token }} pour afficher le code.
-- =========================================================

-- =========================================================
-- 30. Offres par e-mail (migrations « offres_campagnes », « offres_destinataires_liste », « offre_publique_brouillon »)
--     site_offres (titre, intro, groupes, produits, validité, adresse du site) ; site_offres_envois (suivi : envoyé, erreur, clic) ;
--     site_comptes.offres_refusees (désinscription). offre_publique(id, groupe) : page de l'offre, prix du groupe ciblé ;
--     offre_clic ; admin_destinataires_offre ; offre_destinataires (clé de service seulement).
--     Fonction Edge envoyer-offre : apercu | test | preparer | envoyer (par lots de 25) | desinscrire (lien signé HMAC).
--     Secrets à ajouter : GMAIL_USER, GMAIL_APP_PASSWORD (mot de passe d'application Google), GMAIL_NOM (facultatif).
-- =========================================================

-- =========================================================
-- 31. Commandes web (migration « site_commandes »)
--     site_commandes : n° W + année + compteur, client, panier, date et créneau de livraison, hayon, lignes (prix recalculés), total HT, statut
--     (nouvelle → en_cours → saisie_erp → livree | annulee), exporte_le, notifie_le. Lecture / mise à jour : administrateurs.
--     passer_commande(...) : client connecté ; prix relus dans lea_prix (groupe du client), palette = colis × 0,95, Truck = palette × 0,95,
--     CIF = site_cif ; franco du groupe vérifié (sauf Truck Pal et CIF). mes_commandes() : historique du client.
--     Fonction Edge notifier-commande : e-mail à l'équipe (site_reglages.commandes_notification.emails) et confirmation au client (Gmail).
-- =========================================================

-- =========================================================
-- 32. Prix colis et palette saisis dans l'admin (migrations « site_prix_colis_palette », « prix_effectifs_partout »)
--     site_prix (categorie | '*', reference, prix_colis, prix_palette) : administrateurs seulement.
--     prix_effectif(ref, groupe) : colis = saisi (groupe, puis '*') sinon lea_prix ; palette = saisie sinon colis − remise
--     (site_reglages.remise_palette.pct, 5 par défaut). grille_groupe(groupe) alimente mon_compte (prix, prix_palette, remise_palette) ;
--     passer_commande, offre_publique et prix_groupe_refs (offres e-mail) utilisent les mêmes prix. Truck Pal = palette × 0,95.
-- =========================================================

-- =========================================================
-- 33. Suivi quotidien des grilles tarifaires (appliqué : migration surveillance_grilles_tarifaires)
-- =========================================================
-- L'ERP réécrit lea_prix chaque matin (lea_sync_log 'tarifs_prix', vers 06:19 Paris) ;
-- le site lit ces prix en direct (grille_groupe, prix_effectif).
-- Chaque matin à 07:13 Paris (pg_cron 'surveiller-grilles', '13 6 * * *' UTC),
-- surveiller_grilles() compare lea_prix avec la photo de la veille :
--   site_prix_erp_veille   : photo (categorie, reference, pv_ht) remplacée à chaque passage ;
--   site_prix_changements  : jour, categorie, reference, ancien, nouveau,
--                            type hausse | baisse | nouveau | retire,
--                            prix_saisi = prix colis saisi dans site_prix qui masque le changement.
--   Purge au-delà de 180 jours. RLS : lecture par les administrateurs.
-- admin_suivi_grilles(p_jours default 30) (administrateur) : derniere_synchro, dernier_controle
-- (fin de la dernière exécution réussie de la tâche), changements avec désignation.
-- Affichage : Admin › Contrôle des prix › « Grilles tarifaires : suivi quotidien ».
-- select cron.schedule('surveiller-grilles', '13 6 * * *', $$select public.surveiller_grilles()$$);

-- =========================================================
-- 34. Fichiers clients stockés (appliqué : migration stockage_fichiers_clients)
-- =========================================================
-- Compartiment Storage privé 'fichiers-clients' (20 Mo max, Excel / CSV) :
-- lecture, dépôt et suppression réservés à est_admin() ; aucun accès anonyme ni client.
-- Fichiers nommés AAAA-MM-JJ_HHMM_<nom>. Admin › Comptes clients :
-- « Déposer et importer un fichier clients » (stocke puis importe via admin_importer_comptes),
-- liste avec Télécharger / Importer / Supprimer.
-- site_fichiers_clients_imports (chemin, importe_le, par, rapport) : journal des imports (administrateurs).

-- =========================================================
-- 35. Collections en pré-engagement (migration « preengagement_collections »)
--   site_preengagements : collections (titre, accroche, couleur, date_limite, livraison, objectif_colis,
--                         groupes [vide = tous], lignes [{ref, prix pièce HT facultatif, min colis}], statut brouillon/ouvert/clos)
--   site_engagements    : un engagement par client et par collection (lignes, total_colis, total_ht, commentaire)
--   RLS : administrateurs seulement (est_admin()) ; les clients passent par les fonctions :
--   preengagements_client()                         -> collections ouvertes du groupe du client, avec ses prix et son engagement
--   engager_preengagement(p_id, p_lignes, p_comm)   -> crée / modifie / retire (lignes vides) l'engagement ; minimum et date contrôlés
--   preeng_prix_ligne(ligne, groupe)                 -> interne : prix spécial, sinon prix colis du groupe (prix_effectif)
-- =========================================================

-- =========================================================
-- 36. Offres du moment (migration « offres_du_moment »)
--   site_promos : titre, etiquette (Soldes, Promo, Déstockage…), accroche, couleur, date_debut, date_fin,
--                 groupes [vide = tous], lignes [{ref, remise %, prix pièce HT colis}], statut brouillon/active/close (RLS admin)
--   prix_normal(ref, groupe)   : ancien calcul de prix_effectif (site_prix, sinon lea_prix ; palette − remise)
--   prix_effectif(ref, groupe) : prix normal, ou prix promo pendant la période (utilisé par passer_commande, mon_compte, offres…)
--   promos_client()            : offres actives du groupe du client, avec prix avant / après (prix barré)
--   preeng_prix_ligne          : se base sur prix_normal (une promo en cours ne change pas le pré-engagement)
--   preengagements_client()    : renvoie aussi nb_clients (clients déjà engagés)
-- =========================================================

-- =========================================================
-- 37. Page d'accueil pilotée depuis l'admin (onglet « Page d'accueil »)
--   site_reglages cle « accueil » : { sections: [{id, actif, titre, debut, fin}], discount, nouveautes, collections, tiktok, marques }
--   accueil_site() : lecture pour les clients connectés (authenticated). Images importées : compartiment public site-fob, dossier accueil/.
-- =========================================================

-- =========================================================
-- 38. Anti-aspiration (migration « anti_aspiration_plafonds »)
--   site_appels_api : compteur d'appels par compte, fonction et jour (lecture admin seulement)
--   compter_appel(fonction, max) : interne ; au-delà du plafond → erreur « Trop de requêtes » jusqu'au lendemain (admins exemptés)
--   catalogue_site()     → 80 appels / jour / compte (puis catalogue_site_brut, interne)
--   historique_client()  → 150 appels / jour / compte (puis historique_client_brut, interne)
--   Repérer un aspirateur : select * from site_appels_api where bloque_le is not null order by jour desc;
-- =========================================================
