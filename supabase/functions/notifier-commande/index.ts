// Après une commande web : e-mail à l'équipe Jonas (site_reglages.commandes_notification) et confirmation au client.
// Appelée par le site avec la session du client ; n'envoie qu'une fois par commande (notifie_le).
// Secrets : GMAIL_USER, GMAIL_APP_PASSWORD (mêmes que les offres), GMAIL_NOM (facultatif).
import { createClient } from "jsr:@supabase/supabase-js@2";
import { SMTPClient } from "https://deno.land/x/denomailer@1.6.0/mod.ts";

const URL_SB = Deno.env.get("SUPABASE_URL")!;
const service = createClient(URL_SB, Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!, { auth: { persistSession: false } });
const CORS = { "Access-Control-Allow-Origin": "*", "Access-Control-Allow-Headers": "content-type, authorization, apikey, x-client-info", "Access-Control-Allow-Methods": "POST, OPTIONS" };
const rep = (c: unknown, s = 200) => new Response(JSON.stringify(c), { status: s, headers: { ...CORS, "Content-Type": "application/json" } });
const esc = (s: unknown) => String(s ?? "").replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]!));
const euro = (n: number) => (+n).toLocaleString("fr-FR", { minimumFractionDigits: 2, maximumFractionDigits: 2 }) + " €";
const jour = (d: string) => new Date(d + "T12:00:00").toLocaleDateString("fr-FR", { weekday: "long", day: "numeric", month: "long" });
const unite: Record<string, string> = { colis: "colis", palette: "pal", truck: "pal Truck", cif: "pal CIF", camion: "camion" };

function corps(c: any, pourClient: boolean) {
  const F = "Arial,Helvetica,sans-serif";
  const lignes = (c.lignes || []).map((x: any) => `<tr><td style="padding:6px 8px;border-bottom:1px solid #eee;font:12px ${F}">${esc(x.ref)}</td><td style="padding:6px 8px;border-bottom:1px solid #eee;font:12px ${F}">${esc(x.designation)}</td><td style="padding:6px 8px;border-bottom:1px solid #eee;font:12px ${F};white-space:nowrap">${x.qte} ${unite[x.type] || x.type}${x.pieces ? ` · ${x.pieces} pcs` : ""}</td><td align="right" style="padding:6px 8px;border-bottom:1px solid #eee;font:12px ${F};white-space:nowrap">${x.total_ht != null ? euro(x.total_ht) : "à confirmer"}</td></tr>`).join("");
  const livraison = c.date_livraison ? `${jour(c.date_livraison)}${c.heure_min ? `, entre ${c.heure_min} et ${c.heure_max}` : ""}` : "date à confirmer par votre commercial";
  return `<!doctype html><html lang="fr"><body style="margin:0;background:#f4f4f2"><table width="100%" cellpadding="0" cellspacing="0" bgcolor="#f4f4f2"><tr><td align="center" style="padding:20px 10px">
  <table width="600" cellpadding="0" cellspacing="0" style="width:100%;max-width:600px;background:#ffffff">
  <tr><td bgcolor="#D50F25" style="background-color:#D50F25;padding:18px 20px;font:900 20px ${F};color:#ffffff">${pourClient ? "Merci, votre commande est bien reçue" : `Nouvelle commande web ${esc(c.numero)}`}</td></tr>
  <tr><td style="padding:18px 20px;font:14px/1.6 ${F};color:#141414">
    ${pourClient ? `Bonjour${c.societe ? " " + esc(c.societe) : ""},<br>Votre commande <b>${esc(c.numero)}</b> est enregistrée. Votre commercial Jonas la confirme et la prépare.` : `<b>${esc(c.societe || "")}</b> (client ${esc(c.num_client)}, groupe ${esc(c.categorie || "")}) · ${esc(c.email || "")}`}<br>
    <b>${esc(c.libelle || "")}</b> · livraison : ${esc(livraison)}${c.hayon != null ? ` · hayon : ${c.hayon ? "oui" : "non"}` : ""}
    ${c.commentaire ? `<br>Commentaire : ${esc(c.commentaire)}` : ""}</td></tr>
  <tr><td style="padding:0 12px"><table width="100%" cellpadding="0" cellspacing="0">${lignes}
    <tr><td colspan="3" style="padding:10px 8px;font:900 14px ${F}">Total HT</td><td align="right" style="padding:10px 8px;font:900 14px ${F};color:#D50F25;white-space:nowrap">${euro(c.total_ht)}</td></tr></table></td></tr>
  <tr><td style="padding:14px 20px 20px;font:11px/1.6 ${F};color:#6E6E73">Prix en euros HT selon vos conditions, sous réserve de disponibilité. JONAS International · leader du discount depuis 1980.</td></tr>
  </table></td></tr></table></body></html>`;
}

Deno.serve(async (req) => {
  if (req.method === "OPTIONS") return new Response(null, { headers: CORS });
  let b: any; try { b = await req.json(); } catch { return rep({ ok: false }, 400); }
  if (!/^[0-9a-f-]{36}$/i.test(String(b?.id || ""))) return rep({ ok: false, message: "Commande inconnue" }, 400);
  // Le client connecté ne peut faire notifier que SA commande
  const u = createClient(URL_SB, Deno.env.get("SUPABASE_ANON_KEY")!, { global: { headers: { Authorization: req.headers.get("authorization") || "" } } });
  const { data: num } = await u.rpc("num_client_session");
  const { data: c } = await service.from("site_commandes").select("*").eq("id", b.id).maybeSingle();
  if (!c || !num || c.num_client !== num) return rep({ ok: false, message: "Commande inconnue" }, 404);
  if (c.notifie_le) return rep({ ok: true, deja: true });
  const user = Deno.env.get("GMAIL_USER"), pass = Deno.env.get("GMAIL_APP_PASSWORD");
  if (!user || !pass) return rep({ ok: false, message: "Envoi non configuré" });
  const { data: r } = await service.from("site_reglages").select("valeur").eq("cle", "commandes_notification").maybeSingle();
  const equipe: string[] = (r?.valeur?.emails || []).filter((x: string) => /^[^\s@]+@[^\s@]+\.[a-z]{2,}$/i.test(x));
  const smtp = new SMTPClient({ connection: { hostname: "smtp.gmail.com", port: 465, tls: true, auth: { username: user, password: pass } } });
  const de = `${Deno.env.get("GMAIL_NOM") || "Jonas International"} <${user}>`;
  let envoyes = 0;
  try {
    if (equipe.length) { await smtp.send({ from: de, to: equipe, replyTo: c.email || undefined, subject: `Commande web ${c.numero} · ${c.societe || c.num_client} · ${euro(c.total_ht)} HT`, content: `Commande ${c.numero}`, html: corps(c, false) }); envoyes++; }
    if (c.email) { await smtp.send({ from: de, to: c.email, subject: `Votre commande Jonas ${c.numero} est bien reçue`, content: `Commande ${c.numero} enregistrée.`, html: corps(c, true) }); envoyes++; }
  } catch (e) { await smtp.close().catch(() => {}); return rep({ ok: false, message: (e as Error).message }, 502); }
  await smtp.close().catch(() => {});
  await service.from("site_commandes").update({ notifie_le: new Date().toISOString() }).eq("id", c.id);
  return rep({ ok: true, envoyes });
});
