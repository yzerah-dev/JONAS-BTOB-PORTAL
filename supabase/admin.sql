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
         s.identifiant, coalesce(s.email, u.email), coalesce(u.last_sign_in_at, s.derniere_connexion),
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
