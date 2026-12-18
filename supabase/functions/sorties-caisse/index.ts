// API « sorties de caisse » : l'éditeur de caisse d'un client envoie ses ventes à Jonas.
//
//   POST https://rozamuriipitypwykvxv.supabase.co/functions/v1/sorties-caisse
//   En-tête : x-api-key: <clé du client>      (fournie par Jonas, une par client)
//   Corps JSON : { "ventes": [ { "date": "2026-12-18", "ean": "3303210007683", "quantite": 4, "montant_ttc": 3.96 }, … ] }
//   ou CSV (Content-Type: text/csv) : date;ean;quantite;montant_ttc
//
// Déploiement : supabase functions deploy sorties-caisse --no-verify-jwt
// La clé du client est vérifiée par son empreinte SHA-256 (site_comptes.api_cle_sha256).
import { createClient } from "jsr:@supabase/supabase-js@2";

const sb = createClient(Deno.env.get("SUPABASE_URL")!, Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!);

async function sha256(t: string) {
  const h = await crypto.subtle.digest("SHA-256", new TextEncoder().encode(t));
  return [...new Uint8Array(h)].map((b) => b.toString(16).padStart(2, "0")).join("");
}
function dateIso(v: string) {
  const t = String(v ?? "").trim();
  let m = /^(\d{4})-(\d{2})-(\d{2})/.exec(t);
  if (m) return `${m[1]}-${m[2]}-${m[3]}`;
  m = /^(\d{1,2})[\/.-](\d{1,2})[\/.-](\d{2,4})/.exec(t);
  if (m) return `${m[3].length === 2 ? "20" + m[3] : m[3]}-${m[2].padStart(2, "0")}-${m[1].padStart(2, "0")}`;
  return new Date().toISOString().slice(0, 10);
}
const nombre = (v: unknown) => { const x = parseFloat(String(v ?? "").replace(/\s/g, "").replace(",", ".")); return Number.isFinite(x) ? x : null; };

Deno.serve(async (req) => {
  if (req.method !== "POST") return new Response("POST attendu", { status: 405 });
  const cle = req.headers.get("x-api-key") || "";
  if (cle.length < 20) return new Response("Clé manquante", { status: 401 });
  const { data: compte } = await sb.from("site_comptes").select("num_client").eq("api_cle_sha256", await sha256(cle)).maybeSingle();
  if (!compte) return new Response("Clé inconnue", { status: 401 });

  let ventes: Record<string, unknown>[] = [];
  const type = req.headers.get("content-type") || "";
  if (type.includes("json")) ventes = (await req.json()).ventes || [];
  else {
    const lignes = (await req.text()).split(/\r?\n/).filter(Boolean).map((l) => l.split(/[;\t,]/));
    const debut = /date|ean|code|quant/i.test(lignes[0]?.join(" ") || "") ? 1 : 0;
    ventes = lignes.slice(debut).map(([date, ean, quantite, montant_ttc]) => ({ date, ean, quantite, montant_ttc }));
  }
  const rows = ventes.map((v) => ({
    num_client: compte.num_client, jour: dateIso(String(v.date ?? "")),
    code: String(v.ean ?? v.reference ?? v.code ?? "").trim(), quantite: nombre(v.quantite),
    montant_ttc: nombre(v.montant_ttc), source: "api",
  })).filter((r) => r.code && r.quantite);
  if (!rows.length) return Response.json({ recues: 0 });
  const { error } = await sb.from("site_sorties_caisse").insert(rows);
  if (error) return new Response(error.message, { status: 500 });
  return Response.json({ recues: rows.length });
});
