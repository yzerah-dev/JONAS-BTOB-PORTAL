-- =========================================================
-- Jonas International — Réglages de présentation du site (back-office)
-- Projet Supabase « JONAS BUSINESS ».
-- PROPOSITION : NON APPLIQUÉE. À relire puis lancer (SQL Editor ou migration).
--
-- Écriture : administrateurs actifs de lea_admins (connexion Supabase Auth, e-mail).
-- Lecture : le site (clé publique) lit les réglages ; la visibilité par client
-- est appliquée côté site aujourd'hui, et devra l'être côté serveur quand la
-- connexion client existera (vue filtrée par catégorie / n° client).
-- =========================================================

-- Onglets de navigation (rayons de l'ERP + onglets créés à la main)
create table if not exists public.site_onglets (
  id          text primary key,             -- 'menage' (rayon ERP) ou 'o-special-noel-…'
  nom         text not null,
  rayon       text,                         -- id du rayon ERP, null pour un onglet manuel
  rang        integer not null default 0,   -- ordre dans le menu
  masque      boolean not null default false,
  maj_le      timestamptz not null default now()
);

-- Produits ajoutés à un onglet et ordre de présentation dans l'onglet
create table if not exists public.site_onglet_produits (
  onglet_id   text not null references public.site_onglets(id) on delete cascade,
  reference   text not null,
  rang        integer not null,             -- ordre dans l'onglet
  ajoute      boolean not null default false, -- true = ajouté à la main (sinon : simple tri d'un produit du rayon)
  primary key (onglet_id, reference)
);

-- Réglages par produit
create table if not exists public.site_produits (
  reference         text primary key,
  masque            boolean not null default false, -- ne pas présenter du tout
  forcer_rupture    boolean not null default false, -- présenter même en rupture
  restreint         boolean not null default false, -- réservé à certains clients
  categories        text[] not null default '{}',   -- catégories tarifaires (lea_prix.categorie)
  clients           text[] not null default '{}',   -- n° clients (lea_clients.num_client)
  maj_le            timestamptz not null default now(),
  maj_par           text
);

-- Groupes de produits (références et/ou familles entières) réservés à des clients
create table if not exists public.site_groupes (
  id          text primary key,
  nom         text not null,
  refs        text[] not null default '{}',
  familles    text[] not null default '{}',
  masque      boolean not null default false,
  restreint   boolean not null default true,
  categories  text[] not null default '{}',
  clients     text[] not null default '{}',
  maj_le      timestamptz not null default now()
);

-- Sécurité
alter table public.site_onglets enable row level security;
alter table public.site_onglet_produits enable row level security;
alter table public.site_produits enable row level security;
alter table public.site_groupes enable row level security;

-- Est-ce un administrateur du back-office ?
create or replace function public.site_est_admin() returns boolean
language sql stable security definer set search_path = public as $$
  select exists (
    select 1 from public.lea_admins a
    where a.actif and lower(a.email) = lower(coalesce(auth.jwt() ->> 'email', ''))
  );
$$;

-- Lecture : tout le monde (le site) ; écriture : administrateurs
do $$
declare t text;
begin
  foreach t in array array['site_onglets', 'site_onglet_produits', 'site_produits', 'site_groupes'] loop
    execute format('drop policy if exists %I on public.%I', t || '_lecture', t);
    execute format('create policy %I on public.%I for select using (true)', t || '_lecture', t);
    execute format('drop policy if exists %I on public.%I', t || '_ecriture', t);
    execute format('create policy %I on public.%I for all using (public.site_est_admin()) with check (public.site_est_admin())', t || '_ecriture', t);
  end loop;
end $$;
