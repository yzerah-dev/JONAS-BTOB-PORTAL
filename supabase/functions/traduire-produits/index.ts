// Chaque nuit (pg_cron) : traduit dans les 8 langues du site les noms de produits qui n'ont pas encore
// de traduction (nouveaux articles de l'ERP / de Léa), avec OpenAI. Résultat dans public.site_traductions.
// Sans clé OPENAI_API_KEY (secret de la fonction), ne fait rien et le signale.
import { createClient } from "jsr:@supabase/supabase-js@2";

const sb = createClient(Deno.env.get("SUPABASE_URL")!, Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!);
const LANGUES = ["en", "es", "it", "pt", "ro", "hr", "ar", "he"];
const NOMS_LANGUES: Record<string, string> = {
  en: "English (UK)", es: "Spanish (Spain)", it: "Italian", pt: "Portuguese (Portugal)",
  ro: "Romanian", hr: "Croatian", ar: "Modern Standard Arabic", he: "Modern Hebrew",
};
const MAX_PAR_NUIT = 400; // noms au plus par exécution (coût maîtrisé)
const PAQUET = 40;
const MAX_DESCRIPTIONS = 150; // descriptions au plus par exécution
const PAQUET_DESC = 10;

// Même découpage que le site (js/app.js, decouperDesignation) : « Nom - marque - couleurs ass » → nom affiché.
function nomAffiche(d: string): string {
  const parts = String(d || "").split(" - ").map((x) => x.trim()).filter(Boolean);
  if (parts.length < 2) return d || "";
  const i = parts.findIndex((x, k) => k > 0 && !/\d/.test(x) && x.length <= 30 && !/^couleurs? ass/i.test(x));
  const txt = i < 0 ? parts.join(" - ") : parts.filter((_, k) => k !== i).join(" - ");
  return txt.charAt(0).toUpperCase() + txt.slice(1);
}

async function tout<T>(requete: (de: number, a: number) => PromiseLike<{ data: T[] | null; error: unknown }>): Promise<T[]> {
  const out: T[] = [];
  for (let de = 0; ; de += 1000) {
    const { data, error } = await requete(de, de + 999);
    if (error) throw error;
    out.push(...(data || []));
    if (!data || data.length < 1000) return out;
  }
}

async function traduirePaquet(noms: string[], cle: string, descriptions = false): Promise<Record<string, Record<string, string>>> {
  const consigne = descriptions ? `You translate product descriptions of a French discount wholesaler.
Translate each French text (keyed by product reference) into: ${LANGUES.map((l) => `${l} = ${NOMS_LANGUES[l]}`).join(", ")}.
Rules: faithful, natural e-commerce style; keep line breaks; French text in CAPITALS becomes normal sentence case; keep numbers, sizes, units, codes, brand and range names unchanged; Arabic and Hebrew keep Latin digits and brands.
Answer ONLY with JSON: {"t": {"<reference>": {"en": "...", "es": "...", "it": "...", "pt": "...", "ro": "...", "hr": "...", "ar": "...", "he": "..."}}}.` : `You translate short product names of a French discount wholesaler (household, home, kitchen, beauty, textiles, grocery, luggage, bazaar, leisure).
Translate each French name into: ${LANGUES.map((l) => `${l} = ${NOMS_LANGUES[l]}`).join(", ")}.
Rules: natural, short e-commerce product names; sentence case; keep numbers, sizes, units (cm, ml, l, kg, W, x 2, 30x30), brand and range names (Ultranet, Mamie Georgette, Biguine, Kyufi, Layah, Jonas…) and codes unchanged; Arabic and Hebrew keep Latin digits and brands; "couleurs ass" means assorted colours.
Answer ONLY with JSON: {"t": {"<french name>": {"en": "...", "es": "...", "it": "...", "pt": "...", "ro": "...", "hr": "...", "ar": "...", "he": "..."}}}.`;
  const r = await fetch("https://api.openai.com/v1/chat/completions", {
    method: "POST",
    headers: { Authorization: `Bearer ${cle}`, "Content-Type": "application/json" },
    body: JSON.stringify({
      model: Deno.env.get("OPENAI_MODELE_TRADUCTION") || "gpt-4o-mini",
      temperature: 0.2,
      response_format: { type: "json_object" },
      messages: [{ role: "system", content: consigne }, { role: "user", content: JSON.stringify(noms) }],
    }),
  });
  if (!r.ok) throw new Error(`OpenAI ${r.status} : ${(await r.text()).slice(0, 200)}`);
  const j = await r.json();
  return JSON.parse(j.choices?.[0]?.message?.content || "{}").t || {};
}

