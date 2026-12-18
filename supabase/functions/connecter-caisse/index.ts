// Le client colle la clé API de son logiciel de caisse dans le site → la clé est vérifiée,
// chiffrée dans Supabase Vault, et la connexion attend la validation de Jonas (espace administrateur).
import { createClient } from "jsr:@supabase/supabase-js@2";
import { CONNECTEURS, LOGICIELS } from "../_partage/connecteurs.ts";

const sb = createClient(Deno.env.get("SUPABASE_URL")!, Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!);
const CORS = { "Access-Control-Allow-Origin": "*", "Access-Control-Allow-Headers": "content-type, authorization, apikey, x-client-info", "Access-Control-Allow-Methods": "POST, OPTIONS" };
const rep = (corps: unknown, status = 200) => new Response(JSON.stringify(corps), { status, headers: { ...CORS, "Content-Type": "application/json" } });

Deno.serve(async (req) => {
  if (req.method === "OPTIONS") return new Response(null, { headers: CORS });
  if (req.method !== "POST") return rep({ ok: false, message: "POST attendu" }, 405);
  let b: { num_client?: string; logiciel?: string; boutique?: string; cle?: string };
  try { b = await req.json(); } catch { return rep({ ok: false, message: "Requête illisible" }, 400); }
  const num = String(b.num_client || "").trim().slice(0, 40), logiciel = String(b.logiciel || "").toLowerCase(), cle = String(b.cle || "").trim();
  if (!num || !LOGICIELS.includes(logiciel) || cle.length < 8 || cle.length > 4000) return rep({ ok: false, message: "Logiciel ou clé invalide" }, 400);
  const connecteur = CONNECTEURS[logiciel];
  if (connecteur) {
    try { await connecteur.verifier(cle, b.boutique || null); }
    catch (e) {
      console.error("verification", logiciel, String((e as Error).message).slice(0, 300));
      return rep({ ok: false, message: `${connecteur.nom} refuse cette clé. Vérifiez que vous avez copié la clé complète (jeton d'accès de production), puis réessayez.` }, 400);
    }
  }
  const statut = connecteur ? "a_valider" : "connecteur_a_faire";
  const { error } = await sb.rpc("caisse_enregistrer", { p_num_client: num, p_logiciel: logiciel, p_boutique: b.boutique || "", p_cle: cle, p_statut: statut });
  if (error) return rep({ ok: false, message: "Enregistrement impossible" }, 500);
  return rep({ ok: true, statut, message: connecteur
    ? `Clé ${connecteur.nom} vérifiée ✓. Jonas valide la connexion, puis vos ventes arrivent chaque nuit.`
    : "Clé enregistrée en sécurité. Jonas branche votre logiciel de caisse et vous prévient dès que vos ventes arrivent." });
});
