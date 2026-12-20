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
type Offre = { id: string; titre: string; intro: string | null; categories: string[]; lignes: Ligne[]; valide_jusqu: string | null; site_url: string | null; mode?: string; colonnes?: number };

async function prixGroupe(categorie: string, refs: string[]) {
  const { data } = await service.from("lea_prix").select("reference, pv_ht").eq("categorie", categorie).in("reference", refs);
  return Object.fromEntries((data || []).map((x) => [x.reference, +x.pv_ht]));
}

// PVP conseillé TTC (catalogue du site), pour afficher la marge du magasin aux groupes GSA
async function pvpCatalogue(refs: string[]) {
  const { data } = await service.from("site_catalogue_articles").select("ref, donnees").in("ref", refs);
  return Object.fromEntries((data || []).map((x: any) => [x.ref, +x.donnees?.pvcTTC || 0]).filter((x) => x[1] > 0));
}
// Références disponibles en stock France (pastille « En stock » de l'e-mail)
async function enStock(refs: string[]) {
  const { data } = await service.from("lea_articles").select("reference, stock_dispo").in("reference", refs);
  return new Set((data || []).filter((x: any) => +x.stock_dispo > 0).map((x: any) => x.reference));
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

async function courriel(o: Offre, d: { num_client: string; societe?: string; categorie: string }, prix: Record<string, number>, pvp: Record<string, number> = {}, stock: Set<string> = new Set()) {
  const gsa = estGsa(d.categorie);
  const panier = o.mode === "panier";
  const site = (o.site_url || "").replace(/\/+$/, "");
  const abs = (u?: string) => !u ? "" : /^(https?|cid):/.test(u) ? u : `${site}/${u.replace(/^\.?\//, "")}`;
  const lien = (q: string) => `${site}/#/offre/${o.id}?g=${encodeURIComponent(d.categorie)}&c=${encodeURIComponent(d.num_client)}${q}`;
  const k = await signature(`${o.id}|${d.num_client}`);
  const desinscription = `${site}/#/desinscription?o=${o.id}&c=${encodeURIComponent(d.num_client)}&k=${k}`;
  const validite = o.valide_jusqu ? new Date(o.valide_jusqu + "T12:00:00").toLocaleDateString("fr-FR", { day: "numeric", month: "long" }) : "";
  const F = "Arial,Helvetica,sans-serif";
  // Chiffres de l'en-tête : total du panier, pièces, marge moyenne pondérée (GSA)
  let total = 0, pcsTot = 0, caPvp = 0, coutPvp = 0;
  const infos = o.lignes.map((l) => {
    const p = prix[l.ref], v = pvp[l.ref] || l.pvc || 0, u = puL(l, p), n = piecesL(l);
    const m = p && v ? ((v / (1 + TVA) - p) / (v / (1 + TVA))) * 100 : null;
    if (panier && u != null && n) { total += u * n; pcsTot += n; }
    if (v && u != null) { const q = panier ? n : 1; caPvp += (v / (1 + TVA)) * q; coutPvp += u * q; }
    return { l, p, v, u, n, m };
  });
  const margeMoy = caPvp ? ((caPvp - coutPvp) / caPvp) * 100 : null;
  const pct = (x: number) => `${x.toLocaleString("fr-FR", { maximumFractionDigits: 0 })} %`;
  const pastille = (texte: string, fond: string, couleur: string) =>
    `<span style="display:inline-block;background-color:${fond};color:${couleur};font:800 11px ${F};letter-spacing:.04em;padding:5px 9px;border-radius:999px;margin:0 4px 4px 0">${texte}</span>`;

  // ——— Style catalogue hypermarché : étiquette jaune PVP, cartouche rouge prix pro ———
  // Palette : rouge profond Jonas, jaune doux (étiquette), noir, vert sobre pour la marge
  const R = "#DA0E2A", J = "#ffffff", JC = "#FDE8EB", V = "#DA0E2A";
  const partie = (x: number) => { const [e, c] = x.toFixed(2).split("."); return { e, c }; };
  // Prix « 5€99 » : gros euros, centimes en exposant
  const gros = (x: number, t: number, coul = "#111111") => { const { e, c } = partie(x);
    return `<span style="font:900 ${t}px/1 ${F};color:${coul};letter-spacing:-.03em">${e}</span><span style="font:900 ${Math.round(t * 0.48)}px/1 ${F};color:${coul};vertical-align:top">€${c}</span>`; };
  const etiquette = (v: number, t: number) => `<table cellpadding="0" cellspacing="0" border="0"><tr><td bgcolor="#ffffff" style="background-color:#ffffff;border:4px solid ${R};border-radius:12px;padding:${Math.round(t * 0.16)}px ${Math.round(t * 0.28)}px ${Math.round(t * 0.12)}px">
      <div style="font:900 ${t > 40 ? 11 : 9}px ${F};color:#111111;letter-spacing:.08em;white-space:nowrap">PRIX CONSEILLÉ</div>
      <div style="white-space:nowrap">${gros(v, t, R)}<span style="font:900 ${t > 40 ? 12 : 9}px ${F};color:${R}"> TTC</span></div></td></tr></table>`;
  const prixPro = (p: number, t: number) => `<table cellpadding="0" cellspacing="0" border="0"><tr><td bgcolor="${R}" style="background-color:${R};border-radius:12px;padding:${t > 30 ? "9px 13px" : "6px 9px"}">
      <div style="font:900 ${t > 30 ? 10 : 9}px ${F};color:#ffffff;letter-spacing:.08em;white-space:nowrap">VOTRE PRIX PRO</div>
      <div style="white-space:nowrap">${gros(p, t, "#ffffff")}<span style="font:800 ${t > 30 ? 11 : 9}px ${F};color:#ffffff"> HT</span></div></td></tr></table>`;
  const gain = (p?: number, v?: number) => p && v && v / (1 + TVA) > p ? euro(v / (1 + TVA) - p) : "";
  const ruban = (m: number | null) => gsa && m != null && m > 0 ? `<table cellpadding="0" cellspacing="0" border="0"><tr><td bgcolor="${V}" style="background-color:${V};border-radius:0 0 10px 0;padding:6px 12px;font:900 13px ${F};color:#ffffff;letter-spacing:.05em">MARGE ${pct(m)}</td></tr></table>` : "";

  const carteGrande = ({ l, p, v, u, n, m }: any) => `<tr><td style="padding:0 0 14px">
      <table width="100%" cellpadding="0" cellspacing="0" border="0" bgcolor="#ffffff" style="background-color:#ffffff;border-radius:16px;border:3px solid ${R}">
        <tr><td style="padding:0">${ruban(m)}</td></tr>
        <tr><td align="center" style="padding:6px 20px 4px"><img src="${esc(abs(l.photo))}" alt="${esc(l.designation)}" width="400" style="width:100%;max-width:400px;height:auto;border:0;display:block"></td></tr>
        <tr><td style="padding:6px 20px 0">
          <div style="font:900 21px/1.2 ${F};color:#111111">${esc(l.designation || l.ref)}</div>
          <div style="font:12px ${F};color:#6B7280;margin-top:3px">Réf. ${esc(l.ref)}${l.pieces ? ` · colis de ${l.pieces} pcs` : ""}${stock.has(l.ref) ? ` · <b style="color:#15803D">✓ en stock France</b>` : ""}</div>
        </td></tr>
        <tr><td style="padding:14px 20px 0"><table width="100%" cellpadding="0" cellspacing="0" border="0"><tr>
          <td valign="middle">${v ? etiquette(v, 54) : ""}</td>
          <td valign="middle" align="right">${p ? prixPro(p, 34) : `<b style="font:800 14px ${F}">Prix sur demande</b>`}</td>
        </tr></table></td></tr>
        ${gsa && gain(p, v) ? `<tr><td style="padding:12px 20px 0;font:900 16px ${F};color:${R}"><span style="display:inline-block;background-color:${JC};padding:5px 10px;border-radius:6px">Vous gagnez ${gain(p, v)} HT par pièce</span></td></tr>` : ""}
        ${panier ? `<tr><td style="padding:14px 20px 0"><table width="100%" cellpadding="0" cellspacing="0" border="0" bgcolor="#F3F3F1" style="background-color:#F3F3F1;border-radius:10px"><tr>
          <td style="padding:10px 12px;font:12px ${F};color:#6B7280">Dans votre panier<br><b style="font:800 16px ${F};color:#111111">${qteL(l)} ${l.type === "palette" ? "palette" + (qteL(l) > 1 ? "s" : "") : "colis"}</b>${n ? ` · ${nb(n)} pcs` : ""}</td>
          <td align="right" style="padding:10px 12px;font:12px ${F};color:#6B7280">Sous-total<br><b style="font:800 16px ${F};color:#111111">${u != null && n ? euro(u * n) + " HT" : "—"}</b></td>
        </tr></table></td></tr>` : `<tr><td style="padding:14px 20px 0">${bouton(lien(`&add=${encodeURIComponent(l.ref)}`), "Ajouter au panier →", R, true)}</td></tr>`}
        <tr><td style="padding:0 0 18px"></td></tr>
      </table></td></tr>`;

  // Variante 2 produits par ligne (fiches catalogue compactes)
  const deux = (o.colonnes || 2) === 2;
  const carte2 = ({ l, p, v, u, n, m }: any) => `<td width="50%" valign="top" style="padding:0 5px 10px">
      <table width="100%" cellpadding="0" cellspacing="0" border="0" bgcolor="#ffffff" style="background-color:#ffffff;border-radius:14px;border:2px solid ${R}">
        <tr><td style="padding:0">${ruban(m)}</td></tr>
        <tr><td align="center" style="padding:4px 10px 2px"><img src="${esc(abs(l.photo))}" alt="${esc(l.designation)}" width="240" style="width:100%;max-width:240px;height:auto;border:0;display:block"></td></tr>
        <tr><td style="padding:4px 10px 0">
          <div style="font:900 13px/1.2 ${F};color:#111111">${esc(l.designation || l.ref)}</div>
          <div style="font:10px ${F};color:#6B7280;margin-top:2px">Réf. ${esc(l.ref)}${l.pieces ? ` · colis ${l.pieces}` : ""}${stock.has(l.ref) ? ` · <b style="color:#15803D">✓ stock</b>` : ""}</div>
        </td></tr>
        <tr><td style="padding:10px 10px 0">${v ? etiquette(v, 34) : ""}</td></tr>
        <tr><td style="padding:8px 10px 0">${p ? prixPro(p, 22) : `<b style="font:800 12px ${F}">Prix sur demande</b>`}</td></tr>
        ${gsa && gain(p, v) ? `<tr><td style="padding:8px 10px 0;font:900 12px ${F};color:${R}"><span style="background-color:${JC};padding:2px 6px;border-radius:4px">+${gain(p, v)} / pièce</span></td></tr>` : ""}
        ${panier ? `<tr><td style="padding:10px 10px 0;font:11px ${F};color:#6B7280"><b style="font:800 12px ${F};color:#111111">${qteL(l)} ${l.type === "palette" ? "pal" : "colis"}</b>${n ? ` · ${nb(n)} pcs` : ""}<br><b style="font:800 12px ${F};color:#111111">${u != null && n ? euro(u * n) + " HT" : "—"}</b></td></tr>`
          : `<tr><td style="padding:10px 10px 0">${bouton(lien(`&add=${encodeURIComponent(l.ref)}`), "Ajouter →", R, true)}</td></tr>`}
        <tr><td style="padding:0 0 12px"></td></tr>
      </table></td>`;
  // Le 1er produit en vedette (grand), les suivants en grille
  const [vedette, ...autres] = infos;
  const grille = deux
    ? autres.reduce((t: string[], x, i) => (i % 2 ? t : [...t, `<tr>${carte2(x)}${autres[i + 1] ? carte2(autres[i + 1]) : '<td width="50%"></td>'}</tr>`]), []).join("")
    : autres.map(carteGrande).join("");

  const ctaPrincipal = panier ? bouton(lien("&tout=1"), "Commander →", "#DA0E2A") : bouton(lien("&tout=1"), "Tout ajouter au panier →", "#DA0E2A");
  const avantage = (icone: string, titre: string, texte: string) => `<td width="33%" valign="top" align="center" style="padding:10px 4px">
      <div style="font:16px ${F}">${icone}</div><div style="font:900 11px ${F};color:#ffffff;margin-top:3px">${titre}</div><div style="font:10px ${F};color:#FFD0D6">${texte}</div></td>`;

  const html = `<!doctype html><html lang="fr"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>${esc(o.titre)}</title></head>
<body style="margin:0;padding:0;background-color:#EFEFEC">
<div style="display:none;max-height:0;overflow:hidden;opacity:0">${panier && total ? `Votre panier de ${euro(total)} HT est prêt : commandez-le en un clic.` : esc(o.intro || o.titre)}${gsa && margeMoy && margeMoy > 0 ? ` ${pct(margeMoy)} de marge${panier ? " moyenne" : ""} au prix conseillé.` : ""}</div>
<table width="100%" cellpadding="0" cellspacing="0" border="0" bgcolor="#EFEFEC" style="background-color:#EFEFEC"><tr><td align="center" style="padding:24px 12px">
<table width="600" cellpadding="0" cellspacing="0" border="0" style="width:100%;max-width:600px">

  <tr><td style="padding:0 4px 16px"><table width="100%" cellpadding="0" cellspacing="0" border="0"><tr>
    <td><img src="${esc(abs("images/logo/logo-jonas-noir.png"))}" alt="JONAS International" width="130" style="display:block;border:0"></td>
    <td align="right" style="font:700 12px ${F}"><a href="${esc(site)}" style="color:#111111;text-decoration:none">Mon espace pro →</a></td>
  </tr></table></td></tr>

  <tr><td bgcolor="${R}" style="background-color:${R};border-radius:16px;padding:18px 20px 16px">
    <div style="font:900 11px ${F};letter-spacing:.16em;color:#FFD0D6">${panier ? "VOTRE PANIER PRÉPARÉ PAR JONAS" : "CATALOGUE PRO JONAS"}</div>
    <h1 style="margin:5px 0 10px;font:900 26px/1.12 ${F};color:#ffffff">${esc(o.titre)}</h1>
    ${validite ? `<span style="display:inline-block;background-color:#ffffff;color:${R};font:900 12px ${F};padding:6px 11px;border-radius:6px">⏳ Jusqu'au ${validite}</span>` : ""}
  </td></tr>
  <tr><td style="padding:0 0 12px"></td></tr>
  ${vedette ? `<tr><td><table width="100%" cellpadding="0" cellspacing="0" border="0">${carteGrande(vedette)}</table></td></tr>` : ""}

  <tr><td bgcolor="#ffffff" style="background-color:#ffffff;border:4px solid ${R};border-bottom:0;border-radius:16px 16px 0 0;padding:20px 20px 16px">
    <div style="font:900 11px ${F};letter-spacing:.14em;color:${R}">${panier ? "VOTRE PANIER EN UN CLIC" : "COMMANDEZ EN UN CLIC"}</div>
    ${d.societe ? `<p style="margin:0 0 4px;font:14px ${F};color:#ffffff">Bonjour ${esc(d.societe)},</p>` : ""}
    ${o.intro ? `<p style="margin:6px 0 12px;font:13px/1.5 ${F};color:#4B5563">${esc(o.intro).replace(/\n/g, "<br>")}</p>` : ""}
    ${(panier && total) || (gsa && margeMoy) ? `<table cellpadding="0" cellspacing="0" border="0" style="margin:0 0 14px"><tr>
      ${panier && total ? `<td valign="top" style="padding:0 22px 0 0"><div style="font:11px ${F};color:#6B7280">Total du panier</div><div style="font:900 24px ${F};color:#111111;white-space:nowrap">${euro(total).replace(/ /g, "&nbsp;")}&nbsp;<span style="font:800 11px ${F};color:#6B7280">HT</span></div><div style="font:11px ${F};color:#6B7280">${o.lignes.length} produit${o.lignes.length > 1 ? "s" : ""} · ${nb(pcsTot)} pcs</div></td>` : ""}
      ${gsa && margeMoy && margeMoy > 0 ? `<td valign="top" style="padding:0"><div style="font:11px ${F};color:#6B7280">Marge${panier ? " moyenne" : ""}</div><div style="font:900 24px ${F};color:${R}">${pct(margeMoy)}</div><div style="font:11px ${F};color:#6B7280">au PVP conseillé</div></td>` : ""}
    </tr></table>` : ""}
    <table cellpadding="0" cellspacing="0" border="0"><tr><td style="padding:0 8px 4px 0">${ctaPrincipal}</td>
      ${panier ? `<td style="padding:0 0 4px"><table cellpadding="0" cellspacing="0" border="0"><tr><td align="center" style="border:3px solid ${R};border-radius:10px"><a href="${esc(lien("&modifier=1"))}" style="display:block;color:${R};font:900 14px ${F};text-decoration:none;padding:10px 14px">Modifier</a></td></tr></table></td>` : ""}
    </tr></table>
  </td></tr>

  <tr><td bgcolor="${R}" style="background-color:${R};border-radius:0 0 16px 16px;padding:0 6px"><table width="100%" cellpadding="0" cellspacing="0" border="0"><tr>
    ${avantage("🚚", "Livré en J+5", "jours ouvrés")}${avantage("📦", "Stock France", "notre entrepôt")}${avantage("💶", "Prix pros HT", "vos conditions")}
  </tr></table></td></tr>

  ${autres.length ? `<tr><td style="padding:24px ${deux ? "10px" : "4px"} 12px;font:900 18px ${F};color:#111111">${panier ? "Le reste de votre panier" : "Les autres produits de l'offre"}</td></tr>
  <tr><td style="padding:0 0 4px"><table width="100%" cellpadding="0" cellspacing="0" border="0">${grille}</table></td></tr>` : ""}

  <tr><td bgcolor="${R}" align="center" style="background-color:${R};border-radius:16px;padding:24px 20px">
    <div style="font:900 19px/1.25 ${F};color:#ffffff">${panier ? (total ? `Votre panier de ${euro(total)} HT est prêt` : "Votre panier est prêt") : "Profitez-en avant la fin de l'offre"}</div>
    <div style="font:14px ${F};color:#FFE3DF;margin:6px 0 18px">${panier ? "Un clic pour le retrouver dans votre espace, il ne reste qu'à choisir la date de livraison." : "Les produits arrivent dans votre panier, prêts à commander."}</div>
    <table cellpadding="0" cellspacing="0" border="0" align="center"><tr><td align="center" bgcolor="#ffffff" style="background-color:#ffffff;border-radius:10px"><a href="${esc(lien("&tout=1"))}" style="display:block;background-color:#ffffff;color:${R};font:900 17px ${F};text-decoration:none;padding:14px 26px;border-radius:10px">${panier ? "Commander ce panier →" : "Tout ajouter au panier →"}</a></td></tr></table>
  </td></tr>

  <tr><td align="center" style="padding:26px 20px 8px;font:12px/1.6 ${F};color:#8A8F98">
    <b style="color:#111111">JONAS International</b> · leader du discount depuis 1980<br>
    Prix en euros hors taxes, selon vos conditions et dans la limite des stocks disponibles.<br>Commande validée sur le site après connexion à votre espace client.<br>
    <a href="${esc(desinscription)}" style="color:#8A8F98">Ne plus recevoir nos offres par e-mail</a>
  </td></tr>
</table></td></tr></table></body></html>`;
  const texte = `${o.titre}\n\n${o.intro || ""}\n\n` + infos.map(({ l, p, v, u, n }) => `- ${l.designation || l.ref} (réf. ${l.ref})${panier ? ` × ${qteL(l)} ${l.type === "palette" ? "pal" : "colis"}` : ""} : ${p ? euro(p) + " HT / pce" : "prix sur demande"}${v ? ` · PVP ${euro(v)} TTC` : ""}${panier && u != null && n ? ` · sous-total ${euro(u * n)} HT` : ""}${panier ? "" : ` → ${lien(`&add=${encodeURIComponent(l.ref)}`)}`}`).join("\n")
    + (panier && total ? `\n\nTotal du panier : ${euro(total)} HT` : "") + `\n\n${panier ? "Commander ce panier" : "Tout ajouter au panier"} : ${lien("&tout=1")}${panier ? `\nModifier le panier : ${lien("&modifier=1")}` : ""}\n\nNe plus recevoir les offres : ${desinscription}`;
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
  const stock = await enStock(refs);

  if (b.action === "apercu") {
    const g = String(b.categorie || o.categories[0] || "");
    const { html } = await courriel(o, { num_client: "APERCU", societe: "Magasin exemple", categorie: g }, await prixGroupe(g, refs), pvp, stock);
    return rep({ ok: true, html });
  }

  const s = smtp();
  if (!s) return rep({ ok: false, message: "Envoi non configuré : ajoutez les secrets GMAIL_USER et GMAIL_APP_PASSWORD à la fonction" }, 500);
  const de = `${Deno.env.get("GMAIL_NOM") || "Jonas International"} <${s.user}>`;

  if (b.action === "test") {
    const g = String(b.categorie || o.categories[0] || "");
    const dest = String(b.email || "").trim();
    if (!/^[^\s@]+@[^\s@]+\.[a-z]{2,}$/i.test(dest)) return rep({ ok: false, message: "Adresse de test invalide" }, 400);
    const { html, texte } = await courriel(o, { num_client: "TEST", societe: "Test", categorie: g }, await prixGroupe(g, refs), pvp, stock);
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
        const { html, texte } = await courriel(o, { num_client: d.num_client, societe: k?.societe || "", categorie: g }, prixCache[g], pvp, stock);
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
