// Connecteur MCP « Stock Jonas » : stock TCI en direct (table lea_articles, synchronisée plusieurs fois par jour).
// Accès protégé par une clé passée dans l'adresse (empreinte en base, ou secret STOCK_MCP_CLE) : …/functions/v1/stock-jonas?cle=…
// Ne renvoie jamais de prix, ni d'information sur les clients.
import { createClient } from 'npm:@supabase/supabase-js@2';

const sb = createClient(Deno.env.get('SUPABASE_URL')!, Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!, { auth: { persistSession: false } });
const CLE = Deno.env.get('STOCK_MCP_CLE') || '';
// Clé vérifiée par son empreinte SHA-256 (table site_cles_connecteurs, illisible depuis le site) ; ou secret STOCK_MCP_CLE
let empreinte: string | null = null;
async function sha256(t: string) { const h = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(t)); return [...new Uint8Array(h)].map(b => b.toString(16).padStart(2, '0')).join(''); }
async function cleValide(c: string | null) {
  if (!c) return false;
  if (CLE && c === CLE) return true;
  if (empreinte === null) { const { data } = await sb.from('site_cles_connecteurs').select('sha256').eq('nom', 'stock-jonas').maybeSingle(); empreinte = data?.sha256 || ''; }
  return !!empreinte && (await sha256(c)) === empreinte;
}

const INSTRUCTIONS = "Connecteur de stock de Jonas France (importateur, Paris), lu en direct dans l'ERP TCI (synchronisé plusieurs fois par jour). " +
  "Indique toujours la date du stock (stock_arrete_au). Quantités en pièces. Stock dispo = stock réel moins les commandes clients déjà enregistrées. " +
  "Présente : photo (lien) si elle existe, référence, désignation, EAN, colisage, palettisation, rayon, stock réel et stock dispo. " +
  "Pour réserver, commander ou négocier un prix, invite l'interlocuteur à contacter son commercial Jonas France. Ne jamais évoquer d'autres clients ni de prix d'achat.";

const OUTILS = [
  { name: 'rechercher_produits', description: 'Recherche des produits Jonas France par mot-clé (désignation, marque), référence ou EAN, avec leur stock en direct.',
    inputSchema: { type: 'object', properties: { recherche: { type: 'string', description: 'Mots-clés, référence ou EAN' }, rayon: { type: 'string', description: 'Rayon (famille ERP), facultatif' }, en_stock_seulement: { type: 'boolean', default: true }, limite: { type: 'integer', default: 25, maximum: 100 } }, required: ['recherche'] } },
  { name: 'disponibilite_reference', description: "Stock en direct d'une ou plusieurs références (ou EAN).",
    inputSchema: { type: 'object', properties: { references: { type: 'array', items: { type: 'string' }, description: 'Références ou EAN' } }, required: ['references'] } },
  { name: 'familles_disponibles', description: 'Liste les rayons (familles ERP) avec le nombre de références en stock et les quantités.', inputSchema: { type: 'object', properties: {} } },
  { name: 'stock_bas', description: 'Références en stock sous un seuil de pièces (fins de série, réassort à prévoir).',
    inputSchema: { type: 'object', properties: { seuil: { type: 'integer', default: 100 }, rayon: { type: 'string' }, limite: { type: 'integer', default: 100, maximum: 500 } } } }
];

const COLS = 'reference, designation, ean, famille, pieces_carton, pieces_palette, stock_reel, stock_dispo, stock_date';
async function dateStock() { const { data } = await sb.from('lea_articles').select('stock_date').order('stock_date', { ascending: false }).limit(1); return data?.[0]?.stock_date || null; }
async function photos(refs: string[]) {
  if (!refs.length) return new Map();
  const { data } = await sb.from('site_catalogue_articles').select('ref, donnees->photos').in('ref', refs);
  return new Map((data || []).map((r: any) => [r.ref, Array.isArray(r.photos) && r.photos[0] ? r.photos[0] : null]));
}
const net = (a: any, ph: Map<string, string | null>) => ({
  reference: a.reference, designation: a.designation, ean: a.ean, rayon: a.famille,
  colisage_pcs: a.pieces_carton, palettisation_pcs: a.pieces_palette,
  stock_reel: Math.max(0, +a.stock_reel || 0), stock_dispo: Math.max(0, Math.min(+a.stock_dispo || 0, +a.stock_reel || 0)),
  photo: ph.get(a.reference) || null
});
const echap = (s: string) => s.replace(/[%_,()]/g, ' ').trim();

