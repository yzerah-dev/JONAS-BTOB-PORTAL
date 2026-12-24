-- Durcissement (24/12/2026) : fonctions SECURITY DEFINER plus appelables sans connexion.
-- Fonctions du bot WhatsApp (accès par téléphone) : serveur uniquement (service_role).
-- Fonctions d'admin, triggers, capacite_envoi : retirées au rôle anon (elles vérifient déjà est_admin()).
do $$
declare f text;
begin
  foreach f in array array['lea_prix_client_compte(text,text[],text)','lea_droits_base(text)','lea_noter_magasins(text,text[],text)'] loop
    execute format('revoke execute on function public.%s from public, anon, authenticated', f);
    execute format('grant execute on function public.%s to service_role', f);
  end loop;
  foreach f in array array['admin_archiver_client(text,text)','admin_besoins()','admin_caisse_statut(bigint,text)','admin_caisses()','admin_grilles()','admin_maj_compte(text,numeric,text,text)','admin_referencement(text)','admin_sorties_caisse(text)','capacite_envoi(uuid)','bronze_vers_silver()','creer_profil_si_autorise()','log_status_change()'] loop
    execute format('revoke execute on function public.%s from public, anon', f);
    execute format('grant execute on function public.%s to authenticated, service_role', f);
  end loop;
  alter function public.groupe_de_categorie(text) set search_path = public;
end $$;
revoke execute on function public.admin_groupe_clients(text[], text) from anon, public;
