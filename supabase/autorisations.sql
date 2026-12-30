-- Autorisations d'affichage des produits (écran admin « Autorisations d'affichage »)
-- Règles : globales ('*') ou par groupe client (GSA, DISC.HARD, BOOOM…), sur rayon / sous-famille / marque / produit.
-- L'admin calcule les références masquées par portée (site_autorisations_refs) ; catalogue_site_brut les retire du catalogue.
create table if not exists public.site_autorisations (
  portee text not null check (portee = '*' or portee ~ '^[A-Z]+(\.[A-Z]+)*$'),
  type text not null check (type in ('rayon','famille','marque','produit')),
  valeur text not null,
  etat text not null check (etat in ('visible','masque')),
  maj timestamptz not null default now(),
  par text,
  primary key (portee, type, valeur)
);
alter table public.site_autorisations enable row level security;
create policy autorisations_admin on public.site_autorisations for all to authenticated using (public.est_admin()) with check (public.est_admin());

create table if not exists public.site_autorisations_refs (
  portee text primary key,
  refs text[] not null default '{}',
  maj timestamptz not null default now()
);
alter table public.site_autorisations_refs enable row level security;
create policy autorisations_refs_admin on public.site_autorisations_refs for all to authenticated using (public.est_admin()) with check (public.est_admin());

-- Règles qui concernent le client connecté (global + son groupe et ses parents)
create or replace function public.autorisations_site() returns json
language sql stable security definer set search_path = public as $$
  with g as (select public.groupe_client(public.num_client_session()) groupe)
  select coalesce(json_agg(json_build_object('portee', a.portee, 'type', a.type, 'valeur', a.valeur, 'etat', a.etat)), '[]'::json)
  from public.site_autorisations a, g
  where public.site_acces_catalogue()
    and (a.portee = '*' or (g.groupe is not null and (g.groupe = a.portee or g.groupe like a.portee || '.%')));
$$;
revoke execute on function public.autorisations_site() from public, anon;
grant execute on function public.autorisations_site() to authenticated;

-- Publication des références masquées par portée (admin) : remplace tout le jeu
create or replace function public.admin_publier_autorisations(p_sets jsonb, p_sig text) returns json
language plpgsql security definer set search_path = public as $$
begin
  if not public.est_admin() then raise exception 'réservé aux administrateurs'; end if;
  update public.site_autorisations_refs set refs = '{}', maj = now() where not (p_sets ? portee);
  insert into public.site_autorisations_refs (portee, refs, maj)
    select k, coalesce(array(select jsonb_array_elements_text(p_sets -> k)), '{}'), now() from jsonb_object_keys(p_sets) k
    on conflict (portee) do update set refs = excluded.refs, maj = now();
  insert into public.site_reglages (cle, valeur, maj) values ('autorisations_calcul', jsonb_build_object('sig', p_sig, 'maj', now()), now())
    on conflict (cle) do update set valeur = excluded.valeur, maj = now();
  return json_build_object('portees', (select count(*) from public.site_autorisations_refs where cardinality(refs) > 0));
end $$;
revoke execute on function public.admin_publier_autorisations(jsonb, text) from public, anon;
grant execute on function public.admin_publier_autorisations(jsonb, text) to authenticated;

-- Références masquées pour le client connecté (rien pour un administrateur)
create or replace function public.refs_masquees_session() returns text[]
language sql stable security definer set search_path = public as $$
  select case when public.est_admin() then '{}'::text[] else coalesce(
    (select r.refs from public.site_autorisations_refs r where r.portee = public.groupe_client(public.num_client_session())),
    (select r.refs from public.site_autorisations_refs r where r.portee = '*'), '{}') end;
$$;
revoke execute on function public.refs_masquees_session() from public, anon, authenticated;
-- catalogue_site_brut : v_masques text[] := public.refs_masquees_session(); … from fusion where ref <> all(v_masques) (migration autorisations_catalogue, appliquée).
