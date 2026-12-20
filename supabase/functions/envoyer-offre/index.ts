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
type Offre = { id: string; titre: string; intro: string | null; categories: string[]; lignes: Ligne[]; valide_jusqu: string | null; site_url: string | null; mode?: string; colonnes?: number; accroche?: string | null };

async function prixGroupe(categorie: string, refs: string[]) {
  const { data } = await service.from("lea_prix").select("reference, pv_ht").eq("categorie", categorie).in("reference", refs);
  return Object.fromEntries((data || []).map((x) => [x.reference, +x.pv_ht]));
}

// PVP conseillé TTC (catalogue du site), pour afficher la marge du magasin aux groupes GSA
async function pvpCatalogue(refs: string[]) {
  const { data } = await service.from("site_catalogue_articles").select("ref, donnees").in("ref", refs);
  return Object.fromEntries((data || []).map((x: any) => [x.ref, +x.donnees?.pvcTTC || 0]).filter((x) => x[1] > 0));
}
// Description courte des produits (contenu des box, dimensions), sans les EAN
async function descCatalogue(refs: string[]) {
  const { data } = await service.from("site_catalogue_articles").select("ref, donnees").in("ref", refs);
  return Object.fromEntries((data || []).map((x: any) => [x.ref, String(x.donnees?.description || "")]));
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

async function courriel(o: Offre, d: { num_client: string; societe?: string; categorie: string }, prix: Record<string, number>, pvp: Record<string, number> = {}, stock: Set<string> = new Set(), desc: Record<string, string> = {}) {
  // Direction artistique : rouge Jonas + blanc, noir pour le texte, étiquettes de prix façon rayon.
  const gsa = estGsa(d.categorie);
  const panier = o.mode === "panier";
  const site = (o.site_url || "").replace(/\/+$/, "");
  const abs = (u?: string) => !u ? "" : /^(https?|cid):/.test(u) ? u : `${site}/${u.replace(/^\.?\//, "")}`;
  const lien = (q: string) => `${site}/#/offre/${o.id}?g=${encodeURIComponent(d.categorie)}&c=${encodeURIComponent(d.num_client)}${q}`;
  const k = await signature(`${o.id}|${d.num_client}`);
  const desinscription = `${site}/#/desinscription?o=${o.id}&c=${encodeURIComponent(d.num_client)}&k=${k}`;
  const validite = o.valide_jusqu ? new Date(o.valide_jusqu + "T12:00:00").toLocaleDateString("fr-FR", { day: "numeric", month: "long" }) : "";
  const F = "'Helvetica Neue',Helvetica,Arial,sans-serif";
  const R = "#D50F25", N = "#141414", G = "#6E6E73", L = "#E8E8E6", FOND = "#F4F4F2", ROSE = "#FCEBED", J = "#FFD200";
  // Jours restants avant la fin de l'offre (compte à rebours)
  const jours = o.valide_jusqu ? Math.ceil((new Date(o.valide_jusqu + "T23:59:59").getTime() - Date.now()) / 864e5) : null;
  const rebours = jours != null && jours >= 0 ? (jours <= 1 ? "DERNIER JOUR" : `PLUS QUE ${jours} JOURS`) : "";

  let total = 0, pcsTot = 0, caPvp = 0, coutPvp = 0;
  const infos = o.lignes.map((l) => {
    const p = prix[l.ref], v = pvp[l.ref] || l.pvc || 0, u = puL(l, p), n = piecesL(l);
    const m = p && v ? ((v / (1 + TVA) - p) / (v / (1 + TVA))) * 100 : null;
    if (panier && u != null && n) { total += u * n; pcsTot += n; }
    if (v && u != null) { const q = panier ? n : 1; caPvp += (v / (1 + TVA)) * q; coutPvp += u * q; }
    return { l, p, v, u, n, m };
  });
  const margeMoy = caPvp ? ((caPvp - coutPvp) / caPvp) * 100 : null;
  const pct = (x: number) => `${x.toLocaleString("fr-FR", { maximumFractionDigits: 0 })}&nbsp;%`;
  // « x200 GANTS 3701… » → « 200 gants » ; on retire les EAN et la ligne qui répète la désignation
  const points = (l: Ligne) => String(desc[l.ref] || "").split(/\r?\n/).map((t) => t.replace(/\b\d{8,14}\b/g, "").replace(/^\s*x\s*(\d+)/i, "$1").replace(/\s+/g, " ").trim())
    .filter((t, i, tout) => t && !(i === 0 && tout.length > 1 && !/^\d/.test(t) && !/:/.test(t)))
    .map((t) => t.charAt(0).toUpperCase() + t.slice(1).toLowerCase()).slice(0, 6);
  const montant = (x: number) => euro(x).replace(/ /g, "&nbsp;");

  // Prix façon rayon : gros euros, centimes en exposant
  const gros = (x: number, t: number, c: string) => { const [e, ct] = x.toFixed(2).split(".");
    return `<span style="font:900 ${t}px/0.9 ${F};color:${c};letter-spacing:-.04em">${e}</span><span style="font:900 ${Math.round(t * .46)}px/1 ${F};color:${c};vertical-align:top">,${ct}€</span>`; };
  // Étiquette « prix conseillé » : blanche, cadre rouge épais
  const etiquette = (v: number, t: number) => `<table cellpadding="0" cellspacing="0" border="0"><tr><td bgcolor="#ffffff" style="background-color:#ffffff;border:${t > 40 ? 4 : 3}px solid ${R};padding:${t > 40 ? "10px 16px 9px" : "6px 10px 6px"}">
      <div style="font:800 ${t > 40 ? 10 : 8}px ${F};color:${N};letter-spacing:.14em;white-space:nowrap">PRIX CONSEILLÉ</div>
      <div style="white-space:nowrap;padding-top:2px">${gros(v, t, R)}</div>
      <div style="font:700 ${t > 40 ? 10 : 8}px ${F};color:${G};letter-spacing:.06em">TTC · LA PIÈCE</div></td></tr></table>`;
  // Cartouche « votre prix » : rouge plein
  const prixPro = (p: number, t: number) => `<table cellpadding="0" cellspacing="0" border="0"><tr><td bgcolor="${R}" style="background-color:${R};padding:${t > 30 ? "10px 14px 9px" : "6px 10px 6px"}">
      <div style="font:800 ${t > 30 ? 10 : 8}px ${F};color:#ffffff;letter-spacing:.14em;white-space:nowrap">VOTRE PRIX</div>
      <div style="white-space:nowrap;padding-top:2px">${gros(p, t, "#ffffff")}</div>
      <div style="font:700 ${t > 30 ? 10 : 8}px ${F};color:#FFD3D8;letter-spacing:.06em">HT · LA PIÈCE</div></td></tr></table>`;
  const pastilleMarge = (m: number | null, t = 12, c = "") => gsa && m != null && m > 0
    ? `<table cellpadding="0" cellspacing="0" border="0"><tr><td bgcolor="${J}" style="background-color:${J};padding:5px 9px;font:900 ${t}px ${F};color:${N};letter-spacing:.06em;white-space:nowrap">MARGE ${pct(m)}</td>${c ? `<td bgcolor="${R}" style="background-color:${R};padding:5px 9px;font:800 ${t}px ${F};color:#ffffff;letter-spacing:.06em;white-space:nowrap">COEF ×${c}</td>` : ""}</tr></table>` : "";
  const ligneStock = (ref: string) => stock.has(ref) ? `<span style="color:${R};font-weight:800">●</span> En stock France` : "";
  const blocPanier = (l: Ligne, u: number | null, n: number, petit = false) => panier && petit
    ? `<div style="border-top:1px solid ${L};padding-top:10px;font:11px ${F};color:${G}"><b style="font:800 13px ${F};color:${N}">${qteL(l)} ${l.type === "palette" ? "pal" : "colis"}</b> · ${nb(n)} pcs<br><b style="font:800 13px ${F};color:${N};white-space:nowrap">${u != null && n ? montant(u * n) + " HT" : "—"}</b></div>`
    : panier
    ? `<table width="100%" cellpadding="0" cellspacing="0" border="0" style="border-top:1px solid ${L}"><tr>
        <td style="padding:${petit ? "10px 0 0" : "14px 0 0"};font:${petit ? 11 : 12}px ${F};color:${G}">Quantité<br><b style="font:800 ${petit ? 13 : 16}px ${F};color:${N}">${qteL(l)} ${l.type === "palette" ? "pal" : "colis"}</b> <span style="white-space:nowrap">· ${nb(n)} pcs</span></td>
        <td align="right" style="padding:${petit ? "10px 0 0" : "14px 0 0"};font:${petit ? 11 : 12}px ${F};color:${G}">Sous-total<br><b style="font:800 ${petit ? 13 : 16}px ${F};color:${N};white-space:nowrap">${u != null && n ? montant(u * n) + " HT" : "—"}</b></td></tr></table>`
    : "";

  // ——— Mailing « qui vend » : le produit d'abord, un bouton à chaque écran, des mots courts ———
  const presentoir = (l: Ligne) => /display|pr[ée]sentoir/i.test(desc[l.ref] || "");
  const btn = (href: string, texte: string, fond = J, coul = N, taille = 16, large = false) => `<table cellpadding="0" cellspacing="0" border="0"${large ? ' width="100%"' : ""}><tr><td align="center" bgcolor="${fond}" style="background-color:${fond}"><a href="${esc(href)}" style="display:block;background-color:${fond};color:${coul};font:900 ${taille}px ${F};text-decoration:none;padding:${taille > 14 ? "15px 24px" : "10px 14px"};text-align:center;white-space:nowrap">${texte}</a></td></tr></table>`;
  const badge = (t: string, fond: string, coul: string, taille = 11) => `<td bgcolor="${fond}" style="background-color:${fond};padding:5px 9px;font:900 ${taille}px ${F};color:${coul};letter-spacing:.06em;white-space:nowrap">${t}</td>`;
  const badges = (x: any, petit = false) => { const b: string[] = [];
    if (gsa && x.m != null && x.m > 0) b.push(badge(`MARGE ${pct(x.m)}`, J, N, petit ? 10 : 12));
    if (presentoir(x.l)) b.push(badge("PRÉSENTOIR INCLUS", N, "#ffffff", petit ? 9 : 11));
    if (!b.length) return "";
    // Petites fiches : une pastille par ligne, pour ne pas élargir la colonne
    return petit ? b.map((x) => `<table cellpadding="0" cellspacing="0" border="0" style="margin-bottom:3px"><tr>${x}</tr></table>`).join("")
      : `<table cellpadding="0" cellspacing="0" border="0"><tr>${b.join('<td style="width:4px"></td>')}</tr></table>`; };
  const ajout = (l: Ligne) => lien(`&add=${encodeURIComponent(l.ref)}`);
  const cta = panier ? "Je commande ce panier&nbsp;→" : "J'ajoute la sélection&nbsp;→";

  // Le produit vedette, en ouverture
  const vedetteHtml = (x: any) => { const { l, p, v, u, n } = x; return `
    <tr><td bgcolor="#ffffff" style="background-color:#ffffff;padding:16px 16px 0">
      <table width="100%" cellpadding="0" cellspacing="0" border="0"><tr><td>${badges(x)}</td></tr></table></td></tr>
    <tr><td bgcolor="#ffffff" align="center" style="background-color:#ffffff;padding:6px 12px 0"><a href="${esc(panier ? lien("&tout=1") : ajout(l))}"><img src="${esc(abs(l.photo))}" alt="${esc(l.designation)}" width="520" style="width:100%;max-width:520px;height:auto;border:0;display:block"></a></td></tr>
    <tr><td bgcolor="#ffffff" style="background-color:#ffffff;padding:8px 20px 0">
      <div style="font:900 23px/1.15 ${F};color:${N};letter-spacing:-.01em">${esc(l.designation || l.ref)}</div>
      ${points(l).length ? `<div style="font:13px/1.5 ${F};color:#3A3A3C;margin-top:6px">${points(l).map(esc).join(" · ")}</div>` : ""}
      <div style="font:11px ${F};color:${G};margin-top:6px">Réf. ${esc(l.ref)}${l.pieces ? ` · colis de ${l.pieces} pcs` : ""}${stock.has(l.ref) ? ` · ${ligneStock(l.ref)}` : ""}</div>
    </td></tr>
    <tr><td bgcolor="#ffffff" style="background-color:#ffffff;padding:16px 20px 0"><table cellpadding="0" cellspacing="0" border="0"><tr>
      ${v ? `<td valign="top" style="padding:0 10px 0 0">${etiquette(v, 54)}</td>` : ""}
      <td valign="top">${p ? prixPro(p, 34) : `<b style="font:800 14px ${F}">Prix sur demande</b>`}</td>
    </tr></table></td></tr>
    <tr><td bgcolor="#ffffff" style="background-color:#ffffff;padding:18px 20px 22px">${panier
      ? `${btn(lien("&tout=1"), cta, J, N, 17, true)}<div style="font:11px ${F};color:${G};text-align:center;margin-top:8px">Dans votre panier : ${qteL(l)} ${l.type === "palette" ? "pal" : "colis"} · ${nb(n)} pcs${u != null && n ? ` · ${montant(u * n)} HT` : ""}</div>`
      : btn(ajout(l), "J'ajoute au panier&nbsp;→", J, N, 17, true)}</td></tr>`; };

  // Les autres produits, 2 par ligne
  const carte = (x: any) => { const { l, p, v, u, n } = x; return `<td width="50%" valign="top" style="padding:0 5px 10px">
      <table width="100%" cellpadding="0" cellspacing="0" border="0" bgcolor="#ffffff" style="background-color:#ffffff">
        <tr><td style="padding:10px 10px 0;height:20px" valign="top">${badges(x, true)}</td></tr>
        <tr><td align="center" style="padding:6px 10px 0"><a href="${esc(panier ? lien("&modifier=1") : ajout(l))}"><img src="${esc(abs(l.photo))}" alt="${esc(l.designation)}" width="240" style="width:100%;max-width:240px;height:auto;border:0;display:block"></a></td></tr>
        <tr><td style="padding:8px 10px 0">
          <div style="font:800 13px/1.25 ${F};color:${N}">${esc(l.designation || l.ref)}</div>
          ${points(l).length ? `<div style="font:11px/1.4 ${F};color:#3A3A3C;margin-top:4px">${points(l).slice(0, 3).map(esc).join(" · ")}</div>` : ""}
        </td></tr>
        <tr><td style="padding:10px 10px 0">${v ? etiquette(v, 30) : ""}</td></tr>
        <tr><td style="padding:6px 10px 0">${p ? prixPro(p, 20) : `<b style="font:800 12px ${F}">Prix sur demande</b>`}</td></tr>
        <tr><td style="padding:10px 10px 12px">${panier
          ? `<div style="font:11px ${F};color:${G}"><b style="color:${N}">${qteL(l)} ${l.type === "palette" ? "pal" : "colis"}</b> · ${nb(n)} pcs${u != null && n ? `<br><b style="color:${N}">${montant(u * n)} HT</b>` : ""}</div>`
          : btn(ajout(l), "J'ajoute&nbsp;→", R, "#ffffff", 13, true)}</td></tr>
      </table></td>`; };

  const [vedette, ...autres] = infos;
  const grille = autres.reduce((t: string[], x, i) => (i % 2 ? t : [...t, `<tr>${carte(x)}${autres[i + 1] ? carte(autres[i + 1]) : '<td width="50%"></td>'}</tr>`]), []).join("");

  const html = `<!doctype html><html lang="fr"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>${esc(o.titre)}</title></head>
<body style="margin:0;padding:0;background-color:${FOND}">
<div style="display:none;max-height:0;overflow:hidden;opacity:0">${esc(o.accroche || o.intro || o.titre)}${rebours ? ` · ${rebours.toLowerCase()}` : ""}</div>
<table width="100%" cellpadding="0" cellspacing="0" border="0" bgcolor="${FOND}" style="background-color:${FOND}"><tr><td align="center" style="padding:0 0 26px">
<table width="600" cellpadding="0" cellspacing="0" border="0" style="width:100%;max-width:600px">

  <tr><td bgcolor="${N}" align="center" style="background-color:${N};padding:8px 14px;font:800 11px ${F};color:#ffffff;letter-spacing:.1em">OFFRE PRO${rebours ? ` · <span style="color:${J}">${rebours}</span>` : validite ? ` · JUSQU'AU ${validite.toUpperCase()}` : ""}</td></tr>

  <tr><td bgcolor="${R}" style="background-color:${R};padding:14px 20px 16px"><table width="100%" cellpadding="0" cellspacing="0" border="0"><tr>
    <td valign="middle"><table cellpadding="0" cellspacing="0" border="0"><tr><td bgcolor="#ffffff" style="background-color:#ffffff;padding:6px 8px"><img src="${esc(abs("images/logo/logo-jonas-noir.png"))}" alt="JONAS International" width="96" style="display:block;border:0"></td></tr></table></td>
    <td align="right" valign="middle" style="font:800 12px ${F}"><a href="${esc(site)}" style="color:#ffffff;text-decoration:none">Espace pro&nbsp;→</a></td>
  </tr></table>
    ${o.accroche ? `<div style="font:900 22px/1.18 ${F};color:#ffffff;letter-spacing:-.01em;margin-top:14px">${esc(o.accroche)}</div>` : `<div style="font:900 24px/1.15 ${F};color:#ffffff;margin-top:14px">${esc(o.titre)}</div>`}
    ${d.societe ? `<div style="font:700 13px ${F};color:${J};margin-top:8px">Préparé pour ${esc(d.societe)}</div>` : ""}
  </td></tr>

  ${vedette ? vedetteHtml(vedette) : ""}

  ${autres.length ? `<tr><td style="padding:22px 15px 10px"><table width="100%" cellpadding="0" cellspacing="0" border="0"><tr>
    <td style="font:900 19px ${F};color:${N}">${panier ? "Aussi dans votre panier" : "Encore plus de bonnes affaires"}</td>
    ${panier ? `<td align="right" style="font:800 12px ${F}"><a href="${esc(lien("&modifier=1"))}" style="color:${R};text-decoration:none">Modifier&nbsp;→</a></td>` : ""}
  </tr></table><div style="width:40px;height:5px;background-color:${J};margin-top:6px;line-height:5px;font-size:0">&nbsp;</div></td></tr>
  <tr><td style="padding:0 5px"><table width="100%" cellpadding="0" cellspacing="0" border="0">${grille}</table></td></tr>` : ""}

  <tr><td style="padding:12px 10px 0"><table width="100%" cellpadding="0" cellspacing="0" border="0" bgcolor="${N}" style="background-color:${N}"><tr><td align="center" style="padding:24px 20px">
    ${rebours ? `<div style="font:900 11px ${F};color:${J};letter-spacing:.16em">⏳ ${rebours}</div>` : ""}
    <div style="font:900 22px/1.2 ${F};color:#ffffff;margin:6px 0 4px">${panier ? `${o.lignes.length} produit${o.lignes.length > 1 ? "s" : ""} · ${nb(pcsTot)} pcs${total ? ` · ${montant(total)} HT` : ""}` : "Toute la sélection en un clic"}</div>
    <div style="font:13px ${F};color:#BDBDC2;margin-bottom:16px">${panier ? "Tout est prêt dans votre espace : il ne reste qu'à choisir la date de livraison." : "Les produits arrivent dans votre panier, prêts à commander."}</div>
    ${btn(lien("&tout=1"), cta, J, N, 17)}
    ${panier ? `<div style="margin-top:12px;font:700 12px ${F}"><a href="${esc(lien("&modifier=1"))}" style="color:#ffffff">ou modifier les quantités</a></div>` : ""}
  </td></tr></table></td></tr>

  <tr><td style="padding:14px 10px 0"><table width="100%" cellpadding="0" cellspacing="0" border="0" bgcolor="#ffffff" style="background-color:#ffffff"><tr>
    ${[["Livré en J+5", "jours ouvrés"], ["Stock en France", "notre entrepôt"], ["Prix pros HT", "vos conditions"]].map(([a, b]) => `<td width="33%" align="center" valign="top" style="padding:14px 4px"><div style="font:900 16px ${F};color:${R};line-height:1">✓</div><div style="font:800 12px ${F};color:${N};margin-top:5px">${a}</div><div style="font:10px ${F};color:${G}">${b}</div></td>`).join("")}
  </tr></table></td></tr>

  <tr><td align="center" style="padding:22px 24px 0;font:11px/1.7 ${F};color:${G}">
    <b style="color:${N};letter-spacing:.08em">JONAS INTERNATIONAL</b> · leader du discount depuis 1980<br>
    Prix en euros HT, selon vos conditions et dans la limite des stocks disponibles. Commande validée sur le site après connexion à votre espace client.<br>
    <a href="${esc(desinscription)}" style="color:${G}">Ne plus recevoir nos offres par e-mail</a>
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
  const desc = await descCatalogue(refs);

  if (b.action === "apercu") {
    const g = String(b.categorie || o.categories[0] || "");
    const { html } = await courriel(o, { num_client: "APERCU", societe: "Magasin exemple", categorie: g }, await prixGroupe(g, refs), pvp, stock, desc);
    return rep({ ok: true, html });
  }

  const s = smtp();
  if (!s) return rep({ ok: false, message: "Envoi non configuré : ajoutez les secrets GMAIL_USER et GMAIL_APP_PASSWORD à la fonction" }, 500);
  const de = `${Deno.env.get("GMAIL_NOM") || "Jonas International"} <${s.user}>`;

  if (b.action === "test") {
    const g = String(b.categorie || o.categories[0] || "");
    const dest = String(b.email || "").trim();
    if (!/^[^\s@]+@[^\s@]+\.[a-z]{2,}$/i.test(dest)) return rep({ ok: false, message: "Adresse de test invalide" }, 400);
    const { html, texte } = await courriel(o, { num_client: "TEST", societe: "Test", categorie: g }, await prixGroupe(g, refs), pvp, stock, desc);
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
        const { html, texte } = await courriel(o, { num_client: d.num_client, societe: k?.societe || "", categorie: g }, prixCache[g], pvp, stock, desc);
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
