// Connecteurs de logiciels de caisse : un par marque.
// Chacun sait (1) vérifier une clé API, (2) récupérer les ventes article par article depuis une date.
// Pour ajouter une caisse : écrire un objet { nom, verifier, ventes } et l'ajouter à CONNECTEURS.

export type Vente = { jour: string; code: string; quantite: number; montant_ttc: number | null };
export type Connecteur = {
  nom: string;
  verifier: (cle: string, boutique?: string | null) => Promise<void>;          // lève une erreur si la clé ne marche pas
  ventes: (cle: string, boutique: string | null, depuis: Date) => Promise<Vente[]>;
};

// ---------- Square (Square POS) : jeton d'accès « Access token » du tableau de bord Square Developer ----------
const SQ = "https://connect.squareup.com/v2";
const sqEntetes = (cle: string) => ({ Authorization: `Bearer ${cle}`, "Square-Version": "2024-10-17", "Content-Type": "application/json" });
async function sq(cle: string, chemin: string, corps?: unknown) {
  const r = await fetch(SQ + chemin, { method: corps ? "POST" : "GET", headers: sqEntetes(cle), body: corps ? JSON.stringify(corps) : undefined });
  if (!r.ok) throw new Error(`Square ${r.status} : ${(await r.text()).slice(0, 200)}`);
  return r.json();
}
const square: Connecteur = {
  nom: "Square",
  async verifier(cle) { await sq(cle, "/locations"); },
  async ventes(cle, boutique, depuis) {
    const lieux: string[] = boutique ? [boutique] : ((await sq(cle, "/locations")).locations || []).map((l: { id: string }) => l.id);
    const lignes: { jour: string; variation?: string; nom: string; quantite: number; montant: number | null }[] = [];
    for (let i = 0; i < lieux.length; i += 10) {
      let curseur: string | undefined;
      do {
        const r = await sq(cle, "/orders/search", {
          location_ids: lieux.slice(i, i + 10), limit: 500, cursor: curseur,
          query: { filter: { state_filter: { states: ["COMPLETED"] }, date_time_filter: { closed_at: { start_at: depuis.toISOString() } } }, sort: { sort_field: "CLOSED_AT" } },
        });
        for (const o of r.orders || []) for (const l of o.line_items || []) {
          lignes.push({ jour: String(o.closed_at || o.created_at).slice(0, 10), variation: l.catalog_object_id, nom: l.name || "",
            quantite: parseFloat(l.quantity) || 0, montant: l.gross_sales_money ? l.gross_sales_money.amount / 100 : null });
        }
        curseur = r.cursor;
      } while (curseur);
    }
    // Code-barres (UPC/EAN) ou SKU de chaque article vendu, depuis le catalogue Square
    const ids = [...new Set(lignes.map((l) => l.variation).filter(Boolean))] as string[];
    const codes = new Map<string, string>();
    for (let i = 0; i < ids.length; i += 1000) {
      const r = await sq(cle, "/catalog/batch-retrieve", { object_ids: ids.slice(i, i + 1000) });
      for (const ob of r.objects || []) { const v = ob.item_variation_data || {}; codes.set(ob.id, v.upc || v.sku || ""); }
    }
    return lignes.map((l) => ({ jour: l.jour, code: (l.variation && codes.get(l.variation)) || l.nom, quantite: l.quantite, montant_ttc: l.montant }))
      .filter((v) => v.code && v.quantite);
  },
};

export const CONNECTEURS: Record<string, Connecteur> = { square };

// Logiciels proposés aux clients : ceux qui ont un connecteur se branchent tout seuls,
// les autres sont enregistrés (« connecteur à faire ») pour que Jonas sache lesquels développer en priorité.
export const LOGICIELS = ["square", "sumup", "zettle", "lightspeed", "hiboutik", "tiller", "zelty", "cashpad", "autre"];