Deno.serve(async (req) => {
  const { data: jeton } = await sb.rpc("caisse_jeton");
  if (!jeton || req.headers.get("x-jeton") !== jeton) return new Response("Refusé", { status: 401 });
  const cle = Deno.env.get("OPENAI_API_KEY");
  if (!cle) return Response.json({ attente: "Clé OPENAI_API_KEY absente : aucune traduction automatique." });

  // Noms affichés sur le site : catalogue publié + nouveaux articles en stock chez Léa
  const publies = await tout<{ ref: string; donnees: { designation?: string } }>((de, a) => sb.from("site_catalogue_articles").select("ref, donnees").range(de, a));
  const lea = await tout<{ reference: string; designation: string; stock_dispo: number; stock_reel: number }>((de, a) =>
    sb.from("lea_articles").select("reference, designation, stock_dispo, stock_reel").range(de, a));
  const refsPubliees = new Set(publies.map((p) => p.ref));
  const designationLea = new Map(lea.map((a) => [a.reference, a.designation]));
  const noms = new Set<string>();
  publies.forEach((p) => { const d = designationLea.get(p.ref) || p.donnees?.designation; if (d) noms.add(nomAffiche(d)); });
  lea.forEach((a) => { if (!refsPubliees.has(a.reference) && ((a.stock_dispo || 0) > 0 || (a.stock_reel || 0) > 0) && a.designation) noms.add(nomAffiche(a.designation)); });

  // Noms auxquels il manque au moins une langue
  const existantes = await tout<{ cle: string; langue: string }>((de, a) => sb.from("site_traductions").select("cle, langue").eq("type", "produit").range(de, a));
  const parNom = new Map<string, Set<string>>();
  existantes.forEach((t) => { if (!parNom.has(t.cle)) parNom.set(t.cle, new Set()); parNom.get(t.cle)!.add(t.langue); });
  const manquants = [...noms].filter((n) => LANGUES.some((l) => !parNom.get(n)?.has(l))).slice(0, MAX_PAR_NUIT);

  let enregistres = 0; const erreurs: string[] = [];
  for (let i = 0; i < manquants.length; i += PAQUET) {
    const paquet = manquants.slice(i, i + PAQUET);
    try {
      const t = await traduirePaquet(paquet, cle);
      const lignes = paquet.flatMap((fr) => LANGUES
        .filter((l) => !parNom.get(fr)?.has(l) && typeof t[fr]?.[l] === "string" && t[fr][l].trim())
        .map((l) => ({ type: "produit", cle: fr, langue: l, texte: t[fr][l].trim(), source: "openai", maj: new Date().toISOString() })));
      if (lignes.length) {
        const { error } = await sb.from("site_traductions").upsert(lignes, { onConflict: "type,cle,langue" });
        if (error) throw error;
        enregistres += lignes.length;
      }
    } catch (e) { erreurs.push(String((e as Error).message).slice(0, 200)); }
  }
  // Descriptions (clé = référence) auxquelles il manque une langue
  const descExistantes = await tout<{ cle: string; langue: string }>((de, a) => sb.from("site_traductions").select("cle, langue").eq("type", "description").range(de, a));
  const parRef = new Map<string, Set<string>>();
  descExistantes.forEach((t) => { if (!parRef.has(t.cle)) parRef.set(t.cle, new Set()); parRef.get(t.cle)!.add(t.langue); });
  const descManquantes = publies.filter((p) => (p.donnees as { description?: string })?.description?.trim() && LANGUES.some((l) => !parRef.get(p.ref)?.has(l))).slice(0, MAX_DESCRIPTIONS);
  let descEnregistrees = 0;
  for (let i = 0; i < descManquantes.length; i += PAQUET_DESC) {
    const paquet = descManquantes.slice(i, i + PAQUET_DESC);
    try {
      const entree = Object.fromEntries(paquet.map((p) => [p.ref, (p.donnees as { description: string }).description]));
      const t = await traduirePaquet(entree as unknown as string[], cle, true);
      const lignes = paquet.flatMap((p) => LANGUES
        .filter((l) => !parRef.get(p.ref)?.has(l) && typeof t[p.ref]?.[l] === "string" && t[p.ref][l].trim())
        .map((l) => ({ type: "description", cle: p.ref, langue: l, texte: t[p.ref][l].trim(), source: "openai", maj: new Date().toISOString() })));
      if (lignes.length) {
        const { error } = await sb.from("site_traductions").upsert(lignes, { onConflict: "type,cle,langue" });
        if (error) throw error;
        descEnregistrees += lignes.length;
      }
    } catch (e) { erreurs.push(String((e as Error).message).slice(0, 200)); }
  }
  return Response.json({ noms: noms.size, a_traduire: manquants.length, traductions_enregistrees: enregistres, descriptions_a_traduire: descManquantes.length, descriptions_enregistrees: descEnregistrees, erreurs });
});
