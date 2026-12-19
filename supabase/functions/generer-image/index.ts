// Espace administrateur : crée une nouvelle image d'un produit avec l'IA d'OpenAI (gpt-image-1).
// « Mets-le sur fond blanc », « crée une image d'ambiance dans une cuisine »… à partir d'une photo existante.
// Sécurité : la clé OpenAI est un secret de la fonction (OPENAI_API_KEY), jamais dans le site ;
// seuls les administrateurs connectés (Google + lea_admins) peuvent l'utiliser.
import { createClient } from "jsr:@supabase/supabase-js@2";

const URL_SB = Deno.env.get("SUPABASE_URL")!;
const service = createClient(URL_SB, Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!);
const CORS = { "Access-Control-Allow-Origin": "*", "Access-Control-Allow-Headers": "content-type, authorization, apikey, x-client-info", "Access-Control-Allow-Methods": "POST, OPTIONS" };
const rep = (corps: unknown, status = 200) => new Response(JSON.stringify(corps), { status, headers: { ...CORS, "Content-Type": "application/json" } });

// Consignes prêtes à l'emploi (le produit lui-même ne doit jamais être modifié)
const PRESETS: Record<string, string> = {
  fond_blanc: "Place this exact product on a pure white seamless background (#FFFFFF), professional e-commerce studio packshot, centered, soft natural shadow under the product, no props, no text.",
  cuisine: "Create a realistic lifestyle photo of this exact product in a bright, modern, clean kitchen, natural daylight, appetizing and warm atmosphere, product clearly visible in the foreground.",
  salle_de_bain: "Create a realistic lifestyle photo of this exact product in a bright, modern bathroom, natural light, clean and fresh atmosphere, product clearly visible in the foreground.",
  salon: "Create a realistic lifestyle photo of this exact product in a cosy, modern living room, warm natural light, product clearly visible in the foreground.",
  utilisation: "Create a realistic photo showing this exact product being used by a person in a natural home setting, natural light, the product clearly visible and recognisable.",
  rayon: "Create a realistic photo of this exact product displayed on a well-organised discount store shelf, several units of the product side by side, bright store lighting.",
};
// Pack à la marque : on garde le produit, on redessine l'emballage avec la marque choisie (marque propre de Jonas)
const packMarque = (nom: string, style: string, avecLogo: boolean) =>
  `Redesign the retail packaging of this exact product for the private-label brand "${nom}". ` +
  `Keep the product itself identical (same shape, materials, colours of the item, contents, quantity and pack format). ` +
  `Replace any existing brand name or logo with the brand "${nom}", printed large and clearly legible on the front of the pack` +
  (avecLogo ? `, using the logo shown in the second image exactly as it is` : ``) + `. ` +
  (style ? `Brand identity: ${style}. ` : `Use a clean, modern, eye-catching discount-store packaging design. `) +
  `Keep the product type and quantity readable (e.g. "x 50"), no other brand names, no fake certifications. Professional e-commerce packshot on a pure white background, photorealistic, high quality.`;
const REGLE = " Keep the product exactly identical to the input image: same shape, colours, packaging, logo, printed text and proportions. Do not add any text, watermark or extra logo. Photorealistic, high quality.";

