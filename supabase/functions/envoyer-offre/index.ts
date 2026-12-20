// Campagnes d'offres par e-mail, envoyées depuis le Gmail / Google Workspace de Jonas (SMTP + mot de passe d'application).
// Secrets de la fonction : GMAIL_USER (adresse d'envoi), GMAIL_APP_PASSWORD (mot de passe d'application Google), GMAIL_NOM (facultatif).
// Actions : apercu | test | preparer | envoyer (administrateurs) ; desinscrire (lien de l'e-mail, signé).
// Chaque client reçoit les prix de SON groupe ; les liens « Ajouter au panier » ouvrent le site avec le produit prêt à commander.
import { createClient } from "jsr:@supabase/supabase-js@2";
import { SMTPClient } from "https://deno.land/x/denomailer@1.6.0/mod.ts";

const URL_SB = Deno.env.get("SUPABASE_URL")!;
const service = createClient(URL_SB, Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!, { auth: { persistSession: false } });
const CORS = { "Access-Control-Allow-Origin": "*", "Access-Control-Allow-Headers": "content-type, authorization, apikey, x-client-info", "Access-Control-Allow-Methods": "POST, OPTIONS" };
const rep = (c: unknown, s = 200) => new Response(JSON.stringify(c), { status: s, headers: { ...CORS, "Content-Type": "application/json" } });
const esc = (s: unknown) => String(s ?? "").replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]!));
const euro = (n: number) => n.toLocaleString("fr-FR", { minimumFractionDigits: 2, maximumFractionDigits: 2 }) + " €";

async function signature(texte: string) {
  const cle = await crypto.subtle.importKey("raw", new TextEncoder().encode(Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!), { name: "HMAC", hash: "SHA-256" }, false, ["sign"]);
  const s = await crypto.subtle.sign("HMAC", cle, new TextEncoder().encode(texte));
  return [...new Uint8Array(s)].slice(0, 16).map((b) => b.toString(16).padStart(2, "0")).join("");
}

type Ligne = { ref: string; type?: string; qte?: number; designation?: string; photo?: string; pieces?: number; pieces_palette?: number; pvc?: number };
type Offre = { id: string; titre: string; intro: string | null; categories: string[]; lignes: Ligne[]; valide_jusqu: string | null; site_url: string | null; mode?: string };

async function prixGroupe(categorie: string, refs: string[]) {
  const { data } = await service.from("lea_prix").select("reference, pv_ht").eq("categorie", categorie).in("reference", refs);
  return Object.fromEntries((data || []).map((x) => [x.reference, +x.pv_ht]));
}

// PVP conseillé TTC (catalogue du site), pour afficher la marge du magasin aux groupes GSA
async function pvpCatalogue(refs: string[]) {
  const { data } = await service.from("site_catalogue_articles").select("ref, donnees").in("ref", refs);
  return Object.fromEntries((data || []).map((x: any) => [x.ref, +x.donnees?.pvcTTC || 0]).filter((x) => x[1] > 0));
}
const estGsa = (g: string) => /GSA/i.test(g || "");
const TVA = 0.2;
const COEF_PALETTE = 0.95; // prix palette = prix colis × 0,95 (comme sur le site)
const qteL = (l: Ligne) => Math.max(1, +(l.qte || 1));
const piecesL = (l: Ligne) => l.type === "palette" ? qteL(l) * (l.pieces_palette || 0) : qteL(l) * (l.pieces || 1);
const puL = (l: Ligne, p?: number) => p == null ? null : l.type === "palette" ? Math.round(Math.round(p * 100) * COEF_PALETTE) / 100 : p;
const nb = (n: number) => n.toLocaleString("fr-FR");

