// Chaque nuit (pg_cron) : récupère les ventes de toutes les caisses connectées et validées.
import { createClient } from "jsr:@supabase/supabase-js@2";
import { CONNECTEURS } from "../_partage/connecteurs.ts";

const sb = createClient(Deno.env.get("SUPABASE_URL")!, Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!);

Deno.serve(async (req) => {
  const { data: jeton } = await sb.rpc("caisse_jeton");
  if (!jeton || req.headers.get("x-jeton") !== jeton) return new Response("Refusé", { status: 401 });
  const { data: connexions, error } = await sb.rpc("caisse_a_recuperer");
  if (error) return new Response(error.message, { status: 500 });
  const bilan: Record<string, unknown>[] = [];
  for (const c of connexions || []) {
    const connecteur = CONNECTEURS[c.logiciel];
    if (!connecteur) continue;
    // Depuis la dernière récupération (moins 1 jour de marge), ou 56 jours la première fois
    const depuis = c.derniere_recuperation ? new Date(new Date(c.derniere_recuperation).getTime() - 864e5) : new Date(Date.now() - 56 * 864e5);
    depuis.setUTCHours(0, 0, 0, 0);
    try {
      const ventes = await connecteur.ventes(c.cle, c.boutique, depuis);
      const jours = [...new Set(ventes.map((v) => v.jour))];
      // On remplace les jours récupérés (pas de doublons si on récupère deux fois le même jour)
      if (jours.length) await sb.from("site_sorties_caisse").delete().eq("num_client", c.num_client).eq("source", "api-" + c.logiciel).in("jour", jours);
      const rows = ventes.map((v) => ({ num_client: c.num_client, jour: v.jour, code: v.code, quantite: v.quantite, montant_ttc: v.montant_ttc, source: "api-" + c.logiciel }));
      for (let i = 0; i < rows.length; i += 1000) { const { error: e } = await sb.from("site_sorties_caisse").insert(rows.slice(i, i + 1000)); if (e) throw e; }
      await sb.from("site_connexions_caisse").update({ derniere_recuperation: new Date().toISOString(), derniere_erreur: null }).eq("id", c.id);
      bilan.push({ client: c.num_client, logiciel: c.logiciel, ventes: rows.length });
    } catch (e) {
      await sb.from("site_connexions_caisse").update({ statut: "erreur", derniere_erreur: String((e as Error).message).slice(0, 500) }).eq("id", c.id);
      bilan.push({ client: c.num_client, logiciel: c.logiciel, erreur: String((e as Error).message).slice(0, 200) });
    }
  }
  return Response.json({ connexions: bilan.length, bilan });
});
