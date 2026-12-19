// Lien de connexion pour un client qui saisit son numéro client ou son identifiant (pas son e-mail).
// Retrouve l'e-mail du compte (site_comptes) côté serveur, envoie le lien magique Supabase à cette adresse
// et ne renvoie au navigateur qu'une version masquée de l'adresse (k•••@g•••.fr) : l'e-mail n'est jamais exposé.
import { createClient } from "https://esm.sh/@supabase/supabase-js@2.45.4";

const CORS = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, apikey, content-type, x-client-info",
  "Access-Control-Allow-Methods": "POST, OPTIONS",
};
const json = (corps: unknown, status = 200) => new Response(JSON.stringify(corps), { status, headers: { ...CORS, "Content-Type": "application/json" } });

function masquer(email: string) {
  const [u, d = ""] = email.split("@");
  const [dom, ...ext] = d.split(".");
  return `${u.slice(0, 1)}•••@${dom.slice(0, 1)}•••${ext.length ? "." + ext.join(".") : ""}`;
}

Deno.serve(async (req) => {
  if (req.method === "OPTIONS") return new Response("ok", { headers: CORS });
  if (req.method !== "POST") return json({ erreur: "Méthode non autorisée" }, 405);
  let login = "", retour = "";
  try { const b = await req.json(); login = String(b.login ?? "").trim(); retour = String(b.retour ?? ""); } catch { return json({ erreur: "Requête invalide" }, 400); }
  if (!login || login.length > 120) return json({ erreur: "Identifiant manquant" }, 400);
  if (!/^https:\/\/[^\s]+$/.test(retour) && !/^http:\/\/localhost(:\d+)?\//.test(retour)) retour = "";

  const url = Deno.env.get("SUPABASE_URL")!;
  const admin = createClient(url, Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!, { auth: { persistSession: false } });
  // N° client puis identifiant, sans tenir compte des majuscules (les jokers % et _ sont neutralisés)
  const motif = login.replace(/[\\%_]/g, (c) => "\\" + c);
  let compte: { num_client: string; email: string | null } | undefined;
  for (const col of ["num_client", "identifiant"]) {
    const { data, error } = await admin.from("site_comptes").select("num_client, email").ilike(col, motif).limit(1);
    if (error) return json({ erreur: "Service indisponible" }, 500);
    compte = (data || []).find((c) => c.email && /@/.test(c.email));
    if (compte) break;
  }
  if (!compte) return json({ trouve: false });

  // Le compte client est-il bloqué dans l'ERP ?
  const { data: k } = await admin.from("lea_clients").select("bloque").eq("num_client", compte.num_client).maybeSingle();
  if (k?.bloque) return json({ trouve: true, bloque: true });

  // E-mail partagé par plusieurs magasins : c'est ce compte-ci qui s'ouvrira (mon_compte prend la dernière demande)
  await admin.from("site_comptes").update({ derniere_demande: new Date().toISOString() }).eq("num_client", compte.num_client);

  const email = String(compte.email).trim().toLowerCase();
  const anon = createClient(url, Deno.env.get("SUPABASE_ANON_KEY")!, { auth: { persistSession: false, flowType: "implicit" } });
  const { error: e2 } = await anon.auth.signInWithOtp({ email, options: { shouldCreateUser: true, ...(retour ? { emailRedirectTo: retour } : {}) } });
  if (e2) return json({ erreur: /rate|seconds/i.test(e2.message) ? "Trop de demandes : réessayez dans une minute." : "Envoi impossible pour le moment." }, 429);
  return json({ trouve: true, masque: masquer(email) });
});
