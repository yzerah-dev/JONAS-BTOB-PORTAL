-- Groupes clients du site (classement, présentation des produits) — indépendants des catégories TCI (prix).
-- Code hiérarchique : GSA.SUPER.INT, GSA.HYPER.FRA, GSA.CENTRALE.INT, DISC.SOFT.MAG.INT, DISC.HARD.CENTRALE.FRA, BOOOM…
-- Un client non classé à la main reçoit un groupe partiel déduit de sa catégorie TCI (1MGSA → GSA, 2CGSA → GSA.CENTRALE…).

create table if not exists public.site_groupes_clients (
  num_client text primary key,
  groupe text not null check (groupe ~ '^(GSA(\.(SUPER|HYPER|CENTRALE)(\.(INT|FRA))?)?|DISC(\.(SOFT|HARD)(\.(MAG|CENTRALE)(\.(INT|FRA))?)?)?|BOOOM)$'),
  maj timestamptz not null default now(),
  par text
);
alter table public.site_groupes_clients enable row level security;
drop policy if exists site_groupes_clients_admin on public.site_groupes_clients;
create policy site_groupes_clients_admin on public.site_groupes_clients for all using (public.est_admin()) with check (public.est_admin());

create or replace function public.groupe_de_categorie(p_categorie text) returns text language sql immutable as $$
  select case upper(coalesce(p_categorie, ''))
    when '1MGSA' then 'GSA' when '2CGSA' then 'GSA.CENTRALE'
    when 'AUCHA' then 'GSA' when 'AUCHR' then 'GSA'
    when '5MDST' then 'DISC' when '6CDST' then 'DISC'
    when '4BOOM' then 'BOOOM' when 'BOM25' then 'BOOOM'
    else null end
$$;

create or replace function public.groupe_client(p_num_client text) returns text language sql stable security definer set search_path to 'public' as $$
  select coalesce((select g.groupe from public.site_groupes_clients g where g.num_client = p_num_client),
                  (select public.groupe_de_categorie(k.categorie) from public.lea_clients k where k.num_client = p_num_client))
$$;

-- Classer un ou plusieurs clients (p_groupe null ou '' = revenir au groupe déduit de TCI)
create or replace function public.admin_groupe_clients(p_nums text[], p_groupe text) returns integer
language plpgsql security definer set search_path to 'public' as $$
declare n integer;
begin
  if not public.est_admin() then raise exception 'acces refuse'; end if;
  if coalesce(p_groupe, '') = '' then
    delete from public.site_groupes_clients where num_client = any(p_nums);
  else
    insert into public.site_groupes_clients (num_client, groupe, maj, par)
      select x, p_groupe, now(), auth.jwt() ->> 'email' from unnest(p_nums) x
      on conflict (num_client) do update set groupe = excluded.groupe, maj = now(), par = excluded.par;
  end if;
  get diagnostics n = row_count; return n;
end $$;

-- admin_clients() renvoie aussi : groupe (manuel sinon déduit de TCI) et groupe_manuel (booléen) — jointure
--   left join public.site_groupes_clients g on g.num_client = k.num_client
-- mon_compte() renvoie aussi : 'groupe', public.groupe_client(v.num_client)
-- (versions complètes appliquées en base par migration « groupes_clients_admin_clients_mon_compte »)