// Bouton compatible avec toutes les messageries : la couleur est portée par la cellule (bgcolor) et le lien
const bouton = (href: string, texte: string, couleur: string, large = false) =>
  `<table cellpadding="0" cellspacing="0" border="0"${large ? ' width="100%"' : ""}><tr><td align="center" bgcolor="${couleur}" style="background-color:${couleur};border-radius:10px">` +
  `<a href="${esc(href)}" style="display:block;background-color:${couleur};border:1px solid ${couleur};border-radius:10px;color:#ffffff;font:800 15px Arial,sans-serif;text-decoration:none;padding:13px 20px;text-align:center">${texte}</a></td></tr></table>`;

async function courriel(o: Offre, d: { num_client: string; societe?: string; categorie: string }, prix: Record<string, number>, pvp: Record<string, number> = {}) {
  const gsa = estGsa(d.categorie);
  const panier = o.mode === "panier";
  const total = panier ? o.lignes.reduce((t, l) => { const u = puL(l, prix[l.ref]); return t + (u != null && piecesL(l) ? u * piecesL(l) : 0); }, 0) : 0;
  const site = (o.site_url || "").replace(/\/+$/, "");
  const abs = (u?: string) => !u ? "" : /^https?:\/\//.test(u) ? u : `${site}/${u.replace(/^\.?\//, "")}`;
  const lien = (q: string) => `${site}/#/offre/${o.id}?g=${encodeURIComponent(d.categorie)}&c=${encodeURIComponent(d.num_client)}${q}`;
  const k = await signature(`${o.id}|${d.num_client}`);
  const desinscription = `${site}/#/desinscription?o=${o.id}&c=${encodeURIComponent(d.num_client)}&k=${k}`;
  const validite = o.valide_jusqu ? new Date(o.valide_jusqu + "T12:00:00").toLocaleDateString("fr-FR", { day: "numeric", month: "long", year: "numeric" }) : "";
  const cartes = o.lignes.map((l) => {
    const p = prix[l.ref];
    const v = pvp[l.ref] || l.pvc || 0;
    const m = p && v ? ((v / (1 + TVA) - p) / (v / (1 + TVA))) * 100 : null;
    return `<td width="50%" valign="top" style="padding:8px">
      <table width="100%" cellpadding="0" cellspacing="0" bgcolor="#ffffff" style="border:1px solid #E5E7EB;border-radius:12px;background-color:#ffffff">
        <tr><td align="center" style="padding:12px"><img src="${esc(abs(l.photo))}" alt="${esc(l.designation)}" width="220" style="width:100%;max-width:220px;height:auto;border:0;display:block"></td></tr>
        <tr><td style="padding:0 14px 4px;font:700 15px Arial,sans-serif;color:#111">${esc(l.designation || l.ref)}</td></tr>
        <tr><td style="padding:0 14px 8px;font:12px Arial,sans-serif;color:#6B7682">Réf. ${esc(l.ref)}${l.pieces ? ` · colis de ${l.pieces} pcs` : ""}${!gsa && v ? ` · PVC conseillé ${euro(v)}` : ""}</td></tr>
        <tr><td style="padding:0 14px 10px;font:900 22px Arial,sans-serif;color:#111">${p ? `${euro(p)}<span style="font:600 12px Arial,sans-serif;color:#6B7682"> HT / pce</span>` : `<span style="font:700 14px Arial,sans-serif">Prix sur demande</span>`}</td></tr>
        ${gsa && v ? `<tr><td style="padding:0 14px 12px"><table width="100%" cellpadding="0" cellspacing="0" border="0"><tr>
          <td bgcolor="#F3F4F6" style="background-color:#F3F4F6;border-radius:8px 0 0 8px;padding:8px 10px;font:12px Arial,sans-serif;color:#374151">PVP conseillé<br><b style="font:800 15px Arial,sans-serif;color:#111">${euro(v)} TTC</b></td>
          ${m != null && m > 0 ? `<td bgcolor="#E7F6EC" style="background-color:#E7F6EC;border-radius:0 8px 8px 0;padding:8px 10px;font:12px Arial,sans-serif;color:#166534">Votre marge<br><b style="font:800 15px Arial,sans-serif;color:#166534">${m.toLocaleString("fr-FR", { maximumFractionDigits: 0 })} %</b></td>` : ""}
        </tr></table></td></tr>` : ""}
        ${panier ? `<tr><td style="padding:0 14px 14px"><table width="100%" cellpadding="0" cellspacing="0" border="0"><tr>
          <td style="border-top:1px solid #E5E7EB;padding:10px 0 0;font:13px Arial,sans-serif;color:#111">Quantité<br><b style="font:800 15px Arial,sans-serif">${qteL(l)} ${l.type === "palette" ? "pal" : "colis"}</b>${piecesL(l) ? ` <span style="color:#6B7682">· ${nb(piecesL(l))} pcs</span>` : ""}</td>
          <td align="right" style="border-top:1px solid #E5E7EB;padding:10px 0 0;font:13px Arial,sans-serif;color:#111">Sous-total<br><b style="font:800 15px Arial,sans-serif">${puL(l, p) != null && piecesL(l) ? euro(puL(l, p)! * piecesL(l)) + " HT" : "—"}</b></td>
        </tr></table></td></tr>` : `<tr><td style="padding:0 14px 14px">${bouton(lien(`&add=${encodeURIComponent(l.ref)}`), "Ajouter au panier", "#E3301F", true)}</td></tr>`}
      </table></td>`;
  });
  const rangees = []; for (let i = 0; i < cartes.length; i += 2) rangees.push(`<tr>${cartes[i]}${cartes[i + 1] || '<td width="50%"></td>'}</tr>`);
  const html = `<!doctype html><html lang="fr"><body style="margin:0;background-color:#F3F4F6">
  <table width="100%" cellpadding="0" cellspacing="0" bgcolor="#F3F4F6" style="background-color:#F3F4F6"><tr><td align="center" style="padding:20px 10px">
  <table width="600" cellpadding="0" cellspacing="0" style="max-width:600px;width:100%">
    <tr><td bgcolor="#ffffff" style="background-color:#ffffff;padding:18px 22px;border-radius:14px 14px 0 0;border-bottom:4px solid #E3301F"><img src="${esc(abs("images/logo/logo-jonas-noir.png"))}" alt="JONAS International" width="150" style="display:block;border:0"></td></tr>
    <tr><td bgcolor="#ffffff" style="background-color:#ffffff;padding:22px">
      <p style="margin:0 0 6px;font:800 12px Arial,sans-serif;letter-spacing:.12em;color:#E3301F">${panier ? "VOTRE PANIER PRÉPARÉ PAR JONAS" : "OFFRE RÉSERVÉE AUX CLIENTS JONAS"}</p>
      <h1 style="margin:0 0 10px;font:900 26px Arial,sans-serif;color:#111">${esc(o.titre)}</h1>
      ${d.societe ? `<p style="margin:0 0 8px;font:15px Arial,sans-serif;color:#111">Bonjour ${esc(d.societe)},</p>` : ""}
      ${o.intro ? `<p style="margin:0 0 12px;font:15px/1.5 Arial,sans-serif;color:#374151">${esc(o.intro).replace(/\n/g, "<br>")}</p>` : ""}
      ${validite ? `<p style="margin:0 0 14px;font:700 13px Arial,sans-serif;color:#111">⏳ Offre valable jusqu'au ${validite}</p>` : ""}
      ${panier ? `${total ? `<p style="margin:0 0 14px;font:15px Arial,sans-serif;color:#111">Total du panier : <b style="font:900 22px Arial,sans-serif">${euro(total)} HT</b></p>` : ""}
      <table cellpadding="0" cellspacing="0" border="0"><tr><td style="padding:0 8px 8px 0">${bouton(lien("&tout=1"), "Commander ce panier", "#E3301F")}</td><td style="padding:0 0 8px">${bouton(lien("&modifier=1"), "Modifier le panier", "#111111")}</td></tr></table>
      <p style="margin:4px 0 0;font:12px Arial,sans-serif;color:#6B7682">« Commander » met tout le panier dans votre espace client, prêt à valider. « Modifier » vous laisse ajuster les quantités avant.</p>`
      : bouton(lien("&tout=1"), "Tout ajouter au panier et commander", "#111111")}
    </td></tr>
    <tr><td bgcolor="#F3F4F6" style="background-color:#F3F4F6;padding:6px 0"><table width="100%" cellpadding="0" cellspacing="0">${rangees.join("")}</table></td></tr>
    <tr><td bgcolor="#ffffff" style="background-color:#ffffff;padding:18px 22px;border-radius:0 0 14px 14px;font:12px/1.5 Arial,sans-serif;color:#6B7682">
      Prix en euros hors taxes, selon vos conditions et dans la limite des stocks disponibles. Commande validée sur le site après connexion à votre espace client.<br>
      Jonas International — leader du discount depuis 1980.<br>
      <a href="${esc(desinscription)}" style="color:#6B7682">Ne plus recevoir les offres par e-mail</a>
    </td></tr>
  </table></td></tr></table></body></html>`;
  const texte = `${o.titre}\n\n${o.intro || ""}\n\n` + o.lignes.map((l) => `- ${l.designation || l.ref} (réf. ${l.ref})${panier ? ` × ${qteL(l)} ${l.type === "palette" ? "pal" : "colis"}` : ""} : ${prix[l.ref] ? euro(prix[l.ref]) + " HT / pce" : "prix sur demande"}${gsa && (pvp[l.ref] || l.pvc) ? ` · PVP ${euro(pvp[l.ref] || l.pvc!)} TTC` : ""} → ${lien(`&add=${encodeURIComponent(l.ref)}`)}`).join("\n")
    + (panier && total ? `\n\nTotal du panier : ${euro(total)} HT` : "") + `\n\nTout commander : ${lien("&tout=1")}${panier ? `\nModifier le panier : ${lien("&modifier=1")}` : ""}\n\nNe plus recevoir les offres : ${desinscription}`;
  return { html, texte };
}

function smtp() {
  const user = Deno.env.get("GMAIL_USER"), pass = Deno.env.get("GMAIL_APP_PASSWORD");
  if (!user || !pass) return null;
  return { user, client: new SMTPClient({ connection: { hostname: "smtp.gmail.com", port: 465, tls: true, auth: { username: user, password: pass } } }) };
}

Deno.serve(async (req) => {
  if (req.method === "OPTIONS") return new Response(null, { headers: CORS });
  let b: Record<string, any>; try { b = await req.json(); } catch { return rep({ ok: false, message: "Requête illisible" }, 400); }

  // Désinscription (lien signé de l'e-mail) : sans connexion
  if (b.action === "desinscrire") {
    if (!b.o || !b.c || b.k !== await signature(`${b.o}|${b.c}`)) return rep({ ok: false, message: "Lien invalide" }, 400);
    await service.from("site_comptes").update({ offres_refusees: true }).eq("num_client", String(b.c));
    return rep({ ok: true });
  }

  // Autres actions : administrateurs connectés seulement
  const u = createClient(URL_SB, Deno.env.get("SUPABASE_ANON_KEY")!, { global: { headers: { Authorization: req.headers.get("authorization") || "" } } });
  const { data: estAdmin } = await u.rpc("est_admin");
  if (estAdmin !== true) return rep({ ok: false, message: "Réservé aux administrateurs connectés" }, 403);
  const { data: o } = await service.from("site_offres").select("*").eq("id", b.offre_id).maybeSingle();
  if (!o) return rep({ ok: false, message: "Offre introuvable" }, 404);
  if (!/^https:\/\//.test(o.site_url || "") && !/^http:\/\/localhost/.test(o.site_url || "")) return rep({ ok: false, message: "Adresse du site manquante : enregistrez l'offre depuis le site en ligne" }, 400);
  const refs = (o.lignes as Ligne[]).map((l) => l.ref);
  const pvp = await pvpCatalogue(refs);

  if (b.action === "apercu") {
    const g = String(b.categorie || o.categories[0] || "");
    const { html } = await courriel(o, { num_client: "APERCU", societe: "Magasin exemple", categorie: g }, await prixGroupe(g, refs), pvp);
    return rep({ ok: true, html });
  }

  const s = smtp();
  if (!s) return rep({ ok: false, message: "Envoi non configuré : ajoutez les secrets GMAIL_USER et GMAIL_APP_PASSWORD à la fonction" }, 500);
  const de = `${Deno.env.get("GMAIL_NOM") || "Jonas International"} <${s.user}>`;

  if (b.action === "test") {
    const g = String(b.categorie || o.categories[0] || "");
    const dest = String(b.email || "").trim();
    if (!/^[^\s@]+@[^\s@]+\.[a-z]{2,}$/i.test(dest)) return rep({ ok: false, message: "Adresse de test invalide" }, 400);
    const { html, texte } = await courriel(o, { num_client: "TEST", societe: "Test", categorie: g }, await prixGroupe(g, refs), pvp);
    try { await s.client.send({ from: de, to: dest, subject: `[TEST] ${o.titre}`, content: texte, html }); } catch (e) { return rep({ ok: false, message: "Envoi Gmail refusé : " + (e as Error).message }, 502); }
    finally { await s.client.close().catch(() => {}); }
    return rep({ ok: true });
  }

  if (b.action === "preparer") {
    const { data: lst, error } = await service.rpc("offre_destinataires", { p_offre: o.id });
    if (error) return rep({ ok: false, message: "Destinataires introuvables : " + error.message }, 500);
    const lignes = (lst || []).map((x: any) => ({ offre_id: o.id, num_client: x.num_client, email: x.email }));
    for (let i = 0; i < lignes.length; i += 500) await service.from("site_offres_envois").upsert(lignes.slice(i, i + 500), { onConflict: "offre_id,num_client", ignoreDuplicates: true });
    await service.from("site_offres").update({ statut: "envoi", envoi_le: new Date().toISOString() }).eq("id", o.id);
    return rep({ ok: true, destinataires: lignes.length });
  }

  if (b.action === "envoyer") {
    const lot = Math.min(40, Math.max(1, +b.lot || 25));
    const { data: a } = await service.from("site_offres_envois").select("num_client, email").eq("offre_id", o.id).eq("statut", "a_envoyer").limit(lot);
    const prixCache: Record<string, Record<string, number>> = {};
    let envoyes = 0, erreurs = 0;
    for (const d of a || []) {
      const { data: k } = await service.from("lea_clients").select("societe, categorie").eq("num_client", d.num_client).maybeSingle();
      const g = k?.categorie || o.categories[0];
      prixCache[g] = prixCache[g] || await prixGroupe(g, refs);
      try {
        const { html, texte } = await courriel(o, { num_client: d.num_client, societe: k?.societe || "", categorie: g }, prixCache[g], pvp);
        await s.client.send({ from: de, to: d.email, subject: o.titre, content: texte, html });
        await service.from("site_offres_envois").update({ statut: "envoye", envoye_le: new Date().toISOString(), erreur: null }).eq("offre_id", o.id).eq("num_client", d.num_client);
        envoyes++;
      } catch (e) {
        await service.from("site_offres_envois").update({ statut: "erreur", erreur: String((e as Error).message).slice(0, 300) }).eq("offre_id", o.id).eq("num_client", d.num_client);
        erreurs++;
      }
    }
    await s.client.close().catch(() => {});
    const { count } = await service.from("site_offres_envois").select("*", { count: "exact", head: true }).eq("offre_id", o.id).eq("statut", "a_envoyer");
    if (!count) await service.from("site_offres").update({ statut: "envoyee" }).eq("id", o.id);
    return rep({ ok: true, envoyes, erreurs, restants: count || 0 });
  }
  return rep({ ok: false, message: "Action inconnue" }, 400);
});
