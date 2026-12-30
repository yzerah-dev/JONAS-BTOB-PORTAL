/* =========================================================
   Jonas International — Site de commande B2B
   Application en JavaScript natif, sans dépendance.

   - Les données viennent de produits.json (à régénérer chaque
     soir à 20 h depuis l'ERP).
   - Le routage se fait par l'ancre de l'URL (#/rayon/menage…),
     ce qui permet d'héberger le site sur n'importe quel serveur
     de fichiers statiques.
   - Le panier est gardé en mémoire (variable `panier`).
   ========================================================= */
(function () {
  'use strict';

  /* ---------- Réglages à adapter ---------- */
  const CONFIG = {
    // Numéro WhatsApp du commercial, au format international sans « + » (ex. 33612345678).
    numeroWhatsApp: '[NUMÉRO]',
    // Groupes de clients (catégories ERP) qui voient la marge magasin ; modifiable dans l'admin
    categoriesAvecMarge: ['1MGSA', '2CGSA', '4BOOM', 'BOM25'],
    // Arrivages : réservés à ces groupes de clients (réglage dans l'admin › Ports & clients ; enregistré aussi dans Supabase)
    arrivagesCategories: ['2CGSA'],
    // Franco par livraison (€ HT) : montant par défaut si le groupe du client n'en a pas (admin › Ports & clients ; enregistré dans Supabase)
    francoDefaut: 2500,
    // Délai de livraison : au plus tôt J+5 jours ouvrés après la validation du panier (ou après l'arrivée pour un panier arrivage)
    delaiLivraisonOuvres: 5,
    // Direct Usine : saisons et thématiques proposées (filtres et admin) ; « prêt à charger » = chargement sous N jours après commande
    saisonsFob: ['Toute l\'année', 'Printemps', 'Été', 'Rentrée', 'Halloween', 'Noël', 'Saint-Valentin', 'Pâques', 'Ramadan', 'Fête des mères'],
    thematiquesFob: ['Cuisine pratique', 'Rangement', 'Entretien', 'Salle de bain', 'Déco', 'Jardin & extérieur', 'Fête & réception', 'Hygiène & beauté', 'Bricolage', 'Jouets & loisirs', 'Textile maison', 'Animaux'],
    joursPretACharger: 30,
    // CIF Trade Pal : précommande à la palette (produits FOB), livraison sur palette 3 à 6 mois ; minimum 1 conteneur 40' HC par port
    cif: { palettesConteneur: 24, delaiMinMois: 3, delaiMaxMois: 6 },
    // Créneau de livraison proposé au client (heure minimale et maximale, par pas de 30 min)
    heuresLivraison: { de: '08:00', a: '17:00' },
    // Rayons qui ont une bannière photo (images/rayons/<id>-ordinateur.jpg et -telephone.jpg, voir tools/bannieres_rayons.py)
    bannieresRayons: ['menage', 'maison', 'cuisine', 'beaute', 'textile', 'epicerie', 'bagagerie', 'bazar', 'loisirs', 'divers'],
    // Photos HD de secours quand les photos Supabase sont bloquées (aperçu claude.ai) : voir tools/photos_apercu.py
    dossierPhotosApercu: 'data/hd/',
    // E-mails du pied de page (laisser vide pour ne pas les afficher)
    contacts: { 'Livraison': '', 'SAV': '', 'Service client': '' },
    // Remise palette : prix palette = prix colis unitaire × 0,95.
    coefPalette: 0.95,
    // Truck Pal (camion mixte) : encore −5 % sur le prix palette ; minimum 1 camion mixte complet (palettesParCamion)
    coefTruckPal: 0.95,
    // Camion complet : nombre de palettes par camion (semi-remorque 13,6 m), sauf valeur propre au produit.
    palettesParCamion: 33,
    // Mode Trade Truck (camion complet) : désactivé pour l'instant. Passer à true pour le réafficher.
    tradeTruckActif: false,
    // TVA utilisée pour calculer la marge à partir du PVC TTC.
    tva: 0.20,
    // Durée d'affichage de chaque visuel du carrousel (ms).
    dureeCarrousel: 5000,
    // Catalogue de l'ERP : URL de la Web App Apps Script (…/exec?cle=…&categorie=…)
    // ou fichier JSON au même format. Vide = catalogue de démonstration (produits.json).
    // data/catalogue-erp.json = catalogue généré par tools/sync_erp.py (exports XML de l'ERP).
    // Ce fichier contient vos prix et votre stock : il n'est PAS versionné (dépôt public).
    sourceCatalogue: 'data/catalogue-erp.json',
    // Prix de toutes les grilles tarifaires (contrôle dans le back-office uniquement) : voir tools/sync_erp.py --grilles
    sourceGrilles: 'data/grilles-erp.json',
    // Arrivages prévus (base Supabase lea_arrivages, voir tools/arrivages.sql)
    sourceArrivages: 'data/arrivages.json',
    // Showroom : adresse et horaires affichés sur la page d'accueil (demande de rendez-vous)
    showroom: { adresse: '189 rue d\'Aubervilliers, 75018 Paris', horaires: 'Du lundi au samedi, sur rendez-vous' },
    // Stock du soir lu en direct dans Supabase (fonction stock_du_jour, sans aucun prix)
    stockEnDirect: true,
    // Photos lues en direct dans Supabase (fonction photos_du_jour, table lea_photos)
    photosEnDirect: true,
    // Adresse qui reçoit les exports de caisse envoyés automatiquement par les clients (à créer, voir docs/SORTIES-CAISSE.md)
    emailSortiesCaisse: 'caisse@jonas-france.com',
    // Connexion administrateur : Supabase Auth (Google) + fonctions réservées (supabase/admin.sql)
    supabase: { url: 'https://rozamuriipitypwykvxv.supabase.co', cle: 'sb_publishable_cGrLJNSWNGdHvFD4Hq-Kyw_v0u5klOa' },
    // Produit hors stock affiché « Rupture » (permanent) ou masqué hors FOB (non permanent),
    // tant que l'ERP ne fournit pas l'information.
    permanentParDefaut: false,
    // Panier de départ (démo) : 2 colis de vinaigre = 16,80 € HT, comme sur la maquette.
    panierInitial: [{ ref: 'MG076', type: 'colis', qte: 2 }],
    // Historique client utilisé par « Réassort Express » (démo, à brancher sur l'ERP).
    historique: [
      { ref: 'MG076', type: 'colis', qte: 4 },
      { ref: '12385', type: 'colis', qte: 2 },
      { ref: '18885', type: 'colis', qte: 3 },
      { ref: '2748', type: 'colis', qte: 2 },
      { ref: '2750', type: 'colis', qte: 1 }
    ],
    // Reliquats (démo, à brancher sur l'ERP).
    reliquats: [
      { ref: '2752', commande: 'CDE-[N°]', colis: 3, prevu: 'Prochain arrivage' },
      { ref: 'JO077', commande: 'CDE-[N°]', colis: 2, prevu: 'Prochain arrivage' }
    ]
  };

  /* ---------- État de l'application ---------- */
  let data = null;               // contenu de produits.json
  let historique = [];           // commandes passées du client (historique.json)
  let produitsParRef = new Map(); // accès rapide par référence
  const panier = new Map();      // clé « REF|colis », « REF|palette » ou « REF|camion » → quantité
  let rerendreListe = null;      // redessine la liste affichée (après un changement de mode)

  /**
   * Modes d'achat :
   * - standard : au colis ou à la palette ;
   * - tradepal : uniquement à la palette ;
   * - camion   : uniquement au camion complet (MOQ 1 camion), produits éligibles seulement.
   */
  const MODES = {
    standard: { titre: 'Réassort', sous: 'Colis & palette · J+5' },
    tradepal: { titre: 'Truck Pal', sous: 'Camion mixte · stock France · J+5' },
    cif: { titre: 'Palette Import', sous: 'Asie · 3 à 6 mois · CIF' },
    camion: { titre: 'Trade Truck', sous: 'Camion' },
    fob: { titre: 'Direct Usine', sous: 'Conteneur · FOB Asie · en $' }
  };
  let modeAchat = 'standard';
  let pageProduitsCourante = false; // la page affichée est-elle une liste de produits ?

  /** Barre fixe du bas (téléphone) : panier en € ou conteneur FOB selon le mode. */
  function majBarres() {
    const fobVisible = pageProduitsCourante && modeAchat === 'fob';
    $('#cart-bar').hidden = !pageProduitsCourante || fobVisible;
    $('#fob-bar').hidden = !fobVisible;
    document.body.classList.toggle('has-cart-bar', pageProduitsCourante);
    if (fobVisible) majBarreFob();
  }
  let minuterieCarrousel = null;

  const $ = (sel, root = document) => root.querySelector(sel);
  const app = $('#app');

  /* =========================================================
     Outils de calcul et de mise en forme
     ========================================================= */
  const fmtEuro = new Intl.NumberFormat('fr-FR', { style: 'currency', currency: 'EUR' });

  /** Affiche un prix, ou « Sur demande » si la donnée manque. */
  function prix(n) {
    return n == null ? (prixMasques() ? 'Prix réservés aux clients connectés' : 'Sur demande') : fmtEuro.format(n);
  }
  /** Prix à la pièce pour les blocs d'achat : « 0,70 €/pce », ou « Prix sur demande ». */
  function prixPce(n) {
    if (n == null && prixMasques()) return '<a class="prix-na prix-cache" href="#/compte">🔒 Prix clients</a>';
    return n == null ? '<span class="prix-na">Prix sur demande</span>' : `${fmtEuro.format(n)}<small>/pce</small>`;
  }
  /** Prix masqués aux visiteurs non connectés (sauf administrateur et aperçu admin). */
  const prixMasques = () => !['connecte', 'admin'].includes(compte.etat) && !apercuSansConnexion() && !apercuClient() && !clientApercu;
  /** Bloc d'achat d'un visiteur : invitation à se connecter. */
  const blocConnexionPrix = () => `
          <div class="buy buy--single"><a class="buy-login" href="#/compte">🔒 <span><strong>Connectez-vous pour voir vos prix</strong><small>et commander en colis ou palette</small></span></a></div>`;

  /** Affiche un nombre de pièces (1 152), ou « — » si la donnée manque. */
  function pieces(n) {
    return n == null ? '—' : n.toLocaleString('fr-FR');
  }
  /** « Réf. 12385 · EAN 3257… » (sans EAN s'il manque). */
  const refEtEan = p => `Réf. ${esc(p.ref)}${p.ean ? ` · EAN ${esc(p.ean)}` : ''}`;
  /** PVC conseillé + badge de marge magasin (argument de vente) ; rien si le PVC est inconnu. */
  function lignePvc(p) {
    if (p.pvc == null) return '';
    return `<p class="card__pvc"><span>PVC conseillé <strong>${prix(p.pvc)}</strong></span></p>`;
  }

  /** Date d'arrivée lisible : « 3 févr. 2027 » ; null = à confirmer. */
  const fmtDateArr = iso => iso ? new Date(iso + 'T12:00:00').toLocaleDateString('fr-FR', { day: 'numeric', month: 'short', year: 'numeric' }) : null;
  /** Date d'arrivée exploitable : une date passée (retard fournisseur) devient « à confirmer ». */
  const arrivageDate = a => a?.date && a.date >= new Date().toISOString().slice(0, 10) ? a.date : null;
  /** En route avec une date prévue passée depuis 45 jours au plus : arrive d'un jour à l'autre (au-delà, date non fiable). */
  const arrivageImminent = a => !!(a?.date && a.enRoute && !arrivageDate(a) && a.date >= new Date(Date.now() - 45 * 864e5).toISOString().slice(0, 10));
  /** Ligne « Arrivage prévu » sur les cartes et la fiche. */
  function ligneArrivage(p, court = false) {
    const a = p.arrivage;
    if (!a) return '';
    const quand = arrivageDate(a) ? fmtDateArr(a.date) : null;
    const imminent = arrivageImminent(a);
    return `<p class="arrivage ${a.enRoute ? 'arrivage--route' : ''}">${ICONES.camion}<span>${a.enRoute ? 'En route' : 'Commandé'} · ${quand ? `arrivée ${quand}` : imminent ? 'arrivée imminente' : 'date à confirmer'}${court ? '' : ` · ${pieces(a.qte)} pcs`}</span></p>`;
  }

  /** Prix palette = prix colis × 0,95, arrondi au centime (calcul en centimes pour éviter les erreurs d'arrondi). */
  /** Remise palette par défaut (%) : réglage admin (Supabase), sinon CONFIG.coefPalette. */
  const remisePalette = () => +(compte.remisePalette ?? pres.remisePalette ?? Math.round((1 - CONFIG.coefPalette) * 1000) / 10);
  const coefPal = () => 1 - remisePalette() / 100;
  /** Prix palette : saisi dans l'admin pour le produit (et le groupe), sinon prix colis − remise palette par défaut. */
  function prixPalette(p) {
    if (p.prixPalette != null) return p.prixPalette;
    if (p.prixUnitaire == null) return null;
    return Math.round(Math.round(p.prixUnitaire * 100) * coefPal()) / 100;
  }

  /** Prix Truck Pal = prix palette × 0,95 (camion mixte), arrondi au centime. */
  function prixTruckPal(p) {
    const pp = prixPalette(p);
    return pp == null ? null : Math.round(Math.round(pp * 100) * CONFIG.coefTruckPal) / 100;
  }

  /** Camion complet : palettes par camion et pièces par camion. */
  function palettesCamion(p) {
    return p.palettesParCamion ?? CONFIG.palettesParCamion;
  }
  function piecesCamion(p) {
    return p.piecesPalette == null ? null : palettesCamion(p) * p.piecesPalette;
  }

  /** Pièces et prix unitaire d'une unité de vente (colis, palette ou camion). */
  function unite(p, type) {
    if (type === 'colis') return { nbPieces: p.piecesColis, pu: p.prixUnitaire };
    if (type === 'palette') return { nbPieces: p.piecesPalette, pu: prixPalette(p) };
    if (type === 'cif') return { nbPieces: piecesPaletteCif(p), pu: p.cif?.prix ?? null };
    if (type === 'truck') return { nbPieces: p.piecesPalette, pu: prixTruckPal(p) };
    return { nbPieces: piecesCamion(p), pu: p.prixCamion ?? null };
  }

  /** Marge magasin (%) = (PVC HT − prix d'achat) / PVC HT. */
  /** Marge magasin (%) entre le PVC conseillé HT et le prix d'achat payé (colis par défaut, ou palette / camion). */
  function marge(p, prixPaye = p.prixUnitaire) {
    if (p.pvc == null || prixPaye == null) return null;
    const pvcHT = p.pvc / (1 + CONFIG.tva);
    return ((pvcHT - prixPaye) / pvcHT) * 100;
  }
  /** Cartouche « Marge xx,x % » à placer dans le bloc colis, palette ou camion. */
  /** La marge n'est présentée qu'à certains groupes de clients (réglable dans l'admin → Ports & clients). */
  /** Arrivages réservés à certains groupes : l'équipe Jonas les voit toujours (hors aperçu « comme un client »). */
  const arrivagesVisibles = () => {
    if (!clientApercu && (compte.etat === 'admin' || apercuSansConnexion())) return true;
    if (!clientApercu && data.arrivagesAutorise != null) return data.arrivagesAutorise; // décidé par Supabase pour le client connecté
    return (pres.arrivagesCategories || CONFIG.arrivagesCategories || []).includes(clientCourant()?.categorie);
  };
  const margeVisible = () => (pres.categoriesAvecMarge || CONFIG.categoriesAvecMarge || []).includes(clientCourant()?.categorie);
  function pastilleMarge(p, prixPaye) {
    if (!margeVisible()) return '';
    const m = marge(p, prixPaye);
    // Marge nulle ou négative = prix conseillé incohérent dans l'ERP : on n'affiche rien
    return m == null || m <= 0 ? '' : `<span class="marge marge--bloc">Marge ${m.toLocaleString('fr-FR', { minimumFractionDigits: 1, maximumFractionDigits: 1 })} %</span>`;
  }

  /**
   * Le produit peut-il être ajouté au colis / à la palette / au camion ?
   * La rupture de stock (produit permanent affiché « Rupture ») et la rupture palette
   * bloquent l'ajout. Un produit dont le prix ou le colisage manque reste commandable :
   * sa ligne est marquée « prix à confirmer ».
   */
  /* ---------- CIF Trade Pal ---------- */
  const reglagesCif = () => ({ ...CONFIG.cif, ...(pres.cif || {}), ...(!clientApercu && compte.cifReglages ? compte.cifReglages : {}) });
  const piecesPaletteCif = p => p?.cif?.pal || p?.piecesPalette || null;
  /** Produit FOB avec un prix CIF et une palettisation : commandable en CIF Trade Pal. */
  const cifDispo = p => !!(p?.fob && p.cif?.prix > 0 && piecesPaletteCif(p));
  const cifAutorise = () => fobAutorise();
  /** Livraison estimée : entre M+3 et M+6 à partir d'aujourd'hui. */
  function fourchetteCif() {
    const r = reglagesCif(), d = n => { const x = new Date(); x.setMonth(x.getMonth() + n); return x.toLocaleDateString('fr-FR', { month: 'long', year: 'numeric' }); };
    return `entre ${d(r.delaiMinMois)} et ${d(r.delaiMaxMois)}`;
  }

  function peutAjouter(p, type) {
    if (type === 'cif') return cifAutorise() && cifDispo(p);
    if (p.enStock === false && !precommandable(p)) return false;
    if (type === 'camion' && !(CONFIG.tradeTruckActif && !!p.eligibleCamion)) return false;
    if (type !== 'colis' && type !== 'camion' && !p.paletteDisponible) return false; // palette et truck (camion mixte)
    return maxUnites(p, type) >= 1; // il reste du stock pour au moins une unité de plus
  }

  /* ---------- Plafond de stock : on ne commande jamais plus que le stock disponible Jonas ----------
     Toutes les lignes d'un même produit comptent (colis, palette, Truck Pal, camion). Précommande : plafond = quantité attendue.
     Palette Import et Direct Usine (fabrication) : pas de plafond. */
  const TYPES_STOCK = ['colis', 'palette', 'truck', 'camion'];
  function stockPlafond(p) {
    if (!p) return null;
    if (precommandable(p)) return p.arrivage?.qte > 0 ? +p.arrivage.qte : null;
    return p.stockDispo != null ? Math.max(0, +p.stockDispo) : null;
  }
  /** Pièces de ce produit déjà au panier, hors la ligne « type » (si donnée). */
  const piecesAuPanier = (p, sauf = null) => TYPES_STOCK.filter(t => t !== sauf).reduce((tot, t) => tot + (panier.get(p.ref + '|' + t) || 0) * (unite(p, t).nbPieces || 0), 0);
  /** Nombre maximal d'unités (colis, palettes…) possible sur la ligne « type », compte tenu des autres lignes. */
  function maxUnites(p, type) {
    return qteMaxLigne(p, type) - (panier.get(p.ref + '|' + type) || 0);
  }
  /** Quantité maximale autorisée sur la ligne (déjà au panier + reste disponible). */
  function qteMaxLigne(p, type) {
    if (!TYPES_STOCK.includes(type)) return Infinity;
    const plafond = stockPlafond(p), n = unite(p, type).nbPieces;
    if (plafond == null || !n) return Infinity;
    return Math.max(0, Math.floor((plafond - piecesAuPanier(p, type)) / n));
  }
  /** Ramène tout le panier dans la limite du stock (stock rafraîchi, panier enregistré relu) ; renvoie les produits réduits. */
  function limiterPanierAuStock() {
    const reduits = [];
    for (const [cle, q] of [...panier]) {
      const [ref, type] = cle.split('|'), p = produitsParRef.get(ref);
      if (!p || !TYPES_STOCK.includes(type)) continue;
      let max = qteMaxLigne(p, type);
      if (type === 'colis') max = ajusterColis(p, max, -1);
      if (q > max) { if (max > 0) panier.set(cle, max); else panier.delete(cle); reduits.push(p); }
    }
    return reduits;
  }

  /** Produit en rupture mais attendu (arrivage visible par ce client) : commandable pour une livraison après l'arrivée. */
  const precommandable = p => !!(p && p.enStock === false && p.arrivage && !p.fobSeulement);

  /* ---------- Multi-panier : un panier stock et un panier par arrivage ----------
     - Panier stock : produits en stock ; le client valide sa date de livraison, au plus tôt J+5 jours ouvrés
       après la validation du panier.
     - Paniers arrivage : produits attendus, un panier par date d'arrivée ; livraison au plus tôt J+5 jours ouvrés
       après l'arrivée (date à confirmer si l'arrivée n'est pas datée).
     Chaque panier est une livraison : il doit atteindre le franco du groupe du client et se valide séparément. */
  const datesLivraison = new Map(); // clé de panier → date ISO de livraison choisie et validée par le client
  const creneaux = new Map();       // clé de panier → { debut: 'HH:MM', fin: 'HH:MM', hayon: true | false } (choix obligatoires)
  /** Créneau complet : heure minimale < heure maximale et hayon renseigné (oui ou non). */
  function creneauValide(k) {
    const c = creneaux.get(k) || {};
    const h = CONFIG.heuresLivraison; // heures hors plage (ancien réglage) : à ressaisir
    return { ...c, heures: !!(c.debut && c.fin && c.debut < c.fin && c.debut >= h.de && c.fin <= h.a), hayonOk: typeof c.hayon === 'boolean' };
  }
  const libelleCreneau = c => `${c.debut ? c.debut.replace(':', 'h') : '?'}–${c.fin ? c.fin.replace(':', 'h') : '?'}${typeof c.hayon === 'boolean' ? ` · hayon ${c.hayon ? 'oui' : 'non'}` : ''}`;
  let panierActif = null;           // onglet affiché dans le tiroir
  const isoLocal = d => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
  const aujourdhui = () => isoLocal(new Date());
  /** Jours fériés français (fixes + Pâques, Ascension, Pentecôte). */
  const cacheFeries = {};
  function joursFeries(an) {
    if (cacheFeries[an]) return cacheFeries[an];
    const a = an % 19, b = Math.floor(an / 100), c = an % 100, d = Math.floor(b / 4), e = b % 4, f = Math.floor((b + 8) / 25),
      g = Math.floor((b - f + 1) / 3), h = (19 * a + b - d - g + 15) % 30, i = Math.floor(c / 4), k = c % 4,
      l = (32 + 2 * e + 2 * i - h - k) % 7, m = Math.floor((a + 11 * h + 22 * l) / 451),
      mois = Math.floor((h + l - 7 * m + 114) / 31), jour = ((h + l - 7 * m + 114) % 31) + 1;
    const dec = n => isoLocal(new Date(an, mois - 1, jour + n)); // n jours après Pâques
    return (cacheFeries[an] = new Set([`${an}-01-01`, `${an}-05-01`, `${an}-05-08`, `${an}-07-14`, `${an}-08-15`, `${an}-11-01`, `${an}-11-11`, `${an}-12-25`, dec(1), dec(39), dec(50)]));
  }
  const estOuvre = iso => { const d = new Date(iso + 'T12:00:00'), j = d.getDay(); return j !== 0 && j !== 6 && !joursFeries(d.getFullYear()).has(iso); };
  /** n jours ouvrés après une date (ISO). */
  function ajouterOuvres(iso, n) {
    const d = new Date(iso + 'T12:00:00');
    while (n > 0) { d.setDate(d.getDate() + 1); if (estOuvre(isoLocal(d))) n--; }
    return isoLocal(d);
  }
  /** Premier jour ouvré à partir d'une date (incluse). */
  function prochainOuvre(iso) { let x = iso; while (!estOuvre(x)) x = isoLocal(new Date(new Date(x + 'T12:00:00').getTime() + 864e5)); return x; }
  const delaiOuvres = () => CONFIG.delaiLivraisonOuvres ?? 5;

  /** Panier d'une ligne : « stock », « arr:AAAA-MM-JJ », « arr:imminent » ou « arr:? » (date d'arrivée à confirmer). */
  function panierDeLigne(cle) {
    const p = produitsParRef.get(cle.split('|')[0]);
    if (cle.endsWith('|cif')) return 'cif:' + (p?.fob?.port || '?');
    if (cle.endsWith('|truck')) return 'truck';
    if (!precommandable(p)) return 'stock';
    const d = arrivageDate(p.arrivage);
    return d ? 'arr:' + d : arrivageImminent(p.arrivage) ? 'arr:imminent' : 'arr:?';
  }
  /** Première date de livraison possible d'un panier (null = arrivée non datée). */
  function dateMinPanier(k) {
    if (k.startsWith('cif:')) return null; // CIF : livraison estimée 3 à 6 mois, pas de date à choisir
    if (k === 'stock' || k === 'truck' || k === 'arr:imminent') return ajouterOuvres(aujourdhui(), delaiOuvres());
    if (k === 'arr:?') return null;
    const arr = k.slice(4);
    return ajouterOuvres(arr > aujourdhui() ? arr : aujourdhui(), delaiOuvres());
  }
  const titrePanier = k => k === 'stock' ? 'Panier stock' : k === 'truck' ? 'Panier Truck Pal' : k === 'arr:imminent' ? 'Panier arrivage · imminent'
    : k === 'arr:?' ? 'Panier arrivage · date à confirmer' : k === 'fob' ? 'Direct Usine'
    : k.startsWith('cif:') ? `Panier Import · ${nomPort(k.slice(4) === '?' ? null : k.slice(4))}` : `Panier arrivage · ${fmtDateArr(k.slice(4))}`;
  /** Date validée d'un panier si elle est toujours possible (jour ouvré, pas avant le minimum). */
  function dateValidee(k) {
    const d = datesLivraison.get(k), min = dateMinPanier(k);
    return d && min && d >= min && estOuvre(d) ? d : null;
  }
  /** Franco par livraison (€ HT) du groupe du client. */
  function francoClient() {
    if (!clientApercu && compte.etat === 'connecte' && compte.franco != null) return +compte.franco || 0;
    const f = pres.franco || {}, cat = clientCourant()?.categorie;
    return +(f.groupes?.[cat] ?? f.defaut ?? CONFIG.francoDefaut) || 0;
  }
  /** Paniers (hors FOB) : stock d'abord, puis arrivages par date ; montant HT, manque pour le franco, date. */
  function paniersListe() {
    const groupes = new Map();
    for (const [cle, qte] of panier) {
      const k = panierDeLigne(cle);
      if (!groupes.has(k)) groupes.set(k, { cle: k, lignes: [], montant: 0 });
      const g = groupes.get(k), [ref, type] = cle.split('|');
      g.lignes.push([cle, qte]);
      g.montant += montantLigne(produitsParRef.get(ref), type, qte) || 0;
    }
    const franco = francoClient(), rang = k => k === 'stock' ? '0' : k === 'truck' ? '05' : k === 'arr:imminent' ? '1' : k === 'arr:?' ? '8' : k.startsWith('cif:') ? '9' + k : '2' + k;
    return [...groupes.values()].sort((a, b) => rang(a.cle).localeCompare(rang(b.cle))).map(g => {
      if (g.cle.startsWith('cif:')) {
        // CIF : pas de franco ni de date ; minimum 1 conteneur 40' HC complet par port
        const cap = reglagesCif().palettesConteneur, palettes = g.lignes.reduce((t, [, q]) => t + q, 0);
        return { ...g, montant: Math.round(g.montant * 100) / 100, manque: 0, min: null, date: null, cif: true, palettes, cap,
          creneau: { heures: true, hayonOk: true }, pret: palettes >= cap };
      }
      const montant = Math.round(g.montant * 100) / 100, min = dateMinPanier(g.cle), date = dateValidee(g.cle);
      const manque = Math.max(0, Math.round((franco - montant) * 100) / 100);
      // Validable : franco atteint et date choisie (sauf arrivée non datée : date confirmée par le commercial)
      const cr = creneauValide(g.cle);
      if (g.cle === 'truck') {
        // Truck Pal : pas de franco, minimum 1 camion mixte complet ; date, créneau et hayon comme le stock
        const cap = CONFIG.palettesParCamion, palettes = g.lignes.reduce((t, [, q]) => t + q, 0);
        return { ...g, montant, manque: 0, min, date, creneau: cr, truck: true, palettes, cap, pret: palettes >= cap && !!date && cr.heures && cr.hayonOk };
      }
      return { ...g, montant, manque, min, date, creneau: cr, pret: !manque && !!(date || !min) && cr.heures && cr.hayonOk };
    });
  }

  /** Montant d'une ligne de panier, ou null si le prix ou le nombre de pièces manque. */
  function montantLigne(p, type, qte) {
    const { nbPieces, pu } = unite(p, type);
    if (nbPieces == null || pu == null) return null;
    return qte * nbPieces * pu;
  }

  /**
   * Total du panier = Σ colis × pièces/colis × prix unitaire + Σ palettes × pièces/palette × prix palette.
   * Les lignes sans prix connu ne sont pas comptées : elles sont signalées à part (aConfirmer).
   */
  function totalPanier() {
    let total = 0, aConfirmer = 0;
    for (const [cle, qte] of panier) {
      const [ref, type] = cle.split('|');
      const m = montantLigne(produitsParRef.get(ref), type, qte);
      if (m == null) aConfirmer++; else total += m;
    }
    return { total: Math.round(total * 100) / 100, aConfirmer };
  }

  function comptePanier() {
    let colis = 0, palettes = 0, camions = 0, pcs = 0;
    for (const [cle, qte] of panier) {
      if (cle.endsWith('|colis')) { colis += qte; pcs += qte * (produitsParRef.get(cle.split('|')[0])?.piecesColis || 0); }
      else if (cle.endsWith('|palette') || cle.endsWith('|cif') || cle.endsWith('|truck')) palettes += qte;
      else camions += qte;
    }
    return { colis, palettes, camions, pcs };
  }

  /** Libellé d'une quantité : en pièces pour la vente au colis (le panier reste stocké en colis), en palettes / camions sinon. */
  function libelleQuantite(qte, type, p = null) {
    if (type === 'colis') return p?.piecesColis ? `${pieces(qte * p.piecesColis)} pcs` : `${qte} colis`;
    if (type === 'camion') return `${qte} camion${qte > 1 ? 's' : ''}`;
    return `${qte} palette${qte > 1 ? 's' : ''}${type === 'cif' ? ' Import' : type === 'truck' ? ' Truck Pal' : ''}`;
  }

  /* =========================================================
     Connexion au catalogue de l'ERP
     Le connecteur Apps Script (tools/apps-script) publie chaque nuit
     articles, familles, stock, prix de vente et photos. On le convertit
     ici au format du site ; les données du kit (photos locales, PVC,
     documents, FOB d'exemple…) complètent ce que l'ERP ne fournit pas.
     ========================================================= */

  /** Rayons du site = super-familles de l'ERP (préfixe du code famille). */
  const RAYONS_ERP = [
    { id: 'menage', nom: 'Ménage', prefixe: '2502' },
    { id: 'maison', nom: 'Maison', prefixe: '2501' },
    { id: 'cuisine', nom: 'Cuisine', prefixe: '2503' },
    { id: 'beaute', nom: 'Beauté', prefixe: '2504' },
    { id: 'textile', nom: 'Textile', prefixe: '2505', motsCles: /FEMME|HOMME|ENFANT|TEXTILE/ },
    { id: 'epicerie', nom: 'Épicerie', prefixe: '2506' },
    { id: 'bagagerie', nom: 'Bagagerie', prefixe: '2507' },
    { id: 'bazar', nom: 'Bazar', prefixe: '2508' },
    { id: 'loisirs', nom: 'Loisirs', prefixe: '2509' },
    { id: 'divers', nom: 'Matériel magasin', prefixe: null }
  ];

  const PETITS_MOTS = new Set(['de', 'du', 'des', 'la', 'le', 'les', 'et', 'à', 'au', 'aux', 'en', 'pour', 'sur', 'd', 'l']);
  /** « ART DE LA TABLE » → « Art de la table » ; « jardin d'orient » → « Jardin d'Orient » (marques). */
  const casse = (s, marque = false) => s.toLowerCase().split(' ').map((w, i) =>
    i > 0 && (PETITS_MOTS.has(w) || !marque) ? w : w.replace(/(^|['-])([a-zà-ÿ])/g, (m, a, b) => a + b.toUpperCase())
  ).join(' ');

  function rayonDeFamille(f) {
    const r = RAYONS_ERP.find(x => x.prefixe && f.code.startsWith(x.prefixe))
      || RAYONS_ERP.find(x => x.motsCles && x.motsCles.test(f.nom));
    return r ? r.id : 'divers';
  }

  /** « Tampons a récurer x 4 - ultranet - couleurs ass » → désignation + marque. */
  function decouperDesignation(d) {
    const parts = String(d || '').split(' - ').map(x => x.trim()).filter(Boolean);
    if (parts.length < 2) return { designation: d || '', marque: '' };
    // La marque est le 2e segment, s'il ressemble à un nom (pas de chiffres, court)
    const i = parts.findIndex((x, k) => k > 0 && !/\d/.test(x) && x.length <= 30 && !/^couleurs? ass/i.test(x));
    if (i < 0) { const t = parts.join(' - '); return { designation: t.charAt(0).toUpperCase() + t.slice(1), marque: '' }; }
    const marque = parts[i];
    const txt = parts.filter((x, k) => k !== i).join(' - ');
    return { designation: txt.charAt(0).toUpperCase() + txt.slice(1), marque: casse(marque, true) };
  }

  const PORT_A_CONFIRMER = 'a-confirmer';

  /* Rangement des articles que l'ERP laisse sans famille (ou dans « Textile à ranger ») :
     la désignation dit où ils vont. Règles lues dans l'ordre, la première qui colle gagne. */
  const FAMILLES_A_RANGER = /^(|YONI|NETOY|XE|MATE)$/;
  /* Matériel pour les magasins, réparti en sous-familles */
  const SOUS_MATERIEL = [
    [/gondol|rack|porte-?[ée]tiquet|meuble haut|rehausse/i, 'GONDOLES & RAYONNAGES'],
    [/plv|pr[ée]sentoir|bande rives|fleche/i, 'PLV & PRÉSENTOIRS'],
    [/bac [àa] fouille|panier+e/i, 'BACS & PANIÈRES'],
    [/./, 'SACS & CONSOMMABLES']
  ];
  const materiel = d => ({ code: '', nom: SOUS_MATERIEL.find(([re]) => re.test(d || ''))[1] });
  const RANGEMENT_MOTS = [
    [/\b(plv|pr[ée]sentoir|gondol|rack|rehausse|panier+e metal|bac [àa] fouille|porte-?[ée]tiquet|meuble haut|bande rives|fleche plv|consign|pour magasin|bouteille (plastique|pet)|\bibc\b)/i, null],
    [/tondeur|pince [àa]? ?[ée]piler|miroir [àa] ventouse|peigne/i, 'ACCESSOIRES BEAUTE'],
    [/culotte|bikini|brassi[èe]re|short (legging|cycliste)|boxer c[ôo]tel/i, 'SOUS VETEMENT FEMME'],
    [/socquette|chaussette/i, 'SOUS VETEMENT HOMME'],
    [/baskets? homme/i, 'CHAUSSURE HOMME'],
    [/claquette/i, 'CLAQUETTES FEMME'],
    [/polaire femme|pull femme|sweat femme/i, 'PULL & SWEAT FEMME'],
    [/jogging.*homme|pantalon/i, 'PANTALONS HOMME'],
    [/kids|enfant|\b\d+a \d+a\b/i, 'VETEMENT ENFANT'],
    [/foulard|[ée]charpe|bonnet/i, 'ACCESSOIRES DE MODE FEMME'],
    [/gel (douche|bain|de bain|lavant)|\bgel 250|shampo|savon|s[ée]rum|d[ée]pilatoire|lavant corps/i, 'SOIN CORPS ET CHEVEUX'],
    [/salle de bains?/i, 'SALLE DE BAIN & WC'],
    [/miroir|g[âa]teau de veille/i, 'DÉCORATION'],
    [/nettoyant|blanchisseur/i, "PRODUITS D'ENTRETIEN"],
    [/chiffon|lavette|serpill|plumeau|[ée]ponge|brosse adh[ée]sive|fond d.[ée]vier|organisateur nettoyage|[ée]vier grille/i, 'ARTICLES MENAGERS'],
    [/cintre|sac de lavage/i, 'SOIN DU LINGE'],
    [/calculatrice|adh[ée]sif|stylo/i, 'PAPETTERIE'],
    [/pinceau/i, 'LOISIRS CRÉATIFS'],
    [/cutter/i, 'BRICOLAGE'],
    [/pelle de jardin|thermom[èe]tre/i, 'PLEIN AIR'],
    [/chariot/i, 'CHARIOTS ET SACS'],
    [/pain|truffe/i, 'EPICERIE SALEE'],
    [/moule|rouleau [àa] p[âa]tisserie|couvercle po[êe]le|grille cuisine/i, 'CUISSON'],
    [/bocal|gourde|bouteille|gobelet [àa] yaourt|sacs? multi.?usages|refermable|\bibc\b/i, 'CONSERVATION'],
    [/verre|gobelet|m[ée]nag[èe]re|beurrier|plateau|verseuse|cuill[èe]re de service|porte couverts|tire ?bouchon/i, 'ART DE LA TABLE'],
    [/presse pur[ée]e|pelle inox|[ée]cumoire|louche|cuill[èe]re|fourchette|fouet|batteur|[ée]plucheur|filtre|ustensile|repose|moulin|cure-dents|rouleau de cuisine/i, 'USTENSILE DE CUISINE']
  ];
  /** Famille ERP « rangée » : celle de l'ERP si elle est bonne, sinon celle que la désignation indique. */
  function familleRangee(f, designation, familles) {
    if (!FAMILLES_A_RANGER.test(f.code || '') || f.nom === 'HOMEWEAR HOMME') return f;
    const regle = RANGEMENT_MOTS.find(([re]) => re.test(designation || ''));
    if (regle && !regle[1]) return materiel(designation);
    const nom = regle ? regle[1] : (f.code === 'XE' || f.code === 'MATE') ? null : f.code === 'NETOY' ? "PRODUITS D'ENTRETIEN" : null;
    if (!nom) return (f.code === 'XE' || f.code === 'MATE') ? materiel(designation) : f;
    return familles.find(x => x.nom === nom) || f;
  }

  /* Collections (3e niveau, comme sur l'ancien site Jonas) : dans une sous-famille, la désignation
     dit à quelle collection appartient l'article. Règles lues dans l'ordre ; la dernière (/./) est le « reste ». */
  const COLLECTIONS = {
    'PARFUMERIE': [[/dubai/i, 'Dubai Corner'], [/nabil/i, 'El Nabil'], [/brume/i, 'Brumes'], [/diffuseur|bougie|encens|bakhour|b[âa]tonnets/i, 'Diffuseurs et bougies'],
      [/d[ée]o(dorant)?\b|anti.?transpirant/i, 'Déodorants'], [/d[ée]sodoris|freshener|huile essentielle|parfum d.int[ée]rieur|senteur/i, 'Désodorisants d\'intérieur'], [/./, 'Parfums']],
    'ART DE LA TABLE': [[/verre|mug|pichet|carafe|tasse|flute|fl[ûu]te|coupe [àa] (champagne|glace)|gobelet/i, 'Verres, mugs & pichets'],
      [/couvert|cuill|fourchette|couteau|m[ée]nag[èe]re|baguettes?\b/i, 'Couverts et accessoires'],
      [/plateau|pr[ée]sentation|saladier|corbeille|coupelle|pr[ée]sentoir|[ée]tag[èe]re [àa] g[âa]teau/i, 'Vaisselle de présentation'],
      [/assiette|\bbols?\b|plat\b|vaisselle|ramequin/i, 'Vaisselle'], [/./, 'Articles pour le service']],
    'CONSERVATION': [[/gourde|isotherme|glaci[èe]re|thermos|pique.?nique|lunch ?box|bouteille/i, 'Pique-nique et voyage'],
      [/film|alu(minium)?\b|sac(hets?)? (cong|zip|fra[îi]cheur)|refermable|papier/i, 'Films & emballages alimentaires'],
      [/bocal|bocaux|flacon|\bpots?\b|[ée]pice/i, 'Bocaux & flacons'],
      [/frigo|placard|organis|distributeur|range/i, 'Organisation frigo & placard'], [/./, 'Boîtes de conservation']],
    'CUISSON': [[/barbecue|bbq|plancha|grill/i, 'Barbecue'], [/po[êe]le|casserole|faitout|marmite|cocotte|wok|sauteuse|couvercle/i, 'Poêles, casseroles & faitouts'],
      [/moule|plat|tourti|cake|gratin|lèchefrite|l[èe]che.?frite/i, 'Plats & moules de cuisson'], [/./, 'Accessoires de cuisson']],
    'USTENSILE DE CUISINE': [[/barbecue|bbq/i, 'Barbecue'], [/[ée]gout+oir/i, 'Égouttoirs'], [/passoire|tamis|entonnoir|filtre/i, 'Passoires & filtration'],
      [/tire.?bouchon|d[ée]capsuleur|th[ée]i[èe]re|infusion|caf[ée]|shaker|gla[çc]on/i, 'Accessoires de boisson'],
      [/couteau|planche|[ée]plucheur|[ée]conome|r[âa]pe|mandoline|ciseaux|hachoir|aiguis|coupe/i, 'Accessoires de découpe'],
      [/p[âa]tisserie|rouleau [àa] p|douille|batteur|fouet|balance|moule/i, 'Pâtisserie'],
      [/pince|spatule|louche|[ée]cumoire|cuill|pelle|fourchette|presse/i, 'Pinces & spatules'], [/./, 'Autres ustensiles']]
  };
  const collectionDe = (famille, designation) => (COLLECTIONS[famille] || []).find(([re]) => re.test(designation || ''))?.[1] || null;

  function convertirCatalogueErp(cat, kit) {
    const familles = new Map(cat.familles.map(f => [f.id, f]));
    const kitParRef = new Map(kit.produits.filter(p => !p.exemple).map(p => [p.ref, p]));
    const produits = cat.articles
      // Article sans désignation (fiche incomplète dans l'ERP) : non affiché
      .filter(a => (a.designation && a.designation.trim()) || kitParRef.has(a.ref))
      .map(a => {
      const f = familleRangee(familles.get(a.famille) || { code: '', nom: 'Autres' }, a.designation, cat.familles);
      const { designation, marque } = decouperDesignation(a.designation);
      const k = kitParRef.get(a.ref) || {};
      const fobSeul = /^FOB_/i.test(a.ref);
      const p = {
        ref: a.ref,
        designation: k.designation || designation || `Article ${a.ref}`,
        marque: k.marque || marque,
        rayon: rayonDeFamille(f),
        sousCategorie: casse(f.nom),
        familleErp: f.nom,
        collection: collectionDe(f.nom, a.designation),
        ean: a.ean || k.ean || null,
        piecesColis: a.piecesColis ?? k.piecesColis ?? null,
        piecesPalette: a.piecesPalette ?? k.piecesPalette ?? null,
        cartonsParCouche: a.cartonsParCouche ?? k.cartonsParCouche,
        couches: a.couches ?? k.couches,
        prixUnitaire: a.prixVente ?? k.prixUnitaire ?? null,
        pvc: a.pvcTTC || k.pvc || null,
        // Disponible = jamais plus que le stock physique (l'ERP compte parfois la marchandise en route dans le « dispo »)
        stockDispo: a.stockReel != null ? Math.min(a.stockDispo ?? 0, a.stockReel) : a.stockDispo,
        enStock: (a.stockReel != null ? Math.min(a.stockDispo ?? 0, a.stockReel) : a.stockDispo) > 0,
        permanent: k.permanent ?? CONFIG.permanentParDefaut,
        fobSeulement: fobSeul,
        paletteDisponible: (a.piecesPalette ?? k.piecesPalette) != null && k.paletteDisponible !== false,
        eligibleCamion: !!k.eligibleCamion,
        prixCamion: k.prixCamion ?? null,
        badge: k.badge || (a.flags?.top ? 'TOP' : a.flags?.bestSeller ? 'BEST' : a.flags?.nouveaute ? 'NEW' : null),
        flags: a.flags || {},
        description: a.description || null,
        // VolumeArticle de l'ERP = CBM du carton (m³) ; dimensions du carton en mètres → cm
        cbmColis: a.volume || k.cbmColis || null,
        dimensionsColis: a.dimensions && a.dimensions.l && a.dimensions.h && a.dimensions.p
          ? { l: Math.round(a.dimensions.l * 1000) / 10, w: Math.round(a.dimensions.p * 1000) / 10, h: Math.round(a.dimensions.h * 1000) / 10 } : null,
        qteAttendue: a.qteAttendue, dateArrivee: a.dateArrivee
      };
      // Produit FOB : son volume carton vient de l'ERP
      if (fobSeul && a.volume) p.cbmColis = a.volume;
      // Photos : celles du kit d'abord (déjà sur le site), puis celles du Drive
      const locales = k.photos || (k.ref ? [`images/produits/${encodeURIComponent(k.ref)}.jpg`] : []);
      p.photos = [...locales, ...(a.photos || [])];
      if (!p.photos.length) p.photo = false; // pas de photo : image « Photo à venir », sans requête inutile
      if (k.documents) p.documents = k.documents;
      if (k.videos) p.videos = k.videos;
      if (k.fob) p.fob = k.fob;
      // Article FOB de l'ERP : port et prix FOB pas encore fournis → port « à confirmer », prix à 0 (provisoire)
      else if (fobSeul) p.fob = { port: PORT_A_CONFIRMER, prixFob: 0, prixConteneur20: 0, volumeCarton: a.volume || null, prixProvisoire: true };
      return p;
    });

    const utilises = new Set(produits.map(p => p.rayon));
    const rayons = RAYONS_ERP.filter(r => utilises.has(r.id)).map(r => ({
      id: r.id, nom: r.nom,
      sousCategories: [...new Set(produits.filter(p => p.rayon === r.id).map(p => p.sousCategorie))].sort((a, b) => a.localeCompare(b, 'fr'))
    }));
    return { produits, rayons, stockArreteAu: cat.stockArreteAu || cat.genereLe, source: cat.source };
  }

  /** Photo principale d'un produit (la 1re de la liste, sinon la photo du kit). */
  function photoPrincipale(p) {
    if (p.photos && p.photos.length) return p.photos[0];
    return p.photo === false ? IMAGE_VIDE : `images/produits/${encodeURIComponent(p.ref)}.jpg`;
  }
  /** Photos HD de secours (aperçu claude.ai), chargées par paquet à la demande. rang 1 = photo principale. */
  const paquetsPhotos = new Map();
  const chargerJson = url => {
    if (!paquetsPhotos.has(url)) paquetsPhotos.set(url, fetch(url).then(x => x.ok ? x.json() : {}).catch(() => ({})));
    return paquetsPhotos.get(url);
  };
  async function photoSecours(ref, rang) {
    const index = await chargerJson(CONFIG.dossierPhotosApercu + 'index.json');
    const n = index[ref];
    if (n == null) return null;
    if (rang === 1) return (await chargerJson(`${CONFIG.dossierPhotosApercu}${n}-1.json`))[ref] || null;
    return ((await chargerJson(`${CONFIG.dossierPhotosApercu}${n}-g.json`))[ref] || [])[rang - 2] || null;
  }
  /** Image de remplacement (photo manquante ou bloquée). */
  const IMAGE_VIDE = 'data:image/svg+xml,' + encodeURIComponent('<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 300 300"><rect width="300" height="300" fill="#fff"/><g fill="none" stroke="#5B6B7B" stroke-width="6" stroke-linejoin="round"><path d="M100 120l50-25 50 25v60l-50 25-50-25z"/><path d="M100 120l50 25 50-25M150 145v60"/></g><text x="150" y="250" text-anchor="middle" font-family="Inter,Arial,sans-serif" font-size="20" fill="#5B6B7B">Photo à venir</text></svg>');

  /** Normalise un texte pour la recherche (minuscules, sans accents). */
  function normaliser(s) {
    return String(s || '').normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase().trim();
  }

  /** Échappe le HTML des données (sécurité). */
  function esc(s) {
    return String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  }

  /* =========================================================
     Icônes SVG (dessinées à la main, sans dépendance)
     ========================================================= */
  const ICONES = {
    carton: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M3 7.5 12 3l9 4.5v9L12 21l-9-4.5z"/><path d="M3 7.5 12 12l9-4.5M12 12v9"/><path d="m7.5 5.2 9 4.6"/></svg>',
    palette: '<svg viewBox="0 0 24 24" aria-hidden="true"><rect x="4" y="3" width="7" height="6" rx=".5"/><rect x="13" y="3" width="7" height="6" rx=".5"/><rect x="4" y="10" width="16" height="5" rx=".5"/><path d="M2 17h20M2 20h20M4 17v3M12 17v3M20 17v3"/></svg>',
    panier: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M3 4h2l2.4 11h11l2-8H6.3"/><circle cx="9" cy="19.5" r="1.3"/><circle cx="17" cy="19.5" r="1.3"/></svg>',
    reassort: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M3 12a9 9 0 1 0 3-6.7"/><path d="M3 4v5h5"/></svg>',
    excel: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M14 3H6a1 1 0 0 0-1 1v16a1 1 0 0 0 1 1h12a1 1 0 0 0 1-1V8z"/><path d="M14 3v5h5"/><path d="m9 14 2 2 4-4"/></svg>',
    chevron: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="m9 6 6 6-6 6"/></svg>',
    fleche: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M5 12h14M13 6l6 6-6 6"/></svg>',
    ancre: '<svg viewBox="0 0 24 24" aria-hidden="true"><circle cx="12" cy="5" r="2"/><path d="M12 7v14M8 11h8M5 14a7 7 0 0 0 14 0"/></svg>',
    camion: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M2 6h12v10H2zM14 9h4l3 3.5V16h-7z"/><circle cx="6" cy="17.5" r="1.8"/><circle cx="17" cy="17.5" r="1.8"/></svg>',
    play: '<svg viewBox="0 0 24 24" aria-hidden="true"><circle cx="12" cy="12" r="10"/><path d="m10 8 6 4-6 4z" fill="currentColor"/></svg>',
    graph: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M4 20V10M10 20V4M16 20v-7M22 20H2"/></svg>',
    coche: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="m5 12 4.5 4.5L19 7"/></svg>'
  };

  /* =========================================================
     Carte produit (modèle validé)
     ========================================================= */
  /** Contenu du compteur : pièces (« 160 pcs ») pour le colis, « 2 pal » pour la palette, nombre de camions sinon. */
  function affQte(p, type, qte) {
    if ((type === 'palette' || type === 'cif' || type === 'truck') && qte) return `${qte} <small>pal</small>`;
    if (type !== 'colis' || !p?.piecesColis || !qte) return String(qte);
    return `${pieces(qte * p.piecesColis)} <small>pcs</small>`;
  }
  function stepper(p, type) {
    const qte = panier.get(`${p.ref}|${type}`) || 0;
    const ok = peutAjouter(p, type);
    const nom = type === 'cif' ? 'palette Import' : type === 'truck' ? 'palette Truck Pal' : type;
    return `
      <div class="stepper">
        <button type="button" class="minus" data-step="-1" data-ref="${esc(p.ref)}" data-type="${type}"
          aria-label="Retirer ${type === 'colis' ? pasLibelle(p) : 'un ' + nom} — ${esc(p.designation)}" ${qte === 0 ? 'disabled' : ''}>−</button>
        <output data-qte="${esc(p.ref)}|${type}" aria-live="polite">${affQte(p, type, qte)}</output>
        <button type="button" class="plus" data-step="1" data-ref="${esc(p.ref)}" data-type="${type}"
          aria-label="Ajouter ${type === 'colis' ? pasLibelle(p) : 'un ' + nom} — ${esc(p.designation)}" ${ok ? '' : 'disabled'}>+</button>
      </div>`;
  }

  /** Nombre de commandes passées par le client contenant ce produit (historique), mis en cache. */
  let cacheReassort = null, cacheReassortSrc = null;
  function nbReassorts(ref) {
    if (cacheReassortSrc !== historique) {
      cacheReassortSrc = historique; cacheReassort = new Map();
      historique.forEach(c => new Set(c.lignes.map(l => l.ref)).forEach(r => cacheReassort.set(r, (cacheReassort.get(r) || 0) + 1)));
    }
    return cacheReassort.get(ref) || 0;
  }
  /** Petite pastille client : « Jamais commandé » ou le nombre de réassorts (↻ 3). */
  function pastilleReassort(p, long = false) {
    if (!historique.length || p.exemple || prixMasques()) return '';
    const n = nbReassorts(p.ref);
    return n
      ? `<span class="reassort-tag" title="Vous avez commandé ce produit ${n} fois">↻ ${long ? `Commandé ${n} fois` : `${n}<span class="sr-only"> commande${n > 1 ? 's' : ''}</span>`}</span>`
      : '<span class="reassort-tag reassort-tag--jamais" title="Vous n\'avez encore jamais commandé ce produit">Jamais commandé</span>';
  }

  /** Équipe Jonas (connexion avec une adresse @jonas-france.com) : le stock s'affiche directement sur la cartouche. */
  const estEquipeJonas = () => /@jonas-france\.com$/i.test(compte.email || '') || window.JONAS_APERCU_EQUIPE === true;
  function stockCarte(p) {
    if (!estEquipeJonas() || p.fobSeulement || p.stockDispo == null) return '';
    const n = Math.max(0, +p.stockDispo || 0);
    const col = p.piecesColis ? Math.floor(n / p.piecesColis) : null, pal = p.piecesPalette ? Math.floor(n / p.piecesPalette) : null;
    const niv = n <= 0 ? 'vide' : col != null && col < 10 ? 'bas' : 'ok';
    return `<p class="card__stock card__stock--${niv}" title="Stock disponible (visible uniquement par l'équipe Jonas)">
      <span class="card__stock-pt" aria-hidden="true"></span><strong>${n <= 0 ? 'Rupture' : fmtNb(n) + ' pcs'}</strong>${n > 0 && col != null ? `<span>${fmtNb(col)} colis</span>` : ''}${n > 0 && pal ? `<span>${fmtNb(pal)} pal.</span>` : ''}${p.arrivage?.qte ? `<span class="card__stock-arr">+${fmtNb(p.arrivage.qte)} à venir</span>` : ''}</p>`;
  }

  function carteProduit(p, { arrivage = false } = {}) {
    if (enModeFob() && p.fob) return carteFob(p);
    const m = marge(p);
    const refEan = refEtEan(p);
    return `
      <article class="card ${enRupture(p) && !precommandable(p) && !enModeCif() ? 'is-rupture' : ''}">
        <div class="card__photo">
          ${pastillePromo(p)}${enModeCif() ? '<span class="badge badge--PRECO">IMPORT · ASIE</span>' : precommandable(p) ? '<span class="badge badge--PRECO">PRÉCOMMANDE</span>' : enRupture(p) ? '<span class="badge badge--RUPTURE">RUPTURE</span>'
            : p.badge ? `<span class="badge badge--${esc(p.badge)}">${esc(p.badge)}</span>` : ''}
          <a href="#/produit/${encodeURIComponent(p.ref)}" class="card__link" aria-label="Voir la fiche — ${esc(p.designation)}">
            <img src="${esc(photoPrincipale(p))}" alt="${esc(p.designation)}" loading="lazy" width="700" height="700">
          </a>
          ${pastilleReassort(p)}
        </div>
        <div class="card__body">
          <p class="card__brand">${esc(p.marque)}</p>
          <h3 class="card__name"><a href="#/produit/${encodeURIComponent(p.ref)}">${esc(p.designation)}</a></h3>
          <p class="card__ref">${refEan}</p>
          ${stockCarte(p)}
          ${lignePvc(p)}
          ${enModeCif() ? '' : arrivage ? ligneArrivage(p) : enRupture(p) ? ligneArrivage(p, true) : ''}

          ${blocAchat(p)}
        </div>
      </article>`;
  }

  /** « Min. 80 pcs · par 80 » sous la ligne colis quand le groupe du client a une règle de vente. */
  function mentionMinimum(p) {
    const r = regleVente(p);
    if (!r) return '';
    return `<span class="buy__min" title="Colis de ${pieces(p.piecesColis)} pcs, vendu par ${r.pasC} colis (minimum ${r.minC} colis)">Min. ${pieces(r.min)} pcs · par ${pieces(r.pas)}</span>`;
  }

  /** Une ligne d'achat : quantité + prix, marge (ou précision), sélecteur − / + éventuel. */
  function ligneAchat({ cls, titre, qte, prixHtml, sous = '', aside = '', sr = '', selecteur = '' }) {
    return `
            <div class="buy__block buy__block--${cls}">
              <div class="buy__head">
                <span class="buy__qty" title="${esc(titre)}">${qte}</span>
                ${prixHtml}
              </div>
              ${sous}
              ${aside}
              ${sr ? `<span class="sr-only">${sr}</span>` : ''}
              ${selecteur}
            </div>`;
  }

  /**
   * Blocs d'achat d'un produit selon le mode. Même présentation dans tous les modes :
   * deux lignes (Standard : colis + palette ; Trade Pal : palette + camion complet).
   */
  function blocAchat(p) {
    if (prixMasques()) return blocConnexionPrix();
    const modeAchat = MODE_CARTE();
    if (modeAchat === 'cif') {
      const pal = piecesPaletteCif(p);
      return `<div class="buy buy--single">${ligneAchat({
        cls: 'palette', titre: 'Palette Import (précommande Asie, CIF)', qte: `${ICONES.palette}<span>${pieces(pal)} <small>pcs</small></span>`,
        prixHtml: `<span class="buy__price">${prixPce(p.cif.prix)}</span>`,
        sous: `<span class="buy__min">Import · livraison ${fourchetteCif()}</span>`,
        aside: `<span class="buy__aside">Départ ${esc(nomPort(p.fob.port))}<small>1 conteneur 40' HC min.</small></span>`,
        sr: `Palette Import de ${pieces(pal)} pièces`, selecteur: stepper(p, 'cif')
      })}</div>`;
    }
    const pPal = prixPalette(p);
    const ruptPalette = !p.paletteDisponible;
    const qtePces = (ico, n) => `${ico}<span>${pieces(n)} <small>pcs</small></span>`;
    const lignePalette = ligneAchat({
      cls: 'palette', titre: 'Palette', qte: qtePces(ICONES.palette, p.piecesPalette),
      prixHtml: ruptPalette ? '<span class="buy__note">Rupture</span>' : `<span class="buy__prix-truck">${p.prixUnitaire != null && pPal != null && pPal < p.prixUnitaire ? `<s class="buy__barre" title="Prix au colis">${fmtEuro.format(p.prixUnitaire)}</s>` : ''}<span class="buy__price">${prixPce(pPal)}</span></span>`,
      sous: ruptPalette ? '' : (p.prixUnitaire && pPal && pPal < p.prixUnitaire ? `<span class="buy__eco">−${Math.round((1 - pPal / p.prixUnitaire) * 100)} %<span class="buy__eco-txt"> vs colis</span></span>` : '') + pastilleMarge(p, pPal),
      sr: `Palette de ${pieces(p.piecesPalette)} pièces${ruptPalette ? ', en rupture' : ''}`,
      selecteur: stepper(p, 'palette')
    });
    if (modeAchat === 'camion') {
      return `<div class="buy buy--single">${ligneAchat({
        cls: 'camion', titre: 'Trade Truck — camion complet',
        qte: `${ICONES.camion}<span>${palettesCamion(p)} <small>pal.</small> · ${pieces(piecesCamion(p))} <small>pcs</small></span>`,
        prixHtml: `<span class="buy__price">${prixPce(p.prixCamion)}</span>`, sous: pastilleMarge(p, p.prixCamion),
        sr: `Camion complet de ${palettesCamion(p)} palettes, ${pieces(piecesCamion(p))} pièces`, selecteur: stepper(p, 'camion')
      })}</div>`;
    }
    if (modeAchat === 'tradepal') {
      // Truck Pal : palette au prix camion mixte (palette −5 %), puis rappel du camion mixte
      const pTruck = prixTruckPal(p);
      const ligneTruck = ligneAchat({
        cls: 'palette', titre: 'Palette Truck Pal (camion mixte)', qte: qtePces(ICONES.palette, p.piecesPalette),
        prixHtml: ruptPalette ? '<span class="buy__note">Rupture</span>' : `<span class="buy__prix-truck">${p.prixUnitaire != null && pTruck != null ? `<s class="buy__barre" title="Prix au colis">${fmtEuro.format(p.prixUnitaire)}</s>` : ''}<span class="buy__price">${prixPce(pTruck)}</span></span>`,
        sous: ruptPalette ? '' : (p.prixUnitaire && pTruck ? `<span class="buy__eco">−${Math.round((1 - pTruck / p.prixUnitaire) * 100)} %<span class="buy__eco-txt"> vs colis</span></span>` : '') + pastilleMarge(p, pTruck),
        sr: `Palette Truck Pal de ${pieces(p.piecesPalette)} pièces${ruptPalette ? ', en rupture' : ''}`,
        selecteur: stepper(p, 'truck')
      });
      return `<div class="buy">${ligneTruck}${ligneAchat({
        cls: 'info', titre: `Camion mixte (${CONFIG.palettesParCamion} palettes, références au choix)`,
        qte: `${ICONES.camion}<span>Camion mixte</span>`,
        prixHtml: `<span class="buy__note">${CONFIG.palettesParCamion} pal.</span>`,
        aside: `<span class="buy__aside">Mélangez<small>les références</small></span>`
      })}</div>`;
    }
    return `<div class="buy">${ligneAchat({
      cls: 'colis', titre: p.promo ? `Colis · ${esc(p.promo.etiquette)}` : 'Colis', qte: qtePces(ICONES.carton, p.piecesColis),
      prixHtml: p.promo ? `<span class="buy__prix-truck"><s class="buy__barre" title="Prix habituel">${fmtEuro.format(p.promo.avant)}</s><span class="buy__price buy__price--promo">${prixPce(p.prixUnitaire)}</span></span>` : `<span class="buy__price">${prixPce(p.prixUnitaire)}</span>`,
      sous: pastilleMarge(p, p.prixUnitaire) + mentionMinimum(p), sr: `Colis de ${pieces(p.piecesColis)} pièces`, selecteur: stepper(p, 'colis')
    })}${lignePalette}</div>`;
  }

  /* =========================================================
     Panier
     ========================================================= */
  /**
   * Minimum de vente et pas par groupe de clients (en pièces), réglés produit par produit dans l'admin.
   * Le colisage réel reste affiché (colis de 4) ; seule la vente au colis change : ex. min. 80 pcs puis par 80,
   * soit 20 colis, puis 40, 60… Source : mon_compte (client connecté) ou réglages admin (aperçu).
   */
  function regleVente(p) {
    if (!p?.piecesColis) return null;
    const cat = clientCourant()?.categorie;
    const src = !clientApercu && compte.etat === 'connecte' && compte.minimums ? compte.minimums : (pres.minimums?.[cat] || {});
    const m = src[p.ref];
    if (!m || !(+m.min > 0)) return null;
    const pc = p.piecesColis, minC = Math.max(1, Math.ceil(+m.min / pc)), pasC = Math.max(1, Math.round((+m.pas || +m.min) / pc));
    return { minC, pasC, min: minC * pc, pas: pasC * pc };
  }
  /** Ce qu'ajoute un clic sur + au colis : « 4 pcs », ou le pas du groupe (« 80 pcs »). */
  function pasLibelle(p) {
    if (!p?.piecesColis) return '1 colis';
    const r = regleVente(p);
    return `${pieces(r ? r.pas : p.piecesColis)} pcs`;
  }
  /** Quantité de colis conforme à la règle : 0, le minimum, puis minimum + n × pas (arrondi vers le haut ou le bas). */
  function ajusterColis(p, qte, sens = 1) {
    const r = regleVente(p);
    if (!r || qte <= 0) return Math.max(0, qte);
    if (qte < r.minC) return sens < 0 ? 0 : r.minC;
    const k = (qte - r.minC) / r.pasC;
    return r.minC + (sens < 0 ? Math.floor(k) : Math.ceil(k)) * r.pasC;
  }
  /** Remet le panier en conformité (règles chargées ou modifiées après coup). */
  function normaliserPanier() {
    for (const [cle, q] of [...panier]) {
      const [ref, type] = cle.split('|'); if (type !== 'colis') continue;
      const n = ajusterColis(produitsParRef.get(ref), q, 1);
      if (n !== q) { if (n) panier.set(cle, n); else panier.delete(cle); }
    }
  }

  function changerQuantite(ref, type, delta, { silencieux = false } = {}) {
    const p = produitsParRef.get(ref);
    if (!p) return;
    if (delta > 0 && !peutAjouter(p, type)) {
      if (TYPES_STOCK.includes(type) && maxUnites(p, type) < 1 && stockPlafond(p) != null) toast(`Stock disponible atteint : ${fmtNb(stockPlafond(p))} pcs${precommandable(p) ? ' attendues' : ''}`);
      return;
    }
    const cle = `${ref}|${type}`;
    const brut = Math.max(0, (panier.get(cle) || 0) + delta);
    // Vente au colis soumise à un minimum / pas : + ajoute un pas (le minimum au premier clic), − retire un pas
    let qte = type === 'colis' ? ajusterColis(p, brut, Math.sign(delta) || 1) : brut;
    // Jamais plus que le stock disponible (toutes les lignes du produit comptent)
    let plafonne = false;
    const max = qteMaxLigne(p, type);
    if (qte > max) {
      qte = type === 'colis' ? ajusterColis(p, max, -1) : max; plafonne = true;
      if (qte <= (panier.get(cle) || 0) && delta > 0) {
        toast(`Stock disponible atteint : ${fmtNb(stockPlafond(p))} pcs${precommandable(p) ? ' attendues' : ''}`); return;
      }
    }
    if (qte === 0) panier.delete(cle); else panier.set(cle, qte);
    majPanier(ref);
    if (delta > 0) panierActif = panierDeLigne(cle); // le tiroir s'ouvrira sur le panier (stock ou arrivage) du produit ajouté
    if (plafonne) toast(`Limité au stock disponible : ${libelleQuantite(qte, type, p)} · ${fmtNb(stockPlafond(p))} pcs en stock`);
    else if (!silencieux && delta > 0) toast(`${libelleQuantite(qte, type, p)} · ${p.designation}${precommandable(p) ? ' · panier arrivage' : ''}`);
  }

  /* ---------- Historique de commandes : ERP (Supabase, fonction historique_client) ----------
     Un client connecté reçoit ses propres commandes ; un administrateur en aperçu « comme un client »
     reçoit celles de ce client. Sans connexion : historique de démonstration. */
  let historiqueDemo = [];
  const fmtJour = d => d ? new Date(String(d).slice(0, 10) + 'T12:00:00').toLocaleDateString('fr-FR') : '';
  /** Retour d'une connexion (Google ou lien reçu par e-mail) : l'adresse contient ?code=… */
  const retourConnexion = () => /[?&]code=/.test(location.search) || /access_token=/.test(location.hash);
  async function sessionSupabase() {
    const cle = 'sb-' + new URL(CONFIG.supabase.url).hostname.split('.')[0] + '-auth-token';
    if (!retourConnexion()) { try { if (!localStorage.getItem(cle)) return null; } catch { return null; } } // pas de session : inutile de charger Supabase
    try { const sb = await supabaseAdmin(); const { data: { session } } = await sb.auth.getSession(); return session || null; } catch { return null; }
  }
  async function jetonSession() { return (await sessionSupabase())?.access_token || null; }

  /* ---------- Connexion client (Supabase Auth : Google ou lien par e-mail) ----------
     Le client est reconnu par son e-mail de connexion, qui doit être celui saisi par Jonas dans le
     listing clients (espace admin). Il reçoit alors son n° client, son groupe et les prix de ce groupe
     (fonction mon_compte). Sans connexion, le site reste consultable avec les prix indicatifs. */
  const compte = { etat: 'anonyme', email: null, info: null }; // anonyme | connecte | inconnu | bloque
  async function chargerCompteClient() {
    const s = await sessionSupabase();
    if (!s) { compte.etat = 'anonyme'; return; }
    compte.email = s.user?.email || null; compte.jeton = s.access_token;
    try {
      const r = await fetch(CONFIG.supabase.url + '/rest/v1/rpc/mon_compte', { method: 'POST', cache: 'no-store',
        headers: { apikey: CONFIG.supabase.cle, Authorization: 'Bearer ' + s.access_token, 'Content-Type': 'application/json' }, body: '{}' });
      const j = r.ok ? await r.json() : null;
      if (!j || !j.reconnu) {
        // Membre de l'équipe Jonas connecté sur le site : il voit les prix
        const a = await fetch(CONFIG.supabase.url + '/rest/v1/rpc/est_admin', { method: 'POST', headers: { apikey: CONFIG.supabase.cle, Authorization: 'Bearer ' + s.access_token, 'Content-Type': 'application/json' }, body: '{}' }).then(x => x.ok ? x.json() : false).catch(() => false);
        compte.etat = a === true ? 'admin' : 'inconnu'; return;
      }
      if (j.bloque) { compte.etat = 'bloque'; return; }
      compte.etat = 'connecte'; compte.info = { num_client: j.num_client, societe: j.societe, categorie: j.categorie, groupe: j.groupe || null };
      data.client = { ...data.client, civilite: '', nom: j.societe || 'Client ' + j.num_client, numClient: j.num_client, categorie: j.categorie || data.client.categorie, groupe: j.groupe || null, connecte: true };
      compte.prix = j.prix || {}; // appliqués au catalogue par appliquerPrixClient()
      compte.prixPalette = j.prix_palette || {}; compte.remisePalette = j.remise_palette ?? null;
      compte.franco = j.franco ?? null;
      compte.minimums = j.minimums || {};
      compte.aLaUne = Array.isArray(j.a_la_une) ? j.a_la_une : null;
      rpcConnecte('accueil_site').then(v => { if (v && typeof v === 'object') { compte.accueil = v; const h = location.hash; if (h === '' || h === '#' || h === '#/') router(); } });
      compte.carrousel = Array.isArray(j.carrousel) ? j.carrousel : null; // visuels du carrousel d'accueil (admin) // 5 produits mis en avant (admin)
      compte.cif = j.cif || {}; compte.cifReglages = j.cif_reglages || null; // prix CIF (€ HT / pce) et capacité du conteneur // minimum / pas de vente du groupe du client, par produit // franco par livraison du groupe du client (site_reglages.franco_par_groupe)
    } catch (err) { console.warn('Compte client indisponible.', err); compte.etat = 'anonyme'; }
    // Autorisations d'affichage qui concernent ce compte (global + son groupe)
    if (compte.etat === 'connecte' || compte.etat === 'admin') rpcConnecte('autorisations_site').then(v => {
      if (!Array.isArray(v) || admin.autorisationsCompletes) return;
      chargerAutorisations(v); if (!location.hash.startsWith('#/admin')) router();
    });
  }
  /** Après une commande : e-mail à l'équipe Jonas et confirmation au client (fonction notifier-commande, sans bloquer). */
  function avertirCommande(id) {
    if (!id || !compte.jeton) return;
    fetch(CONFIG.supabase.url + '/functions/v1/notifier-commande', { method: 'POST',
      headers: { apikey: CONFIG.supabase.cle, Authorization: 'Bearer ' + compte.jeton, 'Content-Type': 'application/json' },
      body: JSON.stringify({ id }) }).catch(() => {});
  }
  /** Appel d'une fonction Supabase avec la session du compte connecté (catalogue, arrivages…). */
  async function rpcConnecte(nom, corps = {}, delai = 20000) {
    if (!compte.jeton) return null;
    const ctrl = new AbortController(); const minuterie = setTimeout(() => ctrl.abort(), delai);
    try {
      const r = await fetch(CONFIG.supabase.url + '/rest/v1/rpc/' + nom, { method: 'POST', signal: ctrl.signal, cache: 'no-store',
        headers: { apikey: CONFIG.supabase.cle, Authorization: 'Bearer ' + compte.jeton, 'Content-Type': 'application/json' }, body: JSON.stringify(corps) });
      return r.ok ? await r.json() : null;
    } catch { return null; } finally { clearTimeout(minuterie); }
  }

  /* ---------- Noms de produits et sous-catégories traduits ----------
     Lus dans Supabase (traductions_site) pour la langue choisie ; en aperçu, fichier data/trad/<langue>.json. */
  let traductions = { langue: 'fr', produits: null, categories: null };
  const cacheTraductions = {};
  async function chargerTraductions(langue) {
    if (!langue || langue === 'fr') { traductions = { langue: 'fr', produits: null, categories: null, descriptions: null }; return; }
    let t = cacheTraductions[langue];
    if (!t) {
      t = await rpcConnecte('traductions_site', { p_langue: langue });
      if (!t || !Object.keys(t.produits || {}).length) {
        try { const r = await fetch(`data/trad/${langue}.json`, { cache: 'no-cache' }); if (r.ok) t = await r.json(); } catch { /* facultatif */ }
      }
      t = t || { produits: {}, categories: {} };
      cacheTraductions[langue] = t;
    }
    traductions = { langue, produits: t.produits || {}, categories: t.categories || {}, descriptions: t.descriptions || {} };
    window.JonasI18n?.ajouter?.(langue, traductions.categories);
  }
  document.addEventListener('jonas-langue', async e => {
    if (accesFerme()) return;
    await chargerTraductions(e.detail);
    appliquerReglages(); majPanier();
    const y = window.scrollY; router(); window.scrollTo(0, y);
  });

  /** Prix de vente HT du groupe du client (les produits FOB gardent leur prix FOB). */
  function appliquerPrixClient() {
    const prix = compte.prix; if (!prix) return;
    let n = 0;
    data.produits.forEach(p => {
      const v = prix[p.ref];
      if (v == null || p.fobSeulement) return;
      p.prixUnitaire = +v; if (p._erp) p._erp.prixUnitaire = +v; n++;
    });
    // Prix palette saisis pour le groupe du client (sinon remise palette par défaut)
    data.produits.forEach(p => { const pp = compte.prixPalette?.[p.ref]; p.prixPalette = pp != null ? +pp : null; });
    data.prixClient = n;
    try { if (promos.liste) appliquerPromos(); } catch { /* module promos pas encore initialisé */ }
  }
  /** Site fermé : sans connexion (client reconnu ou équipe Jonas), on ne montre que la connexion et la demande d'adhésion. */
  const accesFerme = () => !['connecte', 'admin'].includes(compte.etat) && !apercuSansConnexion() && !apercuClient();
  async function connexionClient(mode, email) {
    const sb = await supabaseAdmin();
    const retour = location.origin + location.pathname + '?connexion=1';
    if (mode === 'google') return sb.auth.signInWithOAuth({ provider: 'google', options: { redirectTo: retour } });
    return sb.auth.signInWithOtp({ email, options: { emailRedirectTo: retour, shouldCreateUser: true } });
  }
  async function deconnexionClient() {
    try { await (await supabaseAdmin()).auth.signOut(); } catch { /* ignoré */ }
    location.href = location.pathname + '#/compte'; location.reload();
  }
  function majIconeCompte() {
    document.querySelectorAll('a[href="#/compte"].icon-btn').forEach(a => {
      a.classList.toggle('is-connecte', compte.etat === 'connecte');
      a.setAttribute('aria-label', compte.etat === 'connecte' ? `Espace client — connecté (${data.client.nom})` : 'Espace client — se connecter');
    });
  }
  async function chargerHistoriqueErp(numClient) {
    const jeton = compte.jeton || await jetonSession();
    if (!jeton) return null;
    try {
      const r = await fetch(CONFIG.supabase.url + '/rest/v1/rpc/historique_client', { method: 'POST', cache: 'no-store',
        headers: { apikey: CONFIG.supabase.cle, Authorization: 'Bearer ' + jeton, 'Content-Type': 'application/json' },
        body: JSON.stringify(numClient ? { p_num_client: numClient } : {}) });
      if (!r.ok) return null;
      const j = await r.json();
      return j && Array.isArray(j.commandes) ? j : null;
    } catch { return null; }
  }
  async function appliquerHistorique(numClient) {
    const j = await chargerHistoriqueErp(numClient);
    if (j) {
      historique = j.commandes.map(c => ({ numero: c.numero, date: String(c.date).slice(0, 10), lignes: c.lignes || [] }));
      data.historiqueErp = { depuis: j.depuis, numClient: j.num_client, nb: historique.length };
    } else { historique = historiqueDemo; data.historiqueErp = null; }
    return !!j;
  }

  /* ---------- Panier enregistré dans le navigateur (survit au rechargement et à la fermeture) ---------- */
  const clePanier = () => 'jonas-panier-' + (data.client?.numClient || 'client');
  let panierCharge = false; // on n'écrit rien tant que le panier enregistré n'a pas été relu
  function sauverPanier() {
    if (!panierCharge) return;
    const actifs = new Set([...panier.keys()].map(panierDeLigne));
    [datesLivraison, creneaux].forEach(m => [...m.keys()].forEach(k => { if (!actifs.has(k)) m.delete(k); }));
    try { localStorage.setItem(clePanier(), JSON.stringify({ le: new Date().toISOString(), lignes: [...panier], dates: [...datesLivraison], creneaux: [...creneaux] })); } catch { /* navigateur privé ou plein : panier gardé en mémoire */ }
  }
  /** Relit le panier enregistré ; renvoie false s'il n'y en a pas (premier passage). */
  function chargerPanier() {
    let j = null;
    try { j = JSON.parse(localStorage.getItem(clePanier()) || 'null'); } catch { j = null; }
    panierCharge = true;
    if (!j || !Array.isArray(j.lignes)) return false;
    panier.clear();
    j.lignes.forEach(([cle, qte]) => { const [ref] = String(cle).split('|'); if (produitsParRef.has(ref) && +qte > 0) panier.set(cle, +qte); });
    normaliserPanier();
    const reduits = limiterPanierAuStock();
    if (reduits.length) setTimeout(() => toast(`Panier ajusté au stock disponible : ${reduits.length} produit${reduits.length > 1 ? 's' : ''}`), 800);
    datesLivraison.clear();
    (j.dates || []).forEach(([k, d]) => { if (/^\d{4}-\d{2}-\d{2}$/.test(d)) datesLivraison.set(k, d); });
    creneaux.clear();
    (j.creneaux || []).forEach(([k, c]) => { if (c && typeof c === 'object') creneaux.set(k, c); });
    return true;
  }

  /** Met à jour tous les affichages liés au panier. */
  function majPanier(ref) {
    sauverPanier();
    const { total: montant, aConfirmer } = totalPanier();
    const total = prix(montant) + ' HT';
    $('#cart-total-header').textContent = total;
    $('#cart-total-mini').textContent = total;
    $('#cart-bar-total').textContent = total;
    $('#drawer-total').textContent = total;
    const { colis, palettes, camions, pcs } = comptePanier();
    const parts = [];
    if (colis) parts.push(pcs ? `${pieces(pcs)} pcs` : libelleQuantite(colis, 'colis'));
    if (palettes) parts.push(libelleQuantite(palettes, 'palette'));
    if (camions) parts.push(libelleQuantite(camions, 'camion'));

    if (aConfirmer) parts.push(`${aConfirmer} prix à confirmer`);
    $('#cart-bar-count').textContent = parts.length ? parts.join(' · ') : 'Panier vide';
    const nbLignes = panier.size;
    $('#tab-badge').hidden = !nbLignes;
    $('#tab-badge').textContent = nbLignes > 99 ? '99+' : nbLignes;
    $('#tab-total').textContent = nbLignes ? prix(montant).replace(/\s?€/, ' €') : 'Panier';
    $('#drawer-note').hidden = !aConfirmer;
    $('#drawer-note').textContent = `+ ${aConfirmer} ligne${aConfirmer > 1 ? 's' : ''} au prix à confirmer par votre commercial`;

    // Petites fiches de l'accueil : compteurs + Colis / + Palette
    document.querySelectorAll(ref ? `.mini__achat [data-ref="${CSS.escape(ref)}"]` : '.mini__achat [data-ref]').forEach(b => {
      const n = panier.get(b.dataset.ref + '|' + b.dataset.type) || 0, l = b.querySelector('.mini__btn-l');
      if (l) l.innerHTML = (b.dataset.type === 'palette' ? '+ Palette' : '+ Colis') + (n ? ` <em>${n}</em>` : '');
    });
    // Sélecteurs des cartes visibles
    const refs = ref ? [ref] : [...produitsParRef.keys()];
    refs.forEach(r => {
      ['colis', 'palette', 'camion', 'cif', 'truck'].forEach(type => {
        const qte = panier.get(`${r}|${type}`) || 0;
        document.querySelectorAll(`output[data-qte="${CSS.escape(r + '|' + type)}"]`).forEach(o => {
          const pr = produitsParRef.get(r);
          o.innerHTML = affQte(pr, type, qte);
          const moins = o.previousElementSibling, plus = o.nextElementSibling;
          if (moins) moins.disabled = qte === 0;
          if (plus && pr) plus.disabled = !peutAjouter(pr, type); // plus de stock disponible : + grisé
        });
      });
    });

    const btn = $('#cart-btn');
    btn.classList.remove('is-bump'); void btn.offsetWidth; btn.classList.add('is-bump');
    if (!$('#drawer').hidden) rendreTiroir();
  }

  /**
   * Panier : la composition de la commande, des camions et des conteneurs.
   * - Au colis ;
   * - À la palette, avec le remplissage du camion en cours (palettes / 33) ;
   * - Camions complets (Trade Truck), détail de chaque camion ;
   * - Conteneurs FOB, un par port, avec leur contenu (réservés séparément, en $).
   */
  function ligneTiroir([cle, qte]) {
    const [ref, type] = cle.split('|');
    const p = produitsParRef.get(ref);
    const { nbPieces, pu } = unite(p, type);
    const m = montantLigne(p, type, qte);
    const detail = type === 'camion'
      ? `${libelleQuantite(qte, 'camion')} × ${palettesCamion(p)} palettes · ${pieces(nbPieces)} pcs × ${prix(pu)}`
      : type === 'colis' && nbPieces ? `${pieces(qte * nbPieces)} pcs × ${prix(pu)}`
      : `${libelleQuantite(qte, type)} × ${pieces(nbPieces)} pcs × ${prix(pu)}`;
    return `
      <div class="line">
        <img src="${esc(photoPrincipale(p))}" alt="">
        <div>
          <p class="line__name"><a href="#/produit/${encodeURIComponent(ref)}">${esc(p.designation)}</a></p>
          <p class="line__detail">${detail}</p>
          <div class="line__qte">
            <button type="button" class="line__step" data-dstep="${esc(cle)}" data-d="-1" aria-label="Retirer un ${type === 'palette' ? 'palette' : type}">−</button>
            <output>${affQte(p, type, qte)}</output>
            <button type="button" class="line__step" data-dstep="${esc(cle)}" data-d="1" aria-label="Ajouter un ${type === 'palette' ? 'palette' : type}" ${peutAjouter(p, type) ? '' : 'disabled'}>+</button>
            <button type="button" class="line__remove" data-remove="${esc(cle)}">Retirer</button>
          </div>
        </div>
        <div class="line__total">${m == null ? '<span class="line__tbc">Prix à<br>confirmer</span>' : prix(m)}</div>
      </div>`;
  }

  /** Date de livraison du panier : à choisir et valider par le client (J+5 jours ouvrés minimum). */
  function blocDateLivraison(g) {
    const k = esc(g.cle), cr = g.creneau;
    const date = !g.min
      ? `<div class="pdate__ligne pdate--info">${ICONES.camion}<span>Date d'arrivée à confirmer : votre commercial vous confirmera la date de livraison.</span></div>`
      : `<label for="pdate-${k}" class="pdate__lib">${ICONES.camion}<strong>Date de livraison</strong>${g.date ? '<i class="pdate__ok">✓</i>' : ''}</label>
        <input type="date" id="pdate-${k}" data-pdate="${k}" min="${g.min}" value="${g.date || ''}">
        <small>${g.cle === 'stock' || g.cle === 'truck' ? 'Au plus tôt le' : 'Après l\'arrivée, au plus tôt le'} ${fmtDateArr(g.min)} (J+${delaiOuvres()} jours ouvrés), du lundi au vendredi hors jours fériés.</small>
        ${g.date ? '' : `<button type="button" class="btn btn--sm btn--black" data-pdate-min="${k}">Valider le ${fmtDateArr(g.min)}</button>`}`;
    // Heures proposées par pas de 30 min
    const h = CONFIG.heuresLivraison, heures = [];
    for (let m = +h.de.slice(0, 2) * 60 + +h.de.slice(3); m <= +h.a.slice(0, 2) * 60 + +h.a.slice(3); m += 30) heures.push(`${String(Math.floor(m / 60)).padStart(2, '0')}:${String(m % 60).padStart(2, '0')}`);
    const choix = (champ, val, filtre) => `<select data-pcr="${k}" data-champ="${champ}" aria-label="${champ === 'debut' ? 'Heure minimale de livraison' : 'Heure maximale de livraison'}" ${!val ? 'class="is-vide"' : ''}>
        <option value="">--:--</option>${heures.filter(filtre).map(x => `<option value="${x}" ${x === val ? 'selected' : ''}>${x.replace(':', 'h')}</option>`).join('')}</select>`;
    const complet = (g.date || !g.min) && cr.heures && cr.hayonOk;
    return `<div class="pdate ${complet ? 'pdate--ok' : 'pdate--a-faire'}">
        <p class="pdate__titre"><strong>${complet ? '✓ Livraison validée' : 'Validez votre livraison'}</strong><small>Tous les champs sont obligatoires.</small></p>
        ${date}
        <div class="pdate__lib"><strong>Vos horaires de réception</strong>${cr.heures ? '<i class="pdate__ok">✓</i>' : ''}</div>
        <div class="pcreneau">
          <label>Heure minimale ${choix('debut', cr.debut, x => x < h.a)}</label>
          <label>Heure maximale ${choix('fin', cr.fin, x => !cr.debut || x > cr.debut)}</label>
        </div>
        <small>Indiquez la plage pendant laquelle vous pouvez être livré. Le transporteur passe dans cette plage : nous ne pouvons pas garantir une heure précise.</small>
        ${cr.debut && cr.fin && !cr.heures ? '<small class="pdate__err">L\'heure maximale doit être après l\'heure minimale.</small>' : ''}
        <div class="pdate__lib"><strong>Hayon nécessaire ?</strong>${cr.hayonOk ? '<i class="pdate__ok">✓</i>' : ''}</div>
        <div class="phayon" role="radiogroup" aria-label="Hayon nécessaire">
          <button type="button" role="radio" data-phayon="${k}" data-v="1" aria-checked="${cr.hayon === true}">Oui, avec hayon</button>
          <button type="button" role="radio" data-phayon="${k}" data-v="0" aria-checked="${cr.hayon === false}">Non, pas besoin</button>
        </div>
        <small>Hayon : camion équipé d'un plateau élévateur, si vous n'avez pas de quai de déchargement.</small>
      </div>`;
  }

  /** Jauge du franco d'une livraison. */
  function jaugeFranco(g, franco) {
    if (!franco) return '';
    const pct = Math.min(100, Math.round(g.montant / franco * 100));
    return `<div class="franco ${g.manque ? 'franco--manque' : 'franco--ok'}">
        <div class="franco__head"><strong>${g.manque ? `Plus que ${prix(g.manque)} HT pour le franco` : '✓ Franco atteint'}</strong><span>${prix(g.montant)} / ${prix(franco)} HT</span></div>
        <div class="franco__bar"><i style="width:${pct}%"></i></div>
      </div>`;
  }

  /** Jauge du conteneur CIF (palettes / capacité du 40' HC). */
  function jaugeConteneurCif(palettes, cap) {
    const pleins = Math.floor(palettes / cap), reste = palettes % cap;
    return `
      <div class="truck truck--cif">
        <div class="truck__head"><strong>${pleins ? `${pleins} conteneur${pleins > 1 ? 's' : ''} 40' HC plein${pleins > 1 ? 's' : ''}${reste ? ' + conteneur en cours' : ''}` : 'Conteneur 40\' HC en cours'}</strong><span>${pleins && !reste ? palettes : reste} / ${cap} palettes</span></div>
        <div class="truck__bar" style="grid-template-columns:repeat(${cap},1fr)">${Array.from({ length: cap }, (_, k) => `<i class="${k < (pleins && !reste ? cap : reste) ? 'on' : ''}"></i>`).join('')}</div>
        <p class="dsec__sub">${palettes < cap ? `Encore ${cap - palettes} palette${cap - palettes > 1 ? 's' : ''} pour atteindre le minimum (1 conteneur).` : reste ? `Conteneur suivant : ${reste} / ${cap} palettes. Complétez-le pour optimiser le transport.` : 'Conteneur complet.'}</p>
      </div>`;
  }

  function sectionTiroir(titre, contenu, sous = '') {
    return `<section class="dsec"><h3 class="dsec__title">${titre}</h3>${sous ? `<p class="dsec__sub">${sous}</p>` : ''}${contenu}</section>`;
  }

  /** Jauge du camion en cours de remplissage avec les palettes du panier. */
  function jaugeCamion(nbPalettes, mixte = false) {
    const cap = CONFIG.palettesParCamion;
    const pleins = Math.floor(nbPalettes / cap), reste = nbPalettes % cap;
    const vu = pleins && !reste ? cap : reste; // camion pile plein : 33 / 33, jauge pleine
    return `
      <div class="truck">
        <div class="truck__head"><strong>${mixte ? (pleins ? `${pleins} camion${pleins > 1 ? 's' : ''} mixte${pleins > 1 ? 's' : ''} plein${pleins > 1 ? 's' : ''}${reste ? ' + camion en cours' : ''}` : 'Camion mixte en cours') : pleins ? `${pleins} camion${pleins > 1 ? 's' : ''} plein${pleins > 1 ? 's' : ''} + camion en cours` : 'Camion en cours'}</strong><span>${vu} / ${cap} palettes</span></div>
        <div class="truck__bar">${Array.from({ length: cap }, (_, k) => `<i class="${k < vu ? 'on' : ''}"></i>`).join('')}</div>
        <p class="dsec__sub">${reste ? (mixte ? `Encore ${cap - reste} palette${cap - reste > 1 ? 's' : ''} pour compléter le camion mixte (références au choix).` : `Encore ${cap - reste} palette${cap - reste > 1 ? 's' : ''} pour compléter le camion.`) : mixte ? 'Camion mixte complet.' : 'Camion complet.'}</p>
      </div>`;
  }

  function rendreTiroir() {
    const corps = $('#drawer-body');
    const ports = data.fob.ports.map(p => p.id).filter(id => fob.conteneurs.get(id)?.lignes.size);
    const paniers = paniersListe(), franco = francoClient();
    const onglets = [...paniers.map(g => g.cle), ...(ports.length ? ['fob'] : [])];
    if (!onglets.includes(panierActif)) panierActif = onglets[0] || null;
    const g = paniers.find(x => x.cle === panierActif);
    const btn = $('#checkout-btn'), bloc = $('#drawer-franco');

    // Montant FOB (en $, hors total €)
    const totalFob = ports.reduce((t, id) => t + bilanConteneur(id).montant, 0);
    $('#drawer-fob').hidden = !ports.length || panierActif === 'fob';
    $('#drawer-fob').textContent = `+ ${ports.length} conteneur${ports.length > 1 ? 's' : ''} FOB · ${fmtUsd.format(totalFob)} (réservation séparée)`;

    // Pied du tiroir : total et validation du panier affiché
    $('#drawer-total').textContent = prix(g ? g.montant : 0) + ' HT';
    btn.textContent = g ? `Valider le ${titrePanier(g.cle).replace(/^Panier/, 'panier')}` : 'Valider la commande';
    btn.disabled = !g || !g.pret;
    if (bloc) {
      const msg = !g ? '' : g.cif ? (g.pret ? '' : `Minimum 1 conteneur 40' HC complet : encore ${g.cap - g.palettes} palette${g.cap - g.palettes > 1 ? 's' : ''} à ajouter (${g.palettes} / ${g.cap}).`)
        : g.truck && g.palettes < g.cap ? `Minimum 1 camion mixte complet : encore ${g.cap - g.palettes} palette${g.cap - g.palettes > 1 ? 's' : ''} à ajouter (${g.palettes} / ${g.cap}).`
        : g.manque ? `Commande minimum : ${prix(franco)} HT par livraison (franco). Il manque ${prix(g.manque)} HT.`
        : g.min && !g.date ? 'Choisissez et validez votre date de livraison pour valider ce panier.'
        : !g.creneau.heures ? 'Indiquez l\'heure minimale et l\'heure maximale de livraison.'
        : !g.creneau.hayonOk ? 'Indiquez si un hayon est nécessaire (oui ou non).' : '';
      bloc.hidden = !msg; bloc.textContent = msg;
    }

    if (!onglets.length) {
      corps.innerHTML = '<div class="empty"><strong>Votre panier est vide</strong>Ajoutez des colis, des palettes, un camion ou un conteneur FOB depuis le catalogue.</div>';
      return;
    }
    // Onglets : un par panier
    let html = onglets.length > 1 || paniers.some(x => x.cle !== 'stock') ? `<div class="ptabs" role="tablist">${onglets.map(k => {
      const x = paniers.find(y => y.cle === k);
      const etat = !x ? '' : x.pret ? '<i class="ptab__ok" aria-label="prêt">✓</i>' : '';
      return `<button type="button" class="ptab ${k === 'stock' ? '' : k === 'fob' || k.startsWith('cif:') ? 'ptab--fob' : 'ptab--arr'}" role="tab" data-ptab="${esc(k)}" aria-selected="${k === panierActif}">
        <span>${esc(titrePanier(k))}</span><small>${x ? prix(x.montant) + ' HT' : fmtUsd.format(totalFob)}${etat}</small></button>`;
    }).join('')}</div>` : '';

    if (panierActif === 'fob') {
      html += sectionTiroir(`Direct Usine (FOB) · ${ports.length} conteneur${ports.length > 1 ? 's' : ''}`, ports.map(panneauConteneur).join(''),
        'Prix FOB en dollars US au départ du port. MOQ : 1 conteneur complet par port, réservé séparément.');
    } else if (g?.cif) {
      html += `<section class="dsec dsec--livr">
        <p class="dsec__sub">Palette Import : fabrication en Asie, livraison chez vous sur palettes <strong>${fourchetteCif()}</strong> (3 à 6 mois). Prix CIF en € HT par pièce, transport jusqu'en France compris.</p>
        ${jaugeConteneurCif(g.palettes, g.cap)}
        ${g.lignes.map(ligneTiroir).join('')}
      </section>
      <p class="dsec__sub drawer__aide">Minimum de commande : 1 conteneur 40' HC (${g.cap} palettes), produits d'un même port de départ, mélange de références libre. Hors franco.</p>`;
    } else if (g) {
      const ordre = { colis: 0, palette: 1, truck: 1, camion: 2 };
      const ls = [...g.lignes].sort((a, b) => ordre[a[0].split('|')[1]] - ordre[b[0].split('|')[1]]);
      const nbPal = ls.filter(([c]) => c.endsWith('|palette')).reduce((t, [, q]) => t + q, 0);
      html += `<section class="dsec dsec--livr">
        ${g.truck ? `<p class="dsec__sub">Truck Pal : palettes du stock France en camion mixte, prix palette −5 % supplémentaires. Minimum 1 camion complet (${g.cap} palettes), références au choix.</p>`
          : g.cle !== 'stock' ? '<p class="dsec__sub">Précommande : ces produits arrivent prochainement et sont livrés à part, après leur arrivée.</p>' : ''}
        ${g.truck ? jaugeCamion(g.palettes, true) : ''}
        ${blocDateLivraison(g)}
        ${g.truck ? '' : jaugeFranco(g, franco)}
        ${!g.truck && nbPal ? jaugeCamion(nbPal) : ''}
        ${ls.map(ligneTiroir).join('')}
      </section>`;
      if (paniers.length > 1) html += `<p class="dsec__sub drawer__aide">Chaque panier est une livraison séparée : il se valide à part${g.truck ? '' : ` et doit atteindre le franco de ${prix(franco)} HT`}.</p>`;
    }
    corps.innerHTML = html;
  }

  function ouvrirTiroir() {
    rendreTiroir();
    $('#drawer').hidden = false;
    $('#drawer-overlay').hidden = false;
    $('#tab-panier').classList.add('is-open');
    document.body.style.overflow = 'hidden';
    $('#drawer-close').focus();
  }
  function fermerTiroir() {
    $('#drawer').hidden = true;
    $('#drawer-overlay').hidden = true;
    $('#tab-panier').classList.remove('is-open');
    document.body.style.overflow = '';
  }

  /* ---------- Téléphone : panneaux du bas (rayons, recherche, aide) ---------- */
  let panneauOuvert = null;
  function ouvrirPanneau(type) {
    if (panneauOuvert === type) { fermerPanneau(); return; }
    fermerTiroir();
    const corps = $('#sheet-body');
    if (type === 'rayons') {
      $('#sheet-title').textContent = 'Rayons';
      const onglets = pres.onglets.filter(o => !o.masque);
      corps.innerHTML = `
        <div class="sheet-rayons">${onglets.map(o => {
          const n = filtrerParMode(produitsOnglet(o)).length;
          const src = o.banniere || (CONFIG.bannieresRayons.includes(o.rayon) ? `images/rayons/${o.rayon}-telephone.jpg` : '');
          const img = src ? `style="background-image:url('${esc(src)}')"` : '';
          return `<a href="#/rayon/${encodeURIComponent(o.id)}" class="sheet-rayon" ${img}><strong>${esc(o.nom)}</strong><small>${n} produit${n > 1 ? 's' : ''}</small></a>`;
        }).join('')}</div>
        <div class="sheet-liens">
          <a href="#/pilotage">🎯 Piloter mon activité</a>${arrivagesVisibles() ? '<a href="#/arrivages">🚚 Arrivages</a>' : ''}<a href="#/selection/nouveautes">Nouveautés</a><a href="#/selection/top-ub">Meilleures ventes</a>
          <a href="#/reassort">Réassort Express</a><a href="#/import">Import / export Excel</a><a href="#/stats">Mes statistiques</a>
        </div>`;
    } else if (type === 'recherche') {
      $('#sheet-title').textContent = 'Rechercher';
      corps.innerHTML = `
        <form class="search search--sheet" id="sheet-search" role="search">
          <input type="search" id="sheet-q" placeholder="Produit, référence, gencod…" aria-label="Rechercher" autocomplete="off" enterkeyhint="search">
          <button type="submit" class="search__btn" aria-label="Rechercher"><svg viewBox="0 0 24 24" aria-hidden="true"><circle cx="11" cy="11" r="7"/><path d="m20 20-3.5-3.5"/></svg></button>
        </form>
        ${scannerDispo() ? '<a href="#/scanner" class="btn btn--black btn--block sheet-scan">📷 Scanner un code-barres</a>' : ''}
        <div id="sheet-res" class="sheet-res"><p class="sheet-astuce">Tapez un nom, une référence ou scannez un gencod (EAN).</p></div>`;
      const champ = $('#sheet-q'), res = $('#sheet-res');
      champ.addEventListener('input', () => {
        const q = champ.value.trim();
        if (q.length < 2) { res.innerHTML = '<p class="sheet-astuce">Tapez un nom, une référence ou scannez un gencod (EAN).</p>'; return; }
        const liste = filtrerParMode(rechercher(q));
        res.innerHTML = liste.length
          ? liste.slice(0, 8).map(p => `
              <a href="#/produit/${encodeURIComponent(p.ref)}" class="sheet-hit">
                <img src="${esc(photoPrincipale(p))}" alt="" loading="lazy">
                <span><strong>${esc(p.designation)}</strong><small>Réf. ${esc(p.ref)}${p.marque ? ' · ' + esc(p.marque) : ''}</small></span>
                <b>${prixPce(p.prixUnitaire)}</b>
              </a>`).join('') + (liste.length > 8 ? `<a class="btn btn--black btn--block" href="#/recherche?q=${encodeURIComponent(q)}">Voir les ${liste.length} résultats</a>` : '')
          : '<p class="sheet-astuce">Aucun produit trouvé.</p>';
      });
      $('#sheet-search').addEventListener('submit', e => {
        e.preventDefault();
        const q = champ.value.trim();
        if (q) location.hash = '#/recherche?q=' + encodeURIComponent(q);
      });
    } else if (type === 'aide') {
      $('#sheet-title').textContent = 'Besoin d\'aide ?';
      corps.innerHTML = `
        <div class="sheet-aide">
          <button type="button" class="sheet-action" data-act="ia"><span class="fab__badge">IA</span><span><strong>Assistant 24h/24</strong><small>Une question sur un produit, un stock, une commande</small></span></button>
          <a class="sheet-action" href="https://wa.me/${esc(CONFIG.numeroWhatsApp)}" target="_blank" rel="noopener"><span class="sheet-action__wa">${$('#wa-link .fab__icon').innerHTML}</span><span><strong>Mon commercial</strong><small>Sur WhatsApp</small></span></a>
          <a class="sheet-action" href="#/reassort"><span class="sheet-action__ico">↻</span><span><strong>Réassort Express</strong><small>Recommander depuis mon historique</small></span></a>
          <a class="sheet-action" href="#/compte"><span class="sheet-action__ico">☺</span><span><strong>Mon espace client</strong><small>Commandes, statistiques, import Excel</small></span></a>
        </div>`;
      corps.querySelector('[data-act="ia"]').addEventListener('click', () => { fermerPanneau(); $('#ia-open').click(); });
    }
    panneauOuvert = type;
    $('#sheet').hidden = false;
    $('#sheet-overlay').hidden = false;
    document.body.classList.add('sheet-open');
    document.querySelectorAll('#tabbar [data-sheet]').forEach(t => t.classList.toggle('is-open', t.dataset.sheet === type));
    if (type === 'recherche') setTimeout(() => $('#sheet-q').focus(), 50);
  }
  function fermerPanneau() {
    if (!panneauOuvert) return;
    panneauOuvert = null;
    $('#sheet').hidden = true;
    $('#sheet-overlay').hidden = true;
    document.body.classList.remove('sheet-open');
    document.querySelectorAll('#tabbar [data-sheet]').forEach(t => t.classList.remove('is-open'));
  }

  /* ---------- Toast ---------- */
  let minuterieToast = null;
  function toast(texte) {
    const t = $('#toast');
    t.textContent = texte;
    t.classList.add('is-visible');
    clearTimeout(minuterieToast);
    minuterieToast = setTimeout(() => t.classList.remove('is-visible'), 2200);
  }

  /* =========================================================
     Pages
     ========================================================= */
  const SELECTIONS = {
    nouveautes: { kicker: 'Arrivages', titre: 'Les Nouveautés', couleur: 'noir', image: 'images/selections/nouveautes.jpg' },
    imbattables: { kicker: 'Prix bas toute l\'année', titre: 'Les Imbattables', couleur: 'jaune', image: 'images/selections/imbattables.jpg' },
    'top-ub': { kicker: 'Meilleures rotations', titre: 'Les Top UB', couleur: 'rouge', image: 'images/selections/top-ub.jpg' }
  };

  const OFFRES = [
    { marque: 'Ultranet', titre: 'Ménage malin', fond: '#1F4D3A', texte: '#FFFFFF', image: 'images/hero/hero-tampons.jpg', lien: '#/recherche?q=' + encodeURIComponent('tampon') },
    { marque: 'Ultranet', titre: 'Sols nickel', fond: '#7A1630', texte: '#FFFFFF', image: 'images/hero/hero-housse-sol.jpg', lien: '#/recherche?q=microfibre' },
    { marque: 'Mamie Georgette', titre: 'Recettes de grand-mère', fond: '#2A2A2A', texte: '#FFFFFF', image: 'images/produits/MG076.jpg', contain: true, lien: '#/marque/' + encodeURIComponent('Mamie Georgette') },
    { marque: 'Jardin d\'Orient', titre: 'Brosserie', fond: '#2B2118', texte: '#E9D7B5', image: 'images/hero/hero-brosserie.jpg', lien: '#/recherche?q=brosse' },
    { marque: 'Jardin d\'Orient', titre: 'Dubai style, parfums de linge', fond: '#5A3A1E', texte: '#FFFFFF', image: 'images/produits/JO013.jpg', contain: true, lien: '#/recherche?q=' + encodeURIComponent('parfum de linge') },
    { marque: 'Biguine Paris', titre: 'Beauté cheveux', fond: '#111111', texte: '#E8C77A', image: 'images/produits/JCB015.jpg', contain: true, lien: '#/rayon/beaute' }
  ];

  const MARQUES = [
    { nom: 'Jardin d\'Orient', sous: 'Parfums d\'intérieur & entretien', cls: 'jo', filtre: 'Jardin d\'Orient', couleur: '#0F3B2E', accent: '#D4AF37', logo: 'images/marques/jardin-d-orient.png' },
    { nom: 'Mamie Georgette', sous: 'Les secrets naturels', cls: 'mg', filtre: 'Mamie Georgette', couleur: '#E30613', accent: '#FFF4E8', logo: 'images/marques/mamie-georgette.png' },
    { nom: 'ULTRAnet', sous: 'Le ménage malin', cls: 'ul', filtre: 'Ultranet', couleur: '#0057B8', accent: '#FFD400', logo: 'images/marques/ultranet.png' },
    { nom: 'BIGUINE', sous: 'Paris · Beauté', cls: 'bg', filtre: 'Biguine Paris', couleur: '#111111', accent: '#F4B6C2', logo: 'images/marques/biguine.png' },
    { nom: 'Lilas', sous: 'Hygiène & bébé', cls: 'li', filtre: 'Lilas', couleur: '#1B4BA0', accent: '#EDE4FF', logo: 'images/marques/lilas.png' },
    { nom: 'KYUFI', sous: 'Thés & infusions', cls: 'ky', filtre: 'Kyufi', couleur: '#111111', accent: '#E8F5E9', logo: 'images/marques/kyufi.png' }
  ];

  /* ---------- Sélecteur de mode d'achat ---------- */
  function selecteurMode() {
    return `
      <div class="modes" role="radiogroup" aria-label="Mode d'achat">
        ${Object.entries(MODES).filter(([id]) => id !== 'camion' || CONFIG.tradeTruckActif).map(([id, m]) => `
          <button type="button" role="radio" class="mode ${(id === 'fob' || id === 'cif') && !fobAutorise() ? 'is-locked' : ''}" data-mode="${id}" aria-checked="${id === modeAchat}">
            <strong>${esc(m.titre)}</strong><small>${(id === 'fob' || id === 'cif') && !fobAutorise() ? 'Sur autorisation' : esc(m.sous)}</small>
          </button>`).join('')}
      </div>`;
  }

  /** Applique un mode d'achat (boutons de l'en-tête, attribut du body). */
  function appliquerMode(id) {
    modeAchat = id;
    document.body.dataset.mode = id;
    document.querySelectorAll('.mode').forEach(b => b.setAttribute('aria-checked', b.dataset.mode === id ? 'true' : 'false'));
  }

  /** Le client connecté a-t-il accès à l'offre FOB ? */
  const fobAutorise = () => !!data.client.autorisationFob;

  function changerMode(id) {
    if (!MODES[id] || id === modeAchat) return;
    if (id === 'camion' && !CONFIG.tradeTruckActif) return;
    if ((id === 'fob' || id === 'cif') && !fobAutorise()) { toast(`Offre ${MODES[id].titre} sur autorisation : contactez votre commercial`); return; }
    appliquerMode(id);
    toast(`Mode ${MODES[id].titre}`);
    majBarres();
    if (rerendreListe) rerendreListe();
  }

  /** Mode utilisé pour dessiner une carte du catalogue courant (FOB n'en a pas : affichage standard). */
  function MODE_CARTE() { return modeAchat === 'fob' ? 'standard' : modeAchat; }
  const enModeCif = () => modeAchat === 'cif';
  function enModeFob() { return modeAchat === 'fob'; }

  /**
   * Visible hors FOB ?
   * - produit « FOB seulement » : non ;
   * - en stock : oui ;
   * - hors stock : oui s'il est permanent (affiché « Rupture »), sinon non (il ne reste visible qu'en FOB).
   */
  const visibleHorsFob = p => visiblePourClient(p) && !p.fobSeulement && (p.enStock !== false || forceEnRupture(p));
  const enRupture = p => p.enStock === false;

  /** Produits visibles selon le mode d'achat. */
  function filtrerParMode(liste) {
    // FOB (clients autorisés) : produits ayant une offre FOB, filtrés par port
    if (modeAchat === 'fob') return fobAutorise() ? liste.filter(p => p.fob && visiblePourClient(p) && (fob.portFiltre === 'tous' || p.fob.port === fob.portFiltre)
      && (!fob.saison || p.saison === fob.saison) && (!fob.theme || p.thematique === fob.theme) && (!fob.pret || pretACharger(p))) : [];
    // CIF Trade Pal : produits FOB qui ont un prix CIF et une palettisation
    if (modeAchat === 'cif') return cifAutorise() ? liste.filter(p => cifDispo(p) && visiblePourClient(p)) : [];
    liste = liste.filter(visibleHorsFob);
    if (modeAchat === 'tradepal') return liste.filter(p => p.paletteDisponible || enRupture(p));
    if (modeAchat === 'camion') return liste.filter(p => p.eligibleCamion);
    return liste;
  }

  /** Carte compacte pour les rangées de l'accueil : photo, nom, prix, ajout d'un colis. */
  function carteMini(p, { arrivage = false } = {}) {
    const ok = peutAjouter(p, 'colis') && p.piecesColis;
    const m = marge(p);
    return `
      <article class="mini">
        <a href="#/produit/${encodeURIComponent(p.ref)}" class="mini__photo" aria-label="${esc(p.designation)}">
          ${pastillePromo(p)}${p.badge ? `<span class="badge badge--${esc(p.badge)}">${esc(p.badge)}</span>` : ''}
          <img src="${esc(photoPrincipale(p))}" alt="" loading="lazy">
        </a>
        <p class="card__brand">${esc(p.marque || '')}</p>
        <a href="#/produit/${encodeURIComponent(p.ref)}" class="mini__name">${esc(p.designation)}</a>
        <p class="mini__prix ${p.promo ? 'mini__prix--promo' : ''}">${p.promo && !prixMasques() ? `<s>${fmtEuro.format(p.promo.avant)}</s> ` : ''}${prixPce(p.prixUnitaire)}</p>
        ${arrivage ? ligneArrivage(p, true) : ''}
        <p class="mini__colis">Colis de ${pieces(p.piecesColis)} pcs${m != null && m > 0 && margeVisible() ? ` <span class="marge">Marge ${m.toLocaleString('fr-FR', { maximumFractionDigits: 0 })} %</span>` : ''}</p>
        ${prixMasques() ? '' : boutonsMini(p, ok)}
      </article>`;
  }
  /** Deux boutons sur les petites fiches : + Colis et + Palette (avec les pièces ajoutées et ce qui est déjà au panier). */
  function boutonsMini(p, okColis) {
    const okPal = !!p.piecesPalette && peutAjouter(p, 'palette');
    const nC = panier.get(p.ref + '|colis') || 0, nP = panier.get(p.ref + '|palette') || 0;
    const pp = p.piecesPalette ? prixPalette(p) : null;
    return `<div class="mini__achat">
        <button type="button" class="mini__btn mini__btn--colis" data-step="1" data-ref="${esc(p.ref)}" data-type="colis" ${okColis ? '' : 'disabled'}>
          <span class="mini__btn-l">+ Colis${nC ? ` <em>${nC}</em>` : ''}</span><span class="mini__btn-s">${pasLibelle(p)}</span></button>
        <button type="button" class="mini__btn mini__btn--palette" data-step="1" data-ref="${esc(p.ref)}" data-type="palette" ${okPal ? '' : 'disabled'}
          ${okPal ? '' : 'title="Pas de vente à la palette pour ce produit"'}>
          <span class="mini__btn-l">+ Palette${nP ? ` <em>${nP}</em>` : ''}</span><span class="mini__btn-s">${p.piecesPalette ? `${pieces(p.piecesPalette)} pcs${pp != null ? ` · ${prix(pp)}` : ''}` : 'n.c.'}</span></button>
      </div>`;
  }

  /** Rangée horizontale de produits (photo d'abord, en stock, visibles pour le client). */
  function rangeeProduits(titre, selection, critere, { nb = 16, classe = '', grandes = false } = {}) {
    const base = p => p.enStock !== false && !p.fobSeulement;
    let liste = filtrerParMode(data.produits.filter(p => base(p) && critere(p)));
    // Sélection courte : on complète avec des produits en stock, photographiés et chiffrés
    if (liste.length < nb) {
      const deja = new Set(liste.map(p => p.ref));
      liste = liste.concat(filtrerParMode(data.produits.filter(p => !deja.has(p.ref) && base(p) && p.photo !== false && p.prixUnitaire != null))
        .sort((a, b) => (b.stockDispo || 0) - (a.stockDispo || 0)).slice(0, nb - liste.length));
    }
    liste = liste.sort((a, b) => (b.photo !== false) - (a.photo !== false)).slice(0, nb);
    if (!liste.length) return '';
    return `
      <section class="section rangee ${classe}">
        <div class="section__row">
          <h2 class="section__title">${esc(titre)}</h2>
          <a href="#/selection/${selection}" class="rangee__voir">Tout voir ${ICONES.fleche}</a>
        </div>
        <div class="rangee__track ${grandes ? 'rangee__track--grandes' : ''}">${liste.map(p => grandes ? carteProduit(p) : carteMini(p)).join('')}</div>
      </section>`;
  }

  /* ---------- Carrousel de l'accueil : produits ou collections, réglés dans l'admin (Ports & clients › Carrousel) ----------
     Diapositive : { type: 'produit' | 'collection', cible: référence ou lien (#/selection/…, #/marque/…, #/rayon/…),
                     titre, etiquette, couleur: jaune | noir | rouge, image (facultative) } */
  const CARROUSEL_DEFAUT = [
    { type: 'collection', cible: '#/selection/top-ub', titre: 'Le ménage à prix choc', etiquette: 'TOP UB', couleur: 'jaune', image: 'images/hero/hero-tampons.jpg', pastille: 0.5 },
    { type: 'collection', cible: '#/selection/imbattables', titre: 'Prix bas toute l\'année', etiquette: 'IMBATTABLES', couleur: 'noir', image: 'images/hero/hero-housse-sol.jpg' },
    { type: 'produit', cible: 'MG076', titre: 'Vinaigre ménager citron', etiquette: 'NOUVEAUTÉ', couleur: 'rouge' }
  ];
  /** Collections proposées dans l'admin : sélections, rayons et marques. */
  function collectionsCarrousel() {
    return [
      ...Object.entries(SELECTIONS).map(([id, x]) => ({ lien: '#/selection/' + id, nom: x.titre, image: x.image })),
      ...pres.onglets.filter(o => !o.masque).map(o => ({ lien: '#/rayon/' + encodeURIComponent(o.id), nom: 'Rayon ' + o.nom,
        image: o.banniere || (CONFIG.bannieresRayons.includes(o.rayon) ? `images/rayons/${o.rayon}-ordinateur.jpg` : '') })),
      ...MARQUES.map(m => ({ lien: '#/marque/' + encodeURIComponent(m.filtre), nom: 'Marque ' + m.nom, image: '' }))
    ];
  }
  const diapositivesConfig = () => {
    const l = (!clientApercu && compte.etat === 'connecte' && Array.isArray(compte.carrousel) ? compte.carrousel : pres.carrousel);
    return Array.isArray(l) && l.length ? l : CARROUSEL_DEFAUT;
  };
  /** Diapositive prête à afficher (produit introuvable ou masqué : ignorée). */
  function diapositive(d) {
    const couleur = ['jaune', 'noir', 'rouge'].includes(d.couleur) ? d.couleur : 'noir';
    if (d.type === 'produit') {
      const p = produitsParRef.get(d.cible);
      if (!p || !visiblePourClient(p)) return null;
      return { couleur, etiquette: d.etiquette || (p.badge === 'NEW' ? 'NOUVEAUTÉ' : 'À LA UNE'), titre: d.titre || p.designation, sous: p.marque || '',
        image: d.image || photoPrincipale(p), contain: !d.image, lien: '#/produit/' + encodeURIComponent(p.ref),
        pastille: prixMasques() ? null : (d.pastille ?? p.prixUnitaire), alt: p.designation };
    }
    const c = collectionsCarrousel().find(x => x.lien === d.cible);
    let image = d.image || c?.image;
    if (!image && d.cible?.startsWith('#/marque/')) { // marque sans visuel : photo d'un de ses produits
      const m = decodeURIComponent(d.cible.slice(9)); const p = data.produits.find(x => x.marque === m && x.photo !== false && x.enStock !== false);
      image = p ? photoPrincipale(p) : ''; if (p) d = { ...d, _contain: true };
    }
    return { couleur, etiquette: d.etiquette || 'COLLECTION', titre: d.titre || c?.nom || 'Collection', sous: '', image, contain: !!d._contain,
      lien: d.cible || '#/', pastille: prixMasques() ? null : d.pastille ?? null, alt: d.titre || c?.nom || '' };
  }
  function carrouselAccueil() {
    const ds = diapositivesConfig().map(diapositive).filter(Boolean).slice(0, 8);
    if (!ds.length) return '';
    return `
        <section class="hero hero--plein" aria-roledescription="carrousel" aria-label="À la une">
        <div class="hero__track" id="hero-track">${ds.map((d, i) => `
          <div class="slide slide--${d.couleur}" role="group" aria-roledescription="diapositive" aria-label="${i + 1} sur ${ds.length}">
            <div class="slide__text">
              <span class="slide__tag">${esc(d.etiquette)}</span>
              <h2 class="slide__title">${esc(d.titre)}</h2>
              ${d.sous ? `<p class="slide__sub">${esc(d.sous)}</p>` : ''}
              ${d.pastille != null ? `<div class="slide__pastille" aria-label="À partir de ${esc(prix(d.pastille))} HT par pièce"><small>À PARTIR DE</small><b>${fmtEuro.format(d.pastille).replace(' ', '&nbsp;')}</b><small>HT / PIÈCE</small></div>` : ''}
            </div>
            <div class="slide__img ${d.contain ? 'slide__img--contain' : ''}">${d.image ? `<img src="${esc(d.image)}" alt="${esc(d.alt)}" ${i ? 'loading="lazy"' : ''}>` : ''}</div>
            <a href="${esc(d.lien)}" class="btn btn--red slide__cta">DÉCOUVRIR ${ICONES.fleche}</a>
          </div>`).join('')}
        </div>
        <div class="hero__dots" id="hero-dots" role="tablist" aria-label="Choisir un visuel">
          ${ds.map((_, i) => `<button type="button" role="tab" aria-label="Visuel ${i + 1}" data-slide="${i}"></button>`).join('')}
        </div>
        </section>`;
  }

  /** Accueil : marchandise Direct Usine prête à charger sous 30 jours (clients autorisés au FOB). */
  function rangeePretACharger() {
    if (!fobAutorise() || prixMasques()) return '';
    const liste = data.produits.filter(p => pretACharger(p) && visiblePourClient(p))
      .sort((a, b) => (a.delaiChargement - b.delaiChargement) || ((b.photo !== false) - (a.photo !== false))).slice(0, 16);
    if (!liste.length) return '';
    return `
      <section class="section rangee rangee--pret">
        <div class="section__row">
          <h2 class="section__title">🚢 Prêt à charger · ${CONFIG.joursPretACharger} jours</h2>
          <a href="#/pret-a-charger" class="rangee__voir">Tout voir ${ICONES.fleche}</a>
        </div>
        <p class="section__sub">Marchandise disponible à l'usine : chargée dans les ${CONFIG.joursPretACharger} jours après votre commande. Prix FOB en dollars.</p>
        <div class="rangee__track">${liste.map(p => `
          <article class="mini mini--fob">
            <a href="#/produit/${encodeURIComponent(p.ref)}" class="mini__photo" aria-label="${esc(p.designation)}">
              <span class="pret-tag">🚢 ${p.delaiChargement} j</span>
              ${p.photo === false ? `<span class="fob-nophoto">${ICONES.carton}</span>` : `<img src="${esc(photoPrincipale(p))}" alt="" loading="lazy">`}
            </a>
            <p class="card__brand">${esc(p.marque || '')}</p>
            <a href="#/produit/${encodeURIComponent(p.ref)}" class="mini__name">${esc(p.designation)}</a>
            <p class="mini__prix">${prixUsd(p.fob.prixFob)}${+p.fob.prixFob > 0 ? '<small>/pce</small>' : ''}</p>
            <p class="mini__colis">${ICONES.ancre} ${esc(nomPort(p.fob.port))}${p.piecesColis ? ` · ${pieces(p.piecesColis)} pcs/ctn` : ''}</p>
            <a href="#/pret-a-charger" class="btn btn--black btn--sm mini__add">Commander</a>
          </article>`).join('')}</div>
      </section>`;
  }

  /** Page « Prêt à charger » : produits Direct Usine chargés sous 30 jours, affichés en mode FOB. */
  function pagePretACharger() {
    if (!fobAutorise()) return pageIntrouvable();
    if (modeAchat !== 'fob') { appliquerMode('fob'); majBarres(); }
    pageListe({
      bandeau: bandeauSimple('Direct Usine', `Prêt à charger sous ${CONFIG.joursPretACharger} jours`, 'noir'),
      produits: data.produits.filter(pretACharger),
      sousCategories: [], vide: 'Aucune marchandise prête à charger pour le moment'
    });
  }

  /** Accueil : rangée des arrivages (clients autorisés), les plus proches d'abord. */
  function rangeeArrivages() {
    if (!arrivagesVisibles()) return '';
    const cle = p => arrivageDate(p.arrivage) || (arrivageImminent(p.arrivage) ? '0' : '9');
    const liste = data.produits.filter(p => p.arrivage && !p.fobSeulement && visiblePourClient(p))
      .sort((a, b) => cle(a).localeCompare(cle(b)) || (b.photo !== false) - (a.photo !== false)).slice(0, 16);
    if (!liste.length) return '';
    return `
      <section class="section rangee rangee--arrivages">
        <div class="section__row">
          <h2 class="section__title">🚚 Arrivages</h2>
          <a href="#/arrivages" class="rangee__voir">Tout voir ${ICONES.fleche}</a>
        </div>
        <div class="rangee__track">${liste.map(p => carteMini(p, { arrivage: true })).join('')}</div>
      </section>`;
  }

  /** Les 5 produits mis en avant (admin › Ports & clients › À la une) ; à défaut, 5 meilleures ventes en stock. */
  const refsALaUne = () => ((!clientApercu && compte.etat === 'connecte' && Array.isArray(compte.aLaUne)) ? compte.aLaUne : (pres.aLaUne || [])).filter(Boolean);
  function sectionALaUne() {
    let liste = refsALaUne().map(r => produitsParRef.get(r)).filter(p => p && visiblePourClient(p) && !p.fobSeulement);
    if (!liste.length) liste = filtrerParMode(data.produits.filter(p => p.enStock !== false && !p.fobSeulement && p.photo !== false && p.prixUnitaire != null
      && (['TOP', 'BEST'].includes(p.badge) || p.flags?.bestSeller || p.flags?.top)));
    liste = liste.slice(0, 5);
    if (!liste.length) return '';
    return `
      <section class="section a-la-une">
        <h2 class="section__title">⭐ À la une</h2>
        <div class="grid grid--une">${liste.map(p => carteProduit(p)).join('')}</div>
      </section>`;
  }

  /* ---------- Accueil ---------- */
  function pageAccueil() {
    const c = data.client;
    app.innerHTML = `
      <div class="container">
        <p class="welcome"><strong>Bienvenue ${esc(c.civilite)} ${esc(c.nom)},</strong><span>ravi de vous revoir.</span></p>
        <div data-invite-appli class="appli-invite--accueil">${boutonInstallation()}</div>

        <!-- Grand carrousel pleine largeur, juste sous le bienvenue -->
        ${carrouselAccueil()}

        <!-- Sections de l'accueil : ordre, affichage et contenu réglés dans l'admin › Page d'accueil -->
        ${sectionsAccueil()}

      </div>`;
    demarrerCarrousel();
  }

  /* ---------- Carrousel (défilement auto toutes les 5 s) ---------- */
  function demarrerCarrousel() {
    const piste = $('#hero-track');
    if (!piste) return;
    const points = [...document.querySelectorAll('#hero-dots button')];
    const nb = points.length;
    let index = 0;

    const aller = i => {
      index = (i + nb) % nb;
      piste.style.transform = `translateX(-${index * 100}%)`;
      points.forEach((b, j) => b.setAttribute('aria-current', j === index ? 'true' : 'false'));
      [...piste.children].forEach((s, j) => s.setAttribute('aria-hidden', j === index ? 'false' : 'true'));
    };
    const relancer = () => {
      clearInterval(minuterieCarrousel);
      minuterieCarrousel = setInterval(() => aller(index + 1), CONFIG.dureeCarrousel);
    };
    points.forEach(b => b.addEventListener('click', () => { aller(+b.dataset.slide); relancer(); }));

    // Glisser du doigt sur téléphone
    let x0 = null;
    piste.addEventListener('touchstart', e => { x0 = e.touches[0].clientX; }, { passive: true });
    piste.addEventListener('touchend', e => {
      if (x0 == null) return;
      const dx = e.changedTouches[0].clientX - x0;
      if (Math.abs(dx) > 40) { aller(index + (dx < 0 ? 1 : -1)); relancer(); }
      x0 = null;
    });

    aller(0);
    relancer();
  }

  /* ---------- Liste de produits (rayon, sélection, recherche, marque) ---------- */
  /** Prix utilisé pour le tri : prix FOB en mode FOB, sinon prix unitaire. */
  const prixTri = p => modeAchat === 'fob' ? p.fob?.prixFob : p.prixUnitaire;

  /* « Par collection » : les produits d'une même gamme se suivent — sous-famille, collection,
     puis la marque (toute la marque ensemble), le type de produit (début de la désignation), et les tailles dans l'ordre (24, 28, 32 cm…). */
  const gamme = p => normaliser(p.designation || '').replace(/[^a-z ]+/g, ' ').trim().split(/\s+/).filter(m => m.length > 1).slice(0, 2).map(m => m.replace(/(s|x)$/, '')).join(' ');
  /* Marque d'un produit pour le tri : celle de la fiche, sinon une marque connue citée dans la désignation
     (« Farine t55 1kg milia », « Mentos 3x38gr mint »), sinon le type de produit. */
  let marquesTri = null; const groupeCache = new WeakMap();
  const motsDe = t => normaliser(t || '').replace(/[^a-z0-9 ]+/g, ' ').trim().split(/\s+/).filter(Boolean);
  const MOTS_GENERIQUES = new Set(('ass assortis assorties couleurs couleur env cm mm pcs pieces lot set halal mix original classic noir blanc rouge bleu rose vert jaune gris '
    + 'chocolat vanille fraise citron menthe inox bambou plastique verre metal bois coton silicone transparent dore argent naturel grand petit mini maxi xl xxl').split(' '));
  function groupeMarque(p) {
    if (groupeCache.has(p)) return groupeCache.get(p);
    if (!marquesTri) {
      // Marques connues : celles des fiches + les mots qui terminent souvent les désignations (« srp », « milia »…)
      const fin = new Map(); const premiers = new Set((data.produits || []).map(x => motsDe(x.designation)[0]));
      for (const x of data.produits || []) {
        const m = motsDe(x.designation).filter(w => /^[a-z]{3,}$/.test(w)).pop();
        if (m && !MOTS_GENERIQUES.has(m)) fin.set(m, (fin.get(m) || 0) + 1);
      }
      marquesTri = { fiches: new Set((data.produits || []).map(x => motsDe(x.marque).join(' ')).filter(m => m.length > 2)),
        fins: new Set([...fin].filter(([m, n]) => n >= 3 && !premiers.has(m)).map(([m]) => m)) };
    }
    const mots = motsDe(p.designation);
    let g = motsDe(p.marque).join(' ');
    // une marque connue citée dans la désignation (« Farine t55 1kg milia »)
    if (!g) for (let k = 1; k < mots.length && !g; k++) for (const n of [3, 2, 1]) {
      if (k + n <= mots.length && marquesTri.fiches.has(mots.slice(k, k + n).join(' '))) { g = mots.slice(k, k + n).join(' '); break; }
    }
    // sinon un mot qui termine souvent les désignations sans jamais les commencer (« srp », « milia »)
    if (!g) g = mots.slice(1).find(w => marquesTri.fins.has(w)) || '';
    g = g || (mots[0] || '').replace(/(s|x)$/, '');
    groupeCache.set(p, g); return g;
  }
  const parCollection = (a, b) =>
    (a.sousCategorie || '').localeCompare(b.sousCategorie || '', 'fr')
    || (a.collection || '~').localeCompare(b.collection || '~', 'fr')
    || groupeMarque(a).localeCompare(groupeMarque(b), 'fr')
    || gamme(a).localeCompare(gamme(b), 'fr')
    || (a.designation || '').localeCompare(b.designation || '', 'fr', { numeric: true });
  const TRIS = {
    collection: { libelle: 'Par collection', fn: parCollection },
    pertinence: { libelle: 'Pertinence', fn: null },
    'prix-asc': { libelle: 'Prix croissant', fn: (a, b) => (prixTri(a) ?? Infinity) - (prixTri(b) ?? Infinity) },
    'prix-desc': { libelle: 'Prix décroissant', fn: (a, b) => (prixTri(b) ?? -Infinity) - (prixTri(a) ?? -Infinity) },
    nom: { libelle: 'Désignation A → Z', fn: (a, b) => a.designation.localeCompare(b.designation, 'fr') },
    ref: { libelle: 'Référence', fn: (a, b) => a.ref.localeCompare(b.ref, 'fr', { numeric: true }) }
  };

  /**
   * Affiche une page de liste : bandeau + pastilles + tri + grille.
   * @param {object} o  { bandeau (HTML), produits, sousCategories, sc (pastille active), vide (message) }
   */
  function pageListe(o) {
    let sc = o.sc && o.sousCategories.includes(o.sc) ? o.sc : 'Tout';
    let tri = o.triDefaut || 'collection';
    const PAR_PAGE = 48;
    let limite = PAR_PAGE; // nombre de produits affichés (« Afficher plus »)

    app.innerHTML = `
      <div class="container">
        ${o.bandeau}
        <p class="mode-note" id="mode-note" hidden></p>
        <div class="chips chips--ports" id="port-chips" role="group" aria-label="Port de départ" hidden></div>
        <div class="toolbar">
          <div class="chips" id="sc-chips" role="group" aria-label="Sous-catégories"></div>
          <div class="toolbar__right">
            <span class="toolbar__count" id="count"></span>
            <label class="sort"><span class="sr-only">Trier par</span>
              <select id="sort">${Object.entries(TRIS).map(([k, t]) => `<option value="${k}" ${k === tri ? 'selected' : ''}>${t.libelle}</option>`).join('')}</select>
            </label>
          </div>
        </div>
        <div class="chips chips--collections" id="col-chips" role="group" aria-label="Collections" hidden></div>
        <div id="grid"></div>
      </div>`;
    let col = o.col || 'Toutes';

    const rendre = () => {
      const enFob = modeAchat === 'fob';
      const duMode = filtrerParMode(o.produits);

      // Sous-catégories : seulement celles qui ont des produits dans le mode choisi
      const scDispo = o.sousCategories.filter(s => duMode.some(p => p.sousCategorie === s));
      if (sc !== 'Tout' && !scDispo.includes(sc)) sc = 'Tout';
      $('#sc-chips').innerHTML = scDispo.length
        ? ['Tout', ...scDispo].map(s => `<button type="button" class="chip" data-sc="${esc(s)}" aria-pressed="${s === sc}">${esc(s)}</button>`).join('')
        : '';

      let liste = duMode.filter(p => sc === 'Tout' || p.sousCategorie === sc);

      // Collections de la sous-famille choisie (3e niveau)
      const cols = sc === 'Tout' ? [] : [...new Set(liste.map(p => p.collection).filter(Boolean))].sort((a, b) => a.localeCompare(b, 'fr'));
      if (!cols.includes(col)) col = 'Toutes';
      $('#col-chips').hidden = cols.length < 2;
      $('#col-chips').innerHTML = cols.length < 2 ? '' : '<span class="chips__label">Collections</span>' + ['Toutes', ...cols].map(c =>
        `<button type="button" class="chip chip--col" data-col="${esc(c)}" aria-pressed="${c === col}">${esc(c)} <small>${c === 'Toutes' ? liste.length : liste.filter(p => p.collection === c).length}</small></button>`).join('');
      if (col !== 'Toutes') liste = liste.filter(p => p.collection === col);

      const note = $('#mode-note');
      note.hidden = modeAchat === 'standard';
      note.textContent = {
        tradepal: `Truck Pal : achat à la palette sur le stock France, en camion mixte : mélangez les références pour remplir un camion de ${CONFIG.palettesParCamion} palettes. Produits en rupture palette masqués.`,
        cif: `Palette Import (CIF) : précommande à la palette, fabrication en Asie, livraison en ${reglagesCif().delaiMinMois} à ${reglagesCif().delaiMaxMois} mois. Minimum 1 conteneur 40' HC par port de départ.`,
        camion: `Trade Truck : camion complet de ${CONFIG.palettesParCamion} palettes d'un même produit. Seuls les produits éligibles sont affichés.`,
        fob: 'Direct Usine (FOB) : prix en dollars US au départ du port, produits hors stock compris. MOQ : 1 conteneur complet par port de départ.'
      }[modeAchat] || '';

      // Filtre par port et colonne des conteneurs (mode FOB)
      $('#port-chips').hidden = !enFob;
      $('#port-chips').innerHTML = enFob ? pastillesPorts() + filtresFob(o.produits) : '';

      if (TRIS[tri].fn) liste = [...liste].sort(TRIS[tri].fn);
      $('#count').textContent = `${liste.length} produit${liste.length > 1 ? 's' : ''}`;
      $('#grid').innerHTML = liste.length
        ? `<div class="grid">${liste.slice(0, limite).map(carteProduit).join('')}</div>
           ${liste.length > limite ? `<div class="more"><button type="button" class="btn btn--outline" id="plus">Afficher plus · ${liste.length - limite} produit${liste.length - limite > 1 ? 's' : ''} restant${liste.length - limite > 1 ? 's' : ''}</button></div>` : ''}`
        : `<div class="empty"><strong>${
            enFob ? 'Aucun produit FOB ici' + (fob.portFiltre !== 'tous' ? ' pour ce port' : '')
            : modeAchat === 'camion' && o.produits.length ? 'Aucun produit éligible au camion complet ici'
            : (o.vide || 'Aucun produit pour le moment')}</strong>Votre commercial peut vous renseigner sur les prochains arrivages.</div>`;
    };
    rerendreListe = rendre;

    $('#sc-chips').addEventListener('click', e => {
      const b = e.target.closest('[data-sc]');
      if (!b) return;
      sc = b.dataset.sc;
      col = 'Toutes';
      limite = PAR_PAGE;
      rendre();
    });
    $('#col-chips').addEventListener('click', e => {
      const b = e.target.closest('[data-col]');
      if (!b) return;
      col = b.dataset.col;
      limite = PAR_PAGE;
      rendre();
    });
    $('#sort').addEventListener('change', e => { tri = e.target.value; limite = PAR_PAGE; rendre(); });
    $('#grid').addEventListener('click', e => {
      if (e.target.id !== 'plus') return;
      limite += PAR_PAGE;
      rendre();
    });
    rendre();
  }

  function bandeauSimple(kicker, titre, couleur = '') {
    return `<div class="rayon-banner rayon-banner--plain ${couleur ? 'rayon-banner--' + couleur : ''}">
      <div class="rayon-banner__text"><p class="rayon-banner__kicker">${esc(kicker)}</p><h1>${esc(titre)}</h1></div>
    </div>`;
  }

  function pageRayon(id, params) {
    // Onglet du back-office : rayon de l'ERP ou onglet créé à la main
    const o = pres.onglets.find(x => x.id === id && !x.masque);
    if (!o) return pageIntrouvable();
    const produitsDeLOnglet = produitsOnglet(o);
    const rayonErp = data.rayons.find(x => x.id === o.rayon);
    const r = { nom: o.nom, sousCategories: rayonErp ? rayonErp.sousCategories : [...new Set(produitsDeLOnglet.map(p => p.sousCategorie).filter(Boolean))] };
    // Bandeau photo : image dédiée si elle existe (images/rayons/<id>-ordinateur.jpg / -telephone.jpg)
    const avecPhoto = !!o.banniere || CONFIG.bannieresRayons.includes(o.rayon);
    const bandeau = avecPhoto
      ? `<div class="rayon-banner">
          ${o.banniere ? `<img src="${esc(o.banniere)}" alt="">` : `<picture>
            <source media="(min-width: 720px)" srcset="images/rayons/${esc(o.rayon)}-ordinateur.jpg">
            <img src="images/rayons/${esc(o.rayon)}-telephone.jpg" alt="">
          </picture>`}
          <div class="rayon-banner__text"><p class="rayon-banner__kicker">Rayon</p><h1>${esc(r.nom)}</h1></div>
        </div>`
      : bandeauSimple('Rayon', r.nom);
    pageListe({
      bandeau,
      produits: produitsDeLOnglet,
      sousCategories: r.sousCategories,
      sc: params.get('sc'), col: params.get('col'),
      vide: 'Ce rayon arrive bientôt'
    });
  }

  function pageSelection(id) {
    const s = SELECTIONS[id];
    if (!s) return pageIntrouvable();
    pageListe({
      bandeau: bandeauSimple(s.kicker, s.titre, s.couleur === 'noir' ? '' : s.couleur),
      produits: data.selections[id].map(r => produitsParRef.get(r)).filter(Boolean),
      sousCategories: []
    });
  }

  function pageCatalogue() {
    pageListe({
      bandeau: bandeauSimple('Je commande', 'Tout le catalogue'),
      produits: data.produits,
      sousCategories: []
    });
  }

  function rechercher(q) {
    const n = normaliser(q);
    if (!n) return [];
    const mots = n.split(/\s+/);
    return data.produits.filter(p => {
      const texte = normaliser([p.designation, p.designationFr, p.ref, p.ean, p.marque, p.sousCategorie].join(' '));
      return mots.every(m => texte.includes(m));
    });
  }

  function pageRecherche(q) {
    $('#search-input').value = q;
    pageListe({
      bandeau: bandeauSimple('Recherche', `« ${q} »`),
      produits: rechercher(q), triDefaut: 'pertinence',
      sousCategories: [],
      vide: 'Aucun produit ne correspond à votre recherche'
    });
  }

  function pageMarque(nom) {
    pageListe({
      bandeau: bandeauSimple('Marque', nom),
      produits: data.produits.filter(p => normaliser(p.marque).includes(normaliser(nom))),
      sousCategories: [],
      vide: 'Les produits de cette marque arrivent bientôt'
    });
  }

  /* =========================================================
     Offre FOB
     Même catalogue (rayons, sous-catégories, recherche), en mode FOB :
     - seuls les produits ayant un bloc « fob » sont affichés, dont
       tous les produits hors stock (enStock: false) ;
     - prix FOB en dollars au départ du port, filtre par port ;
     - MOQ = 1 conteneur complet par port : chaque ajout remplit le
       conteneur (20', 40' ou 40' HC) du port du produit, au m³.
     ========================================================= */
  const fmtUsd = new Intl.NumberFormat('fr-FR', { style: 'currency', currency: 'USD' });
  const prixUsd = n => n == null || !(+n > 0) ? 'Sur demande' : fmtUsd.format(n); // prix FOB 0 (provisoire, non fourni) : sur demande
  const fmtM3 = n => n.toLocaleString('fr-FR', { minimumFractionDigits: 1, maximumFractionDigits: 1 }) + ' m³';

  // portFiltre : « tous » ou un port ; dernierPort : dernier conteneur modifié (barre téléphone)
  // conteneurs : un par port, { type, lignes: Map(ref → nb cartons) }
  const fob = { portFiltre: 'tous', dernierPort: null, conteneurs: new Map() };

  const typeConteneur = id => data.fob.conteneurs.find(c => c.id === id);
  const nomPort = id => id ? (data.fob.ports.find(x => x.id === id) || { nom: id }).nom : 'port à confirmer';
  /** Un produit FOB est commandable s'il a un port et un volume carton. */
  const fobCommandable = p => !!(p.fob && p.fob.port && p.fob.prixFob != null);
  /** Prêt à charger : marchandise disponible à l'usine, chargée sous 30 jours après la commande. */
  const pretACharger = p => !!(p?.fob && p.delaiChargement != null && p.delaiChargement <= CONFIG.joursPretACharger);

  /* ---------- Produits FOB créés dans l'admin (table site_fob) : nouveaux produits ou compléments des produits de l'ERP ---------- */
  function integrerFob(lignes) {
    (lignes || []).forEach(r => {
      if (!r?.reference) return;
      let port = r.port || PORT_A_CONFIRMER;
      if (!data.fob.ports.some(x => x.id === port)) {
        const parNom = data.fob.ports.find(x => normaliser(x.nom) === normaliser(port));
        if (parNom) port = parNom.id; else data.fob.ports.push({ id: port, nom: port, pays: '' });
      }
      const fobInfo = { port, prixFob: r.prix_fob ?? null, prixConteneur20: r.prix_20 ?? null, volumeCarton: r.volume_carton ?? null, moqCartons: r.moq || 0, prixProvisoire: !(r.prix_fob > 0) };
      let p = produitsParRef.get(r.reference);
      if (!p) {
        // Nouveau produit Direct Usine (n'existe pas dans l'ERP)
        p = { ref: r.reference, designation: r.designation || r.reference, marque: r.marque || '', rayon: RAYONS_ERP.some(x => x.id === r.rayon) ? r.rayon : 'divers',
          sousCategorie: r.sous_categorie || 'Direct Usine', ean: r.ean || null, piecesColis: r.pieces_colis || null, piecesPalette: null,
          prixUnitaire: null, pvc: null, stockDispo: 0, enStock: false, permanent: false, fobSeulement: true, paletteDisponible: false,
          eligibleCamion: false, prixCamion: null, badge: null, flags: {}, description: r.description || null, cbmColis: r.volume_carton || null,
          photos: (r.photos || []).filter(Boolean), creeAdmin: true };
        if (!p.photos.length) p.photo = false;
        data.produits.push(p); produitsParRef.set(p.ref, p);
      } else {
        if (r.designation && p.creeAdmin) p.designation = r.designation;
        if (r.pieces_colis && !p.piecesColis) p.piecesColis = r.pieces_colis;
        if (r.photos?.length && (!p.photos?.length || p.photo === false)) { p.photos = r.photos.filter(Boolean); delete p.photo; }
      }
      p.fob = { ...(p.fob || {}), ...Object.fromEntries(Object.entries(fobInfo).filter(([, v]) => v != null)) };
      if (p._erp) p._erp.fob = { ...p.fob };
      p.saison = r.saison || null; p.thematique = r.thematique || null; p.delaiChargement = r.delai_jours ?? null;
    });
  }
  async function chargerFobSupabase() {
    const j = compte.etat === 'connecte' || compte.etat === 'admin' ? await rpcConnecte('fob_site') : null;
    if (Array.isArray(j)) { integrerFob(j); return true; }
    if (pres.fobProduits) integrerFob(Object.values(pres.fobProduits)); // aperçu admin : produits gardés dans le navigateur
    return false;
  }

  function conteneurDuPort(port) {
    if (!fob.conteneurs.has(port)) fob.conteneurs.set(port, { type: data.fob.conteneurs[data.fob.conteneurs.length - 1].id, lignes: new Map() });
    return fob.conteneurs.get(port);
  }

  /** MOQ d'une référence FOB, en cartons (0 = pas de minimum). */
  const moqCartons = p => p.fob.moqCartons || 0;

  /** Cartons d'un produit pour remplir un conteneur 20' complet (au seuil de remplissage). */
  function cartons20(p) {
    if (!p.fob.volumeCarton) return null;
    const vol20 = (typeConteneur('20') || data.fob.conteneurs[0]).volumeUtile;
    return Math.floor((vol20 * data.fob.remplissageMin) / p.fob.volumeCarton);
  }

  /**
   * Prix FOB à la pièce pour une quantité donnée :
   * prix « conteneur 20' complet » dès que la référence remplit à elle seule un 20', sinon prix FOB (au MOQ).
   */
  function prixFobPour(p, nCartons) {
    const plein20 = p.fob.prixConteneur20 != null && nCartons >= cartons20(p);
    return { pu: plein20 ? p.fob.prixConteneur20 : p.fob.prixFob, plein20 };
  }
  function montantFob(p, nCartons) {
    const { pu } = prixFobPour(p, nCartons);
    return pu != null && p.piecesColis != null ? nCartons * p.piecesColis * pu : null;
  }

  /** Volume (m³), montant ($) et taux de remplissage du conteneur d'un port. */
  function bilanConteneur(port) {
    const c = conteneurDuPort(port);
    let volume = 0, montant = 0, cartons = 0;
    for (const [ref, n] of c.lignes) {
      const p = produitsParRef.get(ref);
      volume += n * p.fob.volumeCarton;
      cartons += n;
      montant += montantFob(p, n) ?? 0;
    }
    const capacite = typeConteneur(c.type).volumeUtile;
    return { c, volume, montant, cartons, capacite, taux: volume / capacite, complet: volume / capacite >= data.fob.remplissageMin };
  }

  /** Ajoute ou retire des cartons dans le conteneur du port du produit, sans dépasser son volume. */
  function changerCartons(ref, delta) {
    const p = produitsParRef.get(ref);
    if (!fobCommandable(p)) return;
    const port = p.fob.port;
    const { c, volume, capacite } = bilanConteneur(port);
    const actuel = c.lignes.get(ref) || 0;
    const moq = moqCartons(p);
    let message = null;
    if (delta > 0) {
      // Premier ajout : on part directement du MOQ de la référence
      if (actuel + delta < moq) delta = moq - actuel;
      if (!p.fob.volumeCarton && delta === Infinity) return; // volume inconnu : impossible de compléter le conteneur
      const place = p.fob.volumeCarton ? Math.floor((capacite - volume + 1e-9) / p.fob.volumeCarton) : Infinity;
      if (place <= 0) { toast(`Conteneur ${nomPort(port)} plein`); return; }
      if (actuel + place < moq) { toast(`Place insuffisante pour le MOQ (${moq} cartons)`); return; }
      if (delta > place) { delta = place; message = `Conteneur ${nomPort(port)} complété : +${place} cartons`; }
    }
    let n = Math.max(0, actuel + delta);
    if (delta < 0 && n < moq) n = 0; // sous le MOQ : la référence est retirée
    if (n === 0) c.lignes.delete(ref); else c.lignes.set(ref, n);
    fob.dernierPort = port;
    if (delta > 0) toast(message || `${n} cartons · ${p.designation} → conteneur ${nomPort(port)}${prixFobPour(p, n).plein20 ? " · prix 20' complet" : ''}`);
    majFob();
  }

  function carteFob(p) {
    return `
      <article class="card card--fob">
        <div class="card__photo ${p.photo === false ? 'card__photo--fob' : ''}">
          ${p.exemple ? '<span class="badge badge--EX">EXEMPLE</span>' : p.badge ? `<span class="badge badge--${esc(p.badge)}">${esc(p.badge)}</span>` : ''}
          <span class="port-tag">${ICONES.ancre}${esc(nomPort(p.fob.port))}</span>
          ${pretACharger(p) ? `<span class="pret-tag">🚢 Prêt à charger · ${p.delaiChargement} j</span>` : ''}
          ${pastilleReassort(p)}
          ${p.photo === false
            ? `<div class="fob-nophoto">${ICONES.carton}<span>Photo à venir</span></div>`
            : `<a href="#/produit/${encodeURIComponent(p.ref)}" class="card__link" aria-label="Voir la fiche — ${esc(p.designation)}"><img src="${esc(photoPrincipale(p))}" alt="${esc(p.designation)}" loading="lazy" width="700" height="700"></a>`}
        </div>
        <div class="card__body">
          <p class="card__brand">${esc(p.marque)}</p>
          <h3 class="card__name"><a href="#/produit/${encodeURIComponent(p.ref)}">${esc(p.designation)}</a></h3>
          <p class="card__ref">${refEtEan(p)}</p>
          <p class="card__pvc">FOB ${esc(nomPort(p.fob.port))} <span>·</span> ${p.fobSeulement ? 'Uniquement en FOB' : p.enStock === false ? 'Hors stock' : 'Aussi en stock'}</p>
          ${p.saison || p.thematique ? `<p class="fob-tags">${[p.saison, p.thematique].filter(Boolean).map(x => `<span>${esc(x)}</span>`).join('')}</p>` : ''}
          ${blocAchatFob(p)}
        </div>
      </article>`;
  }

  /** Bloc d'achat FOB : carton, MOQ, prix 20' complet, sélecteur de cartons. */
  function blocAchatFob(p) {
    if (prixMasques()) return blocConnexionPrix();
    const n = fob.conteneurs.get(p.fob.port)?.lignes.get(p.ref) || 0;
    const pas = data.fob.pasCartons;
    if (!fobCommandable(p)) {
      return `
          <div class="buy buy--single">
            <div class="buy__block buy__block--fob buy__block--todo">
              <p class="fob-carton">${ICONES.carton}<span>Carton de <strong>${pieces(p.piecesColis)} pcs</strong></span></p>
              <p class="fob-todo">Port de départ, prix FOB et volume carton à compléter. Votre commercial vous fait une offre.</p>
            </div>
          </div>`;
    }
    const moq = moqCartons(p);
    return `
          <div class="buy">
            ${ligneAchat({
              cls: 'fob', titre: 'Prix FOB par pièce',
              qte: `${ICONES.carton}<span>${pieces(p.piecesColis)} <small>pcs/ctn</small></span>`,
              prixHtml: `<span class="buy__price">${prixUsd(p.fob.prixFob)}${+p.fob.prixFob > 0 ? '<small>/pce</small>' : ''}</span>`,
              sous: `<span class="buy__sub">MOQ ${moq ? `${moq.toLocaleString('fr-FR')} ctn` : 'sans minimum'}</span>`,
              sr: `Carton de ${pieces(p.piecesColis)} pièces${p.fob.volumeCarton ? `, ${p.fob.volumeCarton.toLocaleString('fr-FR')} m³` : ''}`,
              selecteur: `<div class="stepper stepper--fob">
                <button type="button" class="minus" data-fob-step="-${pas}" data-ref="${esc(p.ref)}" aria-label="Retirer ${pas} cartons (sous le MOQ, la référence est retirée) — ${esc(p.designation)}" ${n === 0 ? 'disabled' : ''}>−</button>
                <output aria-live="polite">${n}<small> ctn</small></output>
                <button type="button" class="plus" data-fob-step="${pas}" data-ref="${esc(p.ref)}" aria-label="Ajouter ${pas} cartons — ${esc(p.designation)}">+</button>
              </div>`
            })}
            ${ligneAchat({
              cls: 'info', titre: "Conteneur 20' complet",
              qte: `${ICONES.camion}<span>20' <small>complet</small></span>`,
              prixHtml: `<span class="buy__price">${prixUsd(p.fob.prixConteneur20)}${+p.fob.prixConteneur20 > 0 ? '<small>/pce</small>' : ''}</span>`,
              sous: cartons20(p) ? `<span class="buy__sub">${fmtNb(cartons20(p))} ctn · ${pieces(p.piecesColis == null ? null : cartons20(p) * p.piecesColis)} pcs</span>` : '<span class="buy__sub">Volume carton à compléter</span>',
              aside: cartons20(p) ? `<button type="button" class="fob-fill" data-fob-fill="${esc(p.ref)}">Compléter le conteneur</button>` : ''
            })}
          </div>`;
  }

  /** Panneau d'un conteneur : taille, jauge, montant, MOQ, réservation. */
  function panneauConteneur(port) {
    const b = bilanConteneur(port);
    const t = typeConteneur(b.c.type);
    const pct = Math.min(100, Math.round(b.taux * 100));
    const seuil = Math.round(data.fob.remplissageMin * 100);
    const reste = Math.max(0, b.capacite * data.fob.remplissageMin - b.volume);
    return `
      <div class="fob-panel ${b.complet ? 'is-complet' : ''}">
        <p class="fob-panel__kicker">Conteneur FOB</p>
        <h2 class="fob-panel__title">${esc(t.nom)} · ${esc(nomPort(port))}</h2>
        <div class="fob-types" role="radiogroup" aria-label="Taille du conteneur ${esc(nomPort(port))}">
          ${data.fob.conteneurs.map(c => `<button type="button" role="radio" class="chip" data-cont="${c.id}" data-cport="${port}" aria-checked="${c.id === b.c.type}" aria-pressed="${c.id === b.c.type}">${esc(c.nom)} <small>${c.volumeUtile} m³</small></button>`).join('')}
        </div>
        <div class="fob-gauge" role="progressbar" aria-valuemin="0" aria-valuemax="100" aria-valuenow="${pct}" aria-label="Remplissage du conteneur ${esc(nomPort(port))}">
          <i style="width:${pct}%"></i><b style="left:${seuil}%"></b>
        </div>
        <div class="fob-panel__nums">
          <span><strong>${fmtM3(b.volume)}</strong> / ${b.capacite} m³ · ${pct} %</span>
          <span><strong>${fmtUsd.format(b.montant)}</strong> FOB</span>
        </div>
        <p class="fob-panel__status">${b.complet
          ? `Conteneur complet : MOQ atteint (${seuil} % minimum).`
          : b.cartons ? `Encore ${fmtM3(reste)} pour atteindre le MOQ (${seuil} % du conteneur).` : `MOQ : 1 conteneur complet au départ de ${esc(nomPort(port))}.`}</p>
        ${b.cartons ? `<div class="fob-lines">
          <p class="fob-lines__head">Composition · ${b.c.lignes.size} référence${b.c.lignes.size > 1 ? 's' : ''} · ${b.cartons.toLocaleString('fr-FR')} cartons</p>
          ${[...b.c.lignes].map(([ref, n]) => {
            const p = produitsParRef.get(ref);
            const m = montantFob(p, n);
            const { pu, plein20 } = prixFobPour(p, n);
            const montant = m == null ? 'X,XX $US' : fmtUsd.format(m);
            return `<div class="fob-line">
              <span><strong>${esc(p.designation)}</strong><small>${n.toLocaleString('fr-FR')} ctn × ${pieces(p.piecesColis)} pcs × ${prixUsd(pu)} · ${fmtM3(n * p.fob.volumeCarton)}${plein20 ? " · prix 20' complet" : ''}</small></span>
              <span class="fob-line__right">${montant}<button type="button" class="line__remove" data-fob-remove="${esc(ref)}">Retirer</button></span>
            </div>`;
          }).join('')}
        </div>` : ''}
        <button type="button" class="btn btn--red btn--block" data-reserver="${port}" ${b.complet ? '' : 'disabled'}>Réserver ce conteneur</button>
      </div>`;
  }

  /** Pastilles de filtre par port (mode FOB). */
  /** Filtres Direct Usine : saison, thématique et « prêt à charger sous 30 jours ». */
  function filtresFob(produits) {
    const fobs = (produits || data.produits).filter(p => p.fob && visiblePourClient(p));
    const saisons = [...new Set([...CONFIG.saisonsFob, ...fobs.map(p => p.saison)].filter(Boolean))].filter(x => fobs.some(p => p.saison === x) || x === fob.saison);
    const themes = [...new Set([...CONFIG.thematiquesFob, ...fobs.map(p => p.thematique)].filter(Boolean))].filter(x => fobs.some(p => p.thematique === x) || x === fob.theme);
    const nbPret = fobs.filter(pretACharger).length;
    return `<span class="fob-filtres">
      <label class="fob-filtre"><span>Saison</span><select data-fob-filtre="saison"><option value="">Toutes</option>${saisons.map(x => `<option ${x === fob.saison ? 'selected' : ''}>${esc(x)}</option>`).join('')}</select></label>
      <label class="fob-filtre"><span>Thématique</span><select data-fob-filtre="theme"><option value="">Toutes</option>${themes.map(x => `<option ${x === fob.theme ? 'selected' : ''}>${esc(x)}</option>`).join('')}</select></label>
      ${nbPret || fob.pret ? `<button type="button" class="chip chip--pret" data-fob-pret aria-pressed="${!!fob.pret}">🚢 Prêt à charger · ${CONFIG.joursPretACharger} j <small>(${nbPret})</small></button>` : ''}
    </span>`;
  }

  function pastillesPorts() {
    return ['tous', ...data.fob.ports.map(p => p.id)].map(id => {
      const b = id !== 'tous' && fob.conteneurs.get(id)?.lignes.size ? bilanConteneur(id) : null;
      return `<button type="button" class="chip" data-port="${id}" aria-pressed="${id === fob.portFiltre}">${id === 'tous' ? 'Tous les ports' : id === PORT_A_CONFIRMER ? 'Port à confirmer' : 'Port de ' + esc(nomPort(id))}${b ? ` · ${Math.min(100, Math.round(b.taux * 100))} %` : ''}</button>`;
    }).join('');
  }

  /** Redessine la liste et la barre conteneur après un changement FOB. */
  function majFob() {
    if (rerendreListe) rerendreListe();
    majBarreFob();
    if (!$('#drawer').hidden) rendreTiroir();
  }

  function majBarreFob() {
    const port = fob.portFiltre !== 'tous' ? fob.portFiltre : fob.dernierPort;
    if (!port) {
      $('#fob-bar-text').textContent = 'Direct Usine';
      $('#fob-bar-sub').textContent = 'Aucun conteneur';
      $('#fob-bar-gauge').style.width = '0%';
      return;
    }
    const b = bilanConteneur(port);
    $('#fob-bar-text').textContent = `${typeConteneur(b.c.type).nom} · ${nomPort(port)} — ${Math.min(100, Math.round(b.taux * 100))} %`;
    $('#fob-bar-sub').textContent = `${fmtM3(b.volume)} / ${b.capacite} m³`;
    $('#fob-bar-gauge').style.width = `${Math.min(100, b.taux * 100)}%`;
  }

  // Filtres saison / thématique (listes déroulantes de la barre Direct Usine)
  document.addEventListener('change', e => {
    const s = e.target.closest?.('[data-fob-filtre]'); if (!s) return;
    fob[s.dataset.fobFiltre] = s.value || null; majFob();
  });

  function clicFob(e) {
    const t = e.target.closest('[data-fob-step],[data-fob-fill],[data-fob-remove],[data-port],[data-fob-pret],[data-cont],[data-reserver]');
    if (!t || t.disabled) return false;
    if (t.dataset.fobStep) changerCartons(t.dataset.ref, +t.dataset.fobStep);
    else if (t.dataset.fobRemove) {
      const p = produitsParRef.get(t.dataset.fobRemove);
      fob.conteneurs.get(p.fob.port)?.lignes.delete(p.ref);
      majFob();
    }
    else if (t.dataset.fobFill) changerCartons(t.dataset.fobFill, Infinity);
    else if (t.dataset.port) { fob.portFiltre = t.dataset.port; majFob(); }
    else if (t.dataset.fobPret != null) { fob.pret = !fob.pret; majFob(); }
    else if (t.dataset.cont) {
      const port = t.dataset.cport;
      const { c, volume } = bilanConteneur(port);
      const cible = typeConteneur(t.dataset.cont);
      if (volume > cible.volumeUtile) { toast(`Trop de marchandise pour un ${cible.nom} (${fmtM3(volume)})`); return true; }
      c.type = cible.id; majFob();
    } else if (t.dataset.reserver) {
      // À brancher : envoi de la demande de réservation au commercial / à l'ERP.
      const port = t.dataset.reserver;
      fob.conteneurs.delete(port);
      toast(`Demande de réservation envoyée · conteneur ${nomPort(port)}`);
      majFob();
    }
    return true;
  }

  /* =========================================================
     Fiche produit (#/produit/REF)
     ========================================================= */
  const fmtNb = n => n == null ? '—' : n.toLocaleString('fr-FR');
  const pct1 = v => v == null ? '—' : v.toLocaleString('fr-FR', { minimumFractionDigits: 1, maximumFractionDigits: 1 });

  /** Ligne « libellé / valeur » du tableau de caractéristiques (masquée si valeur absente et facultative). */
  const ligneInfo = (label, valeur) => valeur == null ? '' : `<div class="spec"><dt>${label}</dt><dd>${valeur}</dd></div>`;

  /** CBM d'un colis (m³) : cbmColis, sinon volume carton FOB. */
  const cbmColis = p => p.cbmColis ?? p.fob?.volumeCarton ?? null;
  const fmtCbm = v => v == null ? 'X m³' : v.toLocaleString('fr-FR', { maximumFractionDigits: 3 }) + '\u00a0m³';

  /**
   * Médias d'un produit, en nombre illimité :
   * photos (chemins d'images), vidéos (.mp4/.webm du site, lues sur place ; autres liens ouverts dans un nouvel onglet).
   */
  function mediasProduit(p) {
    const photos = p.photos?.length ? p.photos : (p.photo === false ? [] : [`images/produits/${encodeURIComponent(p.ref)}.jpg`]);
    const medias = photos.map(src => ({ type: 'photo', src }));
    (p.videos || []).forEach(v => medias.push({ type: /\.(mp4|webm|mov)(\?|$)/i.test(v.url) ? 'video' : 'lien', src: v.url, titre: v.titre || 'Vidéo' }));
    return medias;
  }

  /** Affiche le média n° i dans la galerie de la fiche. */
  function afficherMedia(medias, i, p) {
    const m = medias[i];
    const scene = $('#gal-stage');
    if (!scene || !m) return;
    scene.innerHTML = m.type === 'photo'
      ? `<img src="${esc(m.src)}" alt="${esc(p.designation)} — photo ${i + 1}">`
      : m.type === 'video'
        ? `<video src="${esc(m.src)}" controls playsinline preload="metadata" aria-label="${esc(m.titre)}"></video>`
        : `<a class="gal__link" href="${esc(m.src)}" target="_blank" rel="noopener">${ICONES.play}<strong>${esc(m.titre)}</strong><span>Ouvrir la vidéo</span></a>`;
    document.querySelectorAll('[data-gal-i]').forEach(b => b.setAttribute('aria-current', +b.dataset.galI === i ? 'true' : 'false'));
    const compteur = $('#gal-count');
    if (compteur) compteur.textContent = `${i + 1} / ${medias.length}`;
  }

  function initGalerie(medias, p) {
    if (!medias.length) return;
    let i = 0;
    const aller = k => { i = (k + medias.length) % medias.length; afficherMedia(medias, i, p); };
    document.querySelectorAll('[data-gal-i]').forEach(b => b.addEventListener('click', () => aller(+b.dataset.galI)));
    $('#gal-prev')?.addEventListener('click', () => aller(i - 1));
    $('#gal-next')?.addEventListener('click', () => aller(i + 1));
    const scene = $('#gal-stage');
    let x0 = null;
    scene.addEventListener('touchstart', e => { x0 = e.touches[0].clientX; }, { passive: true });
    scene.addEventListener('touchend', e => {
      if (x0 == null) return;
      const dx = e.changedTouches[0].clientX - x0;
      if (Math.abs(dx) > 40 && medias.length > 1) aller(i + (dx < 0 ? 1 : -1));
      x0 = null;
    });
    aller(0);
  }

  function pageProduit(ref) {
    const p = produitsParRef.get(ref);
    // Produit inconnu, ou masqué pour ce client (hors stock non permanent, FOB seulement sans autorisation)
    // Produit en rupture mais attendu (arrivage) : fiche visible, avec la date d'arrivée
    if (!p || !visiblePourClient(p) || !(visibleHorsFob(p) || (p.arrivage && !p.fobSeulement) || (p.fob && fobAutorise()))) {
      app.innerHTML = `<div class="container"><div class="empty"><strong>Produit indisponible</strong>Cette référence n'est pas proposée actuellement. Votre commercial peut vous renseigner.<br><a href="#/" class="btn btn--black" style="margin-top:14px">Retour à l'accueil</a></div></div>`;
      return;
    }
    const rayon = data.rayons.find(r => r.id === p.rayon);
    const enFob = enModeFob() && p.fob;
    const m = marge(p);

    const medias = mediasProduit(p);
    const rendre = () => {
      // Disponibilité
      const dispo = p.fobSeulement ? { cls: 'fob', txt: 'Disponible uniquement en FOB' }
        : enRupture(p) ? { cls: 'rupture', txt: 'Rupture de stock' }
        : { cls: 'ok', txt: 'En stock' };
      const stock = p.stockDispo != null && !p.fobSeulement
        ? `${fmtNb(p.stockDispo)} pcs${p.piecesColis ? ` · ${fmtNb(Math.floor(p.stockDispo / p.piecesColis))} colis` : ''}${p.piecesPalette ? ` · ${fmtNb(Math.floor(p.stockDispo / p.piecesPalette))} palettes` : ''}`
        : null;
      const palettisation = p.piecesPalette != null
        ? `${fmtNb(p.piecesPalette)} pcs${p.piecesColis ? ` · ${fmtNb(Math.round(p.piecesPalette / p.piecesColis))} colis` : ''}${p.cartonsParCouche ? ` (${p.cartonsParCouche} colis/couche × ${p.couches} couches)` : ''}`
        : 'X pcs';

      // Même rayon : jusqu'à 4 produits visibles dans le mode choisi
      const proches = filtrerParMode(data.produits.filter(x => x.rayon === p.rayon && x.ref !== p.ref))
        .sort((a, b) => (b.sousCategorie === p.sousCategorie) - (a.sousCategorie === p.sousCategorie)).slice(0, 4);

      app.innerHTML = `
        <div class="container">
          <nav class="crumbs" aria-label="Fil d'Ariane">
            <a href="#/">Accueil</a><span>›</span>
            ${rayon ? `<a href="#/rayon/${rayon.id}">${esc(rayon.nom)}</a><span>›</span>` : ''}
            ${rayon && p.sousCategorie ? `<a href="#/rayon/${rayon.id}?sc=${encodeURIComponent(p.sousCategorie)}">${esc(p.sousCategorie)}</a><span>›</span>` : ''}
            <span aria-current="page">${esc(p.designation)}</span>
          </nav>

          <div class="pdp">
            <div class="gal">
              <div class="pdp__photo ${enRupture(p) && !precommandable(p) ? 'is-rupture' : ''}">
                ${p.exemple ? '<span class="badge badge--EX">EXEMPLE</span>'
                  : enRupture(p) ? '<span class="badge badge--RUPTURE">RUPTURE</span>'
                  : p.badge ? `<span class="badge badge--${esc(p.badge)}">${esc(p.badge)}</span>` : ''}
                ${pastilleReassort(p, true)}
                ${p.fob ? `<span class="port-tag">${ICONES.ancre}FOB ${esc(nomPort(p.fob.port))}</span>` : ''}
                <div class="gal__stage" id="gal-stage">${medias.length ? '' : `<div class="fob-nophoto">${ICONES.carton}<span>Photo à venir</span></div>`}</div>
                ${medias.length > 1 ? `
                <button type="button" class="gal__nav gal__nav--prev" id="gal-prev" aria-label="Média précédent">${ICONES.chevron}</button>
                <button type="button" class="gal__nav gal__nav--next" id="gal-next" aria-label="Média suivant">${ICONES.chevron}</button>
                <span class="gal__count" id="gal-count"></span>` : ''}
              </div>
              ${medias.length > 1 ? `
              <div class="gal__thumbs" role="group" aria-label="Photos et vidéos">
                ${medias.map((m, k) => `<button type="button" class="gal__thumb ${m.type !== 'photo' ? 'gal__thumb--video' : ''}" data-gal-i="${k}" aria-label="${m.type === 'photo' ? 'Photo ' + (k + 1) : esc(m.titre)}">
                  ${m.type === 'photo' ? `<img src="${esc(m.src)}" alt="" loading="lazy">` : `${ICONES.play}<small>${m.type === 'video' ? 'Vidéo' : 'Lien'}</small>`}
                </button>`).join('')}
              </div>` : ''}
            </div>

            <div class="pdp__info">
              <p class="card__brand">${esc(p.marque)}</p>
              <h1 class="pdp__title">${esc(p.designation)}</h1>
              <p class="card__ref">${refEtEan(p)}</p>
              <p class="pill pill--${dispo.cls}">${dispo.txt}${stock && !enRupture(p) ? ` · ${stock}` : ''}</p>
              ${!enFob ? lignePvc(p) : ''}

              <div class="pdp__buy">
                ${enFob ? blocAchatFob(p)
                  : enModeCif() && cifDispo(p) ? blocAchat(p)
                  : precommandable(p) ? `${ligneArrivage(p)}<p class="preco-note">${(m => m ? `Précommande : livraison à partir du ${fmtDateArr(m)}, dans un panier arrivage séparé.` : 'Précommande : livrée après son arrivée, dans un panier arrivage séparé.')(dateMinPanier(panierDeLigne(p.ref + '|colis')))}</p>${blocAchat(p)}`
                  : visibleHorsFob(p) ? blocAchat(p)
                  : !p.fobSeulement && enRupture(p) ? `<div class="empty"><strong>En rupture de stock</strong>${p.arrivage ? ligneArrivage(p) : 'Activez l\'alerte : nous vous prévenons dès son retour.'}</div>`
                  : `<div class="empty">Ce produit se commande en Direct Usine (conteneur FOB).<br><button type="button" class="btn btn--black" data-mode="fob" style="margin-top:12px">Passer en Direct Usine</button></div>`}
              </div>
              ${!p.fobSeulement ? (() => { const r = chargerPilotage().refs[p.ref]; return `
              <div class="pdp-pil">
                <button type="button" class="btn btn--sm ${r?.alerte ? 'btn--black' : 'btn--outline'}" data-pdp-pil="alerte">🔔 ${r?.alerte ? 'Alerte retour en stock activée' : 'M\'alerter du retour en stock'}</button>
                <button type="button" class="btn btn--sm ${r ? 'btn--black' : 'btn--outline'}" data-pdp-pil="suivre">🎯 ${r ? 'Dans mon référencement' : 'Ajouter à mon référencement'}</button>
                ${r ? '<a href="#/pilotage" class="bo-link">Piloter</a>' : ''}
              </div>`; })() : ''}
              ${(p.photos || []).length ? `<button type="button" class="btn btn--sm btn--outline pdp-photos" data-dl-photos>⬇ Télécharger ${p.photos.length > 1 ? `les ${p.photos.length} photos` : 'la photo'}</button>` : ''}

              ${p.description ? `<h2 class="pdp__h2">Description</h2><p class="pdp__desc">${esc(p.description)}</p>` : ''}

              <h2 class="pdp__h2">Caractéristiques</h2>
              <dl class="specs">
                ${ligneInfo('Référence', esc(p.ref))}
                ${ligneInfo('EAN (gencod)', p.ean ? esc(p.ean) : null)}
                ${ligneInfo('Marque', esc(p.marque))}
                ${ligneInfo('Rayon', rayon ? `${esc(rayon.nom)}${p.sousCategorie ? ' › ' + esc(p.sousCategorie) : ''}` : null)}
                ${ligneInfo('Famille ERP', p.familleErp ? esc(p.familleErp) : null)}
                ${ligneInfo('Colisage', `${fmtNb(p.piecesColis)} pcs par colis`)}
                ${ligneInfo('Palettisation', palettisation)}
                ${ligneInfo('CBM colis', fmtCbm(cbmColis(p)))}
                ${ligneInfo('CBM palette', cbmColis(p) != null && p.piecesPalette && p.piecesColis ? `${fmtCbm(cbmColis(p) * Math.round(p.piecesPalette / p.piecesColis))}<small>Volume des colis, hors support palette</small>` : null)}
                ${ligneInfo('Dimensions colis', p.dimensionsColis ? `${p.dimensionsColis.l} × ${p.dimensionsColis.w} × ${p.dimensionsColis.h} cm` : null)}
                ${ligneInfo('Dimensions article', p.dimensionsArticle ? [p.dimensionsArticle.l, p.dimensionsArticle.h, p.dimensionsArticle.p].map(fmtNb).join(' × ') : null)}
                ${ligneInfo('Arrivage attendu', p.qteAttendue ? `${fmtNb(p.qteAttendue)} pcs${p.dateArrivee ? ' · ' + esc(p.dateArrivee) : ''}` : null)}
                ${!p.fobSeulement ? ligneInfo('Prix unitaire HT (colis)', `${prix(p.prixUnitaire)} / pce`) : ''}
                ${!p.fobSeulement ? ligneInfo('Prix palette HT', p.paletteDisponible ? `${prix(prixPalette(p))} / pce` : 'Palette indisponible') : ''}
                ${!p.fobSeulement ? ligneInfo(`Prix camion HT (${CONFIG.palettesParCamion} pal.)`, `${prix(p.prixCamion)} / pce`) : ''}
                ${!p.fobSeulement ? ligneInfo('PVC conseillé', prix(p.pvc)) : ''}
                ${!p.fobSeulement ? ligneInfo('Marge magasin', `${pct1(m)} %`) : ''}
                ${ligneInfo('Stock disponible', stock ? `${stock}<small>Arrêté au ${esc(data.stockArreteAu || '')}</small>` : null)}
                ${ligneInfo('Prochain arrivage', p.arrivage ? `${fmtDateArr(arrivageDate(p.arrivage)) || 'Date à confirmer'} · ${fmtNb(p.arrivage.qte)} pcs<small>${p.arrivage.enRoute ? 'En route' : 'Commandé au fournisseur'}</small>` : null)}
                ${ligneInfo('Produit permanent', p.permanent ? 'Oui' : 'Non')}
              </dl>

              ${p.fob && fobAutorise() ? `
              <h2 class="pdp__h2">Offre FOB</h2>
              <dl class="specs">
                ${ligneInfo('Port de départ', esc(nomPort(p.fob.port)))}
                ${ligneInfo('Prix FOB (MOQ)', `${prixUsd(p.fob.prixFob)} / pce`)}
                ${ligneInfo('MOQ', moqCartons(p) ? `${fmtNb(moqCartons(p))} ctn · ${fmtNb(p.piecesColis == null ? null : moqCartons(p) * p.piecesColis)} pcs` : 'Sans minimum')}
                ${ligneInfo("Prix conteneur 20' complet", `${prixUsd(p.fob.prixConteneur20)} / pce`)}
                ${ligneInfo("Quantité 20' complet", `${fmtNb(cartons20(p))} ctn · ${fmtNb(p.piecesColis == null ? null : cartons20(p) * p.piecesColis)} pcs`)}
              </dl>` : ''}

              ${p.documents?.length ? `
              <h2 class="pdp__h2">Documents</h2>
              <ul class="docs">
                ${p.documents.map(d => `<li><a href="${esc(d.fichier)}" target="_blank" rel="noopener" class="doc">
                  <span class="doc__type">${esc(d.type || 'DOC')}</span>
                  <span class="doc__titre">${esc(d.titre)}<small>${esc(p.ref)}</small></span>
                  <span class="doc__go">Ouvrir ${ICONES.fleche}</span>
                </a></li>`).join('')}
              </ul>` : ''}

              ${(p.videos || []).length ? `
              <h2 class="pdp__h2">Vidéos</h2>
              <ul class="docs">
                ${p.videos.map((v, k) => `<li><button type="button" class="doc" data-gal-i="${medias.findIndex(m => m.src === v.url)}">
                  <span class="doc__type doc__type--video">${ICONES.play}</span>
                  <span class="doc__titre">${esc(v.titre || 'Vidéo ' + (k + 1))}</span>
                  <span class="doc__go">Voir ${ICONES.fleche}</span>
                </button></li>`).join('')}
              </ul>` : ''}
            </div>
          </div>

          ${proches.length ? `
          <section class="section">
            <h2 class="section__title">Dans le même rayon</h2>
            <div class="grid">${proches.map(carteProduit).join('')}</div>
          </section>` : ''}
        </div>`;
    };
    rerendreListe = () => { rendre(); initGalerie(medias, p); };
    rerendreListe();
  }

  /* =========================================================
     Mes statistiques (#/stats)
     Commandes passées (historique.json), graphique mensuel,
     conseil de réassort calculé sur le rythme de commande.
     ========================================================= */
  const JOUR = 86400000;
  const fmtDate = d => new Date(d + 'T12:00:00').toLocaleDateString('fr-FR', { day: 'numeric', month: 'short', year: 'numeric' });

  /** Montant HT d'une commande aux prix actuels (lignes sans prix ignorées). */
  function montantCommande(cmd) {
    return cmd.lignes.reduce((t, l) => {
      const p = produitsParRef.get(l.ref);
      const m = p ? montantLigne(p, l.type, l.qte) : null;
      return t + (m ?? 0);
    }, 0);
  }
  const piecesLigne = (p, l) => l.qte * ((l.type === 'colis' ? p.piecesColis : p.piecesPalette) || 0);

  /**
   * Conseil de réassort, par référence commandée :
   * - rythme = pièces commandées / jours écoulés depuis la 1re commande ;
   * - stock magasin estimé = pièces de la dernière commande − rythme × jours depuis ;
   * - couverture = stock estimé / rythme ; suggestion = 1 mois de rythme, arrondi au colis.
   */
  function conseilsReassort(aujourdhui) {
    const parRef = new Map();
    for (const cmd of historique) {
      for (const l of cmd.lignes) {
        const p = produitsParRef.get(l.ref);
        if (!p) continue;
        const e = parRef.get(l.ref) || { p, pieces: 0, premiere: cmd.date, derniere: cmd.date, dernierePieces: 0 };
        e.pieces += piecesLigne(p, l);
        if (cmd.date < e.premiere) e.premiere = cmd.date;
        if (cmd.date > e.derniere) { e.derniere = cmd.date; e.dernierePieces = 0; }
        if (cmd.date === e.derniere) e.dernierePieces += piecesLigne(p, l);
        parRef.set(l.ref, e);
      }
    }
    return [...parRef.values()].map(e => {
      const jours = Math.max(30, (aujourdhui - new Date(e.premiere + 'T12:00:00')) / JOUR);
      const rythme = e.pieces / jours; // pièces par jour
      const depuis = (aujourdhui - new Date(e.derniere + 'T12:00:00')) / JOUR;
      const stockEstime = Math.max(0, e.dernierePieces - rythme * depuis);
      const couverture = rythme ? stockEstime / rythme : Infinity;
      const colis = e.p.piecesColis ? Math.max(1, Math.ceil((rythme * 30) / e.p.piecesColis)) : null;
      const niveau = couverture <= 7 ? 'urgent' : couverture <= 21 ? 'bientot' : 'ok';
      // Alternative si rupture chez Jonas : même sous-catégorie, en stock
      // (le produit le plus proche par la désignation, même sous-catégorie)
      const mots = s => new Set(normaliser(s).split(/[^a-z0-9]+/).filter(w => w.length > 2));
      const proche = x => { const a = mots(e.p.designation); return [...mots(x.designation)].filter(w => a.has(w)).length; };
      const alternative = enRupture(e.p)
        ? data.produits.filter(x => x.ref !== e.p.ref && x.sousCategorie === e.p.sousCategorie && !enRupture(x) && visibleHorsFob(x))
            .sort((a, b) => proche(b) - proche(a))[0] || null
        : null;
      return { ...e, rythme, couverture, colis, niveau, alternative };
    }).sort((a, b) => a.couverture - b.couverture);
  }

  /** Graphique en barres : montant HT commandé par mois (une seule série, mois en cours mis en avant). */
  function graphiqueMois(mois, W = 640) {
    const H = W < 500 ? 240 : 260, m = { t: 28, r: 8, b: 30, l: 52 };
    const iw = W - m.l - m.r, ih = H - m.t - m.b;
    const max = Math.max(...mois.map(x => x.montant), 1);
    const pas = [100, 200, 250, 500, 1000, 2000, 2500, 5000, 10000, 20000, 50000].find(s => max / s <= 5) || 100000;
    const haut = Math.ceil(max / pas) * pas;
    const y = v => m.t + ih - (v / haut) * ih;
    const bw = iw / mois.length;
    const barre = Math.min(56, bw * 0.56);
    const iMax = mois.reduce((k, x, i) => x.montant > mois[k].montant ? i : k, 0);
    const ticks = Array.from({ length: haut / pas + 1 }, (_, i) => i * pas);
    const court = v => v >= 1000 ? (v / 1000).toLocaleString('fr-FR', { maximumFractionDigits: 1 }) + ' k€' : v + ' €';
    return `
      <svg viewBox="0 0 ${W} ${H}" class="chart" role="img" aria-label="Montant HT commandé par mois sur 6 mois">
        ${ticks.map(t => `<line x1="${m.l}" x2="${W - m.r}" y1="${y(t)}" y2="${y(t)}" class="chart__grid ${t === 0 ? 'chart__base' : ''}"/>
          <text x="${m.l - 8}" y="${y(t) + 4}" text-anchor="end" class="chart__tick">${court(t)}</text>`).join('')}
        ${mois.map((x, i) => {
          const cx = m.l + bw * i + bw / 2;
          const h = Math.max(0, y(0) - y(x.montant));
          const r = Math.min(4, h);
          const top = y(x.montant);
          // barre à coins supérieurs arrondis, posée sur la ligne de base
          const path = h > 0 ? `M${cx - barre / 2},${y(0)} V${top + r} Q${cx - barre / 2},${top} ${cx - barre / 2 + r},${top} H${cx + barre / 2 - r} Q${cx + barre / 2},${top} ${cx + barre / 2},${top + r} V${y(0)} Z` : '';
          const label = (i === mois.length - 1 || i === iMax) && x.montant > 0;
          return `
            ${path ? `<path d="${path}" class="chart__bar ${x.courant ? 'is-current' : ''}"/>` : ''}
            ${label ? `<text x="${cx}" y="${top - 8}" text-anchor="middle" class="chart__value">${court(Math.round(x.montant))}</text>` : ''}
            <text x="${cx}" y="${H - 8}" text-anchor="middle" class="chart__tick ${x.courant ? 'is-current' : ''}">${x.label}</text>
            <rect x="${m.l + bw * i}" y="${m.t}" width="${bw}" height="${ih}" class="chart__hit" tabindex="0" data-i="${i}"
              aria-label="${x.label} : ${prix(x.montant)} HT, ${x.nb} commande${x.nb > 1 ? 's' : ''}"/>`;
        }).join('')}
      </svg>`;
  }

  function pageStats() {
    const aujourdhui = new Date();
    if (!historique.length) {
      app.innerHTML = `<div class="container"><div class="page-head"><h1>Mes statistiques</h1></div>
        <div class="empty"><strong>Aucune commande pour le moment</strong>Vos statistiques apparaîtront après votre première commande.</div></div>`;
      return;
    }
    const cmds = [...historique].sort((a, b) => b.date.localeCompare(a.date));

    // 6 derniers mois (mois en cours inclus)
    const mois = Array.from({ length: 6 }, (_, k) => {
      const d = new Date(aujourdhui.getFullYear(), aujourdhui.getMonth() - 5 + k, 1);
      const cle = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}`;
      const duMois = cmds.filter(c => c.date.startsWith(cle));
      return {
        cle, courant: k === 5, nb: duMois.length,
        label: d.toLocaleDateString('fr-FR', { month: 'short' }).replace('.', ''),
        labelLong: d.toLocaleDateString('fr-FR', { month: 'long', year: 'numeric' }),
        montant: duMois.reduce((t, c) => t + montantCommande(c), 0)
      };
    });
    const sur6 = cmds.filter(c => c.date >= mois[0].cle + '-01');
    const total = sur6.reduce((t, c) => t + montantCommande(c), 0);
    const derniere = cmds[0];
    const joursDepuis = Math.floor((aujourdhui - new Date(derniere.date + 'T12:00:00')) / JOUR);
    const conseils = conseilsReassort(aujourdhui);
    const aCommander = conseils.filter(c => c.niveau !== 'ok' && c.colis && !enRupture(c.p));
    const NIVEAUX = { urgent: ['À commander', 'urgent'], bientot: ['À prévoir', 'bientot'], ok: ['Stock suffisant', 'ok'] };

    app.innerHTML = `
      <div class="container">
        <div class="page-head">
          <h1>Mes statistiques</h1>
          <p>Vos commandes des 6 derniers mois et nos conseils de réassort.</p>
          ${data.historiqueErp ? `<p class="demo-note">Commandes enregistrées dans l'ERP depuis le ${esc(fmtJour(data.historiqueErp.depuis))}.</p>` : '<p class="demo-note">Données de démonstration : connectez-vous pour voir vos vraies commandes.</p>'}
        </div>

        <div class="kpis">
          <div class="kpi"><span>Commandé sur 6 mois</span><strong>${prix(total)}</strong><small>HT, aux prix actuels</small></div>
          <div class="kpi"><span>Commandes</span><strong>${sur6.length}</strong><small>sur 6 mois</small></div>
          <div class="kpi"><span>Commande moyenne</span><strong>${prix(sur6.length ? total / sur6.length : 0)}</strong><small>HT</small></div>
          <div class="kpi"><span>Dernière commande</span><strong>${fmtDate(derniere.date)}</strong><small>il y a ${joursDepuis} jour${joursDepuis > 1 ? 's' : ''}</small></div>
        </div>

        <section class="section">
          <h2 class="section__title">Montant commandé par mois</h2>
          <div class="chart-wrap" id="chart-wrap">
            ${graphiqueMois(mois, Math.round(Math.min(640, Math.max(320, (app.clientWidth || 360) - 48))))}
            <div class="chart__tip" id="chart-tip" hidden></div>
          </div>
          <details class="chart-table"><summary>Voir les données</summary>
            <div class="table-wrap"><table class="table">
              <thead><tr><th>Mois</th><th>Commandes</th><th>Montant HT</th></tr></thead>
              <tbody>${mois.map(x => `<tr><td>${x.labelLong}</td><td>${x.nb}</td><td>${prix(x.montant)}</td></tr>`).join('')}</tbody>
            </table></div>
          </details>
        </section>

        <section class="section">
          <div class="section__row">
            <h2 class="section__title">Conseil de réassort</h2>
            ${aCommander.length ? `<button type="button" class="btn btn--red" id="conseil-all">Ajouter les ${aCommander.length} suggestions</button>` : ''}
          </div>
          <p class="mode-note">Estimation à partir du rythme de vos commandes : nous ne connaissons pas vos ventes en magasin. Suggestion = environ 1 mois de rotation.</p>
          <div class="advice">
            ${conseils.map(c => {
              const [lib, cls] = NIVEAUX[c.niveau];
              const jours = Number.isFinite(c.couverture) ? Math.round(c.couverture) : null;
              return `
              <article class="advice__row">
                <a href="#/produit/${encodeURIComponent(c.p.ref)}" class="advice__img"><img src="${esc(photoPrincipale(c.p))}" alt=""></a>
                <div class="advice__body">
                  <p class="advice__name"><a href="#/produit/${encodeURIComponent(c.p.ref)}">${esc(c.p.designation)}</a></p>
                  <p class="advice__meta">Rotation ≈ ${fmtNb(Math.round(c.rythme * 30))} pcs/mois · dernière commande le ${fmtDate(c.derniere)}</p>
                  <p class="advice__meta"><span class="lvl lvl--${cls}">${lib}</span> ${jours != null ? `stock estimé : ${jours <= 0 ? 'épuisé' : '≈ ' + jours + ' jour' + (jours > 1 ? 's' : '')}` : ''}</p>
                  ${enRupture(c.p) ? `<p class="advice__warn">En rupture chez Jonas.${c.alternative ? ` Alternative : <a href="#/produit/${encodeURIComponent(c.alternative.ref)}">${esc(c.alternative.designation)}</a>` : ''}</p>` : ''}
                </div>
                <div class="advice__act">
                  ${c.colis && c.niveau !== 'ok' && !enRupture(c.p)
                    ? `<button type="button" class="btn btn--black" data-conseil="${esc(c.p.ref)}" data-colis="${c.colis}">+ ${libelleQuantite(ajusterColis(c.p, c.colis, 1), 'colis', c.p)}</button>`
                    : ''}
                </div>
              </article>`;
            }).join('')}
          </div>
        </section>

        <section class="section">
          <h2 class="section__title">Mes dernières commandes</h2>
          <div class="table-wrap"><table class="table orders">
            <thead><tr><th>Date</th><th>Commande</th><th>Contenu</th><th>Montant HT</th><th></th></tr></thead>
            <tbody>${cmds.slice(0, 6).map(c => `
              <tr>
                <td>${fmtDate(c.date)}</td>
                <td>${esc(c.numero)}</td>
                <td>${c.lignes.length} réf. · ${c.lignes.map(l => esc(l.ref)).join(', ')}</td>
                <td><strong>${prix(montantCommande(c))}</strong></td>
                <td><button type="button" class="btn btn--outline btn--sm" data-recommander="${esc(c.numero)}">Recommander</button></td>
              </tr>`).join('')}
            </tbody>
          </table></div>
        </section>
      </div>`;

    // Infobulle du graphique (survol, toucher, clavier)
    const wrap = $('#chart-wrap'), tip = $('#chart-tip');
    const montrer = el => {
      const x = mois[+el.dataset.i];
      tip.innerHTML = `<strong>${x.labelLong}</strong><span>${prix(x.montant)} HT</span><span>${x.nb} commande${x.nb > 1 ? 's' : ''}</span>`;
      tip.hidden = false;
      const r = el.getBoundingClientRect(), w = wrap.getBoundingClientRect();
      const left = Math.min(Math.max(r.left - w.left + r.width / 2, 70), w.width - 70);
      tip.style.left = left + 'px';
      wrap.querySelectorAll('.chart__hit').forEach(h => h.classList.toggle('is-hover', h === el));
    };
    const cacher = () => { tip.hidden = true; wrap.querySelectorAll('.chart__hit').forEach(h => h.classList.remove('is-hover')); };
    wrap.querySelectorAll('.chart__hit').forEach(h => {
      h.addEventListener('pointerenter', () => montrer(h));
      h.addEventListener('click', () => montrer(h));
      h.addEventListener('focus', () => montrer(h));
      h.addEventListener('blur', cacher);
    });
    wrap.addEventListener('pointerleave', cacher);

    // Ajouts au panier
    app.querySelectorAll('[data-conseil]').forEach(b => b.addEventListener('click', () => {
      changerQuantite(b.dataset.conseil, 'colis', +b.dataset.colis, { silencieux: true });
      const pc = produitsParRef.get(b.dataset.conseil);
      toast(`${libelleQuantite(panier.get(pc.ref + '|colis') || 0, 'colis', pc)} · ${pc.designation}`);
    }));
    $('#conseil-all')?.addEventListener('click', () => {
      aCommander.forEach(c => changerQuantite(c.p.ref, 'colis', c.colis, { silencieux: true }));
      toast(`${aCommander.length} suggestions ajoutées au panier`);
    });
    app.querySelectorAll('[data-recommander]').forEach(b => b.addEventListener('click', () => {
      const cmd = historique.find(c => c.numero === b.dataset.recommander);
      let n = 0;
      cmd.lignes.forEach(l => { const p = produitsParRef.get(l.ref); if (p && peutAjouter(p, l.type)) { changerQuantite(l.ref, l.type, l.qte, { silencieux: true }); n++; } });
      toast(`${n} ligne${n > 1 ? 's' : ''} de ${cmd.numero} ajoutée${n > 1 ? 's' : ''}${n < cmd.lignes.length ? ' (articles en rupture ignorés)' : ''}`);
    }));
  }

  /* =========================================================
     Présentation des produits (réglages du back-office)
     - onglets : rayons de l'ERP + onglets créés à la main ; un produit peut être dans plusieurs onglets ;
     - ordre des produits dans chaque onglet ;
     - par produit : ne pas présenter / présenter même en rupture / réserver à des clients ;
     - groupes de produits (références, familles) réservés à des clients ou catégories de clients.
     Enregistrement : presentation.json (publié) + navigateur de l'administrateur (démo).
     À brancher : tables Supabase (voir supabase/presentation.sql).
     ========================================================= */
  const CLE_PRESENTATION = 'jonas-presentation';
  let pres = { categoriesClients: [], onglets: [], ordre: {}, produits: {}, groupes: [] };
  let clientApercu = null; // aperçu du site « comme » une catégorie ou un client

  const clientCourant = () => clientApercu || data.client;

  function chargerPresentation(base) {
    pres = { categoriesClients: [], onglets: [], ordre: {}, produits: {}, groupes: [], ...base };
    try {
      const local = localStorage.getItem(CLE_PRESENTATION);
      if (local) pres = { ...pres, ...JSON.parse(local), categoriesClients: base.categoriesClients || pres.categoriesClients };
    } catch { /* stockage indisponible : réglages publiés seulement */ }
    // Un onglet par rayon de l'ERP (ajouté s'il manque)
    data.rayons.forEach(r => {
      if (!pres.onglets.some(o => o.rayon === r.id)) pres.onglets.push({ id: r.id, nom: r.nom, rayon: r.id, refs: [] });
    });
  }
  function sauverPresentation() {
    try { localStorage.setItem(CLE_PRESENTATION, JSON.stringify(pres)); } catch { /* ignoré */ }
  }

  const reglage = ref => pres.produits[ref] || {};
  const reglageModifiable = ref => (pres.produits[ref] = pres.produits[ref] || {});

  /** Pastilles proposées dans le back-office (« auto » = celle de l'ERP). */
  const PASTILLES = { auto: 'Celle de l\'ERP', aucune: 'Aucune', NEW: 'NEW · nouveauté', BEST: 'BEST · meilleure vente', TOP: 'TOP', PROMO: 'PROMO', DESTOCK: 'DÉSTOCKAGE', EXCLU: 'EXCLU' };

  /**
   * Applique les réglages du back-office aux produits : désignation, pastille, PVC, photos,
   * prix de la grille du client (prix forcé), données FOB. Les valeurs de l'ERP sont gardées dans p._erp.
   */
  function appliquerReglages() {
    const cat = clientCourant()?.categorie;
    const masquer = prixMasques();
    const voirArrivages = arrivagesVisibles();
    // Ports ajoutés dans le back-office
    (pres.ports || []).forEach(x => { if (!data.fob.ports.some(y => y.id === x.id)) data.fob.ports.push(x); });
    data.produits.forEach(p => {
      if (!p._erp) p._erp = { designation: p.designation, badge: p.badge, pvc: p.pvc, photos: p.photos ? [...p.photos] : null, photo: p.photo, prixUnitaire: p.prixUnitaire, prixCamion: p.prixCamion, fob: p.fob ? { ...p.fob } : null, description: p.description };
      const e = p._erp, r = reglage(p.ref);
      // Nom traduit dans la langue choisie (table site_traductions), sinon nom français
      p.designationFr = r.designation || e.designation;
      p.designation = (!r.designation && traductions.produits?.[p.designationFr]) || p.designationFr;
      p.description = r.description ?? ((traductions.descriptions?.[p.ref]) || e.description);
      p.badge = r.badge === 'aucune' ? null : r.badge && r.badge !== 'auto' ? r.badge : e.badge;
      p.pvc = r.pvc != null ? r.pvc : e.pvc;
      if (r.photos) { p.photos = [...r.photos]; p.photo = r.photos.length ? undefined : false; }
      else { p.photos = e.photos ? [...e.photos] : e.photos; p.photo = e.photo; }
      p.prixUnitaire = cat && r.prix && r.prix[cat] != null ? r.prix[cat] : e.prixUnitaire;
      p.prixCamion = e.prixCamion;
      p.arrivage = voirArrivages ? p._arrivage : undefined;
      p.fob = r.fob ? { ...(e.fob || {}), ...r.fob, prixProvisoire: r.fob.prixFob == null && e.fob?.prixProvisoire } : e.fob ? { ...e.fob } : null;
      // Prix CIF (€ HT / pce) : Supabase pour le client connecté, réglages admin sinon (aperçu)
      const c = (!clientApercu && compte.etat === 'connecte' ? compte.cif : pres.cifPrix)?.[p.ref];
      p.cif = c && +c.prix > 0 ? { prix: +c.prix, pal: +c.pal || null } : null;
      if (masquer) { p.prixUnitaire = null; p.prixCamion = null; p.cif = null; if (p.fob) { p.fob.prixFob = null; p.fob.prixConteneur20 = null; } }
    });
  }

  /* ---------- Groupes clients du site (classement + présentation des produits ; les prix restent par catégorie TCI) ----------
     Code hiérarchique : GSA.SUPER.INT … DISC.HARD.CENTRALE.FRA, BOOOM. Une règle « GSA » vaut pour tout le GSA,
     « DISC.HARD » pour tout le hard discount, etc. */
  const FORMATS = [['INT', 'Intégré'], ['FRA', 'Franchisé']];
  const ARBRE_GROUPES = [
    { code: 'GSA', nom: 'GSA', enfants: [['SUPER', 'Super'], ['HYPER', 'Hyper'], ['CENTRALE', 'Centrale']].map(([c, n]) => ({ code: 'GSA.' + c, nom: n, enfants: FORMATS.map(([f, fn]) => ({ code: `GSA.${c}.${f}`, nom: fn })) })) },
    { code: 'DISC', nom: 'Discount', enfants: [['SOFT', 'Soft discount'], ['HARD', 'Hard discount']].map(([c, n]) => ({ code: 'DISC.' + c, nom: n,
      enfants: [['MAG', 'Magasin'], ['CENTRALE', 'Centrale']].map(([m, mn]) => ({ code: `DISC.${c}.${m}`, nom: mn, enfants: FORMATS.map(([f, fn]) => ({ code: `DISC.${c}.${m}.${f}`, nom: fn })) })) })) },
    { code: 'BOOOM', nom: 'Booom' }
  ];
  const NOMS_GROUPES = new Map();
  (function indexer(l, chemin) { for (const g of l) { const nom = [...chemin, g.nom]; NOMS_GROUPES.set(g.code, nom); if (g.enfants) indexer(g.enfants, nom); } })(ARBRE_GROUPES, []);
  const libelleGroupe = code => code ? (NOMS_GROUPES.get(code) || [code]).join(' · ') : 'À classer';
  /** Groupes « feuilles » (complets) : 6 GSA + 8 discount + Booom. */
  const GROUPES_COMPLETS = [...NOMS_GROUPES.keys()].filter(c => c === 'BOOOM' || /\.(INT|FRA)$/.test(c));
  /** Le groupe du client est-il dans la règle ? (« GSA » englobe « GSA.SUPER.INT ») */
  const dansGroupe = (groupeClient, regle) => !!groupeClient && (groupeClient === regle || groupeClient.startsWith(regle + '.'));
  const dansGroupes = (liste, groupeClient) => (liste || []).some(r => dansGroupe(groupeClient, r));

  /** Clients bloqués : { categories, clients } — ne voient jamais le produit / le groupe. */
  function bloque(b) {
    if (!b) return false;
    const c = clientCourant();
    return (b.categories || []).includes(c.categorie) || (b.clients || []).includes(c.numClient) || dansGroupes(b.groupes, c.groupe);
  }

  /** Visibilité : { restreint, categories, clients } ; non restreint = visible par tous. */
  function autorise(v) {
    if (!v || !v.restreint) return true;
    const c = clientCourant();
    return (v.categories || []).includes(c.categorie) || (v.clients || []).includes(c.numClient) || dansGroupes(v.groupes, c.groupe);
  }
  const groupesDe = p => pres.groupes.filter(g => (g.refs || []).includes(p.ref) || (g.familles || []).includes(p.sousCategorie));

  /* ---------- Autorisations d'affichage (Supabase : site_autorisations) ----------
     Règle = { portee: '*' (tous les clients) ou code de groupe client, type: rayon|famille|marque|produit, valeur, etat: visible|masque }.
     Le niveau le plus précis l'emporte (produit > sous-famille > marque > rayon), puis le groupe le plus précis (… > GSA > global).
     Le serveur applique aussi le résultat (site_autorisations_refs) : un client ne reçoit pas les produits qui lui sont masqués. */
  const CLE_AUTORISATIONS = 'jonas-autorisations';
  let autorisations = [];
  let indexAutorisations = null;
  const NIVEAUX_AUT = ['produit', 'famille', 'marque', 'rayon'];
  const cleFamille = p => (p.rayon || '') + '|' + (p.sousCategorie || '');
  /** Marque d'un produit pour les autorisations : celle de la fiche, sinon une marque connue citée dans la désignation. */
  function marqueAut(p) {
    const m = motsDe(p.marque).join(' ');
    if (m) return m;
    const g = groupeMarque(p);
    return g && marquesTri && (marquesTri.fiches.has(g) || marquesTri.fins.has(g)) ? g : '';
  }
  const valeurAut = (p, type) => type === 'produit' ? p.ref : type === 'famille' ? cleFamille(p) : type === 'marque' ? marqueAut(p) : (p.rayon || '');
  function chargerAutorisations(liste) {
    autorisations = Array.isArray(liste) ? liste.filter(x => x && x.portee && x.type && x.valeur && x.etat) : [];
    indexAutorisations = null;
  }
  function indexAut() {
    if (!indexAutorisations) { indexAutorisations = new Map(); autorisations.forEach(a => indexAutorisations.set(a.portee + '\u0001' + a.type + '\u0001' + a.valeur, a.etat)); }
    return indexAutorisations;
  }
  const regleAut = (portee, type, valeur) => indexAut().get(portee + '\u0001' + type + '\u0001' + valeur) || null;
  /** Portées d'un groupe, de la plus précise à la plus large : DISC.HARD.MAG.FRA, DISC.HARD.MAG, DISC.HARD, DISC, * */
  const porteesDe = groupe => { const l = []; const parts = (groupe || '').split('.').filter(Boolean); for (let i = parts.length; i > 0; i--) l.push(parts.slice(0, i).join('.')); l.push('*'); return l; };
  /** État d'un produit pour un groupe : { etat, type, portee } (etat 'visible' par défaut, sans règle). */
  function etatAut(p, groupe, sauf) {
    if (!autorisations.length && !sauf) return { etat: 'visible', type: null, portee: null };
    const portees = porteesDe(groupe);
    for (const type of NIVEAUX_AUT) {
      const v = valeurAut(p, type); if (!v) continue;
      for (const portee of portees) {
        if (sauf && sauf.portee === portee && sauf.type === type && sauf.valeur === v) continue;
        const e = regleAut(portee, type, v);
        if (e) return { etat: e, type, portee };
      }
    }
    return { etat: 'visible', type: null, portee: null };
  }
  const autoriseAffichage = p => etatAut(p, clientCourant()?.groupe || null).etat !== 'masque';

  /** Le client courant peut-il voir ce produit ? (masquage, réservation du produit et de ses groupes) */
  function visiblePourClient(p) {
    const r = reglage(p.ref);
    if (!autoriseAffichage(p) || r.masque || !autorise(r.visibilite) || bloque(r.bloques)) return false;
    return groupesDe(p).every(g => !g.masque && autorise(g.visibilite) && !bloque(g.bloques));
  }
  const forceEnRupture = p => reglage(p.ref).forcer ?? !!p.permanent; // réglé dans l'admin ; sinon produit permanent

  /** Produits d'un onglet (rayon ERP + produits ajoutés), dans l'ordre choisi. */
  function produitsOnglet(o) {
    const auto = o.rayon ? data.produits.filter(p => p.rayon === o.rayon) : [];
    const ajoutes = (o.refs || []).map(r => produitsParRef.get(r)).filter(Boolean);
    const liste = [...new Map([...auto, ...ajoutes].map(p => [p.ref, p])).values()];
    const rang = new Map((pres.ordre[o.id] || []).map((r, i) => [r, i]));
    return liste.map((p, i) => ({ p, i }))
      .sort((a, b) => (rang.has(a.p.ref) ? rang.get(a.p.ref) : 1e6 + a.i) - (rang.has(b.p.ref) ? rang.get(b.p.ref) : 1e6 + b.i))
      .map(x => x.p);
  }

  function construireNavigation() {
    const onglets = pres.onglets.filter(o => !o.masque);
    const cap = t => { const x = String(t || '').toLowerCase(); return x.charAt(0).toUpperCase() + x.slice(1); };
    const photo = o => {
      if (o.rayon && /^[a-z]+$/.test(o.rayon)) return `images/rayons/${o.rayon}-telephone.jpg`;
      const p = produitsOnglet(o).find(x => x.photos?.length); return p ? p.photos[0] : 'images/rayons/divers-telephone.jpg';
    };
    $('#rayons-nav').innerHTML = `
      <li class="rayons-nav__tous"><button type="button" id="rayons-tous" aria-expanded="false" aria-controls="rayons-mega"><span class="rayons-nav__burger" aria-hidden="true"><i></i><i></i><i></i></span>Tous nos rayons</button></li>
      ${onglets.map(o => `<li><a href="#/rayon/${encodeURIComponent(o.id)}" data-rayon="${esc(o.id)}">${esc(cap(o.nom))}</a></li>`).join('')}
      <li class="rayons-nav__sep" aria-hidden="true"></li>
      <li><a href="#/selection/nouveautes" class="rayons-nav__plus">Nouveautés</a></li>
      ${arrivagesVisibles() ? '<li><a href="#/arrivages" class="rayons-nav__arrivages" data-rayon="arrivages">Arrivages</a></li>' : ''}`;
    let mega = $('#rayons-mega');
    if (!mega) {
      mega = document.createElement('div'); mega.id = 'rayons-mega'; mega.className = 'rayons-mega'; mega.hidden = true;
      $('.rayons-nav').appendChild(mega);
      const bouton = () => $('#rayons-tous');
      const fermer = () => { mega.hidden = true; bouton()?.setAttribute('aria-expanded', 'false'); document.body.classList.remove('mega-ouvert'); };
      const ouvrir = id => { mega._rendu(id || mega.dataset.r); mega.hidden = false; bouton()?.setAttribute('aria-expanded', 'true'); document.body.classList.add('mega-ouvert'); };
      document.addEventListener('click', e => {
        if (e.target.closest('#rayons-tous')) { mega.hidden ? ouvrir() : fermer(); return; }
        if (!mega.hidden && (!e.target.closest('.rayons-mega__inner') || e.target.closest('a'))) fermer();
      });
      document.addEventListener('keydown', e => { if (e.key === 'Escape' && !mega.hidden) fermer(); });
      window.addEventListener('hashchange', fermer);
      // Ordinateur : survoler un rayon de la liste de gauche change le panneau de droite
      let minuteur;
      mega.addEventListener('mouseover', e => { const l = e.target.closest('[data-mega]'); if (!l || l.dataset.mega === mega.dataset.r) return; clearTimeout(minuteur); minuteur = setTimeout(() => mega._rendu(l.dataset.mega), 70); });
      // Ordinateur : survoler un rayon de la barre ouvre le grand menu sur ses sous-rayons
      const survol = window.matchMedia('(hover: hover) and (min-width: 900px)');
      const nav = $('.rayons-nav'); let tOuvrir, tFermer;
      nav.addEventListener('mouseover', e => {
        if (!survol.matches) return;
        clearTimeout(tFermer);
        const l = e.target.closest('.rayons-nav__list a[data-rayon]');
        if (!l) return;
        clearTimeout(tOuvrir);
        tOuvrir = setTimeout(() => { if (mega._ids?.includes(l.dataset.rayon)) { mega.classList.add('is-survol'); ouvrir(l.dataset.rayon); } }, mega.hidden ? 140 : 40);
      });
      nav.addEventListener('mouseleave', () => { clearTimeout(tOuvrir); if (!survol.matches || !mega.classList.contains('is-survol')) return; tFermer = setTimeout(() => { mega.classList.remove('is-survol'); fermer(); }, 220); });
      nav.addEventListener('mouseenter', () => clearTimeout(tFermer));
      $('#rayons-tous')?.addEventListener?.('click', () => mega.classList.remove('is-survol'));
      mega.addEventListener('focusin', e => { const l = e.target.closest('[data-mega]'); if (l && l.dataset.mega !== mega.dataset.r) mega._rendu(l.dataset.mega, true); });
    }
    mega.dataset.r = mega.dataset.r && onglets.some(o => o.id === mega.dataset.r) ? mega.dataset.r : (onglets[0]?.id || '');
    mega._rendu = megaRayon; mega._ids = onglets.map(o => o.id);
    if (!mega.hidden) megaRayon(mega.dataset.r);

    /** Grand menu : rayons à gauche, sous-catégories et produits phares du rayon survolé à droite. */
    function megaRayon(id, garderFocus) {
      const o = onglets.find(x => x.id === id) || onglets[0]; if (!o) return;
      mega.dataset.r = o.id;
      const ps = produitsOnglet(o);
      const sc = new Map(); ps.forEach(p => p.sousCategorie && sc.set(p.sousCategorie, (sc.get(p.sousCategorie) || 0) + 1));
      const scs = [...sc.entries()].sort((x, y) => x[0].localeCompare(y[0], 'fr'));
      const phares = ps.filter(p => p.photos?.length && !enRupture(p)).sort((x, y) => (y.badge === 'NEW') - (x.badge === 'NEW')).slice(0, 4);
      const lien = `#/rayon/${encodeURIComponent(o.id)}`;
      const actif = document.activeElement?.dataset?.mega;
      mega.innerHTML = `<div class="container rayons-mega__inner">
        <ul class="mega-liste">${onglets.map(x => `<li><a href="#/rayon/${encodeURIComponent(x.id)}" data-mega="${esc(x.id)}" class="${x.id === o.id ? 'is-on' : ''}"><img src="${esc(photo(x))}" alt="" loading="lazy">${esc(cap(x.nom))}<i>›</i></a></li>`).join('')}</ul>
        <div class="mega-panneau">
          <div class="mega-panneau__tete"><div><small>Rayon</small><h3>${esc(cap(o.nom))}</h3></div><a href="${lien}" class="btn btn--black btn--sm">Tout voir · ${ps.length} produits →</a></div>
          ${scs.length ? `<div class="mega-sc">${scs.map(([n, c]) => `<a href="${lien}?sc=${encodeURIComponent(n)}">${esc(n)}<small>${c}</small></a>`).join('')}</div>` : ''}
          ${phares.length ? `<p class="mega-phares__titre">À ne pas manquer</p><div class="mega-phares">${phares.map(p => `<a href="#/produit/${encodeURIComponent(p.ref)}"><span><img src="${esc(p.photos[0])}" alt="" loading="lazy">${p.badge === 'NEW' ? '<b>NEW</b>' : ''}</span><strong>${esc(p.designation)}</strong></a>`).join('')}</div>` : ''}
        </div>
      </div>`;
      if (garderFocus && actif) mega.querySelector(`[data-mega="${CSS.escape(actif)}"]`)?.focus();
    }
  }



  /** Bandeau « Aperçu comme… » en haut de page. */
  function majApercu() {
    construireNavigation(); // le lien Arrivages dépend du groupe affiché
    let b = $('#apercu');
    if (!clientApercu) { if (b) b.remove(); return; }
    if (!b) { b = document.createElement('div'); b.id = 'apercu'; b.className = 'apercu'; document.body.prepend(b); }
    b.innerHTML = `Aperçu du site comme : <strong>${esc(clientApercu.libelle)}</strong> <button type="button" id="apercu-stop">Quitter l'aperçu</button>`;
  }

  /* ---------- Connexion administrateur (Supabase Auth, Google) ----------
     L'espace administrateur n'est relié nulle part sur le site : on y accède par l'adresse …/#/admin,
     puis connexion Google. Seuls les e-mails actifs de lea_admins passent (fonction est_admin). */
  const admin = { sb: null, session: null, ok: null, email: null };
  const apercuSansConnexion = () => !!window.JONAS_APERCU_ADMIN; // aperçu privé claude.ai uniquement
  const apercuClient = () => !!window.JONAS_APERCU_CLIENT; // aperçu client claude.ai : client de démonstration « connecté »
  async function supabaseAdmin() {
    if (admin.sb) return admin.sb;
    if (!window.supabase?.createClient) await new Promise((ok, ko) => {
      const sc = document.createElement('script');
      sc.src = 'https://cdn.jsdelivr.net/npm/@supabase/supabase-js@2.45.4/dist/umd/supabase.min.js';
      sc.onload = ok; sc.onerror = () => ko(new Error('Supabase indisponible')); document.head.appendChild(sc);
    });
    const h = new URLSearchParams(location.hash.slice(1)); // lien reçu après une demande par n° client / identifiant
    admin.sb = window.supabase.createClient(CONFIG.supabase.url, CONFIG.supabase.cle, { auth: { flowType: 'pkce', detectSessionInUrl: true, persistSession: true } });
    if (h.get('access_token') && h.get('refresh_token')) {
      try { await admin.sb.auth.setSession({ access_token: h.get('access_token'), refresh_token: h.get('refresh_token') }); } catch { /* lien expiré */ }
      history.replaceState(null, '', location.pathname + '#/compte');
    }
    return admin.sb;
  }
  async function verifierAdmin() {
    if (apercuSansConnexion()) { admin.ok = true; admin.email = 'aperçu'; return true; }
    try {
      const sb = await supabaseAdmin();
      const { data: { session } } = await sb.auth.getSession();
      admin.session = session; admin.email = session?.user?.email || null;
      if (!session) { admin.ok = false; return false; }
      const { data: estAdmin, error } = await sb.rpc('est_admin');
      admin.ok = !error && estAdmin === true;
      if (admin.ok && compte.etat !== 'connecte' && compte.etat !== 'admin') { compte.etat = 'admin'; appliquerReglages(); }
      if (admin.ok && !admin.reglagesLus) {
        admin.reglagesLus = true; // réglages partagés (Supabase) : franco par groupe, minimums de vente
        sb.from('site_fob').select('*').then(({ data: r }) => {
          if (!r) return; pres.fobProduits = {}; r.forEach(x => { pres.fobProduits[x.reference] = x; }); integrerFob(r); appliquerReglages();
        });
        sb.from('site_cif').select('reference,prix,pieces_palette').then(({ data: r }) => {
          if (!r) return; pres.cifPrix = {}; r.forEach(x => { pres.cifPrix[x.reference] = { prix: +x.prix, pal: x.pieces_palette }; }); appliquerReglages();
        });
        chargerPrixSaisis(sb);
        sb.from('site_autorisations').select('portee,type,valeur,etat').then(({ data: r, error: e }) => {
          if (e || !r) return; admin.autorisationsCompletes = true; chargerAutorisations(r);
          if (bo.vue === 'autorisations') rendreAdmin(); publierAutorisations(false);
        });
        sb.from('site_minimums').select('categorie,reference,minimum,pas').then(({ data: r }) => {
          if (!r) return; pres.minimums = {};
          r.forEach(x => { (pres.minimums[x.categorie] = pres.minimums[x.categorie] || {})[x.reference] = { min: x.minimum, pas: x.pas }; });
        });
        sb.from('site_reglages').select('cle,valeur').in('cle', ['franco_par_groupe', 'arrivages_categories', 'cif', 'a_la_une', 'carrousel', 'remise_palette', 'accueil']).then(({ data: r }) => (r || []).forEach(x => {
          if (x.cle === 'accueil') { if (x.valeur && typeof x.valeur === 'object') { pres.accueil = x.valeur; if (bo.vue !== 'pageaccueil') bo.accueil = null; } return; }
          if (x.cle === 'remise_palette') { pres.remisePalette = +(x.valeur?.pct ?? 5); return; }
          if (x.cle === 'carrousel') { if (Array.isArray(x.valeur) && x.valeur.length) pres.carrousel = x.valeur; } else if (x.cle === 'a_la_une') pres.aLaUne = Array.isArray(x.valeur) ? x.valeur : []; else if (x.cle === 'cif') pres.cif = x.valeur; else if (x.cle === 'franco_par_groupe') pres.franco = x.valeur; else if (Array.isArray(x.valeur)) pres.arrivagesCategories = x.valeur;
        }));
      }
      admin.erreur = error ? 'Fonctions administrateur absentes de la base (supabase/admin.sql à installer).' : null;
    } catch (e) { admin.ok = false; admin.erreur = 'Connexion impossible : ' + e.message; }
    return admin.ok;
  }
  function pageConnexionAdmin() {
    app.innerHTML = `
      <div class="container">
        <div class="adm-login">
          <span class="adm-login__ico" aria-hidden="true">🔐</span>
          <h1>Espace administrateur</h1>
          <p>Réservé à l'équipe Jonas. Connectez-vous avec votre compte Google professionnel.</p>
          ${admin.email && admin.ok === false && !admin.erreur ? `<p class="bo-warn">${esc(admin.email)} n'a pas accès à l'espace administrateur.</p>` : ''}
          ${admin.erreur ? `<p class="bo-warn">${esc(admin.erreur)}</p>` : ''}
          <button type="button" class="btn btn--black adm-login__google" id="adm-google">
            <svg viewBox="0 0 24 24" aria-hidden="true"><path fill="#EA4335" d="M12 10.2v3.9h5.4c-.2 1.3-1.6 3.9-5.4 3.9-3.3 0-5.9-2.7-5.9-6s2.7-6 5.9-6c1.9 0 3.1.8 3.8 1.5l2.6-2.5C16.8 3.5 14.6 2.5 12 2.5 6.8 2.5 2.6 6.7 2.6 12s4.2 9.5 9.4 9.5c5.4 0 9-3.8 9-9.2 0-.6-.1-1.1-.2-1.6H12z"/></svg>
            Se connecter avec Google
          </button>
          ${admin.session ? '<button type="button" class="bo-link" id="adm-logout">Changer de compte</button>' : ''}
          <a href="#/" class="bo-link">Retour au site</a>
        </div>
      </div>`;
    $('#adm-google').addEventListener('click', async () => {
      try {
        const sb = await supabaseAdmin();
        await sb.auth.signInWithOAuth({ provider: 'google', options: { redirectTo: location.origin + location.pathname + '?admin=1' } });
      } catch (e) { toast('Connexion impossible : ' + e.message); }
    });
    $('#adm-logout')?.addEventListener('click', async () => { await (await supabaseAdmin()).auth.signOut(); admin.session = null; admin.email = null; admin.ok = null; pageConnexionAdmin(); });
  }

  /* ---------- Back-office (#/admin) ---------- */
  const bo = { vue: 'accueil', onglet: null, ref: null, groupe: null, q: '', ouverts: new Set() }; // ouverts : blocs dépliés à garder ouverts

  function pageAdmin() {
    if (admin.ok !== true) {
      app.innerHTML = '<div class="container"><div class="empty"><strong>Vérification de l\'accès…</strong></div></div>';
      verifierAdmin().then(ok => { if (!location.hash.startsWith('#/admin')) return; if (ok) pageAdmin(); else pageConnexionAdmin(); });
      return;
    }
    if (!bo.onglet || !pres.onglets.some(o => o.id === bo.onglet)) bo.onglet = pres.onglets[0]?.id;
    rendreAdmin();
  }

  const etatProduit = p => [
    reglage(p.ref).masque ? '<span class="tag tag--off">Non présenté</span>' : '',
    enRupture(p) ? `<span class="tag ${forceEnRupture(p) ? 'tag--warn' : 'tag--off'}">${forceEnRupture(p) ? 'Rupture · présenté' : 'Rupture · masqué'}</span>` : '',
    reglage(p.ref).visibilite?.restreint ? '<span class="tag tag--lock">Réservé</span>' : '',
    groupesDe(p).some(g => g.visibilite?.restreint || g.masque) ? '<span class="tag tag--lock">Groupe réservé</span>' : ''
  ].join('');

  const POIGNEE = '<svg viewBox="0 0 24 24" aria-hidden="true"><circle cx="9" cy="6" r="1.4" fill="currentColor"/><circle cx="15" cy="6" r="1.4" fill="currentColor"/><circle cx="9" cy="12" r="1.4" fill="currentColor"/><circle cx="15" cy="12" r="1.4" fill="currentColor"/><circle cx="9" cy="18" r="1.4" fill="currentColor"/><circle cx="15" cy="18" r="1.4" fill="currentColor"/></svg>';

  function ligneProduitAdmin(p, extra = '', glissable = false) {
    return `<div class="bo-row ${glissable ? 'bo-row--drag' : ''}" ${glissable ? `data-drag="produit" data-id="${esc(p.ref)}"` : ''}>
      ${glissable ? `<button type="button" class="bo-grip" aria-label="Faire glisser ${esc(p.designation)}" title="Faire glisser pour déplacer">${POIGNEE}</button>` : ''}
      <img src="${esc(photoPrincipale(p))}" alt="">
      <div class="bo-row__txt"><strong>${esc(p.designation)}</strong><small>${esc(p.ref)} · ${esc(p.sousCategorie || '')}</small><span>${etatProduit(p)}</span></div>
      <div class="bo-row__act">${extra}</div>
    </div>`;
  }

  /** Cases à cocher des groupes clients (arbre GSA / Discount / Booom). */
  function casesGroupes(liste, champ, cible, rouge = false) {
    const coche = new Set(liste || []);
    const ligne = (g, niv) => {
      const herite = [...coche].some(r => g.code.startsWith(r + '.'));
      return `<label class="bo-check bo-grp-n${niv} ${rouge ? 'bo-check--rouge' : ''}"><input type="checkbox" data-boc="${champ}" data-arg="${cible}" value="${esc(g.code)}" ${coche.has(g.code) || herite ? 'checked' : ''} ${herite ? 'disabled' : ''}> ${esc(g.nom)}</label>`
        + (g.enfants ? `<div class="bo-grp-enf">${g.enfants.map(e => ligne(e, niv + 1)).join('')}</div>` : '');
    };
    return `<div class="bo-grp-arbre">${ARBRE_GROUPES.map(g => `<div class="bo-grp-col">${ligne(g, 0)}</div>`).join('')}</div>`;
  }

  /* ---------- Admin : autorisations d'affichage (global et par groupe client) ---------- */
  const LIB_TYPES_AUT = { rayon: 'Rayon', famille: 'Sous-famille', marque: 'Marque', produit: 'Produit' };
  const libPortee = c => c === '*' ? 'Tous les clients' : libelleGroupe(c);
  function libValeurAut(type, v) {
    if (type === 'rayon') return data.rayons.find(r => r.id === v)?.nom || v;
    if (type === 'famille') { const [r, f] = v.split('|'); return `${data.rayons.find(x => x.id === r)?.nom || r} › ${f || '—'}`; }
    if (type === 'produit') { const p = produitsParRef.get(v); return p ? `${v} · ${p._erp?.designation || p.designation}` : v; }
    return v.replace(/\b\w/g, c => c.toUpperCase());
  }
  /** État hérité d'une ligne (rayon, sous-famille, marque) pour la portée choisie, sans les règles plus fines. */
  function etatLigneAut(type, valeur, rayon) {
    const portees = porteesDe(bo.autPortee === '*' ? '' : bo.autPortee);
    const essais = type === 'famille' ? [['famille', valeur], ['rayon', rayon]] : [[type, valeur]];
    for (const [t, v] of essais) for (const pt of portees) { const e = regleAut(pt, t, v); if (e) return { etat: e, type: t, portee: pt }; }
    return { etat: 'visible', type: null, portee: null };
  }
  function ctrlAut(type, valeur, rayon) {
    const ici = regleAut(bo.autPortee, type, valeur);
    const eff = etatLigneAut(type, valeur, rayon);
    const herite = !ici && eff.type ? ` <small>hérité : ${esc(LIB_TYPES_AUT[eff.type].toLowerCase())}${eff.portee !== bo.autPortee ? ', ' + esc(libPortee(eff.portee)) : ''}</small>` : '';
    const b = (etat, lib) => `<button type="button" class="aut-btn aut-btn--${etat} ${(ici || 'auto') === etat ? 'is-on' : ''}" data-bo="aut-set" data-arg="${etat}" data-type="${type}" data-valeur="${esc(valeur)}">${lib}</button>`;
    return `<span class="aut-etat aut-etat--${eff.etat}">${eff.etat === 'masque' ? 'Masqué' : 'Visible'}${herite}</span>
      <span class="aut-ctrl" role="group" aria-label="Réglage">${b('auto', 'Auto')}${b('visible', 'Visible')}${b('masque', 'Masqué')}</span>`;
  }
  function ligneProduitAut(p) {
    const e = etatAut(p, bo.autPortee === '*' ? null : bo.autPortee);
    return `<div class="aut-ligne aut-ligne--prod">
      <span class="aut-nom"><strong>${esc(p.ref)}</strong> ${esc(p._erp?.designation || p.designation)}<small>${esc(data.rayons.find(r => r.id === p.rayon)?.nom || '')}${p.sousCategorie ? ' › ' + esc(p.sousCategorie) : ''}${marqueAut(p) ? ' · ' + esc(libValeurAut('marque', marqueAut(p))) : ''} · stock ${(p.stockDispo ?? 0).toLocaleString('fr-FR')}</small></span>
      ${regleAut(bo.autPortee, 'produit', p.ref) ? '' : `<span class="aut-etat aut-etat--${e.etat}">${e.etat === 'masque' ? 'Masqué' : 'Visible'}${e.type ? ` <small>par ${esc(LIB_TYPES_AUT[e.type].toLowerCase())}${e.portee !== bo.autPortee ? ', ' + esc(libPortee(e.portee)) : ''}</small>` : ''}</span>`}
      ${ctrlAut('produit', p.ref)}
    </div>`;
  }
  function resultatsAut(q) {
    const n = normaliser(q || '').trim();
    if (n.length < 2) return '<p class="bo-hint">Tapez au moins 2 caractères (nom, référence ou EAN).</p>';
    const l = data.produits.filter(p => normaliser(p.ref).includes(n) || (p.ean || '').includes(n) || normaliser(p._erp?.designation || p.designation).includes(n)).slice(0, 40);
    return l.length ? l.map(ligneProduitAut).join('') : '<p class="bo-hint">Aucun produit.</p>';
  }
  function vueAutorisations() {
    bo.autPortee = bo.autPortee || '*'; bo.autOnglet = bo.autOnglet || 'rayons'; bo.autOuverts = bo.autOuverts || new Set();
    const groupe = bo.autPortee === '*' ? null : bo.autPortee;
    // Effet réel sur le catalogue pour cette portée
    const cpt = { rayon: new Map(), famille: new Map(), marque: new Map() };
    let visibles = 0, enStock = 0, enStockVis = 0;
    const plus = (m, k, vis) => { if (!k) return; const c = m.get(k) || [0, 0]; c[1]++; if (vis) c[0]++; m.set(k, c); };
    data.produits.forEach(p => {
      const vis = etatAut(p, groupe).etat !== 'masque';
      if (vis) visibles++; if ((p.stockDispo || 0) > 0) { enStock++; if (vis) enStockVis++; }
      plus(cpt.rayon, p.rayon, vis); plus(cpt.famille, cleFamille(p), vis); plus(cpt.marque, marqueAut(p), vis);
    });
    const badge = c => c ? `<span class="aut-cpt ${!c[0] ? 'aut-cpt--zero' : c[0] < c[1] ? 'aut-cpt--part' : ''}">${c[0].toLocaleString('fr-FR')} / ${c[1].toLocaleString('fr-FR')}</span>` : '';
    const nbRegles = pt => autorisations.filter(a => a.portee === pt).length;
    const ligneArbre = (g, niv) => `<button type="button" class="aut-portee ${g.code === bo.autPortee ? 'is-on' : ''}" style="--niv:${niv}" data-bo="aut-portee" data-arg="${esc(g.code)}">${esc(g.nom)}${nbRegles(g.code) ? `<small>${nbRegles(g.code)}</small>` : ''}</button>`
      + (g.enfants ? g.enfants.map(e => ligneArbre(e, niv + 1)).join('') : '');
    const regles = autorisations.filter(a => a.portee === bo.autPortee).sort((a, b) => NIVEAUX_AUT.indexOf(b.type) - NIVEAUX_AUT.indexOf(a.type));
    let corps = '';
    if (bo.autOnglet === 'rayons') {
      const rayons = data.rayons.filter(r => cpt.rayon.has(r.id));
      corps = rayons.map(r => {
        const ouvert = bo.autOuverts.has(r.id);
        const fams = [...cpt.famille.keys()].filter(k => k.startsWith(r.id + '|')).sort((a, b) => a.localeCompare(b, 'fr'));
        return `<div class="aut-bloc">
          <div class="aut-ligne aut-ligne--rayon">
            <button type="button" class="aut-plier" data-bo="aut-ouvrir" data-arg="${esc(r.id)}" aria-expanded="${ouvert}">${ouvert ? '▾' : '▸'}</button>
            <span class="aut-nom"><strong>${esc(r.nom)}</strong> ${badge(cpt.rayon.get(r.id))}</span>
            ${ctrlAut('rayon', r.id)}
          </div>
          ${ouvert ? fams.map(k => `<div class="aut-ligne aut-ligne--fam"><span class="aut-nom">${esc(k.split('|')[1] || 'Sans sous-famille')} ${badge(cpt.famille.get(k))}</span>${ctrlAut('famille', k, r.id)}</div>`).join('') : ''}
        </div>`;
      }).join('');
    } else if (bo.autOnglet === 'marques') {
      const n = normaliser(bo.autMq || '');
      const marques = [...cpt.marque.entries()].filter(([m, c]) => (c[1] >= 2 || regleAut(bo.autPortee, 'marque', m)) && (!n || m.includes(n))).sort((a, b) => b[1][1] - a[1][1]).slice(0, 150);
      corps = `<label class="bo-field">Filtrer les marques <input type="search" data-boc="aut-mq" value="${esc(bo.autMq || '')}" placeholder="ex. haribo, milia…"></label>`
        + marques.map(([m, c]) => `<div class="aut-ligne"><span class="aut-nom"><strong>${esc(libValeurAut('marque', m))}</strong> ${badge(c)}</span>${ctrlAut('marque', m)}</div>`).join('')
        + '<p class="bo-hint">Marques lues sur la fiche produit ou reconnues dans la désignation.</p>';
    } else {
      corps = `<label class="bo-field">Chercher un produit <input type="search" data-boq="aut" value="${esc(bo.autQ || '')}" placeholder="Nom, référence ou EAN…"></label>
        <div id="aut-res">${resultatsAut(bo.autQ)}</div>`;
    }
    return `
      <div class="aut">
        <aside class="aut-side">
          <p class="bo-sous">Pour qui ?</p>
          <button type="button" class="aut-portee aut-portee--global ${bo.autPortee === '*' ? 'is-on' : ''}" data-bo="aut-portee" data-arg="*">🌍 Tous les clients${nbRegles('*') ? `<small>${nbRegles('*')}</small>` : ''}</button>
          <p class="bo-sous">Groupes clients</p>
          ${ARBRE_GROUPES.map(g => ligneArbre(g, 0)).join('')}
        </aside>
        <div class="aut-main">
          <div class="aut-tete">
            <div>
              <h2 class="bo-h2">${esc(libPortee(bo.autPortee))}</h2>
              <p class="bo-hint">${bo.autPortee === '*' ? 'Réglage de base, pour tous les clients. Un groupe peut ensuite faire une exception.' : 'Exceptions pour ce groupe (et ses sous-groupes). « Auto » reprend le réglage du groupe parent ou de « Tous les clients ».'}</p>
            </div>
            <div class="aut-resume"><strong>${visibles.toLocaleString('fr-FR')}</strong> / ${data.produits.length.toLocaleString('fr-FR')} produits visibles<small>dont ${enStockVis.toLocaleString('fr-FR')} / ${enStock.toLocaleString('fr-FR')} en stock</small></div>
          </div>
          ${regles.length ? `<div class="aut-regles"><span class="bo-sous">Règles de ${esc(libPortee(bo.autPortee))} :</span>${regles.map(a => `<span class="aut-chip aut-chip--${a.etat}">${LIB_TYPES_AUT[a.type]} ${esc(libValeurAut(a.type, a.valeur))} · ${a.etat === 'masque' ? 'masqué' : 'visible'}<button type="button" data-bo="aut-set" data-arg="auto" data-type="${a.type}" data-valeur="${esc(a.valeur)}" aria-label="Retirer la règle">✕</button></span>`).join('')}</div>` : ''}
          <div class="chips">${[['rayons', 'Rayons & sous-familles'], ['marques', 'Marques'], ['produits', 'Produits']].map(([k, l]) => `<button type="button" class="chip ${bo.autOnglet === k ? 'is-active' : ''}" data-bo="aut-onglet" data-arg="${k}">${l}</button>`).join('')}</div>
          <p class="bo-hint">Le réglage le plus précis l'emporte : produit › sous-famille › marque › rayon ; à niveau égal, le groupe le plus précis l'emporte sur « Tous les clients ». Les compteurs montrent les produits visibles / au catalogue.</p>
          <div class="aut-liste">${corps}</div>
          <p class="bo-hint">${admin.session && !apercuSansConnexion() ? '✔ Enregistré dans Supabase et appliqué par le serveur : un client ne reçoit pas les produits qui lui sont masqués.' : 'Mode démonstration : réglages gardés dans ce navigateur.'} Vérifiez avec <a href="#" data-bo="vue" data-arg="apercu">Aperçu client › Voir comme ce groupe</a>.</p>
        </div>
      </div>`;
  }
  /** Enregistre une règle (ou la retire avec 'auto'). */
  async function reglerAutorisation(type, valeur, etat) {
    const pt = bo.autPortee || '*';
    autorisations = autorisations.filter(a => !(a.portee === pt && a.type === type && a.valeur === valeur));
    if (etat !== 'auto') autorisations.push({ portee: pt, type, valeur, etat });
    chargerAutorisations(autorisations); rendreAdmin();
    if (admin.session && !apercuSansConnexion()) {
      const sb = await supabaseAdmin();
      const { error } = etat === 'auto'
        ? await sb.from('site_autorisations').delete().match({ portee: pt, type, valeur })
        : await sb.from('site_autorisations').upsert({ portee: pt, type, valeur, etat, par: admin.email, maj: new Date().toISOString() });
      if (error) { toast('Réglage non enregistré : ' + error.message); return; }
      publierAutorisations(true);
    } else { try { localStorage.setItem(CLE_AUTORISATIONS, JSON.stringify(autorisations)); } catch { /* ignoré */ } }
  }
  /** Calcule, pour chaque portée, les références masquées et les envoie au serveur (qui filtre le catalogue). */
  let minuteurAut = null, sigAutPubliee;
  function publierAutorisations(force) {
    if (!admin.session || apercuSansConnexion() || !data.produits?.length) return;
    clearTimeout(minuteurAut);
    minuteurAut = setTimeout(async () => {
      const sets = {};
      for (const pt of ['*', ...NOMS_GROUPES.keys()]) {
        const l = data.produits.filter(p => etatAut(p, pt === '*' ? null : pt).etat === 'masque').map(p => p.ref);
        sets[pt] = l; // toutes les portées, même vides (sinon le serveur retomberait sur la règle globale)
      }
      const brut = JSON.stringify(sets); let h = 0; for (let i = 0; i < brut.length; i++) h = (h * 31 + brut.charCodeAt(i)) | 0;
      const sig = brut.length + ':' + h;
      const sb = await supabaseAdmin();
      if (sigAutPubliee === undefined) { const { data: r } = await sb.from('site_reglages').select('valeur').eq('cle', 'autorisations_calcul').maybeSingle(); sigAutPubliee = r?.valeur?.sig || null; }
      if (!force && sig === sigAutPubliee) return;
      if (!autorisations.length && !sigAutPubliee) return; // rien à publier
      const { error } = await sb.rpc('admin_publier_autorisations', { p_sets: sets, p_sig: sig });
      if (error) { toast('Autorisations non appliquées par le serveur : ' + error.message); return; }
      sigAutPubliee = sig;
    }, force ? 800 : 3000);
  }

  /** Widget « Présenter à : tous / seulement ces catégories ou ces clients ». */
  function widgetVisibilite(v, cible) {
    v = v || {};
    const cats = pres.categoriesClients.length ? pres.categoriesClients : [];
    return `
      <fieldset class="bo-vis">
        <legend>Présenter à</legend>
        <label class="bo-radio"><input type="radio" name="vis-${cible}" data-boc="vis-mode" data-arg="${cible}" value="tous" ${v.restreint ? '' : 'checked'}> Tous les clients</label>
        <label class="bo-radio"><input type="radio" name="vis-${cible}" data-boc="vis-mode" data-arg="${cible}" value="restreint" ${v.restreint ? 'checked' : ''}> Seulement ces groupes, catégories ou clients</label>
        ${v.restreint ? `
        <p class="bo-sous">Groupes clients</p>
        ${casesGroupes(v.groupes, 'vis-grp', cible)}
        <p class="bo-sous">Catégories TCI</p>
        <div class="bo-cats">${cats.map(c => `<label class="bo-check"><input type="checkbox" data-boc="vis-cat" data-arg="${cible}" value="${esc(c)}" ${(v.categories || []).includes(c) ? 'checked' : ''}> ${esc(c)}</label>`).join('')}</div>
        <label class="bo-field">N° de clients (séparés par des virgules)
          <input type="text" data-boc="vis-clients" data-arg="${cible}" value="${esc((v.clients || []).join(', '))}" placeholder="ex. 410023, 410187">
        </label>
        ${!(v.groupes || []).length && !(v.categories || []).length && !(v.clients || []).length ? '<p class="bo-warn">Aucune catégorie ni aucun client : personne ne voit ce produit.</p>' : ''}` : ''}
      </fieldset>`;
  }

  /** Widget « Bloquer ces catégories / ces clients » (ils ne voient jamais le produit ou le groupe). */
  function widgetBlocage(b, cible) {
    b = b || {};
    const n = (b.groupes || []).length + (b.categories || []).length + (b.clients || []).length;
    return `
      <details class="bo-add bo-bloc" id="bo-bloc-${cible}" ${n || bo.ouverts.has('bo-bloc-' + cible) ? 'open' : ''}>
        <summary>Bloquer certains clients${n ? ` · ${n} blocage${n > 1 ? 's' : ''}` : ''}</summary>
        <p class="bo-hint">Ces catégories et ces clients ne verront jamais ${cible === 'g' ? 'les produits de ce groupe' : 'ce produit'}, même s'il est présenté à tous.</p>
        <p class="bo-sous">Groupes clients</p>
        ${casesGroupes(b.groupes, 'bl-grp', cible, true)}
        <p class="bo-sous">Catégories TCI</p>
        <div class="bo-cats">${pres.categoriesClients.map(c => `<label class="bo-check bo-check--rouge"><input type="checkbox" data-boc="bl-cat" data-arg="${cible}" value="${esc(c)}" ${(b.categories || []).includes(c) ? 'checked' : ''}> ${esc(c)}</label>`).join('')}</div>
        <label class="bo-field">N° de clients bloqués (séparés par des virgules)
          <input type="text" data-boc="bl-clients" data-arg="${cible}" value="${esc((b.clients || []).join(', '))}" placeholder="ex. 410023, 410187">
        </label>
      </details>`;
  }

  /** Grilles tarifaires de l'ERP (chargées à la demande, pour le contrôle des prix). */
  let grillesErp = null;
  function chargerGrilles() {
    if (grillesErp || !CONFIG.sourceGrilles) return;
    grillesErp = { categories: [], prix: {}, chargement: true };
    const fini = g => { grillesErp = g || { categories: [], prix: {}, absent: true }; if (location.hash.startsWith('#/admin')) rendreAdmin(); };
    // En ligne : grilles lues dans Supabase par la fonction admin_grilles (administrateur connecté) ;
    // aperçu : fichier data/grilles-erp.json (à ne pas mettre sur le site public).
    if (admin.session && !apercuSansConnexion()) {
      (async () => {
        const sb = await supabaseAdmin(), prix = {}, cats = new Set();
        for (let de = 0; ; de += 1000) {
          const { data: l, error } = await sb.rpc('admin_grilles').range(de, de + 999);
          if (error) throw error;
          l.forEach(x => { cats.add(x.categorie); (prix[x.reference] = prix[x.reference] || {})[x.categorie] = +x.pv_ht; });
          if (l.length < 1000) break;
        }
        return { categories: [...cats].sort(), prix };
      })().then(fini, () => fetch(CONFIG.sourceGrilles, { cache: 'no-cache' }).then(x => x.ok ? x.json() : null).catch(() => null).then(fini));
      return;
    }
    fetch(CONFIG.sourceGrilles, { cache: 'no-cache' }).then(x => x.ok ? x.json() : null).catch(() => null).then(fini);
  }
  /** Suivi quotidien des grilles : changements relevés chaque matin par surveiller_grilles() (Supabase). */
  function chargerSuiviGrilles(force) {
    if (admin.suiviGrilles && !force) return;
    if (!admin.session || apercuSansConnexion()) { admin.suiviGrilles = { apercu: true }; return; }
    admin.suiviGrilles = { chargement: true };
    (async () => {
      const sb = await supabaseAdmin();
      const { data: d, error } = await sb.rpc('admin_suivi_grilles', { p_jours: 30 });
      if (error) throw error;
      return d || {};
    })().then(d => { admin.suiviGrilles = d; }, e => { admin.suiviGrilles = { erreur: e.message || String(e) }; })
      .then(() => { if (location.hash.startsWith('#/admin')) rendreAdmin(); });
  }
  function vueSuiviGrilles() {
    const s = admin.suiviGrilles || { chargement: true };
    const tete = `<div style="display:flex;justify-content:space-between;align-items:center;gap:12px;flex-wrap:wrap"><h2 class="bo-h2" style="margin:0">Grilles tarifaires : suivi quotidien</h2>
      <div><button type="button" class="btn btn--sm btn--black" data-bo="grilles-suivi-maj">Actualiser</button></div></div>
      <p class="bo-hint">L'ERP met à jour les grilles chaque matin (vers 6 h 20). À 7 h 13, le site compare avec la veille et relève ici chaque prix modifié, ajouté ou retiré. Les clients voient toujours le prix du jour.</p>`;
    if (s.apercu) return `<div class="panel bo-suivi">${tete}<p class="bo-hint">Disponible une fois connecté en administrateur.</p></div>`;
    if (s.chargement) return `<div class="panel bo-suivi">${tete}<p class="bo-hint">Chargement…</p></div>`;
    if (s.erreur) return `<div class="panel bo-suivi">${tete}<p class="bo-ko">Lecture impossible : ${esc(s.erreur)}</p></div>`;
    const date = v => v ? new Date(v).toLocaleString('fr-FR', { dateStyle: 'short', timeStyle: 'short', timeZone: 'Europe/Paris' }) : '—';
    const vieux = !s.derniere_synchro || (Date.now() - new Date(s.derniere_synchro)) > 36 * 3600e3;
    const ch = s.changements || [];
    const types = { hausse: '▲ Hausse', baisse: '▼ Baisse', nouveau: '＋ Nouveau', retire: '✕ Retiré' };
    const compte = t => ch.filter(x => x.type === t).length;
    const filtre = admin.suiviFiltre || 'tous';
    const vus = ch.filter(x => filtre === 'tous' || (filtre === 'masque' ? x.prix_saisi != null : x.type === filtre));
    const masques = ch.filter(x => x.prix_saisi != null).length;
    const n = v => v != null ? prix(+v) : '—';
    return `<div class="panel bo-suivi">${tete}
      <p>${vieux ? '<strong class="bo-ko">⚠ Grilles ERP non mises à jour depuis plus de 36 h</strong>' : '✅ Grilles ERP à jour'} · dernière synchro ERP : <strong>${date(s.derniere_synchro)}</strong> · dernier contrôle : <strong>${date(s.dernier_controle)}</strong></p>
      ${masques ? `<p class="bo-bas">⚠ ${masques} changement${masques > 1 ? 's' : ''} sans effet pour les clients : un prix colis saisi dans l'admin passe avant la grille. À vérifier.</p>` : ''}
      <div class="chips">${[['tous', `Tous (${ch.length})`], ...Object.keys(types).map(t => [t, `${types[t]} (${compte(t)})`]), ['masque', `Prix saisi (${masques})`]]
        .map(([k, l]) => `<button type="button" class="chip" data-bo="grilles-suivi-filtre" data-arg="${k}" aria-pressed="${k === filtre}">${l}</button>`).join('')}</div>
      ${!ch.length ? '<p class="bo-hint">Aucun changement sur les 30 derniers jours (le premier relevé a lieu demain matin).</p>' : `
      <div class="table-wrap"><table class="table">
        <thead><tr><th>Jour</th><th>Groupe</th><th>Produit</th><th>Changement</th><th>Ancien</th><th>Nouveau</th><th>Prix saisi</th></tr></thead>
        <tbody>${vus.slice(0, 300).map(x => `<tr>
          <td>${esc(new Date(x.jour).toLocaleDateString('fr-FR'))}</td>
          <td>${esc(x.categorie)}</td>
          <td><strong>${esc(x.designation || '')}</strong><br><small>${esc(x.reference)}</small></td>
          <td class="${x.type === 'hausse' ? 'bo-ko' : x.type === 'baisse' ? 'bo-ok' : ''}">${types[x.type] || esc(x.type)}${x.ancien && x.nouveau ? ` <small>${((x.nouveau / x.ancien - 1) * 100).toFixed(1).replace('.', ',')} %</small>` : ''}</td>
          <td>${n(x.ancien)}</td><td>${n(x.nouveau)}</td>
          <td>${x.prix_saisi != null ? `<span class="bo-bas">${n(x.prix_saisi)}</span>` : ''}</td>
        </tr>`).join('')}</tbody>
      </table></div>${vus.length > 300 ? `<p class="bo-hint">300 premiers affichés sur ${vus.length}.</p>` : ''}`}
    </div>`;
  }
  const categoriesTarifaires = () => [...new Set([...(grillesErp?.categories || []), ...pres.categoriesClients])].sort();
  /** Prix HT d'un produit pour une catégorie : forcé dans le back-office, sinon grille ERP. */
  /** Prix saisis dans l'admin (Supabase site_prix) : pres.prixSaisis[groupe | '*'][réf] = { colis, palette }. */
  const saisi = (cat, ref) => pres.prixSaisis?.[cat]?.[ref] || {};
  async function chargerPrixSaisis(sb) {
    const lignes = []; for (let de = 0; ; de += 1000) {
      const { data: r } = await sb.from('site_prix').select('categorie,reference,prix_colis,prix_palette').range(de, de + 999);
      if (!r) return; lignes.push(...r); if (r.length < 1000) break;
    }
    pres.prixSaisis = {};
    lignes.forEach(x => { (pres.prixSaisis[x.categorie] = pres.prixSaisis[x.categorie] || {})[x.reference] = { colis: x.prix_colis == null ? null : +x.prix_colis, palette: x.prix_palette == null ? null : +x.prix_palette }; });
    if (bo.vue === 'produits' || bo.vue === 'prix') rendreAdmin();
  }
  async function sauverPrixSaisi(cat, ref) {
    const v = saisi(cat, ref);
    if (!admin.session) return toast('Aperçu : prix gardé dans ce navigateur (connectez-vous pour l\'appliquer aux clients)');
    const sb = await supabaseAdmin();
    const { error } = v.colis == null && v.palette == null
      ? await sb.from('site_prix').delete().eq('categorie', cat).eq('reference', ref)
      : await sb.from('site_prix').upsert({ categorie: cat, reference: ref, prix_colis: v.colis ?? null, prix_palette: v.palette ?? null, maj: new Date().toISOString(), par: admin.email || null });
    toast(error ? 'Prix non enregistré : ' + error.message : `Prix ${cat === '*' ? 'tous groupes' : cat} enregistré · appliqué aux clients à leur prochaine connexion`);
  }
  /** Prix palette d'une grille : saisi (groupe, puis tous groupes), sinon prix colis − remise par défaut. */
  function palGrille(p, cat) {
    const v = saisi(cat, p.ref).palette ?? saisi('*', p.ref).palette;
    if (v != null) return { prix: v, saisi: true };
    const c = prixGrille(p, cat).prix;
    return { prix: c == null ? null : Math.round(Math.round(c * 100) * coefPal()) / 100, saisi: false };
  }
  function prixGrille(p, cat) {
    const s1 = saisi(cat, p.ref).colis ?? saisi('*', p.ref).colis;
    if (s1 != null) return { prix: s1, force: true };
    const force = reglage(p.ref).prix?.[cat];
    if (force != null) return { prix: force, force: true };
    const erp = grillesErp?.prix?.[p.ref]?.[cat];
    return { prix: erp ?? (cat === 'MAA26' ? p._erp?.prixUnitaire ?? null : null), force: false };
  }
  const margeSur = (p, prixHT) => p.pvc == null || prixHT == null ? null : ((p.pvc / (1 + CONFIG.tva) - prixHT) / (p.pvc / (1 + CONFIG.tva))) * 100;
  const fmtPct = m => m == null ? '—' : `${m.toLocaleString('fr-FR', { maximumFractionDigits: 1 })} %`;

  /** Photo choisie sur l'appareil → image réduite (1200 px, WebP) en data URL. */
  function fichierEnImage(fichier, cote = 1200) {
    return new Promise((ok, ko) => {
      const url = URL.createObjectURL(fichier);
      const img = new Image();
      img.onload = () => {
        const k = Math.min(1, cote / Math.max(img.width, img.height));
        const c = document.createElement('canvas');
        c.width = Math.round(img.width * k); c.height = Math.round(img.height * k);
        const g = c.getContext('2d'); g.fillStyle = '#fff'; g.fillRect(0, 0, c.width, c.height); g.drawImage(img, 0, 0, c.width, c.height);
        URL.revokeObjectURL(url);
        ok(c.toDataURL('image/webp', 0.82));
      };
      img.onerror = () => { URL.revokeObjectURL(url); ko(new Error('image illisible')); };
      img.src = url;
    });
  }

  function resultatsRecherche(q, action, libelle) {
    const n = normaliser(q);
    if (n.length < 2) return '<p class="bo-hint">Tapez au moins 2 caractères (désignation, référence ou EAN).</p>';
    const res = data.produits.filter(p => normaliser([p.designation, p.ref, p.ean, p.marque].join(' ')).includes(n)).slice(0, 12);
    return res.length ? res.map(p => ligneProduitAdmin(p, `<button type="button" class="btn btn--sm btn--black" data-bo="${action}" data-arg="${esc(p.ref)}">${libelle}</button>`)).join('')
      : '<p class="bo-hint">Aucun produit trouvé.</p>';
  }

  /** Références du panier (colis, palettes, camions, conteneurs FOB). */
  const refsPanier = () => [...new Set([...[...panier.keys()].map(k => k.split('|')[0]), ...[...fob.conteneurs.values()].flatMap(c => [...c.lignes.keys()])])];

  /* ---------- Admin : listing clients (Supabase, fonctions admin_*) ---------- */
  const eur0 = n => n == null ? '—' : new Intl.NumberFormat('fr-FR', { style: 'currency', currency: 'EUR', maximumFractionDigits: 0 }).format(n);
  function chargerClients(force = false) {
    if (!force && (admin.clients || admin.clientsChargement)) return;
    admin.clientsChargement = true;
    supabaseAdmin().then(sb => sb.rpc('admin_clients')).then(({ data: lignes, error }) => {
      admin.clients = error ? null : lignes || [];
      admin.clientsErreur = error ? (error.message || 'erreur') : null;
    }).catch(e => { admin.clientsErreur = e.message; }).finally(() => { admin.clientsChargement = false; if (bo.vue === 'clients') rendreAdmin(); });
  }
  function clientsFiltres() {
    const q = normaliser(bo.cq || ''), cat = bo.ccat || '';
    const arch = bo.carch || 'actifs';
    let l = (admin.clients || []).filter(c => (arch === 'tous' || (arch === 'archives') === !!c.archive) && (!cat || c.categorie === cat) && (!q || normaliser([c.num_client, c.societe, c.ville, c.email, c.identifiant, c.commercial].join(' ')).includes(q)));
    if (bo.cgrp === 'aclasser') l = l.filter(c => !GROUPES_COMPLETS.includes(c.groupe) && c.groupe);
    else if (bo.cgrp === 'aucun') l = l.filter(c => !c.groupe);
    else if (bo.cgrp) l = l.filter(c => dansGroupe(c.groupe, bo.cgrp));
    if (bo.cact === 'actifs') l = l.filter(c => +c.ca_12_mois > 0);
    if (bo.cact === 'connectes') l = l.filter(c => c.derniere_connexion);
    if (bo.cact === 'sansmail') l = l.filter(c => !c.email);
    return l;
  }
  function vueClients() {
    if (apercuSansConnexion() || !admin.session) return `
      <div class="panel adm-info">
        <span class="adm-info__ico" aria-hidden="true">🔐</span>
        <h2 class="bo-h2">Listing clients</h2>
        <p>Les clients (6 602), leur groupe, code, identifiant, e-mail, dernière connexion, chiffre d'affaires sur 12 mois, objectif et référencement
        viennent directement de votre base Supabase. Ils ne s'affichent qu'après la <strong>connexion Google d'un administrateur</strong>,
        jamais dans un fichier du site.</p>
        <p class="bo-hint">Dans cet aperçu, pas de connexion possible : la liste s'affichera sur le site en ligne.</p>
      </div>`;
    chargerClients();
    if (admin.clientsChargement && !admin.clients) return '<div class="panel"><p class="bo-hint">Chargement des clients…</p></div>';
    if (admin.clientsErreur) return `<div class="panel"><p class="bo-warn">Listing indisponible : ${esc(admin.clientsErreur)}. Le script supabase/admin.sql est-il installé ?</p></div>`;
    const l = clientsFiltres();
    const cats = [...new Set((admin.clients || []).map(c => c.categorie).filter(Boolean))].sort();
    const caTot = l.reduce((t, c) => t + (+c.ca_12_mois || 0), 0);
    return `
      <div class="bo-dash bo-dash--3">
        <div class="bo-tuile bo-tuile--noir"><span class="bo-tuile__ico">🧑‍💼</span><strong>${l.length.toLocaleString('fr-FR')}</strong><span>clients</span></div>
        <div class="bo-tuile bo-tuile--jaune"><span class="bo-tuile__ico">💶</span><strong>${eur0(caTot)}</strong><span>CA 12 mois</span></div>
        <button type="button" class="bo-tuile" data-bo="c-arch" data-arg="${(bo.carch || 'actifs') === 'archives' ? 'actifs' : 'archives'}"><span class="bo-tuile__ico">🗄️</span><strong>${(admin.clients || []).filter(c => c.archive).length.toLocaleString('fr-FR')}</strong><span>${(bo.carch || 'actifs') === 'archives' ? 'archivés · voir les actifs' : 'archivés (sans commande depuis 36 mois)'}</span></button>
      </div>
      ${tableauGroupes()}
      <div class="adm-filtres">
        <input type="search" data-boc="c-q" value="${esc(bo.cq || '')}" placeholder="Nom, code, ville, e-mail…">
        <select data-boc="c-grpf"><option value="">Tous les groupes clients</option><option value="aclasser" ${bo.cgrp === 'aclasser' ? 'selected' : ''}>⚠ Groupe à compléter</option><option value="aucun" ${bo.cgrp === 'aucun' ? 'selected' : ''}>Sans groupe</option>${[...NOMS_GROUPES.keys()].map(c => `<option value="${c}" ${c === bo.cgrp ? 'selected' : ''}>${esc(libelleGroupe(c))}</option>`).join('')}</select>
        <select data-boc="c-cat"><option value="">Toutes les catégories TCI</option>${cats.map(c => `<option ${c === bo.ccat ? 'selected' : ''}>${esc(c)}</option>`).join('')}</select>
        <select data-boc="c-archsel">${[['actifs', 'Clients actifs'], ['archives', 'Archivés'], ['tous', 'Actifs + archivés']].map(([k, t]) => `<option value="${k}" ${k === (bo.carch || 'actifs') ? 'selected' : ''}>${t}</option>`).join('')}</select>
        <select data-boc="c-act">${[['', 'Tous'], ['actifs', 'Avec CA'], ['connectes', 'Déjà connectés'], ['sansmail', 'Sans e-mail']].map(([k, t]) => `<option value="${k}" ${k === (bo.cact || '') ? 'selected' : ''}>${t}</option>`).join('')}</select>
        <select data-boc="c-grp-masse" class="adm-masse" title="Classer d'un coup tous les clients affichés">${optionsGroupes('', `Classer les ${l.length.toLocaleString('fr-FR')} clients affichés dans…`)}<option value="-">↺ Revenir au groupe TCI</option></select>
        <button type="button" class="btn btn--sm btn--black" data-bo="c-export">⬇ Exporter la liste</button>
        <button type="button" class="btn btn--sm btn--red" data-bo="c-emails">📣 E-mails pour une campagne</button>
      </div>
      <div class="table-wrap"><table class="table adm-clients">
        <thead><tr><th>Client</th><th>Groupe client · catégorie TCI</th><th>Identifiant / e-mail</th><th>Dernière connexion</th><th>CA 12 mois · dernière commande</th><th>Objectif annuel</th><th></th></tr></thead>
        <tbody>${l.slice(0, 150).map(c => {
          const obj = +c.objectif_annuel || 0, pct = obj ? Math.min(100, Math.round((+c.ca_12_mois || 0) / obj * 100)) : null;
          return `<tr>
            <td><strong>${esc(c.societe || '')}</strong><small>${esc(c.num_client)}${c.ville ? ' · ' + esc(c.ville) : ''}${c.commercial ? ' · ' + esc(c.commercial) : ''}${c.bloque ? ' · <b class="bo-ko">bloqué</b>' : ''}</small></td>
            <td class="adm-grp-td"><select class="adm-in ${GROUPES_COMPLETS.includes(c.groupe) ? '' : 'adm-in--alerte'}" data-boc="c-grp" data-arg="${esc(c.num_client)}">${optionsGroupes(GROUPES_COMPLETS.includes(c.groupe) ? c.groupe : '', c.groupe ? 'À compléter · ' + libelleGroupe(c.groupe) : '— À classer —')}${c.groupe_manuel ? '<option value="">↺ Revenir au groupe TCI</option>' : ''}</select><span class="tag">${esc(c.categorie || '—')}</span></td>
            <td><input type="text" class="adm-in" data-boc="c-ident" data-arg="${esc(c.num_client)}" value="${esc(c.identifiant || '')}" placeholder="identifiant"><input type="email" class="adm-in" data-boc="c-mail" data-arg="${esc(c.num_client)}" value="${esc(c.email || '')}" placeholder="e-mail"></td>
            <td>${c.derniere_connexion ? new Date(c.derniere_connexion).toLocaleDateString('fr-FR') : '<span class="bo-na">jamais</span>'}</td>
            <td><strong>${eur0(+c.ca_12_mois)}</strong><small>${c.nb_commandes} cde${c.nb_commandes > 1 ? 's' : ''} sur 12 mois · ${c.derniere_commande ? 'dernière le ' + new Date(c.derniere_commande).toLocaleDateString('fr-FR') : 'jamais commandé'}${c.nb_commandes_total ? ` · ${c.nb_commandes_total} au total` : ''}</small>${c.archive ? `<span class="tag tag--off">Archivé${c.archive_force === 'archive' ? ' (manuel)' : ''}</span>` : c.archive_force === 'actif' ? '<span class="tag tag--ok">Gardé actif</span>' : ''}</td>
            <td><input type="number" class="adm-in adm-in--num" data-boc="c-obj" data-arg="${esc(c.num_client)}" value="${c.objectif_annuel ?? ''}" placeholder="€">${pct != null ? `<span class="adm-jauge"><i style="width:${pct}%"></i></span><small>${pct} %</small>` : ''}</td>
            <td class="adm-act"><button type="button" class="btn btn--sm btn--black" data-bo="c-ref" data-arg="${esc(c.num_client)}">⬇ Référencement</button><button type="button" class="bo-link" data-bo="c-apercu" data-arg="${esc(c.num_client)}">voir son site</button>
              <button type="button" class="bo-link" data-bo="c-archiver" data-arg="${esc(c.num_client)}:${c.archive ? 'actif' : 'archive'}">${c.archive ? 'réactiver' : 'archiver'}</button>${c.archive_force ? `<button type="button" class="bo-link" data-bo="c-archiver" data-arg="${esc(c.num_client)}:auto">règle 36 mois</button>` : ''}</td>
          </tr>`; }).join('')}</tbody>
      </table></div>
      ${l.length > 150 ? `<p class="bo-hint">150 premiers affichés sur ${l.length.toLocaleString('fr-FR')} : affinez la recherche, ou exportez la liste complète.</p>` : ''}`;
  }
  /** Classe des clients dans un groupe du site ('' = revenir au groupe déduit de TCI). */
  async function classerClients(nums, groupe) {
    if (!nums.length) return;
    const { error } = await (await supabaseAdmin()).rpc('admin_groupe_clients', { p_nums: nums, p_groupe: groupe || null });
    if (error) return toast('Classement impossible : ' + error.message);
    toast(nums.length > 1 ? `${nums.length} clients classés` : 'Groupe enregistré');
    chargerClients(true);
  }
  /** Options du menu des groupes (groupes complets, regroupés). */
  const optionsGroupes = (val, vide = '— À classer —') => `<option value="">${vide}</option>` + ARBRE_GROUPES.map(g => g.enfants
    ? `<optgroup label="${esc(g.nom)}">${GROUPES_COMPLETS.filter(c => c.startsWith(g.code + '.')).map(c => `<option value="${c}" ${c === val ? 'selected' : ''}>${esc(NOMS_GROUPES.get(c).slice(1).join(' · '))}</option>`).join('')}</optgroup>`
    : `<option value="${g.code}" ${g.code === val ? 'selected' : ''}>${esc(g.nom)}</option>`).join('');
  /** Tableau de bord des groupes : nombre de clients par groupe (cliquable pour filtrer). */
  function tableauGroupes() {
    const tous = (admin.clients || []).filter(c => !c.archive);
    const n = code => tous.filter(c => dansGroupe(c.groupe, code)).length;
    const nAclasser = tous.filter(c => c.groupe && !GROUPES_COMPLETS.includes(c.groupe)).length;
    const bouton = (code, nom, cls = '') => `<button type="button" class="adm-grp ${cls} ${bo.cgrp === code ? 'is-on' : ''}" data-bo="c-grpf" data-arg="${code}"><span>${esc(nom)}</span><b>${n(code).toLocaleString('fr-FR')}</b></button>`;
    const col = g => `<div class="adm-grp-col"><div class="adm-grp-tete">${bouton(g.code, g.nom, 'adm-grp--tete')}</div>${(g.enfants || []).map(e => `
      <div class="adm-grp-bloc">${bouton(e.code, e.nom, 'adm-grp--n1')}${(e.enfants || []).map(f => f.enfants
        ? `<div class="adm-grp-sous">${bouton(f.code, f.nom, 'adm-grp--n2')}<div class="adm-grp-fmt">${f.enfants.map(x => bouton(x.code, x.nom, 'adm-grp--n3')).join('')}</div></div>`
        : bouton(f.code, f.nom, 'adm-grp--n3')).join('')}</div>`).join('')}</div>`;
    return `<div class="panel adm-groupes">
      <div class="adm-groupes__tete"><h2 class="bo-h2">Groupes clients</h2>
        <p class="bo-hint">Pour classer les clients et choisir quels produits ou groupes de produits ils voient (Catalogue › Produits ou Groupes › « Présenter à »). Les prix restent ceux de la catégorie TCI.
        Sans classement manuel, le groupe vient de la catégorie TCI (1MGSA → GSA, 2CGSA → GSA Centrale, 5MDST / 6CDST → Discount, 4BOOM → Booom) : à compléter.</p>
        <div class="adm-grp-ligne">${bo.cgrp ? '<button type="button" class="adm-grp" data-bo="c-grpf" data-arg="">✕ Tous les clients</button>' : ''}<button type="button" class="adm-grp adm-grp--alerte ${bo.cgrp === 'aclasser' ? 'is-on' : ''}" data-bo="c-grpf" data-arg="aclasser"><span>⚠ Groupe à compléter</span><b>${nAclasser.toLocaleString('fr-FR')}</b></button></div>
      </div>
      <div class="adm-grp-grille">${ARBRE_GROUPES.map(col).join('')}</div>
    </div>`;
  }

  async function majCompteClient(num, champ, valeur) {
    const c = (admin.clients || []).find(x => x.num_client === num); if (!c) return;
    c[champ] = valeur;
    try {
      const { error } = await (await supabaseAdmin()).rpc('admin_maj_compte', { p_num_client: num, p_objectif: c.objectif_annuel === '' || c.objectif_annuel == null ? null : +c.objectif_annuel, p_identifiant: c.identifiant || '', p_email: c.email || '' });
      toast(error ? 'Enregistrement impossible' : 'Client mis à jour');
    } catch { toast('Enregistrement impossible'); }
  }
  function exporterClients(emailsSeulement = false) {
    const l = clientsFiltres();
    if (emailsSeulement) {
      const avec = l.filter(c => c.email);
      return exporterExcel(`campagne-clients-${dateFichier()}.xlsx`, [{ nom: 'Destinataires', titre: 'Campagne clients', lignes: [['E-mail', 'Société', 'Code client', 'Groupe client', 'Catégorie TCI', 'Commercial', 'Accepte les notifications'], ...avec.map(c => [c.email, c.societe, c.num_client, c.groupe ? libelleGroupe(c.groupe) : '', c.categorie, c.commercial || '', c.push_accepte ? 'oui' : 'non'])], largeurs: [32, 32, 12, 30, 10, 16, 12] }]);
    }
    exporterExcel(`clients-jonas-${dateFichier()}.xlsx`, [{ nom: 'Clients', titre: 'Listing clients', lignes: [['Code client', 'Société', 'Groupe client', 'Catégorie TCI', 'Ville', 'Commercial', 'Identifiant', 'E-mail', 'Dernière connexion', 'CA 12 mois (€ HT)', 'Nb commandes', 'Dernière commande', 'Objectif annuel (€)', 'Atteinte (%)', 'Bloqué', 'Archivé'],
      ...l.map(c => [c.num_client, c.societe, c.groupe ? libelleGroupe(c.groupe) : '', c.categorie, c.ville || '', c.commercial || '', c.identifiant || '', c.email || '', c.derniere_connexion ? new Date(c.derniere_connexion).toLocaleDateString('fr-FR') : '',
        +c.ca_12_mois || 0, +c.nb_commandes || 0, c.derniere_commande || '', c.objectif_annuel ?? '', c.objectif_annuel ? Math.round((+c.ca_12_mois || 0) / c.objectif_annuel * 100) : '', c.bloque ? 'oui' : '', c.archive ? 'oui' : ''])], largeurs: [12, 32, 30, 10, 18, 16, 14, 30, 12, 12, 9, 12, 12, 9, 7, 8] }]);
  }
  async function exporterReferencement(num) {
    const c = (admin.clients || []).find(x => x.num_client === num);
    toast('Préparation du référencement…');
    chargerGrilles();
    try {
      const { data: refs, error } = await (await supabaseAdmin()).rpc('admin_referencement', { p_num_client: num });
      if (error) throw error;
      await new Promise(ok => { const t = setInterval(() => { if (!grillesErp?.chargement) { clearInterval(t); ok(); } }, 100); });
      const lignes = [['Référence', 'EAN', 'Désignation', 'Rayon', 'Pièces / colis', `Prix ${c?.categorie || ''} HT / pce (€)`, 'PVC TTC (€)', 'Stock dispo', 'Arrivage', 'Qté achetée 12 mois', 'CA 12 mois (€ HT)', 'Nb commandes', 'Dernière commande']];
      (refs || []).forEach(x => {
        const p = produitsParRef.get(x.reference);
        const px = p && c?.categorie ? prixGrille(p, c.categorie).prix : p?.prixUnitaire;
        lignes.push([x.reference, p?.ean || '', p?.designation || x.description || '', p ? data.rayons.find(y => y.id === p.rayon)?.nom || '' : '', p?.piecesColis ?? '', arrondi(px), arrondi(p?.pvc), p?.stockDispo ?? '',
          p?.arrivage ? (arrivageDate(p.arrivage) ? fmtDateArr(p.arrivage.date) : 'à confirmer') : '', +x.quantite || 0, +x.ca || 0, +x.nb_commandes || 0, x.derniere_commande || '']);
      });
      exporterExcel(`Referencement_${num}_-_${dateFichier()}.xlsx`, [{ nom: 'Référencement', titre: `Référencement ${c?.societe || num}`, contact: true,
        photos: (refs || []).map(x => produitsParRef.has(x.reference) ? photoPrincipale(produitsParRef.get(x.reference)) : null),
        sousTitre: `Client ${num}${c?.categorie ? ' · groupe ' + c.categorie : ''}  ·  Achats des 12 derniers mois  ·  Prix HT de sa grille`, lignes, largeurs: [14, 16, 44, 12, 9, 12, 10, 10, 12, 11, 12, 9, 12] }]);
    } catch (e) { toast('Référencement indisponible : ' + (e.message || 'erreur')); }
  }

  /** Caisses connectées par clé API : validation par Jonas, état de la récupération nocturne. */
  const STATUTS_CAISSE = { a_valider: ['À valider', 'warn'], active: ['Active', 'ok'], connecteur_a_faire: ['Connecteur à développer', 'lock'], erreur: ['Erreur', 'off'], suspendue: ['Suspendue', 'off'] };
  /* ---------- État des connecteurs (Léa + tâches du site) ---------- */
  const CONNECTEURS = {
    stock: ['📦', 'Stock', 12], commandes: ['🧾', 'Commandes', 12], lignes_cde: ['🧾', 'Lignes de commande', 12], livraisons: ['🚚', 'Livraisons', 26],
    arrivages: ['🚢', 'Arrivages', 26], tarifs_prix: ['💶', 'Prix (grilles)', 26], tarifs_pvttc: ['🏷️', 'PVC conseillés', 26], tarifs_clients: ['🧑‍💼', 'Clients', 26]
  };
  function panneauConnecteurs() {
    if (apercuSansConnexion() || !admin.session) return `
      <div class="panel bo-connecteurs"><h2 class="bo-h2">Connecteurs</h2><p class="bo-hint">Stock (≈ 5 fois par jour), commandes (toutes les 30 min en journée), prix (chaque matin), arrivages (chaque jour), photos : leur dernière mise à jour s'affiche ici une fois connecté avec Google sur le site en ligne. Le site les relit à chaque ouverture et toutes les heures.</p></div>`;
    if (!admin.connecteurs && !admin.cxChargement) {
      admin.cxChargement = true;
      supabaseAdmin().then(sb => sb.rpc('admin_etat_connecteurs')).then(({ data: d, error }) => { admin.connecteurs = error ? { erreur: error.message } : d; })
        .finally(() => { admin.cxChargement = false; if (bo.vue === 'accueil') rendreAdmin(); });
      return '<div class="panel bo-connecteurs"><p class="bo-hint">Connecteurs : chargement…</p></div>';
    }
    const d = admin.connecteurs || {};
    const heures = t => t ? (Date.now() - new Date(t)) / 36e5 : Infinity;
    const quand = t => t ? new Date(t).toLocaleString('fr-FR', { timeZone: 'Europe/Paris', weekday: 'short', day: '2-digit', month: '2-digit', hour: '2-digit', minute: '2-digit' }) : 'jamais';
    const etat = (h, limite) => h <= limite ? 'ok' : h <= limite * 2 ? 'retard' : 'ko';
    const lignes = (d.lea || []).map(c => { const [ico, nom, lim] = CONNECTEURS[c.kind] || ['🔄', c.kind, 26]; return { ico, nom, quand: quand(c.derniere), detail: `${c.sur_24h} passage${c.sur_24h > 1 ? 's' : ''} sur 24 h`, etat: etat(heures(c.derniere), lim) }; });
    lignes.push({ ico: '🖼️', nom: 'Photos (Drive → Supabase)', quand: quand(d.photos), detail: 'au fil des dépôts', etat: etat(heures(d.photos), 24 * 7) });
    const NOMS_TACHES = { 'recuperer-caisses': 'Ventes des caisses connectées', 'archiver-clients-inactifs': 'Archivage clients 36 mois', 'traduire-produits': 'Traduction des nouveaux produits (OpenAI)' };
    (d.taches || []).forEach(t => lignes.push({ ico: t.jobname === 'traduire-produits' ? '🌍' : '⏰', nom: NOMS_TACHES[t.jobname] || t.jobname, quand: quand(t.derniere), detail: t.jobname === 'traduire-produits' && d.traductions ? `chaque nuit · ${d.traductions.nb.toLocaleString('fr-FR')} traductions` : 'chaque nuit', etat: !t.derniere ? 'retard' : t.status === 'succeeded' ? etat(heures(t.derniere), 26) : 'ko' }));
    return `
      <div class="panel bo-connecteurs">
        <h2 class="bo-h2">Connecteurs <button type="button" class="btn btn--sm btn--outline" data-bo="cx-maj">↻</button></h2>
        ${d.erreur ? `<p class="bo-warn">${esc(d.erreur)}</p>` : ''}
        <ul>${lignes.map(l => `<li class="cx cx--${l.etat}"><span aria-hidden="true">${l.ico}</span><strong>${esc(l.nom)}</strong><small>${esc(l.quand)} · ${esc(l.detail)}</small><b>${l.etat === 'ok' ? 'À jour' : l.etat === 'retard' ? 'En retard' : 'À vérifier'}</b></li>`).join('')}</ul>
        <p class="bo-hint">Le site relit stock, photos, prix, commandes et arrivages à chaque ouverture puis toutes les heures ; le catalogue fusionne la dernière publication avec les articles de Léa.</p>
      </div>`;
  }

  /* ---------- Rendez-vous showroom ---------- */
  function vueRendezVous() {
    if (apercuSansConnexion() || !admin.session) return `
      <div class="panel adm-info"><span class="adm-info__ico">🏬</span><h2 class="bo-h2">Rendez-vous showroom</h2>
      <p>Les demandes de rendez-vous faites depuis le site (visiteurs et clients) apparaissent ici : vous les confirmez ou les annulez.</p>
      <p class="bo-hint">Visible après la connexion Google d'un administrateur, sur le site en ligne.</p></div>`;
    if (!admin.rdv && !admin.rdvChargement) {
      admin.rdvChargement = true;
      supabaseAdmin().then(sb => sb.from('site_rendez_vous').select('*').order('jour', { ascending: true }).limit(500))
        .then(({ data: l, error }) => { admin.rdv = error ? [] : l || []; admin.rdvErreur = error?.message; })
        .finally(() => { admin.rdvChargement = false; if (bo.vue === 'rendezvous') rendreAdmin(); });
      return '<div class="panel"><p class="bo-hint">Chargement…</p></div>';
    }
    const aujourd = new Date().toISOString().slice(0, 10);
    const l = (admin.rdv || []).filter(r => r.jour >= aujourd || r.statut === 'demande');
    return `
      ${admin.rdvErreur ? `<p class="bo-warn">${esc(admin.rdvErreur)}</p>` : ''}
      <div class="bo-dash">
        <div class="bo-tuile bo-tuile--rouge"><span class="bo-tuile__ico">🏬</span><strong>${l.filter(r => r.statut === 'demande').length}</strong><span>à confirmer</span></div>
        <div class="bo-tuile bo-tuile--noir"><span class="bo-tuile__ico">✅</span><strong>${l.filter(r => r.statut === 'confirme').length}</strong><span>confirmés à venir</span></div>
      </div>
      <div class="table-wrap"><table class="table bo-prix">
        <thead><tr><th>Date</th><th>Société</th><th>Contact</th><th>Personnes</th><th>Message</th><th>Statut</th><th></th></tr></thead>
        <tbody>${l.map(r => `<tr>
          <td><strong>${new Date(r.jour + 'T12:00:00').toLocaleDateString('fr-FR', { weekday: 'short', day: '2-digit', month: '2-digit' })}</strong><br><small>${r.creneau === 'matin' ? 'Matin' : 'Après-midi'}</small></td>
          <td><strong>${esc(r.societe)}</strong>${r.num_client ? `<br><small>client ${esc(r.num_client)}</small>` : '<br><small>prospect</small>'}</td>
          <td>${esc(r.contact)}<br><small><a href="mailto:${esc(r.email)}">${esc(r.email)}</a>${r.telephone ? ' · ' + esc(r.telephone) : ''}</small></td>
          <td>${r.personnes ?? '—'}</td><td><small>${esc(r.message || '')}</small></td>
          <td>${{ demande: 'À confirmer', confirme: 'Confirmé', annule: 'Annulé' }[r.statut] || esc(r.statut)}</td>
          <td>${r.statut !== 'confirme' ? `<button type="button" class="btn btn--sm btn--red" data-bo="rdv-statut" data-arg="${r.id}:confirme">Confirmer</button>` : ''}
              ${r.statut !== 'annule' ? `<button type="button" class="btn btn--sm btn--outline" data-bo="rdv-statut" data-arg="${r.id}:annule">Annuler</button>` : ''}</td>
        </tr>`).join('') || '<tr><td colspan="7">Aucun rendez-vous à venir.</td></tr>'}</tbody>
      </table></div>`;
  }

  const STATUTS_ADH = { nouvelle: 'Nouvelle', en_cours: 'En cours', acceptee: 'Acceptée', refusee: 'Refusée' };
  function vueAdhesions() {
    if (apercuSansConnexion() || !admin.session) return `
      <div class="panel adm-info"><span class="adm-info__ico">✋</span><h2 class="bo-h2">Demandes d'adhésion</h2>
      <p>Les professionnels qui demandent l'ouverture d'un compte depuis le site apparaissent ici. En acceptant, vous indiquez leur n° client : leur e-mail est enregistré et ils peuvent se connecter.</p>
      <p class="bo-hint">Visible après la connexion Google d'un administrateur, sur le site en ligne.</p></div>`;
    if (!admin.adhesions && !admin.adhChargement) {
      admin.adhChargement = true;
      supabaseAdmin().then(sb => sb.from('site_demandes_adhesion').select('*').order('cree_le', { ascending: false }).limit(500))
        .then(({ data: l, error }) => { admin.adhesions = error ? [] : l || []; admin.adhErreur = error?.message; })
        .finally(() => { admin.adhChargement = false; if (bo.vue === 'adhesions') rendreAdmin(); });
      return '<div class="panel"><p class="bo-hint">Chargement…</p></div>';
    }
    const l = admin.adhesions || [];
    const nb = st => l.filter(d => d.statut === st).length;
    return `
      ${admin.adhErreur ? `<p class="bo-warn">${esc(admin.adhErreur)}</p>` : ''}
      <div class="bo-dash">
        <div class="bo-tuile bo-tuile--rouge"><span class="bo-tuile__ico">✋</span><strong>${nb('nouvelle')}</strong><span>nouvelles demandes</span></div>
        <div class="bo-tuile bo-tuile--jaune"><span class="bo-tuile__ico">⏳</span><strong>${nb('en_cours')}</strong><span>en cours</span></div>
        <div class="bo-tuile bo-tuile--noir"><span class="bo-tuile__ico">✅</span><strong>${nb('acceptee')}</strong><span>acceptées</span></div>
        <div class="bo-tuile"><span class="bo-tuile__ico">🚫</span><strong>${nb('refusee')}</strong><span>refusées</span></div>
      </div>
      <div class="table-wrap"><table class="table bo-prix">
        <thead><tr><th>Reçue</th><th>Société</th><th>Contact</th><th>Activité</th><th>Message</th><th>Statut</th><th></th></tr></thead>
        <tbody>${l.map(d => `<tr>
          <td>${new Date(d.cree_le).toLocaleDateString('fr-FR')}</td>
          <td><strong>${esc(d.societe)}</strong><br><small>${esc([d.siret && 'SIRET ' + d.siret, d.code_postal, d.ville].filter(Boolean).join(' · '))}</small></td>
          <td>${esc(d.contact)}<br><small><a href="mailto:${esc(d.email)}">${esc(d.email)}</a>${d.telephone ? ' · ' + esc(d.telephone) : ''}</small></td>
          <td>${esc(d.activite || '—')}${d.nb_magasins != null ? `<br><small>${d.nb_magasins} magasin${d.nb_magasins > 1 ? 's' : ''}</small>` : ''}</td>
          <td><small>${esc(d.message || '')}</small></td>
          <td>${STATUTS_ADH[d.statut] || esc(d.statut)}${d.num_client ? `<br><small>n° ${esc(d.num_client)}</small>` : ''}</td>
          <td>${d.statut !== 'acceptee' ? `<button type="button" class="btn btn--sm btn--red" data-bo="adh-accepter" data-arg="${d.id}">Accepter</button>` : ''}
              ${d.statut === 'nouvelle' ? `<button type="button" class="btn btn--sm btn--outline" data-bo="adh-statut" data-arg="${d.id}:en_cours">En cours</button>` : ''}
              ${d.statut !== 'refusee' && d.statut !== 'acceptee' ? `<button type="button" class="btn btn--sm btn--outline" data-bo="adh-statut" data-arg="${d.id}:refusee">Refuser</button>` : ''}</td>
        </tr>`).join('') || '<tr><td colspan="7">Aucune demande pour le moment.</td></tr>'}</tbody>
      </table></div>`;
  }

  function vueCaisses() {
    if (apercuSansConnexion() || !admin.session) return `
      <div class="panel adm-info"><span class="adm-info__ico">🔌</span><h2 class="bo-h2">Caisses connectées</h2>
      <p>Les clients qui ont donné la clé API de leur caisse apparaissent ici : vous validez la connexion, et leurs ventes arrivent chaque nuit à 3 h.
      Les logiciels sans connecteur sont listés pour savoir lequel développer en priorité.</p>
      <p class="bo-hint">Visible après la connexion Google d'un administrateur, sur le site en ligne.</p></div>`;
    if (!admin.caisses && !admin.caissesChargement) {
      admin.caissesChargement = true;
      supabaseAdmin().then(sb => sb.rpc('admin_caisses')).then(({ data: l, error }) => { admin.caisses = error ? [] : l || []; admin.caissesErreur = error?.message; })
        .finally(() => { admin.caissesChargement = false; if (bo.vue === 'caisses') rendreAdmin(); });
      return '<div class="panel"><p class="bo-hint">Chargement…</p></div>';
    }
    const l = admin.caisses || [];
    const parLogiciel = l.reduce((t, c) => (t[c.logiciel] = (t[c.logiciel] || 0) + 1, t), {});
    return `
      ${admin.caissesErreur ? `<p class="bo-warn">${esc(admin.caissesErreur)}</p>` : ''}
      <div class="bo-dash">
        <div class="bo-tuile bo-tuile--noir"><span class="bo-tuile__ico">🔌</span><strong>${l.length}</strong><span>caisses connectées</span></div>
        <div class="bo-tuile bo-tuile--jaune"><span class="bo-tuile__ico">⏳</span><strong>${l.filter(c => c.statut === 'a_valider').length}</strong><span>à valider</span></div>
        <div class="bo-tuile bo-tuile--rouge"><span class="bo-tuile__ico">⚠️</span><strong>${l.filter(c => c.statut === 'erreur').length}</strong><span>en erreur</span></div>
        <div class="bo-tuile"><span class="bo-tuile__ico">🛠️</span><strong>${l.filter(c => c.statut === 'connecteur_a_faire').length}</strong><span>connecteur à développer</span></div>
      </div>
      ${Object.keys(parLogiciel).length ? `<p class="bo-hint" style="margin-top:10px">Logiciels : ${Object.entries(parLogiciel).sort((a, b) => b[1] - a[1]).map(([k, n]) => `${esc(LOGICIELS_CAISSE[k] || k)} (${n})`).join(' · ')}</p>` : ''}
      <div class="table-wrap"><table class="table bo-prix">
        <thead><tr><th>Client</th><th>Logiciel</th><th>Statut</th><th>Dernière récupération</th><th></th></tr></thead>
        <tbody>${l.map(c => { const [lib, cls] = STATUTS_CAISSE[c.statut] || [c.statut, '']; return `<tr>
          <td><strong>${esc(c.societe || '')}</strong><br><small>${esc(c.num_client)}${c.boutique ? ' · boutique ' + esc(c.boutique) : ''}</small></td>
          <td>${esc(LOGICIELS_CAISSE[c.logiciel] || c.logiciel)}</td>
          <td><span class="tag tag--${cls}">${lib}</span>${c.derniere_erreur ? `<br><small class="bo-ko">${esc(c.derniere_erreur.slice(0, 120))}</small>` : ''}</td>
          <td>${c.derniere_recuperation ? new Date(c.derniere_recuperation).toLocaleString('fr-FR') : '—'}</td>
          <td>${c.statut !== 'active' && c.statut !== 'connecteur_a_faire' ? `<button type="button" class="btn btn--sm btn--red" data-bo="caisse-statut" data-arg="${c.id}:active">Valider</button>` : ''}
              ${c.statut === 'active' ? `<button type="button" class="btn btn--sm btn--outline" data-bo="caisse-statut" data-arg="${c.id}:suspendue">Suspendre</button>` : ''}</td>
        </tr>`; }).join('') || '<tr><td colspan="5">Aucune caisse connectée pour le moment.</td></tr>'}</tbody>
      </table></div>`;
  }

  /** Besoins exprimés par les clients dans « Piloter mon activité » (démo : ce navigateur ; production : site_referencement). */
  function besoinsClients() {
    const parRef = {};
    const ajouter = (num, refs) => Object.entries(refs || {}).forEach(([ref, x]) => {
      const b = (parRef[ref] = parRef[ref] || { ref, clients: new Set(), permanents: 0, alertes: 0, forecast: 0 });
      b.clients.add(num); if (x.permanent) b.permanents++; if (x.alerte) b.alertes++; b.forecast += +x.forecast || 0;
    });
    try { for (let i = 0; i < localStorage.length; i++) { const k = localStorage.key(i); if (k.startsWith('jonas-pilotage-')) ajouter(k.slice(15), JSON.parse(localStorage.getItem(k)).refs); } } catch { /* ignoré */ }
    return Object.values(parRef).filter(b => produitsParRef.has(b.ref)).map(b => {
      const p = produitsParRef.get(b.ref), dispo = (p.stockDispo || 0) + (p.arrivage?.qte || 0);
      return { ...b, p, nbClients: b.clients.size, couverture: b.forecast ? dispo / (b.forecast / 12) : null };
    }).sort((a, b) => (a.couverture ?? 999) - (b.couverture ?? 999) || b.forecast - a.forecast);
  }
  function vueBesoins() {
    const l = besoinsClients();
    const tot = l.reduce((t, b) => t + b.forecast * (b.p.prixUnitaire || 0), 0);
    return `
      <div class="bo-dash">
        <div class="bo-tuile bo-tuile--noir"><span class="bo-tuile__ico">📦</span><strong>${l.length}</strong><span>produits suivis par les clients</span></div>
        <div class="bo-tuile bo-tuile--jaune"><span class="bo-tuile__ico">📈</span><strong>${eurK(tot)}</strong><span>forecast annuel cumulé</span></div>
        <div class="bo-tuile bo-tuile--rouge"><span class="bo-tuile__ico">⚠️</span><strong>${l.filter(b => b.couverture != null && b.couverture < 2).length}</strong><span>stock + arrivages &lt; 2 mois de forecast</span></div>
        <div class="bo-tuile"><span class="bo-tuile__ico">🔔</span><strong>${l.reduce((t, b) => t + b.alertes, 0)}</strong><span>alertes retour en stock</span></div>
      </div>
      <p class="bo-hint" style="margin-top:12px">Ce que les clients ont déclaré dans « Piloter mon activité » : à prendre en compte dans les achats. Démo : clients de ce navigateur ; en ligne : tous les clients (table Supabase site_referencement).</p>
      <div class="table-wrap"><table class="table bo-prix">
        <thead><tr><th>Produit</th><th>Clients</th><th>Permanent chez</th><th>Alertes</th><th>Forecast annuel</th><th>Stock + arrivages</th><th>Couverture</th></tr></thead>
        <tbody>${l.slice(0, 200).map(b => `<tr>
          <td><strong>${esc(b.p.designation)}</strong><br><small>${esc(b.ref)}${enRupture(b.p) ? ' · <b class="bo-ko">en rupture</b>' : ''}</small></td>
          <td>${b.nbClients}</td><td>${b.permanents}</td><td>${b.alertes ? `🔔 ${b.alertes}` : '—'}</td>
          <td>${b.forecast ? fmtNb(b.forecast) + ' pcs' : '—'}</td>
          <td>${fmtNb((b.p.stockDispo || 0))}${b.p.arrivage ? ` + ${fmtNb(b.p.arrivage.qte)}` : ''}</td>
          <td class="${b.couverture != null && b.couverture < 2 ? 'bo-ko' : ''}">${b.couverture == null ? '—' : `${Math.min(99, b.couverture).toLocaleString('fr-FR', { maximumFractionDigits: 1 })} mois`}</td>
        </tr>`).join('') || '<tr><td colspan="7">Aucun besoin déclaré pour le moment.</td></tr>'}</tbody>
      </table></div>
      <button type="button" class="btn btn--sm btn--black" data-bo="besoins-export" style="margin-top:12px">⬇ Exporter pour les achats</button>`;
  }

  /** Listes du tableau de bord. */
  const LISTES_ADMIN = {
    enligne: { titre: 'Produits en ligne', aide: 'Visibles par le client connecté (hors FOB).', filtre: p => visibleHorsFob(p) },
    sansphoto: { titre: 'Produits sans photo', aide: 'Ajoutez une photo depuis la fiche produit (bouton « Ajouter des photos »).', filtre: p => !p.fobSeulement && p.photo === false && visibleHorsFob(p) },
    margeko: { titre: 'Marges négatives', aide: 'Prix de vente au-dessus du PVC conseillé : corrigez le PVC ou le prix.', filtre: p => { const m = marge(p); return m != null && m <= 0 && !p.fobSeulement; } },
    masques: { titre: 'Produits masqués', aide: 'Non présentés aux clients.', filtre: p => !!reglage(p.ref).masque },
    reserves: { titre: 'Produits réservés ou bloqués', aide: 'Présentés seulement à certains clients, ou bloqués pour certains.', filtre: p => !!(reglage(p.ref).visibilite?.restreint || reglage(p.ref).bloques?.categories?.length || reglage(p.ref).bloques?.clients?.length) || groupesDe(p).some(g => g.visibilite?.restreint || g.bloques?.categories?.length || g.bloques?.clients?.length) },
    pastilles: { titre: 'Produits avec une pastille', aide: 'NEW, BEST, TOP, PROMO…', filtre: p => !!p.badge },
    fobport: { titre: 'Produits FOB sans port', aide: 'Indiquez le port de départ et le prix FOB dans la fiche produit (section FOB).', filtre: p => p.fob?.port === PORT_A_CONFIRMER },
    rupture: { titre: 'Produits en rupture', aide: 'Cochez « Présenter même en rupture » pour les garder visibles.', filtre: p => !p.fobSeulement && enRupture(p) }
  };

  /* ---------- Admin : créer une image du produit avec l'IA (OpenAI, via la fonction Supabase generer-image) ---------- */
  const PRESETS_IA = { pack_marque: '📦 Pack à ma marque', fond_blanc: '⬜ Fond blanc', cuisine: '🍳 Ambiance cuisine', salle_de_bain: '🛁 Salle de bain', salon: '🛋️ Salon', utilisation: '🙌 En utilisation', rayon: '🏬 En rayon magasin' };
  const ia = { preset: 'fond_blanc', source: 0, consigne: '', format: 'carre', resultat: null, enCours: false, erreur: null, ref: null, marque: '' };
  /** Charte d'une marque pour l'IA (couleurs / style, logo) : réglée dans le panneau IA, gardée dans les réglages. */
  const charteMarque = nom => (pres.chartes || {})[nom] || {};
  const marquesConnues = () => [...new Set([...MARQUES.map(m => m.nom), ...Object.keys(pres.chartes || {}), ...data.produits.map(p => p.marque).filter(Boolean)])].sort((a, b) => a.localeCompare(b, 'fr'));
  function panneauIA(p) {
    if (ia.ref !== p.ref) Object.assign(ia, { ref: p.ref, source: 0, resultat: null, erreur: null, consigne: '' });
    const photos = p.photos || [];
    return `
      <section class="ia" id="bo-s-ia">
        <div class="ia__tete"><span class="ia__ico">✨</span><div><strong>Créer une image avec l'IA</strong><small>À partir d'une photo du produit : l'IA garde le produit identique et change le fond ou la mise en scène.</small></div></div>
        ${photos.length ? `
        <p class="ia__lab">1. Photo de départ</p>
        <div class="ia__sources">${photos.map((src, i) => `<button type="button" class="ia__src ${i === ia.source ? 'is-on' : ''}" data-bo="ia-source" data-arg="${i}"><img src="${esc(src)}" alt="Photo ${i + 1}"></button>`).join('')}</div>
        <p class="ia__lab">2. Ce que vous voulez</p>
        <div class="ia__presets">${Object.entries(PRESETS_IA).map(([k, l]) => `<button type="button" class="chip" data-bo="ia-preset" data-arg="${k}" aria-pressed="${ia.preset === k}">${l}</button>`).join('')}
          <button type="button" class="chip" data-bo="ia-preset" data-arg="" aria-pressed="${!ia.preset}">✏️ Consigne libre</button></div>
        ${ia.preset === 'pack_marque' ? `
        <div class="ia__marque">
          <p class="bo-hint">L'IA garde le produit (forme, contenu, quantité) et redessine l'emballage aux couleurs de la marque choisie, avec son nom bien visible. Le nom et le logo d'origine sont remplacés.</p>
          <div class="bo-grid2">
            <label class="bo-field">Marque<input type="text" list="dl-marques-ia" data-boc="ia-marque" value="${esc(ia.marque)}" placeholder="ex. ULTRAnet"></label>
            <label class="bo-field">Couleurs et style de la marque<input type="text" data-boc="ia-charte" data-arg="style" value="${esc(charteMarque(ia.marque).style || '')}" placeholder="ex. rouge et blanc, typo bold moderne" ${ia.marque ? '' : 'disabled'}></label>
            <label class="bo-field">Logo (adresse https d'une image, facultatif)<input type="url" data-boc="ia-charte" data-arg="logo" value="${esc(charteMarque(ia.marque).logo || '')}" placeholder="https://…/logo.png" ${ia.marque ? '' : 'disabled'}></label>
          </div>
          <datalist id="dl-marques-ia">${marquesConnues().map(m => `<option value="${esc(m)}">`).join('')}</datalist>
        </div>` : ''}
        <label class="bo-field">Précisez si besoin <small>(ex. « sur un plan de travail en marbre », « avec des citrons à côté », « lumière du matin »)</small>
          <textarea rows="2" data-boc="ia-consigne" placeholder="${ia.preset ? 'Facultatif' : 'Décrivez l\'image voulue'}">${esc(ia.consigne)}</textarea>
        </label>
        <div class="ia__actions">
          <label class="bo-check"><input type="checkbox" data-boc="ia-format" ${ia.format === 'paysage' ? 'checked' : ''}> Format paysage (bannière)</label>
          <button type="button" class="btn btn--red" data-bo="ia-generer" ${ia.enCours ? 'disabled' : ''}>${ia.enCours ? '⏳ Création en cours… (environ 30 s)' : '✨ Créer l\'image'}</button>
        </div>
        ${ia.erreur ? `<p class="bo-warn">${esc(ia.erreur)}</p>` : ''}
        ${ia.resultat ? `
        <div class="ia__resultat">
          <img src="${esc(ia.resultat)}" alt="Image créée par l'IA">
          <div><strong>Voici la nouvelle image</strong><small>Vérifiez que le produit est fidèle avant de l'ajouter.</small>
            <button type="button" class="btn btn--black" data-bo="ia-ajouter" data-arg="0">⭐ Ajouter en 1re photo</button>
            <button type="button" class="btn btn--outline" data-bo="ia-ajouter" data-arg="fin">+ Ajouter à la fin</button>
            <button type="button" class="bo-link" data-bo="ia-generer">Recommencer</button></div>
        </div>` : ''}
        <p class="bo-hint">Chaque image est facturée par OpenAI sur votre compte (environ 0,10 à 0,20 € l'image en haute qualité).</p>`
        : '<p class="bo-hint">Ajoutez d\'abord une photo du produit : l\'IA part d\'une photo existante.</p>'}
      </section>`;
  }
  async function genererImageIA() {
    const p = produitsParRef.get(bo.ref); if (!p) return;
    if (!ia.preset && !ia.consigne.trim()) { ia.erreur = 'Choisissez une mise en scène ou écrivez une consigne.'; return rendreAdmin(); }
    if (ia.preset === 'pack_marque' && !ia.marque.trim()) { ia.erreur = 'Choisissez la marque du nouveau pack.'; return rendreAdmin(); }
    if (apercuSansConnexion() || !admin.session) { ia.erreur = 'Disponible sur le site en ligne, une fois connecté avec Google : cet aperçu ne peut pas appeler l\'IA.'; return rendreAdmin(); }
    Object.assign(ia, { enCours: true, erreur: null, resultat: null }); rendreAdmin();
    try {
      let source = (p.photos || [])[ia.source];
      if (source && !/^https:/.test(source)) { const im = await imagePourExcel(source, 1024); source = im?.base64; }
      const { data: { session } } = await (await supabaseAdmin()).auth.getSession();
      const rep = await fetch(CONFIG.supabase.url + '/functions/v1/generer-image', {
        method: 'POST', headers: { 'Content-Type': 'application/json', apikey: CONFIG.supabase.cle, Authorization: 'Bearer ' + session.access_token },
        body: JSON.stringify({ reference: p.ref, source, preset: ia.preset || null, consigne: ia.consigne.trim(), format: ia.format,
          marque: ia.preset === 'pack_marque' ? { nom: ia.marque.trim(), style: charteMarque(ia.marque.trim()).style || '', logo: charteMarque(ia.marque.trim()).logo || '' } : null }) });
      const j = await rep.json().catch(() => ({}));
      if (!j.ok) throw new Error(j.message || 'Création impossible');
      ia.resultat = j.url;
    } catch (e) { ia.erreur = e.message; }
    ia.enCours = false; rendreAdmin();
    requestAnimationFrame(() => document.getElementById('bo-s-ia')?.scrollIntoView({ block: 'nearest' }));
  }

  /** Tableau des prix par grille : prix colis et prix palette saisis (Supabase), palette appliquée et marges. */
  function tableauGrilles(p) {
    if (!grillesErp || grillesErp.chargement) return '<p class="bo-hint">Chargement des grilles tarifaires…</p>';
    const cats = categoriesTarifaires();
    const champ = (type, cat, val, ph) => `<input type="number" step="0.01" min="0" inputmode="decimal" data-boc="${type}" data-arg="${esc(cat)}" value="${val ?? ''}" placeholder="${ph ?? ''}" aria-label="${type === 'p-pal' ? 'Prix palette' : 'Prix colis'} ${esc(cat)}">`;
    const tous = saisi('*', p.ref);
    return `
      ${grillesErp.absent ? '<p class="bo-warn">Fichier des grilles absent (tools/sync_erp.py --grilles) : seule la grille MAA26 est connue.</p>' : ''}
      <div class="table-wrap"><table class="table bo-prix">
        <thead><tr><th>Groupe</th><th>Prix ERP HT</th><th>Prix colis HT</th><th>Prix palette HT</th><th>Palette appliquée</th><th>Marge colis</th><th>Marge palette</th></tr></thead>
        <tbody>
          <tr class="${tous.colis != null || tous.palette != null ? 'is-force' : ''}"><th>Tous les groupes <small>(si rien de saisi pour le groupe)</small></th><td>—</td>
            <td>${champ('p-prix', '*', tous.colis, '')}</td><td>${champ('p-pal', '*', tous.palette, '')}</td><td>—</td><td>—</td><td>—</td></tr>
          ${cats.map(cat => {
          const erp = grillesErp.prix?.[p.ref]?.[cat] ?? (cat === 'MAA26' ? p._erp?.prixUnitaire ?? null : null);
          const { prix: px } = prixGrille(p, cat), pal = palGrille(p, cat), s1 = saisi(cat, p.ref);
          const m = margeSur(p, px), mp = margeSur(p, pal.prix);
          const cls = x => x != null && x <= 0 ? 'bo-ko' : x != null && x < 20 ? 'bo-bas' : '';
          return `<tr class="${s1.colis != null || s1.palette != null ? 'is-force' : ''}">
            <th>${esc(cat)}${cat === data.client.categorie ? ' <small>(client connecté)</small>' : ''}</th>
            <td>${erp != null ? prix(erp) : '<span class="bo-na">—</span>'}</td>
            <td>${champ('p-prix', cat, s1.colis ?? reglage(p.ref).prix?.[cat], erp ?? '')}</td>
            <td>${champ('p-pal', cat, s1.palette, pal.saisi ? '' : pal.prix ?? '')}</td>
            <td>${pal.prix != null ? `${prix(pal.prix)}${pal.saisi ? '' : ` <small>(−${String(remisePalette()).replace('.', ',')} %)</small>`}` : '—'}</td>
            <td class="${cls(m)}">${fmtPct(m)}</td><td class="${cls(mp)}">${fmtPct(mp)}</td>
          </tr>`;
        }).join('')}</tbody>
      </table></div>
      <p class="bo-hint">Laissez vide pour garder le prix de l'ERP (colis) ou la remise palette par défaut (−${String(remisePalette()).replace('.', ',')} %, réglable dans Ports & clients). Un prix saisi s'applique à tous les clients du groupe, sur le site, dans les commandes et dans les offres. Marge en rouge : prix au-dessus du PVC HT ; en orange : sous 20 %.</p>`;
  }


  /** Réglages FOB du produit : port, prix, MOQ, volume. */
  function blocFobAdmin(p, r) {
    const f = { ...(p._erp?.fob || {}), ...(r.fob || {}) };
    const ports = data.fob.ports;
    return `
      <div class="bo-grid2">
        <label class="bo-field">Port de départ
          <select data-boc="f-port"><option value="">— Pas en FOB —</option>${ports.map(x => `<option value="${esc(x.id)}" ${f.port === x.id ? 'selected' : ''}>${esc(x.nom)}</option>`).join('')}</select>
        </label>
        <label class="bo-field">Prix FOB ($US / pièce)
          <input type="number" step="0.001" min="0" inputmode="decimal" data-boc="f-prixFob" value="${f.prixFob ?? ''}">
        </label>
        <label class="bo-field">Prix conteneur 20' complet ($US / pièce)
          <input type="number" step="0.001" min="0" inputmode="decimal" data-boc="f-prixConteneur20" value="${f.prixConteneur20 ?? ''}">
        </label>
        <label class="bo-field">MOQ (cartons)
          <input type="number" step="1" min="0" inputmode="numeric" data-boc="f-moqCartons" value="${f.moqCartons ?? ''}">
        </label>
        <label class="bo-field">Volume carton (m³)
          <input type="number" step="0.0001" min="0" inputmode="decimal" data-boc="f-volumeCarton" value="${f.volumeCarton ?? ''}">
        </label>
      </div>
      <p class="bo-hint">${f.port ? `Commandable en FOB depuis ${esc(nomPort(f.port))}.` : 'Choisissez un port pour proposer ce produit en FOB.'} Les ports se gèrent dans « Ports & clients ».</p>`;
  }

  function rendreAdmin() {
    const vues = { accueil: 'Tableau de bord', pageaccueil: 'Page d\'accueil', clients: 'Clients', adhesions: 'Demandes d\'adhésion', rendezvous: 'Rendez-vous showroom', caisses: 'Caisses connectées', besoins: 'Besoins clients', onglets: 'Rayons & emplacements', produits: 'Fiche produit', autorisations: 'Autorisations d\'affichage', groupes: 'Groupes de produits', prix: 'Contrôle des prix', fob: 'Direct Usine (FOB)', commandes: 'Commandes web', offres: 'Offres par e-mail', promos: 'Offres du moment', preeng: 'Pré-engagement', reglages: 'Ports & clients', apercu: 'Aperçu client' };
    if (['produits', 'prix'].includes(bo.vue)) chargerGrilles();
    let contenu = '';

    if (bo.vue === 'onglets') {
      const o = pres.onglets.find(x => x.id === bo.onglet);
      const liste = o ? produitsOnglet(o) : [];
      contenu = `
        <div class="bo-cols">
          <div class="bo-side">
            <h2 class="bo-h2">Onglets du site</h2>
            <p class="bo-hint">Glissez ⠿ ou tapez un numéro pour changer l'ordre. Lâchez un produit sur un rayon pour l'y ajouter.</p>
            <div class="bo-tabs" id="bo-tabs">
            ${pres.onglets.map((x, i) => `
              <div class="bo-tab ${x.id === bo.onglet ? 'is-on' : ''}" data-drag="onglet" data-id="${esc(x.id)}" data-drop-onglet="${esc(x.id)}">
                <button type="button" class="bo-grip" aria-label="Faire glisser l'onglet ${esc(x.nom)}" title="Faire glisser pour déplacer">${POIGNEE}</button>
                <input type="number" class="bo-pos" min="1" max="${pres.onglets.length}" value="${i + 1}" data-boc="pos-onglet" data-arg="${esc(x.id)}" aria-label="Position du rayon ${esc(x.nom)}">
                <button type="button" class="bo-tab__name" data-bo="onglet-sel" data-arg="${esc(x.id)}">${esc(x.nom)}${x.masque ? ' <small>(masqué)</small>' : ''}<small>${produitsOnglet(x).length} produits</small></button>
              </div>`).join('')}
            </div>
            <div class="bo-new">
              <input type="text" id="bo-new-onglet" placeholder="Nouveau rayon (ex. Spécial Noël)">
              <button type="button" class="btn btn--sm btn--red" data-bo="onglet-new">Créer</button>
            </div>
          </div>
          ${o ? `
          <div class="bo-main">
            <div class="bo-head">
              <label class="bo-field">Nom de l'onglet <input type="text" data-boc="onglet-nom" value="${esc(o.nom)}"></label>
              <label class="bo-check"><input type="checkbox" data-boc="onglet-masque" ${o.masque ? 'checked' : ''}> Masquer cet onglet</label>
              ${o.rayon ? `<p class="bo-hint">Rayon de l'ERP : les produits de ces familles y sont automatiquement.</p>` : `<button type="button" class="btn btn--sm btn--outline" data-bo="onglet-del" data-arg="${esc(o.id)}">Supprimer le rayon</button>`}
            </div>
            <div class="bo-banniere">
              <div class="bo-banniere__img" style="background-image:url('${esc(o.banniere || (CONFIG.bannieresRayons.includes(o.rayon) ? `images/rayons/${o.rayon}-ordinateur.jpg` : ''))}')"><span>${esc(o.nom)}</span></div>
              <div class="bo-banniere__act">
                <strong>Photo du rayon</strong>
                <label class="btn btn--sm btn--black bo-file">Choisir une photo<input type="file" accept="image/*" data-bofile="banniere"></label>
                <div class="bo-inline"><input type="url" id="bo-ban-url" placeholder="ou coller l'adresse d'une image (https://…)"><button type="button" class="btn btn--sm btn--outline" data-bo="ban-url">OK</button></div>
                ${o.banniere ? '<button type="button" class="bo-link" data-bo="ban-reset">Revenir à la photo d\'origine</button>' : ''}
              </div>
            </div>
            <details class="bo-add" id="bo-ajout" ${!o.rayon || bo.ouverts.has('bo-ajout') ? 'open' : ''}>
              <summary>Ajouter un produit à cet onglet</summary>
              <input type="search" data-boq="ajout" value="${esc(bo.q)}" placeholder="Désignation, référence ou EAN">
              <div id="bo-res">${resultatsRecherche(bo.q, 'prod-ajouter', 'Ajouter')}</div>
            </details>
            <h2 class="bo-h2">Ordre de présentation · ${liste.length} produits</h2>
            <p class="bo-hint">Glissez ⠿ un produit, ou tapez sa nouvelle position (1 = en premier) puis Entrée.</p>
            <div class="bo-list">
              ${liste.map((p, i) => ligneProduitAdmin(p, `
                <label class="bo-poslab">Position <input type="number" class="bo-pos" min="1" max="${liste.length}" value="${i + 1}" data-boc="pos-produit" data-arg="${esc(p.ref)}" aria-label="Position de ${esc(p.designation)}"></label>
                <button type="button" class="bo-mini bo-mini--txt" data-bo="prod-edit" data-arg="${esc(p.ref)}">Réglages</button>
                ${(o.refs || []).includes(p.ref) ? `<button type="button" class="bo-mini bo-mini--txt" data-bo="prod-retirer" data-arg="${esc(p.ref)}">Retirer</button>` : ''}`, true)).join('')}
            </div>
          </div>` : ''}
        </div>`;
    }

    if (bo.vue === 'produits') {
      const p = bo.ref && produitsParRef.get(bo.ref);
      const r = p ? reglage(p.ref) : {};
      contenu = `
        <div class="bo-cols">
          <div class="bo-side">
            <h2 class="bo-h2">Chercher un produit</h2>
            <input type="search" data-boq="produit" value="${esc(bo.q)}" placeholder="Désignation, référence ou EAN">
            <div id="bo-res">${resultatsRecherche(bo.q, 'prod-edit', 'Régler')}</div>
          </div>
          <div class="bo-main">
            ${p ? `
            ${ligneProduitAdmin(p, `<a class="btn btn--sm btn--outline" href="#/produit/${encodeURIComponent(p.ref)}">Voir la fiche</a>`)}
            <nav class="bo-ancres">${[['bo-s-pres', 'Présentation'], ['bo-s-vis', 'Clients'], ['bo-s-photos', 'Photos'], ['bo-s-ia', '✨ Image IA'], ['bo-s-prix', 'Prix & PVC'], ['bo-s-min', 'Minimums'], ['bo-s-fob', 'FOB']].map(([i, l]) => `<a href="#${i}" data-ancre="${i}">${l}</a>`).join('')}</nav>

            <h2 class="bo-h2" id="bo-s-pres">Présentation</h2>
            <label class="bo-switch"><input type="checkbox" data-boc="p-masque" ${r.masque ? 'checked' : ''}> <span><strong>Ne pas présenter ce produit</strong><small>Masqué partout : onglets, recherche, sélections, FOB.</small></span></label>
            <label class="bo-switch"><input type="checkbox" data-boc="p-forcer" ${forceEnRupture(p) ? 'checked' : ''}> <span><strong>Présenter même en rupture</strong><small>Le produit reste affiché avec le badge « Rupture » quand il n'y a plus de stock.${enRupture(p) ? ' Actuellement en rupture.' : ''}</small></span></label>
            <div class="bo-grid2">
              <label class="bo-field">Pastille
                <select data-boc="p-badge">${Object.entries(PASTILLES).map(([k, l]) => `<option value="${k}" ${(r.badge || 'auto') === k ? 'selected' : ''}>${l}${k === 'auto' && p._erp?.badge ? ` (${p._erp.badge})` : ''}</option>`).join('')}</select>
              </label>
              <label class="bo-field">Nom affiché <small>vide = nom de l'ERP</small>
                <input type="text" data-boc="p-nom" value="${esc(r.designation || '')}" placeholder="${esc(p._erp?.designation || '')}">
              </label>
            </div>
            <label class="bo-field">Description <small>vide = description de l'ERP</small>
              <textarea data-boc="p-desc" rows="3" placeholder="${esc(p._erp?.description || '')}">${esc(r.description || '')}</textarea>
            </label>
            <h2 class="bo-h2">Rayons où il apparaît</h2>
            <div class="bo-cats">
              ${pres.onglets.map(o => {
                const auto = o.rayon && o.rayon === p.rayon;
                return `<label class="bo-check"><input type="checkbox" data-boc="p-onglet" data-arg="${esc(o.id)}" ${auto || (o.refs || []).includes(p.ref) ? 'checked' : ''} ${auto ? 'disabled' : ''}> ${esc(o.nom)}${auto ? ' <small>(rayon ERP)</small>' : ''}</label>`;
              }).join('')}
            </div>

            <h2 class="bo-h2" id="bo-s-vis">Clients</h2>
            ${widgetVisibilite(r.visibilite, 'p')}
            ${widgetBlocage(r.bloques, 'p')}
            ${groupesDe(p).length ? `<p class="bo-hint">Fait aussi partie de : ${groupesDe(p).map(g => `<button type="button" class="bo-link" data-bo="grp-sel" data-arg="${esc(g.id)}">${esc(g.nom)}</button>`).join(', ')}.</p>` : ''}

            <h2 class="bo-h2" id="bo-s-photos">Photos · ${(p.photos || []).length}</h2>
            <p class="bo-hint">Glissez une photo ou changez son numéro : la n° 1 est celle des cartes produit. ${r.photos ? 'Photos modifiées dans le back-office.' : 'Photos de l\'ERP / Supabase.'}</p>
            <div class="bo-photos" id="bo-photos">
              ${(p.photos || []).map((src, i, t) => `
                <figure class="bo-photo ${i === 0 ? 'is-first' : ''}" data-drag="photo" data-id="${i}">
                  <button type="button" class="bo-grip bo-photo__grip" aria-label="Faire glisser la photo ${i + 1}" title="Faire glisser">
                    <img src="${esc(src)}" alt="Photo ${i + 1}" draggable="false">
                  </button>
                  ${i === 0 ? '<span class="bo-photo__tag">1re photo</span>' : ''}
                  <figcaption>
                    <input type="number" class="bo-pos" min="1" max="${t.length}" value="${i + 1}" data-boc="pos-photo" data-arg="${i}" aria-label="Position de la photo ${i + 1}">
                    <button type="button" class="bo-mini bo-mini--del" data-bo="ph-del" data-arg="${i}" title="Supprimer">✕</button>
                  </figcaption>
                </figure>`).join('') || '<p class="bo-hint">Aucune photo.</p>'}
            </div>
            <div class="bo-photos__add">
              <label class="btn btn--sm btn--black bo-file">Ajouter des photos<input type="file" accept="image/*" multiple data-bofile="photos"></label>
              <div class="bo-inline"><input type="url" id="bo-ph-url" placeholder="ou coller l'adresse d'une photo (https://…)"><button type="button" class="btn btn--sm btn--outline" data-bo="ph-url">Ajouter</button></div>
              ${r.photos ? '<button type="button" class="bo-link" data-bo="ph-reset">Revenir aux photos de l\'ERP</button>' : ''}
            </div>
            ${panneauIA(p)}

            <h2 class="bo-h2" id="bo-s-prix">Prix & PVC</h2>
            <div class="bo-grid2">
              <label class="bo-field">PVC conseillé TTC <small>ERP : ${p._erp?.pvc != null ? prix(p._erp.pvc) : '—'}</small>
                <input type="number" step="0.01" min="0" inputmode="decimal" data-boc="p-pvc" value="${r.pvc ?? ''}" placeholder="${p._erp?.pvc ?? ''}">
              </label>
              <div class="bo-field"><span>Prix palette</span><small>Saisissez-le par groupe ci-dessous, sinon prix colis − ${String(remisePalette()).replace('.', ',')} %.</small></div>
            </div>
            ${tableauGrilles(p)}

            <h2 class="bo-h2" id="bo-s-min">Minimum de vente par groupe</h2>
            ${minimumsAdmin(p)}

            <h2 class="bo-h2" id="bo-s-fob">FOB</h2>
            ${blocFobAdmin(p, r)}
            `            : '<div class="empty"><strong>Choisissez un produit</strong>Cherchez-le à gauche, ou ouvrez « Réglages » depuis un onglet.</div>'}
          </div>
        </div>`;
    }

    if (bo.vue === 'groupes') {
      const g = pres.groupes.find(x => x.id === bo.groupe);
      const familles = [...new Set(data.produits.map(p => p.sousCategorie).filter(Boolean))].sort((a, b) => a.localeCompare(b, 'fr'));
      const membres = g ? data.produits.filter(p => (g.refs || []).includes(p.ref) || (g.familles || []).includes(p.sousCategorie)) : [];
      contenu = `
        <div class="bo-cols">
          <div class="bo-side">
            <h2 class="bo-h2">Groupes de produits</h2>
            ${pres.groupes.map(x => `<div class="bo-tab ${x.id === bo.groupe ? 'is-on' : ''}"><button type="button" class="bo-tab__name" data-bo="grp-sel" data-arg="${esc(x.id)}">${esc(x.nom)}<small>${x.visibilite?.restreint ? 'réservé' : 'tous les clients'}${x.masque ? ' · masqué' : ''}</small></button></div>`).join('') || '<p class="bo-hint">Aucun groupe pour le moment.</p>'}
            <div class="bo-new">
              <input type="text" id="bo-new-groupe" placeholder="Nom du groupe (ex. Gamme Auchan)">
              <button type="button" class="btn btn--sm btn--red" data-bo="grp-new">Créer</button>
            </div>
            ${refsPanier().length ? `<button type="button" class="btn btn--sm btn--black" data-bo="grp-new-panier">🛒 Créer un groupe avec le panier (${refsPanier().length})</button>` : ''}
          </div>
          <div class="bo-main">
            ${g ? `
            <div class="bo-head">
              <label class="bo-field">Nom du groupe <input type="text" data-boc="g-nom" value="${esc(g.nom)}"></label>
              <label class="bo-check"><input type="checkbox" data-boc="g-masque" ${g.masque ? 'checked' : ''}> Ne pas présenter ce groupe</label>
              <button type="button" class="btn btn--sm btn--outline" data-bo="grp-del" data-arg="${esc(g.id)}">Supprimer le groupe</button>
            </div>
            <div class="bo-panier">
              <span class="bo-panier__ico" aria-hidden="true">🛒</span>
              <div><strong>Remplir le groupe avec un panier</strong><small>Parcourez le site, ajoutez les produits au panier, puis revenez ici. ${refsPanier().length ? `Le panier contient ${refsPanier().length} référence${refsPanier().length > 1 ? 's' : ''}.` : 'Le panier est vide.'}</small></div>
              <button type="button" class="btn btn--sm btn--red" data-bo="grp-panier" ${refsPanier().length ? '' : 'disabled'}>Ajouter le panier au groupe</button>
              <button type="button" class="btn btn--sm btn--outline" data-bo="grp-vers-panier" ${(g.refs || []).length ? '' : 'disabled'}>Mettre le groupe dans le panier</button>
            </div>
            <label class="bo-field">Références (une par ligne ou séparées par des virgules)
              <textarea data-boc="g-refs" rows="4">${esc((g.refs || []).join('\n'))}</textarea>
            </label>
            <details class="bo-add" id="bo-fam" ${bo.ouverts.has('bo-fam') ? 'open' : ''}><summary>Familles entières (${(g.familles || []).length} cochée${(g.familles || []).length > 1 ? 's' : ''})</summary>
              <div class="bo-cats">${familles.map(f => `<label class="bo-check"><input type="checkbox" data-boc="g-fam" value="${esc(f)}" ${(g.familles || []).includes(f) ? 'checked' : ''}> ${esc(f)}</label>`).join('')}</div>
            </details>
            ${widgetVisibilite(g.visibilite, 'g')}
            ${widgetBlocage(g.bloques, 'g')}
            <h2 class="bo-h2">${membres.length} produit${membres.length > 1 ? 's' : ''} dans ce groupe</h2>
            <div class="bo-list">${membres.slice(0, 30).map(p => ligneProduitAdmin(p)).join('')}${membres.length > 30 ? `<p class="bo-hint">… et ${membres.length - 30} autres.</p>` : ''}</div>`
            : '<div class="empty"><strong>Choisissez ou créez un groupe</strong>Un groupe réunit des références et/ou des familles entières, pour les réserver à certains clients.</div>'}
          </div>
        </div>`;
    }

    if (bo.vue === 'accueil') {
      const L = LISTES_ADMIN;
      const n = k => data.produits.filter(L[k].filtre).length;
      const enLigne = data.produits.filter(p => visibleHorsFob(p)).length;
      const tuiles = [
        { k: 'enligne', ico: '🛒', val: enLigne, lib: 'produits en ligne', cls: 'noir', vue: 'liste' },
        { k: 'sansphoto', ico: '📷', val: n('sansphoto'), lib: 'sans photo', cls: 'jaune', vue: 'liste' },
        { k: 'margeko', ico: '⚠️', val: n('margeko'), lib: 'marges négatives', cls: 'rouge', vue: 'liste' },
        { k: 'masques', ico: '🙈', val: n('masques'), lib: 'produits masqués', cls: 'blanc', vue: 'liste' },
        { k: 'reserves', ico: '🔒', val: n('reserves'), lib: 'réservés ou bloqués', cls: 'blanc', vue: 'liste' },
        { k: 'pastilles', ico: '⭐', val: n('pastilles'), lib: 'avec une pastille', cls: 'blanc', vue: 'liste' },
        { k: 'fobport', ico: '🚢', val: n('fobport'), lib: 'FOB sans port', cls: 'blanc', vue: 'liste' },
        { k: 'rupture', ico: '📦', val: n('rupture'), lib: 'en rupture', cls: 'blanc', vue: 'liste' }
      ];
      const raccourcis = [
        ['clients', '🧑‍💼', 'Clients', 'Groupes, e-mails, connexions, CA, objectifs, référencement'],
        ['adhesions', '✋', 'Demandes d\'adhésion', 'Professionnels qui demandent un compte'],
        ['rendezvous', '🏬', 'Rendez-vous showroom', 'Demandes de visite à confirmer'],
        ['besoins', '📦', 'Besoins clients', 'Forecasts, permanents, alertes : pour les achats'],
        ['onglets', '🗂️', 'Rayons & emplacements', 'Créer un rayon, changer sa photo, glisser les produits'],
        ['produits', '✏️', 'Fiche produit', 'Photos, pastille, PVC, prix, clients, FOB'],
        ['autorisations', '🔐', 'Autorisations d\'affichage', 'Rayons, marques, produits : visibles ou masqués, pour tous ou par groupe client'],
        ['groupes', '👥', 'Groupes de produits', 'Réserver une gamme à certains clients'],
        ['prix', '💶', 'Contrôle des prix', '15 grilles tarifaires, marges'],
        ['reglages', '⚓', 'Ports & clients', 'Ports FOB, catégories de clients'],
        ['apercu', '👀', 'Aperçu client', 'Voir le site comme un client']
      ];
      contenu = `
        <div class="bo-dash">${tuiles.map(t => `
          <button type="button" class="bo-tuile bo-tuile--${t.cls}" data-bo="liste" data-arg="${t.k}">
            <span class="bo-tuile__ico" aria-hidden="true">${t.ico}</span>
            <strong>${t.val.toLocaleString('fr-FR')}</strong><span>${t.lib}</span>
          </button>`).join('')}
        </div>
        <h2 class="bo-h2">Que voulez-vous faire ?</h2>
        <div class="bo-raccourcis">${raccourcis.map(([v, ico, t, d]) => `
          <button type="button" class="bo-raccourci" data-bo="vue" data-arg="${v}"><span aria-hidden="true">${ico}</span><strong>${t}</strong><small>${d}</small></button>`).join('')}
        </div>
        ${panneauConnecteurs()}
        <div class="panel bo-publier">
          <div><strong>📤 Catalogue du site</strong><small>${data.catalogueSupabase ? `Servi par Supabase, réservé aux comptes connectés (publié le ${esc(new Date(data.catalogueSupabase).toLocaleString('fr-FR', { timeZone: 'Europe/Paris', dateStyle: 'short', timeStyle: 'short' }))}).` : 'Aperçu : catalogue lu dans le fichier local.'} Après <code>tools/sync_erp.py</code>, publiez le nouveau fichier <code>data/catalogue-erp.json</code>.</small></div>
          ${apercuSansConnexion() ? '<span class="bo-hint">Publication possible une fois connecté avec Google, sur le site en ligne.</span>' : '<label class="btn btn--sm btn--black bo-file">⬆ Publier le catalogue<input type="file" accept="application/json,.json" data-bofile="catalogue"></label>'}
        </div>
        <div class="bo-recherche-rapide">
          <label for="bo-q-rapide">Trouver un produit à régler</label>
          <input type="search" id="bo-q-rapide" data-boq="produit" value="${esc(bo.q)}" placeholder="Nom, référence ou EAN…">
          <div id="bo-res">${bo.q ? resultatsRecherche(bo.q, 'prod-edit', 'Régler') : ''}</div>
        </div>`;
    }

    if (bo.vue === 'clients') contenu = vueClients();
    if (bo.vue === 'autorisations') contenu = vueAutorisations();
    if (bo.vue === 'besoins') contenu = vueBesoins();
    if (bo.vue === 'caisses') contenu = vueCaisses();
    if (bo.vue === 'adhesions') contenu = vueAdhesions();
    if (bo.vue === 'rendezvous') contenu = vueRendezVous();

    if (bo.vue === 'liste') {
      const L = LISTES_ADMIN[bo.liste] || LISTES_ADMIN.enligne;
      const res = data.produits.filter(L.filtre);
      contenu = `
        <div class="panel">
          <h2 class="bo-h2">${L.titre} · ${res.length.toLocaleString('fr-FR')}</h2>
          <p class="bo-hint">${L.aide}</p>
          <div class="bo-list">${res.slice(0, 100).map(p => ligneProduitAdmin(p, `<button type="button" class="btn btn--sm btn--black" data-bo="prod-edit" data-arg="${esc(p.ref)}">Régler</button>`)).join('') || '<p class="bo-hint">Rien à signaler 🎉</p>'}</div>
          ${res.length > 100 ? `<p class="bo-hint">100 premiers affichés sur ${res.length}.</p>` : ''}
        </div>`;
    }

    if (bo.vue === 'prix') {
      const cat = bo.cat || data.client.categorie || 'MAA26';
      const filtres = { tous: 'Tous', ko: 'Marge négative', bas: 'Marge < 20 %', sans: 'Sans prix', force: 'Prix forcés' };
      const f = bo.filtrePrix || 'ko';
      const lignes = grillesErp && !grillesErp.chargement ? data.produits.filter(p => !p.fobSeulement).map(p => {
        const { prix: px, force } = prixGrille(p, cat);
        return { p, px, force, m: margeSur(p, px) };
      }).filter(x => f === 'tous' || (f === 'ko' && x.m != null && x.m <= 0) || (f === 'bas' && x.m != null && x.m > 0 && x.m < 20) || (f === 'sans' && x.px == null) || (f === 'force' && x.force)) : [];
      contenu = `
        <div class="panel">
          <h2 class="bo-h2">Contrôle des prix par grille tarifaire</h2>
          <div class="bo-grid2">
            <label class="bo-field">Grille <select data-boc="prix-cat">${categoriesTarifaires().map(c => `<option ${c === cat ? 'selected' : ''}>${esc(c)}</option>`).join('')}</select></label>
            <div class="chips">${Object.entries(filtres).map(([k, l]) => `<button type="button" class="chip" data-bo="prix-filtre" data-arg="${k}" aria-pressed="${k === f}">${l}</button>`).join('')}</div>
          </div>
          ${!grillesErp || grillesErp.chargement ? '<p class="bo-hint">Chargement des grilles…</p>' : `
          <p class="bo-hint">${lignes.length} produit${lignes.length > 1 ? 's' : ''}. Cliquez sur « Régler » pour corriger le prix, le PVC ou masquer le produit.</p>
          <div class="table-wrap"><table class="table bo-prix">
            <thead><tr><th>Produit</th><th>Prix HT</th><th>PVC TTC</th><th>Marge</th><th></th></tr></thead>
            <tbody>${lignes.slice(0, 200).map(({ p, px, force, m }) => `<tr class="${force ? 'is-force' : ''}">
              <td><strong>${esc(p.designation)}</strong><br><small>${esc(p.ref)}</small></td>
              <td>${px != null ? prix(px) : '—'}${force ? ' <small>forcé</small>' : ''}</td>
              <td>${p.pvc != null ? prix(p.pvc) : '—'}</td>
              <td class="${m != null && m <= 0 ? 'bo-ko' : m != null && m < 20 ? 'bo-bas' : ''}">${fmtPct(m)}</td>
              <td><button type="button" class="btn btn--sm btn--black" data-bo="prod-edit-prix" data-arg="${esc(p.ref)}">Régler</button></td>
            </tr>`).join('')}</tbody>
          </table></div>${lignes.length > 200 ? `<p class="bo-hint">200 premiers affichés sur ${lignes.length}.</p>` : ''}`}
        </div>${vueSuiviGrilles()}`;
      if (!admin.suiviGrilles) chargerSuiviGrilles();
    }

    if (bo.vue === 'fob') contenu = vueFobAdmin();
    if (bo.vue === 'offres') { contenu = vueOffresAdmin(); if (!admin.offresChargees) chargerOffresAdmin(); }
    if (bo.vue === 'pageaccueil') contenu = vueAccueilAdmin();
    if (bo.vue === 'promos') { contenu = vuePromosAdmin(); if (!admin.promosCharge) chargerPromosAdmin(); }
    if (bo.vue === 'preeng') { contenu = vuePreengAdmin(); if (!admin.preengCharge) chargerPreengAdmin(); }
    if (bo.vue === 'commandes') { contenu = vueCommandesAdmin(); if (!admin.commandesChargees) chargerCommandesAdmin(); }

    if (bo.vue === 'reglages') {
      contenu = `
        <div class="bo-cols">
          <div class="panel">
            <h2 class="bo-h2">Ports de départ (FOB)</h2>
            <div class="bo-list">${data.fob.ports.map(x => {
              const n = data.produits.filter(p => p.fob?.port === x.id).length;
              const ajoute = (pres.ports || []).some(y => y.id === x.id);
              return `<div class="bo-row"><div class="bo-row__txt"><strong>${esc(x.nom)}</strong><small>${esc(x.pays || '')} · ${n} produit${n > 1 ? 's' : ''}</small></div><div class="bo-row__act">${ajoute ? `<button type="button" class="bo-mini bo-mini--txt" data-bo="port-del" data-arg="${esc(x.id)}" ${n ? 'disabled title="Des produits utilisent ce port"' : ''}>Supprimer</button>` : ''}</div></div>`;
            }).join('')}</div>
            <div class="bo-new">
              <input type="text" id="bo-new-port" placeholder="Nouveau port (ex. Shenzhen)">
              <input type="text" id="bo-new-port-pays" placeholder="Pays" style="max-width:120px">
              <button type="button" class="btn btn--sm btn--red" data-bo="port-new">Ajouter</button>
            </div>
          </div>
          <div class="panel">
            <h2 class="bo-h2">Marge affichée aux clients</h2>
            <p class="bo-hint">Seuls ces groupes voient la marge magasin (cartes, fiches, exports). Les autres voient seulement le PVC conseillé.</p>
            <div class="bo-cats">${pres.categoriesClients.map(c => `<label class="bo-check"><input type="checkbox" data-boc="cat-marge" value="${esc(c)}" ${(pres.categoriesAvecMarge || CONFIG.categoriesAvecMarge).includes(c) ? 'checked' : ''}> ${esc(c)}</label>`).join('')}</div>
          </div>
          <div class="panel">
            <h2 class="bo-h2">Arrivages visibles par</h2>
            <p class="bo-hint">Seuls ces groupes voient le rayon Arrivages, les dates d'arrivée sur les fiches et l'export des arrivages. L'équipe Jonas les voit toujours.</p>
            <div class="bo-cats">${pres.categoriesClients.map(c => `<label class="bo-check"><input type="checkbox" data-boc="cat-arrivages" value="${esc(c)}" ${(pres.arrivagesCategories || CONFIG.arrivagesCategories).includes(c) ? 'checked' : ''}> ${esc(c)}</label>`).join('')}</div>
          </div>
          <div class="panel">
            <h2 class="bo-h2">Franco par livraison</h2>
            <p class="bo-hint">Montant HT minimum de chaque livraison. Sous le franco, la commande est bloquée. Laisser vide un groupe = montant par défaut ; 0 = pas de franco.</p>
            <div class="bo-grid2">
              <label class="bo-field">Par défaut (€ HT)<input type="number" min="0" step="50" data-boc="franco" data-arg="" value="${esc(String((pres.franco || {}).defaut ?? CONFIG.francoDefaut))}"></label>
              ${pres.categoriesClients.map(c => `<label class="bo-field">${esc(c)}<input type="number" min="0" step="50" data-boc="franco" data-arg="${esc(c)}" placeholder="${esc(String((pres.franco || {}).defaut ?? CONFIG.francoDefaut))}" value="${esc(String((pres.franco || {}).groupes?.[c] ?? ''))}"></label>`).join('')}
            </div>
          </div>
          ${panneauPrix()}
          ${panneauCarrousel()}
          ${panneauALaUne()}
          ${panneauCif()}
          ${panneauImportComptes()}
          ${panneauImportMinimums()}
          <div class="panel">
            <h2 class="bo-h2">Contact sur les fichiers Excel</h2>
            <p class="bo-hint">Affiché dans le bloc « Votre contact commercial » des exports (panier, catalogue, référencement).</p>
            <div class="bo-grid2">
              ${[['nom', 'Nom'], ['fonction', 'Fonction'], ['tel', 'Téléphone'], ['email', 'E-mail']].map(([k, l]) => `<label class="bo-field">${l}<input type="text" data-boc="contact-xl" data-arg="${k}" value="${esc(contactExcel()[k] || '')}"></label>`).join('')}
            </div>
          </div>
          <div class="panel">
            <h2 class="bo-h2">Catégories de clients</h2>
            <p class="bo-hint">Les catégories tarifaires de l'ERP. Elles servent à réserver ou bloquer des produits.</p>
            <div class="bo-cats">${pres.categoriesClients.map(c => `<span class="tag">${esc(c)}</span>`).join('')}</div>
            <div class="bo-new">
              <input type="text" id="bo-new-cat" placeholder="Nouvelle catégorie (code ERP)">
              <button type="button" class="btn btn--sm btn--red" data-bo="cat-new">Ajouter</button>
            </div>
          </div>
        </div>`;
    }

    if (bo.vue === 'apercu') {
      const c = data.client;
      contenu = `
        <div class="panel">
          <h2 class="bo-h2">Voir le site comme un client</h2>
          <p class="bo-hint">Pour vérifier les réservations : le site s'affiche avec les produits visibles par cette catégorie ou ce client.</p>
          <div class="bo-cats">
            <button type="button" class="btn btn--sm btn--outline" data-bo="apercu" data-arg="cat:${esc(c.categorie || '')}">Client connecté (${esc(c.categorie || 'sans catégorie')})</button>
            ${pres.categoriesClients.map(k => `<button type="button" class="btn btn--sm btn--outline" data-bo="apercu" data-arg="cat:${esc(k)}">Catégorie ${esc(k)}</button>`).join('')}
          </div>
          <div class="bo-new">
            <select id="bo-apercu-groupe">${optionsGroupes('', 'Choisir un groupe client…')}</select>
            <button type="button" class="btn btn--sm btn--black" data-bo="apercu" data-arg="groupe">Voir comme ce groupe</button>
          </div>
          <div class="bo-new">
            <input type="text" id="bo-apercu-client" placeholder="N° de client">
            <button type="button" class="btn btn--sm btn--black" data-bo="apercu" data-arg="client">Voir comme ce client</button>
          </div>
        </div>`;
    }

    const GROUPES_ADMIN = [
      ['Pilotage', [['accueil', '📊'], ['commandes', '🧾'], ['clients', '👥'], ['adhesions', '✉️'], ['rendezvous', '📅'], ['besoins', '💡'], ['caisses', '🖥️']]],
      ['Vitrine & ventes', [['pageaccueil', '🏠'], ['promos', '🔥'], ['preeng', '🎟️'], ['offres', '📧']]],
      ['Catalogue', [['onglets', '🗂️'], ['produits', '📦'], ['autorisations', '🔐'], ['groupes', '🧩'], ['prix', '💶'], ['fob', '🚢']]],
      ['Réglages', [['reglages', '⚙️'], ['apercu', '👁️']]]
    ];
    const classes = new Set(GROUPES_ADMIN.flatMap(g => g[1].map(x => x[0])));
    Object.keys(vues).filter(k => !classes.has(k)).forEach(k => GROUPES_ADMIN[3][1].push([k, '•']));
    const titreVue = vues[bo.vue] || (bo.vue === 'liste' ? 'Liste de produits' : 'Administration');
    app.innerHTML = `
      <div class="bo-shell">
        <aside class="bo-side" aria-label="Menu de l'administration">
          <div class="bo-side__tete"><strong>Administration</strong>${admin.email && !apercuSansConnexion() ? `<small>${esc(admin.email)}</small>` : '<small>Mode démonstration</small>'}</div>
          <nav class="bo-side__nav">${GROUPES_ADMIN.map(([g, l]) => `
            <p class="bo-side__groupe">${g}</p>
            ${l.filter(([k]) => vues[k]).map(([k, ic]) => `<button type="button" class="bo-side__lien" data-bo="vue" data-arg="${k}" aria-current="${k === bo.vue ? 'page' : 'false'}"><span aria-hidden="true">${ic}</span>${esc(vues[k])}</button>`).join('')}`).join('')}
          </nav>
          <details class="bo-side__outils">
            <summary>🛠️ Outils</summary>
            <a href="#/admin/sourcing" class="bo-side__lien">📱 Sourcing rapide</a>
            <button type="button" class="bo-side__lien" data-bo="xl-export">⬇️ Exporter (Excel / PDF)</button>
            <label class="bo-side__lien bo-file">⬆️ Importer un Excel<input type="file" accept=".xlsx,.xls,.csv" data-bofile="excel"></label>
            <button type="button" class="bo-side__lien" data-bo="telecharger">💾 Télécharger les réglages</button>
            <label class="bo-side__lien bo-file">📂 Importer des réglages<input type="file" accept="application/json,.json" data-bofile="import"></label>
            <button type="button" class="bo-side__lien bo-side__lien--danger" data-bo="reset">↺ Réinitialiser</button>
          </details>
          ${admin.email && !apercuSansConnexion() ? '<button type="button" class="bo-side__deco" data-bo="deconnexion">Se déconnecter</button>' : ''}
        </aside>
        <main class="bo-main">
          <header class="bo-main__tete">
            <h1>${esc(titreVue)}</h1>
            ${admin.session ? '' : '<span class="bo-badge-demo" title="Les réglages sont enregistrés dans ce navigateur. Connecté, ils sont enregistrés dans Supabase et appliqués à tous les clients.">Démo · enregistré dans ce navigateur</span>'}
          </header>
          ${contenu}
        </main>
      </div>`;
    if (bo.hautPage) { bo.hautPage = false; window.scrollTo(0, 0); }
    if (bo.ancre) { const a = bo.ancre; bo.ancre = null; requestAnimationFrame(() => document.getElementById(a)?.scrollIntoView({ block: 'start' })); }
  }

  /* ---------- Glisser-déposer (souris et doigt, pointer events) ----------
     - produit : changer l'ordre dans l'onglet, ou le lâcher sur un onglet de gauche pour l'y ajouter ;
     - onglet : changer l'ordre du menu.
     Les flèches restent disponibles (clavier, lecteurs d'écran). */
  let glisse = null;

  function debutGlisser(e) {
    const poignee = e.target.closest('.bo-grip');
    if (!poignee || (e.button !== undefined && e.button !== 0)) return;
    const item = poignee.closest('[data-drag]');
    if (!item) return;
    e.preventDefault();
    const r = item.getBoundingClientRect();
    const fantome = item.cloneNode(true);
    fantome.classList.add('bo-ghost');
    Object.assign(fantome.style, { width: r.width + 'px', left: r.left + 'px', top: r.top + 'px' });
    document.body.appendChild(fantome);
    item.classList.add('is-dragging');
    document.body.classList.add('is-glisse');
    glisse = { item, liste: item.parentElement, fantome, dy: e.clientY - r.top, dx: e.clientX - r.left, type: item.dataset.drag, cible: null, y: e.clientY, x: e.clientX };
    glisse.boucle = requestAnimationFrame(defilerAuto);
  }

  /** Défilement automatique près des bords de l'écran. */
  function defilerAuto() {
    if (!glisse) return;
    const marge = 90, h = window.innerHeight;
    if (glisse.y < marge) window.scrollBy(0, -Math.ceil((marge - glisse.y) / 6));
    else if (glisse.y > h - marge) window.scrollBy(0, Math.ceil((glisse.y - (h - marge)) / 6));
    placerGlisse();
    glisse.boucle = requestAnimationFrame(defilerAuto);
  }

  function placerGlisse() {
    const { item, liste, x, y } = glisse;
    // Produit lâché au-dessus d'un onglet de la colonne de gauche ?
    if (glisse.type === 'produit') {
      const sous = document.elementFromPoint(x, y)?.closest('[data-drop-onglet]');
      const cible = sous && sous.dataset.dropOnglet !== bo.onglet ? sous : null;
      if (cible !== glisse.cible) {
        glisse.cible?.classList.remove('is-drop');
        cible?.classList.add('is-drop');
        glisse.cible = cible;
      }
      if (cible) return;
    }
    const freres = [...liste.querySelectorAll(':scope > [data-drag]')].filter(el => el !== item);
    // Photos (grille) : avant / après la vignette la plus proche du doigt
    if (glisse.type === 'photo') {
      let best = null, dmin = Infinity;
      freres.forEach(el => { const b = el.getBoundingClientRect(); const d = Math.hypot(x - (b.left + b.width / 2), y - (b.top + b.height / 2)); if (d < dmin) { dmin = d; best = el; } });
      if (!best) return;
      const b = best.getBoundingClientRect();
      if (x < b.left + b.width / 2) { if (item.nextElementSibling !== best) liste.insertBefore(item, best); }
      else if (best.nextElementSibling !== item) best.after(item);
      return;
    }
    // Sinon : nouvelle place dans la liste (avant le premier élément dont le milieu est sous le doigt)
    const apres = freres.find(el => { const b = el.getBoundingClientRect(); return y < b.top + b.height / 2; });
    if (apres) { if (item.nextElementSibling !== apres) liste.insertBefore(item, apres); }
    else if (freres.length && freres[freres.length - 1].nextElementSibling !== item) freres[freres.length - 1].after(item);
  }

  function bougerGlisser(e) {
    if (!glisse) return;
    e.preventDefault();
    glisse.x = e.clientX; glisse.y = e.clientY;
    glisse.fantome.style.top = (e.clientY - glisse.dy) + 'px';
    if (glisse.type === 'photo') glisse.fantome.style.left = (e.clientX - glisse.dx) + 'px';
    placerGlisse();
  }

  function finGlisser() {
    if (!glisse) return;
    const { item, liste, fantome, type, cible } = glisse;
    cancelAnimationFrame(glisse.boucle);
    fantome.remove();
    item.classList.remove('is-dragging');
    document.body.classList.remove('is-glisse');
    cible?.classList.remove('is-drop');
    glisse = null;
    const ids = [...liste.querySelectorAll(':scope > [data-drag]')].map(el => el.dataset.id);
    if (type === 'produit' && cible) {
      const t = pres.onglets.find(x => x.id === cible.dataset.dropOnglet);
      const ref = item.dataset.id, p = produitsParRef.get(ref);
      if (t.rayon && p?.rayon === t.rayon || (t.refs || []).includes(ref)) toast(`Déjà dans « ${t.nom} »`);
      else {
        t.refs = [...(t.refs || []), ref];
        pres.ordre[t.id] = [ref, ...produitsOnglet(t).map(x => x.ref).filter(r => r !== ref)];
        toast(`Ajouté en tête de « ${t.nom} »`);
      }
    } else if (type === 'produit') {
      pres.ordre[bo.onglet] = ids;
    } else if (type === 'onglet') {
      pres.onglets = ids.map(id => pres.onglets.find(o => o.id === id)).filter(Boolean);
    } else if (type === 'photo') {
      const rg = reglageModifiable(bo.ref);
      const avant = rg.photos ? [...rg.photos] : [...(produitsParRef.get(bo.ref).photos || [])];
      rg.photos = ids.map(i => avant[+i]).filter(Boolean);
    }
    sauverPresentation(); appliquerReglages(); construireNavigation(); rendreAdmin();
  }

  /** Recherche dans le back-office : seuls les résultats sont redessinés (le champ garde le focus). */
  function rechercheAdmin(champ) {
    if (champ.dataset.boq === 'aut') { bo.autQ = champ.value; const r = $('#aut-res'); if (r) r.innerHTML = resultatsAut(bo.autQ); return; }
    bo.q = champ.value;
    const cible = $('#bo-res');
    if (cible) cible.innerHTML = champ.dataset.boq === 'ajout' ? resultatsRecherche(bo.q, 'prod-ajouter', 'Ajouter') : resultatsRecherche(bo.q, 'prod-edit', 'Régler');
  }

  function deplacer(tableau, i, j) { const [x] = tableau.splice(i, 1); tableau.splice(j, 0, x); }

  function actionAdmin(action, arg, el) {
    const o = pres.onglets.find(x => x.id === bo.onglet);
    if (['vue', 'liste', 'prod-edit', 'grp-sel'].includes(action)) bo.hautPage = true;
    const ordreCourant = () => produitsOnglet(o).map(p => p.ref);
    switch (action) {
      case 'vue': bo.vue = arg; bo.q = ''; break;
      case 'onglet-sel': bo.onglet = arg; bo.q = ''; break;
      case 'onglet-up': case 'onglet-down': {
        const i = pres.onglets.findIndex(x => x.id === arg);
        deplacer(pres.onglets, i, i + (action === 'onglet-up' ? -1 : 1)); break;
      }
      case 'onglet-new': {
        const nom = $('#bo-new-onglet').value.trim();
        if (!nom) return toast('Donnez un nom au rayon');
        const id = 'o-' + normaliser(nom).replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '') + '-' + Date.now().toString(36).slice(-4);
        pres.onglets.push({ id, nom, refs: [] });
        bo.onglet = id; toast(`Rayon « ${nom} » créé`); break;
      }
      case 'onglet-del':
        pres.onglets = pres.onglets.filter(x => x.id !== arg); delete pres.ordre[arg];
        bo.onglet = pres.onglets[0]?.id; toast('Onglet supprimé'); break;
      case 'prod-up': case 'prod-down': case 'prod-top': {
        const liste = ordreCourant(), i = liste.indexOf(arg);
        deplacer(liste, i, action === 'prod-top' ? 0 : i + (action === 'prod-up' ? -1 : 1));
        pres.ordre[o.id] = liste; break;
      }
      case 'prod-ajouter':
        if (!(o.refs || []).includes(arg) && !(o.rayon && produitsParRef.get(arg)?.rayon === o.rayon)) {
          o.refs = [...(o.refs || []), arg];
          pres.ordre[o.id] = [arg, ...ordreCourant().filter(r => r !== arg)]; // ajouté en tête
          toast('Produit ajouté en tête de l\'onglet');
        } else toast('Ce produit est déjà dans l\'onglet');
        break;
      case 'prod-retirer':
        o.refs = (o.refs || []).filter(r => r !== arg); toast('Produit retiré de l\'onglet'); break;
      case 'prod-edit': bo.vue = 'produits'; bo.ref = arg; break;
      case 'prod-edit-prix': bo.vue = 'produits'; bo.ref = arg; bo.ancre = 'bo-s-prix'; break;
      case 'tuile': bo.vue = arg; if (el?.dataset.filtre) bo.filtrePrix = el.dataset.filtre; break;
      case 'prix-filtre': bo.filtrePrix = arg; break;
      case 'grilles-suivi-filtre': admin.suiviFiltre = arg; break;
      case 'fc-importer': importerFichierClient(arg).then(toast, e => { admin.cptRapport = `<p class="ko">✗ Import impossible : ${esc(e.message)}</p>`; rendreAdmin(); }); break;
      case 'fc-telecharger': lireFichierClient(arg).then(f => { const a = document.createElement('a'); a.href = URL.createObjectURL(f); a.download = f.name; a.click(); setTimeout(() => URL.revokeObjectURL(a.href), 5000); }, e => toast('Téléchargement impossible : ' + e.message)); return;
      case 'fc-supprimer': if (!confirm('Supprimer ce fichier clients stocké ? Les comptes déjà importés restent en place.')) return;
        supabaseAdmin().then(sb => sb.storage.from(BUCKET_CLIENTS).remove([arg])).then(({ error }) => { toast(error ? 'Suppression impossible : ' + error.message : 'Fichier supprimé'); chargerFichiersClients(); }); return;
      case 'grilles-suivi-maj': chargerSuiviGrilles(true); break;
      case 'liste': bo.vue = 'liste'; bo.liste = arg; break;
      // Photos du produit
      case 'ph-first': case 'ph-left': case 'ph-right': case 'ph-del': {
        const rg = reglageModifiable(bo.ref), p = produitsParRef.get(bo.ref);
        const liste = rg.photos ? [...rg.photos] : [...(p.photos || [])];
        const i = +arg;
        if (action === 'ph-del') { liste.splice(i, 1); toast('Photo supprimée'); }
        else deplacer(liste, i, action === 'ph-first' ? 0 : i + (action === 'ph-left' ? -1 : 1));
        rg.photos = liste; break;
      }
      case 'ph-url': {
        const u = $('#bo-ph-url').value.trim();
        if (!/^https:\/\//.test(u)) return toast('Adresse https:// attendue');
        const rg = reglageModifiable(bo.ref);
        rg.photos = [...(rg.photos || produitsParRef.get(bo.ref).photos || []), u]; toast('Photo ajoutée'); break;
      }
      case 'ph-reset': delete reglageModifiable(bo.ref).photos; toast('Photos de l\'ERP rétablies'); break;
      // Bannière du rayon
      case 'ban-url': {
        const u = $('#bo-ban-url').value.trim();
        if (!/^https:\/\//.test(u)) return toast('Adresse https:// attendue');
        o.banniere = u; toast('Photo du rayon changée'); break;
      }
      case 'ban-reset': delete o.banniere; toast('Photo d\'origine rétablie'); break;
      case 'mv-modele': modeleMinimums(bo.mvGrille); return;
      case 'px-modele': modelePrix(bo.pxGrille || '*'); return;
      case 'cif-modele': modeleCif(); return;
      case 'fob-nouveau': bo.fobForm = fobVide(); break;
      case 'cmd-ouvrir': admin.cmdOuverte = admin.cmdOuverte === arg ? null : arg; break;
      case 'cmd-recharger': admin.commandesChargees = false; break;
      case 'cmd-export': exporterCommandesErp(); return;
      case 'cmd-notif': {
        const emails = String($('#cmd-notif')?.value || '').split(/[\s,;]+/).map(x => x.trim()).filter(x => /^[^\s@]+@[^\s@]+\.[a-z]{2,}$/i.test(x));
        admin.cmdNotif = emails.join(', ');
        if (!admin.session) { toast('Aperçu : connectez-vous pour enregistrer'); break; }
        supabaseAdmin().then(sb => sb.from('site_reglages').upsert({ cle: 'commandes_notification', valeur: { emails } }))
          .then(({ error }) => toast(error ? 'Erreur : ' + error.message : `${emails.length} adresse${emails.length > 1 ? 's' : ''} prévenue${emails.length > 1 ? 's' : ''} à chaque commande`));
        break;
      }
      case 'of-nouvelle': bo.offre = offreVide(); admin.offreApercu = null; admin.offreDest = null; break;
      case 'of-ouvrir': { const x = (admin.offres || []).find(y => y.id === arg); if (x) { bo.offre = { ...offreVide(), ...x, lignes: [...(x.lignes || [])], categories: [...(x.categories || [])] }; admin.offreApercu = null; compterDestinataires(); } bo.hautPage = true; break; }
      case 'of-ajouter': {
        const v = $('#of-ajout')?.value.trim(); if (!v) return;
        const p = produitsParRef.get(v) || produitsParRef.get(v.toUpperCase()) || data.produits.find(x => chiffres(x.ean) === chiffres(v) && chiffres(v));
        if (!p) return toast('Produit introuvable : ' + v);
        if (bo.offre.lignes.some(l => l.ref === p.ref)) return toast('Déjà dans l\'offre');
        bo.offre.lignes.push(ligneOffre(p)); break;
      }
      case 'of-panier': {
        // Reprend le panier en cours (colis / palette) comme panier prêt à commander
        const l = [...panier].filter(([cle, q]) => q > 0 && ['colis', 'palette'].includes(cle.split('|')[1])).map(([cle, q]) => {
          const [ref, type] = cle.split('|'); const p = produitsParRef.get(ref); return p ? { ...ligneOffre(p), type, qte: q } : null; }).filter(Boolean);
        if (!l.length) return toast('Votre panier est vide : ajoutez des produits sur le site, puis revenez ici');
        bo.offre.lignes = l; bo.offre.mode = 'panier'; toast(`${l.length} ligne${l.length > 1 ? 's' : ''} reprise${l.length > 1 ? 's' : ''} du panier`); break;
      }
      case 'of-retirer': bo.offre.lignes.splice(+arg, 1); break;
      case 'pe-ajouter': {
        const vs = ($('#pe-ajout')?.value || '').split(/[\s,;]+/).filter(Boolean); let n = 0;
        vs.forEach(v => { const p = produitsParRef.get(v) || produitsParRef.get(v.toUpperCase()) || data.produits.find(x => chiffres(x.ean) === chiffres(v) && chiffres(v));
          if (!p) return toast('Produit introuvable : ' + v); if (bo.preeng.lignes.some(l => l.ref === p.ref)) return; bo.preeng.lignes.push({ ref: p.ref, prix: null, min: 1 }); n++; });
        if (n) toast(`${n} produit${n > 1 ? 's' : ''} ajouté${n > 1 ? 's' : ''}`); break;
      }
      case 'pe-retirer': bo.preeng.lignes.splice(+arg, 1); break;
      case 'pr-ajouter': {
        const vs = ($('#pr-ajout')?.value || '').split(/[\s,;]+/).filter(Boolean); let n = 0;
        vs.forEach(v => { const p = produitsParRef.get(v) || produitsParRef.get(v.toUpperCase()) || data.produits.find(x => chiffres(x.ean) === chiffres(v) && chiffres(v));
          if (!p) return toast('Produit introuvable : ' + v); if (bo.promo.lignes.some(l => l.ref === p.ref)) return; bo.promo.lignes.push({ ref: p.ref, remise: null, prix: null }); n++; });
        if (n) toast(`${n} produit${n > 1 ? 's' : ''} ajouté${n > 1 ? 's' : ''}`); break;
      }
      case 'pr-remise-tous': { const r = Math.round(+$('#pr-remise-tous')?.value || 0); if (!(r > 0 && r < 91)) return toast('Remise entre 1 et 90 %'); bo.promo.lignes.forEach(l => { l.remise = r; l.prix = null; }); break; }
      case 'pr-retirer': bo.promo.lignes.splice(+arg, 1); break;
      case 'acc-haut': case 'acc-bas': { const [pth, i] = arg.split('|'); const l = lirePath(brouillonAccueil(), pth), j = +i + (action === 'acc-haut' ? -1 : 1);
        if (j < 0 || j >= l.length) return; [l[+i], l[j]] = [l[j], l[+i]]; break; }
      case 'acc-suppr': { const [pth, i] = arg.split('|'); lirePath(brouillonAccueil(), pth).splice(+i, 1); break; }
      case 'acc-ajout': brouillonAccueil()[arg].cartes.push(arg === 'marques' ? { nom: 'Nouvelle marque', lien: '' } : arg === 'collections' ? { titre: 'Nouvelle collection', fond: '#111111', texte: '#FFFFFF', lien: '' } : { titre: 'Nouvelle carte', couleur: 'noir', lien: '' }); break;
      case 'acc-aller': document.getElementById('acc-' + arg)?.scrollIntoView({ behavior: 'smooth', block: 'start' }); return;
      case 'acc-apercu': pres.accueil = JSON.parse(JSON.stringify(brouillonAccueil())); sauverPresentation(); window.open(location.pathname + '#/', '_blank'); toast('Aperçu ouvert dans un nouvel onglet (ce navigateur seulement)'); return;
      case 'acc-publier': publierAccueil().catch(e => toast(e.message)); return;
      case 'acc-defaut': if (!confirm('Revenir à l\'accueil d\'origine ? (il faudra publier pour l\'appliquer aux clients)')) return; bo.accueil = JSON.parse(JSON.stringify(accueilDefaut())); break;
      case 'pr-nouvelle': bo.promo = promoVide(); break;
      case 'pr-ouvrir': { const x = (admin.promos || []).find(y => y.id === arg); if (x) bo.promo = { ...promoVide(), ...x, lignes: (x.lignes || []).map(l => ({ ...l })), groupes: [...(x.groupes || [])] }; break; }
      case 'pr-enregistrer': enregistrerPromo().then(() => toast('Offre enregistrée')).catch(e => toast(e.message)); return;
      case 'pe-nouvelle': bo.preeng = preengVide(); break;
      case 'pe-ouvrir': { const x = (admin.preengs || []).find(y => y.id === arg); if (x) bo.preeng = { ...preengVide(), ...x, lignes: (x.lignes || []).map(l => ({ ...l })), groupes: [...(x.groupes || [])] }; break; }
      case 'pe-enregistrer': enregistrerPreeng().then(() => toast('Collection enregistrée')).catch(e => toast(e.message)); return;
      case 'pe-export': exporterEngagements().catch(e => toast(e.message)); return;
      case 'of-enregistrer': enregistrerOffre().then(() => { toast(admin.session ? 'Offre enregistrée' : 'Offre gardée dans ce navigateur (aperçu)'); sauverPresentation(); rendreAdmin(); }).catch(e => toast(e.message)); return;
      case 'of-apercu': if (!admin.session) return toast('Aperçu disponible une fois connecté sur le site en ligne');
        enregistrerOffre().then(() => appelOffre('apercu', { categorie: bo.offre.categories[0] })).then(j => { admin.offreApercu = j.html; rendreAdmin(); }).catch(e => toast(e.message)); return;
      case 'of-test': { const em = $('#of-test')?.value.trim(); if (!admin.session) return toast('Test possible une fois connecté sur le site en ligne');
        enregistrerOffre().then(() => appelOffre('test', { email: em, categorie: bo.offre.categories[0] })).then(() => toast('E-mail de test envoyé à ' + em)).catch(e => toast(e.message)); return; }
      case 'of-envoyer': envoyerOffre(); return;
      case 'fob-editer': { const p = produitsParRef.get(arg); bo.fobForm = p ? fobDepuisProduit(p) : { ...fobVide(), ...(pres.fobProduits?.[arg] || {}) }; bo.hautPage = true; break; }
      case 'fob-modele': modeleFob(); return;
      case 'fob-enregistrer': {
        const r = nettoyerFob(bo.fobForm || {});
        if (!r.reference) return toast('Référence obligatoire');
        if (!r.designation && !produitsParRef.has(r.reference)) return toast('Désignation obligatoire pour un nouveau produit');
        enregistrerFob([r]).then(err => { toast(err ? 'Réglage local seulement : ' + err : err === null ? 'Enregistré dans ce navigateur (aperçu)' : 'Produit Direct Usine enregistré'); bo.fobForm = fobDepuisProduit(produitsParRef.get(r.reference)); sauverPresentation(); rendreAdmin(); });
        return;
      }
      case 'car-ajout': { const l = carrouselCourant(); if (l.length >= 8) return; l.push(arg === 'produit' ? { type: 'produit', cible: '', couleur: 'rouge' } : { type: 'collection', cible: collectionsCarrousel()[0]?.lien || '', couleur: 'noir' }); sauverCarrousel(l); break; }
      case 'car-suppr': { const l = carrouselCourant(); l.splice(+arg, 1); sauverCarrousel(l.length ? l : []); break; }
      case 'car-haut': case 'car-bas': { const l = carrouselCourant(), i = +arg, j = action === 'car-haut' ? i - 1 : i + 1; if (j < 0 || j >= l.length) return; [l[i], l[j]] = [l[j], l[i]]; sauverCarrousel(l); break; }
      // Ports et catégories
      case 'port-new': {
        const nom = $('#bo-new-port').value.trim();
        if (!nom) return toast('Donnez un nom au port');
        const id = normaliser(nom).replace(/[^a-z0-9]+/g, '-');
        if (data.fob.ports.some(x => x.id === id)) return toast('Ce port existe déjà');
        pres.ports = [...(pres.ports || []), { id, nom, pays: $('#bo-new-port-pays').value.trim() }];
        toast(`Port ${nom} ajouté`); break;
      }
      case 'port-del':
        pres.ports = (pres.ports || []).filter(x => x.id !== arg);
        data.fob.ports = data.fob.ports.filter(x => x.id !== arg); toast('Port supprimé'); break;
      case 'cat-new': {
        const c = $('#bo-new-cat').value.trim().toUpperCase();
        if (!c) return;
        if (!pres.categoriesClients.includes(c)) pres.categoriesClients = [...pres.categoriesClients, c];
        toast(`Catégorie ${c} ajoutée`); break;
      }
      case 'telecharger':
        telechargerFichier('presentation.json', new Blob([JSON.stringify(pres, null, 2)], { type: 'application/json' })); return;
      case 'xl-export': exporterAdminExcel(); return;
      case 'ia-source': ia.source = +arg; rendreAdmin(); return;
      case 'ia-preset': ia.preset = arg; if (arg === 'pack_marque' && !ia.marque) ia.marque = produitsParRef.get(bo.ref)?.marque || ''; rendreAdmin(); return;
      case 'ia-generer': genererImageIA(); return;
      case 'ia-ajouter': {
        const rg = reglageModifiable(bo.ref), l = rg.photos ? [...rg.photos] : [...(produitsParRef.get(bo.ref).photos || [])];
        if (arg === '0') l.unshift(ia.resultat); else l.push(ia.resultat);
        rg.photos = l; ia.resultat = null; toast(arg === '0' ? 'Image ajoutée en 1re photo' : 'Image ajoutée aux photos'); break;
      }
      case 'c-export': exporterClients(); return;
      case 'c-arch': bo.carch = arg; rendreAdmin(); return;
      case 'c-grpf': bo.cgrp = bo.cgrp === arg ? '' : arg; rendreAdmin(); return;
      case 'c-archiver': {
        const [num, choix] = arg.split(':');
        supabaseAdmin().then(sb => sb.rpc('admin_archiver_client', { p_num_client: num, p_choix: choix })).then(({ error }) => {
          toast(error ? 'Impossible' : choix === 'actif' ? 'Client réactivé' : choix === 'archive' ? 'Client archivé' : 'Règle des 36 mois rétablie');
          chargerClients(true);
        });
        return;
      }
      case 'cx-maj': admin.connecteurs = null; rendreAdmin(); return;
      case 'rdv-statut': {
        const [id, st] = arg.split(':');
        supabaseAdmin().then(sb => sb.from('site_rendez_vous').update({ statut: st, traite_par: admin.email, traite_le: new Date().toISOString() }).eq('id', +id))
          .then(({ error }) => toast(error ? 'Impossible : ' + error.message : st === 'confirme' ? 'Rendez-vous confirmé' : 'Rendez-vous annulé'))
          .finally(() => { admin.rdv = null; rendreAdmin(); });
        return;
      }
      case 'adh-statut': case 'adh-accepter': {
        const [id, st] = action === 'adh-accepter' ? [arg, 'acceptee'] : arg.split(':');
        const d = (admin.adhesions || []).find(x => String(x.id) === String(id));
        let num = null;
        if (action === 'adh-accepter') {
          num = (prompt(`N° client ERP de « ${d?.societe || ''} » (son e-mail ${d?.email || ''} lui servira à se connecter) :`) || '').trim();
          if (!num) return;
        }
        supabaseAdmin().then(async sb => {
          if (num) { const { error } = await sb.from('site_comptes').upsert({ num_client: num, email: d.email, maj_le: new Date().toISOString() }, { onConflict: 'num_client' }); if (error) throw error; }
          const { error } = await sb.from('site_demandes_adhesion').update({ statut: st, num_client: num || d?.num_client || null, traite_par: admin.email, traite_le: new Date().toISOString() }).eq('id', +id);
          if (error) throw error;
        }).then(() => toast(num ? `Compte ouvert : ${d.email} peut se connecter (client ${num})` : 'Statut mis à jour'), e => toast('Impossible : ' + e.message))
          .finally(() => { admin.adhesions = null; admin.clients = null; rendreAdmin(); });
        return;
      }
      case 'caisse-statut': {
        const [id, statut] = arg.split(':');
        supabaseAdmin().then(sb => sb.rpc('admin_caisse_statut', { p_id: +id, p_statut: statut })).then(({ error }) => {
          toast(error ? 'Impossible' : statut === 'active' ? 'Connexion validée : ventes récupérées cette nuit' : 'Connexion suspendue');
          admin.caisses = null; rendreAdmin();
        });
        return;
      }
      case 'besoins-export': {
        const l = besoinsClients();
        exporterExcel(`besoins-clients-${dateFichier()}.xlsx`, [{ nom: 'Besoins clients', titre: 'Besoins clients — achats', lignes: [['Référence', 'Désignation', 'Clients', 'Permanent chez', 'Alertes retour en stock', 'Forecast annuel (pcs)', 'Stock dispo', 'Arrivage (pcs)', 'Couverture (mois)'],
          ...l.map(b => [b.ref, b.p.designation, b.nbClients, b.permanents, b.alertes, b.forecast, b.p.stockDispo ?? '', b.p.arrivage?.qte ?? '', b.couverture == null ? '' : Math.round(b.couverture * 10) / 10])], largeurs: [14, 44, 8, 10, 10, 12, 10, 10, 10] }]);
        return;
      }
      case 'c-emails': exporterClients(true); return;
      case 'c-ref': exporterReferencement(arg); return;
      case 'c-apercu': {
        const c = (admin.clients || []).find(x => x.num_client === arg);
        clientApercu = { ...data.client, numClient: arg, categorie: c?.categorie || null, nom: c?.societe || '', libelle: `${c?.societe || 'client'} (${arg}, ${c?.categorie || 'sans groupe'})` };
        appliquerReglages(); majApercu(); location.hash = '#/';
        appliquerHistorique(arg).then(ok => { if (clientApercu?.numClient === arg) { router(); if (ok) toast(`Historique ERP chargé : ${historique.length} commande${historique.length > 1 ? 's' : ''}`); } });
        return;
      }
      case 'deconnexion': supabaseAdmin().then(sb => sb.auth.signOut()).finally(() => { admin.ok = null; admin.session = null; admin.email = null; location.hash = '#/'; }); return;
      case 'grp-new': {
        const nom = $('#bo-new-groupe').value.trim();
        if (!nom) return toast('Donnez un nom au groupe');
        const id = 'g-' + Date.now().toString(36);
        pres.groupes.push({ id, nom, refs: [], familles: [], visibilite: { restreint: true, categories: [], clients: [] } });
        bo.vue = 'groupes'; bo.groupe = id; break;
      }
      case 'grp-sel': bo.vue = 'groupes'; bo.groupe = arg; break;
      case 'aut-portee': bo.autPortee = arg; break;
      case 'aut-onglet': bo.autOnglet = arg; break;
      case 'aut-ouvrir': bo.autOuverts.has(arg) ? bo.autOuverts.delete(arg) : bo.autOuverts.add(arg); break;
      case 'aut-set': reglerAutorisation(el.dataset.type, el.dataset.valeur, arg); return;
      case 'grp-panier': case 'grp-new-panier': {
        let g = pres.groupes.find(x => x.id === bo.groupe);
        if (action === 'grp-new-panier') {
          const nom = $('#bo-new-groupe').value.trim() || `Panier du ${new Date().toLocaleDateString('fr-FR')}`;
          g = { id: 'g-' + Date.now().toString(36), nom, refs: [], familles: [], visibilite: { restreint: true, categories: [], clients: [] } };
          pres.groupes.push(g); bo.groupe = g.id;
        }
        const avant = (g.refs || []).length;
        g.refs = [...new Set([...(g.refs || []), ...refsPanier()])];
        toast(`${g.refs.length - avant} produit${g.refs.length - avant > 1 ? 's' : ''} ajouté${g.refs.length - avant > 1 ? 's' : ''} au groupe « ${g.nom} »`);
        break;
      }
      case 'grp-vers-panier': {
        const g = pres.groupes.find(x => x.id === bo.groupe);
        let n = 0;
        (g.refs || []).forEach(ref => { const p = produitsParRef.get(ref); if (p && peutAjouter(p, 'colis') && !panier.has(ref + '|colis')) { panier.set(ref + '|colis', ajusterColis(p, 1, 1)); n++; } });
        majPanier(); toast(`${n} produit${n > 1 ? 's' : ''} mis au panier (1 colis ou le minimum de vente)`); return;
      }
      case 'grp-del': pres.groupes = pres.groupes.filter(g => g.id !== arg); bo.groupe = null; toast('Groupe supprimé'); break;
      case 'apercu': {
        if (arg === 'client') {
          const n = $('#bo-apercu-client').value.trim();
          if (!n) return toast('Indiquez un n° de client');
          const fiche = (admin.clients || []).find(c => c.num_client === n);
          clientApercu = { ...data.client, numClient: n, categorie: fiche?.categorie || null, groupe: fiche?.groupe || null, libelle: 'client n° ' + n };
        } else if (arg === 'groupe') {
          const g = $('#bo-apercu-groupe').value;
          if (!g) return toast('Choisissez un groupe client');
          clientApercu = { ...data.client, numClient: null, categorie: null, groupe: g, libelle: 'groupe ' + libelleGroupe(g) };
        } else {
          const cat = arg.slice(4);
          clientApercu = { ...data.client, categorie: cat, numClient: null, groupe: null, libelle: 'catégorie ' + cat };
        }
        appliquerReglages(); majApercu(); location.hash = '#/';
        appliquerHistorique(clientApercu.numClient).then(() => router());
        return;
      }
      case 'copier': {
        const texte = JSON.stringify(pres, null, 2);
        navigator.clipboard?.writeText(texte).then(() => toast('Réglages copiés'), () => toast('Copie impossible dans ce navigateur'));
        return;
      }
      case 'reset':
        try { localStorage.removeItem(CLE_PRESENTATION); } catch { /* ignoré */ }
        fetch('presentation.json', { cache: 'no-cache' }).then(r => r.json()).catch(() => ({})).then(base => {
          chargerPresentation(base); appliquerReglages(); construireNavigation(); rendreAdmin(); toast('Réglages réinitialisés');
        });
        return;
      default: return;
    }
    sauverPresentation(); appliquerReglages(); construireNavigation(); rendreAdmin();
  }

  /* ---------- Admin : import des minimums de vente (MV) par grille ----------
     Fichier Excel ou CSV : Référence (ou EAN), Minimum (pcs), Pas (pcs) ; colonne « Grille » facultative.
     Valeurs arrondies au colis. Minimum vide ou 0 = règle supprimée pour ce produit. */
  /** Prix colis et palette saisis par l'admin : remise palette par défaut + import Excel par groupe. */
  function panneauPrix() {
    const cats = pres.categoriesClients;
    if (!bo.pxGrille || !(bo.pxGrille === '*' || cats.includes(bo.pxGrille))) bo.pxGrille = '*';
    const nb = c => Object.values(pres.prixSaisis?.[c] || {}).filter(v => v.colis != null || v.palette != null).length;
    return `<div class="panel">
      <h2 class="bo-h2">Prix colis et prix palette</h2>
      <p class="bo-hint">Le prix colis vient de l'ERP (grille du groupe). Vous pouvez le remplacer et saisir un vrai prix palette, produit par produit (fiche produit › Prix) ou en masse par Excel. Sans prix palette saisi, la palette = prix colis − la remise par défaut ci-dessous.</p>
      <div class="bo-grid2"><label class="bo-field">Remise palette par défaut (%)<input type="number" min="0" max="50" step="0.5" data-boc="remise-pal" value="${esc(String(remisePalette()))}"></label></div>
      <p class="bo-h3">Liste de prix : export et réimport Excel</p>
      <p class="bo-hint">1. Choisissez le groupe. 2. Exportez la liste de prix (prix ERP du jour + prix colis et palette appliqués). 3. Modifiez les prix dans Excel, puis réimportez le fichier. Seuls les prix modifiés sont enregistrés ; les autres continuent de suivre la grille ERP mise à jour chaque matin. Un prix remis à la valeur ERP (ou vidé) repasse sur l'ERP.</p>
      <div class="mv-import"><label class="bo-field">Groupe <select data-boc="px-grille"><option value="*" ${bo.pxGrille === '*' ? 'selected' : ''}>Tous les groupes · ${nb('*')}</option>${cats.map(c => `<option value="${esc(c)}" ${c === bo.pxGrille ? 'selected' : ''}>${esc(c)} · ${nb(c)} prix saisi${nb(c) > 1 ? 's' : ''}</option>`).join('')}</select></label></div>
      <div class="panel__row">
        <button type="button" class="btn btn--sm btn--outline" data-bo="px-modele">⬇ Exporter la liste de prix ${bo.pxGrille === '*' ? 'tous groupes' : esc(bo.pxGrille)} (Excel)</button>
        <label class="btn btn--sm btn--red file-btn">⬆ Réimporter la liste modifiée<input type="file" data-bofile="px" accept=".xlsx,.xls,.csv,.txt" hidden></label>
      </div>
      ${admin.pxRapport ? `<div class="report">${admin.pxRapport}</div>` : ''}
    </div>`;
  }
  /** Attend les grilles ERP (lea_prix en direct pour l'admin connecté). */
  async function attendreGrilles() {
    chargerGrilles();
    for (let i = 0; i < 200 && grillesErp?.chargement; i++) await new Promise(r => setTimeout(r, 150));
    return grillesErp;
  }
  /** Liste de prix d'un groupe : prix ERP, prix colis et palette appliqués (modifiables), à réimporter. */
  async function modelePrix(grille) {
    toast('Préparation de la liste de prix…');
    await attendreGrilles();
    const tous = grille === '*';
    const lignes = [['Groupe', 'Référence', 'EAN', 'Désignation', 'Pièces / colis', 'Pièces / palette', 'Stock dispo', 'Prix ERP colis HT', 'Prix colis HT', 'Prix palette HT', 'PVC TTC', 'Source']];
    data.produits.filter(p => !p.exemple && !p.fobSeulement).sort((a, b) => String(a.ref).localeCompare(String(b.ref))).forEach(p => {
      const v = saisi(grille, p.ref), erp = tous ? null : grillesErp?.prix?.[p.ref]?.[grille] ?? null;
      const colis = tous ? v.colis ?? null : prixGrille(p, grille).prix, pal = tous ? v.palette ?? null : palGrille(p, grille).prix;
      const src = v.colis != null || v.palette != null ? 'Saisi' : !tous && (saisi('*', p.ref).colis != null || saisi('*', p.ref).palette != null) ? 'Saisi tous groupes' : erp != null ? 'ERP' : 'Sans prix';
      lignes.push([tous ? '*' : grille, p.ref, chiffres(p.ean) || '', p.designation, p.piecesColis ?? '', p.piecesPalette ?? '', p.stockDispo ?? '', erp ?? '', colis ?? '', pal ?? '', p.pvc ?? '', src]);
    });
    exporterExcelFichier(`Liste_prix_${tous ? 'tous_groupes' : grille}_${dateFichier()}.xlsx`, [{ nom: 'Prix', titre: `Liste de prix · ${tous ? 'prix communs à tous les groupes' : 'groupe ' + grille}`, lignes,
      largeurs: [9, 12, 16, 40, 9, 9, 9, 12, 12, 12, 10, 14], saisie: ['Prix colis HT', 'Prix palette HT'],
      formats: { 'EAN': '@', 'Prix ERP colis HT': '#,##0.00 €', 'Prix colis HT': '#,##0.00 €', 'Prix palette HT': '#,##0.00 €', 'PVC TTC': '#,##0.00 €' },
      note: tous ? 'Prix communs à tous les groupes (passent avant les grilles ERP). Modifiez les colonnes en bleu puis réimportez dans l\'admin › Ports & clients. Case vide = on suit la grille ERP du groupe.'
        : 'Modifiez les colonnes en bleu (€ HT la pièce) puis réimportez dans l\'admin › Ports & clients. Seuls les prix modifiés sont enregistrés : un prix colis égal au prix ERP (ou une case vidée) repasse sur l\'ERP, qui reste mis à jour chaque matin. Prix palette vide ou égal au prix colis − remise par défaut = remise par défaut.' }]);
  }
  async function importerPrix(fichier) {
    const lignes = await lireTableur(fichier);
    const n = s => normaliser(String(s ?? '')).trim();
    const iTete = lignes.findIndex(l => (l || []).some(c => /^prix (colis|palette)/.test(n(c))));
    if (iTete < 0) throw new Error('colonnes « Prix colis HT » / « Prix palette HT » introuvables');
    const tete = lignes[iTete].map(n), col = re => tete.findIndex(h => re.test(h));
    const iRef = col(/^(reference|ref|code|article)/), iEan = col(/^(ean|gencod)/), iC = col(/^prix colis/), iP = col(/^prix palette/), iGr = col(/^(groupe|grille|categorie)/);
    if (iRef < 0 && iEan < 0) throw new Error('colonne « Référence » ou « EAN » introuvable');
    const parEan = new Map(data.produits.map(p => [chiffres(p.ean), p])), cats = new Set(['*', ...pres.categoriesClients]);
    const num = v => { const t = String(v ?? '').replace(/[€\s]/g, '').replace(',', '.'); if (!t) return null; const x = +t; return Number.isFinite(x) && x >= 0 ? Math.round(x * 100) / 100 : undefined; };
    const aEnvoyer = [], aSupprimer = [], inconnus = [], invalides = []; let inchanges = 0;
    await attendreGrilles();
    lignes.slice(iTete + 1).forEach(l => {
      if (!l || !l.some(c => String(c ?? '').trim())) return;
      const code = String(l[iRef] ?? '').trim(), ean = chiffres(l[iEan] ?? '');
      const p = (code && (produitsParRef.get(code) || produitsParRef.get(code.toUpperCase()))) || (ean && parEan.get(ean));
      if (!p) { if (code || ean) inconnus.push(code || ean); return; }
      const g = (iGr >= 0 && String(l[iGr] ?? '').trim()) || bo.pxGrille || '*';
      if (!cats.has(g)) { invalides.push(`${p.ref} (groupe ${g})`); return; }
      let c = iC >= 0 ? num(l[iC]) : null, pa = iP >= 0 ? num(l[iP]) : null;
      if (c === undefined || pa === undefined) { invalides.push(p.ref); return; }
      if (g !== '*') {
        // Prix égal à la grille ERP / à la remise par défaut : rien à forcer, l'ERP reste maître.
        const erp = grillesErp?.prix?.[p.ref]?.[g], commun = saisi('*', p.ref);
        const base = commun.colis ?? erp;
        if (c != null && base != null && Math.abs(c - base) < 0.005) c = null;
        const colisEff = c ?? base;
        const palDefaut = commun.palette ?? (colisEff == null ? null : Math.round(Math.round(colisEff * 100) * coefPal()) / 100);
        if (pa != null && palDefaut != null && Math.abs(pa - palDefaut) < 0.005) pa = null;
      }
      const avant = saisi(g, p.ref);
      if ((avant.colis ?? null) === c && (avant.palette ?? null) === pa) { inchanges++; return; }
      pres.prixSaisis = pres.prixSaisis || {}; const grp = (pres.prixSaisis[g] = pres.prixSaisis[g] || {});
      grp[p.ref] = { colis: c, palette: pa };
      if (c == null && pa == null) aSupprimer.push({ g, r: p.ref }); else aEnvoyer.push({ categorie: g, reference: p.ref, prix_colis: c, prix_palette: pa, maj: new Date().toISOString(), par: admin.email || null });
    });
    const erreurs = [];
    if (admin.session) {
      const sb = await supabaseAdmin();
      for (let i = 0; i < aEnvoyer.length; i += 500) { const { error } = await sb.from('site_prix').upsert(aEnvoyer.slice(i, i + 500)); if (error) erreurs.push(error.message); }
      const parG = new Map(); aSupprimer.forEach(x => parG.set(x.g, [...(parG.get(x.g) || []), x.r]));
      for (const [g, refs] of parG) for (let i = 0; i < refs.length; i += 300) { const { error } = await sb.from('site_prix').delete().eq('categorie', g).in('reference', refs.slice(i, i + 300)); if (error) erreurs.push(error.message); }
    }
    admin.pxRapport = `<p>✓ ${aEnvoyer.length} prix modifié${aEnvoyer.length > 1 ? 's' : ''}, ${aSupprimer.length} remis au prix ERP, ${inchanges} inchangé${inchanges > 1 ? 's' : ''}.</p>`
      + (invalides.length ? `<p class="ko">✗ ${invalides.length} ligne${invalides.length > 1 ? 's' : ''} ignorée${invalides.length > 1 ? 's' : ''} (prix ou groupe invalide) : ${esc(invalides.slice(0, 10).join(', '))}${invalides.length > 10 ? '…' : ''}</p>` : '')
      + (inconnus.length ? `<p class="ko">✗ ${inconnus.length} référence${inconnus.length > 1 ? 's' : ''} inconnue${inconnus.length > 1 ? 's' : ''} : ${esc(inconnus.slice(0, 12).join(', '))}${inconnus.length > 12 ? '…' : ''}</p>` : '')
      + (erreurs.length ? `<p class="ko">✗ Supabase : ${esc(erreurs[0])}</p>` : !admin.session ? '<p class="ko">Aperçu sans connexion : prix gardés dans ce navigateur seulement.</p>' : '<p>Enregistré dans Supabase : appliqué sur le site, dans les commandes et dans les offres.</p>');
    return `Prix importés : ${aEnvoyer.length}`;
  }
  function panneauImportMinimums() {
    const cats = pres.categoriesClients;
    if (!bo.mvGrille || !cats.includes(bo.mvGrille)) bo.mvGrille = cats[0] || '';
    const nb = c => Object.keys(pres.minimums?.[c] || {}).length;
    return `<div class="panel">
      <h2 class="bo-h2">Minimums de vente · import par grille</h2>
      <p class="bo-hint">1. Choisissez la grille. 2. Téléchargez le modèle (tous les produits, avec les minimums actuels). 3. Remplissez « Minimum (pcs) » et « Pas (pcs) », puis importez. Colonne « Grille » facultative : si elle est remplie, elle prime sur la grille choisie. Minimum vide ou 0 = vente au colis normale. Valeurs arrondies au colis entier.</p>
      <div class="mv-import">
        <label class="bo-field">Grille <select data-boc="mv-grille">${cats.map(c => `<option value="${esc(c)}" ${c === bo.mvGrille ? 'selected' : ''}>${esc(c)} · ${nb(c)} minimum${nb(c) > 1 ? 's' : ''}</option>`).join('')}</select></label>
        <label class="bo-check mv-import__remplacer"><input type="checkbox" data-boc="mv-remplacer" ${bo.mvRemplacer ? 'checked' : ''}> <span>Remplacer tous les minimums de la grille (les produits absents du fichier repassent au colis)</span></label>
      </div>
      <div class="panel__row">
        <button type="button" class="btn btn--sm btn--outline" data-bo="mv-modele">⬇ Modèle ${esc(bo.mvGrille)} (Excel)</button>
        <label class="btn btn--sm btn--red file-btn">⬆ Importer le fichier<input type="file" data-bofile="mv" accept=".xlsx,.xls,.csv,.txt" hidden></label>
      </div>
      ${admin.mvRapport ? `<div class="report">${admin.mvRapport}</div>` : ''}
    </div>`;
  }
  /* ---------- Admin : offres par e-mail (campagnes vers les groupes de clients) ---------- */
  const offreVide = () => ({ id: null, titre: '', accroche: '', intro: '', categories: [], lignes: [], valide_jusqu: '', mode: 'offre' });
  /* ---------- Commandes web (site_commandes) ---------- */
  const STATUTS_CMD = { nouvelle: 'Nouvelle', en_cours: 'En cours', saisie_erp: 'Saisie dans l\'ERP', livree: 'Livrée', annulee: 'Annulée' };
  async function chargerCommandesAdmin() {
    admin.commandesChargees = true;
    if (!admin.session) { admin.commandes = []; return rendreAdmin(); }
    const sb = await supabaseAdmin();
    let q = sb.from('site_commandes').select('*').order('cree_le', { ascending: false }).limit(300);
    if (admin.cmdFiltre && admin.cmdFiltre !== 'toutes') q = q.eq('statut', admin.cmdFiltre);
    const [{ data }, { data: r }] = await Promise.all([q, sb.from('site_reglages').select('valeur').eq('cle', 'commandes_notification').maybeSingle()]);
    admin.commandes = data || [];
    admin.cmdNotif = (r?.valeur?.emails || []).join(', ');
    rendreAdmin();
  }
  const libType = t => ({ colis: 'colis', palette: 'pal', truck: 'pal Truck', cif: 'pal CIF', camion: 'camion' }[t] || t);
  function vueCommandesAdmin() {
    const l = admin.commandes || [], ouv = l.find(c => c.id === admin.cmdOuverte);
    const nb = st => l.filter(c => c.statut === st).length;
    return `
      <div class="panel">
        <h2 class="bo-h2">Commandes passées sur le site</h2>
        <p class="bo-hint">Chaque commande validée par un client arrive ici, avec ses prix recalculés sur la grille de son groupe. Exportez les nouvelles commandes pour les saisir dans l'ERP, puis passez-les en « Saisie dans l'ERP ».</p>
        ${admin.session ? '' : '<p class="bo-hint"><strong>Aperçu :</strong> connectez-vous à l\'admin pour voir les vraies commandes.</p>'}
        <div class="bo-inline">
          <select data-boc="cmd-filtre">${['toutes', ...Object.keys(STATUTS_CMD)].map(k => `<option value="${k}" ${(admin.cmdFiltre || 'toutes') === k ? 'selected' : ''}>${k === 'toutes' ? 'Toutes les commandes' : STATUTS_CMD[k]}</option>`).join('')}</select>
          <button type="button" class="btn btn--sm btn--red" data-bo="cmd-export" ${l.length ? '' : 'disabled'}>📊 Exporter pour l'ERP (${admin.cmdFiltre && admin.cmdFiltre !== 'toutes' ? l.length : nb('nouvelle')} commande${(admin.cmdFiltre && admin.cmdFiltre !== 'toutes' ? l.length : nb('nouvelle')) > 1 ? 's' : ''})</button>
          <button type="button" class="btn btn--sm btn--outline" data-bo="cmd-recharger">↻ Actualiser</button>
        </div>
        ${l.length ? `<div class="table-wrap"><table class="table"><thead><tr><th>N°</th><th>Date</th><th>Client</th><th>Panier</th><th>Livraison</th><th>Total HT</th><th>État</th><th></th></tr></thead><tbody>
          ${l.map(c => `<tr${c.id === admin.cmdOuverte ? ' class="is-sel"' : ''}><td><strong>${esc(c.numero)}</strong></td><td><small>${new Date(c.cree_le).toLocaleString('fr-FR', { dateStyle: 'short', timeStyle: 'short', timeZone: 'Europe/Paris' })}</small></td>
            <td>${esc(c.societe || '')}<br><small>${esc(c.num_client)} · ${esc(c.categorie || '')}</small></td><td><small>${esc(c.libelle || c.panier || '')}<br>${(c.lignes || []).length} ligne${(c.lignes || []).length > 1 ? 's' : ''}</small></td>
            <td><small>${c.date_livraison ? fmtJour(c.date_livraison) : 'à confirmer'}${c.heure_min ? `<br>${esc(c.heure_min)}–${esc(c.heure_max || '')}` : ''}${c.hayon != null ? ` · hayon ${c.hayon ? 'oui' : 'non'}` : ''}</small></td>
            <td><strong>${prix(+c.total_ht)}</strong></td>
            <td><select data-boc="cmd-statut" data-arg="${esc(c.id)}">${Object.entries(STATUTS_CMD).map(([k, v]) => `<option value="${k}" ${c.statut === k ? 'selected' : ''}>${v}</option>`).join('')}</select>${c.exporte_le ? '<br><small>exportée</small>' : ''}</td>
            <td><button type="button" class="bo-link" data-bo="cmd-ouvrir" data-arg="${esc(c.id)}">${c.id === admin.cmdOuverte ? 'Fermer' : 'Détail'}</button></td></tr>`).join('')}
        </tbody></table></div>` : `<p class="bo-hint">Aucune commande${admin.cmdFiltre && admin.cmdFiltre !== 'toutes' ? ' dans cet état' : ' pour l\'instant'}.</p>`}
        ${ouv ? `<div class="panel" style="margin-top:14px"><h3 class="bo-h3">Commande ${esc(ouv.numero)} · ${esc(ouv.societe || ouv.num_client)}</h3>
          <p class="bo-hint">Passée par ${esc(ouv.email || '—')}${ouv.commentaire ? ` · Commentaire : ${esc(ouv.commentaire)}` : ''}</p>
          <div class="table-wrap"><table class="table"><thead><tr><th>Réf.</th><th>Désignation</th><th>Qté</th><th>Pièces</th><th>PU HT</th><th>Total HT</th></tr></thead><tbody>
          ${(ouv.lignes || []).map(x => `<tr><td>${esc(x.ref)}</td><td>${esc(x.designation || '')}</td><td>${x.qte} ${libType(x.type)}</td><td>${x.pieces != null ? fmtNb(x.pieces) : '—'}</td><td>${x.pu_ht != null ? prix(+x.pu_ht) : 'à confirmer'}</td><td>${x.total_ht != null ? prix(+x.total_ht) : '—'}</td></tr>`).join('')}
          </tbody></table></div></div>` : ''}
      </div>
      <div class="panel">
        <h2 class="bo-h2">Qui est prévenu à chaque commande ?</h2>
        <p class="bo-hint">Adresses de l'équipe (ADV, commerciaux) qui reçoivent un e-mail à chaque nouvelle commande, séparées par des virgules. Le client reçoit aussi une confirmation. Envoi depuis le Gmail configuré pour les offres.</p>
        <div class="bo-inline"><input type="text" id="cmd-notif" value="${esc(admin.cmdNotif || '')}" placeholder="adv@jonas-france.com, commercial@jonas-france.com"><button type="button" class="btn btn--sm btn--black" data-bo="cmd-notif">💾 Enregistrer</button></div>
      </div>`;
  }
  async function exporterCommandesErp() {
    const l = (admin.commandes || []).filter(c => admin.cmdFiltre && admin.cmdFiltre !== 'toutes' ? true : c.statut === 'nouvelle');
    if (!l.length) return toast('Aucune commande à exporter');
    const lignes = [['N° commande', 'Date commande', 'N° client', 'Société', 'Groupe', 'Date livraison', 'Heure min', 'Heure max', 'Hayon', 'Référence', 'EAN', 'Désignation', 'Unité', 'Quantité', 'Pièces', 'PU HT (€)', 'Total HT (€)']];
    l.forEach(c => (c.lignes || []).forEach(x => lignes.push([c.numero, new Date(c.cree_le).toLocaleDateString('fr-FR'), c.num_client, c.societe || '', c.categorie || '',
      c.date_livraison ? fmtJour(c.date_livraison) : 'à confirmer', c.heure_min || '', c.heure_max || '', c.hayon == null ? '' : c.hayon ? 'oui' : 'non',
      x.ref, x.ean || '', x.designation || '', libType(x.type), x.qte, x.pieces ?? '', x.pu_ht ?? '', x.total_ht ?? ''])));
    exporterExcel(`Commandes_web_${dateFichier()}.xlsx`, [{ nom: 'Commandes', titre: `Commandes web à saisir (${l.length})`, lignes, largeurs: [12, 11, 10, 26, 8, 12, 8, 8, 7, 14, 15, 40, 8, 8, 9, 10, 12],
      formats: { 'PU HT (€)': '#,##0.00 €', 'Total HT (€)': '#,##0.00 €' } }]);
    if (admin.session) {
      const sb = await supabaseAdmin();
      await sb.from('site_commandes').update({ exporte_le: new Date().toISOString() }).in('id', l.map(c => c.id));
      l.forEach(c => { c.exporte_le = new Date().toISOString(); });
    }
  }
  async function chargerOffresAdmin() {
    admin.offresChargees = true;
    if (!admin.session) { admin.offres = Object.values(pres.offresLocales || {}); return rendreAdmin(); }
    const sb = await supabaseAdmin();
    const { data } = await sb.from('site_offres').select('*').order('cree_le', { ascending: false }).limit(50);
    admin.offres = data || [];
    const ids = admin.offres.map(o => o.id);
    if (ids.length) {
      const { data: e } = await sb.from('site_offres_envois').select('offre_id, statut, clique_le').in('offre_id', ids);
      admin.offresStats = {}; (e || []).forEach(x => { const st = (admin.offresStats[x.offre_id] = admin.offresStats[x.offre_id] || { envoye: 0, erreur: 0, attente: 0, clics: 0 });
        st[x.statut === 'envoye' ? 'envoye' : x.statut === 'erreur' ? 'erreur' : 'attente']++; if (x.clique_le) st.clics++; });
    }
    rendreAdmin();
  }
  function ligneOffre(p) {
    const photo = photoPrincipale(p);
    return { ref: p.ref, type: 'colis', qte: 1, designation: p.designationFr || p.designation, photo: /^https?:/.test(photo) ? photo : new URL(photo, location.href).href, pieces: p.piecesColis || null, pieces_palette: p.piecesPalette || null, pvc: p.pvc || null };
  }
  function vueOffresAdmin() {
    const o = bo.offre || (bo.offre = offreVide());
    const st = o.id && admin.offresStats?.[o.id];
    const nb = admin.offreDest;
    return `
      <div class="fob-admin">
        <div class="panel">
          <h2 class="bo-h2">${o.id ? 'Offre' : 'Nouvelle offre'}${o.statut ? ` <small class="tag">${{ brouillon: 'Brouillon', envoi: 'Envoi en cours', envoyee: 'Envoyée' }[o.statut] || ''}</small>` : ''}</h2>
          <p class="bo-hint">L'e-mail part de votre Gmail. Chaque client y voit <strong>les prix de son groupe</strong> ; « Ajouter au panier » ouvre le site avec le produit au panier, prêt à valider. Sans connexion, la page de l'offre montre les prix et garde les produits jusqu'à la connexion.</p>
          <div class="bo-grid2">
            <label class="bo-field bo-field--large">Titre (objet de l'e-mail)<input type="text" data-boc="of" data-arg="titre" value="${esc(o.titre)}" placeholder="ex. Arrivage Noël : -20 % sur la déco"></label>
            <label class="bo-field bo-field--large">Phrase d'accroche <small>(en grand, tout en haut de l'e-mail : elle doit déclencher l'achat)</small><textarea rows="2" data-boc="of" data-arg="accroche" placeholder="ex. Les premiers froids arrivent : vos clients vont chercher bonnets et parapluies. Soyez en rayon avant vos concurrents.">${esc(o.accroche || '')}</textarea></label>
            <label class="bo-field bo-field--large">Message<textarea rows="3" data-boc="of" data-arg="intro" placeholder="Quelques lignes pour présenter l'offre">${esc(o.intro || '')}</textarea></label>
            <label class="bo-field">Valable jusqu'au<input type="date" data-boc="of" data-arg="valide_jusqu" value="${esc(o.valide_jusqu || '')}"></label>
          </div>
          <p class="bo-h3">Type d'envoi</p>
          <div class="bo-cats">
            <label class="bo-check"><input type="radio" name="of-mode" data-boc="of" data-arg="mode" value="offre" ${o.mode !== 'panier' ? 'checked' : ''}> Offre · le client choisit ses produits</label>
            <label class="bo-check"><input type="radio" name="of-mode" data-boc="of" data-arg="mode" value="panier" ${o.mode === 'panier' ? 'checked' : ''}> Panier prêt à commander · quantités et total, « Commander » ou « Modifier »</label>
          </div>
          <p class="bo-h3">Groupes de clients</p>
          <div class="bo-cats">${pres.categoriesClients.map(c => `<label class="bo-check"><input type="checkbox" data-boc="of-cat" value="${esc(c)}" ${o.categories.includes(c) ? 'checked' : ''}> ${esc(c)}</label>`).join('')}</div>
          <p class="bo-hint">${o.categories.length ? (nb ? `<strong>${fmtNb(nb.total)}</strong> client${nb.total > 1 ? 's' : ''} avec e-mail (désinscrits et comptes bloqués exclus).` : admin.session ? 'Calcul des destinataires…' : 'Destinataires calculés une fois connecté.') : 'Cochez au moins un groupe.'}</p>
          <p class="bo-h3">Produits · ${o.lignes.length}</p>
          <div class="offre-admin__lignes">${o.lignes.map((l, i) => `
            <div class="offre-admin__ligne"><img src="${esc(l.photo)}" alt=""><span><strong>${esc(l.designation)}</strong><small>Réf. ${esc(l.ref)}</small></span>
              <label>Qté<input type="number" min="1" data-boc="of-qte" data-arg="${i}" value="${l.qte || 1}"></label>
              <select data-boc="of-type" data-arg="${i}"><option value="colis" ${l.type !== 'palette' ? 'selected' : ''}>colis</option><option value="palette" ${l.type === 'palette' ? 'selected' : ''}>palette</option></select>
              <button type="button" class="bo-link" data-bo="of-retirer" data-arg="${i}">Retirer</button></div>`).join('')}</div>
          <div class="bo-inline"><input type="text" id="of-ajout" placeholder="Référence ou EAN à ajouter" autocomplete="off"><button type="button" class="btn btn--sm btn--outline" data-bo="of-ajouter">+ Ajouter</button><button type="button" class="btn btn--sm btn--outline" data-bo="of-panier">📥 Reprendre mon panier</button></div>
          <div class="panel__row">
            <button type="button" class="btn btn--black" data-bo="of-enregistrer">💾 Enregistrer</button>
            <button type="button" class="btn btn--outline" data-bo="of-apercu" ${o.id ? '' : 'disabled'}>👁 Aperçu de l'e-mail</button>
            <button type="button" class="btn btn--outline" data-bo="of-nouvelle">+ Nouvelle offre</button>
          </div>
          <div class="bo-inline"><input type="email" id="of-test" placeholder="Adresse de test" value="${esc(admin.email && /@/.test(admin.email) ? admin.email : '')}"><button type="button" class="btn btn--sm btn--outline" data-bo="of-test" ${o.id ? '' : 'disabled'}>✉️ Envoyer un test</button></div>
          <button type="button" class="btn btn--red btn--block src__gros" data-bo="of-envoyer" ${o.id && o.lignes.length && o.categories.length && !admin.offreEnvoi ? '' : 'disabled'}>${admin.offreEnvoi ? `⏳ Envoi en cours… ${admin.offreEnvoi.faits} / ${admin.offreEnvoi.total}` : `🚀 Envoyer à ${nb ? fmtNb(nb.total) + ' client' + (nb.total > 1 ? 's' : '') : 'tous les clients des groupes'}`}</button>
          ${st ? `<p class="bo-hint">Envoyés : <strong>${st.envoye}</strong> · erreurs : ${st.erreur} · en attente : ${st.attente} · clics : <strong>${st.clics}</strong></p>` : ''}
          ${admin.offreApercu ? `<iframe class="offre-admin__apercu" title="Aperçu de l'e-mail" srcdoc="${esc(admin.offreApercu)}"></iframe>` : ''}
        </div>
        <div class="panel">
          <h2 class="bo-h2">Offres envoyées et brouillons</h2>
          ${(admin.offres || []).length ? `<div class="table-wrap"><table class="table"><thead><tr><th>Offre</th><th>Groupes</th><th>État</th><th>Suivi</th><th></th></tr></thead><tbody>
            ${admin.offres.map(x => { const t = admin.offresStats?.[x.id]; return `<tr><td><strong>${esc(x.titre)}</strong><br><small>${new Date(x.cree_le || Date.now()).toLocaleDateString('fr-FR')} · ${(x.lignes || []).length} produits</small></td>
              <td><small>${esc((x.categories || []).join(', '))}</small></td><td>${{ brouillon: 'Brouillon', envoi: 'En cours', envoyee: 'Envoyée' }[x.statut] || ''}</td>
              <td><small>${t ? `${t.envoye} envoyés · ${t.clics} clics` : '—'}</small></td><td><button type="button" class="bo-link" data-bo="of-ouvrir" data-arg="${esc(x.id)}">Ouvrir</button></td></tr>`; }).join('')}
          </tbody></table></div>` : '<p class="bo-hint">Aucune offre pour l\'instant.</p>'}
        </div>
      </div>`;
  }
  async function compterDestinataires() {
    const o = bo.offre; admin.offreDest = null;
    if (!admin.session || !o?.categories.length) return;
    const { data } = await (await supabaseAdmin()).rpc('admin_destinataires_offre', { p_categories: o.categories });
    admin.offreDest = data || { total: 0 }; if (bo.vue === 'offres') rendreAdmin();
  }
  async function appelOffre(action, extra = {}) {
    const { data: { session } } = await (await supabaseAdmin()).auth.getSession();
    const r = await fetch(CONFIG.supabase.url + '/functions/v1/envoyer-offre', { method: 'POST',
      headers: { 'Content-Type': 'application/json', apikey: CONFIG.supabase.cle, Authorization: 'Bearer ' + session?.access_token },
      body: JSON.stringify({ action, offre_id: bo.offre.id, ...extra }) });
    const j = await r.json().catch(() => ({}));
    if (!j.ok) throw new Error(j.message || 'Erreur ' + r.status);
    return j;
  }
  async function enregistrerOffre() {
    const o = bo.offre;
    if (!o.titre.trim()) throw new Error('Titre obligatoire');
    const ligne = { titre: o.titre.trim(), accroche: (o.accroche || '').trim() || null, intro: o.intro || null, categories: o.categories, lignes: o.lignes, valide_jusqu: o.valide_jusqu || null, mode: o.mode === 'panier' ? 'panier' : 'offre',
      site_url: location.origin + location.pathname.replace(/[^/]*$/, ''), cree_par: admin.email || null };
    if (!admin.session) { o.id = o.id || crypto.randomUUID(); pres.offresLocales = { ...(pres.offresLocales || {}), [o.id]: { ...o, ...ligne, id: o.id, statut: 'brouillon', cree_le: new Date().toISOString() } }; admin.offres = Object.values(pres.offresLocales); return; }
    const sb = await supabaseAdmin();
    const { data, error } = o.id ? await sb.from('site_offres').update(ligne).eq('id', o.id).select().single() : await sb.from('site_offres').insert(ligne).select().single();
    if (error) throw new Error(error.message);
    Object.assign(o, data); admin.offresChargees = false;
  }
  async function envoyerOffre() {
    const o = bo.offre;
    if (!admin.session) return toast('Envoi possible une fois connecté avec Google sur le site en ligne');
    if (!confirm(`Envoyer « ${o.titre} » à ${admin.offreDest?.total ?? '?'} clients des groupes ${o.categories.join(', ')} ?`)) return;
    try {
      await enregistrerOffre();
      const p = await appelOffre('preparer');
      admin.offreEnvoi = { faits: 0, total: p.destinataires }; rendreAdmin();
      let restants = p.destinataires, erreurs = 0;
      while (restants > 0) {
        const r = await appelOffre('envoyer', { lot: 25 });
        admin.offreEnvoi.faits += r.envoyes + r.erreurs; erreurs += r.erreurs; restants = r.restants;
        rendreAdmin();
        if (!r.envoyes && !r.erreurs) break;
      }
      toast(`Offre envoyée : ${admin.offreEnvoi.faits - erreurs} e-mails${erreurs ? `, ${erreurs} erreurs` : ''}`);
    } catch (e) { toast('Envoi interrompu : ' + e.message); }
    admin.offreEnvoi = null; admin.offresChargees = false; rendreAdmin();
  }

  /* ---------- Admin : Direct Usine (FOB) — création de produits à l'unité ou par Excel ---------- */
  const CHAMPS_FOB = [
    ['reference', 'Référence', 'text'], ['designation', 'Désignation', 'text'], ['marque', 'Marque', 'text'],
    ['rayon', 'Rayon', 'rayon'], ['sous_categorie', 'Sous-catégorie', 'text'], ['ean', 'EAN', 'text'],
    ['port', 'Port de départ', 'port'], ['prix_fob', 'Prix FOB ($ / pce)', 'num'], ['prix_20', "Prix 20' complet ($ / pce)", 'num'],
    ['pieces_colis', 'Pièces / carton', 'int'], ['volume_carton', 'Volume carton (m³)', 'num'], ['moq', 'MOQ (cartons)', 'int'],
    ['saison', 'Saison', 'saison'], ['thematique', 'Thématique', 'theme'], ['delai_jours', 'Délai de chargement (jours)', 'int'],
    ['photos', 'Photos (adresses https, une par ligne)', 'photos'], ['description', 'Description', 'texte']
  ];
  const fobVide = () => ({ reference: '', designation: '', marque: '', rayon: 'divers', sous_categorie: '', ean: '', port: '', prix_fob: null, prix_20: null,
    pieces_colis: null, volume_carton: null, moq: null, saison: '', thematique: '', delai_jours: null, photos: [], description: '' });
  /** Ligne site_fob d'un produit existant (pour le modifier). */
  function fobDepuisProduit(p) {
    const r = pres.fobProduits?.[p.ref];
    if (r) return { ...fobVide(), ...r };
    return { ...fobVide(), reference: p.ref, designation: p.designationFr || p.designation, marque: p.marque || '', rayon: p.rayon, sous_categorie: p.sousCategorie || '', ean: p.ean || '',
      port: p.fob?.port || '', prix_fob: p.fob?.prixFob > 0 ? p.fob.prixFob : null, prix_20: p.fob?.prixConteneur20 > 0 ? p.fob.prixConteneur20 : null,
      pieces_colis: p.piecesColis, volume_carton: p.fob?.volumeCarton ?? p.cbmColis ?? null, moq: p.fob?.moqCartons || null,
      saison: p.saison || '', thematique: p.thematique || '', delai_jours: p.delaiChargement ?? null, photos: (p.photos || []).filter(x => /^https:/.test(x)), description: p.description || '' };
  }
  function vueFobAdmin() {
    const f = bo.fobForm || (bo.fobForm = fobVide());
    const champ = ([k, l, t]) => {
      const v = f[k] ?? '';
      if (t === 'rayon') return `<label class="bo-field">${l}<select data-boc="fobf" data-arg="${k}">${RAYONS_ERP.map(r => `<option value="${r.id}" ${r.id === v ? 'selected' : ''}>${esc(r.nom)}</option>`).join('')}</select></label>`;
      if (t === 'port') return `<label class="bo-field">${l}<input type="text" list="dl-ports" data-boc="fobf" data-arg="${k}" value="${esc(v ? nomPort(v) : '')}" placeholder="ex. Ningbo"></label>`;
      if (t === 'saison') return `<label class="bo-field">${l}<input type="text" list="dl-saisons" data-boc="fobf" data-arg="${k}" value="${esc(v)}"></label>`;
      if (t === 'theme') return `<label class="bo-field">${l}<input type="text" list="dl-themes" data-boc="fobf" data-arg="${k}" value="${esc(v)}"></label>`;
      if (t === 'photos') return `<label class="bo-field bo-field--large">${l}<textarea rows="3" data-boc="fobf" data-arg="${k}">${esc((f.photos || []).join('\n'))}</textarea></label>`;
      if (t === 'texte') return `<label class="bo-field bo-field--large">${l}<textarea rows="3" data-boc="fobf" data-arg="${k}">${esc(v)}</textarea></label>`;
      return `<label class="bo-field">${l}<input type="${t === 'text' ? 'text' : 'number'}" ${t === 'num' ? 'step="0.0001" min="0"' : t === 'int' ? 'step="1" min="0"' : ''} data-boc="fobf" data-arg="${k}" value="${esc(String(v))}" ${k === 'reference' ? 'placeholder="ex. FOB_DF200" autocomplete="off"' : ''}></label>`;
    };
    const crees = Object.values(pres.fobProduits || {}).sort((a, b) => String(b.maj || '').localeCompare(String(a.maj || '')));
    const existe = f.reference && produitsParRef.get(f.reference);
    return `
      <datalist id="dl-ports">${data.fob.ports.map(x => `<option value="${esc(x.nom)}">`).join('')}</datalist>
      <datalist id="dl-saisons">${CONFIG.saisonsFob.map(x => `<option value="${esc(x)}">`).join('')}</datalist>
      <datalist id="dl-themes">${CONFIG.thematiquesFob.map(x => `<option value="${esc(x)}">`).join('')}</datalist>
      <div class="fob-admin">
        <div class="panel">
          <h2 class="bo-h2">${existe ? 'Modifier un produit Direct Usine' : 'Créer un produit Direct Usine'}</h2>
          <p class="bo-hint">Saisissez une référence : si elle existe déjà (ERP ou créée ici), ses informations se chargent et vous la complétez (saison, thématique, délai, prix…). Délai de chargement ≤ ${CONFIG.joursPretACharger} jours = rangée « Prêt à charger » sur l'accueil.</p>
          <div class="bo-grid2 fob-form">${CHAMPS_FOB.map(champ).join('')}</div>
          <div class="panel__row">
            <button type="button" class="btn btn--red" data-bo="fob-enregistrer">💾 Enregistrer</button>
            <button type="button" class="btn btn--outline" data-bo="fob-nouveau">+ Nouveau</button>
            <a href="#/admin/sourcing" class="btn btn--black">📱 Sourcing rapide (téléphone)</a>
            ${existe ? `<button type="button" class="btn btn--black" data-bo="prod-edit" data-arg="${esc(f.reference)}">✨ Photos & image IA (pack à la marque)</button>` : ''}
          </div>
        </div>
        <div>
          <div class="panel">
            <h2 class="bo-h2">Import Excel (en masse)</h2>
            <p class="bo-hint">Une ligne par produit, colonnes : Référence, Désignation, Marque, Rayon, Sous-catégorie, EAN, Port, Prix FOB ($ / pce), Prix 20' ($ / pce), Pièces / carton, Volume carton (m³), MOQ (cartons), Saison, Thématique, Délai de chargement (jours), Photos, Description. Seules Référence et Désignation sont obligatoires ; les colonnes vides ne remplacent rien.</p>
            <div class="panel__row">
              <button type="button" class="btn btn--sm btn--outline" data-bo="fob-modele">⬇ Modèle Excel</button>
              <label class="btn btn--sm btn--red file-btn">⬆ Importer<input type="file" data-bofile="fobxl" accept=".xlsx,.xls,.csv,.txt" hidden></label>
            </div>
            ${admin.fobRapport ? `<div class="report">${admin.fobRapport}</div>` : ''}
          </div>
          <div class="panel">
            <h2 class="bo-h2">Produits créés ou complétés · ${crees.length}</h2>
            ${crees.length ? `<div class="table-wrap"><table class="table"><thead><tr><th>Produit</th><th>Port</th><th>Saison · thème</th><th>Délai</th><th></th></tr></thead><tbody>
              ${crees.slice(0, 300).map(r => `<tr><td><strong>${esc(r.designation || produitsParRef.get(r.reference)?.designation || r.reference)}</strong><br><small>${esc(r.reference)}</small></td><td>${esc(r.port ? nomPort(r.port) : '—')}</td>
                <td><small>${esc([r.saison, r.thematique].filter(Boolean).join(' · ') || '—')}</small></td><td>${r.delai_jours != null ? r.delai_jours + ' j' : '—'}</td>
                <td><button type="button" class="bo-link" data-bo="fob-editer" data-arg="${esc(r.reference)}">Modifier</button></td></tr>`).join('')}
            </tbody></table></div>` : '<p class="bo-hint">Aucun produit créé pour l\'instant.</p>'}
          </div>
        </div>
      </div>`;
  }
  /* ---------- Sourcing rapide depuis le téléphone (#/admin/sourcing) ----------
     Photo prise avec l'appareil, quelques champs, référence automatique : le produit part dans Direct Usine (site_fob).
     Port, saison, thématique, rayon, fournisseur et délai sont gardés d'un produit à l'autre. */
  const sourcing = { photos: [], enCours: false, dernier: null };
  const CLE_SOURCING = 'jonas-sourcing';
  const memoSourcing = () => { try { return JSON.parse(localStorage.getItem(CLE_SOURCING) || '{}'); } catch { return {}; } };
  const refAuto = () => { const d = new Date(), p = n => String(n).padStart(2, '0'); return `FOB_S${String(d.getFullYear()).slice(2)}${p(d.getMonth() + 1)}${p(d.getDate())}_${Math.random().toString(36).slice(2, 6).toUpperCase()}`; };
  /** Photo réduite à 1600 px (JPEG) avant envoi : rapide même en 4G. */
  function reduirePhoto(fichier, max = 1600) {
    return new Promise((ok, ko) => {
      const img = new Image(), url = URL.createObjectURL(fichier);
      img.onload = () => {
        const k = Math.min(1, max / Math.max(img.width, img.height)), c = document.createElement('canvas');
        c.width = Math.round(img.width * k); c.height = Math.round(img.height * k);
        c.getContext('2d').drawImage(img, 0, 0, c.width, c.height); URL.revokeObjectURL(url);
        c.toBlob(b => b ? ok(b) : ko(new Error('photo illisible')), 'image/jpeg', 0.82);
      };
      img.onerror = () => { URL.revokeObjectURL(url); ko(new Error('photo illisible')); };
      img.src = url;
    });
  }
  function pageSourcing() {
    if (admin.ok !== true) {
      app.innerHTML = '<div class="container"><div class="empty"><strong>Vérification de l\'accès…</strong></div></div>';
      verifierAdmin().then(ok => { if (!location.hash.startsWith('#/admin/sourcing')) return; if (ok) pageSourcing(); else pageConnexionAdmin(); });
      return;
    }
    const m = memoSourcing();
    if (sourcing.dernier) {
      const d = sourcing.dernier;
      app.innerHTML = `<div class="container src">
        <div class="src__ok"><span>✓</span><strong>${esc(d.designation)}</strong><small>Ajouté au Direct Usine · ${esc(d.reference)}</small>${d.alerte ? `<p class="bo-warn">${esc(d.alerte)}</p>` : ''}</div>
        <button type="button" class="btn btn--red btn--block src__gros" id="src-autre">📷 Ajouter un autre produit</button>
        <a href="#/produit/${encodeURIComponent(d.reference)}" class="btn btn--outline btn--block">Voir la fiche</a>
        <button type="button" class="btn btn--black btn--block" id="src-ia">✨ Créer le pack à ma marque (IA)</button>
        <a href="#/admin" class="btn btn--outline btn--block">Retour à l'admin</a>
      </div>`;
      $('#src-autre').addEventListener('click', () => { sourcing.dernier = null; sourcing.photos = []; pageSourcing(); });
      $('#src-ia').addEventListener('click', () => { bo.vue = 'produits'; bo.ref = d.reference; bo.ancre = 'bo-s-ia'; ia.preset = 'pack_marque'; sourcing.dernier = null; location.hash = '#/admin'; });
      return;
    }
    const opt = (l, v) => l.map(x => `<option value="${esc(x)}" ${x === v ? 'selected' : ''}>${esc(x)}</option>`).join('');
    app.innerHTML = `
      <div class="container src">
        <div class="src__tete"><a href="#/admin" class="src__retour" aria-label="Retour à l'admin">←</a><h1>Sourcing rapide</h1><span>Direct Usine</span></div>
        <form id="src-form" autocomplete="off">
          <label class="src__photo">
            <input type="file" id="src-fichier" accept="image/*" capture="environment" multiple hidden>
            <span class="src__photo-btn">📷 <strong>Prendre une photo</strong><small>ou choisir dans la galerie · plusieurs possibles</small></span>
          </label>
          <div class="src__vignettes" id="src-vignettes"></div>
          <label class="src__champ">Désignation *<input name="designation" required placeholder="ex. Seau pliable 10 L" enterkeyhint="next"></label>
          <div class="src__2">
            <label class="src__champ">Prix FOB ($ / pce) *<input name="prix_fob" inputmode="decimal" required placeholder="0,85"></label>
            <label class="src__champ">Pièces / carton<input name="pieces_colis" inputmode="numeric" placeholder="48"></label>
          </div>
          <p class="src__lab">Carton (cm) <small id="src-vol"></small></p>
          <div class="src__3">
            <input name="L" inputmode="decimal" placeholder="Long." aria-label="Longueur du carton (cm)">
            <input name="l" inputmode="decimal" placeholder="Larg." aria-label="Largeur du carton (cm)">
            <input name="H" inputmode="decimal" placeholder="Haut." aria-label="Hauteur du carton (cm)">
          </div>
          <div class="src__2">
            <label class="src__champ">MOQ (cartons)<input name="moq" inputmode="numeric" placeholder="—"></label>
            <label class="src__champ">Délai de chargement (jours)<input name="delai_jours" inputmode="numeric" value="${esc(m.delai_jours ?? '')}" placeholder="ex. 30"></label>
          </div>
          <div class="src__2">
            <label class="src__champ">Port<input name="port" list="dl-src-ports" value="${esc(m.port || '')}" placeholder="ex. Ningbo"></label>
            <label class="src__champ">Rayon<select name="rayon">${RAYONS_ERP.map(r => `<option value="${r.id}" ${r.id === (m.rayon || 'divers') ? 'selected' : ''}>${esc(r.nom)}</option>`).join('')}</select></label>
          </div>
          <div class="src__2">
            <label class="src__champ">Saison<select name="saison"><option value="">—</option>${opt(CONFIG.saisonsFob, m.saison)}</select></label>
            <label class="src__champ">Thématique<select name="thematique"><option value="">—</option>${opt(CONFIG.thematiquesFob, m.thematique)}</select></label>
          </div>
          <label class="src__champ">Marque<input name="marque" list="dl-src-marques" value="${esc(m.marque || '')}" placeholder="ex. ULTRAnet"></label>
          <label class="src__champ">Fournisseur <small>(interne, jamais montré aux clients)</small><input name="fournisseur" value="${esc(m.fournisseur || '')}" placeholder="Usine, stand, contact"></label>
          <label class="src__champ">Note <small>(interne)</small><textarea name="note" rows="2" placeholder="Prix cible, couleurs, remarque…"></textarea></label>
          <details class="src__plus"><summary>Plus d'options</summary>
            <label class="src__champ">Référence<input name="reference" value="${esc(refAuto())}"></label>
            <label class="src__champ">EAN<input name="ean" inputmode="numeric"></label>
            <label class="src__champ">Prix 20' complet ($ / pce)<input name="prix_20" inputmode="decimal"></label>
            <label class="src__champ">Description<textarea name="description" rows="2"></textarea></label>
          </details>
          <datalist id="dl-src-ports">${data.fob.ports.map(x => `<option value="${esc(x.nom)}">`).join('')}</datalist>
          <datalist id="dl-src-marques">${marquesConnues().map(x => `<option value="${esc(x)}">`).join('')}</datalist>
          <button type="submit" class="btn btn--red btn--block src__gros" id="src-ok">✓ Ajouter au Direct Usine</button>
          ${!admin.session ? '<p class="bo-hint">Aperçu : le produit est gardé dans ce navigateur, les photos ne sont pas envoyées.</p>' : ''}
        </form>
      </div>`;
    const form = $('#src-form');
    const vignettes = () => { $('#src-vignettes').innerHTML = sourcing.photos.map((p, i) => `<span class="src__vig"><img src="${p.apercu}" alt=""><button type="button" data-src-suppr="${i}" aria-label="Retirer la photo">×</button></span>`).join(''); };
    vignettes();
    $('#src-fichier').addEventListener('change', async e => {
      for (const f of [...e.target.files]) { try { const b = await reduirePhoto(f); sourcing.photos.push({ blob: b, apercu: URL.createObjectURL(b) }); } catch { toast('Photo illisible'); } }
      e.target.value = ''; vignettes();
    });
    $('#src-vignettes').addEventListener('click', e => { const b = e.target.closest('[data-src-suppr]'); if (b) { sourcing.photos.splice(+b.dataset.srcSuppr, 1); vignettes(); } });
    const majVolume = () => { const v = ['L', 'l', 'H'].map(k => +String(form[k].value).replace(',', '.')); $('#src-vol').textContent = v.every(x => x > 0) ? `= ${(v[0] * v[1] * v[2] / 1e6).toLocaleString('fr-FR', { maximumFractionDigits: 4 })} m³` : ''; };
    ['L', 'l', 'H'].forEach(k => form[k].addEventListener('input', majVolume));
    form.addEventListener('submit', async e => {
      e.preventDefault();
      if (sourcing.enCours) return;
      const v = Object.fromEntries(new FormData(form).entries());
      const dims = ['L', 'l', 'H'].map(k => +String(v[k] || '').replace(',', '.'));
      if (!(+String(v.prix_fob).replace(',', '.') > 0)) return toast('Prix FOB obligatoire');
      sourcing.enCours = true; const bouton = $('#src-ok'); bouton.disabled = true; bouton.textContent = '⏳ Enregistrement…';
      try {
        const reference = String(v.reference || refAuto()).trim().toUpperCase().replace(/[^A-Z0-9_-]/g, '_');
        let photos = [], alerte = '';
        if (admin.session && sourcing.photos.length) {
          const sb = await supabaseAdmin();
          for (const [i, ph] of sourcing.photos.entries()) {
            const chemin = `${reference}/${i + 1}-${Date.now()}.jpg`;
            const { error } = await sb.storage.from('site-fob').upload(chemin, ph.blob, { contentType: 'image/jpeg', upsert: false });
            if (error) { alerte = 'Photo non envoyée : ' + error.message; continue; }
            photos.push(sb.storage.from('site-fob').getPublicUrl(chemin).data.publicUrl);
          }
        }
        const ligne = { ...nettoyerFob({ ...v, reference, photos, volume_carton: dims.every(x => x > 0) ? Math.round(dims[0] * dims[1] * dims[2] / 1e6 * 10000) / 10000 : null }),
          cree_par: admin.email || null };
        const err = await enregistrerFob([ligne]);
        if (err) alerte = (alerte ? alerte + ' · ' : '') + 'Supabase : ' + err;
        try { localStorage.setItem(CLE_SOURCING, JSON.stringify({ port: v.port, rayon: v.rayon, saison: v.saison, thematique: v.thematique, fournisseur: v.fournisseur, marque: v.marque, delai_jours: v.delai_jours })); } catch { /* facultatif */ }
        sauverPresentation();
        sourcing.photos.forEach(p => URL.revokeObjectURL(p.apercu)); sourcing.photos = [];
        sourcing.dernier = { reference, designation: ligne.designation || reference, alerte };
        window.scrollTo(0, 0); pageSourcing();
      } catch (er) { toast('Enregistrement impossible : ' + er.message); bouton.disabled = false; bouton.textContent = '✓ Ajouter au Direct Usine'; }
      finally { sourcing.enCours = false; }
    });
  }

  /** Ligne propre pour site_fob (nombres, port, photos). */
  function nettoyerFob(r) {
    const num = v => { const x = +String(v ?? '').replace(',', '.').replace(/[^\d.]/g, ''); return Number.isFinite(x) && String(v ?? '').trim() !== '' ? x : null; };
    const port = r.port ? (data.fob.ports.find(x => x.id === r.port || normaliser(x.nom) === normaliser(r.port))?.id || String(r.port).trim()) : null;
    const photos = Array.isArray(r.photos) ? r.photos : String(r.photos || '').split(/[\s;]+/);
    const rayon = RAYONS_ERP.find(x => x.id === r.rayon || normaliser(x.nom) === normaliser(r.rayon || ''))?.id || null;
    return { reference: String(r.reference || '').trim(), designation: String(r.designation || '').trim() || null, marque: String(r.marque || '').trim() || null,
      rayon, sous_categorie: String(r.sous_categorie || '').trim() || null, ean: chiffres(r.ean) || null, port,
      prix_fob: num(r.prix_fob), prix_20: num(r.prix_20), pieces_colis: num(r.pieces_colis) != null ? Math.round(num(r.pieces_colis)) : null,
      volume_carton: num(r.volume_carton), moq: num(r.moq) != null ? Math.round(num(r.moq)) : null,
      saison: String(r.saison || '').trim() || null, thematique: String(r.thematique || '').trim() || null,
      delai_jours: num(r.delai_jours) != null ? Math.round(num(r.delai_jours)) : null,
      photos: photos.map(x => x.trim()).filter(x => /^https:\/\//.test(x)), description: String(r.description || '').trim() || null,
      ...(r.fournisseur != null ? { fournisseur: String(r.fournisseur).trim() || null } : {}), ...(r.note != null ? { note: String(r.note).trim() || null } : {}),
      actif: true, maj: new Date().toISOString() };
  }
  /** Enregistre des lignes FOB : navigateur + Supabase, puis intégration au catalogue. Les champs vides ne remplacent pas l'existant. */
  async function enregistrerFob(lignes) {
    pres.fobProduits = pres.fobProduits || {};
    const finales = lignes.map(l => {
      const avant = pres.fobProduits[l.reference] || {};
      const fusion = { ...avant }; Object.entries(l).forEach(([k, v]) => { if (v != null && !(Array.isArray(v) && !v.length && avant[k]?.length)) fusion[k] = v; });
      pres.fobProduits[l.reference] = fusion; return fusion;
    });
    integrerFob(finales); appliquerReglages();
    if (!admin.session) return null;
    const sb = await supabaseAdmin();
    for (let i = 0; i < finales.length; i += 400) { const { error } = await sb.from('site_fob').upsert(finales.slice(i, i + 400)); if (error) return error.message; }
    return '';
  }
  async function importerFobExcel(fichier) {
    const lignes = await lireTableur(fichier);
    const n = v => normaliser(String(v ?? '')).trim();
    const iTete = lignes.findIndex(l => (l || []).some(c => /^(reference|ref)$/.test(n(c))) && (l || []).some(c => /^designation/.test(n(c))));
    if (iTete < 0) throw new Error('colonnes « Référence » et « Désignation » introuvables');
    const tete = lignes[iTete].map(n);
    const col = re => tete.findIndex(h => re.test(h));
    const idx = { reference: col(/^(reference|ref)$/), designation: col(/^designation/), marque: col(/^marque/), rayon: col(/^rayon/), sous_categorie: col(/^sous.?categorie|^famille/),
      ean: col(/^(ean|gencod)/), port: col(/^port/), prix_fob: col(/^prix fob/), prix_20: col(/^prix 20/), pieces_colis: col(/^(pieces|pcs).*(carton|colis)/),
      volume_carton: col(/^volume/), moq: col(/^moq/), saison: col(/^saison/), thematique: col(/^thema/), delai_jours: col(/^delai/), photos: col(/^photo/), description: col(/^description/) };
    const out = [];
    lignes.slice(iTete + 1).forEach(l => {
      const r = {}; Object.entries(idx).forEach(([k, i]) => { if (i >= 0) r[k] = l?.[i]; });
      if (!String(r.reference ?? '').trim()) return;
      out.push(nettoyerFob(r));
    });
    if (!out.length) throw new Error('aucune ligne produit');
    const nouveaux = out.filter(r => !produitsParRef.has(r.reference)).length;
    const err = await enregistrerFob(out);
    admin.fobRapport = `<p>✓ ${out.length} produit${out.length > 1 ? 's' : ''} importé${out.length > 1 ? 's' : ''} : ${nouveaux} créé${nouveaux > 1 ? 's' : ''}, ${out.length - nouveaux} complété${out.length - nouveaux > 1 ? 's' : ''}.</p>`
      + (err ? `<p class="ko">✗ Supabase : ${esc(err)} (gardé dans ce navigateur seulement)</p>` : err === null ? '<p class="ko">Aperçu sans connexion : produits gardés dans ce navigateur seulement.</p>' : '<p>Enregistré dans Supabase : visible par les clients autorisés au Direct Usine.</p>');
    return `Direct Usine : ${out.length} produits importés`;
  }
  function modeleFob() {
    const tete = ['Référence', 'Désignation', 'Marque', 'Rayon', 'Sous-catégorie', 'EAN', 'Port', 'Prix FOB ($ / pce)', "Prix 20' ($ / pce)", 'Pièces / carton', 'Volume carton (m³)', 'MOQ (cartons)', 'Saison', 'Thématique', 'Délai de chargement (jours)', 'Photos', 'Description'];
    const lignes = [tete, ...data.produits.filter(p => p.fob).map(fobDepuisProduit).map(r => [r.reference, r.designation, r.marque, RAYONS_ERP.find(x => x.id === r.rayon)?.nom || '', r.sous_categorie, r.ean, r.port ? nomPort(r.port) : '',
      r.prix_fob ?? '', r.prix_20 ?? '', r.pieces_colis ?? '', r.volume_carton ?? '', r.moq ?? '', r.saison, r.thematique, r.delai_jours ?? '', (r.photos || []).join(' '), r.description])];
    exporterExcelFichier(`Direct_Usine_${dateFichier()}.xlsx`, [{ nom: 'Direct Usine', titre: 'Direct Usine · produits FOB', lignes,
      largeurs: [14, 36, 14, 12, 18, 16, 14, 12, 12, 10, 12, 10, 14, 18, 12, 30, 30], saisie: tete.slice(1), formats: { 'EAN': '@' },
      note: 'Complétez ou ajoutez des lignes (une par produit), puis importez ce fichier dans l\'admin › Direct Usine. Colonnes vides = rien ne change.' }]);
  }

  /* ---------- Admin : carrousel de l'accueil (produits ou collections) ---------- */
  function panneauCarrousel() {
    const l = Array.isArray(pres.carrousel) && pres.carrousel.length ? pres.carrousel : CARROUSEL_DEFAUT.map(x => ({ ...x }));
    const cols = collectionsCarrousel();
    return `<div class="panel">
      <h2 class="bo-h2">Carrousel de l'accueil</h2>
      <p class="bo-hint">Grand visuel en haut de l'accueil, qui défile toutes les 5 s. Chaque visuel présente un <strong>produit</strong> (photo, nom et prix pris dans le catalogue) ou une <strong>collection</strong> (sélection, rayon ou marque). Titre, étiquette et image sont facultatifs. 8 visuels maximum.</p>
      <div class="car-admin">${l.map((d, i) => { const p = d.type === 'produit' && produitsParRef.get(d.cible); return `
        <div class="car-admin__ligne">
          <strong>${i + 1}</strong>
          <label class="bo-field">Type<select data-boc="car" data-arg="${i}|type"><option value="produit" ${d.type === 'produit' ? 'selected' : ''}>Produit</option><option value="collection" ${d.type !== 'produit' ? 'selected' : ''}>Collection</option></select></label>
          ${d.type === 'produit'
            ? `<label class="bo-field">Référence<input type="text" data-boc="car" data-arg="${i}|cible" value="${esc(d.cible || '')}" placeholder="ex. MG076"><small>${p ? esc(p.designation) : d.cible ? '<span class="ko">Référence inconnue</span>' : ''}</small></label>`
            : `<label class="bo-field">Collection<select data-boc="car" data-arg="${i}|cible">${cols.map(c => `<option value="${esc(c.lien)}" ${c.lien === d.cible ? 'selected' : ''}>${esc(c.nom)}</option>`).join('')}</select></label>`}
          <label class="bo-field">Titre<input type="text" data-boc="car" data-arg="${i}|titre" value="${esc(d.titre || '')}" placeholder="${d.type === 'produit' ? 'Nom du produit' : 'Nom de la collection'}"></label>
          <label class="bo-field">Étiquette<input type="text" data-boc="car" data-arg="${i}|etiquette" value="${esc(d.etiquette || '')}" placeholder="NOUVEAUTÉ, PROMO…"></label>
          <label class="bo-field">Couleur<select data-boc="car" data-arg="${i}|couleur">${['jaune', 'noir', 'rouge'].map(c => `<option ${d.couleur === c ? 'selected' : ''}>${c}</option>`).join('')}</select></label>
          <label class="bo-field">Image (https://…)<input type="url" data-boc="car" data-arg="${i}|image" value="${esc(d.image || '')}" placeholder="${d.type === 'produit' ? 'Photo du produit' : 'Visuel de la collection'}"></label>
          <span class="car-admin__btns">
            <button type="button" class="bo-link" data-bo="car-haut" data-arg="${i}" ${i ? '' : 'disabled'} aria-label="Monter">▲</button>
            <button type="button" class="bo-link" data-bo="car-bas" data-arg="${i}" ${i < l.length - 1 ? '' : 'disabled'} aria-label="Descendre">▼</button>
            <button type="button" class="bo-link" data-bo="car-suppr" data-arg="${i}">Retirer</button>
          </span>
        </div>`; }).join('')}
      </div>
      <div class="panel__row">
        ${l.length < 8 ? '<button type="button" class="btn btn--sm btn--outline" data-bo="car-ajout" data-arg="produit">+ Produit</button><button type="button" class="btn btn--sm btn--outline" data-bo="car-ajout" data-arg="collection">+ Collection</button>' : ''}
        <a href="#/" class="btn btn--sm btn--black" target="_blank" rel="noopener">Voir l'accueil</a>
      </div>
    </div>`;
  }
  /** Enregistre le carrousel (navigateur + Supabase). */
  function sauverCarrousel(l) {
    pres.carrousel = l;
    if (admin.session) supabaseAdmin().then(sb => sb.from('site_reglages').upsert({ cle: 'carrousel', valeur: l, maj: new Date().toISOString() }))
      .then(({ error }) => toast(error ? 'Réglage local seulement : ' + error.message : 'Carrousel enregistré'));
  }
  const carrouselCourant = () => (Array.isArray(pres.carrousel) && pres.carrousel.length ? pres.carrousel : CARROUSEL_DEFAUT).map(x => ({ ...x }));

  /* ---------- Admin : À la une (5 produits mis en avant en haut de l'accueil) ---------- */
  function panneauALaUne() {
    const refs = [...(pres.aLaUne || []), '', '', '', '', ''].slice(0, 5);
    return `<div class="panel">
      <h2 class="bo-h2">À la une · 5 produits mis en avant</h2>
      <p class="bo-hint">Affichés sur l'accueil, juste après les nouveautés et les arrivages. Saisissez les références (vide = meilleures ventes par défaut).</p>
      <div class="une-admin">${refs.map((r, i) => { const p = r && produitsParRef.get(r); return `
        <label class="bo-field">${i + 1}.<input type="text" data-boc="a-la-une" data-arg="${i}" value="${esc(r)}" placeholder="Référence" autocomplete="off"><small>${p ? esc(p.designation) : r ? '<span class="ko">Référence inconnue</span>' : ''}</small></label>`; }).join('')}
      </div>
    </div>`;
  }

  /* ---------- Admin : CIF Trade Pal (prix CIF importés, conteneur 40' HC, délai) ---------- */
  function panneauCif() {
    const r = reglagesCif(), fobs = data.produits.filter(p => p.fob);
    const avecPrix = fobs.filter(p => pres.cifPrix?.[p.ref]?.prix > 0), sansPal = avecPrix.filter(p => !(pres.cifPrix[p.ref].pal || p.piecesPalette));
    return `<div class="panel">
      <h2 class="bo-h2">Palette Import (CIF)</h2>
      <p class="bo-hint">Précommande à la palette des produits FOB, livrée chez le client en 3 à 6 mois. Un produit est proposé quand il a un <strong>prix CIF</strong> (€ HT / pièce) et une palettisation. Minimum : 1 conteneur 40' HC par port de départ, références mélangées.</p>
      <div class="bo-grid2">
        <label class="bo-field">Palettes par conteneur 40' HC<input type="number" min="1" step="1" data-boc="cif-reglage" data-arg="palettesConteneur" value="${r.palettesConteneur}"></label>
        <label class="bo-field">Livraison (mois) : de<input type="number" min="1" step="1" data-boc="cif-reglage" data-arg="delaiMinMois" value="${r.delaiMinMois}"></label>
        <label class="bo-field">à<input type="number" min="1" step="1" data-boc="cif-reglage" data-arg="delaiMaxMois" value="${r.delaiMaxMois}"></label>
      </div>
      <p class="bo-hint"><strong>${avecPrix.length}</strong> produit${avecPrix.length > 1 ? 's' : ''} FOB sur ${fobs.length} ont un prix CIF${sansPal.length ? ` · ${sansPal.length} sans palettisation (non proposés : indiquez « Pièces / palette » dans le fichier)` : ''}.</p>
      <div class="panel__row">
        <button type="button" class="btn btn--sm btn--outline" data-bo="cif-modele">⬇ Modèle des prix CIF (Excel)</button>
        <label class="btn btn--sm btn--red file-btn">⬆ Importer les prix CIF<input type="file" data-bofile="cif" accept=".xlsx,.xls,.csv,.txt" hidden></label>
      </div>
      ${admin.cifRapport ? `<div class="report">${admin.cifRapport}</div>` : ''}
    </div>`;
  }
  function modeleCif() {
    const lignes = [['Référence', 'EAN', 'Désignation', 'Port FOB', 'Prix FOB ($ / pce)', 'Pièces / colis', 'Pièces / palette (ERP)', 'Prix CIF (€ / pce)', 'Pièces / palette CIF']];
    data.produits.filter(p => p.fob).sort((a, b) => String(a.ref).localeCompare(String(b.ref))).forEach(p => {
      const c = pres.cifPrix?.[p.ref] || {};
      lignes.push([p.ref, chiffres(p.ean) || '', p.designation, nomPort(p.fob.port), p.fob.prixFob || '', p.piecesColis ?? '', p.piecesPalette ?? '', c.prix ?? '', c.pal ?? '']);
    });
    exporterExcelFichier(`Prix_CIF_${dateFichier()}.xlsx`, [{ nom: 'Prix CIF', titre: 'Palette Import · prix CIF', lignes,
      largeurs: [14, 16, 40, 16, 12, 10, 12, 14, 14], saisie: ['Prix CIF (€ / pce)', 'Pièces / palette CIF'], formats: { 'EAN': '@', 'Prix CIF (€ / pce)': '#,##0.000 €', 'Prix FOB ($ / pce)': '#,##0.000' },
      note: 'Remplissez « Prix CIF (€ / pce) » (et « Pièces / palette CIF » si l\'ERP n\'a pas de palettisation), puis importez ce fichier dans l\'admin › Ports & clients. Prix vide = produit retiré du CIF.' }]);
  }
  async function importerCif(fichier) {
    const lignes = await lireTableur(fichier);
    const n = v => normaliser(String(v ?? '')).trim();
    const iTete = lignes.findIndex(l => (l || []).some(c => /^prix cif/.test(n(c))));
    if (iTete < 0) throw new Error('colonne « Prix CIF » introuvable');
    const tete = lignes[iTete].map(n);
    const iRef = tete.findIndex(h => /^(reference|ref|code|article)/.test(h)), iPrix = tete.findIndex(h => /^prix cif/.test(h)), iPal = tete.findIndex(h => /palette cif|^pieces \/ palette$|^pcs \/ palette$/.test(h) && !/erp/.test(h));
    if (iRef < 0) throw new Error('colonne « Référence » introuvable');
    const num = v => { const x = +String(v ?? '').replace(',', '.').replace(/[^\d.]/g, ''); return Number.isFinite(x) && x > 0 ? x : null; };
    const avant = { ...(pres.cifPrix || {}) }, apres = { ...avant }, inconnus = [], lignesSb = [], aRetirer = [];
    lignes.slice(iTete + 1).forEach(l => {
      const ref = String(l?.[iRef] ?? '').trim(); if (!ref) return;
      const p = produitsParRef.get(ref) || produitsParRef.get(ref.toUpperCase());
      if (!p || !p.fob) { inconnus.push(ref); return; }
      const prix = num(l[iPrix]), pal = iPal >= 0 ? Math.round(num(l[iPal]) || 0) || null : null;
      if (prix) { apres[p.ref] = { prix: Math.round(prix * 1000) / 1000, pal }; lignesSb.push({ reference: p.ref, prix: apres[p.ref].prix, pieces_palette: pal, maj: new Date().toISOString() }); }
      else if (apres[p.ref]) { delete apres[p.ref]; aRetirer.push(p.ref); }
    });
    pres.cifPrix = apres;
    const erreurs = [];
    if (admin.session) {
      const sb = await supabaseAdmin();
      for (let i = 0; i < lignesSb.length; i += 500) { const { error } = await sb.from('site_cif').upsert(lignesSb.slice(i, i + 500)); if (error) erreurs.push(error.message); }
      for (let i = 0; i < aRetirer.length; i += 300) { const { error } = await sb.from('site_cif').delete().in('reference', aRetirer.slice(i, i + 300)); if (error) erreurs.push(error.message); }
    }
    appliquerReglages();
    admin.cifRapport = `<p>✓ ${lignesSb.length} prix CIF enregistré${lignesSb.length > 1 ? 's' : ''}, ${aRetirer.length} retiré${aRetirer.length > 1 ? 's' : ''}.</p>`
      + (inconnus.length ? `<p class="ko">✗ ${inconnus.length} référence${inconnus.length > 1 ? 's' : ''} inconnue${inconnus.length > 1 ? 's' : ''} ou sans offre FOB : ${esc(inconnus.slice(0, 12).join(', '))}${inconnus.length > 12 ? '…' : ''}</p>` : '')
      + (erreurs.length ? `<p class="ko">✗ Supabase : ${esc(erreurs[0])} (gardé dans ce navigateur seulement)</p>` : !admin.session ? '<p class="ko">Aperçu sans connexion : prix gardés dans ce navigateur seulement.</p>' : '<p>Enregistré dans Supabase : les clients les reçoivent à leur prochaine connexion.</p>');
    return `Prix CIF importés : ${lignesSb.length}`;
  }

  /* ---------- Admin : import des comptes clients (connexion par e-mail, n° client ou identifiant) ----------
     Fichier Excel / CSV avec « Code client » (ou N° client), « Email » et éventuellement « Identifiant ».
     Ex. le Google Sheet « Clients TCI » téléchargé en .xlsx (onglet Clients en premier). */
  function panneauImportComptes() {
    return `<div class="panel">
      <h2 class="bo-h2">Comptes clients · fichiers et import des e-mails</h2>
      <p class="bo-hint">Les clients se connectent avec leur <strong>e-mail</strong>, leur <strong>n° client</strong> ou leur <strong>identifiant</strong> : le lien de connexion part toujours à l'e-mail enregistré ici. Importez un fichier Excel ou CSV avec les colonnes « Code client » (ou N° client), « Email » et, si vous en avez, « Identifiant ». Plusieurs adresses dans une case : la première est retenue. Les codes absents de l'ERP sont ignorés.</p>
      <label class="bo-check mv-import__remplacer"><input type="checkbox" data-boc="cpt-remplacer" ${bo.cptRemplacer ? 'checked' : ''}> <span>Remplacer les e-mails et identifiants déjà enregistrés (sinon seuls les comptes sans e-mail sont complétés)</span></label>
      <div class="panel__row">
        <label class="btn btn--sm btn--red file-btn">⬆ Déposer et importer un fichier clients<input type="file" data-bofile="cpt-stock" accept=".xlsx,.xls,.csv,.txt" hidden></label>
        <label class="btn btn--sm btn--outline file-btn">Importer sans stocker<input type="file" data-bofile="comptes" accept=".xlsx,.xls,.csv,.txt" hidden></label>
      </div>
      ${admin.cptRapport ? `<div class="report">${admin.cptRapport}</div>` : ''}
      ${vueFichiersClients()}
    </div>`;
  }
  /* Fichiers clients stockés : Supabase Storage, compartiment privé « fichiers-clients » (administrateurs seulement). */
  const BUCKET_CLIENTS = 'fichiers-clients';
  async function chargerFichiersClients() {
    admin.fichiersClients = { chargement: true };
    if (!admin.session || apercuSansConnexion()) { admin.fichiersClients = { apercu: true }; return; }
    try {
      const sb = await supabaseAdmin();
      const { data: l, error } = await sb.storage.from(BUCKET_CLIENTS).list('', { limit: 200, sortBy: { column: 'created_at', order: 'desc' } });
      if (error) throw error;
      const { data: j } = await sb.from('site_fichiers_clients_imports').select('chemin,importe_le,par').order('importe_le', { ascending: false }).limit(500);
      const imports = {}; (j || []).forEach(x => { if (!imports[x.chemin]) imports[x.chemin] = x; });
      admin.fichiersClients = { liste: (l || []).filter(x => x.id), imports };
    } catch (e) { admin.fichiersClients = { erreur: e.message || String(e) }; }
    if (location.hash.startsWith('#/admin')) rendreAdmin();
  }
  function vueFichiersClients() {
    if (!admin.fichiersClients) {
      if (!admin.session || apercuSansConnexion()) admin.fichiersClients = { apercu: true };
      else { admin.fichiersClients = { chargement: true }; setTimeout(chargerFichiersClients); }
    }
    const f = admin.fichiersClients;
    const tete = '<p class="bo-h3">Fichiers clients stockés</p><p class="bo-hint">Espace privé du site (Supabase), visible uniquement par les administrateurs Jonas. Seules les colonnes Code client, Société, Email (et Identifiant) sont gardées : mots de passe web, téléphones et autres colonnes sont retirés avant le stockage. Chaque dépôt est gardé avec sa date : vous pouvez le retélécharger, le réimporter ou le supprimer.</p>';
    if (f.apercu) return tete + '<p class="bo-hint">Disponible une fois connecté en administrateur.</p>';
    if (f.chargement) return tete + '<p class="bo-hint">Chargement…</p>';
    if (f.erreur) return tete + `<p class="ko">✗ ${esc(f.erreur)}</p>`;
    if (!f.liste.length) return tete + '<p class="bo-hint">Aucun fichier stocké pour l\'instant.</p>';
    const d = v => v ? new Date(v).toLocaleString('fr-FR', { dateStyle: 'short', timeStyle: 'short', timeZone: 'Europe/Paris' }) : '—';
    return tete + `<div class="table-wrap"><table class="table">
      <thead><tr><th>Fichier</th><th>Déposé le</th><th>Taille</th><th>Dernier import</th><th></th></tr></thead>
      <tbody>${f.liste.map(x => { const imp = f.imports[x.name]; return `<tr>
        <td><strong>${esc(x.name.replace(/^\d{4}-\d{2}-\d{2}_\d{4}_/, ''))}</strong></td>
        <td>${d(x.created_at)}</td>
        <td>${x.metadata?.size ? fmtNb(Math.round(x.metadata.size / 1024)) + ' Ko' : '—'}</td>
        <td>${imp ? `${d(imp.importe_le)}${imp.par ? `<br><small>${esc(imp.par)}</small>` : ''}` : '—'}</td>
        <td style="white-space:nowrap"><button type="button" class="bo-mini bo-mini--txt" data-bo="fc-telecharger" data-arg="${esc(x.name)}">Télécharger</button>
          <button type="button" class="bo-mini bo-mini--txt" data-bo="fc-importer" data-arg="${esc(x.name)}">Importer</button>
          <button type="button" class="bo-mini bo-mini--txt" data-bo="fc-supprimer" data-arg="${esc(x.name)}">Supprimer</button></td>
      </tr>`; }).join('')}</tbody></table></div>`;
  }
  async function lireFichierClient(nom) {
    const sb = await supabaseAdmin();
    const { data: blob, error } = await sb.storage.from(BUCKET_CLIENTS).download(nom);
    if (error) throw error;
    return new File([blob], nom.replace(/^\d{4}-\d{2}-\d{2}_\d{4}_/, ''), { type: blob.type });
  }
  async function importerFichierClient(nom) {
    const msg = await importerComptes(await lireFichierClient(nom));
    const sb = await supabaseAdmin();
    await sb.from('site_fichiers_clients_imports').insert({ chemin: nom, par: admin.email || null, rapport: { message: msg } });
    await chargerFichiersClients();
    return msg;
  }
  async function deposerFichierClient(fichier) {
    if (!admin.session || apercuSansConnexion()) throw new Error('connectez-vous à l\'admin avec votre compte Google Jonas pour stocker le fichier');
    fichier = await nettoyerFichierClients(fichier);
    const sb = await supabaseAdmin(), t = new Date(), p2 = n => String(n).padStart(2, '0');
    const propre = fichier.name.normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/[^\w.\-]+/g, '_');
    const nom = `${t.getFullYear()}-${p2(t.getMonth() + 1)}-${p2(t.getDate())}_${p2(t.getHours())}${p2(t.getMinutes())}_${propre}`;
    const { error } = await sb.storage.from(BUCKET_CLIENTS).upload(nom, fichier, { contentType: fichier.type || 'application/octet-stream', upsert: false });
    if (error) throw new Error('stockage impossible : ' + error.message);
    return importerFichierClient(nom);
  }
  // En-têtes reconnus : « Code client », « N° client », « Code tiers », « Client »… et « Email », « E-mail », « Mail », « Courriel »…
  const estCodeClient = h => /^(code|n|no|num|numero)\W*(client|tiers)$/.test(h) || ['client', 'code', 'tiers'].includes(h);
  const estEmail = h => /^(adresse\W*)?(e\W?mail|mail|courriel)s?(\W*(principal|client|contact))?$/.test(h);
  /** Copie nettoyée d'un fichier clients : seulement Code client, Société et Email (+ Identifiant).
      Toute autre colonne (mots de passe web, téléphones, contacts…) est retirée avant stockage. */
  async function nettoyerFichierClients(fichier) {
    const n = v => normaliser(String(v ?? '')).trim();
    await chargerScript(URL_XLSX);
    const wb = window.XLSX.utils.book_new(); let nb = 0;
    for (const { nom, lignes } of await lireTableur(fichier, { onglets: true })) {
      const iTete = lignes.findIndex(l => (l || []).some(c => estCodeClient(n(c))) && (l || []).some(c => estEmail(n(c))));
      if (iTete < 0) continue;
      const tete = lignes[iTete].map(n);
      const cols = [['Code client', tete.findIndex(estCodeClient)], ['Société', tete.findIndex(h => /^(societe|raison sociale|nom|nom client|enseigne)$/.test(h))],
        ['Email', tete.findIndex(estEmail)], ['Identifiant', tete.findIndex(h => /^(identifiant|login)$/.test(h))]].filter(([, i]) => i >= 0);
      const sortie = [cols.map(([t]) => t), ...lignes.slice(iTete + 1).filter(l => String(l?.[cols[0][1]] ?? '').trim()).map(l => cols.map(([, i]) => l[i] ?? ''))];
      window.XLSX.utils.book_append_sheet(wb, window.XLSX.utils.aoa_to_sheet(sortie), String(nom).slice(0, 31)); nb++;
    }
    if (!nb) throw new Error('colonnes « Code client » et « Email » introuvables');
    const octets = window.XLSX.write(wb, { type: 'array', bookType: 'xlsx' });
    return new File([octets], fichier.name.replace(/\.(xlsx|xls|csv|txt)$/i, '') + '.xlsx', { type: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet' });
  }
  async function importerComptes(fichier) {
    // Tous les onglets qui ont « Code client » + « Email » (ex. Clients TCI : « Clients 2026 » puis « Clients ») ;
    // un même client présent dans plusieurs onglets : on garde le premier e-mail valide trouvé.
    const n = v => normaliser(String(v ?? '')).trim();
    const reMail = /^[^\s@;,]+@[^\s@;,]+\.[a-z]{2,}$/i;
    const parCode = new Map(), lus = [];
    for (const { nom, lignes } of await lireTableur(fichier, { onglets: true })) {
      const iTete = lignes.findIndex(l => (l || []).some(c => estCodeClient(n(c))) && (l || []).some(c => estEmail(n(c))));
      if (iTete < 0) continue;
      const tete = lignes[iTete].map(n);
      const iCode = tete.findIndex(estCodeClient), iMail = tete.findIndex(estEmail), iId = tete.findIndex(h => /^(identifiant|login)$/.test(h));
      let nb = 0;
      lignes.slice(iTete + 1).forEach(l => {
        const code = String(l?.[iCode] ?? '').trim(); if (!code) return; nb++;
        const email = String(l[iMail] ?? '').split(/[\s;,/]+/).map(x => x.trim().replace(/^mailto:/i, '')).find(x => reMail.test(x)) || '';
        const identifiant = iId >= 0 ? String(l[iId] ?? '').trim() : '';
        const avant = parCode.get(code) || { num_client: code, email: '', identifiant: '' };
        parCode.set(code, { num_client: code, email: avant.email || email, identifiant: avant.identifiant || identifiant });
      });
      lus.push(`${nom} (${fmtNb(nb)})`);
    }
    if (!lus.length) throw new Error('colonnes « Code client » et « Email » introuvables');
    const tous = [...parCode.values()], sansMail = tous.filter(x => !x.email).length;
    const p_lignes = tous.filter(x => x.email || x.identifiant);
    if (!admin.session) throw new Error('connectez-vous à l\'admin avec votre compte Google Jonas pour enregistrer les comptes');
    const sb = await supabaseAdmin();
    const { data: r, error } = await sb.rpc('admin_importer_comptes', { p_lignes, p_remplacer: !!bo.cptRemplacer });
    if (error) throw new Error(error.message);
    admin.cptRapport = `<p>Onglets lus : ${esc(lus.join(', '))}.</p><p>✓ ${fmtNb(tous.length)} client${tous.length > 1 ? 's' : ''} lu${tous.length > 1 ? 's' : ''} : ${fmtNb(r.crees)} compte${r.crees > 1 ? 's' : ''} créé${r.crees > 1 ? 's' : ''}, ${fmtNb(Math.max(0, r.maj - r.crees))} mis à jour.</p>
      <p><strong>${fmtNb(r.avec_email)}</strong> compte${r.avec_email > 1 ? 's' : ''} sur ${fmtNb(r.total)} ont maintenant un e-mail et peuvent se connecter.</p>`
      + (sansMail ? `<p>${fmtNb(sansMail)} client${sansMail > 1 ? 's' : ''} sans e-mail valide dans le fichier.</p>` : '')
      + (r.inconnus ? `<p class="ko">✗ ${fmtNb(r.inconnus)} code${r.inconnus > 1 ? 's' : ''} client absent${r.inconnus > 1 ? 's' : ''} de l'ERP, ignoré${r.inconnus > 1 ? 's' : ''} (${esc((r.exemples_inconnus || []).join(', '))}${r.inconnus > 15 ? '…' : ''}).</p>` : '')
      + (r.identifiants_pris ? `<p class="ko">✗ ${r.identifiants_pris} identifiant${r.identifiants_pris > 1 ? 's' : ''} déjà utilisé${r.identifiants_pris > 1 ? 's' : ''} par un autre client, ignoré${r.identifiants_pris > 1 ? 's' : ''}.</p>` : '')
      + (r.emails_partages ? `<p>ℹ️ ${fmtNb(r.emails_partages)} e-mail${r.emails_partages > 1 ? 's' : ''} partagé${r.emails_partages > 1 ? 's' : ''} par plusieurs comptes : ces clients se connectent de préférence avec leur n° client.</p>` : '');
    return `Comptes importés : ${fmtNb(r.avec_email)} avec e-mail`;
  }

  function modeleMinimums(grille) {
    const lignes = [['Grille', 'Référence', 'EAN', 'Désignation', 'Pièces / colis', 'Minimum (pcs)', 'Pas (pcs)']];
    const liste = data.produits.filter(p => !p.exemple && !p.fobSeulement).sort((a, b) => String(a.ref).localeCompare(String(b.ref)));
    liste.forEach(p => { const m = pres.minimums?.[grille]?.[p.ref] || {}; lignes.push([grille, p.ref, chiffres(p.ean) || '', p.designation, p.piecesColis ?? '', m.min ?? '', m.min ? (m.pas ?? m.min) : '']); });
    exporterExcelFichier(`Minimums_de_vente_${grille}_${dateFichier()}.xlsx`, [{ nom: 'Minimums', titre: `Minimums de vente · grille ${grille}`, lignes,
      largeurs: [10, 12, 16, 40, 12, 14, 12], saisie: ['Minimum (pcs)', 'Pas (pcs)'], formats: { 'EAN': '@', 'Minimum (pcs)': '#,##0', 'Pas (pcs)': '#,##0' },
      note: 'Remplissez « Minimum (pcs) » et « Pas (pcs) » (en bleu), puis importez ce fichier dans l\'admin › Ports & clients. Vide = vente au colis normale.' }]);
  }
  async function importerMinimums(fichier) {
    const lignes = await lireTableur(fichier);
    const n = s => normaliser(String(s ?? '')).trim();
    // Ligne d'en-tête : la première qui contient une colonne « minimum » / « mv »
    const iTete = lignes.findIndex(l => (l || []).some(c => /^(minimum|min|mv)\b/.test(n(c))));
    if (iTete < 0) throw new Error('colonne « Minimum » introuvable');
    const tete = lignes[iTete].map(n);
    const col = re => tete.findIndex(h => re.test(h));
    const iRef = col(/^(reference|ref|code|article)/), iEan = col(/^(ean|gencod)/), iMin = col(/^(minimum|min|mv)\b/), iPas = col(/^pas\b/), iGr = col(/^(grille|groupe|categorie)/);
    if (iRef < 0 && iEan < 0) throw new Error('colonne « Référence » ou « EAN » introuvable');
    const parEan = new Map(data.produits.map(p => [chiffres(p.ean), p]));
    const res = new Map(), inconnus = [], arrondis = [];
    lignes.slice(iTete + 1).forEach(l => {
      if (!l || !l.some(c => String(c ?? '').trim())) return;
      const code = String(l[iRef] ?? '').trim(), ean = chiffres(l[iEan] ?? '');
      const p = (code && (produitsParRef.get(code) || produitsParRef.get(code.toUpperCase()))) || (ean && parEan.get(ean));
      if (!p) { if (code || ean) inconnus.push(code || ean); return; }
      const g = (iGr >= 0 && String(l[iGr] ?? '').trim()) || bo.mvGrille;
      const pc = p.piecesColis || 1, num = v => Math.round(+String(v ?? '').replace(',', '.').replace(/\s/g, '')) || 0;
      let min = num(l[iMin]), pas = iPas >= 0 ? num(l[iPas]) : 0;
      if (min > 0) {
        const m2 = Math.ceil(min / pc) * pc, p2 = Math.ceil((pas || min) / pc) * pc;
        if (m2 !== min || (pas && p2 !== pas)) arrondis.push(p.ref);
        min = m2; pas = p2;
      }
      if (!res.has(g)) res.set(g, new Map());
      res.get(g).set(p.ref, min > 0 ? { min, pas } : null);
    });
    // Application locale + Supabase
    let poses = 0, retires = 0; const erreurs = [];
    const sb = admin.session ? await supabaseAdmin() : null;
    for (const [g, m] of res) {
      pres.minimums = pres.minimums || {};
      const avant = pres.minimums[g] || {};
      const apres = bo.mvRemplacer ? {} : { ...avant };
      m.forEach((v, ref) => { if (v) apres[ref] = v; else delete apres[ref]; });
      const aRetirer = Object.keys(avant).filter(r => !apres[r]);
      poses += [...m.values()].filter(Boolean).length; retires += aRetirer.length;
      pres.minimums[g] = apres;
      if (sb) {
        const lignesSb = Object.entries(apres).filter(([r]) => m.has(r)).map(([r, v]) => ({ categorie: g, reference: r, minimum: v.min, pas: v.pas, maj: new Date().toISOString() }));
        for (let i = 0; i < aRetirer.length; i += 300) {
          const { error } = await sb.from('site_minimums').delete().eq('categorie', g).in('reference', aRetirer.slice(i, i + 300));
          if (error) erreurs.push(error.message);
        }
        for (let i = 0; i < lignesSb.length; i += 500) {
          const { error } = await sb.from('site_minimums').upsert(lignesSb.slice(i, i + 500));
          if (error) erreurs.push(error.message);
        }
      }
    }
    normaliserPanier();
    const grilles = [...res.keys()].join(', ') || bo.mvGrille;
    admin.mvRapport = `<p>✓ Grille${res.size > 1 ? 's' : ''} ${esc(grilles)} : ${poses} minimum${poses > 1 ? 's' : ''} enregistré${poses > 1 ? 's' : ''}, ${retires} retiré${retires > 1 ? 's' : ''}.</p>`
      + (arrondis.length ? `<p>${arrondis.length} valeur${arrondis.length > 1 ? 's' : ''} arrondie${arrondis.length > 1 ? 's' : ''} au colis entier (${esc(arrondis.slice(0, 8).join(', '))}${arrondis.length > 8 ? '…' : ''}).</p>` : '')
      + (inconnus.length ? `<p class="ko">✗ ${inconnus.length} référence${inconnus.length > 1 ? 's' : ''} inconnue${inconnus.length > 1 ? 's' : ''} : ${esc(inconnus.slice(0, 12).join(', '))}${inconnus.length > 12 ? '…' : ''}</p>` : '')
      + (erreurs.length ? `<p class="ko">✗ Supabase : ${esc(erreurs[0])} (réglage gardé dans ce navigateur seulement)</p>` : !sb ? '<p class="ko">Aperçu sans connexion : minimums gardés dans ce navigateur seulement.</p>' : '<p>Enregistré dans Supabase : les clients de la grille les reçoivent à leur prochaine connexion.</p>');
    return `Minimums importés : ${poses}`;
  }

  /** Admin : minimum de vente et pas (en pièces) du produit pour chaque groupe de clients. */
  function minimumsAdmin(p) {
    const pc = p.piecesColis;
    return `<p class="bo-hint">Colisage réel : ${pc ? `colis de ${pieces(pc)} pcs` : 'inconnu'} (il reste affiché aux clients). Ex. GSA : minimum 80, pas 80 → le client commande 80, 160, 240… pièces. Valeurs arrondies au colis. Vide = vente au colis normale.</p>
      <div class="table-wrap"><table class="table bo-min">
        <thead><tr><th>Groupe</th><th>Minimum (pcs)</th><th>Pas (pcs)</th><th>Soit</th></tr></thead>
        <tbody>${pres.categoriesClients.map(c => {
          const m = pres.minimums?.[c]?.[p.ref] || {};
          const minC = m.min && pc ? Math.max(1, Math.ceil(m.min / pc)) : null, pasC = m.min && pc ? Math.max(1, Math.round((m.pas || m.min) / pc)) : null;
          return `<tr><td><strong>${esc(c)}</strong></td>
            <td><input type="number" min="0" step="${pc || 1}" data-boc="p-min" data-arg="${esc(c)}|min" value="${m.min ?? ''}" placeholder="—"></td>
            <td><input type="number" min="0" step="${pc || 1}" data-boc="p-min" data-arg="${esc(c)}|pas" value="${m.pas ?? ''}" placeholder="${m.min ?? '—'}"></td>
            <td>${minC ? `${minC} colis min., puis par ${pasC} colis` : '<small>au colis</small>'}</td></tr>`;
        }).join('')}</tbody>
      </table></div>`;
  }

  function changeAdmin(champ, arg, el) {
    const o = pres.onglets.find(x => x.id === bo.onglet);
    const groupe = () => pres.groupes.find(x => x.id === bo.groupe);
    const cible = () => (arg === 'g' || champ.startsWith('g-')) ? groupe() : reglageModifiable(bo.ref);
    const vis = () => { const c = cible(); return (c.visibilite = c.visibilite || { restreint: false, categories: [], clients: [] }); };
    if (champ === 'aut-mq') { bo.autMq = el.value; rendreAdmin(); return; }
    switch (champ) {
      case 'onglet-nom': o.nom = el.value.trim() || o.nom; break;
      case 'onglet-masque': o.masque = el.checked; break;
      case 'p-masque': reglageModifiable(bo.ref).masque = el.checked; break;
      case 'p-forcer': reglageModifiable(bo.ref).forcer = el.checked; break;
      case 'p-onglet': {
        const t = pres.onglets.find(x => x.id === arg);
        t.refs = el.checked ? [...new Set([...(t.refs || []), bo.ref])] : (t.refs || []).filter(r => r !== bo.ref); break;
      }
      case 'vis-mode': vis().restreint = el.value === 'restreint'; break;
      case 'vis-cat': {
        const v = vis();
        v.categories = el.checked ? [...new Set([...(v.categories || []), el.value])] : (v.categories || []).filter(c => c !== el.value); break;
      }
      case 'vis-grp': {
        const v = vis();
        v.groupes = el.checked ? [...new Set([...(v.groupes || []), el.value])].filter(x => x === el.value || !x.startsWith(el.value + '.')) : (v.groupes || []).filter(c => c !== el.value); break;
      }
      case 'bl-grp': {
        const c = cible(); const b = (c.bloques = c.bloques || { categories: [], clients: [] });
        b.groupes = el.checked ? [...new Set([...(b.groupes || []), el.value])].filter(x => x === el.value || !x.startsWith(el.value + '.')) : (b.groupes || []).filter(x => x !== el.value); break;
      }
      case 'vis-clients': vis().clients = el.value.split(/[,;\s]+/).map(s => s.trim()).filter(Boolean); break;
      case 'bl-cat': {
        const c = cible(); const b = (c.bloques = c.bloques || { categories: [], clients: [] });
        b.categories = el.checked ? [...new Set([...(b.categories || []), el.value])] : (b.categories || []).filter(x => x !== el.value); break;
      }
      case 'bl-clients': { const c = cible(); (c.bloques = c.bloques || { categories: [], clients: [] }).clients = el.value.split(/[,;\s]+/).map(x => x.trim()).filter(Boolean); break; }
      case 'p-badge': { const rg = reglageModifiable(bo.ref); if (el.value === 'auto') delete rg.badge; else rg.badge = el.value; break; }
      case 'p-nom': { const rg = reglageModifiable(bo.ref); if (el.value.trim()) rg.designation = el.value.trim(); else delete rg.designation; break; }
      case 'p-desc': { const rg = reglageModifiable(bo.ref); if (el.value.trim()) rg.description = el.value.trim(); else delete rg.description; break; }
      case 'p-min': {
        const [cat, champ2] = arg.split('|'), ref = bo.ref, p = produitsParRef.get(ref), pc = p?.piecesColis || 1;
        pres.minimums = pres.minimums || {}; pres.minimums[cat] = pres.minimums[cat] || {};
        const m = { ...(pres.minimums[cat][ref] || {}) };
        const v = Math.round(+String(el.value).replace(',', '.'));
        if (v > 0) m[champ2] = Math.ceil(v / pc) * pc; else delete m[champ2]; // arrondi au colis
        if (!m.min) delete pres.minimums[cat][ref]; else { m.pas = m.pas || m.min; pres.minimums[cat][ref] = m; }
        normaliserPanier();
        // Enregistré dans Supabase : mon_compte renvoie à chaque client les minimums de son groupe
        if (admin.session) supabaseAdmin().then(sb => m.min
          ? sb.from('site_minimums').upsert({ categorie: cat, reference: ref, minimum: m.min, pas: m.pas, maj: new Date().toISOString() })
          : sb.from('site_minimums').delete().eq('categorie', cat).eq('reference', ref))
          .then(({ error }) => toast(error ? 'Réglage local seulement : ' + error.message : `Minimum ${cat} enregistré`));
        break;
      }
      case 'p-pvc': { const rg = reglageModifiable(bo.ref); const v = parseFloat(String(el.value).replace(',', '.')); if (Number.isFinite(v)) rg.pvc = v; else delete rg.pvc; break; }
      case 'p-prix': case 'p-pal': {
        const v = parseFloat(String(el.value).replace(',', '.').replace(/\s/g, ''));
        pres.prixSaisis = pres.prixSaisis || {}; const g = (pres.prixSaisis[arg] = pres.prixSaisis[arg] || {});
        const x = (g[bo.ref] = g[bo.ref] || {}); x[champ === 'p-pal' ? 'palette' : 'colis'] = Number.isFinite(v) && v >= 0 ? Math.round(v * 100) / 100 : null;
        if (champ === 'p-prix') { const rg = reglageModifiable(bo.ref); if (rg.prix) { delete rg.prix[arg]; if (!Object.keys(rg.prix).length) delete rg.prix; } }
        sauverPrixSaisi(arg, bo.ref); break;
      }
      case 'remise-pal': {
        const v = parseFloat(String(el.value).replace(',', '.'));
        if (!Number.isFinite(v) || v < 0 || v > 50) return toast('Remise palette entre 0 et 50 %');
        pres.remisePalette = v;
        if (admin.session) supabaseAdmin().then(sb => sb.from('site_reglages').upsert({ cle: 'remise_palette', valeur: { pct: v } }))
          .then(({ error }) => toast(error ? 'Erreur : ' + error.message : `Remise palette par défaut : ${v} %`));
        break;
      }
      case 'prix-cat': bo.cat = el.value; break;
      case 'ia-consigne': ia.consigne = el.value; return;
      case 'ia-marque': ia.marque = el.value.trim(); rendreAdmin(); return;
      case 'ia-charte': {
        if (!ia.marque) return;
        const v = el.value.trim();
        if (arg === 'logo' && v && !/^https:\/\//.test(v)) return toast('Adresse https:// attendue');
        pres.chartes = { ...(pres.chartes || {}), [ia.marque]: { ...charteMarque(ia.marque), [arg]: v } };
        break;
      }
      case 'ia-format': ia.format = el.checked ? 'paysage' : 'carre'; return;
      case 'cat-marge': {
        const l = new Set(pres.categoriesAvecMarge || CONFIG.categoriesAvecMarge);
        el.checked ? l.add(el.value) : l.delete(el.value); pres.categoriesAvecMarge = [...l]; break;
      }
      case 'cat-arrivages': {
        const l = new Set(pres.arrivagesCategories || CONFIG.arrivagesCategories);
        el.checked ? l.add(el.value) : l.delete(el.value); pres.arrivagesCategories = [...l];
        // Enregistré aussi dans Supabase : c'est lui qui décide ce que reçoit chaque client connecté
        if (admin.session) supabaseAdmin().then(sb => sb.from('site_reglages').upsert({ cle: 'arrivages_categories', valeur: pres.arrivagesCategories, maj: new Date().toISOString() }))
          .then(({ error }) => toast(error ? 'Réglage local seulement : ' + error.message : 'Arrivages : groupes enregistrés'));
        break;
      }
      case 'mv-grille': bo.mvGrille = el.value; admin.mvRapport = ''; break;
      case 'px-grille': bo.pxGrille = el.value; admin.pxRapport = ''; break;
      case 'mv-remplacer': bo.mvRemplacer = el.checked; return;
      case 'cpt-remplacer': bo.cptRemplacer = el.checked; return;
      case 'cmd-filtre': admin.cmdFiltre = el.value; admin.commandesChargees = false; rendreAdmin(); return;
      case 'cmd-statut': {
        const c = (admin.commandes || []).find(x => x.id === arg); if (!c) return;
        c.statut = el.value;
        if (admin.session) supabaseAdmin().then(sb => sb.from('site_commandes').update({ statut: el.value, traite_par: admin.email || null, traite_le: new Date().toISOString() }).eq('id', arg))
          .then(({ error }) => toast(error ? 'Erreur : ' + error.message : `${c.numero} : ${STATUTS_CMD[el.value]}`));
        return;
      }
      case 'of': bo.offre[arg] = el.value; return;
      case 'pe': bo.preeng[arg] = el.value; return;
      case 'pr': bo.promo[arg] = el.value; return;
      case 'acc': { const v = el.type === 'checkbox' ? el.checked : el.value; ecrirePath(brouillonAccueil(), arg, v); if (el.type === 'checkbox' || el.tagName === 'SELECT' || el.type === 'date') break; return; }
      case 'acc-refs': { brouillonAccueil()[arg].refs = el.value.split(/[\s,;]+/).filter(Boolean).map(v => (produitsParRef.get(v) || produitsParRef.get(v.toUpperCase()) || data.produits.find(x => chiffres(x.ean) === chiffres(v) && chiffres(v)))?.ref || v); break; }
      case 'pr-grp': { const l = new Set(bo.promo.groupes); el.checked ? l.add(el.value) : l.delete(el.value); bo.promo.groupes = [...l]; return; }
      case 'pr-remise': bo.promo.lignes[+arg].remise = el.value === '' ? null : Math.min(90, Math.max(0, +el.value)); if (el.value !== '') bo.promo.lignes[+arg].prix = null; break;
      case 'pr-prix': bo.promo.lignes[+arg].prix = el.value === '' ? null : Math.max(0, +el.value); if (el.value !== '') bo.promo.lignes[+arg].remise = null; break;
      case 'pe-grp': { const l = new Set(bo.preeng.groupes); el.checked ? l.add(el.value) : l.delete(el.value); bo.preeng.groupes = [...l]; return; }
      case 'pe-prix': bo.preeng.lignes[+arg].prix = el.value === '' ? null : Math.max(0, +el.value); return;
      case 'pe-min': bo.preeng.lignes[+arg].min = Math.max(1, Math.round(+el.value || 1)); return;
      case 'of-cat': { const l = new Set(bo.offre.categories); el.checked ? l.add(el.value) : l.delete(el.value); bo.offre.categories = [...l]; compterDestinataires(); break; }
      case 'of-qte': bo.offre.lignes[+arg].qte = Math.max(1, +el.value || 1); return;
      case 'of-type': bo.offre.lignes[+arg].type = el.value; return;
      case 'fobf': {
        const f = bo.fobForm || (bo.fobForm = fobVide());
        const v = el.value;
        if (arg === 'photos') f.photos = v.split(/\s+/).filter(Boolean);
        else f[arg] = v;
        if (arg === 'reference') { const p = produitsParRef.get(v.trim()) || produitsParRef.get(v.trim().toUpperCase()); if (p) { bo.fobForm = fobDepuisProduit(p); toast('Produit existant chargé : ' + p.designation); } }
        return arg === 'reference' ? rendreAdmin() : undefined;
      }
      case 'car': {
        const [i, champ2] = arg.split('|'), l = carrouselCourant(), d = l[+i]; if (!d) return;
        let v = el.value.trim();
        if (champ2 === 'type') { d.type = v; d.cible = v === 'produit' ? '' : collectionsCarrousel()[0]?.lien || ''; }
        else if (champ2 === 'cible' && d.type === 'produit') { const p = produitsParRef.get(v) || produitsParRef.get(v.toUpperCase()); if (v && !p) toast('Référence inconnue : ' + v); d.cible = p ? p.ref : v; }
        else if (champ2 === 'image' && v && !/^https:\/\//.test(v) && !/^images\//.test(v)) { toast('Adresse https:// attendue'); return; }
        else { if (v) d[champ2] = v; else delete d[champ2]; }
        if (champ2 === 'cible' && d.type !== 'produit') d.cible = v;
        sauverCarrousel(l); break;
      }
      case 'a-la-une': {
        const l = [...(pres.aLaUne || []), '', '', '', '', ''].slice(0, 5);
        const v = el.value.trim(), p = v && (produitsParRef.get(v) || produitsParRef.get(v.toUpperCase()));
        if (v && !p) toast('Référence inconnue : ' + v);
        l[+arg] = p ? p.ref : v;
        pres.aLaUne = l.filter((x, i) => x || l.slice(i + 1).some(Boolean));
        const valides = l.filter(x => x && produitsParRef.has(x));
        if (admin.session) supabaseAdmin().then(sb => sb.from('site_reglages').upsert({ cle: 'a_la_une', valeur: valides, maj: new Date().toISOString() }))
          .then(({ error }) => toast(error ? 'Réglage local seulement : ' + error.message : 'À la une enregistré'));
        break;
      }
      case 'cif-reglage': {
        const v = Math.round(+el.value); if (!(v > 0)) return toast('Valeur invalide');
        pres.cif = { ...reglagesCif(), [arg]: v };
        if (admin.session) supabaseAdmin().then(sb => sb.from('site_reglages').upsert({ cle: 'cif', valeur: pres.cif, maj: new Date().toISOString() }))
          .then(({ error }) => toast(error ? 'Réglage local seulement : ' + error.message : 'CIF : réglage enregistré'));
        break;
      }
      case 'franco': {
        const f = { defaut: CONFIG.francoDefaut, groupes: {}, ...(pres.franco || {}) }; f.groupes = { ...(f.groupes || {}) };
        const v = String(el.value).trim() === '' ? null : Math.max(0, +String(el.value).replace(',', '.') || 0);
        if (!arg) f.defaut = v ?? CONFIG.francoDefaut; else if (v == null) delete f.groupes[arg]; else f.groupes[arg] = v;
        pres.franco = f;
        // Enregistré dans Supabase : mon_compte renvoie à chaque client le franco de son groupe
        if (admin.session) supabaseAdmin().then(sb => sb.from('site_reglages').upsert({ cle: 'franco_par_groupe', valeur: f, maj: new Date().toISOString() }))
          .then(({ error }) => toast(error ? 'Réglage local seulement : ' + error.message : 'Franco enregistré'));
        break;
      }
      case 'contact-xl': pres.contactExcel = { ...(pres.contactExcel || {}), [arg]: el.value.trim() }; break;
      case 'c-q': bo.cq = el.value; rendreAdmin(); return;
      case 'c-grpf': bo.cgrp = el.value; rendreAdmin(); return;
      case 'c-grp': classerClients([arg], el.value); return;
      case 'c-grp-masse': {
        if (!el.value) return;
        const l = clientsFiltres();
        if (!confirm(el.value === '-' ? `Remettre les ${l.length} clients affichés dans le groupe déduit de leur catégorie TCI ?` : `Classer les ${l.length} clients affichés dans « ${libelleGroupe(el.value)} » ?`)) { el.value = ''; return; }
        classerClients(l.map(c => c.num_client), el.value === '-' ? '' : el.value); return;
      }
      case 'c-cat': bo.ccat = el.value; rendreAdmin(); return;
      case 'c-act': bo.cact = el.value; rendreAdmin(); return;
      case 'c-archsel': bo.carch = el.value; rendreAdmin(); return;
      case 'c-obj': majCompteClient(arg, 'objectif_annuel', el.value === '' ? null : +el.value); return;
      case 'c-ident': majCompteClient(arg, 'identifiant', el.value.trim()); return;
      case 'c-mail': majCompteClient(arg, 'email', el.value.trim()); return;
      case 'pos-produit': case 'pos-onglet': case 'pos-photo': {
        let liste, ecrire;
        if (champ === 'pos-produit') { liste = produitsOnglet(o).map(x => x.ref); ecrire = l => { pres.ordre[o.id] = l; }; }
        else if (champ === 'pos-onglet') { liste = [...pres.onglets]; ecrire = l => { pres.onglets = l; }; }
        else { const rg = reglageModifiable(bo.ref); liste = rg.photos ? [...rg.photos] : [...(produitsParRef.get(bo.ref).photos || [])]; ecrire = l => { rg.photos = l; }; }
        const i = champ === 'pos-produit' ? liste.indexOf(arg) : champ === 'pos-onglet' ? liste.findIndex(x => x.id === arg) : +arg;
        const j = Math.min(liste.length, Math.max(1, parseInt(el.value, 10) || 1)) - 1;
        if (i < 0 || i === j) break;
        deplacer(liste, i, j); ecrire(liste);
        toast(`Placé en position ${j + 1}`); break;
      }
      case 'f-port': case 'f-prixFob': case 'f-prixConteneur20': case 'f-moqCartons': case 'f-volumeCarton': {
        const rg = reglageModifiable(bo.ref); rg.fob = rg.fob || {};
        const k = champ.slice(2);
        if (k === 'port') rg.fob.port = el.value || null;
        else { const v = parseFloat(String(el.value).replace(',', '.')); if (Number.isFinite(v)) rg.fob[k] = v; else delete rg.fob[k]; }
        break;
      }
      case 'g-nom': cible().nom = el.value.trim() || cible().nom; break;
      case 'g-masque': cible().masque = el.checked; break;
      case 'g-refs': cible().refs = el.value.split(/[\n,;]+/).map(s => s.trim().toUpperCase()).filter(Boolean)
        .map(r => produitsParRef.has(r) ? r : (data.produits.find(p => p.ref.toUpperCase() === r)?.ref || r)); break;
      case 'g-fam': {
        const g = cible();
        g.familles = el.checked ? [...new Set([...(g.familles || []), el.value])] : (g.familles || []).filter(f => f !== el.value); break;
      }
      default: return;
    }
    sauverPresentation(); appliquerReglages(); construireNavigation(); rendreAdmin();
  }

  /* ---------- Admin : Excel des réglages produits ----------
     Une ligne par produit ; à l'import, une cellule vide ne change rien, « - » efface le réglage. */
  const OUI = v => /^(oui|o|x|1|vrai|true|yes)$/i.test(String(v).trim());
  const listeTxt = a => (a || []).join(', ');
  const enListe = v => String(v).split(/[,;\s]+/).map(x => x.trim()).filter(Boolean);
  function colonnesAdmin() {
    return ['Référence', 'Désignation ERP', 'Rayon', 'Stock dispo', 'Masqué', 'Présenter en rupture', 'Pastille', 'Nom affiché', 'PVC ERP', 'PVC forcé',
      'Réservé à (catégories)', 'Réservé à (n° clients)', 'Catégories bloquées', 'Clients bloqués',
      'Port FOB', 'Prix FOB ($)', "Prix 20' ($)", 'MOQ (cartons)', 'Volume carton (m³)', 'Photos (adresses, 1re = principale)',
      ...categoriesTarifaires().flatMap(c => [`Prix ${c} ERP`, `Prix ${c} forcé`])];
  }
  async function exporterAdminExcel() {
    chargerGrilles();
    await new Promise(ok => { const t = setInterval(() => { if (!grillesErp?.chargement) { clearInterval(t); ok(); } }, 100); });
    const cats = categoriesTarifaires();
    const lignes = [colonnesAdmin(), ...data.produits.map(p => ligneAdmin(p, cats))];
    exporterExcel(`reglages-produits-jonas-${dateFichier()}.xlsx`, [
      { nom: 'Produits', titre: 'Réglages produits', lignes, largeurs: [14, 40, 12, 10, 8, 10, 9, 28, 8, 9, 18, 18, 18, 18, 14, 10, 10, 10, 11, 40] },
      { nom: 'Mode d\'emploi', lignes: [['Modifier les colonnes puis réimporter le fichier dans l\'espace administrateur (bouton « Importer un Excel »).'],
        ['Seules les cellules modifiées sont prises en compte. « - » = effacer le réglage (retour à l\'ERP).'], ['Masqué / Présenter en rupture : oui ou non.'],
        [`Pastilles : ${Object.keys(PASTILLES).filter(k => k !== 'auto').join(', ')}.`], ['Catégories et clients : séparés par des virgules.'],
        [`Ports : ${data.fob.ports.map(x => x.nom).join(', ')}.`], ['Les colonnes « ERP » et « Stock dispo » sont en lecture seule.']], largeurs: [100] }
    ]);
  }
  /** Ligne Excel d'un produit (sert à l'export et, à l'import, à repérer les cellules modifiées). */
  function ligneAdmin(p, cats) {
      const r = reglage(p.ref), f = { ...(p._erp?.fob || {}), ...(r.fob || {}) };
      return [p.ref, p._erp?.designation || p.designation, data.rayons.find(x => x.id === p.rayon)?.nom || '', p.stockDispo ?? '',
        r.masque ? 'oui' : '', forceEnRupture(p) ? 'oui' : '', r.badge || '', r.designation || '', p._erp?.pvc ?? '', r.pvc ?? '',
        r.visibilite?.restreint ? listeTxt(r.visibilite.categories) : '', r.visibilite?.restreint ? listeTxt(r.visibilite.clients) : '',
        listeTxt(r.bloques?.categories), listeTxt(r.bloques?.clients),
        f.port ? nomPort(f.port) : '', f.prixFob ?? '', f.prixConteneur20 ?? '', f.moqCartons ?? '', f.volumeCarton ?? '', r.photos ? r.photos.filter(u => !u.startsWith('data:')).join(' | ') : '',
        ...cats.flatMap(c => [grillesErp?.prix?.[p.ref]?.[c] ?? (c === 'MAA26' ? p._erp?.prixUnitaire ?? '' : ''), r.prix?.[c] ?? ''])];
  }
  async function importerAdminExcel(fichier) {
    const lignes = await lireTableur(fichier);
    chargerGrilles();
    await new Promise(ok => { const t = setInterval(() => { if (!grillesErp?.chargement) { clearInterval(t); ok(); } }, 100); });
    const tete = (lignes[0] || []).map(h => String(h).trim());
    const ref0 = colonnesAdmin();
    const pareil = (a, b) => { const na = parseFloat(String(a).replace(',', '.')), nb = parseFloat(String(b).replace(',', '.'));
      return String(a ?? '').trim() === String(b ?? '').trim() || (Number.isFinite(na) && Number.isFinite(nb) && Math.abs(na - nb) < 1e-9); };
    const col = nom => tete.indexOf(nom);
    if (col('Référence') < 0) return 'Colonne « Référence » introuvable';
    let n = 0, inconnues = 0;
    const efface = v => String(v).trim() === '-';
    const vide = v => v == null || String(v).trim() === '';
    const nombre = v => { const x = parseFloat(String(v).replace(',', '.')); return Number.isFinite(x) ? x : null; };
    lignes.slice(1).forEach(l => {
      const ref = String(l[col('Référence')] ?? '').trim(); if (!ref) return;
      if (!produitsParRef.has(ref)) { inconnues++; return; }
      const actuelle = ligneAdmin(produitsParRef.get(ref), categoriesTarifaires());
      const modifie = nom => { const i = col(nom), j = ref0.indexOf(nom); return i >= 0 && j >= 0 && !pareil(l[i], actuelle[j]); };
      let r = null; let change = false;
      const v = nom => col(nom) >= 0 ? l[col(nom)] : '';
      const champ = (nom, appliquer) => { if (!modifie(nom)) return; const x = v(nom); if (vide(x) && !efface(x)) return; r = r || reglageModifiable(ref); appliquer(x); change = true; };
      champ('Masqué', x => { if (efface(x)) delete r.masque; else r.masque = OUI(x); });
      champ('Présenter en rupture', x => { if (efface(x)) delete r.forcer; else r.forcer = OUI(x); });
      champ('Pastille', x => { const k = String(x).trim().toUpperCase(); if (efface(x)) delete r.badge; else r.badge = k === 'AUCUNE' ? 'aucune' : k; });
      champ('Nom affiché', x => { if (efface(x)) delete r.designation; else r.designation = String(x).trim(); });
      champ('PVC forcé', x => { if (efface(x)) delete r.pvc; else if (nombre(x) != null) r.pvc = nombre(x); });
      champ('Réservé à (catégories)', x => { if (efface(x)) delete r.visibilite; else r.visibilite = { ...(r.visibilite || {}), restreint: true, categories: enListe(x).map(c => c.toUpperCase()) }; });
      champ('Réservé à (n° clients)', x => { if (efface(x)) { if (r.visibilite) r.visibilite.clients = []; } else r.visibilite = { categories: [], ...(r.visibilite || {}), restreint: true, clients: enListe(x) }; });
      champ('Catégories bloquées', x => { r.bloques = { clients: [], ...(r.bloques || {}), categories: efface(x) ? [] : enListe(x).map(c => c.toUpperCase()) }; });
      champ('Clients bloqués', x => { r.bloques = { categories: [], ...(r.bloques || {}), clients: efface(x) ? [] : enListe(x) }; });
      champ('Port FOB', x => { r.fob = r.fob || {}; if (efface(x)) r.fob.port = null; else { const nom = normaliser(String(x)); const port = data.fob.ports.find(y => normaliser(y.nom) === nom || y.id === nom); if (port) r.fob.port = port.id; } });
      [['Prix FOB ($)', 'prixFob'], ["Prix 20' ($)", 'prixConteneur20'], ['MOQ (cartons)', 'moqCartons'], ['Volume carton (m³)', 'volumeCarton']].forEach(([nom, k]) =>
        champ(nom, x => { r.fob = r.fob || {}; if (efface(x)) delete r.fob[k]; else if (nombre(x) != null) r.fob[k] = nombre(x); }));
      champ('Photos (adresses, 1re = principale)', x => { if (efface(x)) delete r.photos; else r.photos = String(x).split('|').map(u => u.trim()).filter(u => /^https:\/\//.test(u)); });
      tete.forEach((h, i) => {
        const m = /^Prix (.+) forcé$/.exec(h); if (!m || vide(l[i]) || !modifie(h)) return;
        r = r || reglageModifiable(ref);
        r.prix = r.prix || {};
        if (efface(l[i])) delete r.prix[m[1]]; else if (nombre(l[i]) != null) r.prix[m[1]] = nombre(l[i]);
        if (!Object.keys(r.prix).length) delete r.prix;
        change = true;
      });
      if (change) n++;
    });
    return `${n} produit${n > 1 ? 's' : ''} mis à jour${inconnues ? ` · ${inconnues} référence${inconnues > 1 ? 's' : ''} inconnue${inconnues > 1 ? 's' : ''}` : ''}`;
  }

  /** Publie le catalogue généré par tools/sync_erp.py (data/catalogue-erp.json) dans Supabase, par paquets. */
  async function publierCatalogue(json) {
    const arts = Array.isArray(json?.articles) ? json.articles : null;
    if (!arts?.length) return toast('Fichier non reconnu : choisissez data/catalogue-erp.json');
    if (!confirm(`Publier ${arts.length.toLocaleString('fr-FR')} articles (généré le ${json.genereLe || '?'}) ? Les articles absents de ce fichier seront retirés du site.`)) return;
    const sb = await supabaseAdmin();
    const lot = new Date().toISOString().replace(/\D/g, '').slice(0, 14);
    const meta = { ...json }; delete meta.articles;
    const P = 400; let n = 0;
    try {
      for (let i = 0; i < arts.length; i += P) {
        const fin = i + P >= arts.length;
        toast(`Publication du catalogue… ${Math.min(i + P, arts.length)} / ${arts.length}`);
        const { data: r, error } = await sb.rpc('admin_publier_catalogue', { p_lot: lot, p_articles: arts.slice(i, i + P), p_meta: fin ? meta : null, p_fin: fin });
        if (error) throw error;
        n += r?.articles || 0;
        if (fin) toast(`Catalogue publié : ${n} articles${r?.supprimes ? `, ${r.supprimes} retirés` : ''}`);
      }
    } catch (e) { toast('Publication interrompue : ' + e.message); }
  }

  /** Fichiers choisis dans le back-office : photos produit, photo de rayon, import de réglages. */
  async function fichierAdmin(input) {
    const fichiers = [...input.files];
    if (!fichiers.length) return;
    try {
      if (input.dataset.bofile === 'catalogue') {
        const json = JSON.parse(await fichiers[0].text());
        input.value = '';
        await publierCatalogue(json);
        return;
      } else if (input.dataset.bofile === 'fobxl') {
        input.value = '';
        try { toast(await importerFobExcel(fichiers[0])); }
        catch (e) { admin.fobRapport = `<p class="ko">✗ Import impossible : ${esc(e.message)}</p>`; toast('Import impossible'); }
      } else if (input.dataset.bofile === 'cif') {
        input.value = '';
        try { toast(await importerCif(fichiers[0])); }
        catch (e) { admin.cifRapport = `<p class="ko">✗ Import impossible : ${esc(e.message)}</p>`; toast('Import impossible'); }
      } else if (input.dataset.bofile === 'cpt-stock') {
        input.value = '';
        try { toast(await deposerFichierClient(fichiers[0])); }
        catch (e) { admin.cptRapport = `<p class="ko">✗ ${esc(e.message)}</p>`; toast('Fichier non traité'); chargerFichiersClients(); }
      } else if (input.dataset.bofile === 'comptes') {
        input.value = '';
        try { toast(await importerComptes(fichiers[0])); }
        catch (e) { admin.cptRapport = `<p class="ko">✗ Import impossible : ${esc(e.message)}</p>`; toast('Import impossible'); }
      } else if (input.dataset.bofile === 'px') {
        input.value = '';
        try { toast(await importerPrix(fichiers[0])); }
        catch (e) { admin.pxRapport = `<p class="ko">✗ Import impossible : ${esc(e.message)}</p>`; toast('Import impossible'); }
      } else if (input.dataset.bofile === 'mv') {
        input.value = '';
        try { toast(await importerMinimums(fichiers[0])); }
        catch (e) { admin.mvRapport = `<p class="ko">✗ Import impossible : ${esc(e.message)}</p>`; toast('Import impossible'); }
      } else if (input.dataset.bofile === 'excel') {
        const res = await importerAdminExcel(fichiers[0]);
        input.value = '';
        toast(res); 
      } else if (input.dataset.bofile === 'acc-img') {
        try { await imageAccueil(input); } catch (e) { toast('Image non envoyée : ' + e.message); }
        return rendreAdmin();
      } else if (input.dataset.bofile === 'import') {
        const json = JSON.parse(await fichiers[0].text());
        pres = { ...pres, ...json, categoriesClients: json.categoriesClients || pres.categoriesClients };
        toast('Réglages importés');
      } else if (input.dataset.bofile === 'banniere') {
        const o = pres.onglets.find(x => x.id === bo.onglet);
        o.banniere = await fichierEnImage(fichiers[0], 1600);
        toast('Photo du rayon changée');
      } else {
        const rg = reglageModifiable(bo.ref);
        const ajout = await Promise.all(fichiers.map(f => fichierEnImage(f)));
        rg.photos = [...(rg.photos || produitsParRef.get(bo.ref).photos || []), ...ajout];
        toast(`${ajout.length} photo${ajout.length > 1 ? 's' : ''} ajoutée${ajout.length > 1 ? 's' : ''}`);
      }
    } catch { return toast('Fichier illisible'); }
    try { sauverPresentation(); localStorage.getItem(CLE_PRESENTATION); } catch { toast('Mémoire du navigateur pleine : téléchargez les réglages'); }
    appliquerReglages(); construireNavigation(); rendreAdmin();
  }

  /* =========================================================
     Piloter mon activité (#/pilotage) — le référencement du client :
     produits permanents, alertes de retour en stock, quantité par commande,
     forecast annuel, fréquence de commande → rappels, et prévisions pour les achats Jonas.
     Démo : enregistré dans ce navigateur. Production : table Supabase site_referencement.
     ========================================================= */
  const FREQUENCES = { 7: 'Chaque semaine', 14: 'Toutes les 2 semaines', 30: 'Chaque mois', 60: 'Tous les 2 mois', 90: 'Chaque trimestre', 180: 'Chaque semestre', 365: 'Une fois par an' };
  const clePilotage = () => 'jonas-pilotage-' + (data.client.numClient || 'client');
  let pilotage = null;
  function chargerPilotage() {
    if (pilotage) return pilotage;
    try { pilotage = JSON.parse(localStorage.getItem(clePilotage()) || 'null'); } catch { pilotage = null; }
    if (!pilotage) {
      // Première visite : le référencement part de l'historique de commandes
      pilotage = { refs: {} };
      historique.forEach(c => c.lignes.forEach(l => { if (produitsParRef.has(l.ref)) pilotage.refs[l.ref] = pilotage.refs[l.ref] || {}; }));
    }
    return pilotage;
  }
  function sauverPilotage() { try { localStorage.setItem(clePilotage(), JSON.stringify(pilotage)); } catch { /* ignoré */ } }

  /** Ce que dit l'historique d'un produit : dernière commande, quantité habituelle, fréquence constatée, volume annuel. */
  function habitudes(ref) {
    const cdes = historique.filter(c => c.lignes.some(l => l.ref === ref)).sort((a, b) => a.date.localeCompare(b.date));
    if (!cdes.length) return null;
    const lignes = cdes.map(c => c.lignes.find(l => l.ref === ref));
    const unite = lignes[lignes.length - 1].type;
    const qtes = lignes.filter(l => l.type === unite).map(l => l.qte).sort((a, b) => a - b);
    const ecarts = cdes.slice(1).map((c, i) => (new Date(c.date) - new Date(cdes[i].date)) / 864e5);
    const freq = ecarts.length ? Math.round(ecarts.reduce((a, b) => a + b, 0) / ecarts.length) : null;
    const p = produitsParRef.get(ref);
    const pcs = lignes.reduce((t, l) => t + l.qte * ((l.type === 'palette' ? p?.piecesPalette : p?.piecesColis) || 0), 0);
    const jours = Math.max(30, (Date.now() - new Date(cdes[0].date)) / 864e5);
    return { derniere: cdes[cdes.length - 1].date, nb: cdes.length, unite, qte: qtes[Math.floor(qtes.length / 2)], freq, piecesAn: Math.round(pcs / jours * 365) };
  }
  const freqProche = j => j == null ? null : +Object.keys(FREQUENCES).reduce((a, b) => Math.abs(b - j) < Math.abs(a - j) ? b : a);

  /* ---------- Sorties de caisse (sell-out) ----------
     Le client dépose l'export de sa caisse (CSV / Excel) ; en production, envoi automatique
     par e-mail ou par API vers Supabase (table site_sorties_caisse, voir docs/SORTIES-CAISSE.md). */
  const cleCaisse = () => 'jonas-caisse-' + (data.client.numClient || 'client');
  /** Logiciels de caisse proposés (Square : connecteur automatique ; les autres sont branchés par Jonas à la demande). */
  const LOGICIELS_CAISSE = { square: 'Square', sumup: 'SumUp', zettle: 'Zettle (PayPal)', lightspeed: 'Lightspeed', hiboutik: 'Hiboutik', tiller: 'Tiller', zelty: 'Zelty', cashpad: 'Cashpad', autre: 'Autre logiciel' };
  const connexionCaisse = () => { try { return JSON.parse(localStorage.getItem('jonas-caisse-connexion-' + data.client.numClient) || 'null'); } catch { return null; } };
  let caisse = null;
  function chargerCaisse() {
    if (caisse) return caisse;
    try { caisse = JSON.parse(localStorage.getItem(cleCaisse()) || 'null'); } catch { caisse = null; }
    return (caisse = caisse || { refs: {}, debut: null, fin: null, fichiers: [] });
  }
  function sauverCaisse() { try { localStorage.setItem(cleCaisse(), JSON.stringify(caisse)); } catch { toast('Mémoire du navigateur pleine'); } }
  const chiffres = v => String(v ?? '').replace(/\D/g, '');
  let indexEan = null;
  function produitParCode(code) {
    const c = String(code ?? '').trim(); if (!c) return null;
    if (produitsParRef.has(c)) return produitsParRef.get(c);
    if (!indexEan) { indexEan = new Map(); data.produits.forEach(p => { const e = chiffres(p.ean); if (e) indexEan.set(e.replace(/^0+/, ''), p); }); }
    const d = chiffres(c).replace(/^0+/, '');
    return d.length >= 8 ? indexEan.get(d) || null : produitsParRef.get(c.toUpperCase()) || null;
  }
  /** Lit une date de caisse : 18/12/2026, 2026-12-18, 18-12-26, nombre Excel… */
  function dateCaisse(v) {
    if (v == null || v === '') return null;
    if (typeof v === 'number' && v > 20000 && v < 80000) return new Date(Date.UTC(1899, 11, 30) + v * 864e5).toISOString().slice(0, 10);
    const t = String(v).trim();
    let m = /^(\d{4})-(\d{2})-(\d{2})/.exec(t); if (m) return `${m[1]}-${m[2]}-${m[3]}`;
    m = /^(\d{1,2})[\/.-](\d{1,2})[\/.-](\d{2,4})/.exec(t);
    if (m) { const a = m[3].length === 2 ? '20' + m[3] : m[3]; return `${a}-${m[2].padStart(2, '0')}-${m[1].padStart(2, '0')}`; }
    return null;
  }
  const nombreFr = v => { if (typeof v === 'number') return v; const x = parseFloat(String(v ?? '').replace(/\s/g, '').replace(',', '.')); return Number.isFinite(x) ? x : null; };
  /** Importe un export de caisse : repère les colonnes (EAN / code, quantité, date, montant), cumule par produit et par jour. */
  function importerCaisse(lignes, nomFichier) {
    const tete = (lignes[0] || []).map(h => normaliser(String(h)));
    const trouve = motifs => tete.findIndex(h => motifs.some(m => h.includes(m)));
    let iCode = trouve(['ean', 'gencod', 'code barre', 'codebarre', 'ean13']);
    const iRef = trouve(['reference', 'ref', 'code article', 'article', 'sku', 'plu']);
    const iQte = trouve(['quantite', 'qte', 'qty', 'nb vendu', 'vendu', 'ventes', 'unites']);
    const iDate = trouve(['date', 'jour']);
    const iCa = trouve(['montant', 'ca ', 'chiffre', 'total ttc', 'ttc', 'total']);
    const iStock = trouve(['stock', 'inventaire', 'qte en stock', 'quantite en stock']);
    const avecTete = (iQte >= 0 || trouve(['stock', 'inventaire']) >= 0) && (iCode >= 0 || iRef >= 0);
    const corps = avecTete ? lignes.slice(1) : lignes;
    const c = chargerCaisse();
    let ok = 0, inconnus = new Set(), total = 0;
    const aujourdhui = new Date().toISOString().slice(0, 10);
    corps.forEach(l => {
      if (!l || !l.length) return;
      // Sans en-tête : 1re colonne = code (EAN ou référence), 2e = quantité, 3e = date
      const code = avecTete ? (iCode >= 0 && l[iCode] !== '' ? l[iCode] : l[iRef]) : l[0];
      const qte = nombreFr(avecTete ? l[iQte] : l[1]);
      if (!code || (!qte && !(avecTete && iStock >= 0))) return;
      total++;
      const p = produitParCode(code) || (avecTete && iRef >= 0 ? produitParCode(l[iRef]) : null);
      if (!p) { inconnus.add(String(code).trim()); return; }
      const jour = dateCaisse(avecTete ? (iDate >= 0 ? l[iDate] : null) : l[2]) || aujourdhui;
      const ca = avecTete && iCa >= 0 ? nombreFr(l[iCa]) : null;
      // Stock du magasin donné par la caisse : on garde la valeur la plus récente
      const st = avecTete && iStock >= 0 && iStock !== iQte ? nombreFr(l[iStock]) : null;
      if (st != null) { c.stock = c.stock || {}; const v = c.stock[p.ref]; if (!v || jour >= v.jour) c.stock[p.ref] = { qte: st, jour, source: 'caisse' }; }
      if (!qte) { ok++; return; }
      const x = (c.refs[p.ref] = c.refs[p.ref] || {});
      const j = (x[jour] = x[jour] || [0, 0]);
      j[0] += qte; j[1] += ca || 0;
      c.debut = !c.debut || jour < c.debut ? jour : c.debut;
      c.fin = !c.fin || jour > c.fin ? jour : c.fin;
      ok++;
    });
    c.fichiers = [...(c.fichiers || []), { nom: nomFichier, le: new Date().toISOString(), lignes: ok }].slice(-10);
    sauverCaisse();
    return { ok, total, inconnus: [...inconnus] };
  }
  /**
   * Stock du magasin (en pièces) : dernier stock connu (colonne stock de la caisse ou comptage du client),
   * + livraisons Jonas depuis cette date, − ventes en caisse depuis cette date.
   */
  function stockMagasin(ref) {
    const c = chargerCaisse(), base = c.stock?.[ref];
    if (!base) return null;
    const p = produitsParRef.get(ref);
    const recu = historique.filter(cd => cd.date > base.jour).reduce((t, cd) => t + cd.lignes.filter(l => l.ref === ref)
      .reduce((u, l) => u + l.qte * ((l.type === 'palette' ? p?.piecesPalette : p?.piecesColis) || 0), 0), 0);
    const vendu = Object.entries(c.refs[ref] || {}).filter(([j]) => j > base.jour).reduce((t, [, [q]]) => t + q, 0);
    return { qte: Math.max(0, Math.round(base.qte + recu - vendu)), depuis: base.jour, source: base.source, recu, vendu, exact: !recu && !vendu };
  }

  /** Ventes en caisse d'un produit : pièces par semaine sur les 8 dernières semaines disponibles. */
  function ventesCaisse(ref) {
    const c = chargerCaisse(), x = c.refs[ref];
    if (!x || !c.fin) return null;
    const fin = new Date(c.fin), debut = new Date(Math.max(new Date(c.debut), fin - 56 * 864e5));
    let qte = 0, ca = 0;
    Object.entries(x).forEach(([j, [q, m]]) => { const d = new Date(j); if (d >= debut && d <= fin) { qte += q; ca += m; } });
    const semaines = Math.max(1, ((fin - debut) / 864e5 + 1) / 7);
    return { parSemaine: qte / semaines, qte, ca, semaines: Math.round(semaines * 10) / 10, parAn: Math.round(qte / semaines * 52) };
  }

  /** État d'une ligne du référencement : prochaine commande, retard, alerte de retour en stock. */
  function etatPilotage(ref) {
    const p = produitsParRef.get(ref), r = chargerPilotage().refs[ref] || {}, h = habitudes(ref);
    const freq = r.frequence || freqProche(h?.freq);
    const derniere = r.derniereCommande || h?.derniere;
    const prochaine = freq && derniere ? new Date(new Date(derniere).getTime() + freq * 864e5) : null;
    const jours = prochaine ? Math.round((prochaine - Date.now()) / 864e5) : null;
    const dispo = p && !enRupture(p);
    const v = ventesCaisse(ref);
    const sm = stockMagasin(ref);
    const semStock = sm && v?.parSemaine > 0 ? sm.qte / v.parSemaine : null;
    // Stock magasin qui ne tient pas jusqu'à la prochaine livraison (fréquence + 1 semaine de délai) → à recommander
    const stockCourt = semStock != null && semStock < ((freq || 14) / 7 + 1);
    // Stock min / max du client (pièces) : sous le min → à recommander, de quoi remonter au max
    const stockMin = r.stockMin ?? null, stockMax = r.stockMax ?? null;
    const sousMin = !!sm && stockMin != null && sm.qte <= stockMin;
    const pourMax = sm && stockMax != null ? Math.max(0, stockMax - sm.qte) : null;
    return { p, r, h, v, sm, semStock, stockCourt, stockMin, stockMax, sousMin, pourMax, freq, prochaine, jours, aRecommander: ((jours != null && jours <= 7) || stockCourt || sousMin) && dispo,
      revenu: !!r.alerte && dispo && r.ruptureVue, enAttente: !!r.alerte && !dispo };
  }
  function resumePilotage() {
    const refs = Object.keys(chargerPilotage().refs).filter(x => produitsParRef.has(x));
    const etats = refs.map(etatPilotage);
    return { refs, etats, aRecommander: etats.filter(e => e.aRecommander), revenus: etats.filter(e => e.revenu), alertes: etats.filter(e => e.r.alerte) };
  }

  /** Étiquette d'état d'une ligne du pilotage. */
  function etatPil(e) {
    if (e.revenu) return '<span class="pil-etat pil-etat--vert">De retour en stock</span>';
    if (enRupture(e.p)) return '<span class="pil-etat pil-etat--gris">Rupture Jonas</span>';
    if (e.sousMin) return '<span class="pil-etat pil-etat--rouge">Sous le stock min</span>';
    if (e.aRecommander) return '<span class="pil-etat pil-etat--rouge">À recommander</span>';
    if (e.jours != null && e.jours <= 14) return '<span class="pil-etat pil-etat--orange">Bientôt</span>';
    return '<span class="pil-etat pil-etat--vert">OK</span>';
  }

  function pagePilotage() {
    const pil = chargerPilotage();
    // Une alerte posée sur un produit en rupture se souvient de la rupture (pour savoir quand il revient)
    Object.entries(pil.refs).forEach(([ref, r]) => { const p = produitsParRef.get(ref); if (r.alerte && p && enRupture(p)) r.ruptureVue = true; });
    sauverPilotage();
    const res = resumePilotage();
    const filtre = bo.pfiltre || 'tous';
    const lignes = res.etats.filter(e => filtre === 'tous' || (filtre === 'permanents' && e.r.permanent) || (filtre === 'recommander' && e.aRecommander) || (filtre === 'alertes' && e.r.alerte))
      .sort((a, b) => (b.aRecommander - a.aRecommander) || (b.revenu - a.revenu) || ((a.jours ?? 9999) - (b.jours ?? 9999)));
    const forecastDe = e => e.r.forecast || e.v?.parAn || 0;
    const forecastEur = res.etats.reduce((t, e) => t + forecastDe(e) * (e.p.prixUnitaire || 0), 0);
    const cs = chargerCaisse(), refsCaisse = Object.keys(cs.refs);
    const vendusNonSuivis = refsCaisse.filter(x => !pil.refs[x] && produitsParRef.has(x));
    const fmtJ = e => e.jours == null ? '—' : e.jours < 0 ? `<b class="pil-retard">en retard de ${-e.jours} j</b>` : e.jours <= 7 ? `<b class="pil-bientot">dans ${e.jours} j</b>` : `le ${e.prochaine.toLocaleDateString('fr-FR')}`;
    const couverture = e => {
      const f = forecastDe(e); if (!f) return '';
      const mois = ((e.p.stockDispo || 0) + (e.p.arrivage?.qte || 0)) / (f / 12);
      return mois < 2 ? `<small class="pil-cover pil-cover--ko">Stock Jonas : ${mois < .1 ? 'aucune couverture' : `${mois.toLocaleString('fr-FR', { maximumFractionDigits: 1 })} mois`} de votre forecast — signalé aux achats</small>` : `<small class="pil-cover">Stock Jonas : ${Math.min(24, Math.round(mois))}${mois > 24 ? '+' : ''} mois de votre forecast</small>`;
    };
    app.innerHTML = `
      <div class="container">
        <div class="page-head pil-head">
          <div><h1>Piloter mon activité</h1>
          <p>Votre référencement : dites-nous ce qui est permanent chez vous, vos quantités, votre forecast et votre rythme de commande.
          Nous vous rappelons quand recommander, nous vous prévenons quand un produit revient, et Jonas en tient compte dans ses achats.</p></div>
        </div>
        <div class="bo-dash">
          <button type="button" class="bo-tuile bo-tuile--noir" data-pf="tous"><span class="bo-tuile__ico">📋</span><strong>${res.refs.length}</strong><span>produits suivis</span></button>
          <button type="button" class="bo-tuile bo-tuile--rouge" data-pf="recommander"><span class="bo-tuile__ico">⏰</span><strong>${res.aRecommander.length}</strong><span>à recommander</span></button>
          <button type="button" class="bo-tuile bo-tuile--jaune" data-pf="alertes"><span class="bo-tuile__ico">🔔</span><strong>${res.alertes.length}</strong><span>alertes retour en stock${res.revenus.length ? ` · ${res.revenus.length} revenu${res.revenus.length > 1 ? 's' : ''}` : ''}</span></button>
          <div class="bo-tuile"><span class="bo-tuile__ico">📈</span><strong>${eurK(forecastEur)}</strong><span>forecast annuel HT</span></div>
        </div>
        ${(() => { const courts = res.etats.filter(e => e.stockCourt); return courts.length ? `<div class="pil-bandeau pil-bandeau--rouge">🏪 Stock magasin bas sur ${courts.length} produit${courts.length > 1 ? 's' : ''} : ${courts.slice(0, 4).map(e => esc(e.p.designation)).join(', ')}${courts.length > 4 ? '…' : ''}</div>` : ''; })()}
        ${res.revenus.length ? `<div class="pil-bandeau">🔔 De retour en stock : ${res.revenus.map(e => `<a href="#/produit/${encodeURIComponent(e.p.ref)}">${esc(e.p.designation)}</a>`).join(', ')}</div>` : ''}
        <div class="pil-barre">
          <div class="chips">${[['tous', `Tous · ${res.refs.length}`], ['permanents', `📌 Permanents · ${res.etats.filter(x => x.r.permanent).length}`], ['recommander', `À recommander · ${res.aRecommander.length}`], ['alertes', `🔔 Alertes · ${res.alertes.length}`]].map(([k, l]) => `<button type="button" class="chip" data-pf="${k}" aria-pressed="${k === filtre}">${l}</button>`).join('')}</div>
          <div class="pil-barre__act">
            ${res.aRecommander.length ? `<button type="button" class="btn btn--sm btn--red" id="pil-panier">🛒 Mettre au panier ce qui est à recommander</button>` : ''}
            <button type="button" class="btn btn--sm btn--black" id="pil-export">⬇ Excel / PDF</button>
            <button type="button" class="btn btn--sm btn--outline" id="pil-photos">⬇ Photos</button>
            <label class="btn btn--sm btn--outline bo-file">⬆ Importer<input type="file" accept=".xlsx,.xls,.csv" id="pil-import"></label>
          </div>
        </div>
        <section class="caisse">
          <div class="caisse__txt">
            <strong>🧾 Mes sorties de caisse</strong>
            ${cs.fin ? `<small>${refsCaisse.length} produits Jonas vendus du ${new Date(cs.debut).toLocaleDateString('fr-FR')} au ${new Date(cs.fin).toLocaleDateString('fr-FR')} · dernier fichier : ${esc(cs.fichiers?.[cs.fichiers.length - 1]?.nom || '')}</small>`
              : '<small>Déposez l\'export de ventes de votre caisse (CSV ou Excel : code-barres ou référence, quantité, date). Nous en tirons votre rythme de vente, votre forecast et les quantités à recommander.</small>'}
          </div>
          <div class="caisse__act">
            <button type="button" class="btn btn--black pil-btn-caisse" id="caisse-ouvrir">${connexionCaisse() ? '✓ Caisse connectée · réglages' : '🔌 Connecter ma caisse'}</button>
            <label class="btn btn--red bo-file">⬆ Déposer un export de caisse<input type="file" accept=".csv,.txt,.xlsx,.xls" multiple id="caisse-file"></label>
            ${vendusNonSuivis.length ? `<button type="button" class="btn btn--black" id="caisse-suivre">+ Suivre les ${vendusNonSuivis.length} produits vendus</button>` : ''}
            ${cs.fin ? '<button type="button" class="bo-link" id="caisse-vider">Effacer les ventes</button>' : ''}
          </div>
          <details class="caisse__auto" id="caisse-auto"><summary>🔌 Connecter ma caisse : je donne ma clé API, mes ventes arrivent toutes seules</summary>
            ${connexionCaisse() ? `<p class="caisse__ok">✓ ${esc(LOGICIELS_CAISSE[connexionCaisse().logiciel] || connexionCaisse().logiciel)} : ${esc(connexionCaisse().message)}</p>` : ''}
            <form class="caisse__form" id="caisse-cle">
              <label>Mon logiciel de caisse
                <select name="logiciel" required>${Object.entries(LOGICIELS_CAISSE).map(([k, l]) => `<option value="${k}">${esc(l)}</option>`).join('')}</select>
              </label>
              <label>Identifiant de la boutique <small>(si votre logiciel en a un, sinon laissez vide)</small>
                <input name="boutique" autocomplete="off">
              </label>
              <label class="caisse__form-cle">Clé API (jeton d'accès)
                <input name="cle" type="password" required minlength="8" autocomplete="off" placeholder="Collez la clé donnée par votre logiciel de caisse">
              </label>
              <label class="caisse__accord"><input type="checkbox" name="accord" required> J'autorise Jonas à lire mes ventes chaque nuit pour m'aider à gérer mon réassort.</label>
              <button type="submit" class="btn btn--red">Connecter ma caisse</button>
              <p class="caisse__note">Votre clé est vérifiée puis chiffrée chez Jonas ; elle ne reste ni dans votre navigateur ni sur le site. Vous pouvez la révoquer à tout moment depuis votre logiciel de caisse.</p>
            </form>
            <p><strong>Pas de clé API ?</strong> Programmez votre caisse pour envoyer l'export des ventes chaque soir à <b>${esc(CONFIG.emailSortiesCaisse)}</b>, depuis l'adresse e-mail de votre compte.</p>
          </details>
        </section>
        <div class="pil-ajout">
          <input type="search" id="pil-q" placeholder="Ajouter un produit à mon référencement : nom, référence, EAN…" autocomplete="off">
          <div id="pil-res"></div>
        </div>
        <div class="pil-liste">
          ${lignes.map(e => {
            const { p, r, h } = e;
            const unite = r.unite || h?.unite || 'colis';
            return `
            <article class="pil-carte ${e.aRecommander ? 'is-due' : ''} ${e.revenu ? 'is-revenu' : ''}" data-ref="${esc(p.ref)}">
              <a href="#/produit/${encodeURIComponent(p.ref)}" class="pil-carte__photo"><img src="${esc(photoPrincipale(p))}" alt="" loading="lazy"></a>
              <div class="pil-carte__tete">
                <a href="#/produit/${encodeURIComponent(p.ref)}" class="pil-carte__nom">${esc(p.designation)}</a>
                <p class="pil-carte__ref">Réf. ${esc(p.ref)}${p.marque ? ' · ' + esc(p.marque) : ''}</p>
                <p class="pil-carte__etats">${etatPil(e)}</p>
              </div>
              <div class="pil-reglages-vus">
                <button type="button" class="pil-bascule ${r.permanent ? 'is-on' : ''}" data-pil-bascule="permanent" aria-pressed="${!!r.permanent}"><span>📌 Permanent</span><b>${r.permanent ? 'Oui' : 'Non'}</b></button>
                <button type="button" class="pil-bascule ${r.alerte ? 'is-on' : ''}" data-pil-bascule="alerte" aria-pressed="${!!r.alerte}"><span>🔔 Alerte stock</span><b>${r.alerte ? 'Oui' : 'Non'}</b></button>
                <button type="button" class="pil-puce" data-pil-ouvrir><small>Par commande</small><b>${r.qte || h?.qte ? `${r.qte || h.qte} ${unite}` : 'à définir'}</b></button>
                <button type="button" class="pil-puce" data-pil-ouvrir><small>Commande tous les</small><b>${e.freq ? { 7: '7 jours', 14: '15 jours', 30: '1 mois', 60: '2 mois', 90: '3 mois', 180: '6 mois', 365: '1 an' }[e.freq] : 'à définir'}</b></button>
                <button type="button" class="pil-puce" data-pil-ouvrir><small>Forecast / an</small><b>${forecastDe(e) ? fmtNb(forecastDe(e)) + ' pcs' : 'à définir'}</b></button>
                <button type="button" class="pil-puce ${e.sousMin ? 'is-rouge' : ''}" data-pil-ouvrir><small>Stock min / max</small><b>${e.stockMin != null || e.stockMax != null ? `${e.stockMin != null ? fmtNb(e.stockMin) : '—'} / ${e.stockMax != null ? fmtNb(e.stockMax) : '—'} pcs` : 'à définir'}</b></button>
              </div>
              <div class="pil-kpis">
                <div class="pil-kpi ${e.stockCourt || e.sousMin ? 'is-rouge' : ''}"><span>Stock magasin</span><strong>${e.sm ? fmtNb(e.sm.qte) : '—'}</strong><small>${e.sm ? (e.stockMin != null ? `min ${fmtNb(e.stockMin)}` : 'pièces') : 'à saisir'}</small></div>
                <div class="pil-kpi ${e.stockCourt ? 'is-rouge' : ''}"><span>Tient</span><strong>${e.semStock == null ? '—' : e.semStock < 1 ? '< 1' : Math.floor(e.semStock)}</strong><small>${e.semStock == null ? '' : e.semStock >= 2 ? 'semaines' : 'semaine'}</small></div>
                <div class="pil-kpi"><span>Ventes</span><strong>${e.v ? fmtNb(Math.round(e.v.parSemaine)) : '—'}</strong><small>${e.v ? 'pcs / sem.' : 'pas de caisse'}</small></div>
                <div class="pil-kpi ${e.jours != null && e.jours < 0 ? 'is-rouge' : e.jours != null && e.jours <= 7 ? 'is-orange' : ''}"><span>Commande</span><strong>${e.jours == null ? '—' : e.jours < 0 ? -e.jours + ' j' : e.jours === 0 ? 'Auj.' : e.jours + ' j'}</strong><small>${e.jours == null ? '' : e.jours < 0 ? 'de retard' : 'le ' + e.prochaine.toLocaleDateString('fr-FR', { day: 'numeric', month: 'short' })}</small></div>
              </div>
              ${!e.sm && e.v ? `<p class="pil-invite">👉 Indiquez votre stock magasin une fois dans <b>Réglages</b> : nous le tenons à jour.</p>` : ''}
              <details class="pil-details" ${bo.pilDetail === p.ref ? 'open' : ''}><summary>Détails</summary>
                <ul>
                  <li><b>Stock Jonas :</b> ${enRupture(p) ? 'en rupture' : `${fmtNb(p.stockDispo)} pcs`}${p.arrivage ? ` · arrivage ${arrivageDate(p.arrivage) ? fmtDateArr(p.arrivage.date) : 'date à confirmer'}` : ''}</li>
                  ${e.sm ? `<li><b>Stock magasin :</b> ${e.sm.source === 'caisse' ? 'stock de votre caisse' : 'votre comptage'} du ${new Date(e.sm.depuis).toLocaleDateString('fr-FR')}${e.sm.recu || e.sm.vendu ? `, + ${fmtNb(e.sm.recu)} reçues de Jonas, − ${fmtNb(e.sm.vendu)} vendues` : ''}</li>` : ''}
                  ${e.pourMax != null ? `<li><b>Pour remonter à votre stock max (${fmtNb(e.stockMax)} pcs) :</b> ${e.pourMax ? `${fmtNb(e.pourMax)} pcs${p.piecesColis ? ` · soit ${fmtNb(ajusterColis(p, Math.ceil(e.pourMax / p.piecesColis), 1) * p.piecesColis)} pcs en colis entiers` : ''}` : 'rien à commander'}</li>` : ''}
                  ${e.v && p.piecesColis ? `<li><b>À votre rythme :</b> ${fmtNb(Math.round(e.v.parSemaine * (e.freq || 14) / 7))} pcs par commande</li>` : ''}
                  <li><b>Vos commandes :</b> ${h ? `${h.qte} ${unite} ${h.freq ? `tous les ${h.freq} jours` : ''}, ${h.nb} commande${h.nb > 1 ? 's' : ''}, dernière le ${new Date(h.derniere).toLocaleDateString('fr-FR')}` : 'pas encore commandé'}</li>
                  ${forecastDe(e) ? `<li><b>Forecast :</b> ${fmtNb(forecastDe(e))} pcs / an${e.r.forecast ? '' : ' (d\'après vos ventes)'}</li>` : ''}
                </ul>
                ${couverture(e)}
              </details>
              <details class="pil-reglages" ${bo.pilOuvert === p.ref ? 'open' : ''}><summary>⚙ Réglages</summary>
                <div class="pil-carte__champs">
                  <label class="pil-champ">Stock magasin compté
                    <input type="number" min="0" inputmode="numeric" data-pil-stock value="" placeholder="${e.sm ? fmtNb(e.sm.qte) : 'nb de pièces'}">
                  </label>
                  <label class="pil-champ">Stock min (pièces)<small>sous ce seuil : « à recommander »</small>
                    <input type="number" min="0" inputmode="numeric" data-pil="stockMin" value="${r.stockMin ?? ''}" placeholder="ex. ${p.piecesColis ? fmtNb(p.piecesColis * 2) : '24'}">
                  </label>
                  <label class="pil-champ">Stock max (pièces)<small>on recommande de quoi y remonter</small>
                    <input type="number" min="0" inputmode="numeric" data-pil="stockMax" value="${r.stockMax ?? ''}" placeholder="ex. ${p.piecesColis ? fmtNb(p.piecesColis * 6) : '120'}">
                  </label>
                  <label class="pil-champ">Qté par commande
                    <span class="pil-duo"><input type="number" min="0" inputmode="numeric" data-pil="qte" value="${r.qte ?? ''}" placeholder="${h?.qte ?? ''}">
                    <select data-pil="unite"><option ${unite === 'colis' ? 'selected' : ''}>colis</option><option value="palette" ${unite === 'palette' ? 'selected' : ''}>palette</option></select></span>
                  </label>
                  <label class="pil-champ">Forecast annuel (pièces)
                    <input type="number" min="0" inputmode="numeric" data-pil="forecast" value="${r.forecast ?? ''}" placeholder="${e.v?.parAn ?? h?.piecesAn ?? ''}">
                  </label>
                  <label class="pil-champ">Fréquence de commande
                    <select data-pil="frequence"><option value="">${h?.freq ? `Auto (${FREQUENCES[freqProche(h.freq)].toLowerCase()})` : '—'}</option>${Object.entries(FREQUENCES).map(([j, l]) => `<option value="${j}" ${+r.frequence === +j ? 'selected' : ''}>${l}</option>`).join('')}</select>
                  </label>
                  <button type="button" class="bo-link pil-retirer" data-pil-retirer>Retirer de mon référencement</button>
                </div>
              </details>
            </article>`; }).join('') || '<div class="empty"><strong>Rien ici pour le moment</strong>Ajoutez des produits avec la recherche ci-dessus, ou depuis une fiche produit.</div>'}
        </div>
        <p class="demo-note">Démo : vos réglages sont enregistrés dans ce navigateur. En production, ils seront transmis à Jonas (prévisions d'achat) et vous recevrez les rappels et alertes par notification ou e-mail.</p>
      </div>`;

    const maj = (ref, k, v) => { const r = (pil.refs[ref] = pil.refs[ref] || {}); if (v === '' || v == null || v === false) delete r[k]; else r[k] = v; if (k === 'alerte' && v && enRupture(produitsParRef.get(ref))) r.ruptureVue = true; sauverPilotage(); };
    app.querySelectorAll('[data-pf]').forEach(b => b.addEventListener('click', () => { bo.pfiltre = b.dataset.pf; pagePilotage(); }));
    app.querySelector('.pil-liste').addEventListener('change', e => {
      const sc = e.target.closest('[data-pil-stock]');
      if (sc) {
        if (sc.value === '') return;
        const c = chargerCaisse(); c.stock = c.stock || {};
        c.stock[sc.closest('[data-ref]').dataset.ref] = { qte: +sc.value, jour: new Date().toISOString().slice(0, 10), source: 'comptage' };
        bo.pilOuvert = sc.closest('[data-ref]').dataset.ref;
        sauverCaisse(); toast('Stock magasin enregistré'); pagePilotage(); return;
      }
      const t = e.target.closest('[data-pil]'); if (!t) return;
      const ref = t.closest('[data-ref]').dataset.ref, k = t.dataset.pil;
      bo.pilOuvert = ref;
      if (k === 'stockMax' && t.value !== '' && pil.refs[ref]?.stockMin != null && +t.value < pil.refs[ref].stockMin) { toast('Le stock max doit être au moins égal au stock min'); t.value = pil.refs[ref].stockMax ?? ''; return; }
      if (k === 'stockMin' && t.value !== '' && pil.refs[ref]?.stockMax != null && +t.value > pil.refs[ref].stockMax) { toast('Le stock min doit être au plus égal au stock max'); t.value = pil.refs[ref].stockMin ?? ''; return; }
      maj(ref, k, t.type === 'checkbox' ? t.checked : ['qte', 'forecast', 'frequence', 'stockMin', 'stockMax'].includes(k) ? (t.value === '' ? '' : +t.value) : t.value);
      toast(k === 'alerte' && t.checked ? 'Alerte activée : vous serez prévenu du retour en stock' : 'Enregistré');
      if (['frequence', 'forecast', 'permanent', 'alerte', 'stockMin', 'stockMax'].includes(k)) pagePilotage();
    });
    // Volets ouverts : mémorisés pour rester ouverts quand la page se réaffiche (rafraîchissement horaire)
    app.querySelector('.pil-liste').addEventListener('toggle', e => {
      const d = e.target, ref = d.closest?.('[data-ref]')?.dataset.ref;
      if (!ref || !d.matches('details')) return;
      const cle = d.classList.contains('pil-reglages') ? 'pilOuvert' : d.classList.contains('pil-details') ? 'pilDetail' : null;
      if (!cle) return;
      if (d.open) bo[cle] = ref; else if (bo[cle] === ref) bo[cle] = null;
    }, true);
    app.querySelector('.pil-liste').addEventListener('click', e => {
      const bas = e.target.closest('[data-pil-bascule]');
      if (bas) {
        const ref = bas.closest('[data-ref]').dataset.ref, k = bas.dataset.pilBascule, v = !(pil.refs[ref] || {})[k];
        maj(ref, k, v);
        toast(k === 'permanent' ? (v ? 'Produit permanent' : 'Plus permanent') : (v ? 'Alerte activée : vous serez prévenu du retour en stock' : 'Alerte désactivée'));
        pagePilotage(); return;
      }
      const ouv = e.target.closest('[data-pil-ouvrir]');
      if (ouv) { const d = ouv.closest('[data-ref]').querySelector('.pil-reglages'); d.open = true; d.scrollIntoView({ behavior: 'smooth', block: 'nearest' }); return; }
      if (!e.target.closest('[data-pil-retirer]')) return;
      delete pil.refs[e.target.closest('[data-ref]').dataset.ref]; sauverPilotage(); pagePilotage();
    });
    const ouvrirCaisse = () => { const d = $('#caisse-auto'); if (!d) return; d.open = true; d.scrollIntoView({ behavior: 'smooth', block: 'center' }); setTimeout(() => d.querySelector('select, input')?.focus({ preventScroll: true }), 400); };
    $('#caisse-ouvrir')?.addEventListener('click', ouvrirCaisse);
    if (/^#\/pilotage\/caisse/.test(location.hash)) setTimeout(ouvrirCaisse, 150);
    $('#caisse-file').addEventListener('change', async e => {
      const fichiers = [...e.target.files]; if (!fichiers.length) return;
      let bilan = { ok: 0, total: 0, inconnus: [] };
      for (const f of fichiers) {
        try { const b = importerCaisse(await lireTableur(f), f.name); bilan.ok += b.ok; bilan.total += b.total; bilan.inconnus.push(...b.inconnus); }
        catch { toast(`${f.name} : fichier illisible`); }
      }
      toast(`${bilan.ok} ligne${bilan.ok > 1 ? 's' : ''} de vente Jonas reconnue${bilan.ok > 1 ? 's' : ''}${bilan.inconnus.length ? ` · ${new Set(bilan.inconnus).size} code${bilan.inconnus.length > 1 ? 's' : ''} hors Jonas ignoré${bilan.inconnus.length > 1 ? 's' : ''}` : ''}`);
      pagePilotage();
    });
    $('#caisse-cle').addEventListener('submit', async e => {
      e.preventDefault();
      const f = new FormData(e.target), bouton = e.target.querySelector('button');
      bouton.disabled = true; bouton.textContent = 'Vérification de la clé…';
      try {
        const rep = await fetch(CONFIG.supabase.url + '/functions/v1/connecter-caisse', { method: 'POST', headers: { 'Content-Type': 'application/json', apikey: CONFIG.supabase.cle },
          body: JSON.stringify({ num_client: data.client.numClient, logiciel: f.get('logiciel'), boutique: f.get('boutique'), cle: f.get('cle') }) });
        const j = await rep.json();
        if (!j.ok) throw new Error(j.message || 'Connexion refusée');
        try { localStorage.setItem('jonas-caisse-connexion-' + data.client.numClient, JSON.stringify({ logiciel: f.get('logiciel'), statut: j.statut, message: j.message, le: new Date().toISOString() })); } catch { /* ignoré */ }
        toast('Caisse connectée'); pagePilotage();
      } catch (err) {
        toast(/Failed to fetch|NetworkError|Load failed/i.test(err.message) ? 'Service injoignable depuis cet aperçu : fonctionne sur le site en ligne' : err.message);
        bouton.disabled = false; bouton.textContent = 'Connecter ma caisse';
      }
    });
    $('#caisse-suivre')?.addEventListener('click', () => { vendusNonSuivis.forEach(x => { pil.refs[x] = pil.refs[x] || {}; }); sauverPilotage(); toast(`${vendusNonSuivis.length} produits ajoutés à mon référencement`); pagePilotage(); });
    $('#caisse-vider')?.addEventListener('click', () => { caisse = { refs: {}, debut: null, fin: null, fichiers: [] }; sauverCaisse(); pagePilotage(); });
    const champ = $('#pil-q'), zone = $('#pil-res');
    champ.addEventListener('input', () => {
      const q = champ.value.trim();
      zone.innerHTML = q.length < 2 ? '' : rechercher(q).filter(p => visiblePourClient(p) && !p.fobSeulement).slice(0, 6).map(p => `
        <button type="button" class="sheet-hit pil-hit" data-add="${esc(p.ref)}"><img src="${esc(photoPrincipale(p))}" alt=""><span><strong>${esc(p.designation)}</strong><small>Réf. ${esc(p.ref)}${enRupture(p) ? ' · en rupture' : ''}</small></span><b>${pil.refs[p.ref] ? '✓' : '+ Ajouter'}</b></button>`).join('');
    });
    zone.addEventListener('click', e => { const b = e.target.closest('[data-add]'); if (!b) return; pil.refs[b.dataset.add] = pil.refs[b.dataset.add] || {}; sauverPilotage(); toast('Ajouté à mon référencement'); pagePilotage(); });
    $('#pil-panier')?.addEventListener('click', () => {
      let n = 0;
      res.aRecommander.forEach(e => {
        // Stock max renseigné : de quoi y remonter, en colis entiers ; sinon la quantité habituelle
        const versMax = e.pourMax > 0 && e.p.piecesColis ? Math.ceil(e.pourMax / e.p.piecesColis) : null;
        const unite = versMax ? 'colis' : (e.r.unite || e.h?.unite || 'colis'); const q = versMax || e.r.qte || e.h?.qte || 1; if (peutAjouter(e.p, unite)) { changerQuantite(e.p.ref, unite, q, { silencieux: true }); n++; } });
      toast(`${n} produit${n > 1 ? 's' : ''} ajouté${n > 1 ? 's' : ''} au panier`);
    });
    $('#pil-photos').addEventListener('click', () => telechargerPhotos(res.etats.map(x => x.p), `Photos_mon_referencement_-_${dateFichier()}.zip`));
    $('#pil-export').addEventListener('click', () => {
      const t = [['Référence', 'Désignation', 'Permanent', 'Alerte retour en stock', 'Qté par commande', 'Unité', 'Forecast annuel (pièces)', 'Fréquence (jours)', 'Prochaine commande', 'Stock Jonas (pcs)', 'Arrivage', 'Ventes caisse / semaine', 'Stock magasin (pcs)', 'Semaines de stock', 'Stock min (pcs)', 'Stock max (pcs)']];
      res.etats.forEach(e => t.push([e.p.ref, e.p.designation, e.r.permanent ? 'oui' : '', e.r.alerte ? 'oui' : '', e.r.qte ?? e.h?.qte ?? '', e.r.unite || e.h?.unite || 'colis', e.r.forecast ?? '', e.r.frequence || freqProche(e.h?.freq) || '',
        e.prochaine ? e.prochaine.toLocaleDateString('fr-FR') : '', e.p.stockDispo ?? '', e.p.arrivage ? (arrivageDate(e.p.arrivage) ? fmtDateArr(e.p.arrivage.date) : 'à confirmer') : '',
        e.v ? Math.round(e.v.parSemaine) : '', e.sm ? e.sm.qte : '', e.semStock != null ? Math.round(e.semStock * 10) / 10 : '', e.r.stockMin ?? '', e.r.stockMax ?? '']));
      exporterExcel(`Mon_referencement_Jonas_-_${dateFichier()}.xlsx`, [{ nom: 'Mon référencement', titre: 'Mon référencement', contact: true, lignes: t,
        photos: res.etats.map(x => photoPrincipale(x.p)), sousTitre: `Piloter mon activité  ·  ${new Date().toLocaleDateString('fr-FR', { day: 'numeric', month: 'long', year: 'numeric' })}`,
        saisie: ['Permanent', 'Alerte retour en stock', 'Qté par commande', 'Unité', 'Forecast annuel (pièces)', 'Fréquence (jours)', 'Stock min (pcs)', 'Stock max (pcs)'], largeurs: [14, 44, 10, 12, 10, 9, 14, 12, 14, 12, 14, 12, 12, 12, 11, 11] }]);
    });
    $('#pil-import').addEventListener('change', async e => {
      const f = e.target.files[0]; if (!f) return;
      try {
        const l = await lireTableur(f), tete = (l[0] || []).map(x => normaliser(String(x)));
        const c = n => tete.findIndex(h => h.startsWith(n));
        let n = 0;
        l.slice(1).forEach(x => {
          const ref = String(x[c('reference')] ?? '').trim(); if (!produitsParRef.has(ref)) return;
          const r = (pil.refs[ref] = pil.refs[ref] || {});
          const v = k => (k >= 0 ? String(x[k] ?? '').trim() : '');
          if (v(c('permanent'))) r.permanent = OUI(v(c('permanent')));
          if (v(c('alerte'))) r.alerte = OUI(v(c('alerte')));
          if (v(c('qte par'))) r.qte = +v(c('qte par')) || undefined;
          if (v(c('unite'))) r.unite = /pal/i.test(v(c('unite'))) ? 'palette' : 'colis';
          if (v(c('forecast'))) r.forecast = +v(c('forecast')) || undefined;
          if (v(c('frequence'))) r.frequence = freqProche(+v(c('frequence'))) || undefined;
          if (v(c('stock min'))) r.stockMin = Math.max(0, Math.round(+v(c('stock min')))) || 0;
          if (v(c('stock max'))) r.stockMax = Math.max(0, Math.round(+v(c('stock max')))) || 0;
          if (r.stockMin != null && r.stockMax != null && r.stockMax < r.stockMin) r.stockMax = r.stockMin;
          n++;
        });
        sauverPilotage(); toast(`${n} produit${n > 1 ? 's' : ''} mis à jour`); pagePilotage();
      } catch { toast('Fichier illisible'); }
    });
  }
  const eurK = n => new Intl.NumberFormat('fr-FR', { style: 'currency', currency: 'EUR', maximumFractionDigits: 0 }).format(n || 0);

  /* ---------- Arrivages : produits attendus, avec leur date d'arrivée ---------- */
  function pageArrivages(mois) {
    const nomMois = k => k === 'sans' ? 'Date à confirmer' : k === 'imminent' ? 'Arrivée imminente' : new Date(k + '-15T12:00:00').toLocaleDateString('fr-FR', { month: 'long', year: 'numeric' });
    const liste = data.produits.filter(p => p.arrivage && !p.fobSeulement && visiblePourClient(p))
      .sort((a, b) => { const k = p => arrivageDate(p.arrivage) || (arrivageImminent(p.arrivage) ? '0000' : '9999'); return k(a).localeCompare(k(b)); });
    const cle = p => arrivageDate(p.arrivage) ? p.arrivage.date.slice(0, 7) : arrivageImminent(p.arrivage) ? 'imminent' : 'sans';
    const tous = [...new Set(liste.map(cle))];
    const choix = tous.includes(mois) ? mois : 'tout';
    const affiches = choix === 'tout' ? liste : liste.filter(p => cle(p) === choix);
    // Bandeau comme un rayon : photos des produits attendus
    const vitrine = liste.filter(p => p.photo !== false && p.photos?.length).slice(0, 5);
    const bandeau = vitrine.length >= 3 ? `<div class="rayon-banner rayon-banner--arrivages">
        <div class="arrivages__collage" aria-hidden="true">${vitrine.map(p => `<span><img src="${esc(photoPrincipale(p))}" alt="" loading="lazy"></span>`).join('')}</div>
        <div class="rayon-banner__text"><p class="rayon-banner__kicker">Rayon</p><h1>Arrivages</h1></div>
      </div>` : bandeauSimple('Rayon', 'Arrivages');
    app.innerHTML = `
      <div class="container">
        ${bandeau}
        <div class="page-head">
          <p>${liste.length} produits attendus : en route ou commandés chez nos fournisseurs${data.arrivagesMaj ? ` · mis à jour le ${fmtDateArr(data.arrivagesMaj)}` : ''}. Réservez-les auprès de votre commercial.</p>
        </div>
        <div class="chips arrivages__mois">
          <a class="chip" href="#/arrivages" aria-pressed="${choix === 'tout'}">Tout</a>
          ${tous.map(k => `<a class="chip" href="#/arrivages?m=${k}" aria-pressed="${choix === k}">${esc(nomMois(k))}</a>`).join('')}
        </div>
        ${affiches.length ? (choix === 'tout' ? tous : [choix]).map(k => {
          const groupe = affiches.filter(p => cle(p) === k);
          return groupe.length ? `<h2 class="section__title arrivages__h2">${esc(nomMois(k))} <small>${groupe.length}</small></h2>
            <div class="grid">${(choix === 'tout' ? groupe.slice(0, 60) : groupe).map(carteArrivage).join('')}</div>
            ${choix === 'tout' && groupe.length > 60 ? `<p class="bo-hint"><a href="#/arrivages?m=${k}">Voir les ${groupe.length} produits de ${esc(nomMois(k))}</a></p>` : ''}` : '';
        }).join('') : '<div class="empty"><strong>Aucun arrivage prévu</strong>Votre commercial peut vous renseigner.</div>'}
      </div>`;
  }
  /** Carte d'un produit attendu : la carte normale, avec la date d'arrivée bien visible. */
  function carteArrivage(p) {
    return carteProduit(p, { arrivage: true });
  }

  /* ---------- Réassort Express ---------- */
  function pageReassort() {
    const derniere = data.historiqueErp ? [...historique].sort((a, b) => b.date.localeCompare(a.date))[0] : null;
    const source = derniere ? [...new Map(derniere.lignes.map(l => [`${l.ref}|${l.type}`, l])).values()] : CONFIG.historique;
    const lignes = source.filter(h => produitsParRef.has(h.ref) && visiblePourClient(produitsParRef.get(h.ref)));
    app.innerHTML = `
      <div class="container">
        <div class="page-head">
          <h1>Réassort Express</h1>
          <p>Vos produits habituels, prêts à recommander en un geste.</p>
        </div>
        <div class="panel">
          <div class="panel__row" style="margin-top:0;justify-content:space-between">
            <span><strong>Ma dernière commande</strong> — ${lignes.length} références</span>
            <button type="button" class="btn btn--red" id="reassort-all">Tout recommander</button>
          </div>
        </div>
        <div class="grid">${lignes.map(h => carteProduit(produitsParRef.get(h.ref))).join('')}</div>
      </div>`;
    $('#reassort-all').addEventListener('click', () => {
      let n = 0;
      lignes.forEach(h => {
        if (peutAjouter(produitsParRef.get(h.ref), h.type)) { changerQuantite(h.ref, h.type, h.qte, { silencieux: true }); n++; }
      });
      toast(`${n} références ajoutées au panier`);
    });
  }

  /* ---------- Mes reliquats ---------- */
  function pageReliquats() {
    app.innerHTML = `
      <div class="container">
        <div class="page-head">
          <h1>Mes Reliquats</h1>
          <p>Les produits commandés pas encore livrés. Ils partiront automatiquement dès leur arrivée.</p>
        </div>
        <div class="panel table-wrap">
          <table class="table">
            <thead><tr><th>Produit</th><th>Commande</th><th>Reste à livrer</th><th>Prévu</th></tr></thead>
            <tbody>
              ${CONFIG.reliquats.map(r => {
                const p = produitsParRef.get(r.ref);
                return `<tr>
                  <td><strong>${esc(p ? p.designation : r.ref)}</strong><br><small style="color:var(--gris-texte)">Réf. ${esc(r.ref)}</small></td>
                  <td>${esc(r.commande)}</td>
                  <td><strong>${libelleQuantite(r.colis, 'colis', p)}</strong></td>
                  <td>${esc(r.prevu)}</td>
                </tr>`;
              }).join('')}
            </tbody>
          </table>
        </div>
      </div>`;
  }

  /* ---------- Import Excel ---------- */
  function pageImport() {
    app.innerHTML = `
      <div class="container">
        <div class="page-head">
          <h1>Import / export Excel</h1>
          <p>Téléchargez un rayon avec vos prix, remplissez les quantités, puis réimportez le fichier : tout part dans le panier.</p>
        </div>
        <div class="xl-cartes">
          <div class="xl-carte xl-carte--noir">
            <span class="xl-carte__ico" aria-hidden="true">⬇️</span>
            <strong>Exporter un rayon</strong>
            <small>Un rayon à la fois : vos prix colis et palette, PVC, marge, stock et arrivages.</small>
            <select id="xl-quoi" aria-label="Quels produits exporter">
              ${pres.onglets.filter(o => !o.masque).map(o => `<option value="${esc(o.id)}">Rayon ${esc(o.nom)}</option>`).join('')}
              ${arrivagesVisibles() ? '<option value="arrivages">Les arrivages</option>' : ''}
            </select>
            <button type="button" class="btn btn--red" id="xl-catalogue">Télécharger (Excel ou PDF)</button>
          </div>
          <div class="xl-carte xl-carte--jaune">
            <span class="xl-carte__ico" aria-hidden="true">🛒</span>
            <strong>Exporter mon panier</strong>
            <small>${panier.size} ligne${panier.size > 1 ? 's' : ''} : colis, palettes et conteneurs FOB.</small>
            <button type="button" class="btn btn--black" id="xl-panier">Télécharger le panier</button>
          </div>
        </div>
        <h2 class="section__title xl-h2">Importer une commande</h2>
        <p class="bo-hint">Collez vos lignes ou chargez un fichier (.xlsx, .csv) : <strong>référence</strong> ou <strong>EAN</strong>, <strong>quantité</strong>, et éventuellement <strong>pièces</strong>, <strong>colis</strong> ou <strong>palette</strong> (pièces par défaut, arrondies au colis entier). Le fichier exporté ci-dessus se réimporte tel quel.</p>
        <div class="panel">
          <label for="import-text">Vos références</label>
          <textarea id="import-text" placeholder="MG076;48&#10;12385;2;colis&#10;18885;1;palette&#10;3303210937485;36"></textarea>
          <div class="panel__row">
            <button type="button" class="btn btn--red" id="import-go">Ajouter au panier</button>
            <label class="btn btn--outline file-btn">Choisir un fichier
              <input type="file" id="import-file" accept=".xlsx,.xls,.csv,.txt">
            </label>
          </div>
          <div class="report" id="import-report" aria-live="polite"></div>
        </div>
      </div>`;

    $('#xl-catalogue').addEventListener('click', () => exporterCatalogue($('#xl-quoi').value));
    $('#xl-panier').addEventListener('click', exporterPanier);
    $('#import-go').addEventListener('click', () => importerLignes($('#import-text').value.split(/\r?\n/).map(l => l.split(/[;,\t]/))));
    $('#import-file').addEventListener('change', async e => {
      const f = e.target.files[0];
      if (!f) return;
      try {
        let lignes = await lireTableur(f);
        // Fichier exporté par le site : colonnes « Référence », « Quantité à commander », « Unité »
        const tete = (lignes[0] || []).map(h => normaliser(String(h)));
        const iRef = tete.indexOf('reference'), iQte = tete.findIndex(h => h.startsWith('quantite a commander') || h === 'quantite'), iUnite = tete.findIndex(h => h.startsWith('unite'));
        if (iRef >= 0 && iQte >= 0) lignes = lignes.slice(1).filter(l => String(l[iQte] ?? '').trim() !== '').map(l => [l[iRef], l[iQte], iUnite >= 0 ? l[iUnite] : (tete[iQte].includes('colis') ? 'colis' : 'pieces')]);
        importerLignes(lignes);
      } catch (err) {
        $('#import-report').innerHTML = `<p class="ko">Impossible de lire ce fichier (${esc(err.message)}).</p>`;
      }
      e.target.value = '';
    });
  }

  /* ---------- Excel : export et import (clients et administrateurs) ---------- */
  const URL_XLSX = 'https://cdnjs.cloudflare.com/ajax/libs/xlsx/0.18.5/xlsx.full.min.js';

  /** Propose un fichier au téléchargement (capacité « downloads » dans l'aperçu claude.ai, sinon lien classique). */
  async function telechargerFichier(nom, blob) {
    let dl = null;
    try { if (window.claude?.use) dl = await Promise.race([window.claude.use('downloads'), new Promise(ok => setTimeout(() => ok(null), 1500))]); } catch { dl = null; }
    if (dl) {
      try { await dl.save({ filename: nom, data: blob }); toast(`${nom} enregistré`); return; }
      catch (e) { if (e?.code === 'declined') return; }
    }
    const a = document.createElement('a'); a.href = URL.createObjectURL(blob); a.download = nom;
    document.body.appendChild(a); a.click(); a.remove();
    setTimeout(() => URL.revokeObjectURL(a.href), 4000);
    toast(`${nom} téléchargé`);
  }

  /** Classeur Excel : feuilles = [{ nom, lignes: [[en-têtes…], [valeurs…], …], largeurs? }]. */
  /* ---------- Exports Excel à la DA Jonas (bandeau noir + logo, doré #B8975A, tableau zébré, pied de page) ----------
     feuille = { nom, lignes: [[en-têtes…], [valeurs…]…], largeurs?, titre?, sousTitre?, contact?, photos?: [src par ligne],
                 saisie?: [en-têtes en bleu], totaux?: [{ libelle, valeur | f, fmt, fort? }], merci?, note? }
     Une cellule peut être une formule : { f: '{Quantité}{r}*{Pièces / unité}{r}' } ({en-tête} = lettre de colonne, {r} = ligne). */
  const URL_EXCELJS = 'https://cdnjs.cloudflare.com/ajax/libs/exceljs/4.4.0/exceljs.min.js';
  const DA = { noir: 'FF000000', or: 'FFB8975A', creme: 'FFF7F5F0', zebre: 'FFF2F2F2', bord: 'FFBFBFBF', gris: 'FF7F7F7F', gris2: 'FF595959', bleu: 'FF0000FF', blanc: 'FFFFFFFF' };
  const JONAS_SOCIETE = { siege: '34 rue Camille Pelletan — 92300 Levallois-Perret', entrepot: "125 avenue de l'Épinette — 77100 Meaux", site: 'www.jonasfrance.com' };
  const contactExcel = () => ({ nom: '', fonction: '', tel: '', email: '', ...(CONFIG.contactExcel || {}), ...(pres.contactExcel || {}) });

  /** Image (URL, data URL) → JPEG base64 pour Excel (null si illisible ou bloquée). */
  async function imagePourExcel(src, cote = 220) {
    if (!src || src === IMAGE_VIDE) return null;
    const charger = u => new Promise(ok => { const im = new Image(); im.crossOrigin = 'anonymous'; im.onload = () => ok(im); im.onerror = () => ok(null); im.src = u; });
    let im = await charger(src);
    if (!im) { const m = /lea-photos\/([^/]+)\/(\d+)\.jpg/.exec(src); const v = m && await photoSecours(decodeURIComponent(m[1]), +m[2]); im = v ? await charger(v) : null; }
    if (!im) return null;
    try {
      const k = Math.min(1, cote / Math.max(im.width, im.height)), c = document.createElement('canvas');
      c.width = Math.max(1, Math.round(im.width * k)); c.height = Math.max(1, Math.round(im.height * k));
      const g = c.getContext('2d'); g.fillStyle = '#fff'; g.fillRect(0, 0, c.width, c.height); g.drawImage(im, 0, 0, c.width, c.height);
      return { base64: c.toDataURL('image/jpeg', 0.82), w: c.width, h: c.height };
    } catch { return null; }
  }
  let logoExcel = null;
  async function logoPourExcel() {
    if (logoExcel) return logoExcel;
    try { const r = await fetch('images/logo/logo-excel.png'); const b = await r.blob(); logoExcel = await new Promise(ok => { const fr = new FileReader(); fr.onload = () => ok(fr.result); fr.readAsDataURL(b); }); } catch { logoExcel = null; }
    return logoExcel;
  }

  /** Tous les exports passent par ici : le client choisit Excel ou PDF. */
  function exporterExcel(nomFichier, feuilles, opts = {}) {
    let fen = $('#format-export');
    if (!fen) {
      document.body.insertAdjacentHTML('beforeend', `
        <div class="fmt-fond" id="format-export" hidden>
          <div class="fmt" role="dialog" aria-modal="true" aria-labelledby="fmt-titre">
            <h2 id="fmt-titre">Télécharger</h2>
            <p id="fmt-nom"></p>
            <div class="fmt__choix">
              <button type="button" class="fmt__btn fmt__btn--xl" data-fmt="xlsx"><span>📊</span><strong>Excel</strong><small>Modifiable, avec formules</small></button>
              <button type="button" class="fmt__btn fmt__btn--pdf" data-fmt="pdf"><span>📄</span><strong>PDF</strong><small>À imprimer ou envoyer</small></button>
            </div>
            <button type="button" class="bo-link" data-fmt="annuler">Annuler</button>
          </div>
        </div>`);
      fen = $('#format-export');
    }
    $('#fmt-nom').textContent = nomFichier.replace(/\.xlsx$/, '').replace(/[_-]+/g, ' ');
    fen.hidden = false;
    fen.onclick = e => {
      const b = e.target.closest('[data-fmt]');
      if (!b && e.target !== fen) return;
      fen.hidden = true;
      if (!b || b.dataset.fmt === 'annuler') return;
      if (b.dataset.fmt === 'pdf') exporterPdf(nomFichier.replace(/\.xlsx$/, '.pdf'), feuilles, opts);
      else exporterExcelFichier(nomFichier, feuilles, opts);
    };
  }

  async function exporterExcelFichier(nomFichier, feuilles, opts = {}) {
    try { await chargerScript(URL_EXCELJS); } catch { return toast('Bibliothèque Excel indisponible'); }
    toast('Préparation du fichier Excel…');
    const wb = new window.ExcelJS.Workbook();
    wb.creator = 'Jonas France'; wb.created = new Date();
    const logo = await logoPourExcel();
    const idLogo = logo ? wb.addImage({ base64: logo, extension: 'png' }) : null;
    const police = (o = {}) => ({ name: 'Arial', size: 10, ...o });
    const fond = c => ({ type: 'pattern', pattern: 'solid', fgColor: { argb: c } });
    const fin = { style: 'thin', color: { argb: DA.bord } };
    for (const f of feuilles) {
      const notice = f.lignes.every(l => l.length <= 1);
      const tetes = notice ? ['Informations'] : f.lignes[0].map(String);
      const donnees = notice ? f.lignes.map(l => [l[0]]) : f.lignes.slice(1);
      const avecPhotos = !notice && Array.isArray(f.photos) && f.photos.some(Boolean) && donnees.length <= 600;
      const cols = (avecPhotos ? ['Photo'] : []).concat(tetes);
      const n = cols.length, der = n + 1; // colonnes B..(n+1), marges A et n+2
      const ws = wb.addWorksheet(f.nom.slice(0, 31), { views: [{ showGridLines: false }], properties: { defaultRowHeight: 17 } });
      ws.getColumn(1).width = 2; ws.getColumn(der + 1).width = 2;
      cols.forEach((t, i) => { ws.getColumn(i + 2).width = t === 'Photo' ? 17 : notice ? 110 : (f.largeurs?.[i - (avecPhotos ? 1 : 0)] || Math.min(46, Math.max(10, String(t).length + 3))); });
      const lettre = i => ws.getColumn(i + 2).letter;
      const ligne = (r, h) => { const row = ws.getRow(r); if (h) row.height = h; return row; };
      const fusion = (r, c1, c2) => { if (c2 > c1) ws.mergeCells(r, c1, r, c2); return ws.getCell(r, c1); };
      const bandeNoire = r => { for (let c = 1; c <= der + 1; c++) ws.getCell(r, c).fill = fond(DA.noir); };
      // En-tête : bandeau noir + logo, slogan doré, filet doré, titre, sous-titre
      [14, 30, 30, 30, 14, 22].forEach((h, i) => { ligne(i + 1, h); bandeNoire(i + 1); });
      if (idLogo != null) {
        // Logo centré au-dessus du tableau : on cherche la colonne où commence le milieu moins la demi-largeur du logo
        const largeurs = cols.map((c, i) => ws.getColumn(i + 2).width), total = largeurs.reduce((a, b) => a + b, 0), logoCar = 47;
        let reste = Math.max(0, (total - logoCar) / 2), col = 1;
        for (const w of largeurs) { if (reste < w) { col += reste / w; break; } reste -= w; col++; }
        ws.addImage(idLogo, { tl: { col, row: 0.55 }, ext: { width: 330, height: 92 }, editAs: 'absolute' });
      }
      const slogan = fusion(6, 2, der); slogan.value = 'L E A D E R   D U   D I S C O U N T';
      slogan.font = police({ size: 9, color: { argb: DA.or } }); slogan.alignment = { horizontal: 'center', vertical: 'middle' };
      ligne(7, 4); for (let c = 1; c <= der + 1; c++) ws.getCell(7, c).fill = fond(DA.or);
      ligne(8, 16);
      const titre = fusion(9, 2, der); titre.value = (f.titre || opts.titre || f.nom).toUpperCase();
      titre.font = police({ size: 22, bold: true }); titre.alignment = { horizontal: 'center', vertical: 'middle', wrapText: true }; ligne(9, 34);
      const st = fusion(10, 2, der);
      st.value = f.sousTitre || opts.sousTitre || `Édité le ${new Date().toLocaleDateString('fr-FR', { day: 'numeric', month: 'long', year: 'numeric' })}  ·  Prix exprimés en euros hors taxes`;
      st.font = police({ color: { argb: DA.gris } }); st.alignment = { horizontal: 'center', vertical: 'middle', wrapText: true }; ligne(10, 18);
      let r = 12;
      // Bloc contact (exports clients)
      if (f.contact ?? opts.contact) {
        const k = contactExcel(), mi = 2 + Math.ceil(n / 2), g2 = Math.min(der, mi + 1);
        const bloc = (c1, c2, lignes) => lignes.forEach(([txt, style], i) => {
          const c = fusion(r + i, c1, c2); c.value = txt;
          c.font = police(style || {}); c.alignment = { horizontal: 'left', vertical: 'middle', indent: 1 };
          for (let cc = c1; cc <= c2; cc++) {
            ws.getCell(r + i, cc).fill = fond(i === 0 ? DA.noir : DA.creme);
            if (i === lignes.length - 1) ws.getCell(r + i, cc).border = { bottom: { style: 'medium', color: { argb: DA.or } } };
          }
        });
        bloc(2, mi - 1 >= 2 ? mi - 1 : 2, [
          ['VOTRE CONTACT COMMERCIAL', { size: 9, bold: true, color: { argb: DA.blanc } }],
          [k.nom || 'Votre commercial Jonas', { size: 12, bold: true }],
          [k.fonction || 'Jonas France', { size: 9, italic: true, color: { argb: DA.gris2 } }],
          [k.tel ? `Tél. : ${k.tel}` : 'Sur WhatsApp ou par téléphone', {}],
          [k.email ? `E-mail : ${k.email}` : '', {}],
          [JONAS_SOCIETE.site, { bold: true, color: { argb: DA.or } }]]);
        bloc(g2, der, [
          ['JONAS FRANCE', { size: 9, bold: true, color: { argb: DA.blanc } }],
          ['Siège', { size: 9, bold: true }], [JONAS_SOCIETE.siege, {}],
          ['Entrepôt', { size: 9, bold: true }], [JONAS_SOCIETE.entrepot, {}],
          ['Commande, réservation, tarifs : contactez votre commercial', { size: 9, italic: true, color: { argb: DA.gris2 } }]]);
        [20, 17, 17, 17, 17, 17].forEach((h, i) => ligne(r + i, h));
        r += 7;
      }
      // Tableau
      const rTete = r;
      cols.forEach((t, i) => {
        const c = ws.getCell(rTete, i + 2); c.value = t;
        c.font = police({ bold: true, color: { argb: DA.blanc } }); c.fill = fond(DA.noir);
        c.alignment = { horizontal: 'center', vertical: 'middle', wrapText: true };
        c.border = { bottom: { style: 'medium', color: { argb: DA.or } } };
      });
      ligne(rTete, notice ? 22 : 32);
      const lettres = Object.fromEntries(cols.map((t, i) => [t, lettre(i)]));
      const saisie = new Set(f.saisie || []);
      const texte = t => /désignation|marque|société|e-mail|ville|commercial|famille|rayon|nom|photos|informations|libellé|destinataires|identifiant|mode/i.test(t);
      const fmtDe = (t, v) => /\(€|€\)|HT \/|TTC \(|€ HT|\(€ HT\)|montant|prix|ca 12|objectif/i.test(t) && typeof v === 'number' ? '#,##0.00 €'
        : /\(%\)|marge|atteinte|%$/i.test(t) && typeof v === 'number' ? '0.0" %"' : typeof v === 'number' ? (Number.isInteger(v) ? '#,##0' : '#,##0.00') : null;
      for (let i = 0; i < donnees.length; i++) {
        const rr = rTete + 1 + i, row = ligne(rr, avecPhotos ? 87 : undefined);
        cols.forEach((t, j) => {
          const c = ws.getCell(rr, j + 2);
          let v = t === 'Photo' ? null : donnees[i][j - (avecPhotos ? 1 : 0)];
          if (v && typeof v === 'object' && v.f) v = { formula: v.f.replace(/\{r\}/g, rr).replace(/\{([^}]+)\}/g, (m, k) => lettres[k] || m) };
          c.value = v === '' || v === undefined ? null : v;
          c.font = police({ bold: (j === (avecPhotos ? 1 : 0) && !notice) || !!f.gras?.includes(t), color: saisie.has(t) ? { argb: DA.bleu } : undefined, ...(f.petit?.includes(t) ? { size: 8, color: { argb: DA.gris2 } } : {}) });
          c.alignment = { horizontal: notice || texte(t) ? 'left' : 'center', vertical: 'middle', wrapText: true };
          c.border = { top: fin, left: fin, bottom: fin, right: fin };
          if (i % 2 === 1) c.fill = fond(DA.zebre);
          const fm = f.formats?.[t] || fmtDe(t, typeof v === 'object' && v ? 1.5 : v); if (fm) c.numFmt = fm;
        });
        if (!notice) row.commit?.();
      }
      // Photos des produits
      if (avecPhotos) {
        const imgs = await Promise.all(f.photos.map(src => imagePourExcel(src)));
        imgs.forEach((im, i) => { if (!im) return; const id = wb.addImage({ base64: im.base64, extension: 'jpeg' }); const k = 104 / Math.max(im.w, im.h);
          ws.addImage(id, { tl: { col: 1.1, row: rTete + i + 0.08 }, ext: { width: Math.round(im.w * k), height: Math.round(im.h * k) }, editAs: 'oneCell' }); });
      }
      r = rTete + donnees.length + 1;
      // Totaux
      if (f.totaux?.length) {
        r++;
        const lignesTot = [];
        f.totaux.forEach((tt, i) => {
          lignesTot.push(r);
          const l = fusion(r, Math.max(2, der - 3), der - 1); l.value = tt.libelle;
          const fort = tt.fort || i === f.totaux.length - 1 && /TTC/.test(tt.libelle);
          l.font = police({ bold: true, size: fort ? 11 : 10, color: fort ? { argb: DA.blanc } : undefined }); l.alignment = { horizontal: 'right', vertical: 'middle', indent: 1 };
          const v = ws.getCell(r, der);
          v.value = tt.f ? { formula: tt.f.replace(/\{T(\d+)\}/g, (m, k) => `${lettre(n - 1)}${lignesTot[+k - 1]}`).replace(/\{debut\}/g, rTete + 1).replace(/\{fin\}/g, rTete + donnees.length).replace(/\{([^}]+)\}/g, (m, k) => lettres[k] || m) } : tt.valeur;
          v.font = police({ bold: true, size: fort ? 13 : 10, color: fort ? { argb: DA.or } : tt.saisie ? { argb: DA.bleu } : undefined });
          v.alignment = { horizontal: 'center', vertical: 'middle' }; if (tt.fmt) v.numFmt = tt.fmt;
          for (let cc = Math.max(2, der - 3); cc <= der; cc++) { const c = ws.getCell(r, cc); c.border = { bottom: fin }; if (fort) c.fill = fond(DA.noir); }
          ligne(r, fort ? 24 : 20); r++;
        });
      }
      // Remerciement, note, pied de page
      if (f.merci || opts.merci) { r++; const m = fusion(r, 2, der); m.value = f.merci || opts.merci; m.font = police({ bold: true }); m.alignment = { horizontal: 'center', wrapText: true }; r++; }
      if (f.note || opts.note) { const m = fusion(r, 2, der); m.value = f.note || opts.note; m.font = police({ size: 8, italic: true, color: { argb: DA.gris } }); m.alignment = { horizontal: 'center', wrapText: true }; r++; }
      r++; ligne(r, 6); r++;
      bandeNoire(r); ligne(r, 22);
      const pied = fusion(r, 2, der); pied.value = `JONAS FRANCE  ·  Siège : ${JONAS_SOCIETE.siege.replace(' — ', ', ')}  ·  Entrepôt : ${JONAS_SOCIETE.entrepot.replace(' — ', ', ')}  ·  ${JONAS_SOCIETE.site}`;
      pied.font = police({ size: 8, color: { argb: DA.or } }); pied.alignment = { horizontal: 'center', vertical: 'middle' };
      // Figer l'en-tête du tableau, filtre, impression paysage sur 1 page de large
      ws.views = [{ state: 'frozen', ySplit: rTete, showGridLines: false }];
      if (!notice && donnees.length > 1) ws.autoFilter = { from: { row: rTete, column: 2 }, to: { row: rTete, column: der } };
      ws.pageSetup = { orientation: 'landscape', fitToPage: true, fitToWidth: 1, fitToHeight: donnees.length <= 12 ? 1 : 0, paperSize: 9, margins: { left: 0.4, right: 0.4, top: 0.3, bottom: 0.3, header: 0.2, footer: 0.2 }, printTitlesRow: `${rTete}:${rTete}` };
    }
    const tab = await wb.xlsx.writeBuffer();
    await telechargerFichier(nomFichier, new Blob([tab], { type: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet' }));
  }

  /* ---------- PDF à la DA Jonas (mêmes feuilles que l'Excel) ---------- */
  const URL_JSPDF = 'https://cdnjs.cloudflare.com/ajax/libs/jspdf/2.5.1/jspdf.umd.min.js';
  const URL_AUTOTABLE = 'https://cdnjs.cloudflare.com/ajax/libs/jspdf-autotable/3.8.2/jspdf.plugin.autotable.min.js';
  async function exporterPdf(nomFichier, feuilles, opts = {}) {
    try { await chargerScript(URL_JSPDF); await chargerScript(URL_AUTOTABLE); } catch { return toast('Bibliothèque PDF indisponible'); }
    toast('Préparation du PDF…');
    const { jsPDF } = window.jspdf;
    const doc = new jsPDF({ orientation: 'landscape', unit: 'mm', format: 'a4' });
    const W = 297, H = 210, M = 10;
    const NOIR = [0, 0, 0], OR = [184, 151, 90], CREME = [247, 245, 240], ZEBRE = [242, 242, 242], GRIS = [127, 127, 127], GRIS2 = [89, 89, 89], BLEU = [0, 0, 255], BORD = [191, 191, 191];
    const logo = await logoPourExcel();
    const k = contactExcel();
    const piedDePage = () => {
      doc.setFillColor(...NOIR); doc.rect(0, H - 8, W, 8, 'F');
      doc.setFont('helvetica', 'normal'); doc.setFontSize(6.5); doc.setTextColor(...OR);
      doc.text(`JONAS FRANCE  ·  Siège : ${JONAS_SOCIETE.siege.replace(' — ', ', ')}  ·  Entrepôt : ${JONAS_SOCIETE.entrepot.replace(' — ', ', ')}  ·  ${JONAS_SOCIETE.site}`, W / 2, H - 3.2, { align: 'center' });
    };
    const valeur = v => (v && typeof v === 'object' ? (v.v ?? '') : v ?? '');
    // La police du PDF ne connaît pas les espaces insécables (séparateur de milliers français) : espace normal
    const net = x => String(x ?? '').replace(/[\u202f\u00a0\u2009]/g, ' ').replace(/[–—]/g, '-').replace(/[’]/g, "'");
    const formater = (t, v) => net(formaterBrut(t, v));
    const formaterBrut = (t, v) => {
      if (typeof v !== 'number') return String(v ?? '');
      if (/\$\)|\(\$/.test(t)) return v.toLocaleString('fr-FR', { minimumFractionDigits: 2, maximumFractionDigits: 3 }) + ' $';
      if (/\(€|€\)|HT \/|montant|prix|ca 12|objectif/i.test(t)) return v.toLocaleString('fr-FR', { minimumFractionDigits: 2, maximumFractionDigits: 2 }) + ' €';
      if (/\(%\)|marge|atteinte/i.test(t)) return v.toLocaleString('fr-FR', { maximumFractionDigits: 1 }) + ' %';
      return v.toLocaleString('fr-FR', { maximumFractionDigits: 2 });
    };
    let premiere = true;
    for (const f of feuilles) {
      const notice = f.lignes.every(l => l.length <= 1);
      if (!premiere) doc.addPage(); premiere = false;
      // En-tête
      doc.setFillColor(...NOIR); doc.rect(0, 0, W, 30, 'F');
      if (logo) doc.addImage(logo, 'PNG', W / 2 - 30, 4, 60, 16.7);
      doc.setFont('helvetica', 'normal'); doc.setFontSize(7); doc.setTextColor(...OR);
      doc.text('L E A D E R   D U   D I S C O U N T', W / 2, 26, { align: 'center' });
      doc.setFillColor(...OR); doc.rect(0, 30, W, 1, 'F');
      doc.setFont('helvetica', 'bold'); doc.setFontSize(18); doc.setTextColor(0, 0, 0);
      doc.text(net((f.titre || opts.titre || f.nom).toUpperCase()), W / 2, 41, { align: 'center' });
      doc.setFont('helvetica', 'normal'); doc.setFontSize(8.5); doc.setTextColor(...GRIS);
      doc.text(net(f.sousTitre || opts.sousTitre) || `Édité le ${new Date().toLocaleDateString('fr-FR', { day: 'numeric', month: 'long', year: 'numeric' })}  ·  Prix exprimés en euros hors taxes`, W / 2, 46.5, { align: 'center' });
      let y = 51;
      if (f.contact ?? opts.contact) {
        const bloc = (x, w, titre, lignes) => {
          doc.setFillColor(...NOIR); doc.rect(x, y, w, 5, 'F');
          doc.setFont('helvetica', 'bold'); doc.setFontSize(7); doc.setTextColor(255, 255, 255); doc.text(titre, x + 2, y + 3.5);
          doc.setFillColor(...CREME); doc.rect(x, y + 5, w, 19, 'F');
          doc.setDrawColor(...OR); doc.setLineWidth(0.6); doc.line(x, y + 24, x + w, y + 24);
          lignes.forEach(([t, st], i) => { doc.setFont('helvetica', st?.b ? 'bold' : st?.i ? 'italic' : 'normal'); doc.setFontSize(st?.s || 8); doc.setTextColor(...(st?.c || [0, 0, 0])); doc.text(net(t), x + 2, y + 9 + i * 3.6); });
        };
        bloc(M, 120, 'VOTRE CONTACT COMMERCIAL', [[k.nom || 'Votre commercial Jonas', { b: 1, s: 10 }], [k.fonction || 'Jonas France', { i: 1, s: 7.5, c: GRIS2 }],
          [k.tel ? `Tél. : ${k.tel}` : 'Sur WhatsApp ou par téléphone'], [k.email ? `E-mail : ${k.email}` : ''], [JONAS_SOCIETE.site, { b: 1, c: OR }]]);
        bloc(W - M - 120, 120, 'JONAS FRANCE', [['Siège', { b: 1, s: 7.5 }], [JONAS_SOCIETE.siege], ['Entrepôt', { b: 1, s: 7.5 }], [JONAS_SOCIETE.entrepot],
          ['Commande, réservation, tarifs : contactez votre commercial', { i: 1, s: 7, c: GRIS2 }]]);
        y += 29;
      }
      const tetes = notice ? ['Informations'] : f.lignes[0].map(String);
      const donnees = notice ? f.lignes.map(l => [l[0]]) : f.lignes.slice(1);
      const avecPhotos = !notice && Array.isArray(f.photos) && f.photos.some(Boolean) && donnees.length <= 400;
      const imgs = avecPhotos ? await Promise.all(f.photos.map(src => imagePourExcel(src, 160))) : [];
      const cols = (avecPhotos ? ['Photo'] : []).concat(tetes);
      const corps = donnees.map(l => (avecPhotos ? [''] : []).concat(tetes.map((t, j) => formater(t, valeur(l[j])))));
      const taille = cols.length > 30 ? 5 : cols.length > 18 ? 6 : cols.length > 12 ? 7 : 8;
      const saisie = new Set(f.saisie || []), petit = new Set(f.petit || []), gras = new Set(f.gras || []);
      const texte = t => /désignation|marque|société|e-mail|ville|commercial|famille|rayon|nom|photos|informations|libellé|identifiant/i.test(t);
      doc.autoTable({
        startY: y, head: [cols], body: corps, margin: { left: M, right: M, bottom: 12, top: 12 }, theme: 'grid',
        styles: { font: 'helvetica', fontSize: taille, cellPadding: 1.4, lineColor: BORD, lineWidth: 0.15, valign: 'middle', halign: 'center', textColor: [0, 0, 0], overflow: 'linebreak' },
        headStyles: { fillColor: NOIR, textColor: [255, 255, 255], fontStyle: 'bold', halign: 'center', lineColor: OR, lineWidth: { bottom: 0.6 } },
        alternateRowStyles: { fillColor: ZEBRE },
        columnStyles: Object.fromEntries(cols.map((t, i) => [i, t === 'Photo' ? { cellWidth: 20, minCellHeight: 19 } : { halign: notice || texte(t) ? 'left' : 'center', fontStyle: (i === (avecPhotos ? 1 : 0) && !notice) || gras.has(t) ? 'bold' : 'normal', textColor: saisie.has(t) ? BLEU : petit.has(t) ? GRIS2 : [0, 0, 0], fontSize: petit.has(t) ? taille - 1.5 : taille }])),
        didDrawCell: d => {
          if (!avecPhotos || d.section !== 'body' || d.column.index !== 0) return;
          const im = imgs[d.row.index]; if (!im) return;
          const s = Math.min((d.cell.width - 2) / im.w, (d.cell.height - 2) / im.h);
          doc.addImage(im.base64, 'JPEG', d.cell.x + (d.cell.width - im.w * s) / 2, d.cell.y + (d.cell.height - im.h * s) / 2, im.w * s, im.h * s);
        },
        didDrawPage: () => piedDePage(),
      });
      y = doc.lastAutoTable.finalY + 4;
      if (f.totaux?.length) {
        doc.autoTable({
          startY: y, margin: { left: W - M - 90, right: M, bottom: 12 }, theme: 'plain', tableWidth: 90,
          body: f.totaux.map(t => [t.libelle, typeof t.v === 'number' ? formater(/\$/.test(t.fmt || '') ? '($)' : /€/.test(t.fmt || '') ? '(€)' : '', t.v) : '']),
          styles: { font: 'helvetica', fontSize: 8.5, fontStyle: 'bold', cellPadding: 1.6, lineColor: BORD, lineWidth: { bottom: 0.15 } },
          columnStyles: { 0: { halign: 'right' }, 1: { halign: 'center', cellWidth: 30 } },
          didParseCell: d => { if (f.totaux[d.row.index]?.fort) { d.cell.styles.fillColor = NOIR; d.cell.styles.textColor = d.column.index ? OR : [255, 255, 255]; d.cell.styles.fontSize = d.column.index ? 11 : 9.5; } },
          didDrawPage: () => piedDePage(),
        });
        y = doc.lastAutoTable.finalY + 4;
      }
      const lignesFin = [[f.merci || opts.merci, 'bold', 8.5, [0, 0, 0]], [f.note || opts.note, 'italic', 7, GRIS]].filter(x => x[0]);
      lignesFin.forEach(([t, st, sz, c]) => {
        if (y > H - 16) { doc.addPage(); piedDePage(); y = 16; }
        doc.setFont('helvetica', st); doc.setFontSize(sz); doc.setTextColor(...c);
        doc.text(doc.splitTextToSize(net(t), W - 2 * M), W / 2, y, { align: 'center' }); y += 5;
      });
      piedDePage();
    }
    await telechargerFichier(nomFichier, doc.output('blob'));
  }

  /* ---------- Téléchargement des photos (une photo → .jpg, plusieurs → .zip) ---------- */
  const URL_JSZIP = 'https://cdnjs.cloudflare.com/ajax/libs/jszip/3.10.1/jszip.min.js';
  /** Photo en pleine qualité (original Supabase), sinon photo HD de l'aperçu convertie en JPEG. */
  async function photoEnBlob(src) {
    const original = String(src).replace('/storage/v1/render/image/public/', '/storage/v1/object/public/').replace(/\?.*$/, '');
    for (const u of [original, src]) {
      try { const r = await fetch(u, { mode: 'cors' }); if (r.ok) { const b = await r.blob(); if (b.size > 500 && /image/.test(b.type)) return b; } } catch { /* bloquée : on essaie autrement */ }
    }
    const im = await imagePourExcel(src, 1200);
    if (!im) return null;
    return await (await fetch(im.base64)).blob();
  }
  async function telechargerPhotos(produits, nomZip) {
    const liste = produits.flatMap(p => (p.photos || []).map((src, i) => ({ p, src, i })));
    if (!liste.length) return toast('Aucune photo pour ces produits');
    toast(`Préparation de ${liste.length} photo${liste.length > 1 ? 's' : ''}…`);
    const ext = b => /png/.test(b.type) ? 'png' : /webp/.test(b.type) ? 'webp' : 'jpg';
    const propre = t => normaliser(t).replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '').slice(0, 50);
    if (liste.length === 1) {
      const b = await photoEnBlob(liste[0].src);
      return b ? telechargerFichier(`${liste[0].p.ref}-${propre(liste[0].p.designation)}.${ext(b)}`, b) : toast('Photo indisponible');
    }
    try { await chargerScript(URL_JSZIP); } catch { return toast('Compression indisponible'); }
    const zip = new window.JSZip();
    let n = 0;
    for (let i = 0; i < liste.length; i += 6) {
      await Promise.all(liste.slice(i, i + 6).map(async ({ p, src, i: k }) => {
        const b = await photoEnBlob(src); if (!b) return;
        const dossier = produits.length > 1 ? `${p.ref}-${propre(p.designation)}/` : '';
        zip.file(`${dossier}${p.ref}-${k + 1}.${ext(b)}`, b); n++;
      }));
    }
    if (!n) return toast('Photos indisponibles');
    const blob = await zip.generateAsync({ type: 'blob', compression: 'STORE' });
    telechargerFichier(nomZip, blob);
  }

  /** Lit la 1re feuille d'un fichier Excel / CSV en lignes [[…]]. */
  /** Lit un fichier Excel ou CSV (premier onglet ; tous les onglets avec { onglets: true }). */
  async function lireTableur(fichier, { onglets = false } = {}) {
    if (/\.(xlsx|xls)$/i.test(fichier.name)) {
      await chargerScript(URL_XLSX);
      const wb = window.XLSX.read(await fichier.arrayBuffer(), { type: 'array' });
      const lire = nom => window.XLSX.utils.sheet_to_json(wb.Sheets[nom], { header: 1, raw: true, defval: '' });
      return onglets ? wb.SheetNames.map(nom => ({ nom, lignes: lire(nom) })) : lire(wb.SheetNames[0]);
    }
    const lignes = (await fichier.text()).split(/\r?\n/).map(l => l.split(/[;\t]/));
    return onglets ? [{ nom: fichier.name, lignes }] : lignes;
  }
  const dateFichier = () => new Date().toISOString().slice(0, 10);
  const arrondi = (n, d = 2) => n == null ? '' : Math.round(n * 10 ** d) / 10 ** d;

  /** Export client : panier (colis, palettes, conteneurs FOB) — format « Panier client » Jonas. */
  function exporterPanier() {
    if (prixMasques()) { toast('Connectez-vous pour exporter votre panier'); location.hash = '#/compte'; return; }
    const tete = ['Référence', 'EAN', 'Désignation', 'Marque', 'Unité', 'Quantité', 'Pièces / unité', 'Total pièces', 'Prix HT / pièce (€)', 'Montant HT (€)', 'Colis / palette', 'Palettisation', 'Nb palettes', 'Livraison'];
    const lignes = [tete], photos = [];
    [...panier].forEach(([cle, qte]) => {
      const [ref, type] = cle.split('|'); const p = produitsParRef.get(ref); if (!p) return;
      const { nbPieces, pu } = unite(p, type);
      const colisPal = p.piecesPalette && p.piecesColis ? Math.round(p.piecesPalette / p.piecesColis) : null;
      const palettisation = p.piecesPalette ? `${fmtNb(p.piecesPalette)} pcs/pal\n${p.cartonsParCouche && p.couches ? `${p.cartonsParCouche} colis × ${p.couches} couches` : colisPal ? `(${colisPal} colis)` : ''}` : 'n.c.';
      const puR = pu != null ? Math.round(pu * 100) / 100 : null, tp = (nbPieces || 0) * qte;
      const nbPal = type === 'palette' || type === 'cif' || type === 'truck' ? qte : type === 'camion' ? qte * CONFIG.palettesParCamion : colisPal ? qte / colisPal : 'n.c.';
      lignes.push([p.ref, chiffres(p.ean) || '', p.designation, p.marque || '', type, qte, nbPieces ?? '', { f: '{Quantité}{r}*{Pièces / unité}{r}', v: tp }, puR ?? '',
        { f: '{Total pièces}{r}*{Prix HT / pièce (€)}{r}', v: puR != null ? tp * puR : '' }, colisPal ?? 'n.c.', palettisation,
        { f: type === 'palette' || type === 'cif' || type === 'truck' ? '{Quantité}{r}' : type === 'camion' ? `{Quantité}{r}*${CONFIG.palettesParCamion}` : 'IF(ISNUMBER({Colis / palette}{r}),{Quantité}{r}/{Colis / palette}{r},"n.c.")', v: nbPal },
        (k => `${titrePanier(k)} — ${dateValidee(k) ? 'livraison le ' + fmtJour(dateValidee(k)) : dateMinPanier(k) ? 'date à valider' : 'date à confirmer'} · ${libelleCreneau(creneaux.get(k) || {})}`)(panierDeLigne(cle))]);
      photos.push(photoPrincipale(p));
    });
    const k = contactExcel();
    const feuilles = [];
    if (lignes.length > 1) feuilles.push({
      nom: 'Panier', titre: 'Panier client', contact: true, lignes, photos,
      largeurs: [11, 16, 34, 24, 8, 10, 11, 11, 12, 15, 11, 15, 12, 40],
      saisie: ['Quantité', 'Prix HT / pièce (€)', 'Colis / palette'], petit: ['Palettisation'], gras: ['Montant HT (€)', 'Nb palettes'],
      formats: { 'Quantité': '#,##0', 'Pièces / unité': '#,##0', 'Total pièces': '#,##0', 'Prix HT / pièce (€)': '#,##0.00 €', 'Montant HT (€)': '#,##0.00 €', 'Colis / palette': '#,##0', 'Nb palettes': '0.00', 'EAN': '@' },
      sousTitre: `Sélection du ${new Date().toLocaleDateString('fr-FR', { day: 'numeric', month: 'long', year: 'numeric' })}  ·  Prix exprimés en euros hors taxes`,
      totaux: (() => {
        const L = lignes.slice(1), v = x => (x && typeof x === 'object' ? x.v : x);
        const ht = L.reduce((t, l) => t + (+v(l[9]) || 0), 0);
        const val = [L.filter(l => l[4] === 'colis').reduce((t, l) => t + l[5], 0), L.reduce((t, l) => t + (+v(l[7]) || 0), 0),
          L.reduce((t, l) => t + (+v(l[12]) || 0), 0), ht, ht * CONFIG.tva, ht * (1 + CONFIG.tva)];
        return [
        { libelle: 'Nombre de colis', f: 'SUMIF({Unité}{debut}:{Unité}{fin},"colis",{Quantité}{debut}:{Quantité}{fin})', fmt: '#,##0' },
        { libelle: 'Total pièces', f: 'SUM({Total pièces}{debut}:{Total pièces}{fin})', fmt: '#,##0' },
        { libelle: 'Nombre de palettes', f: 'SUM({Nb palettes}{debut}:{Nb palettes}{fin})', fmt: '0.00' },
        { libelle: 'Total HT', f: 'SUM({Montant HT (€)}{debut}:{Montant HT (€)}{fin})', fmt: '#,##0.00 €' },
        { libelle: `TVA ${Math.round(CONFIG.tva * 1000) / 10} %`, f: `{T4}*${CONFIG.tva}`, fmt: '#,##0.00 €' },
        { libelle: 'TOTAL TTC', f: '{T4}+{T5}', fmt: '#,##0.00 €', fort: true }].map((t, i) => ({ ...t, v: val[i] }));
      })(),
      merci: `Merci pour votre confiance !  Pour valider cette commande ou réserver la marchandise, contactez ${k.nom ? `${k.nom}${k.tel ? ' au ' + k.tel : ''}` : 'votre commercial Jonas'}.`,
      note: 'Valeurs en bleu (quantités, prix, colisage palette) modifiables — les totaux se recalculent automatiquement.'
    });
    const fobL = [['Port', 'Référence', 'Désignation', 'Cartons', 'Pièces / carton', 'Volume (m³)', 'Prix FOB / pièce ($)', 'Montant ($)']], fobP = [];
    fob.conteneurs.forEach((c, port) => c.lignes.forEach((nb, ref) => {
      const p = produitsParRef.get(ref); if (!p) return;
      const { pu } = prixFobPour(p, nb);
      fobL.push([nomPort(port), ref, p.designation, nb, p.piecesColis ?? '', p.fob.volumeCarton ? arrondi(nb * p.fob.volumeCarton, 3) : '', pu ?? '', { f: '{Cartons}{r}*{Pièces / carton}{r}*{Prix FOB / pièce ($)}{r}', v: pu != null && p.piecesColis ? nb * p.piecesColis * pu : '' }]);
      fobP.push(photoPrincipale(p));
    }));
    if (fobL.length > 1) feuilles.push({ nom: 'Direct Usine', titre: 'Direct Usine (conteneurs FOB)', contact: true, lignes: fobL, photos: fobP, largeurs: [16, 12, 40, 10, 11, 11, 13, 14],
      saisie: ['Cartons'], formats: { 'Prix FOB / pièce ($)': '#,##0.000 $', 'Montant ($)': '#,##0.00 $', 'Volume (m³)': '0.000' },
      sousTitre: 'Prix FOB en dollars US au départ du port  ·  MOQ : 1 conteneur complet par port',
      totaux: [{ libelle: 'Volume total (m³)', f: 'SUM({Volume (m³)}{debut}:{Volume (m³)}{fin})', fmt: '0.00', v: fobL.slice(1).reduce((t, l) => t + (+l[5] || 0), 0) },
        { libelle: 'TOTAL FOB', f: 'SUM({Montant ($)}{debut}:{Montant ($)}{fin})', fmt: '#,##0.00 $', fort: true, v: fobL.slice(1).reduce((t, l) => t + (+l[7].v || 0), 0) }] });
    if (!feuilles.length) return toast('Le panier est vide');
    exporterExcel(`Panier_Jonas_International_-_${dateFichier()}.xlsx`, feuilles);
  }

  /** Export client : catalogue visible (tout, un rayon, ou les arrivages), avec ses prix. */
  // Le client exporte un rayon (ou les arrivages), jamais le catalogue entier en une fois.
  function exporterCatalogue(quoi) {
    if (prixMasques()) { toast('Connectez-vous pour exporter le catalogue avec vos prix'); location.hash = '#/compte'; return; }
    let liste = [];
    if (quoi === 'arrivages' && !arrivagesVisibles()) return toast('Arrivages non disponibles pour votre compte');
    if (quoi === 'arrivages') liste = data.produits.filter(p => p.arrivage && !p.fobSeulement && visiblePourClient(p));
    else { const o = pres.onglets.find(x => x.id === quoi && !x.masque); liste = o ? produitsOnglet(o).filter(p => visibleHorsFob(p)) : []; }
    const lignes = [['Référence', 'EAN', 'Désignation', 'Marque', 'Rayon', 'Famille', 'Pièces / colis', 'Pièces / palette', 'Prix colis HT / pce (€)', 'Prix palette HT / pce (€)', 'PVC conseillé TTC (€)', 'Marge colis (%)', 'Stock dispo (pcs)', 'Arrivage prévu', 'Qté attendue', 'Pastille', 'Quantité à commander', 'Unité (pièces / colis / palette)']];
    liste.forEach(p => {
      const m = margeVisible() ? marge(p) : null;
      lignes.push([p.ref, chiffres(p.ean) || '', p.designation, p.marque || '', data.rayons.find(x => x.id === p.rayon)?.nom || '', p.sousCategorie || '', p.piecesColis ?? '', p.piecesPalette ?? '',
        arrondi(p.prixUnitaire), arrondi(prixPalette(p)), arrondi(p.pvc), m == null || m <= 0 ? '' : arrondi(m, 1), p.stockDispo ?? '',
        p.arrivage ? (arrivageDate(p.arrivage) ? fmtDateArr(p.arrivage.date) : 'à confirmer') : '', p.arrivage?.qte ?? '', p.badge || '', '', 'pièces']);
    });
    // Groupes sans marge : la colonne « Marge » n'existe pas dans leur fichier
    if (!margeVisible()) lignes.forEach(l => l.splice(11, 1));
    if (lignes.length === 1) return toast('Aucun produit à exporter');
    const nomRayon = quoi === 'arrivages' ? 'Arrivages' : 'Rayon ' + (pres.onglets.find(x => x.id === quoi)?.nom || '');
    exporterExcel(`Catalogue_Jonas_-_${normaliser(nomRayon).replace(/[^a-z0-9]+/g, '-')}_-_${dateFichier()}.xlsx`, [{ nom: 'Catalogue', titre: nomRayon, contact: true, lignes, photos: liste.map(photoPrincipale),
      largeurs: margeVisible() ? [12, 16, 36, 16, 12, 18, 9, 10, 12, 12, 12, 10, 11, 13, 10, 9, 12, 12] : [12, 16, 36, 16, 12, 18, 9, 10, 12, 12, 12, 11, 13, 10, 9, 12, 12],
      saisie: ['Quantité à commander', 'Unité (pièces / colis / palette)'], formats: { 'EAN': '@' },
      sousTitre: `Catalogue du ${new Date().toLocaleDateString('fr-FR', { day: 'numeric', month: 'long', year: 'numeric' })}  ·  Prix HT  ·  Stock arrêté au ${data.stockArreteAu || ''}`,
      note: 'Remplissez « Quantité à commander » (en pièces par défaut) et « Unité » (en bleu), puis importez ce fichier dans « Import / export Excel » : tout part dans le panier.' },
      { nom: 'Mode d\'emploi', lignes: [['Pour commander'], ['Remplissez les colonnes « Quantité à commander » et « Unité » (pièces, colis ou palette) ; les pièces sont arrondies au colis entier,'], ['puis importez ce fichier dans « Import / export Excel » : les lignes sont ajoutées au panier.'], [`Prix HT, stock arrêté au ${data.stockArreteAu || ''}.`]], largeurs: [90] }]);
  }

  const scriptsCharges = new Map();
  function chargerScript(src) {
    if ((window.XLSX && src === URL_XLSX) || (window.ExcelJS && src === URL_EXCELJS)) return Promise.resolve();
    if (!scriptsCharges.has(src)) scriptsCharges.set(src, new Promise((ok, ko) => {
      const s = document.createElement('script');
      s.src = src; s.onload = ok; s.onerror = () => { scriptsCharges.delete(src); ko(new Error('bibliothèque indisponible')); };
      document.head.appendChild(s);
    }));
    return scriptsCharges.get(src);
  }

  /** Ajoute au panier des lignes [ref|EAN, quantité, type]. */
  function importerLignes(lignes) {
    const rapport = [];
    let ajouts = 0;
    lignes.forEach(cols => {
      const [code, qteTxt, typeTxt] = (cols || []).map(c => String(c ?? '').trim());
      if (!code) return;
      const qte = parseInt(qteTxt, 10);
      if (!Number.isFinite(qte)) return; // ligne d'en-tête ou vide
      const type = /cam/i.test(typeTxt || '') ? 'camion' : /pal/i.test(typeTxt || '') ? 'palette' : 'colis';
      // Au colis : quantité en pièces par défaut (« pièces », « pcs », vide…), en colis si l'unité est « colis »
      const enColis = type === 'colis' && /colis|carton|ctn/i.test(typeTxt || '');
      const p = produitsParRef.get(code.toUpperCase()) || produitsParRef.get(code) || data.produits.find(x => x.ean === code);
      if (!p || !visibleHorsFob(p)) { rapport.push(`<p class="ko">✗ ${esc(code)} : référence inconnue ou disponible uniquement en FOB</p>`); return; }
      if (qte <= 0) return;
      const qteUnites = type === 'colis' && !enColis && p.piecesColis ? Math.ceil(qte / p.piecesColis) : qte; // pièces → colis entiers
      if (!peutAjouter(p, type)) { rapport.push(`<p class="ko">✗ ${esc(p.ref)} : ${p.enStock === false && !precommandable(p) ? 'en rupture' : TYPES_STOCK.includes(type) && maxUnites(p, type) < 1 && stockPlafond(p) != null ? `stock disponible déjà au panier (${fmtNb(stockPlafond(p))} pcs)` : type === 'camion' ? 'non éligible au camion complet' : 'palette en rupture'}</p>`); return; }
      if (TYPES_STOCK.includes(type) && qteUnites > maxUnites(p, type)) rapport.push(`<p class="ko">⚠ ${esc(p.ref)} : limité au stock disponible (${fmtNb(stockPlafond(p))} pcs)</p>`);
      changerQuantite(p.ref, type, qteUnites, { silencieux: true });
      ajouts++;
      rapport.push(`<p>✓ ${libelleQuantite(panier.get(p.ref + '|' + type) || 0, type, p)} · ${esc(p.designation)}</p>`);
    });
    $('#import-report').innerHTML = rapport.join('') || '<p class="ko">Aucune ligne reconnue.</p>';
    if (ajouts) toast(`${ajouts} ligne${ajouts > 1 ? 's' : ''} ajoutée${ajouts > 1 ? 's' : ''} au panier`);
  }

  /* =========================================================
     Appli : installation (iPhone / Samsung), hors ligne, appli native (Capacitor) et scanner de codes-barres
     ========================================================= */
  const appli = { invite: null };
  const estNatif = () => !!window.Capacitor?.isNativePlatform?.();
  const estInstallee = () => estNatif() || window.matchMedia?.('(display-mode: standalone)').matches || navigator.standalone === true;
  const estIOS = () => /iphone|ipad|ipod/i.test(navigator.userAgent) || (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1);
  /** Scanner disponible : appli native (ML Kit) ou navigateur avec BarcodeDetector (Chrome Android). */
  const pluginScanner = () => window.Capacitor?.Plugins?.BarcodeScanner || window.Capacitor?.registerPlugin?.('BarcodeScanner');
  const scannerNatif = () => estNatif() && (window.Capacitor?.isPluginAvailable?.('BarcodeScanner') ?? !!pluginScanner());
  const scannerDispo = () => scannerNatif() || ('BarcodeDetector' in window && !!navigator.mediaDevices?.getUserMedia);
  function initAppli() {
    // Service worker : ouverture hors ligne (pas dans les aperçus claude.ai ni dans l'appli native)
    if ('serviceWorker' in navigator && (location.protocol === 'https:' || location.hostname === 'localhost') && !estNatif() && !window.JONAS_APERCU_CLIENT && !window.JONAS_APERCU_ADMIN)
      navigator.serviceWorker.register('sw.js').catch(() => { /* facultatif */ });
    window.addEventListener('beforeinstallprompt', e => { e.preventDefault(); appli.invite = e; majInviteInstallation(); });
    window.addEventListener('appinstalled', () => { appli.invite = null; toast('Appli Jonas installée'); majInviteInstallation(); });
    // Bouton « Scanner un code-barres » bien visible à côté de Réassort Express (remplace la petite icône dans la recherche)
    const actions = $('.header__actions');
    if (actions && !$('.btn-scan')) actions.insertAdjacentHTML('afterbegin', `<a href="#/scanner" class="btn btn-scan" data-scanner hidden>
      <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M3 7V5a2 2 0 0 1 2-2h2M17 3h2a2 2 0 0 1 2 2v2M21 17v2a2 2 0 0 1-2 2h-2M7 21H5a2 2 0 0 1-2-2v-2M7 8v8M10 8v8M13 8v8M16 8v8"/></svg>
      <span>Scanner un code-barres</span></a>`);
    const icones = $('.header .header__icons');
    if (icones && !$('.btn-scan--mobile')) icones.insertAdjacentHTML('afterbegin', `<a href="#/scanner" class="btn btn-scan btn-scan--mobile" data-scanner hidden aria-label="Scanner un code-barres">
      <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M3 7V5a2 2 0 0 1 2-2h2M17 3h2a2 2 0 0 1 2 2v2M21 17v2a2 2 0 0 1-2 2h-2M7 21H5a2 2 0 0 1-2-2v-2M7 8v8M10 8v8M13 8v8M16 8v8"/></svg><span>Scanner</span></a>`);
    document.querySelectorAll('[data-scanner]').forEach(el => { el.hidden = !scannerDispo(); });
    document.body.classList.toggle('a-scanner', scannerDispo());
    if (estNatif()) document.body.classList.add('is-natif');
  }
  /** Bouton « Installer l'appli » : Android (invite du navigateur) ou iPhone (mode d'emploi Safari). */
  function boutonInstallation() {
    if (estInstallee()) return '';
    if (!appli.invite && !estIOS()) return '';
    return `<div class="appli-invite"><img src="images/icon-192.png" alt="" width="44" height="44">
      <span><strong>L'appli Jonas sur votre téléphone</strong><small>Icône sur l'écran d'accueil, plein écran, ouverture même sans réseau.</small></span>
      <button type="button" class="btn btn--red btn--sm" data-installer>Installer</button></div>`;
  }
  function majInviteInstallation() { document.querySelectorAll('[data-invite-appli]').forEach(el => { el.innerHTML = boutonInstallation(); }); }
  async function installerAppli() {
    if (appli.invite) { appli.invite.prompt(); const r = await appli.invite.userChoice.catch(() => null); if (r?.outcome === 'accepted') appli.invite = null; majInviteInstallation(); return; }
    // iPhone : Apple n'a pas d'invite automatique → mode d'emploi
    const fond = document.createElement('div');
    fond.className = 'fmt-fond';
    fond.innerHTML = `<div class="fmt appli-ios" role="dialog" aria-modal="true" aria-label="Installer l'appli Jonas">
      <h2>Installer l'appli Jonas</h2>
      <ol><li>Dans <strong>Safari</strong>, touchez <span class="appli-ios__ico">⬆︎</span> <strong>Partager</strong> (en bas de l'écran).</li>
        <li>Choisissez <strong>« Sur l'écran d'accueil »</strong>.</li><li>Touchez <strong>Ajouter</strong> : l'icône Jonas apparaît sur votre écran.</li></ol>
      <button type="button" class="btn btn--black btn--block" data-fermer>J'ai compris</button></div>`;
    document.body.appendChild(fond);
    fond.addEventListener('click', e => { if (e.target === fond || e.target.closest('[data-fermer]')) fond.remove(); });
  }
  document.addEventListener('click', e => { if (e.target.closest('[data-installer]')) installerAppli(); });

  /** Produit correspondant à un code scanné (EAN, référence). */
  function produitDuCode(code) {
    const c = String(code || '').trim(), n = chiffres(c);
    return produitsParRef.get(c) || produitsParRef.get(c.toUpperCase()) || (n.length >= 8 ? data.produits.find(p => chiffres(p.ean) === n || chiffres(p.ean).endsWith(n) || n.endsWith(chiffres(p.ean) || '§')) : null);
  }
  function resultatScan(code) {
    const p = produitDuCode(code);
    if (p) { toast('✓ ' + p.designation); location.hash = '#/produit/' + encodeURIComponent(p.ref); return true; }
    toast('Code ' + code + ' : produit introuvable'); location.hash = '#/recherche?q=' + encodeURIComponent(code); return false;
  }
  let fluxScanner = null;
  function arreterScanner() { if (fluxScanner) { fluxScanner.getTracks().forEach(t => t.stop()); fluxScanner = null; } }
  /** Page Scanner : appareil photo, lecture du code-barres (EAN) → fiche produit. Saisie manuelle possible. */
  async function pageScanner() {
    arreterScanner();
    app.innerHTML = `
      <div class="container scan">
        <div class="src__tete"><a href="#/" class="src__retour" aria-label="Retour">←</a><h1>Scanner</h1><span>Code-barres</span></div>
        <p class="scan__aide">Visez le code-barres du produit en rayon : la fiche s'ouvre, prête à recommander.</p>
        <div class="scan__video" id="scan-zone">${scannerDispo() ? '<video id="scan-video" playsinline muted></video><span class="scan__cadre"></span>' : '<p class="scan__non">Le scanner n\'est pas disponible dans ce navigateur. Il fonctionne dans l\'appli Jonas et sur Chrome (Android). Saisissez le code ci-dessous.</p>'}</div>
        <form class="scan__manuel" id="scan-form"><input type="text" inputmode="numeric" id="scan-code" placeholder="Saisir l'EAN ou la référence" autocomplete="off"><button type="submit" class="btn btn--red">OK</button></form>
      </div>`;
    $('#scan-form').addEventListener('submit', e => { e.preventDefault(); const v = $('#scan-code').value.trim(); if (v) resultatScan(v); });
    if (!scannerDispo()) return;
    if (scannerNatif()) {
      // Appli native : scanner plein écran ML Kit (@capacitor-mlkit/barcode-scanning)
      $('#scan-zone').innerHTML = '<button type="button" class="btn btn--black btn--block src__gros" id="scan-natif">📷 Ouvrir le scanner</button>';
      const lancer = async () => {
        try {
          const B = pluginScanner();
          const perm = await B.requestPermissions(); if (perm.camera !== 'granted' && perm.camera !== 'limited') return toast('Autorisez l\'appareil photo dans les réglages');
          const { barcodes } = await B.scan();
          if (barcodes?.[0]?.rawValue) resultatScan(barcodes[0].rawValue);
        } catch (er) { toast('Scanner : ' + er.message); }
      };
      $('#scan-natif').addEventListener('click', lancer); lancer(); return;
    }
    // Navigateur : caméra + BarcodeDetector
    try {
      const detecteur = new window.BarcodeDetector({ formats: ['ean_13', 'ean_8', 'upc_a', 'upc_e', 'code_128', 'code_39', 'qr_code'] });
      fluxScanner = await navigator.mediaDevices.getUserMedia({ video: { facingMode: 'environment' }, audio: false });
      const v = $('#scan-video'); v.srcObject = fluxScanner; await v.play();
      const boucle = async () => {
        if (!fluxScanner || !document.body.contains(v)) return arreterScanner();
        try { const r = await detecteur.detect(v); if (r[0]?.rawValue) { navigator.vibrate?.(60); arreterScanner(); return resultatScan(r[0].rawValue); } } catch { /* image suivante */ }
        setTimeout(boucle, 250);
      };
      boucle();
    } catch { $('#scan-zone').innerHTML = '<p class="scan__non">Accès à l\'appareil photo refusé. Autorisez-le dans les réglages du navigateur, ou saisissez le code ci-dessous.</p>'; }
  }
  window.addEventListener('hashchange', () => { if (!location.hash.startsWith('#/scanner')) arreterScanner(); });

  /* =========================================================
     Offres envoyées par e-mail : #/offre/<id>?g=<groupe>&c=<client>&add=<réf>|&tout=1
     Client connecté : produits ajoutés au panier, prêt à valider. Sans connexion : offre et prix visibles,
     les produits demandés sont gardés et ajoutés au panier dès la connexion.
     ========================================================= */
  const CLE_OFFRE_ATTENTE = 'jonas-offre-attente';
  const rpcPublic = (nom, corps) => fetch(CONFIG.supabase.url + '/rest/v1/rpc/' + nom, { method: 'POST',
    headers: { apikey: CONFIG.supabase.cle, 'Content-Type': 'application/json', ...(compte.jeton ? { Authorization: 'Bearer ' + compte.jeton } : {}) },
    body: JSON.stringify(corps) }).then(r => r.ok ? r.json() : null).catch(() => null);
  /** Ajoute au panier les lignes d'une offre (une réf. ou toutes) ; renvoie le nombre de produits ajoutés. */
  function ajouterOffreAuPanier(o, refs) {
    let n = 0;
    (o.lignes || []).filter(l => !refs || refs.includes(l.ref)).forEach(l => {
      const p = produitsParRef.get(l.ref); if (!p) return;
      const type = ['palette', 'truck'].includes(l.type) && p.paletteDisponible ? l.type : 'colis';
      if (!peutAjouter(p, type)) return;
      const avant = panier.get(p.ref + '|' + type) || 0;
      changerQuantite(p.ref, type, Math.max(1, +l.qte || 1), { silencieux: true });
      if ((panier.get(p.ref + '|' + type) || 0) > avant) n++;
    });
    return n;
  }
  async function pageOffre(id, params) {
    if (!/^[0-9a-f-]{36}$/i.test(id || '')) return pageIntrouvable();
    app.innerHTML = '<div class="container"><div class="empty"><strong>Chargement de l\'offre…</strong></div></div>';
    const g = params.get('g'), c = params.get('c'), add = params.get('add'), tout = params.get('tout') === '1';
    const o = await rpcPublic('offre_publique', { p_id: id, p_groupe: g });
    if (c) rpcPublic('offre_clic', { p_id: id, p_client: c });
    try { localStorage.setItem('jonas-offre-source', JSON.stringify({ id, le: Date.now() })); } catch { /* facultatif */ }
    if (!o) return pageIntrouvable();
    if (o.expiree) { app.innerHTML = `<div class="container offre"><div class="empty"><strong>Cette offre est terminée</strong>« ${esc(o.titre)} » n'est plus valable. Découvrez nos nouveautés sur le site.</div></div>`; return; }
    const connecte = !prixMasques();
    if ((add || tout) && connecte) {
      const n = ajouterOffreAuPanier(o, tout ? null : [add]);
      history.replaceState(null, '', location.pathname + location.search + '#/offre/' + id);
      if (n) { toast(`${n} produit${n > 1 ? 's' : ''} ajouté${n > 1 ? 's' : ''} au panier`); setTimeout(ouvrirTiroir, 400); }
      else toast('Produit indisponible ou déjà au maximum du stock');
    } else if ((add || tout) && !connecte) {
      try { localStorage.setItem(CLE_OFFRE_ATTENTE, JSON.stringify({ id, refs: tout ? null : [add], le: Date.now() })); } catch { /* facultatif */ }
    }
    const validite = o.valide_jusqu ? new Date(o.valide_jusqu + 'T12:00:00').toLocaleDateString('fr-FR', { day: 'numeric', month: 'long' }) : '';
    const lignes = o.lignes || [];
    const prixDe = l => connecte ? produitsParRef.get(l.ref)?.prixUnitaire : o.prix?.[l.ref];
    // GSA : toujours le PVP conseillé et la marge magasin
    const gsa = /GSA/i.test(g || '');
    const pvpDe = l => l.pvc || produitsParRef.get(l.ref)?.pvc || null;
    const blocPvp = l => {
      const v = pvpDe(l), px = prixDe(l); if (!gsa || !v) return '';
      const m = px != null ? ((v / (1 + CONFIG.tva) - px) / (v / (1 + CONFIG.tva))) * 100 : null;
      return `<span class="offre__pvp">PVP ${prix(v)} TTC${m != null && m > 0 ? ` · <em>Marge ${m.toLocaleString('fr-FR', { maximumFractionDigits: 0 })} %</em>` : ''}</span>`;
    };
    // Panier prêt à commander : quantités, sous-totaux et total HT
    const estPanier = o.mode === 'panier';
    const piecesL = l => { const p = produitsParRef.get(l.ref), q = Math.max(1, +l.qte || 1);
      return l.type === 'palette' ? q * (l.pieces_palette || p?.piecesPalette || 0) : q * (l.pieces || p?.piecesColis || 1); };
    const puL = l => { const px = prixDe(l); if (l.type !== 'palette' || px == null) return px; const p = produitsParRef.get(l.ref);
      if (connecte && p) return prixPalette(p); const pp = o.prix_palette?.[l.ref]; return pp != null ? +pp : Math.round(Math.round(px * 100) * coefPal()) / 100; };
    const totalPanier = lignes.reduce((t, l) => t + (puL(l) != null ? puL(l) * piecesL(l) : 0), 0);
    const qteTexte = l => `${Math.max(1, +l.qte || 1)} ${l.type === 'palette' ? 'pal' : 'colis'} · ${fmtNb(piecesL(l))} pcs`;
    const recap = () => `<div class="offre__liste">${lignes.map(l => `
            <article class="offre__produit">
              <img src="${esc(l.photo || IMAGE_VIDE)}" alt="" loading="lazy">
              <div><strong>${esc(l.designation || l.ref)}</strong><small>Réf. ${esc(l.ref)} · <b>${qteTexte(l)}</b></small>${blocPvp(l)}</div>
              <b>${puL(l) != null ? prix(puL(l) * piecesL(l)) + '<small> HT</small>' : '<span class="prix-na">Prix sur demande</span>'}</b>
            </article>`).join('')}
          ${totalPanier ? `<p class="offre__total">Total du panier <strong>${prix(totalPanier)} HT</strong></p>` : ''}</div>`;
    app.innerHTML = `
      <div class="container offre">
        <div class="offre__tete">
          <p class="offre__kicker">${estPanier ? 'Panier préparé par Jonas' : 'Offre Jonas'}${validite ? ` · jusqu'au ${validite}` : ''}</p>
          <h1>${esc(o.titre)}</h1>
          ${o.intro ? `<p class="offre__intro">${esc(o.intro).replace(/\n/g, '<br>')}</p>` : ''}
          ${connecte
            ? (estPanier ? `<div class="offre__cta"><button type="button" class="btn btn--red src__gros" id="offre-tout">🛒 Commander ce panier</button><a href="#offre-modifier" class="btn btn--outline" id="offre-modif">✏️ Modifier le panier</a></div>`
                : `<button type="button" class="btn btn--red src__gros" id="offre-tout">🛒 Tout ajouter au panier</button>`)
            : `<div class="offre__cta"><a href="#/compte" class="btn btn--red">Se connecter pour commander</a><a href="#/adhesion" class="btn btn--outline">Devenir client Jonas</a></div>
               <p class="offre__note">${add || tout ? 'Les produits choisis seront ajoutés à votre panier dès votre connexion.' : 'Prix réservés aux professionnels, hors taxes.'}</p>`}
        </div>
        ${estPanier ? recap() : ''}
        ${connecte ? `${estPanier ? '<h2 class="offre__h2" id="offre-modifier">Modifier : ajustez les quantités, puis validez votre panier</h2>' : ''}<div class="grid">${lignes.map(l => produitsParRef.get(l.ref)).filter(Boolean).map(p => carteProduit(p)).join('')}</div>`
          : estPanier ? ''
          : `<div class="offre__liste">${lignes.map(l => `
            <article class="offre__produit">
              <img src="${esc(l.photo || IMAGE_VIDE)}" alt="" loading="lazy">
              <div><strong>${esc(l.designation || l.ref)}</strong><small>Réf. ${esc(l.ref)}${l.pieces ? ` · colis de ${l.pieces} pcs` : ''}${!gsa && l.pvc ? ` · PVC ${prix(l.pvc)}` : ''}</small>${blocPvp(l)}</div>
              <b>${prixDe(l) != null ? prixPce(prixDe(l)) : '<span class="prix-na">Prix sur demande</span>'}</b>
            </article>`).join('')}</div>`}
      </div>`;
    $('#offre-modif')?.addEventListener('click', e => { e.preventDefault(); $('#offre-modifier')?.scrollIntoView({ behavior: 'smooth' }); });
    if (params.get('modifier') === '1' && connecte) setTimeout(() => $('#offre-modifier')?.scrollIntoView({ behavior: 'smooth' }), 300);
    $('#offre-tout')?.addEventListener('click', () => { const n = ajouterOffreAuPanier(o, null); toast(n ? `${n} produit${n > 1 ? 's' : ''} ajouté${n > 1 ? 's' : ''} au panier` : 'Déjà au panier ou indisponible'); if (n) ouvrirTiroir(); });
  }
  /** Après connexion : produits d'offre en attente → panier. */
  async function appliquerOffreEnAttente() {
    let a = null; try { a = JSON.parse(localStorage.getItem(CLE_OFFRE_ATTENTE) || 'null'); } catch { a = null; }
    if (!a || prixMasques() || Date.now() - a.le > 7 * 864e5) return;
    localStorage.removeItem(CLE_OFFRE_ATTENTE);
    const o = await rpcPublic('offre_publique', { p_id: a.id, p_groupe: null });
    if (!o || o.expiree) return;
    const n = ajouterOffreAuPanier(o, a.refs);
    if (n) { toast(`Offre « ${o.titre} » : ${n} produit${n > 1 ? 's' : ''} ajouté${n > 1 ? 's' : ''} au panier`); setTimeout(ouvrirTiroir, 600); }
  }
  async function pageDesinscription(params) {
    app.innerHTML = '<div class="container"><div class="empty"><strong>Désinscription…</strong></div></div>';
    const r = await fetch(CONFIG.supabase.url + '/functions/v1/envoyer-offre', { method: 'POST', headers: { 'Content-Type': 'application/json', apikey: CONFIG.supabase.cle },
      body: JSON.stringify({ action: 'desinscrire', o: params.get('o'), c: params.get('c'), k: params.get('k') }) }).then(x => x.json()).catch(() => ({}));
    app.innerHTML = `<div class="container"><div class="empty"><strong>${r.ok ? 'C\'est noté' : 'Lien invalide'}</strong>${r.ok ? 'Vous ne recevrez plus nos offres par e-mail. Votre compte et vos commandes ne changent pas.' : 'Ce lien de désinscription n\'est pas valable. Contactez votre commercial Jonas.'}</div></div>`;
  }

  /* ---------- Espace client ---------- */
  function pageCompte() {
    if (compte.etat !== 'connecte' && !apercuClient()) return pageConnexionClient();
    const c = data.client;
    app.innerHTML = `
      <div class="container">
        <div class="page-head"><h1>Espace client</h1><p>${esc(c.nom)}</p></div>
        <div data-invite-appli>${boutonInstallation()}</div>
        <div class="panel">
          <div class="info-list">
            <div><span>N° client</span><strong>${esc(c.numClient)}</strong></div>
            <div><span>Connecté avec</span><strong>${esc(compte.email || '')}</strong></div>
            <div><span>Conditions</span><strong>Vos prix colis & palette HT</strong></div>
            <div><span>Mise à jour du stock</span><strong>Chaque soir à 20 h</strong></div>
          </div>
          <div class="panel__row">
            <a href="#/pilotage" class="btn btn--red">Piloter mon activité</a>
            <a href="#/stats" class="btn btn--black">Mes statistiques</a>
            <a href="#/reassort" class="btn btn--red">Réassort Express</a>
            <button type="button" class="btn btn--outline" id="cli-deconnexion">Se déconnecter</button>
          </div>
        </div>
      </div>`;
    $('#cli-deconnexion').addEventListener('click', deconnexionClient);
  }

  /* ---------- Vitrine pour les visiteurs : « Devenez partenaire du leader du discount » ---------- */
  const UNIVERS_VITRINE = [['menage', 'Ménage'], ['maison', 'Maison'], ['cuisine', 'Cuisine'], ['beaute', 'Beauté'], ['textile', 'Textile'],
    ['epicerie', 'Épicerie'], ['bagagerie', 'Bagagerie'], ['bazar', 'Bazar'], ['loisirs', 'Loisirs'], ['divers', 'Matériel magasin']];
  /** Bandeau « Prenez rendez-vous dans notre showroom » (vitrine et accueil client). */
  const PHOTO_SHOWROOM = 'images/showroom/showroom.jpg';
  function blocShowroom() {
    return `
        <section class="container vit-section">
          <div class="showroom">
            <div class="showroom__photo" role="img" aria-label="Le showroom Jonas" style="background-image:url('${esc(PHOTO_SHOWROOM)}')"></div>
            <div class="showroom__texte">
              <p class="vit-sur vit-sur--rouge">Showroom</p>
              <h2>Prenez rendez-vous dans notre showroom</h2>
              <p>Venez voir et toucher nos produits, découvrir les nouveautés et les arrivages, et préparer vos commandes avec votre commercial.</p>
              <ul class="showroom__infos">
                <li>📍 ${esc(CONFIG.showroom.adresse)}</li>
                <li>🕘 ${esc(CONFIG.showroom.horaires)}</li>
              </ul>
              <a href="#/showroom" class="btn btn--red vit-btn">Prendre rendez-vous</a>
            </div>
          </div>
        </section>`;
  }

  function pageShowroom() {
    const demain = new Date(Date.now() + 864e5).toISOString().slice(0, 10);
    const max = new Date(Date.now() + 120 * 864e5).toISOString().slice(0, 10);
    const c = compte.etat === 'connecte' ? data.client : null;
    const champ = (id, label, type = 'text', attrs = '') => `<label class="adh-champ"><span>${label}</span><input id="rdv-${id}" name="${id}" type="${type}" ${attrs}></label>`;
    app.innerHTML = `
      <div class="container">
        <div class="cli-login adh">
          <p class="vit-sur vit-sur--rouge">Showroom Jonas</p>
          <h1>Prendre rendez-vous</h1>
          <p>📍 ${esc(CONFIG.showroom.adresse)}<br>🕘 ${esc(CONFIG.showroom.horaires)}</p>
          <form id="rdv-form" class="adh__form" novalidate>
            <div class="adh__duo adh__duo--egal">${champ('jour', 'Date souhaitée *', 'date', `required min="${demain}" max="${max}"`)}
              <label class="adh-champ"><span>Créneau *</span><select id="rdv-creneau" name="creneau"><option value="matin">Matin</option><option value="apres-midi">Après-midi</option></select></label></div>
            ${champ('societe', 'Société *', 'text', `required maxlength="120" autocomplete="organization" value="${esc(c?.nom || '')}"`)}
            ${champ('contact', 'Nom et prénom *', 'text', 'required maxlength="120" autocomplete="name"')}
            ${champ('email', 'E-mail *', 'email', `required maxlength="160" autocomplete="email" value="${esc(compte.email || '')}"`)}
            ${champ('telephone', 'Téléphone', 'tel', 'maxlength="30" autocomplete="tel"')}
            ${champ('personnes', 'Nombre de personnes', 'number', 'min="1" max="20" value="1" inputmode="numeric"')}
            <label class="adh-champ"><span>Ce que vous souhaitez voir</span><textarea id="rdv-message" name="message" rows="3" maxlength="2000" placeholder="Rayons, nouveautés, arrivages…"></textarea></label>
            <label class="adh-piege" aria-hidden="true">Ne pas remplir <input name="piege" tabindex="-1" autocomplete="off"></label>
            <button type="submit" class="btn btn--red btn--block">Demander mon rendez-vous</button>
            <p class="cli-login__aide">Nous vous confirmons le rendez-vous par e-mail ou par téléphone.</p>
          </form>
          <a href="#/" class="adh__retour">← Retour à l'accueil</a>
        </div>
      </div>`;
    $('#rdv-form').addEventListener('submit', async e => {
      e.preventDefault();
      const f = new FormData(e.target), v = k => (f.get(k) || '').toString().trim();
      if (!v('jour') || v('societe').length < 2 || v('contact').length < 2 || !/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(v('email'))) return toast('Merci de choisir une date et de remplir la société, votre nom et un e-mail valide');
      const bouton = e.target.querySelector('button[type=submit]'); bouton.disabled = true;
      try {
        const headers = { apikey: CONFIG.supabase.cle, 'Content-Type': 'application/json' };
        if (compte.jeton) headers.Authorization = 'Bearer ' + compte.jeton;
        const r = await fetch(CONFIG.supabase.url + '/rest/v1/rpc/demande_rendez_vous', { method: 'POST', headers,
          body: JSON.stringify({ p_societe: v('societe'), p_contact: v('contact'), p_email: v('email'), p_jour: v('jour'), p_creneau: v('creneau'),
            p_telephone: v('telephone') || null, p_personnes: v('personnes') === '' ? null : +v('personnes'), p_message: v('message') || null, p_piege: v('piege') || null }) });
        const j = r.ok ? await r.json() : { ok: false, erreur: 'Service indisponible, réessayez plus tard.' };
        if (!j.ok) throw new Error(j.erreur);
        const jour = new Date(v('jour') + 'T12:00:00').toLocaleDateString('fr-FR', { weekday: 'long', day: 'numeric', month: 'long' });
        e.target.outerHTML = `<p class="cli-login__ok">✅ Demande reçue pour le <strong>${esc(jour)}</strong> (${v('creneau') === 'matin' ? 'matin' : 'après-midi'}). Nous vous confirmons le rendez-vous rapidement.</p>`;
      } catch (err) { bouton.disabled = false; toast(err.message || 'Envoi impossible'); }
    });
  }

  function pageVitrine() {
    const cta = (cls = '') => `<div class="vit-cta ${cls}"><a href="#/adhesion" class="btn btn--red vit-btn">Devenir partenaire</a><a href="#/compte" class="btn vit-btn vit-btn--ligne">Déjà client ? Se connecter</a></div>`;
    app.innerHTML = `
      <div class="vitrine">
        <section class="vit-hero">
          <div class="vit-hero__fond" aria-hidden="true">${['cuisine', 'maison', 'menage', 'bazar', 'beaute', 'textile'].map(r => `<span style="background-image:url('images/rayons/${r}-telephone.jpg')"></span>`).join('')}</div>
          <div class="container vit-hero__texte">
            <p class="vit-sur">Espace professionnel · Importateur depuis 1980</p>
            <h1>Devenez partenaire<br>du <em>leader du discount</em></h1>
            <p class="vit-chapo">Bazars, discounters, supermarchés, centrales : remplissez vos rayons avec des milliers de références à prix imbattables, en colis, en palette ou en conteneur direct usine.</p>
            ${cta()}
          </div>
        </section>

        <section class="container vit-chiffres" aria-label="Jonas en chiffres">
          <div><strong>1980</strong><span>leader du discount depuis plus de 45 ans</span></div>
          <div><strong>6 000+</strong><span>références en catalogue</span></div>
          <div><strong>10</strong><span>univers, du ménage à l'épicerie</span></div>
          <div><strong>3</strong><span>façons d'acheter : colis, palette, conteneur</span></div>
        </section>

        <section class="container vit-section">
          <h2>Pourquoi travailler avec Jonas ?</h2>
          <div class="vit-atouts">
            <article><span aria-hidden="true">💶</span><h3>Des prix discount</h3><p>Prix au colis, remise à la palette, et import direct usine en conteneur (FOB) pour les gros volumes. Vos marges, notre priorité.</p></article>
            <article><span aria-hidden="true">🏭</span><h3>Du stock, tout de suite</h3><p>Entrepôt à Meaux, stock mis à jour chaque soir. Vous voyez ce qui est disponible avant de commander.</p></article>
            <article><span aria-hidden="true">🚢</span><h3>Des nouveautés en continu</h3><p>Des arrivages réguliers, affichés avec leur date : réservez les produits avant qu'ils n'arrivent.</p></article>
            <article><span aria-hidden="true">🤝</span><h3>Un commercial dédié</h3><p>Un interlocuteur qui connaît votre magasin, joignable sur WhatsApp pour vos commandes spéciales.</p></article>
            <article><span aria-hidden="true">📊</span><h3>Des outils pour piloter</h3><p>Réassort Express, statistiques, produits permanents, alertes de retour en stock, connexion de votre caisse.</p></article>
            <article><span aria-hidden="true">📲</span><h3>Commande en ligne 24h/24</h3><p>Sur ordinateur ou téléphone, avec photos HD, fiches produits, exports Excel et PDF de vos paniers.</p></article>
          </div>
        </section>

        <section class="container vit-section">
          <h2>Tout pour remplir vos rayons</h2>
          <div class="vit-univers">${UNIVERS_VITRINE.map(([id, nom]) => `<a href="#/adhesion" class="vit-univers__carte" style="background-image:url('images/rayons/${id}-telephone.jpg')"><strong>${nom}</strong></a>`).join('')}</div>
        </section>

        ${blocShowroom()}

        <section class="container vit-section">
          <h2>Ouvrir votre compte, c'est simple</h2>
          <ol class="vit-etapes">
            <li><b>1</b><h3>Faites votre demande</h3><p>Deux minutes pour présenter votre société et votre activité.</p></li>
            <li><b>2</b><h3>Votre commercial vous appelle</h3><p>Il étudie vos besoins et ouvre votre accès avec vos conditions.</p></li>
            <li><b>3</b><h3>Commandez en ligne</h3><p>Vos prix, le stock du jour et les arrivages, sur ordinateur ou téléphone.</p></li>
          </ol>
        </section>

        <section class="vit-final">
          <div class="container">
            <h2>Prêt à booster vos ventes ?</h2>
            <p>Rejoignez les commerçants qui font confiance à Jonas International.</p>
            ${cta('vit-cta--centre')}
          </div>
        </section>
      </div>`;
  }

  function pageAdhesion() {
    const champ = (id, label, type = 'text', attrs = '') => `<label class="adh-champ"><span>${label}</span><input id="adh-${id}" name="${id}" type="${type}" ${attrs}></label>`;
    app.innerHTML = `
      <div class="container">
        <div class="cli-login adh">
          <p class="vit-sur vit-sur--rouge">Devenir partenaire</p>
          <h1>Rejoignez le leader du discount</h1>
          <p>Vous êtes commerçant, centrale ou grossiste ? Remplissez ce formulaire : votre commercial Jonas vous recontacte pour ouvrir votre accès.</p>
          <form id="adh-form" class="adh__form" novalidate>
            ${champ('societe', 'Société *', 'text', 'required maxlength="120" autocomplete="organization"')}
            ${champ('siret', 'SIRET', 'text', 'maxlength="20" inputmode="numeric"')}
            ${champ('contact', 'Nom et prénom *', 'text', 'required maxlength="120" autocomplete="name"')}
            ${champ('email', 'E-mail professionnel *', 'email', 'required maxlength="160" autocomplete="email"')}
            ${champ('telephone', 'Téléphone', 'tel', 'maxlength="30" autocomplete="tel"')}
            <div class="adh__duo">${champ('code_postal', 'Code postal', 'text', 'maxlength="12" autocomplete="postal-code"')}${champ('ville', 'Ville', 'text', 'maxlength="80" autocomplete="address-level2"')}</div>
            <label class="adh-champ"><span>Activité</span><select id="adh-activite" name="activite">
              <option value="">—</option>${['Bazar / discount', 'Supermarché / alimentaire', 'Quincaillerie / bricolage', 'Centrale d\'achat', 'Grossiste', 'Export', 'Autre'].map(x => `<option>${x}</option>`).join('')}
            </select></label>
            ${champ('nb_magasins', 'Nombre de magasins', 'number', 'min="0" max="10000" inputmode="numeric"')}
            <label class="adh-champ"><span>Message</span><textarea id="adh-message" name="message" rows="3" maxlength="2000" placeholder="Vos besoins, vos rayons…"></textarea></label>
            <label class="adh-piege" aria-hidden="true">Ne pas remplir <input name="piege" tabindex="-1" autocomplete="off"></label>
            <button type="submit" class="btn btn--red btn--block">Envoyer ma demande</button>
            <p class="cli-login__aide">Vos informations servent uniquement à étudier votre demande.</p>
          </form>
          <a href="#/compte" class="adh__retour">← J'ai déjà un compte : me connecter</a>
        </div>
      </div>`;
    $('#adh-form').addEventListener('submit', async e => {
      e.preventDefault();
      const f = new FormData(e.target), v = k => (f.get(k) || '').toString().trim();
      if (v('societe').length < 2 || v('contact').length < 2 || !/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(v('email'))) return toast('Merci de remplir la société, votre nom et un e-mail valide');
      const bouton = e.target.querySelector('button[type=submit]'); bouton.disabled = true;
      try {
        const r = await fetch(CONFIG.supabase.url + '/rest/v1/rpc/demande_adhesion', { method: 'POST',
          headers: { apikey: CONFIG.supabase.cle, 'Content-Type': 'application/json' },
          body: JSON.stringify({ p_societe: v('societe'), p_contact: v('contact'), p_email: v('email'), p_telephone: v('telephone') || null, p_siret: v('siret') || null,
            p_code_postal: v('code_postal') || null, p_ville: v('ville') || null, p_activite: v('activite') || null,
            p_nb_magasins: v('nb_magasins') === '' ? null : +v('nb_magasins'), p_message: v('message') || null, p_piege: v('piege') || null }) });
        const j = r.ok ? await r.json() : { ok: false, erreur: 'Service indisponible, réessayez plus tard.' };
        if (!j.ok) throw new Error(j.erreur);
        e.target.outerHTML = `<p class="cli-login__ok">✅ Merci ! Votre demande est bien reçue. Un commercial Jonas vous recontacte rapidement à <strong>${esc(v('email'))}</strong>.</p>`;
      } catch (err) { bouton.disabled = false; toast(err.message || 'Envoi impossible'); }
    });
  }

  function pageConnexionClient() {
    const msg = {
      inconnu: `<p class="cli-login__alerte">Vous êtes connecté avec <strong>${esc(compte.email || '')}</strong>, mais cette adresse n'est reliée à aucun compte client Jonas. Demandez à votre commercial de l'enregistrer, puis reconnectez-vous.</p>`,
      bloque: '<p class="cli-login__alerte">Votre compte est suspendu. Contactez votre commercial Jonas.</p>'
    }[compte.etat] || '';
    // Entrée du site : visuel à gauche, carte de connexion à droite (empilés sur téléphone)
    app.innerHTML = `
      <div class="cnx-page">
        <div class="cnx">
          <div class="cnx__visuel">
            <img src="images/selections/nouveautes.jpg" alt="" loading="eager">
            <div class="cnx__voile"></div>
            <div class="cnx__accroche">
              <span class="cnx__marque">JONAS <small>INTERNATIONAL</small></span>
              <h2>Commandez <br>plus vite.</h2>
              <p>Votre catalogue, vos prix et le stock en direct, au même endroit.</p>
              <div class="cnx__points"><i class="is-on"></i><i></i><i></i></div>
            </div>
          </div>
          <div class="cnx__carte cli-login">
            <img class="cnx__logo" src="images/logo/logo-jonas-noir.png" alt="JONAS International">
            <h1>Bon retour</h1>
            <p class="cnx__sous">Connectez-vous à votre espace professionnel</p>
            ${msg}
            ${compte.etat === 'anonyme' ? `
            ${estNatif() ? '' : `<button type="button" class="cnx__social" id="cli-google"><svg viewBox="0 0 48 48" width="18" height="18" aria-hidden="true"><path fill="#FFC107" d="M43.6 20.5H42V20H24v8h11.3C33.7 32.7 29.2 36 24 36c-6.6 0-12-5.4-12-12s5.4-12 12-12c3.1 0 5.8 1.2 7.9 3.1l5.7-5.7C34 6.1 29.3 4 24 4 12.9 4 4 12.9 4 24s8.9 20 20 20 20-8.9 20-20c0-1.3-.1-2.4-.4-3.5z"/><path fill="#FF3D00" d="M6.3 14.7l6.6 4.8C14.7 15.1 19 12 24 12c3.1 0 5.8 1.2 7.9 3.1l5.7-5.7C34 6.1 29.3 4 24 4 16.3 4 9.7 8.3 6.3 14.7z"/><path fill="#4CAF50" d="M24 44c5.2 0 9.9-2 13.4-5.2l-6.2-5.2C29.2 35.1 26.7 36 24 36c-5.2 0-9.6-3.3-11.3-7.9l-6.5 5C9.5 39.6 16.2 44 24 44z"/><path fill="#1976D2" d="M43.6 20.5H42V20H24v8h11.3c-.8 2.2-2.2 4.2-4.1 5.6l6.2 5.2C37 39.2 44 34 44 24c0-1.3-.1-2.4-.4-3.5z"/></svg>Continuer avec Google</button>
            <div class="cnx__ou"><span>ou avec votre identifiant</span></div>`}
            <form id="cli-email" class="cli-login__form cnx__form">
              <label for="cli-email-adr" class="sr-only">E-mail, n° client ou identifiant</label>
              <div class="cnx__champ"><svg viewBox="0 0 24 24" width="18" height="18" aria-hidden="true"><path fill="none" stroke="currentColor" stroke-width="1.8" d="M3 6.5h18v11H3z M3.5 7l8.5 6.5L20.5 7"/></svg>
                <input id="cli-email-adr" type="text" required autocomplete="username" autocapitalize="none" spellcheck="false" placeholder="E-mail, n° client ou identifiant"></div>
              <button type="submit" class="cnx__btn">Recevoir mon code de connexion <span aria-hidden="true">→</span></button>
            </form>
            <p class="cli-login__aide cnx__aide">🔒 Pas de mot de passe : un code à 6 chiffres est envoyé à l'adresse enregistrée chez Jonas.</p>`
            : '<button type="button" class="cnx__social" id="cli-deconnexion">Se déconnecter</button>'}
            <p class="cnx__pied">Pas encore client ? <a href="#/adhesion">Ouvrir un compte pro</a></p>
          </div>
        </div>
        <div class="cnx__pour">
          <span class="cnx__pour-titre">Idéal pour</span>
          <span>🛒 Réassort colis</span><span>🚚 Truck Pal</span><span>📦 Palette Import</span><span>🏭 Direct Usine</span>
        </div>
      </div>`;
    $('#cli-deconnexion')?.addEventListener('click', deconnexionClient);
    $('#cli-google')?.addEventListener('click', async () => {
      try { const { error } = await connexionClient('google'); if (error) throw error; } catch (e) { toast('Connexion impossible : ' + e.message); }
    });
    $('#cli-email')?.addEventListener('submit', async e => {
      e.preventDefault();
      const saisie = $('#cli-email-adr').value.trim();
      const bouton = e.target.querySelector('button'); bouton.disabled = true;
      try {
        let adresse = saisie;
        if (/@/.test(saisie)) {
          const { error } = await connexionClient('email', saisie);
          if (error) throw error;
        } else {
          // N° client ou identifiant : le serveur retrouve l'e-mail du compte et y envoie le lien (adresse masquée)
          const r = await fetch(CONFIG.supabase.url + '/functions/v1/lien-connexion', { method: 'POST',
            headers: { 'Content-Type': 'application/json', apikey: CONFIG.supabase.cle },
            body: JSON.stringify({ login: saisie, retour: location.origin + location.pathname + '?connexion=1' }) });
          const j = await r.json().catch(() => ({}));
          if (j.erreur) throw new Error(j.erreur);
          if (j.bloque) throw new Error('compte suspendu, contactez votre commercial Jonas');
          if (!j.trouve) { bouton.disabled = false; toast('N° client ou identifiant inconnu, ou sans e-mail enregistré : contactez votre commercial Jonas'); return; }
          adresse = j.masque;
        }
        e.target.outerHTML = `<p class="cli-login__ok">✉️ Lien envoyé à <strong>${esc(adresse)}</strong>. Ouvrez l'e-mail et cliquez sur le lien pour vous connecter.</p>
          <form id="cli-code" class="cli-login__form cli-login__code">
            <label for="cli-code-val">Ou saisissez le code à 6 chiffres reçu dans l'e-mail</label>
            <input id="cli-code-val" inputmode="numeric" autocomplete="one-time-code" maxlength="8" placeholder="123456" required>
            <button type="submit" class="btn btn--black">Valider le code</button>
          </form>`;
        $('#cli-code').addEventListener('submit', async ev => {
          ev.preventDefault();
          const code = $('#cli-code-val').value.replace(/\D/g, ''); const b2 = ev.target.querySelector('button'); b2.disabled = true;
          try {
            const sb = await supabaseAdmin();
            if (/@/.test(saisie)) {
              const { error } = await sb.auth.verifyOtp({ email: saisie.toLowerCase(), token: code, type: 'email' });
              if (error) throw new Error('code incorrect ou expiré');
            } else {
              const r = await fetch(CONFIG.supabase.url + '/functions/v1/lien-connexion', { method: 'POST',
                headers: { 'Content-Type': 'application/json', apikey: CONFIG.supabase.cle }, body: JSON.stringify({ login: saisie, code }) });
              const j = await r.json().catch(() => ({}));
              if (!j.ok) throw new Error((j.erreur || 'code incorrect').replace(/^./, c => c.toLowerCase()));
              await sb.auth.setSession({ access_token: j.access_token, refresh_token: j.refresh_token });
            }
            location.hash = '#/'; location.reload();
          } catch (er) { b2.disabled = false; toast('Connexion impossible : ' + er.message); }
        });
      } catch (err) { bouton.disabled = false; toast('Envoi impossible : ' + err.message); }
    });
  }

  function pageTexte(titre) {
    app.innerHTML = `<div class="container"><div class="page-head"><h1>${esc(titre)}</h1></div>
      <div class="prose"><p>Jonas France — 189 rue d'Aubervilliers, 75018 Paris.</p><p>[CONTENU À COMPLÉTER]</p></div></div>`;
  }

  function pageIntrouvable() {
    app.innerHTML = `<div class="container"><div class="empty"><strong>Page introuvable</strong><a href="#/" class="btn btn--red" style="margin-top:12px">Retour à l'accueil</a></div></div>`;
  }

  /* =========================================================
     Routage par ancre (#/…)
     ========================================================= */
  /* =========================================================
     COLLECTIONS EN PRÉ-ENGAGEMENT
     Le client réserve des colis avant l'import (sans paiement) ; livraison à l'arrivée.
     Supabase : site_preengagements, site_engagements, preengagements_client(), engager_preengagement().
     ========================================================= */
  const preeng = { liste: null, chargement: false, saisie: {}, comm: {} };
  const COULEURS_PREENG = { rouge: 'Rouge Jonas', noir: 'Noir', jaune: 'Jaune', vert: 'Vert sapin', bleu: 'Bleu nuit', rose: 'Rose' };
  const joursRestants = d => Math.ceil((new Date(d + 'T23:59:59') - Date.now()) / 864e5);
  const fmtDateLongue = d => d ? new Date(d + 'T12:00:00').toLocaleDateString('fr-FR', { day: 'numeric', month: 'long' }) : '';

  /** Collections de démonstration (aperçu) : construites avec les produits du catalogue. */
  function preengDemo() {
    const pris = new Set();
    const choisir = (filtre, n) => data.produits.filter(p => !pris.has(p.ref) && p.photo !== false && p.prixUnitaire != null && p.piecesColis && filtre(p)).slice(0, n)
      .map(p => (pris.add(p.ref), p));
    const ligne = (p, i) => ({ ref: p.ref, designation: p.designation, piecesColis: p.piecesColis, pvc: p.pvc ?? null,
      prix: Math.round((p._prixBase ?? p.prixUnitaire) * (i % 3 === 0 ? 85 : 92)) / 100, min: i % 4 === 0 ? 2 : 1 });
    const d = n => { const x = new Date(); x.setDate(x.getDate() + n); return x.toISOString().slice(0, 10); };
    const sauve = JSON.parse(localStorage.getItem('jonas-preeng-demo') || '{}');
    const coll = [
      { id: 'demo-printemps', titre: 'Printemps au jardin', accroche: 'Réservez maintenant, livré en mars à prix import', couleur: 'vert', date_limite: d(12), livraison: 'Mars 2027', progression: 64, nb_clients: 23,
        lignes: choisir(p => /jardin|maison/i.test(p.categorie || p.rayon || ''), 8).map(ligne) },
      { id: 'demo-ramadan', titre: 'Spécial Ramadan', accroche: 'Les incontournables de la saison, à prix conteneur', couleur: 'rouge', date_limite: d(5), livraison: 'Février 2027', progression: 82, nb_clients: 41,
        lignes: choisir(p => /cuisine|épicerie|epicerie/i.test(p.categorie || p.rayon || ''), 8).map(ligne) },
      { id: 'demo-rentree', titre: 'Ménage XXL', accroche: 'Volumes conteneur, prix sans intermédiaire', couleur: 'noir', date_limite: d(26), livraison: 'Avril 2027', progression: 31, nb_clients: 9,
        lignes: choisir(() => true, 8).map(ligne) }
    ].filter(c => c.lignes.length);
    coll.forEach(c => { c.description = 'Engagez-vous sur les quantités : nous passons commande à l\'usine pour vous. Aucun paiement aujourd\'hui, la marchandise est facturée à la livraison.'; c.engagement = sauve[c.id] || null; });
    return coll;
  }
  async function chargerPreeng(force) {
    if (preeng.chargement || (preeng.liste && !force)) return;
    if (!data.produits?.length) return; // catalogue pas encore chargé : on réessaiera au prochain affichage
    preeng.chargement = true;
    await null; // jamais pendant le rendu de la page appelante
    try {
      preeng.liste = (apercuClient() || !compte.jeton) ? (compte.jeton ? [] : preengDemo()) : (await rpcConnecte('preengagements_client')) || [];
      if (apercuClient()) preeng.liste = preengDemo();
    } finally { preeng.chargement = false; }
    const h = location.hash;
    if (h === '#/' || h === '' || h === '#' || h.startsWith('#/preengagement')) router();
  }
  const photoRef = ref => { const p = produitsParRef.get(ref); return p ? photoPrincipale(p) : ''; };
  const totauxPreeng = (c, saisie) => c.lignes.reduce((t, l) => { const q = +saisie[l.ref] || 0; t.colis += q; t.ht += q * (l.piecesColis || 1) * (l.prix || 0); return t; }, { colis: 0, ht: 0 });

  /** Économie de la collection vs prix colis habituel, prix d'appel et nombre de clients engagés. */
  function argumentsPreeng(c) {
    let max = 0, mini = null;
    c.lignes.forEach(l => { const p = produitsParRef.get(l.ref); const b = p?._prixBase ?? p?.prixUnitaire;
      if (l.prix != null) { mini = mini == null ? l.prix : Math.min(mini, l.prix); if (b > l.prix) max = Math.max(max, Math.round((1 - l.prix / b) * 100)); } });
    return { max, mini };
  }
  /** La belle cartouche d'une collection : ticket perforé, sticker d'économie, photos en éventail. */
  function cartouchePreeng(c) {
    const j = joursRestants(c.date_limite), e = c.engagement, { max, mini } = argumentsPreeng(c);
    const photos = c.lignes.map(l => photoRef(l.ref)).filter(Boolean).slice(0, 3);
    return `
      <a href="#/preengagement/${encodeURIComponent(c.id)}" class="cartouche cartouche--${esc(c.couleur || 'rouge')} ${e ? 'is-engage' : ''}">
        ${max >= 5 ? `<span class="cartouche__sticker"><small>jusqu'à</small>−${max}%<small>vs colis</small></span>` : ''}
        <div class="cartouche__haut">
          <span class="cartouche__kicker">Pré-engagement</span>
          <span class="cartouche__jours ${j <= 7 ? 'is-urgent' : ''}">${j <= 0 ? '⏳ Dernier jour' : `⏳ J-${j}`}</span>
        </div>
        <h3 class="cartouche__titre">${esc(c.titre)}</h3>
        ${c.accroche ? `<p class="cartouche__accroche">${esc(c.accroche)}</p>` : ''}
        <div class="cartouche__photos ${c.image ? '' : 'cartouche__photos--eventail'}">${c.image ? `<span class="cartouche__img"><img src="${esc(c.image)}" alt="" loading="lazy"></span>` : photos.map(s => `<span><img src="${esc(s)}" alt="" loading="lazy"></span>`).join('')}</div>
        ${mini != null ? `<p class="cartouche__prix">À partir de <strong>${fmtEuro.format(mini)}</strong><small>/pce HT · prix conteneur</small></p>` : ''}
        <div class="cartouche__perfo" aria-hidden="true"></div>
        <dl class="cartouche__infos">
          <div><dt>Clôture</dt><dd>${esc(fmtDateLongue(c.date_limite))}</dd></div>
          <div><dt>Livraison</dt><dd>${esc(c.livraison || 'À confirmer')}</dd></div>
          <div><dt>Produits</dt><dd>${c.lignes.length}</dd></div>
        </dl>
        ${c.progression != null ? `<div class="cartouche__jauge" title="Objectif de la collection"><span style="width:${Math.max(4, c.progression)}%"></span><em>${c.nb_clients ? `🔥 ${c.nb_clients} client${c.nb_clients > 1 ? 's' : ''} engagé${c.nb_clients > 1 ? 's' : ''} · ` : ''}${c.progression} % de l'objectif</em></div>` : c.nb_clients ? `<p class="cartouche__social">🔥 ${c.nb_clients} client${c.nb_clients > 1 ? 's' : ''} déjà engagé${c.nb_clients > 1 ? 's' : ''}</p>` : ''}
        <span class="cartouche__cta">${e ? `✓ Engagé · ${fmtNb(e.total_colis)} colis · modifier` : 'Je réserve mes colis'} ${ICONES.fleche}</span>
      </a>`;
  }
  /** Section de l'accueil. */
  function sectionPreeng(titre = 'Collections en pré-engagement') {
    if (prixMasques() && !apercuClient()) return '';
    if (!preeng.liste) { chargerPreeng(); return ''; }
    if (!preeng.liste.length) return '';
    return `
      <section class="section preeng-home">
        <div class="section__row">
          <h2 class="section__title">${esc(titre)}</h2>
          <a href="#/preengagement" class="rangee__voir">Tout voir ${ICONES.fleche}</a>
        </div>
        <p class="preeng-home__chapo">Réservez avant l'import, au prix conteneur. Aucun paiement aujourd'hui : facturé à la livraison.</p>
        <div class="cartouches">${preeng.liste.slice(0, 3).map(cartouchePreeng).join('')}</div>
      </section>`;
  }
  /** Page liste (#/preengagement) ou détail (#/preengagement/<id>). */
  function pagePreeng(id) {
    if (!preeng.liste) { app.innerHTML = '<div class="container"><div class="empty"><strong>Chargement des collections…</strong></div></div>'; chargerPreeng(); return; }
    if (!id) {
      app.innerHTML = `<div class="container">
        ${bandeauSimple('Réservez avant l\'import', 'Pré-engagement')}
        <div class="preeng-etapes">
          <div><b>1</b><span><strong>Choisissez</strong>les quantités, en colis, avant la date de clôture</span></div>
          <div><b>2</b><span><strong>Nous commandons</strong>à l'usine pour vous, au prix conteneur</span></div>
          <div><b>3</b><span><strong>Vous êtes livré</strong>à l'arrivée ; facturation à la livraison</span></div>
        </div>
        ${preeng.liste.length ? `<div class="cartouches cartouches--page">${preeng.liste.map(cartouchePreeng).join('')}</div>`
          : '<div class="empty"><strong>Aucune collection ouverte pour le moment</strong>Votre commercial vous préviendra dès la prochaine.</div>'}
      </div>`;
      return;
    }
    const c = preeng.liste.find(x => String(x.id) === id);
    if (!c) { app.innerHTML = '<div class="container"><div class="empty"><strong>Collection close ou introuvable</strong><a href="#/preengagement">Voir les collections ouvertes</a></div></div>'; return; }
    const s = preeng.saisie[c.id] || (preeng.saisie[c.id] = Object.fromEntries((c.engagement?.lignes || []).map(l => [l.ref, l.colis])));
    const j = joursRestants(c.date_limite), t = totauxPreeng(c, s);
    app.innerHTML = `<div class="container preeng-page">
      <a href="#/preengagement" class="preeng-retour">← Toutes les collections</a>
      <header class="preeng-hero cartouche--${esc(c.couleur || 'rouge')}">
        <div class="preeng-hero__txt">
          <span class="cartouche__kicker">Pré-engagement · ${j <= 0 ? 'dernier jour' : `clôture dans ${j} jour${j > 1 ? 's' : ''}`}</span>
          <h1>${esc(c.titre)}</h1>
          ${c.accroche ? `<p class="preeng-hero__accroche">${esc(c.accroche)}</p>` : ''}
          ${c.description ? `<p class="preeng-hero__desc">${esc(c.description)}</p>` : ''}
          <dl class="cartouche__infos"><div><dt>Clôture</dt><dd>${esc(fmtDateLongue(c.date_limite))}</dd></div><div><dt>Livraison</dt><dd>${esc(c.livraison || 'À confirmer')}</dd></div><div><dt>Paiement</dt><dd>À la livraison</dd></div></dl>
        </div>
        <div class="cartouche__photos preeng-hero__photos">${c.lignes.map(l => photoRef(l.ref)).filter(Boolean).slice(0, 4).map(x => `<span><img src="${esc(x)}" alt=""></span>`).join('')}</div>
      </header>
      ${c.engagement ? `<p class="preeng-deja">✓ Vous êtes engagé sur <strong>${fmtNb(c.engagement.total_colis)} colis</strong> (${prix(c.engagement.total_ht)} HT). Vous pouvez modifier jusqu'au ${esc(fmtDateLongue(c.date_limite))}.</p>` : ''}
      <div class="preeng-lignes">${c.lignes.map(l => {
        const q = +s[l.ref] || 0, p = produitsParRef.get(l.ref);
        return `<article class="preeng-ligne ${q ? 'is-pris' : ''}">
          <a href="#/produit/${encodeURIComponent(l.ref)}" class="preeng-ligne__photo"><img src="${esc(photoRef(l.ref))}" alt="" loading="lazy"></a>
          <div class="preeng-ligne__txt"><strong>${esc(p?.designation || l.designation || l.ref)}</strong>
            <small>Réf. ${esc(l.ref)} · colis de ${pieces(l.piecesColis || p?.piecesColis || 1)} pcs${l.min > 1 ? ` · min. ${l.min} colis` : ''}${l.pvc ? ` · PVC ${prix(l.pvc)}` : ''}</small></div>
          <div class="preeng-ligne__prix">${l.prix != null ? `${prixPce(l.prix)}` : 'Prix sur demande'}</div>
          <div class="preeng-ligne__qte">
            <button type="button" data-pe="moins" data-ref="${esc(l.ref)}" ${q ? '' : 'disabled'} aria-label="Moins">−</button>
            <input type="number" min="0" inputmode="numeric" data-pe-qte="${esc(l.ref)}" value="${q || ''}" placeholder="0" aria-label="Colis">
            <button type="button" data-pe="plus" data-ref="${esc(l.ref)}" aria-label="Plus">+</button>
            <small>colis</small>
          </div>
          <div class="preeng-ligne__total">${q ? prix(q * (l.piecesColis || 1) * (l.prix || 0)) : ''}</div>
        </article>`; }).join('')}</div>
      <label class="bo-field preeng-comm">Un mot pour votre commercial <small>(facultatif)</small><textarea rows="2" id="pe-comm" placeholder="ex. livraison groupée avec ma prochaine commande">${esc(preeng.comm[c.id] ?? c.engagement?.commentaire ?? '')}</textarea></label>
      <div class="preeng-barre">
        <div><strong id="pe-total-colis">${fmtNb(t.colis)} colis</strong><span id="pe-total-ht">${prix(t.ht)} HT</span></div>
        <button type="button" class="btn btn--red" data-pe="valider" data-id="${esc(c.id)}">${c.engagement ? 'Mettre à jour' : 'Je m\'engage'}</button>
      </div>
    </div>`;
  }
  function majLignePreeng(c, ref) {
    const s = preeng.saisie[c.id], l = c.lignes.find(x => x.ref === ref);
    let q = Math.max(0, Math.round(+s[ref] || 0));
    if (q && q < (l.min || 1)) q = l.min; s[ref] = q;
    pagePreeng(String(c.id));
  }
  async function validerPreeng(id) {
    const c = preeng.liste.find(x => String(x.id) === id); if (!c) return;
    const s = preeng.saisie[c.id] || {}, comm = $('#pe-comm')?.value || '';
    const lignes = c.lignes.map(l => ({ ref: l.ref, colis: +s[l.ref] || 0 })).filter(l => l.colis > 0);
    if (!lignes.length && !c.engagement) return toast('Indiquez au moins un colis');
    const t = totauxPreeng(c, s);
    if (apercuClient() || !compte.jeton) {
      const sauve = JSON.parse(localStorage.getItem('jonas-preeng-demo') || '{}');
      if (lignes.length) sauve[c.id] = { lignes, total_colis: t.colis, total_ht: Math.round(t.ht * 100) / 100, commentaire: comm }; else delete sauve[c.id];
      localStorage.setItem('jonas-preeng-demo', JSON.stringify(sauve));
      c.engagement = sauve[c.id] || null;
    } else {
      const r = await fetch(CONFIG.supabase.url + '/rest/v1/rpc/engager_preengagement', { method: 'POST', cache: 'no-store',
        headers: { apikey: CONFIG.supabase.cle, Authorization: 'Bearer ' + compte.jeton, 'Content-Type': 'application/json' },
        body: JSON.stringify({ p_id: c.id, p_lignes: lignes, p_commentaire: comm }) });
      const d = await r.json().catch(() => ({}));
      if (!r.ok) return toast(d.message || 'Engagement non enregistré');
      c.engagement = lignes.length ? { lignes, total_colis: t.colis, total_ht: t.ht, commentaire: comm } : null;
    }
    toast(lignes.length ? `Engagement enregistré : ${fmtNb(t.colis)} colis · ${prix(t.ht)} HT` : 'Engagement retiré');
    pagePreeng(String(c.id)); window.scrollTo(0, 0);
  }
  document.addEventListener('click', e => {
    const b = e.target.closest('[data-pe]'); if (!b) return;
    const id = decodeURIComponent(location.hash.split('/')[2] || ''); const c = preeng.liste?.find(x => String(x.id) === id);
    if (b.dataset.pe === 'valider') return validerPreeng(b.dataset.id);
    if (!c) return;
    const s = preeng.saisie[c.id], l = c.lignes.find(x => x.ref === b.dataset.ref), q = +s[b.dataset.ref] || 0;
    s[b.dataset.ref] = b.dataset.pe === 'plus' ? (q ? q + 1 : (l.min || 1)) : (q - 1 < (l.min || 1) ? 0 : q - 1);
    preeng.comm[c.id] = $('#pe-comm')?.value; majLignePreeng(c, b.dataset.ref);
  });
  document.addEventListener('change', e => {
    const i = e.target.closest('[data-pe-qte]'); if (!i) return;
    const id = decodeURIComponent(location.hash.split('/')[2] || ''); const c = preeng.liste?.find(x => String(x.id) === id); if (!c) return;
    preeng.saisie[c.id][i.dataset.peQte] = +i.value || 0; preeng.comm[c.id] = $('#pe-comm')?.value; majLignePreeng(c, i.dataset.peQte);
  });

  /* ---------- Admin : collections en pré-engagement ---------- */
  const preengVide = () => ({ titre: '', accroche: '', description: '', image: '', couleur: 'rouge', date_limite: '', livraison: '', objectif_colis: null, groupes: [], lignes: [], statut: 'brouillon' });
  async function chargerPreengAdmin() {
    admin.preengCharge = true;
    if (!admin.session) { admin.preengs = []; admin.engagements = []; return rendreAdmin(); }
    const sb = await supabaseAdmin();
    const [{ data: c }, { data: e }] = await Promise.all([
      sb.from('site_preengagements').select('*').order('date_limite', { ascending: false }).limit(100),
      sb.from('site_engagements').select('*').order('maj_le', { ascending: false }).limit(2000)]);
    admin.preengs = c || []; admin.engagements = e || []; rendreAdmin();
  }
  function vuePreengAdmin() {
    const c = bo.preeng || (bo.preeng = preengVide());
    const eng = c.id ? (admin.engagements || []).filter(e => e.collection_id === c.id) : [];
    const parRef = {}; eng.forEach(e => (e.lignes || []).forEach(l => { const x = (parRef[l.ref] = parRef[l.ref] || { colis: 0, ht: 0, clients: 0 }); x.colis += l.colis; x.ht += +l.montant || 0; x.clients++; }));
    const tot = eng.reduce((t, e) => ({ colis: t.colis + e.total_colis, ht: t.ht + +e.total_ht }), { colis: 0, ht: 0 });
    return `<div class="fob-admin">
      <div class="panel">
        <h2 class="bo-h2">${c.id ? 'Collection' : 'Nouvelle collection'} en pré-engagement ${c.id ? `<small class="tag">${{ brouillon: 'Brouillon', ouvert: 'Ouverte', clos: 'Close' }[c.statut]}</small>` : ''}</h2>
        <p class="bo-hint">Les clients réservent des colis avant l'import, sans payer. Ils voient la collection en cartouche sur l'accueil tant qu'elle est <strong>ouverte</strong> et avant la date de clôture. Prix : le prix spécial saisi ici, sinon le prix colis de leur groupe.</p>
        <div class="bo-grid2">
          <label class="bo-field bo-field--large">Titre<input type="text" data-boc="pe" data-arg="titre" value="${esc(c.titre)}" placeholder="ex. Printemps au jardin"></label>
          <label class="bo-field bo-field--large">Accroche <small>(sous le titre de la cartouche)</small><input type="text" data-boc="pe" data-arg="accroche" value="${esc(c.accroche || '')}" placeholder="ex. Réservez maintenant, livré en mars à prix import"></label>
          <label class="bo-field bo-field--large">Description<textarea rows="2" data-boc="pe" data-arg="description">${esc(c.description || '')}</textarea></label>
          <label class="bo-field">Date de clôture<input type="date" data-boc="pe" data-arg="date_limite" value="${esc(c.date_limite || '')}"></label>
          <label class="bo-field">Livraison prévue<input type="text" data-boc="pe" data-arg="livraison" value="${esc(c.livraison || '')}" placeholder="ex. Mars 2027"></label>
          <label class="bo-field">Objectif (colis) <small>(jauge sur la cartouche)</small><input type="number" min="0" data-boc="pe" data-arg="objectif_colis" value="${c.objectif_colis ?? ''}"></label>
          <label class="bo-field">Couleur<select data-boc="pe" data-arg="couleur">${Object.entries(COULEURS_PREENG).map(([k, v]) => `<option value="${k}" ${c.couleur === k ? 'selected' : ''}>${v}</option>`).join('')}</select></label>
          <label class="bo-field">État<select data-boc="pe" data-arg="statut">${[['brouillon', 'Brouillon (invisible)'], ['ouvert', 'Ouverte aux clients'], ['clos', 'Close']].map(([k, v]) => `<option value="${k}" ${c.statut === k ? 'selected' : ''}>${v}</option>`).join('')}</select></label>
          <label class="bo-field bo-field--large">Image de la cartouche <small>(lien, facultatif : sinon les photos des produits)</small><input type="url" data-boc="pe" data-arg="image" value="${esc(c.image || '')}"></label>
        </div>
        <p class="bo-h3">Groupes de clients <small>(aucun coché = tous)</small></p>
        <div class="bo-cats">${pres.categoriesClients.map(g => `<label class="bo-check"><input type="checkbox" data-boc="pe-grp" value="${esc(g)}" ${c.groupes.includes(g) ? 'checked' : ''}> ${esc(g)}</label>`).join('')}</div>
        <p class="bo-h3">Produits · ${c.lignes.length}</p>
        <div class="offre-admin__lignes">${c.lignes.map((l, i) => { const p = produitsParRef.get(l.ref); const r = parRef[l.ref]; return `
          <div class="offre-admin__ligne"><img src="${esc(photoRef(l.ref))}" alt=""><span><strong>${esc(p?.designation || l.ref)}</strong><small>Réf. ${esc(l.ref)}${p?.prixUnitaire != null ? ` · prix colis ${prixPce(p.prixUnitaire)}` : ''}${r ? ` · <b>${fmtNb(r.colis)} colis engagés</b>` : ''}</small></span>
            <label>Prix pce HT<input type="number" step="0.01" min="0" data-boc="pe-prix" data-arg="${i}" value="${l.prix ?? ''}" placeholder="groupe"></label>
            <label>Min. colis<input type="number" min="1" data-boc="pe-min" data-arg="${i}" value="${l.min || 1}"></label>
            <button type="button" class="bo-link" data-bo="pe-retirer" data-arg="${i}">Retirer</button></div>`; }).join('')}</div>
        <div class="bo-inline"><input type="text" id="pe-ajout" placeholder="Références ou EAN (séparés par des espaces)" autocomplete="off"><button type="button" class="btn btn--sm btn--outline" data-bo="pe-ajouter">+ Ajouter</button></div>
        <div class="panel__row">
          <button type="button" class="btn btn--black" data-bo="pe-enregistrer">💾 Enregistrer</button>
          <button type="button" class="btn btn--outline" data-bo="pe-nouvelle">+ Nouvelle collection</button>
          ${c.id ? `<button type="button" class="btn btn--outline" data-bo="pe-export">⬇ Exporter les engagements</button>` : ''}
        </div>
        ${c.id ? `<p class="bo-h3">Engagements · ${eng.length} client${eng.length > 1 ? 's' : ''} · ${fmtNb(tot.colis)} colis · ${prix(tot.ht)} HT${c.objectif_colis ? ` · ${Math.round(100 * tot.colis / c.objectif_colis)} % de l'objectif` : ''}</p>
          ${eng.length ? `<div class="table-wrap"><table class="table"><thead><tr><th>Client</th><th>Colis</th><th>Montant HT</th><th>Mis à jour</th><th>Mot</th></tr></thead><tbody>
            ${eng.map(e => `<tr><td><strong>${esc(e.societe || '')}</strong><br><small>${esc(e.num_client)}</small></td><td>${fmtNb(e.total_colis)}</td><td>${prix(+e.total_ht)}</td><td><small>${new Date(e.maj_le).toLocaleDateString('fr-FR')}</small></td><td><small>${esc(e.commentaire || '')}</small></td></tr>`).join('')}
          </tbody></table></div>` : '<p class="bo-hint">Aucun engagement pour l\'instant.</p>'}` : ''}
      </div>
      <div class="panel">
        <h2 class="bo-h2">Collections</h2>
        ${(admin.preengs || []).length ? `<div class="table-wrap"><table class="table"><thead><tr><th>Collection</th><th>Clôture</th><th>État</th><th>Engagés</th><th></th></tr></thead><tbody>
          ${admin.preengs.map(x => { const en = (admin.engagements || []).filter(e => e.collection_id === x.id); return `<tr><td><strong>${esc(x.titre)}</strong><br><small>${(x.lignes || []).length} produits</small></td>
            <td>${esc(fmtDateLongue(x.date_limite))}</td><td>${{ brouillon: 'Brouillon', ouvert: 'Ouverte', clos: 'Close' }[x.statut]}</td>
            <td><small>${en.length} clients · ${fmtNb(en.reduce((t, e) => t + e.total_colis, 0))} colis</small></td><td><button type="button" class="bo-link" data-bo="pe-ouvrir" data-arg="${esc(x.id)}">Ouvrir</button></td></tr>`; }).join('')}
        </tbody></table></div>` : `<p class="bo-hint">${admin.session ? 'Aucune collection pour l\'instant.' : 'Connectez-vous à l\'admin pour créer et suivre les collections.'}</p>`}
      </div>
    </div>`;
  }
  async function enregistrerPreeng() {
    const c = bo.preeng;
    if (!c.titre.trim()) throw new Error('Donnez un titre à la collection');
    if (!c.date_limite) throw new Error('Indiquez la date de clôture');
    if (!c.lignes.length) throw new Error('Ajoutez au moins un produit');
    if (!admin.session) throw new Error('Connectez-vous à l\'admin pour enregistrer');
    const sb = await supabaseAdmin();
    const ligne = { titre: c.titre.trim(), accroche: c.accroche || null, description: c.description || null, image: c.image || null, couleur: c.couleur, date_limite: c.date_limite,
      livraison: c.livraison || null, objectif_colis: +c.objectif_colis || null, groupes: c.groupes, lignes: c.lignes.map(l => ({ ref: l.ref, prix: l.prix ?? null, min: l.min || 1 })),
      statut: c.statut, maj_le: new Date().toISOString(), par: admin.email || null };
    const { data, error } = c.id ? await sb.from('site_preengagements').update(ligne).eq('id', c.id).select().single() : await sb.from('site_preengagements').insert(ligne).select().single();
    if (error) throw new Error(error.message);
    bo.preeng = { ...preengVide(), ...data }; preeng.liste = null;
    await chargerPreengAdmin();
  }
  async function exporterEngagements() {
    const c = bo.preeng; const eng = (admin.engagements || []).filter(e => e.collection_id === c.id);
    await chargerScript(URL_XLSX);
    const lignes = [['Code client', 'Société', 'Référence', 'Désignation', 'Colis', 'Pièces', 'Prix pièce HT', 'Montant HT', 'Mot du client']];
    eng.forEach(e => (e.lignes || []).forEach(l => lignes.push([e.num_client, e.societe || '', l.ref, l.designation || '', l.colis, l.pieces, l.pu, l.montant, e.commentaire || ''])));
    const wb = window.XLSX.utils.book_new(); window.XLSX.utils.book_append_sheet(wb, window.XLSX.utils.aoa_to_sheet(lignes), 'Engagements');
    window.XLSX.writeFile(wb, `Preengagement_${c.titre.replace(/[^\w-]+/g, '_').slice(0, 40)}_${new Date().toISOString().slice(0, 10)}.xlsx`);
  }

  /* =========================================================
     OFFRES DU MOMENT : soldes, promos, déstockage, fins de série
     Supabase : site_promos ; prix_effectif() applique la promo (affichage, panier, commande) ; promos_client().
     ========================================================= */
  const promos = { liste: null, chargement: false };
  const ETIQUETTES_PROMO = ['Tendance', 'Phénomène', 'Coup de cœur', 'Nouveauté', 'Exclusivité', 'Best-seller', 'Soldes', 'Promo', 'Déstockage', 'Fin de série', 'Black Friday', 'Prix choc'];
  const EMOJI_ETIQ = { Tendance: '🔥', 'Phénomène': '⚡', 'Coup de cœur': '❤️', 'Nouveauté': '✨', 'Exclusivité': '💎', 'Best-seller': '🏆' };
  const etiqAvecEmoji = e => `${EMOJI_ETIQ[e] ? EMOJI_ETIQ[e] + ' ' : ''}${e}`;
  const pctPromo = (avant, apres) => avant > 0 && apres != null && apres < avant ? Math.round((1 - apres / avant) * 100) : 0;
  function promosDemo() {
    const d = n => { const x = new Date(); x.setDate(x.getDate() + n); return x.toISOString().slice(0, 10); };
    const ok = data.produits.filter(p => p.photo !== false && p.prixUnitaire != null && p.piecesColis && p.enStock !== false && !p.fobSeulement);
    const lignes = (liste, rem) => liste.map((p, i) => { const r = rem[i % rem.length]; const b = p._prixBase ?? p.prixUnitaire, bp = p._prixPalBase !== undefined ? p._prixPalBase : p.prixPalette;
      const pal = bp ?? Math.round(Math.round(b * 100) * coefPal()) / 100;
      const apres = Math.round(b * (100 - r)) / 100;
      return { ref: p.ref, avant: b, avantPalette: pal, apres, apresPalette: Math.min(apres, Math.round(pal * (100 - r)) / 100) }; });
    const parNom = r => data.produits.filter(p => r.test(p.designation || '') && p.photo !== false && p.prixUnitaire != null && p.enStock !== false);
    const sansPrix = liste => liste.map(p => ({ ref: p.ref, avant: p._prixBase ?? p.prixUnitaire, apres: p._prixBase ?? p.prixUnitaire }));
    return [
      { id: 'demo-squishy', titre: 'Le phénomène Squishy', etiquette: 'Phénomène', accroche: 'Le jouet que tous les enfants réclament : ça part en caisse en quelques jours', couleur: 'rose', date_fin: null, lignes: sansPrix(parNom(/squishy/i).slice(0, 8)) },
      { id: 'demo-jonc', titre: 'Bracelets jonc thaïlandais', etiquette: 'Tendance', accroche: 'Vu partout sur les réseaux : la petite bijouterie qui fait le chiffre', couleur: 'jaune', date_fin: null, lignes: sansPrix(parNom(/jonc/i).slice(0, 8)) },
      { id: 'demo-soldes', titre: 'Soldes d\'hiver', etiquette: 'Soldes', accroche: 'Jusqu\'à −40 % sur une sélection en stock', couleur: 'rouge', date_fin: d(9), lignes: lignes(ok.slice(20, 28), [40, 30, 25, 20]) }
    ].filter(o => o.lignes.length);
  }
  /** Applique les prix promo au catalogue (le prix normal est gardé pour le prix barré). */
  function appliquerPromos() {
    data.produits.forEach(p => { if (p.promo) { p.prixUnitaire = p._prixBase; p.prixPalette = p._prixPalBase; delete p.promo; } delete p.moment; });
    (promos.liste || []).forEach(o => o.lignes.forEach(l => {
      const p = produitsParRef.get(l.ref); if (!p) return;
      if (!p.moment) p.moment = { id: o.id, etiquette: o.etiquette };
      if (p.promo || l.apres == null || !(l.apres < l.avant)) return;
      p._prixBase = p.prixUnitaire; p._prixPalBase = p.prixPalette;
      p.promo = { id: o.id, etiquette: o.etiquette, fin: o.date_fin, avant: l.avant, avantPalette: l.avantPalette, pct: pctPromo(l.avant, l.apres) };
      p.prixUnitaire = l.apres; if (l.apresPalette != null) p.prixPalette = l.apresPalette;
    }));
  }
  async function chargerPromos(force) {
    if (promos.chargement || (promos.liste && !force) || !data.produits?.length) return;
    promos.chargement = true; await null;
    try { promos.liste = apercuClient() ? promosDemo() : compte.jeton ? ((await rpcConnecte('promos_client')) || []) : []; }
    finally { promos.chargement = false; }
    appliquerPromos(); majPanier();
    const h = location.hash; if (h === '#/' || h === '' || h === '#' || h.startsWith('#/offres-du-moment')) { const y = scrollY; router(); scrollTo(0, y); }
  }
  const finPromo = d => { if (!d) return ''; const j = joursRestants(d); return j <= 0 ? 'dernier jour' : j === 1 ? 'se termine demain' : `encore ${j} jours`; };
  /** Pastille « −30 % » sur les photos des fiches. */
  const pastillePromo = p => p.promo?.pct ? `<span class="promo-pastille" title="${esc(p.promo.etiquette)}${p.promo.fin ? ` jusqu'au ${esc(fmtDateLongue(p.promo.fin))}` : ''}"><small>${esc(p.promo.etiquette)}</small>−${p.promo.pct} %</span>`
    : p.moment ? `<span class="moment-pastille">${esc(etiqAvecEmoji(p.moment.etiquette))}</span>` : '';
  /** Une offre du moment : bandeau à ses couleurs (prix barrés ou simple mise en avant), puis ses produits. */
  function blocOffreMoment(o, nb = 4) {
    const ps = o.lignes.map(l => produitsParRef.get(l.ref)).filter(p => p?.moment && visiblePourClient(p));
    if (!ps.length) return '';
    const maxPct = Math.max(0, ...ps.map(p => p.promo?.id === o.id ? p.promo.pct : 0));
    return `<div class="moment">
        <div class="moment__bandeau cartouche--${esc(o.couleur || 'rouge')} ${maxPct ? 'moment__bandeau--prix' : ''}">
          <div class="moment__txt">
            <span class="promo-home__etiq">${esc(etiqAvecEmoji(o.etiquette))}</span>
            <h3>${esc(o.titre)}</h3>
            ${o.accroche ? `<p>${esc(o.accroche)}</p>` : ''}
            ${maxPct && !/%/.test(o.accroche || '') ? `<p class="moment__pct">Jusqu'à <strong>−${maxPct} %</strong></p>` : ''}
          </div>
          ${o.date_fin ? `<div class="promo-home__compte" data-fin="${esc(o.date_fin)}">${compteARebours(o.date_fin)}</div>` : ''}
          <a href="#/offres-du-moment/${encodeURIComponent(o.id)}" class="btn moment__cta">Voir ${ps.length > nb ? `les ${ps.length} produits` : 'la sélection'} ${ICONES.fleche}</a>
        </div>
        <div class="rangee__track promo-home__track">${ps.slice(0, nb).map(p => carteMini(p)).join('')}</div>
      </div>`;
  }
  function sectionPromos(titre = 'Offres du moment') {
    if (prixMasques() && !apercuClient()) return '';
    if (!promos.liste) { chargerPromos(); return ''; }
    const blocs = promos.liste.slice(0, 3).map(o => blocOffreMoment(o)).filter(Boolean);
    if (!blocs.length) return '';
    return `
      <section class="section promo-home">
        <div class="section__row">
          <h2 class="section__title">${esc(titre)}</h2>
          <a href="#/offres-du-moment" class="rangee__voir">Tout voir ${ICONES.fleche}</a>
        </div>
        ${blocs.join('')}
      </section>`;
  }
  function compteARebours(d) {
    const ms = Math.max(0, new Date(d + 'T23:59:59') - Date.now());
    const j = Math.floor(ms / 864e5), h = Math.floor(ms / 36e5) % 24, m = Math.floor(ms / 6e4) % 60;
    return [[j, 'jours'], [h, 'h'], [m, 'min']].map(([v, l]) => `<span><b>${String(v).padStart(2, '0')}</b><small>${l}</small></span>`).join('');
  }
  setInterval(() => document.querySelectorAll('.promo-home__compte[data-fin]').forEach(e => { e.innerHTML = compteARebours(e.dataset.fin); }), 30000);
  function pageOffresMoment(id) {
    if (!promos.liste) { app.innerHTML = '<div class="container"><div class="empty"><strong>Chargement des offres…</strong></div></div>'; chargerPromos(); return; }
    const o = promos.liste.filter(x => x.lignes.length);
    const choix = o.find(x => String(x.id) === id);
    const montrees = choix ? [choix] : o;
    app.innerHTML = `<div class="container">
      ${bandeauSimple('Tendances, coups de cœur et bons plans', 'Offres du moment', 'rouge')}
      ${o.length > 1 ? `<div class="chips"><a class="chip" href="#/offres-du-moment" aria-pressed="${!choix}">Toutes</a>${o.map(x => `<a class="chip" href="#/offres-du-moment/${encodeURIComponent(x.id)}" aria-pressed="${choix === x}">${esc(x.titre)}</a>`).join('')}</div>` : ''}
      ${montrees.length ? montrees.map(x => {
        const ps = x.lignes.map(l => produitsParRef.get(l.ref)).filter(p => p?.moment && visiblePourClient(p));
        return `<div class="promo-entete cartouche--${esc(x.couleur || 'rouge')}"><span class="promo-home__etiq">${esc(etiqAvecEmoji(x.etiquette))}</span><h2>${esc(x.titre)}</h2>${x.accroche ? `<p>${esc(x.accroche)}</p>` : ''}${x.date_fin ? `<em>Jusqu'au ${esc(fmtDateLongue(x.date_fin))} · ${esc(finPromo(x.date_fin))}</em>` : ''}</div>
          <div class="grid">${ps.map(p => carteProduit(p)).join('')}</div>`; }).join('')
        : '<div class="empty"><strong>Pas d\'offre en cours</strong>Revenez bientôt : de nouvelles offres chaque semaine.</div>'}
    </div>`;
  }

  /* ---------- Admin : offres du moment ---------- */
  const promoVide = () => ({ titre: '', etiquette: 'Tendance', accroche: '', couleur: 'rouge', date_debut: new Date().toISOString().slice(0, 10), date_fin: '', groupes: [], lignes: [], statut: 'brouillon' });
  async function chargerPromosAdmin() {
    admin.promosCharge = true;
    if (!admin.session) { admin.promos = []; return rendreAdmin(); }
    const { data: d } = await (await supabaseAdmin()).from('site_promos').select('*').order('date_fin', { ascending: false }).limit(100);
    admin.promos = d || []; rendreAdmin();
  }
  function vuePromosAdmin() {
    const o = bo.promo || (bo.promo = promoVide());
    const base = p => p?._prixBase ?? p?.prixUnitaire;
    return `<div class="fob-admin">
      <div class="panel">
        <h2 class="bo-h2">${o.id ? 'Offre du moment' : 'Nouvelle offre du moment'} ${o.id ? `<small class="tag">${{ brouillon: 'Brouillon', active: 'Active', close: 'Close' }[o.statut]}</small>` : ''}</h2>
        <p class="bo-hint">Deux usages : <strong>mettre en avant</strong> un produit du moment (Squishy, joncs thaïlandais… : étiquette « 🔥 Tendance » sur les fiches, sans toucher au prix), ou <strong>baisser le prix</strong> (soldes, déstockage : remise en % ou prix fixe → prix barré et pastille −% partout, panier et commande compris). Laissez la remise vide pour une simple mise en avant. Sans date de fin, l'offre reste jusqu'à ce que vous la passiez en « Close ».</p>
        <div class="bo-grid2">
          <label class="bo-field bo-field--large">Titre<input type="text" data-boc="pr" data-arg="titre" value="${esc(o.titre)}" placeholder="ex. Soldes d'hiver"></label>
          <label class="bo-field">Étiquette<select data-boc="pr" data-arg="etiquette">${ETIQUETTES_PROMO.map(e => `<option ${o.etiquette === e ? 'selected' : ''}>${e}</option>`).join('')}</select></label>
          <label class="bo-field">Couleur<select data-boc="pr" data-arg="couleur">${Object.entries(COULEURS_PREENG).map(([k, v]) => `<option value="${k}" ${o.couleur === k ? 'selected' : ''}>${v}</option>`).join('')}</select></label>
          <label class="bo-field bo-field--large">Accroche<input type="text" data-boc="pr" data-arg="accroche" value="${esc(o.accroche || '')}" placeholder="ex. Jusqu'à −40 % sur une sélection en stock"></label>
          <label class="bo-field">Du<input type="date" data-boc="pr" data-arg="date_debut" value="${esc(o.date_debut || '')}"></label>
          <label class="bo-field">Au (inclus) <small>(facultatif)</small><input type="date" data-boc="pr" data-arg="date_fin" value="${esc(o.date_fin || '')}"></label>
          <label class="bo-field">État<select data-boc="pr" data-arg="statut">${[['brouillon', 'Brouillon (invisible)'], ['active', 'Active pendant la période'], ['close', 'Close']].map(([k, v]) => `<option value="${k}" ${o.statut === k ? 'selected' : ''}>${v}</option>`).join('')}</select></label>
        </div>
        <p class="bo-h3">Groupes de clients <small>(aucun coché = tous)</small></p>
        <div class="bo-cats">${pres.categoriesClients.map(g => `<label class="bo-check"><input type="checkbox" data-boc="pr-grp" value="${esc(g)}" ${o.groupes.includes(g) ? 'checked' : ''}> ${esc(g)}</label>`).join('')}</div>
        <p class="bo-h3">Produits · ${o.lignes.length}</p>
        <div class="bo-inline"><label class="bo-field">Remise pour tous<input type="number" min="1" max="90" id="pr-remise-tous" placeholder="%"></label><button type="button" class="btn btn--sm btn--outline" data-bo="pr-remise-tous">Appliquer à toutes les lignes</button></div>
        <div class="offre-admin__lignes">${o.lignes.map((l, i) => { const p = produitsParRef.get(l.ref); const b = base(p);
          const apres = l.prix ? +l.prix : b != null && l.remise ? Math.round(b * (100 - l.remise)) / 100 : null; return `
          <div class="offre-admin__ligne"><img src="${esc(photoRef(l.ref))}" alt=""><span><strong>${esc(p?.designation || l.ref)}</strong><small>Réf. ${esc(l.ref)}${b != null ? ` · prix colis ${prixPce(b)}${apres != null ? ` → <b>${prixPce(apres)}</b>` : ''}` : ''}</small></span>
            <label>Remise % <small>(facult.)</small><input type="number" min="0" max="90" data-boc="pr-remise" data-arg="${i}" value="${l.remise ?? ''}"></label>
            <label>ou prix pce HT<input type="number" step="0.01" min="0" data-boc="pr-prix" data-arg="${i}" value="${l.prix ?? ''}"></label>
            <button type="button" class="bo-link" data-bo="pr-retirer" data-arg="${i}">Retirer</button></div>`; }).join('')}</div>
        <div class="bo-inline"><input type="text" id="pr-ajout" placeholder="Références ou EAN (séparés par des espaces)" autocomplete="off"><button type="button" class="btn btn--sm btn--outline" data-bo="pr-ajouter">+ Ajouter</button></div>
        <div class="panel__row">
          <button type="button" class="btn btn--black" data-bo="pr-enregistrer">💾 Enregistrer</button>
          <button type="button" class="btn btn--outline" data-bo="pr-nouvelle">+ Nouvelle offre</button>
        </div>
      </div>
      <div class="panel">
        <h2 class="bo-h2">Offres du moment</h2>
        ${(admin.promos || []).length ? `<div class="table-wrap"><table class="table"><thead><tr><th>Offre</th><th>Période</th><th>État</th><th></th></tr></thead><tbody>
          ${admin.promos.map(x => `<tr><td><strong>${esc(x.titre)}</strong><br><small>${esc(x.etiquette)} · ${(x.lignes || []).length} produits</small></td>
            <td><small>${esc(fmtDateLongue(x.date_debut))} → ${x.date_fin ? esc(fmtDateLongue(x.date_fin)) : 'sans fin'}</small></td><td>${{ brouillon: 'Brouillon', active: 'Active', close: 'Close' }[x.statut]}</td>
            <td><button type="button" class="bo-link" data-bo="pr-ouvrir" data-arg="${esc(x.id)}">Ouvrir</button></td></tr>`).join('')}
        </tbody></table></div>` : `<p class="bo-hint">${admin.session ? 'Aucune offre pour l\'instant.' : 'Connectez-vous à l\'admin pour créer les offres.'}</p>`}
      </div>
    </div>`;
  }
  async function enregistrerPromo() {
    const o = bo.promo;
    if (!o.titre.trim()) throw new Error('Donnez un titre à l\'offre');
    if (o.date_fin && o.date_debut && o.date_fin < o.date_debut) throw new Error('La date de fin est avant la date de début');
    if (!o.lignes.length) throw new Error('Ajoutez au moins un produit');
    if (!admin.session) throw new Error('Connectez-vous à l\'admin pour enregistrer');
    const sb = await supabaseAdmin();
    const ligne = { titre: o.titre.trim(), etiquette: o.etiquette, accroche: o.accroche || null, couleur: o.couleur, date_debut: o.date_debut || new Date().toISOString().slice(0, 10),
      date_fin: o.date_fin || null, groupes: o.groupes, lignes: o.lignes.map(l => ({ ref: l.ref, remise: +l.remise || null, prix: +l.prix || null })), statut: o.statut, maj_le: new Date().toISOString(), par: admin.email || null };
    const { data: d, error } = o.id ? await sb.from('site_promos').update(ligne).eq('id', o.id).select().single() : await sb.from('site_promos').insert(ligne).select().single();
    if (error) throw new Error(error.message);
    bo.promo = { ...promoVide(), ...d }; promos.liste = null;
    await chargerPromosAdmin();
  }

  /* =========================================================
     PAGE D'ACCUEIL PILOTÉE DEPUIS L'ADMIN (onglet « Page d'accueil »)
     Ordre des sections, affichage, titres, dates, cartes (discount, collections, marques), produits (nouveautés, TikTok).
     Enregistré dans site_reglages (cle « accueil ») ; lu par les clients avec accueil_site().
     ========================================================= */
  const SECTIONS_ACCUEIL = {
    discount: { nom: 'Le discount du quotidien', contenu: true },
    nouveautes: { nom: 'Nouveautés', titre: 'Nouveautés', contenu: true },
    collections: { nom: 'Les collections du moment', titre: 'Les collections du moment', contenu: true },
    tiktok: { nom: 'Les stars de TikTok', contenu: true },
    offres: { nom: 'Offres du moment', titre: 'Offres du moment', note: 'contenu : onglet « Offres du moment »' },
    preeng: { nom: 'Collections en pré-engagement', titre: 'Collections en pré-engagement', note: 'contenu : onglet « Pré-engagement »' },
    arrivages: { nom: 'Arrivages', note: 'clients autorisés seulement' },
    pret: { nom: 'Prêt à charger (Direct Usine)' },
    alaune: { nom: 'À la une', note: 'produits : Ports & clients › À la une' },
    marques: { nom: 'Nos marques', titre: 'Nos marques', contenu: true },
    showroom: { nom: 'Showroom', contenu: true },
    pilotage: { nom: 'Piloter mon activité', titre: 'Piloter mon activité' },
    confiance: { nom: 'Points de confiance' }
  };
  const ORDRE_ACCUEIL = ['discount', 'nouveautes', 'collections', 'tiktok', 'offres', 'preeng', 'arrivages', 'pret', 'alaune', 'marques', 'showroom', 'pilotage', 'confiance'];
  const COULEURS_TUILE = { noir: 'Noir', jaune: 'Jaune', rouge: 'Rouge' };
  const accueilDefaut = () => ({
    sections: ORDRE_ACCUEIL.map(id => ({ id, actif: id !== 'alaune' })),
    discount: { pastille: 'Notre promesse', titre: 'Le discount', accent: 'du quotidien',
      chapo: 'Leader du discount depuis 1980 : des prix bas toute l\'année, des nouveautés chaque semaine et les meilleures rotations du marché.',
      cartes: Object.entries(SELECTIONS).map(([id, s]) => ({ kicker: s.kicker, titre: s.titre, couleur: s.couleur, image: s.image, lien: '#/selection/' + id })) },
    nouveautes: { nb: 4, refs: [] },
    collections: { cartes: OFFRES.map(o => ({ surtitre: o.marque, titre: o.titre, fond: o.fond, texte: o.texte, image: o.image, contain: !!o.contain, lien: o.lien })) },
    tiktok: { titre: 'Les stars de TikTok', accroche: 'Vus des millions de fois sur les réseaux : vos clients les réclament, ils partent en quelques jours.', hashtag: '#TikTokMadeMeBuyIt', image: '', refs: [] },
    marques: { cartes: MARQUES.map(m => ({ nom: m.nom, sous: m.sous, cls: m.cls, couleur: m.couleur, accent: m.accent, logo: m.logo || '', filtre: m.filtre, lien: '#/marque/' + encodeURIComponent(m.filtre) })) },
    showroom: { titre: 'Venez voir nos produits en vrai', image: '' }
  });
  /** Réglages de l'accueil (publiés pour les clients connectés, sinon ceux du navigateur / de l'admin), complétés par défaut. */
  function cfgAccueil() {
    const src = (!clientApercu && compte.etat === 'connecte' && compte.accueil) || pres.accueil || {};
    const d = accueilDefaut(), c = { ...d };
    Object.keys(d).forEach(k => { if (k !== 'sections' && src[k] && typeof src[k] === 'object') c[k] = { ...d[k], ...src[k] }; });
    const vus = new Set(), sec = [];
    (Array.isArray(src.sections) ? src.sections : []).forEach(s => { if (SECTIONS_ACCUEIL[s?.id] && !vus.has(s.id)) { vus.add(s.id); sec.push({ ...s }); } });
    ORDRE_ACCUEIL.forEach((id, i) => { if (!vus.has(id)) sec.splice(Math.min(i, sec.length), 0, { id, actif: id !== 'alaune' }); });
    c.sections = sec;
    return c;
  }
  const dansPeriode = x => (!x?.debut || x.debut <= aujourdhui()) && (!x?.fin || x.fin >= aujourdhui());
  const cartesVisibles = l => (l || []).filter(dansPeriode);
  const titreSection = (cfg, id) => cfg.sections.find(s => s.id === id)?.titre || SECTIONS_ACCUEIL[id].titre || SECTIONS_ACCUEIL[id].nom;

  /* ---------- Rendu de chaque section ---------- */
  function blocDiscount(cfg) {
    const d = cfg.discount, cartes = cartesVisibles(d.cartes);
    return `
        <section class="section discount-band">
          <div class="discount-band__tete">
            <div>${d.pastille ? `<span class="discount-band__pastille">${esc(d.pastille)}</span>` : ''}
            <h2 class="discount-band__titre">${esc(d.titre || '')} ${d.accent ? `<span>${esc(d.accent)}</span>` : ''}</h2></div>
            ${d.chapo ? `<p class="discount-band__chapo">${esc(d.chapo)}</p>` : ''}
          </div>
          ${cartes.length ? `<div class="tiles">
            ${cartes.map(s => `
              <a href="${esc(s.lien || '#/')}" class="tile tile--${esc(s.couleur || 'noir')}" style="background-image:url('${esc(s.image || '')}')">
                <div class="tile__text">
                  ${s.kicker ? `<p class="tile__kicker">${esc(s.kicker)}</p>` : ''}
                  <h3 class="tile__title">${esc(s.titre || '')}</h3>
                  <span class="btn tile__btn">Voir ${ICONES.fleche}</span>
                </div>
              </a>`).join('')}
          </div>` : ''}
        </section>`;
  }
  function blocNouveautes(cfg) {
    const refs = cfg.nouveautes.refs || [], nb = Math.max(2, Math.min(16, +cfg.nouveautes.nb || 4));
    const critere = refs.length ? p => refs.includes(p.ref) : p => p.badge === 'NEW' || p.flags?.nouveaute || (data.selections?.nouveautes || []).includes(p.ref);
    return rangeeProduits(titreSection(cfg, 'nouveautes'), 'nouveautes', critere, { nb, classe: nb === 4 ? 'rangee--4' : '', grandes: nb === 4 });
  }
  function blocCollections(cfg) {
    const cartes = cartesVisibles(cfg.collections.cartes); if (!cartes.length) return '';
    return `
        <section class="section">
          <h2 class="section__title">${esc(titreSection(cfg, 'collections'))}</h2>
          <div class="offers">
            ${cartes.map(o => `
              <a href="${esc(o.lien || '#/')}" class="offer" style="background:${esc(o.fond || '#111111')};color:${esc(o.texte || '#FFFFFF')}">
                <div class="offer__text">
                  ${o.surtitre ? `<span class="offer__brand">${esc(o.surtitre)}</span>` : ''}
                  <h3 class="offer__title">${esc(o.titre || '')}</h3>
                  <span class="offer__cta">Découvrir →</span>
                </div>
                ${o.image ? `<div class="offer__img ${o.contain ? 'offer__img--contain' : ''}"><img src="${esc(o.image)}" alt="" loading="lazy"></div>` : ''}
              </a>`).join('')}
          </div>
        </section>`;
  }
  /** Produits de la section TikTok : ceux choisis dans l'admin, sinon les Squishy et produits « phénomène ». */
  function produitsTiktok(cfg) {
    const refs = cfg.tiktok.refs || [];
    const ok = p => p && visiblePourClient(p) && !p.fobSeulement && p.enStock !== false;
    if (refs.length) return refs.map(r => produitsParRef.get(r)).filter(ok);
    return data.produits.filter(p => ok(p) && p.photo !== false && /squishy|slime|pop.?it|fidget|stitch|labubu/i.test(p.designation || '')).slice(0, 8);
  }
  function blocTiktok(cfg) {
    const t = cfg.tiktok, ps = produitsTiktok(cfg); if (!ps.length) return '';
    return `
        <section class="section tiktok">
          <div class="tiktok__cadre">
            <div class="tiktok__inner" ${t.image ? `style="--tt-img:url('${esc(t.image)}')"` : ''}>
              <div class="tiktok__txt">
                <span class="tiktok__badge"><b>♪</b> Vu sur TikTok</span>
                <h2 class="tiktok__titre">${esc(titreSection(cfg, 'tiktok') === SECTIONS_ACCUEIL.tiktok.nom ? t.titre : titreSection(cfg, 'tiktok'))}</h2>
                ${t.accroche ? `<p class="tiktok__accroche">${esc(t.accroche)}</p>` : ''}
                ${t.hashtag ? `<p class="tiktok__hashtag">${esc(t.hashtag)}</p>` : ''}
                <a href="#/tiktok" class="tiktok__cta">Voir les ${ps.length} stars ${ICONES.fleche}</a>
              </div>
              <div class="tiktok__ecrans">${ps.slice(0, 6).map((p, i) => `
                <article class="tiktok__ecran" style="--i:${i}">
                  <a href="#/produit/${encodeURIComponent(p.ref)}" class="tiktok__video" aria-label="${esc(p.designation)}">
                    <img src="${esc(photoPrincipale(p))}" alt="" loading="lazy">
                    <span class="tiktok__play">▶</span>
                    <span class="tiktok__nom">${esc(p.designation)}</span>
                  </a>
                  ${prixMasques() ? '' : `<div class="tiktok__achat"><strong>${prixPce(p.prixUnitaire)}</strong>
                    <button type="button" class="tiktok__plus" data-step="1" data-ref="${esc(p.ref)}" data-type="colis" ${peutAjouter(p, 'colis') && p.piecesColis ? '' : 'disabled'} aria-label="Ajouter un colis">+ Colis</button></div>`}
                </article>`).join('')}
              </div>
            </div>
          </div>
        </section>`;
  }
  function pageTiktok() {
    const cfg = cfgAccueil(), ps = produitsTiktok(cfg);
    app.innerHTML = `<div class="container">
      <div class="tiktok tiktok--page"><div class="tiktok__cadre"><div class="tiktok__inner" ${cfg.tiktok.image ? `style="--tt-img:url('${esc(cfg.tiktok.image)}')"` : ''}><div class="tiktok__txt">
        <span class="tiktok__badge"><b>♪</b> Vu sur TikTok</span><h1 class="tiktok__titre">${esc(cfg.tiktok.titre)}</h1>
        ${cfg.tiktok.accroche ? `<p class="tiktok__accroche">${esc(cfg.tiktok.accroche)}</p>` : ''}${cfg.tiktok.hashtag ? `<p class="tiktok__hashtag">${esc(cfg.tiktok.hashtag)}</p>` : ''}</div></div></div></div>
      ${ps.length ? `<div class="grid">${ps.map(p => carteProduit(p)).join('')}</div>` : '<div class="empty"><strong>Bientôt de nouvelles stars</strong></div>'}
    </div>`;
  }
  /** Clé d'une marque, avec les variantes d'écriture regroupées (Biguine / Biguine Paris…). */
  const ALIAS_MARQUES = { lessecretsdemamiegeorgette: 'mamiegeorgette', biguineparis: 'biguine', kwaiipop: 'kawaiipop', maisonlaya: 'maisonlayah', kiufy: 'kyufi', georgesrechhome: 'georgesrech' };
  const NOMS_MARQUES = { kawaiipop: 'Kawaii Pop', rpparis: 'RP Paris', mamiegeorgette: 'Mamie Georgette', biguine: 'Biguine Paris', kyufi: 'Kyufi' };
  const cleMarque = t => { const k = String(t || '').toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/[^a-z0-9]/g, ''); return ALIAS_MARQUES[k] || k; };
  /** Toutes les marques du catalogue : nom le plus courant, nombre de références. */
  function toutesMarques() {
    const g = new Map();
    (data?.produits || []).forEach(p => {
      const k = cleMarque(p.marque); if (!k) return;
      const e = g.get(k) || { cle: k, n: 0, noms: {} }; e.n++; e.noms[p.marque] = (e.noms[p.marque] || 0) + 1; g.set(k, e);
    });
    return [...g.values()].map(e => {
      const noms = Object.keys(e.noms);
      return { cle: e.cle, n: e.n, nom: NOMS_MARQUES[e.cle] || noms.sort((x, y) => e.noms[y] - e.noms[x])[0], lien: noms.sort((x, y) => x.length - y.length)[0] };
    }).sort((x, y) => y.n - x.n || x.nom.localeCompare(y.nom, 'fr'));
  }
  function blocMarques(cfg) {
    const cartes = cartesVisibles(cfg.marques.cartes);
    const toutes = toutesMarques(), parCle = new Map(toutes.map(m => [m.cle, m]));
    const vedettes = new Set();
    const htmlCartes = cartes.map(m => {
      const ref = MARQUES.find(x => x.cls && x.cls === m.cls) || {};
      const coul = m.couleur || ref.couleur || '#111111', logo = m.logo || ref.logo || '';
      const cle = cleMarque(m.filtre || ref.filtre || m.nom); vedettes.add(cle);
      const n = parCle.get(cle)?.n || 0;
      return `
              <a href="${esc(m.lien || '#/')}" class="marque" style="--m-coul:${esc(coul)}" title="${esc(m.nom || '')}${m.sous ? ' · ' + esc(m.sous) : ''}">
                <span class="marque__haut">${logo ? `<img class="marque__logo" src="${esc(logo)}" alt="${esc(m.nom || '')}" loading="lazy">` : `<span class="marque__mot">${esc(m.nom || '')}</span>`}</span>
                <span class="marque__bas">${n ? `${n} réf.` : 'Voir'} →</span>
              </a>`; }).join('');
    if (!htmlCartes) return '';
    return `
        <section class="section">
          <div class="section__head"><h2 class="section__title">${esc(titreSection(cfg, 'marques'))}</h2></div>
          <div class="marques">${htmlCartes}</div>
        </section>`;
  }
  function blocPilotage(cfg) {
    const r = resumePilotage();
    return `
        <section class="section">
          <div class="pil-hero">
            <div class="pil-hero__txt">
              <span class="pil-hero__pastille">✨ Exclusif clients Jonas · gratuit</span>
              <h2 class="pil-hero__titre">${esc(titreSection(cfg, 'pilotage'))}<em>Fini les ruptures. Vos rayons toujours pleins.</em></h2>
              <p class="pil-hero__chapo">Vous nous dites ce que vous vendez, on s'occupe du reste : on vous rappelle quand recommander et Jonas réserve le stock pour vous.</p>
              <ul class="pil-hero__liste">
                <li><b>📌</b><span><strong>Vos permanents</strong> en un clic, avec vos quantités</span></li>
                <li><b>⏰</b><span><strong>Rappel au bon moment</strong> : tout part au panier d'un geste</span></li>
                <li><b>🔔</b><span><strong>Alerte retour en stock</strong> dès qu'un produit revient</span></li>
                <li><b>📈</b><span><strong>Votre forecast</strong> vu par nos acheteurs : votre stock est réservé</span></li>
              </ul>
              <div class="pil-hero__cta">
                <a href="#/pilotage" class="btn pil-hero__btn">Piloter mon activité →</a>
                <a href="#/pilotage/caisse" class="btn pil-hero__caisse">${connexionCaisse() ? '✓ Ma caisse est connectée' : '🔌 Connecter ma caisse'}</a>
                <span class="pil-hero__mini">2 minutes pour démarrer · sans engagement · ventes de votre caisse reprises automatiquement</span>
              </div>
            </div>
            <a href="#/pilotage" class="pil-hero__ecran" aria-label="Ouvrir mon tableau de bord">
              <span class="pil-ecran__tete"><b>Mon tableau de bord</b><i>en direct</i></span>
              <span class="pil-ecran__tuiles">
                <span><strong>${r.refs.length || 24}</strong>produits suivis</span>
                <span class="is-rouge"><strong>${r.aRecommander.length || 3}</strong>à recommander</span>
                <span class="is-jaune"><strong>${r.revenus.length || 2}</strong>retours en stock</span>
              </span>
              <span class="pil-ecran__notif n1">⏰ <span><b>C'est le moment de recommander</b>${r.aRecommander.length ? `${r.aRecommander.length} produit${r.aRecommander.length > 1 ? 's' : ''} de vos permanents` : 'Éponges x10 · 4 colis habituels'}</span></span>
              <span class="pil-ecran__notif n2">🔔 <span><b>De retour en stock !</b>${r.revenus.length ? esc(r.revenus[0].p.designation) : 'Votre alerte vient de se déclencher'}</span></span>
              <span class="pil-ecran__notif n3">🛒 <span><b>Ajouté au panier</b>Réassort prêt en 1 clic</span></span>
            </a>
          </div>
        <div class="actions">
          <a href="#/stats" class="action action--wide action--stats">
            <span class="action__icon">${ICONES.graph}</span>
            <span><span class="action__title">Mes statistiques</span><br><span class="action__sub">Mes commandes et conseil de réassort</span></span>
            <span class="action__chev">${ICONES.chevron}</span>
          </a>
          <a href="#/reassort" class="action action--red">
            <span class="action__icon">${ICONES.reassort}</span>
            <span class="action__title">Réassort Express</span>
            <span class="action__sub">Depuis mon historique</span>
          </a>
          <a href="#/import" class="action">
            <span class="action__icon">${ICONES.excel}</span>
            <span class="action__title">Import / export Excel</span>
            <span class="action__sub">Références → panier</span>
          </a>
        </div>
        </section>`;
  }
  const RENDUS_ACCUEIL = {
    discount: blocDiscount, nouveautes: blocNouveautes, collections: blocCollections, tiktok: blocTiktok,
    offres: cfg => sectionPromos(titreSection(cfg, 'offres')), preeng: cfg => sectionPreeng(titreSection(cfg, 'preeng')),
    arrivages: () => rangeeArrivages(), pret: () => rangeePretACharger(), alaune: () => sectionALaUne(), marques: blocMarques,
    showroom: cfg => `
        <section class="section"><a href="#/showroom" class="showroom-bandeau" style="background-image:url('${esc(cfg.showroom?.image || PHOTO_SHOWROOM)}')">
          <span class="showroom-bandeau__txt"><small>Showroom Jonas</small><strong>${esc(cfg.showroom?.titre || 'Venez voir nos produits en vrai')}</strong>
          <span>Nouveautés, arrivages et commandes avec votre commercial · ${esc(CONFIG.showroom.horaires)}</span>
          <span class="btn btn--red btn--sm">Prendre rendez-vous →</span></span></a></section>`,
    pilotage: blocPilotage,
    confiance: () => `<ul class="trust">${['Stock à jour chaque soir', 'Prix colis & palette', 'Livraison France & Europe', 'Commercial dédié'].map(t => `<li><span class="trust__check">${ICONES.coche}</span>${t}</li>`).join('')}</ul>`
  };
  function sectionsAccueil() {
    const cfg = cfgAccueil();
    return cfg.sections.filter(s => s.actif !== false && dansPeriode(s)).map(s => { try { return RENDUS_ACCUEIL[s.id](cfg) || ''; } catch (e) { console.warn('Accueil', s.id, e); return ''; } }).join('\n');
  }

  /* ---------- Admin : onglet « Page d'accueil » ---------- */
  const brouillonAccueil = () => bo.accueil || (bo.accueil = JSON.parse(JSON.stringify(cfgAccueil())));
  const lirePath = (o, path) => path.split('.').reduce((x, k) => x?.[k], o);
  function ecrirePath(o, path, v) { const ks = path.split('.'), last = ks.pop(); const cible = ks.reduce((x, k) => x[k], o); cible[last] = v; }
  const champDate = (path, v, lib) => `<label class="bo-field acc-date">${lib}<input type="date" data-boc="acc" data-arg="${path}" value="${esc(v || '')}"></label>`;
  function champLien(path, v) {
    return `<label class="bo-field">Lien <small>(rayon, sélection, marque, recherche…)</small><input type="text" list="acc-liens" data-boc="acc" data-arg="${path}" value="${esc(v || '')}" placeholder="#/selection/nouveautes"></label>`;
  }
  function champImage(path, v, label = 'Image') {
    return `<div class="bo-field acc-img">${esc(label)}
      <div class="acc-img__ligne">${v ? `<img src="${esc(v)}" alt="">` : '<span class="acc-img__vide">—</span>'}
        <input type="text" data-boc="acc" data-arg="${path}" value="${esc(v && !v.startsWith('data:') ? v : '')}" placeholder="${v?.startsWith('data:') ? 'Image importée' : 'https://… ou importer'}">
        <label class="btn btn--sm btn--outline bo-file">⬆ Importer<input type="file" accept="image/*" data-bofile="acc-img" data-arg="${path}"></label></div></div>`;
  }
  function editeurCartes(cle, champs, titre) {
    const l = brouillonAccueil()[cle].cartes;
    return `<div class="panel" id="acc-${cle}">
      <h2 class="bo-h2">${titre} · ${l.length} carte${l.length > 1 ? 's' : ''}</h2>
      <div class="acc-cartes">${l.map((c, i) => `
        <div class="acc-carte ${dansPeriode(c) ? '' : 'is-horsperiode'}">
          <div class="acc-carte__tete"><strong>${i + 1}. ${esc(c.titre || c.nom || 'Sans titre')}</strong>${dansPeriode(c) ? '' : ' <span class="tag tag--off">hors période</span>'}
            <span><button type="button" class="bo-link" data-bo="acc-haut" data-arg="${cle}.cartes|${i}" ${i ? '' : 'disabled'}>▲</button>
            <button type="button" class="bo-link" data-bo="acc-bas" data-arg="${cle}.cartes|${i}" ${i < l.length - 1 ? '' : 'disabled'}>▼</button>
            <button type="button" class="bo-link" data-bo="acc-suppr" data-arg="${cle}.cartes|${i}">Retirer</button></span></div>
          <div class="bo-grid2">${champs.map(f => {
            const p = `${cle}.cartes.${i}.${f.k}`, v = c[f.k];
            if (f.t === 'lien') return champLien(p, v);
            if (f.t === 'image') return champImage(p, v, f.l);
            if (f.t === 'couleur') return `<label class="bo-field">${f.l}<input type="color" data-boc="acc" data-arg="${p}" value="${esc(v || '#111111')}"></label>`;
            if (f.t === 'select') return `<label class="bo-field">${f.l}<select data-boc="acc" data-arg="${p}">${Object.entries(f.o).map(([k, n]) => `<option value="${k}" ${v === k ? 'selected' : ''}>${n}</option>`).join('')}</select></label>`;
            if (f.t === 'check') return `<label class="bo-check"><input type="checkbox" data-boc="acc" data-arg="${p}" ${v ? 'checked' : ''}> ${f.l}</label>`;
            return `<label class="bo-field">${f.l}<input type="text" data-boc="acc" data-arg="${p}" value="${esc(v || '')}"></label>`;
          }).join('')}${champDate(`${cle}.cartes.${i}.debut`, c.debut, 'Afficher du')}${champDate(`${cle}.cartes.${i}.fin`, c.fin, 'au')}</div>
        </div>`).join('')}</div>
      <button type="button" class="btn btn--sm btn--outline" data-bo="acc-ajout" data-arg="${cle}">+ Ajouter une carte</button>
    </div>`;
  }
  function editeurRefs(cle, titre, aide) {
    const refs = brouillonAccueil()[cle].refs || [];
    const ps = refs.map(r => produitsParRef.get(r));
    return `<label class="bo-field bo-field--large">${titre}<textarea rows="2" data-boc="acc-refs" data-arg="${cle}" placeholder="Références ou EAN séparés par des espaces">${esc(refs.join(' '))}</textarea>
      <small>${refs.length ? `${ps.filter(Boolean).length} produit${ps.filter(Boolean).length > 1 ? 's' : ''} trouvé${ps.filter(Boolean).length > 1 ? 's' : ''}${ps.some(p => !p) ? ` · <span class="ko">inconnues : ${esc(refs.filter((r, i) => !ps[i]).join(', '))}</span>` : ''}` : aide}</small></label>`;
  }
  function vueAccueilAdmin() {
    const a = brouillonAccueil();
    return `<datalist id="acc-liens">${collectionsCarrousel().map(c => `<option value="${esc(c.lien)}">${esc(c.nom)}</option>`).join('')}<option value="#/offres-du-moment">Offres du moment</option><option value="#/preengagement">Pré-engagement</option><option value="#/tiktok">Les stars de TikTok</option><option value="#/arrivages">Arrivages</option></datalist>
    <div class="acc-admin">
      <div class="panel">
        <h2 class="bo-h2">Page d'accueil</h2>
        <p class="bo-hint">L'ordre et le contenu de l'accueil. Le carrousel reste tout en haut (réglé dans Ports & clients). Les dates sont facultatives : une section ou une carte hors période est masquée toute seule (ex. « Noël » du 1er au 24 décembre). <strong>👁 Aperçu</strong> : visible dans ce navigateur seulement. <strong>🚀 Publier</strong> : visible par tous les clients.</p>
        <div class="acc-sections">${a.sections.map((s, i) => { const m = SECTIONS_ACCUEIL[s.id]; return `
          <div class="acc-section ${s.actif === false ? 'is-off' : ''}">
            <span class="acc-section__ordre"><button type="button" class="bo-link" data-bo="acc-haut" data-arg="sections|${i}" ${i ? '' : 'disabled'}>▲</button><button type="button" class="bo-link" data-bo="acc-bas" data-arg="sections|${i}" ${i < a.sections.length - 1 ? '' : 'disabled'}>▼</button></span>
            <label class="bo-check acc-section__nom"><input type="checkbox" data-boc="acc" data-arg="sections.${i}.actif" ${s.actif !== false ? 'checked' : ''}> <strong>${esc(m.nom)}</strong>${m.note ? `<small>${esc(m.note)}</small>` : ''}</label>
            ${m.titre ? `<label class="bo-field">Titre<input type="text" data-boc="acc" data-arg="sections.${i}.titre" value="${esc(s.titre || '')}" placeholder="${esc(m.titre)}"></label>` : '<span></span>'}
            ${champDate(`sections.${i}.debut`, s.debut, 'Du')}${champDate(`sections.${i}.fin`, s.fin, 'au')}
            ${m.contenu ? `<button type="button" class="btn btn--sm btn--outline" data-bo="acc-aller" data-arg="${s.id}">Contenu ↓</button>` : '<span></span>'}
          </div>`; }).join('')}</div>
        <div class="panel__row">
          <button type="button" class="btn btn--outline" data-bo="acc-apercu">👁 Aperçu</button>
          <button type="button" class="btn btn--red" data-bo="acc-publier">🚀 Publier pour les clients</button>
          <button type="button" class="bo-link" data-bo="acc-defaut">Revenir à l'accueil d'origine</button>
        </div>
      </div>
      <div class="panel" id="acc-discount">
        <h2 class="bo-h2">Le discount du quotidien</h2>
        <div class="bo-grid2">
          <label class="bo-field">Pastille<input type="text" data-boc="acc" data-arg="discount.pastille" value="${esc(a.discount.pastille || '')}"></label>
          <label class="bo-field">Titre<input type="text" data-boc="acc" data-arg="discount.titre" value="${esc(a.discount.titre || '')}"></label>
          <label class="bo-field">Fin du titre, en rouge<input type="text" data-boc="acc" data-arg="discount.accent" value="${esc(a.discount.accent || '')}"></label>
          <label class="bo-field bo-field--large">Phrase<textarea rows="2" data-boc="acc" data-arg="discount.chapo">${esc(a.discount.chapo || '')}</textarea></label>
        </div>
      </div>
      ${editeurCartes('discount', [{ k: 'kicker', l: 'Sur-titre' }, { k: 'titre', l: 'Titre' }, { k: 'couleur', l: 'Couleur', t: 'select', o: COULEURS_TUILE }, { k: 'lien', t: 'lien' }, { k: 'image', t: 'image' }], 'Cartes du discount du quotidien')}
      <div class="panel" id="acc-nouveautes">
        <h2 class="bo-h2">Nouveautés</h2>
        <div class="bo-grid2">
          <label class="bo-field">Nombre de produits<select data-boc="acc" data-arg="nouveautes.nb">${[4, 8, 12, 16].map(n => `<option ${+a.nouveautes.nb === n ? 'selected' : ''}>${n}</option>`).join('')}</select></label>
          ${editeurRefs('nouveautes', 'Produits choisis <small>(facultatif)</small>', 'Vide : les produits avec l\'étiquette NEW, automatiquement.')}
        </div>
      </div>
      ${editeurCartes('collections', [{ k: 'surtitre', l: 'Sur-titre (marque…)' }, { k: 'titre', l: 'Titre' }, { k: 'fond', l: 'Couleur du fond', t: 'couleur' }, { k: 'texte', l: 'Couleur du texte', t: 'couleur' }, { k: 'lien', t: 'lien' }, { k: 'image', t: 'image' }, { k: 'contain', l: 'Image détourée (produit entier visible)', t: 'check' }], 'Les collections du moment')}
      <div class="panel" id="acc-tiktok">
        <h2 class="bo-h2">Les stars de TikTok</h2>
        <div class="bo-grid2">
          <label class="bo-field">Titre<input type="text" data-boc="acc" data-arg="tiktok.titre" value="${esc(a.tiktok.titre || '')}"></label>
          <label class="bo-field">Hashtag<input type="text" data-boc="acc" data-arg="tiktok.hashtag" value="${esc(a.tiktok.hashtag || '')}"></label>
          <label class="bo-field bo-field--large">Accroche<textarea rows="2" data-boc="acc" data-arg="tiktok.accroche">${esc(a.tiktok.accroche || '')}</textarea></label>
          ${champImage('tiktok.image', a.tiktok.image)}
          ${editeurRefs('tiktok', 'Produits stars', 'Vide : les Squishy et produits « phénomène » en stock, automatiquement.')}
        </div>
      </div>
      ${editeurCartes('marques', [{ k: 'nom', l: 'Nom' }, { k: 'sous', l: 'Sous-titre' }, { k: 'logo', t: 'image', l: 'Logo' }, { k: 'couleur', t: 'couleur', l: 'Couleur de la marque' }, { k: 'filtre', l: 'Marque dans le catalogue (pour les photos)' }, { k: 'lien', t: 'lien' }], 'Nos marques')}
      <div class="panel" id="acc-showroom">
        <h2 class="bo-h2">Showroom</h2>
        <div class="bo-grid2">
          <label class="bo-field">Titre<input type="text" data-boc="acc" data-arg="showroom.titre" value="${esc(a.showroom.titre || '')}"></label>
          ${champImage('showroom.image', a.showroom.image, 'Photo du showroom (vide : photo d\'origine)')}
        </div>
      </div>
    </div>`;
  }
  async function imageAccueil(input) {
    const f = input.files[0]; if (!f) return;
    let url;
    if (admin.session) {
      const sb = await supabaseAdmin(), blob = await reduirePhoto(f, 1600), chemin = `accueil/${Date.now()}_${Math.random().toString(36).slice(2, 7)}.jpg`;
      const { error } = await sb.storage.from('site-fob').upload(chemin, blob, { contentType: 'image/jpeg', upsert: false });
      if (error) throw new Error(error.message);
      url = sb.storage.from('site-fob').getPublicUrl(chemin).data.publicUrl;
    } else url = await fichierEnImage(f, 1600);
    ecrirePath(brouillonAccueil(), input.dataset.arg, url);
    toast('Image ajoutée : pensez à publier');
  }
  async function publierAccueil() {
    const a = brouillonAccueil();
    pres.accueil = JSON.parse(JSON.stringify(a)); sauverPresentation();
    if (!admin.session) return toast('Gardé dans ce navigateur (aperçu) : connectez-vous pour publier');
    if (JSON.stringify(a).includes('data:image')) return toast('Une image importée hors connexion doit être réimportée avant de publier');
    const { error } = await (await supabaseAdmin()).from('site_reglages').upsert({ cle: 'accueil', valeur: a, maj: new Date().toISOString() });
    toast(error ? 'Publication impossible : ' + error.message : 'Accueil publié pour les clients');
  }

  /* ---------- Anti-aspiration côté navigateur (frein, pas une protection absolue : la vraie est en base) ---------- */
  const robotDetecte = () => !window.JONAS_APERCU_CLIENT && !window.JONAS_APERCU_ADMIN && (navigator.webdriver === true || /HeadlessChrome|PhantomJS|Puppeteer|Playwright|Selenium|python-requests|curl\//i.test(navigator.userAgent));
  document.addEventListener('contextmenu', e => { if (e.target.closest?.('.card img, .mini img, .tiktok img, .cartouche img, .product img, .gallery img, [class*="photo"] img')) e.preventDefault(); });
  document.addEventListener('dragstart', e => { if (e.target.tagName === 'IMG') e.preventDefault(); });

  function router() {
    clearInterval(minuterieCarrousel);
    if (!$('#drawer').hidden) fermerTiroir();
    rerendreListe = null;
    const brut = location.hash.replace(/^#/, '') || '/';
    const [chemin, qs] = brut.split('?');
    const params = new URLSearchParams(qs || '');
    const seg = chemin.split('/').filter(Boolean).map(decodeURIComponent);
    document.body.classList.toggle('is-admin', seg[0] === 'admin');
    let pageProduits = false;

    // Liens des e-mails d'offres : ouverts même sans connexion (prix visibles, commande après connexion)
    if (seg[0] === 'offre') { pageOffre(seg[1], params); window.scrollTo(0, 0); return; }
    if (seg[0] === 'desinscription') { pageDesinscription(params); return; }
    if (accesFerme() && seg[0] !== 'admin') {
      if (seg[0] === 'adhesion') pageAdhesion(); else if (seg[0] === 'showroom') pageShowroom(); else if (seg[0] === 'compte' || compte.etat !== 'anonyme') pageConnexionClient(); else pageVitrine();
      window.scrollTo(0, 0);
      return;
    }
    switch (seg[0]) {
      case undefined: pageAccueil(); break;
      case 'rayon': pageRayon(seg[1], params); pageProduits = true; break;
      case 'produit': pageProduit(seg[1]); pageProduits = true; break;
      case 'selection': pageSelection(seg[1]); pageProduits = true; break;
      case 'catalogue': pageCatalogue(); pageProduits = true; break;
      case 'recherche': pageRecherche(params.get('q') || ''); pageProduits = true; break;
      case 'marque': pageMarque(seg[1] || ''); pageProduits = true; break;
      case 'reassort': prixMasques() ? pageConnexionClient() : pageReassort(); pageProduits = true; break;
      case 'scanner': prixMasques() ? pageConnexionClient() : pageScanner(); break;
      case 'fob': appliquerMode('fob'); location.replace('#/catalogue'); return; // ancienne adresse
      case 'reliquats': pageReliquats(); break;
      case 'import': pageImport(); break;
      case 'compte': pageCompte(); break;
      case 'showroom': pageShowroom(); break;
      case 'admin': if (seg[1] === 'sourcing') pageSourcing(); else pageAdmin(); break;
      case 'stats': prixMasques() ? pageConnexionClient() : pageStats(); pageProduits = true; break;
      case 'pret-a-charger': pagePretACharger(); pageProduits = true; break;
      case 'tiktok': pageTiktok(); pageProduits = true; break;
      case 'offres-du-moment': prixMasques() && !apercuClient() ? pageConnexionClient() : pageOffresMoment(seg[1]); pageProduits = true; break;
      case 'preengagement': prixMasques() && !apercuClient() ? pageConnexionClient() : pagePreeng(seg[1]); break;
      case 'arrivages': if (arrivagesVisibles()) { pageArrivages(params.get('m')); pageProduits = true; } else pageIntrouvable(); break;
      case 'pilotage': prixMasques() ? pageConnexionClient() : pagePilotage(); break;
      case 'mentions': pageTexte('Mentions légales'); break;
      case 'cgv': pageTexte('Conditions générales de vente'); break;
      default: pageIntrouvable();
    }

    // Rayon actif dans le menu
    document.querySelectorAll('#rayons-nav a').forEach(a => {
      a.classList.toggle('is-active', (seg[0] === 'rayon' && a.dataset.rayon === seg[1]) || (seg[0] === 'arrivages' && a.dataset.rayon === 'arrivages'));
    });

    // Onglet actif (téléphone)
    const onglet = seg[0] === undefined ? 'accueil' : ['rayon', 'selection', 'catalogue', 'marque'].includes(seg[0]) ? 'rayons' : seg[0] === 'recherche' ? 'recherche' : seg[0] === 'pilotage' ? 'pilotage' : null;
    document.querySelectorAll('#tabbar .tab').forEach(t => t.classList.toggle('is-active', t.dataset.tab === onglet));
    fermerPanneau();

    // Barre panier fixe sur téléphone : uniquement sur les pages produits
    pageProduitsCourante = pageProduits;
    majBarres();

    window.scrollTo(0, 0);
  }

  /* =========================================================
     Assistant IA (réponses locales à partir du catalogue).
     Pour brancher un vrai assistant, remplacer repondre()
     par un appel à votre API.
     ========================================================= */
  const QUESTIONS_RAPIDES = [
    'Le vinaigre MG076 est-il en stock ?',
    'Quel est le prix palette ?',
    'Où en est ma commande ?',
    'Quelles sont les nouveautés ?'
  ];

  function repondre(question) {
    const q = normaliser(question);
    const p = data.produits.find(x => q.includes(normaliser(x.ref)) || (x.ean && q.includes(x.ean)));

    if (p) {
      const lignes = [`${p.designation} (réf. ${p.ref}, ${p.marque})`];
      lignes.push(`• Colis de ${pieces(p.piecesColis)} pcs à ${prix(p.prixUnitaire)} HT / pce`);
      lignes.push(p.paletteDisponible
        ? `• Palette de ${pieces(p.piecesPalette)} pcs à ${prix(prixPalette(p))} HT / pce`
        : '• Palette : actuellement en rupture');
      if (/stock|dispo/.test(q)) lignes.push('Le stock est mis à jour chaque soir à 20 h. Pour réserver une quantité précise, votre commercial vous répond sur WhatsApp.');
      return lignes.join('\n');
    }
    if (/palette/.test(q)) {
      return 'Le prix palette est 5 % moins cher que le prix colis (prix unitaire × 0,95, arrondi au centime).\nExemple : 0,70 € au colis → 0,67 € à la palette.\nDonnez-moi une référence et je vous calcule le prix exact.';
    }
    if (/commande|suivi|livr|reliquat/.test(q)) {
      return 'Pour le suivi d\'une commande ou d\'une livraison, votre commercial vous répond sur WhatsApp (bouton « Mon commercial »).';
    }
    if (/nouveau|arrivage/.test(q)) {
      return 'Nouveautés : ' + data.selections.nouveautes.map(r => produitsParRef.get(r)?.designation).filter(Boolean).join(', ') + '.\nRetrouvez-les dans « Les Nouveautés » sur l\'accueil.';
    }
    const resultats = rechercher(question).filter(visibleHorsFob).slice(0, 3);
    if (resultats.length) {
      return 'Voici ce que j\'ai trouvé :\n' + resultats.map(x => `• ${x.designation} (réf. ${x.ref}) — ${prix(x.prixUnitaire)} HT / pce`).join('\n');
    }
    return 'Je n\'ai pas trouvé de réponse précise. Indiquez-moi une référence ou un gencod, ou contactez votre commercial via le bouton WhatsApp.';
  }

  function ajouterMessage(texte, auteur) {
    const div = document.createElement('div');
    div.className = `msg msg--${auteur}`;
    div.textContent = texte;
    $('#chat-body').appendChild(div);
    $('#chat-body').scrollTop = $('#chat-body').scrollHeight;
  }

  function poser(question) {
    if (!question.trim()) return;
    ajouterMessage(question, 'user');
    setTimeout(() => ajouterMessage(repondre(question), 'bot'), 350);
  }

  function initAssistant() {
    ajouterMessage('Bonjour ! Je suis l\'assistant Jonas, disponible 24h/24. Stock, prix colis et palette, suivi de commande : je vous réponds tout de suite.', 'bot');
    $('#chat-quick').innerHTML = QUESTIONS_RAPIDES.map(q => `<button type="button">${esc(q)}</button>`).join('');
    $('#chat-quick').addEventListener('click', e => { if (e.target.matches('button')) poser(e.target.textContent); });
    $('#chat-form').addEventListener('submit', e => {
      e.preventDefault();
      const champ = $('#chat-input');
      poser(champ.value);
      champ.value = '';
    });
    // Téléphone : bouton « Aide » qui déplie les deux boutons
    const flottants = $('#floating'), aide = $('#aide-btn');
    const plier = () => { flottants.classList.remove('is-open'); aide.setAttribute('aria-expanded', 'false'); };
    aide.addEventListener('click', e => {
      e.stopPropagation();
      const ouvert = flottants.classList.toggle('is-open');
      aide.setAttribute('aria-expanded', String(ouvert));
    });
    document.addEventListener('click', e => { if (!flottants.contains(e.target)) plier(); });
    window.addEventListener('hashchange', plier);

    $('#ia-open').addEventListener('click', () => {
      plier();
      $('#chat').hidden = false;
      $('#floating').hidden = true;
      $('#chat-input').focus();
    });
    $('#chat-close').addEventListener('click', () => {
      $('#chat').hidden = true;
      $('#floating').hidden = false;
      $('#ia-open').focus();
    });
  }

  /* =========================================================
     Démarrage
     ========================================================= */
  function initEvenements() {
    // Boutons − / + des cartes (délégation)
    app.addEventListener('click', e => {
      if (clicFob(e)) return;
      const b = e.target.closest('button[data-step]');
      if (b && !b.disabled) changerQuantite(b.dataset.ref, b.dataset.type, +b.dataset.step);
    });

    // Modes d'achat (en-tête et barre compacte)
    document.addEventListener('click', e => {
      const m = e.target.closest('button[data-mode]');
      if (m) changerMode(m.dataset.mode);
    });

    // Back-office (délégation : la page est redessinée à chaque modification)
    app.addEventListener('click', e => {
      const ancre = e.target.closest('[data-ancre]');
      if (ancre) { e.preventDefault(); document.getElementById(ancre.dataset.ancre)?.scrollIntoView({ behavior: 'smooth', block: 'start' }); return; }
      const t = e.target.closest('[data-bo]'); if (t) actionAdmin(t.dataset.bo, t.dataset.arg, t);
    });
    app.addEventListener('pointerdown', debutGlisser);
    document.addEventListener('pointermove', bougerGlisser, { passive: false });
    document.addEventListener('pointerup', finGlisser);
    document.addEventListener('pointercancel', finGlisser);
    app.addEventListener('change', e => {
      if (e.target.dataset?.bofile) return fichierAdmin(e.target);
      const t = e.target.closest('[data-boc]'); if (t) changeAdmin(t.dataset.boc, t.dataset.arg, t);
    });
    app.addEventListener('input', e => { if (e.target.dataset.boq != null) rechercheAdmin(e.target); });
    app.addEventListener('toggle', e => {
      if (!e.target.id || !e.target.id.startsWith('bo-')) return;
      if (e.target.open) bo.ouverts.add(e.target.id); else bo.ouverts.delete(e.target.id);
    }, true);
    document.addEventListener('click', e => { if (e.target.closest('#apercu-stop')) { clientApercu = null; appliquerReglages(); majApercu(); router(); appliquerHistorique(null).then(() => router()); } });

    // Recherche
    $('#search-form').addEventListener('submit', e => {
      e.preventDefault();
      const q = $('#search-input').value.trim();
      if (q) location.hash = '#/recherche?q=' + encodeURIComponent(q);
    });

    // Panier
    $('#cart-btn').addEventListener('click', ouvrirTiroir);
    $('#cart-bar-btn').addEventListener('click', ouvrirTiroir);
    $('#fob-bar-btn').addEventListener('click', ouvrirTiroir);
    $('#drawer-close').addEventListener('click', fermerTiroir);
    // Barre d'onglets (téléphone)
    document.querySelectorAll('#tabbar [data-sheet]').forEach(t => t.addEventListener('click', () => ouvrirPanneau(t.dataset.sheet)));
    $('#tab-panier').addEventListener('click', () => { fermerPanneau(); $('#drawer').hidden ? ouvrirTiroir() : fermerTiroir(); });
    $('#tabbar a[data-tab="accueil"]').addEventListener('click', () => { fermerPanneau(); fermerTiroir(); });
    ['#sheet-close', '#sheet-overlay', '#sheet-handle'].forEach(s => $(s).addEventListener('click', fermerPanneau));
    $('#sheet-body').addEventListener('click', e => { if (e.target.closest('a[href^="#"]')) fermerPanneau(); });
    $('#drawer-overlay').addEventListener('click', fermerTiroir);
    $('#drawer-body').addEventListener('click', e => {
      if (clicFob(e)) return;
      const pas = e.target.closest('[data-dstep]');
      if (pas) { const [r, t] = pas.dataset.dstep.split('|'); changerQuantite(r, t, +pas.dataset.d, { silencieux: true }); return; }
      const cle = e.target.dataset.remove;
      if (!cle) return;
      panier.delete(cle);
      majPanier(cle.split('|')[0]);
    });
    $('#export-panier').addEventListener('click', exporterPanier);
    // Multi-panier : onglets, date de livraison du panier, validation
    $('#drawer-body').addEventListener('change', e => {
      const kc = e.target.dataset?.pcr;
      if (kc) { creneaux.set(kc, { ...(creneaux.get(kc) || {}), [e.target.dataset.champ]: e.target.value || undefined }); sauverPanier(); rendreTiroir(); return; }
      const k = e.target.dataset?.pdate; if (!k) return;
      const min = dateMinPanier(k); let v = e.target.value;
      if (!v) { datesLivraison.delete(k); rendreTiroir(); sauverPanier(); return; }
      if (min && v < min) { toast('Date trop tôt : livraison possible à partir du ' + fmtDateArr(min)); v = min; }
      if (!estOuvre(v)) { const o = prochainOuvre(v); toast(`Pas de livraison ce jour-là (week-end ou férié) : livraison le ${fmtDateArr(o)}`); v = o; }
      datesLivraison.set(k, v); sauverPanier(); rendreTiroir();
    });
    $('#drawer-body').addEventListener('click', e => {
      const t = e.target.closest('[data-ptab]');
      if (t) { panierActif = t.dataset.ptab; rendreTiroir(); return; }
      const hy = e.target.closest('[data-phayon]');
      if (hy) { const k = hy.dataset.phayon; creneaux.set(k, { ...(creneaux.get(k) || {}), hayon: hy.dataset.v === '1' }); sauverPanier(); rendreTiroir(); return; }
      const m = e.target.closest('[data-pdate-min]');
      if (m) { const k = m.dataset.pdateMin; datesLivraison.set(k, dateMinPanier(k)); sauverPanier(); rendreTiroir(); }
    });
    $('#checkout-btn').addEventListener('click', async () => {
      const g = paniersListe().find(x => x.cle === panierActif); if (!g) return;
      if (g.cif && !g.pret) { toast(`Minimum 1 conteneur 40' HC : encore ${g.cap - g.palettes} palettes`); return; }
      if (g.truck && g.palettes < g.cap) { toast(`Minimum 1 camion mixte : encore ${g.cap - g.palettes} palettes`); return; }
      // Franco par livraison et date validée : sinon le panier ne part pas
      if (g.manque) { toast(`Franco non atteint : il manque ${prix(g.manque)} HT`); return; }
      if (g.min && !g.date) { toast('Validez d\'abord votre date de livraison'); return; }
      if (!g.creneau.heures) { toast('Indiquez l\'heure minimale et l\'heure maximale de livraison'); return; }
      if (!g.creneau.hayonOk) { toast('Indiquez si un hayon est nécessaire'); return; }
      // Enregistrement de la commande (Supabase : prix recalculés côté serveur, franco vérifié)
      const btn = $('#checkout-btn'); if (btn.dataset.envoi) return;
      btn.dataset.envoi = '1'; const ancien = btn.textContent; btn.textContent = 'Envoi de la commande…'; btn.disabled = true;
      const titre = titrePanier(g.cle);
      let numero = null, erreur = null;
      try {
        if (compte.etat === 'connecte' && compte.jeton) {
          const r = await fetch(CONFIG.supabase.url + '/rest/v1/rpc/passer_commande', { method: 'POST', cache: 'no-store',
            headers: { apikey: CONFIG.supabase.cle, Authorization: 'Bearer ' + compte.jeton, 'Content-Type': 'application/json' },
            body: JSON.stringify({ p_panier: g.cle, p_libelle: titre, p_date: g.date || null,
              p_heure_min: g.creneau.debut || null, p_heure_max: g.creneau.fin || null,
              p_hayon: typeof g.creneau.hayon === 'boolean' ? g.creneau.hayon : null,
              p_lignes: g.lignes.map(([cle, qte]) => { const [ref, type] = cle.split('|'); return { ref, type, qte }; }),
              p_offre: (() => { try { return JSON.parse(localStorage.getItem('jonas-offre-source') || 'null')?.id || null; } catch { return null; } })() }) });
          const j = await r.json().catch(() => ({}));
          if (r.ok && j?.numero) { numero = j.numero; avertirCommande(j.id); }
          else erreur = j?.message || 'Commande non enregistrée, réessayez.';
        } else if (apercuClient() || apercuSansConnexion()) numero = 'APERÇU';
        else erreur = 'Connectez-vous pour passer commande.';
      } catch { erreur = 'Connexion impossible : commande non envoyée, réessayez.'; }
      delete btn.dataset.envoi; btn.textContent = ancien; btn.disabled = false;
      if (erreur) { toast(erreur); return; }
      g.lignes.forEach(([cle]) => panier.delete(cle));
      datesLivraison.delete(g.cle); creneaux.delete(g.cle);
      majPanier();
      if (!panier.size) fermerTiroir(); else rendreTiroir();
      toast(`✅ Commande ${numero} enregistrée · ${titre}${g.date ? ' · livraison le ' + fmtDateArr(g.date) : ''} · ${libelleCreneau(g.creneau)}`);
    });
    document.addEventListener('keydown', e => {
      if (e.key !== 'Escape') return;
      if (panneauOuvert) fermerPanneau();
      else if (!$('#drawer').hidden) fermerTiroir();
      else if (!$('#chat').hidden) $('#chat-close').click();
    });

    // Photo introuvable ou bloquée : photo HD de secours (aperçu) sinon image « Photo à venir »
    document.addEventListener('error', e => {
      const img = e.target;
      if (img.tagName !== 'IMG' || img.src === IMAGE_VIDE) return;
      const m = /lea-photos\/([^/]+)\/(\d+)\.jpg/.exec(img.src);
      img.src = IMAGE_VIDE;
      const enCartouche = img.closest('.marque__photos');
      if (m && CONFIG.dossierPhotosApercu) photoSecours(decodeURIComponent(m[1]), +m[2]).then(v => { if (v) img.src = v; else if (enCartouche) img.remove(); });
      else if (enCartouche) img.remove();
    }, true);

    // Boutons flottants réduits à l'icône quand on défile (téléphone)
    window.addEventListener('scroll', () => document.body.classList.toggle('is-scrolled', window.scrollY > 300), { passive: true });

    // Logo toujours visible : dès que le logo de l'en-tête sort de l'écran, la barre compacte apparaît
    new IntersectionObserver(([e]) => {
      const visible = !e.isIntersecting;
      document.body.classList.toggle('show-minibar', visible);
      $('#minibar').inert = !visible;
    }).observe($('.header__logo'));
    $('#minibar-cart').addEventListener('click', ouvrirTiroir);
    $('#minibar-search').addEventListener('click', () => {
      window.scrollTo({ top: 0, behavior: 'smooth' });
      $('#search-input').focus({ preventScroll: true });
    });

    // Contacts du pied de page (affichés seulement s'ils sont renseignés)
    const contacts = Object.entries(CONFIG.contacts || {}).filter(([, v]) => v);
    if (contacts.length) $('#pied-contacts').innerHTML = contacts.map(([k, v]) => `${esc(k)} : <a href="mailto:${esc(v)}">${esc(v)}</a>`).join(' · ');

    // WhatsApp
    $('#wa-link').href = `https://wa.me/${CONFIG.numeroWhatsApp}`;
    $('#wa-link').setAttribute('aria-label', 'Contacter mon commercial sur WhatsApp');

    // Téléchargement des photos (fiche produit)
    app.addEventListener('click', e => {
      if (!e.target.closest('[data-dl-photos]')) return;
      const p = produitsParRef.get(decodeURIComponent(location.hash.split('/')[2] || ''));
      if (p) telechargerPhotos([p], `Photos_${p.ref}.zip`);
    });
    $('#photos-panier').addEventListener('click', () => {
      const refs = [...new Set([...[...panier.keys()].map(k => k.split('|')[0]), ...[...fob.conteneurs.values()].flatMap(c => [...c.lignes.keys()])])];
      telechargerPhotos(refs.map(x => produitsParRef.get(x)).filter(Boolean), `Photos_panier_Jonas_-_${dateFichier()}.zip`);
    });
    // Fiche produit : alerte de retour en stock / ajout au référencement
    app.addEventListener('click', e => {
      const b = e.target.closest('[data-pdp-pil]'); if (!b) return;
      const ref = decodeURIComponent(location.hash.split('/')[2] || ''); const pil = chargerPilotage();
      const r = (pil.refs[ref] = pil.refs[ref] || {});
      if (b.dataset.pdpPil === 'alerte') { r.alerte = !r.alerte; if (r.alerte && enRupture(produitsParRef.get(ref))) r.ruptureVue = true; toast(r.alerte ? 'Alerte activée : vous serez prévenu du retour en stock' : 'Alerte désactivée'); }
      else toast('Ajouté à mon référencement');
      sauverPilotage(); router();
    });
    window.addEventListener('hashchange', router);
    // Retour de la connexion Google : ?admin=1&code=… → échange du code puis espace administrateur
    if (new URLSearchParams(location.search).has('admin')) {
      supabaseAdmin().then(sb => sb.auth.getSession()).finally(() => {
        history.replaceState(null, '', location.pathname + '#/admin');
        router();
      });
    }
  }

  async function demarrer() {
    initAppli();
    try {
      const rep = await fetch('produits.json', { cache: 'no-cache' });
      if (!rep.ok) throw new Error(rep.status);
      data = await rep.json();
    } catch (err) {
      app.innerHTML = `<div class="container"><div class="empty"><strong>Catalogue indisponible</strong>
        Le fichier produits.json n'a pas pu être chargé. Ouvrez le site via un serveur web (voir README).</div></div>`;
      return;
    }
    // Compte connecté d'abord : sans connexion, aucun produit n'est chargé
    await chargerCompteClient();
    if (/[?&]connexion=/.test(location.search)) history.replaceState(null, '', location.pathname + '#/compte');
    const ferme = accesFerme();
    document.body.classList.toggle('is-public', ferme);
    if (ferme) data.produits = [];
    // Catalogue de l'ERP (si configuré) : remplace les produits et les rayons de démonstration
    if (CONFIG.sourceCatalogue && !ferme) {
      try {
        // Catalogue privé servi par Supabase aux comptes reconnus ; sinon fichier (aperçu claude.ai)
        // Navigateur piloté par un robot (Selenium, Puppeteer, Playwright…) hors aperçu : pas de catalogue
        if (robotDetecte()) throw new Error('robot');
        let brut = await rpcConnecte('catalogue_site', {}, 30000);
        if (brut?.articles?.length) data.catalogueSupabase = brut.maj || true;
        else {
          const r = await fetch(CONFIG.sourceCatalogue, { cache: 'no-cache' });
          if (!r.ok) throw new Error(r.status);
          brut = await r.json();
        }
        const erp = convertirCatalogueErp(brut, data);
        data.produits = erp.produits;
        data.rayons = erp.rayons;
        data.stockArreteAu = erp.stockArreteAu;
        // Conteneur dédié aux articles FOB dont le port n'est pas encore connu
        if (data.produits.some(p => p.fob?.port === PORT_A_CONFIRMER) && !data.fob.ports.some(x => x.id === PORT_A_CONFIRMER))
          data.fob.ports.push({ id: PORT_A_CONFIRMER, nom: 'Port à confirmer', pays: '' });
        data.sourceCatalogue = erp.source;
      } catch (err) {
        console.warn('Catalogue ERP indisponible, catalogue de démonstration utilisé.', err);
      }
    }
    // Stock et photos en direct depuis Supabase (sinon on garde ceux du fichier), relus toutes les heures
    const directInitial = ferme ? [null, null] : await Promise.all([majStockEnDirect(), majPhotosEnDirect()]);
    appliquerPrixClient();
    produitsParRef = new Map(data.produits.map(p => [p.ref, p]));
    // Arrivages prévus : date et quantité attendue par référence (facultatif)
    if (!ferme) try {
      let j = await rpcConnecte('arrivages_site');
      if (!j) { const ar = await fetch(CONFIG.sourceArrivages, { cache: 'no-cache' }); j = ar.ok ? await ar.json() : null; }
      if (j) { if (j.autorise != null) data.arrivagesAutorise = j.autorise; Object.entries(j.arrivages || {}).forEach(([ref, a]) => { const p = produitsParRef.get(ref); if (p) p._arrivage = a; }); data.arrivagesMaj = j.majLe; }
    } catch { /* facultatif */ }

    // Historique de commandes du client (facultatif : la page statistiques s'en sert)
    if (!ferme) try {
      const h = await fetch('historique.json', { cache: 'no-cache' });
      historique = h.ok ? (await h.json()).commandes || [] : [];
    } catch { historique = []; }
    historiqueDemo = historique;
    if (!ferme) await appliquerHistorique(null); // vraies commandes si un compte est connecté

    // Sélecteur de mode d'achat, en haut de toutes les pages (en-tête + barre compacte)
    document.querySelectorAll('[data-modes]').forEach(el => { el.innerHTML = selecteurMode(); });
    document.body.dataset.mode = modeAchat;

    // Menu des rayons
    // Présentation (back-office) : réglages publiés + réglages locaux, puis menu des onglets
    let basePresentation = {};
    try { const r = await fetch('presentation.json', { cache: 'no-cache' }); if (r.ok) basePresentation = await r.json(); } catch { /* facultatif */ }
    chargerPresentation(basePresentation);
    if (apercuSansConnexion()) { try { chargerAutorisations(JSON.parse(localStorage.getItem(CLE_AUTORISATIONS) || '[]')); } catch { /* ignoré */ } }
    if (!ferme) await chargerTraductions(window.JonasI18n?.langue());
    if (!ferme) await chargerFobSupabase().catch(() => false); // produits Direct Usine créés dans l'admin
    appliquerReglages();
    construireNavigation();

    if (!chargerPanier() && compte.etat !== 'connecte' && !prixMasques()) CONFIG.panierInitial.forEach(l => { if (produitsParRef.has(l.ref)) panier.set(`${l.ref}|${l.type}`, l.qte); });
    if (!prixMasques()) setTimeout(() => appliquerOffreEnAttente().catch(() => {}), 1200); // produits d'une offre cliqués avant la connexion
    // Panier modifié dans un autre onglet : on suit
    window.addEventListener('storage', e => { if (e.key === clePanier()) { chargerPanier(); majPanier(); } });

    initEvenements();
    majIconeCompte();
    initAssistant();
    majPanier();
    $('#cart-btn').classList.remove('is-bump');
    router();
    if (!ferme) demarrerRafraichissementDirect(signer(directInitial));
  }

  /* ---------- Données en direct (Supabase) : stock du soir et photos ---------- */
  const RAFRAICHIR_DIRECT_MS = 60 * 60 * 1000; // toutes les 60 minutes
  let signatureDirect = '';
  const signer = valeurs => valeurs.map(v => v ?? '').join('|');

  async function appelRpc(nom, delai) {
    // Stock et photos réservés aux comptes connectés : jeton de session à jour (renouvelé par Supabase)
    const jeton = compte.jeton; // renouvelé une fois par passage (rafraichirDirect)
    if (!jeton) throw new Error('non connecté');
    const ctrl = new AbortController(); const minuterie = setTimeout(() => ctrl.abort(), delai);
    try {
      const r = await fetch(CONFIG.supabase.url + '/rest/v1/rpc/' + nom, { method: 'POST', signal: ctrl.signal, cache: 'no-store',
        headers: { apikey: CONFIG.supabase.cle, Authorization: 'Bearer ' + jeton, 'Content-Type': 'application/json' }, body: '{}' });
      if (!r.ok) throw new Error(r.status);
      const j = await r.json();
      if (!j) throw new Error('accès refusé');
      return j;
    } finally { clearTimeout(minuterie); }
  }

  /** Stock du soir (table lea_articles, mise à jour chaque nuit). Renvoie la date du stock, ou null. */
  async function majStockEnDirect() {
    if (!CONFIG.stockEnDirect) return null;
    try {
      const j = await appelRpc('stock_du_jour', 6000), stock = j.stock || {};
      let n = 0;
      data.produits.forEach(p => {
        if (!(p.ref in stock) || p.fobSeulement) return;
        p.stockDispo = +stock[p.ref] || 0; p.enStock = p.stockDispo > 0; n++;
      });
      if (j.stock_au) data.stockArreteAu = new Date(j.stock_au).toLocaleString('fr-FR', { timeZone: 'Europe/Paris', day: '2-digit', month: '2-digit', year: 'numeric', hour: '2-digit', minute: '2-digit' }).replace(' ', ' à ');
      data.stockEnDirect = n;
      return j.stock_au || '';
    } catch (err) {
      console.warn('Stock en direct indisponible : stock actuel conservé.', err);
      return null;
    }
  }

  /** Photos (table lea_photos, copiées du Drive). Les photos réglées dans l'admin restent prioritaires. */
  async function majPhotosEnDirect() {
    if (!CONFIG.photosEnDirect) return null;
    try {
      const j = await appelRpc('photos_du_jour', 8000), photos = j.photos || {};
      const urlPhoto = chemin => CONFIG.supabase.url + '/storage/v1/render/image/public/lea-photos/'
        + chemin.split('/').map(encodeURIComponent).join('/') + '?width=1000&resize=contain';
      let n = 0;
      data.produits.forEach(p => {
        const chemins = photos[p.ref];
        if (!chemins) return;
        const cible = p._erp || p; // après le démarrage, on met à jour les photos « d'origine »
        const locales = (cible.photos || []).filter(x => !/lea-photos\//.test(x));
        cible.photos = [...locales, ...chemins.map(urlPhoto)];
        if (p._erp) p._erp.photo = undefined; else delete p.photo;
        n++;
      });
      data.photosEnDirect = n; data.photosMaj = j.maj;
      return j.maj || '';
    } catch (err) {
      console.warn('Photos en direct indisponibles : photos actuelles conservées.', err);
      return null;
    }
  }

  /** Relecture horaire : si le stock ou les photos ont changé, on réaffiche la page sans perdre la position. */
  async function rafraichirDirect() {
    if (document.hidden) return; // onglet en arrière-plan : on rattrape au retour
    dernierRafraichissement = Date.now();
    // Session renouvelée une seule fois (Supabase prolonge le jeton, valable 1 h)
    if (compte.jeton) compte.jeton = (await jetonSession()) || compte.jeton;
    const [s, ph, ar, hi, px] = await Promise.all([majStockEnDirect(), majPhotosEnDirect(), majArrivagesEnDirect(), majHistoriqueEnDirect(), majPrixEnDirect()]);
    const sig = signer([s, ph, ar, hi, px]);
    if ([s, ph, ar, hi, px].every(v => v == null)) return;
    if (sig === signatureDirect) return;
    signatureDirect = sig;
    appliquerReglages();
    const reduits = limiterPanierAuStock(); // le stock a pu baisser depuis l'ajout au panier
    if (reduits.length) toast(`Stock mis à jour : panier ajusté pour ${reduits.length} produit${reduits.length > 1 ? 's' : ''}`);
    majPanier();
    // On ne réaffiche pas pendant une saisie, panier ouvert ou dans l'espace administrateur
    const occupe = document.activeElement?.matches?.('input, textarea, select') || !$('#drawer').hidden || /^#\/admin/.test(location.hash);
    if (occupe) return;
    const y = window.scrollY;
    router();
    window.scrollTo(0, y);
  }
  /** Arrivages (lea_arrivages, mis à jour chaque jour par Léa). Renvoie une signature, ou null. */
  async function majArrivagesEnDirect() {
    const j = await rpcConnecte('arrivages_site');
    if (!j?.arrivages) return null;
    if (j.autorise != null) data.arrivagesAutorise = j.autorise;
    data.produits.forEach(p => { p._arrivage = j.arrivages[p.ref] || undefined; });
    data.arrivagesMaj = j.majLe;
    return Object.entries(j.arrivages).map(([r, a]) => r + a.date + a.qte).join().length + ':' + Object.keys(j.arrivages).length;
  }
  /** Commandes du client (lea_commandes, mises à jour toutes les 30 min en journée). */
  async function majHistoriqueEnDirect() {
    if (!data.historiqueErp) return null;
    await appliquerHistorique(clientApercu?.numClient || null);
    return historique.length + ':' + (historique[historique.length - 1]?.numero || '');
  }
  /** Prix du groupe du client (lea_prix, mis à jour chaque matin). */
  async function majPrixEnDirect() {
    if (compte.etat !== 'connecte') return null;
    const j = await rpcConnecte('mon_compte');
    if (!j?.reconnu || j.bloque || !j.prix) return null;
    compte.prix = j.prix; appliquerPrixClient();
    return Object.values(j.prix).reduce((t, v) => t + +v, 0).toFixed(2);
  }
  let dernierRafraichissement = Date.now();
  function demarrerRafraichissementDirect(sigInitiale) {
    signatureDirect = sigInitiale;
    setInterval(rafraichirDirect, RAFRAICHIR_DIRECT_MS);
    document.addEventListener('visibilitychange', () => {
      if (!document.hidden && Date.now() - dernierRafraichissement >= RAFRAICHIR_DIRECT_MS) rafraichirDirect();
    });
  }

  demarrer();
})();