Deno.serve(async (req) => {
  if (req.method === "OPTIONS") return new Response(null, { headers: CORS });
  if (req.method !== "POST") return rep({ ok: false, message: "POST attendu" }, 405);

  // 1. Administrateur connecté ?
  const jeton = req.headers.get("authorization") || "";
  const utilisateur = createClient(URL_SB, Deno.env.get("SUPABASE_ANON_KEY")!, { global: { headers: { Authorization: jeton } } });
  const { data: estAdmin } = await utilisateur.rpc("est_admin");
  if (estAdmin !== true) return rep({ ok: false, message: "Réservé aux administrateurs connectés" }, 403);
  const { data: { user } } = await utilisateur.auth.getUser();

  const cleOpenAI = Deno.env.get("OPENAI_API_KEY");
  if (!cleOpenAI) return rep({ ok: false, message: "Clé OpenAI non configurée (secret OPENAI_API_KEY de la fonction)" }, 500);

  let b: { reference?: string; source?: string; preset?: string; consigne?: string; format?: string; marque?: { nom?: string; style?: string; logo?: string } | null };
  try { b = await req.json(); } catch { return rep({ ok: false, message: "Requête illisible" }, 400); }
  const ref = String(b.reference || "").trim().replace(/[^A-Za-z0-9_-]/g, "_").slice(0, 60);
  const marqueNom = String(b.marque?.nom || "").trim().slice(0, 60);
  const pack = b.preset === "pack_marque";
  if (pack && !marqueNom) return rep({ ok: false, message: "Marque du pack manquante" }, 400);
  const logoUrl = pack && /^https:\/\//.test(String(b.marque?.logo || "")) ? String(b.marque!.logo) : "";
  const consigne = (pack ? packMarque(marqueNom, String(b.marque?.style || "").slice(0, 300), !!logoUrl) : ((b.preset && PRESETS[b.preset]) || "")) + (b.consigne ? " " + String(b.consigne).slice(0, 1000) : "");
  if (!ref || !b.source || !consigne.trim()) return rep({ ok: false, message: "Produit, photo de départ et consigne nécessaires" }, 400);
  if (!/^(https:\/\/|data:image\/)/.test(b.source)) return rep({ ok: false, message: "Photo de départ invalide" }, 400);

  // 2. Photo de départ (adresse https ou image envoyée en data URL)
  let image: Blob;
  try {
    if (b.source.startsWith("data:")) {
      const [entete, donnees] = b.source.split(",");
      const type = /data:([^;]+)/.exec(entete)?.[1] || "image/png";
      image = new Blob([Uint8Array.from(atob(donnees), (c) => c.charCodeAt(0))], { type });
    } else {
      const original = b.source.replace("/storage/v1/render/image/public/", "/storage/v1/object/public/").replace(/\?.*$/, "");
      const r = await fetch(original); if (!r.ok) throw new Error(String(r.status));
      image = await r.blob();
    }
  } catch { return rep({ ok: false, message: "Photo de départ introuvable" }, 400); }

  // Logo de la marque (pack à la marque) : 2e image envoyée à OpenAI
  let logo: Blob | null = null;
  if (logoUrl) { try { const r = await fetch(logoUrl); if (r.ok) logo = await r.blob(); } catch { logo = null; } }

  // 3. Appel à OpenAI (édition d'image à partir de la photo du produit)
  const appel = async (fidelite: boolean) => {
    const f = new FormData();
    f.append("model", "gpt-image-1");
    const fichier = new File([image], "produit." + (image.type.split("/")[1] || "png"), { type: image.type || "image/png" });
    if (logo) { f.append("image[]", fichier); f.append("image[]", new File([logo], "logo." + (logo.type.split("/")[1] || "png"), { type: logo.type || "image/png" })); }
    else f.append("image", fichier);
    f.append("prompt", pack ? consigne : consigne + REGLE);
    f.append("size", b.format === "paysage" ? "1536x1024" : "1024x1024");
    f.append("quality", "high");
    if (fidelite) f.append("input_fidelity", "high");
    return fetch("https://api.openai.com/v1/images/edits", { method: "POST", headers: { Authorization: `Bearer ${cleOpenAI}` }, body: f });
  };
  let r = await appel(true);
  if (r.status === 400 && /input_fidelity/i.test(await r.clone().text())) r = await appel(false);
  if (!r.ok) {
    const t = await r.text();
    console.error("openai", r.status, t.slice(0, 500));
    return rep({ ok: false, message: r.status === 401 ? "Clé OpenAI refusée" : r.status === 429 ? "Limite OpenAI atteinte, réessayez dans un instant" : /safety|moderation/i.test(t) ? "Image refusée par les règles d'OpenAI : reformulez la consigne" : "Génération impossible" }, 502);
  }
  const j = await r.json();
  const b64 = j.data?.[0]?.b64_json;
  if (!b64) return rep({ ok: false, message: "Réponse OpenAI vide" }, 502);

  // 4. Rangement dans le stockage public et journal
  const chemin = `${ref}/ia-${Date.now()}.png`;
  const octets = Uint8Array.from(atob(b64), (c) => c.charCodeAt(0));
  const { error } = await service.storage.from("site-photos-ia").upload(chemin, octets, { contentType: "image/png", upsert: false });
  if (error) return rep({ ok: false, message: "Enregistrement de l'image impossible" }, 500);
  const url = `${URL_SB}/storage/v1/object/public/site-photos-ia/${chemin}`;
  await service.from("site_images_ia").insert({ reference: ref, consigne: (pack ? "pack_marque:" + marqueNom : (b.preset || "")) + (b.consigne ? " · " + b.consigne : ""), source: b.source.startsWith("data:") ? "fichier" : b.source, url, cree_par: user?.email || null });
  return rep({ ok: true, url });
});