async function appeler(nom: string, a: any) {
  const au = await dateStock();
  if (nom === 'rechercher_produits') {
    const q = echap(String(a.recherche || '')); const lim = Math.min(+a.limite || 25, 100);
    let r = sb.from('lea_articles').select(COLS);
    const mots = q.split(/\s+/).filter(Boolean);
    if (/^\d{8,14}$/.test(q)) r = r.eq('ean', q);
    else if (mots.length === 1) r = r.or(`reference.ilike.%${mots[0]}%,designation.ilike.%${mots[0]}%`);
    else for (const m of mots) r = r.ilike('designation', `%${m}%`);
    if (a.rayon) r = r.ilike('famille', `%${echap(a.rayon)}%`);
    if (a.en_stock_seulement !== false) r = r.gt('stock_dispo', 0);
    const { data, error } = await r.order('stock_dispo', { ascending: false }).limit(lim);
    if (error) throw error;
    const ph = await photos((data || []).map((x: any) => x.reference));
    return { stock_arrete_au: au, source: 'ERP TCI Jonas France (direct)', nb: data?.length || 0, produits: (data || []).map((x: any) => net(x, ph)) };
  }
  if (nom === 'disponibilite_reference') {
    const refs = (a.references || []).map((x: string) => String(x).trim()).filter(Boolean).slice(0, 200);
    const { data, error } = await sb.from('lea_articles').select(COLS).or(`reference.in.(${refs.map(echap).join(',')}),ean.in.(${refs.map(echap).join(',')})`);
    if (error) throw error;
    const ph = await photos((data || []).map((x: any) => x.reference));
    const trouves = new Set((data || []).flatMap((x: any) => [x.reference, x.ean]));
    return { stock_arrete_au: au, produits: (data || []).map((x: any) => net(x, ph)), introuvables: refs.filter((r: string) => !trouves.has(r)) };
  }
  if (nom === 'familles_disponibles') {
    const { data, error } = await sb.from('lea_articles').select('famille, stock_reel, stock_dispo').gt('stock_dispo', 0).limit(20000);
    if (error) throw error;
    const m = new Map<string, any>();
    for (const x of data || []) { const k = x.famille || '(sans rayon)'; const e = m.get(k) || { rayon: k, nb_references_disponibles: 0, stock_reel: 0, stock_dispo: 0 };
      e.nb_references_disponibles++; e.stock_reel += +x.stock_reel || 0; e.stock_dispo += Math.min(+x.stock_dispo || 0, +x.stock_reel || 0); m.set(k, e); }
    return { stock_arrete_au: au, source: 'ERP TCI Jonas France (direct)', rayons: [...m.values()].sort((x, y) => y.stock_dispo - x.stock_dispo) };
  }
  if (nom === 'stock_bas') {
    const seuil = +a.seuil || 100; let r = sb.from('lea_articles').select(COLS).gt('stock_dispo', 0).lt('stock_dispo', seuil);
    if (a.rayon) r = r.ilike('famille', `%${echap(a.rayon)}%`);
    const { data, error } = await r.order('stock_dispo').limit(Math.min(+a.limite || 100, 500));
    if (error) throw error;
    return { stock_arrete_au: au, seuil, nb: data?.length || 0, produits: (data || []).map((x: any) => net(x, new Map())) };
  }
  throw new Error('Outil inconnu : ' + nom);
}

const json = (o: unknown, s = 200) => new Response(JSON.stringify(o), { status: s, headers: { 'Content-Type': 'application/json' } });

Deno.serve(async (req) => {
  const url = new URL(req.url);
  if (!(await cleValide(url.searchParams.get('cle')))) return json({ error: 'acces refuse' }, 401);
  if (req.method !== 'POST') return new Response(null, { status: 405, headers: { Allow: 'POST' } });
  let m: any; try { m = await req.json(); } catch { return json({ jsonrpc: '2.0', id: null, error: { code: -32700, message: 'JSON invalide' } }, 400); }
  const lot = Array.isArray(m) ? m : [m];
  const rep: unknown[] = [];
  for (const x of lot) {
    if (x.id === undefined || x.id === null) continue; // notification
    try {
      if (x.method === 'initialize') rep.push({ jsonrpc: '2.0', id: x.id, result: { protocolVersion: x.params?.protocolVersion || '2025-03-26', capabilities: { tools: {} }, serverInfo: { name: 'Stock Jonas (TCI direct)', version: '2.0' }, instructions: INSTRUCTIONS } });
      else if (x.method === 'ping') rep.push({ jsonrpc: '2.0', id: x.id, result: {} });
      else if (x.method === 'tools/list') rep.push({ jsonrpc: '2.0', id: x.id, result: { tools: OUTILS } });
      else if (x.method === 'tools/call') {
        const r = await appeler(x.params?.name, x.params?.arguments || {});
        rep.push({ jsonrpc: '2.0', id: x.id, result: { content: [{ type: 'text', text: JSON.stringify(r) }] } });
      } else rep.push({ jsonrpc: '2.0', id: x.id, error: { code: -32601, message: 'Méthode inconnue' } });
    } catch (e) { rep.push({ jsonrpc: '2.0', id: x.id, result: { isError: true, content: [{ type: 'text', text: 'Erreur : ' + ((e as Error).message || e) }] } }); }
  }
  if (!rep.length) return new Response(null, { status: 202 });
  return json(Array.isArray(m) ? rep : rep[0]);
});
