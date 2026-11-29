/**
 * =========================================================
 * Jonas International — Connecteur ERP → site de commande B2B
 * Google Apps Script, à installer dans le Drive de Jonas.
 *
 * Chaque nuit (après l'export ERP de 20 h), le script :
 *   1. lit les exports TSV du dossier ERP_MOBILE
 *      (NomenclatureArticle, Stock, Grille_tarifaire_suivant_categorie, FamilleProduit) ;
 *   2. liste les photos des dossiers « Photos » et « Photos FOB_ » ;
 *   3. écrit deux fichiers JSON dans le dossier de sortie :
 *      - catalogue-site.json : articles, familles, stock, prix de vente HT, PVC, photos ;
 *      - grilles-tarifaires.json : prix HT par catégorie de client (jamais publié tel quel).
 * Le site lit le catalogue via la Web App (doGet), qui applique la grille du client.
 *
 * Données JAMAIS exposées : prix d'achat, PRMP, marges, coefficients, champs confidentiels.
 *
 * Installation : voir tools/apps-script/LISEZMOI.md
 * =========================================================
 */

/* ---------- Réglages ---------- */
const CONFIG = {
  // Dossier ERP_MOBILE (exports de l'ERP)
  dossierErp: '1wtZwmjNX4MKYy-Ee38i52248t8nMJFWZ',
  // Dossiers de photos : « Photos » et « Photos FOB_ »
  dossiersPhotos: ['1gB3lpnZOOJabrVygKtE0ssU1mCuU-cIt', '1vIxdlXKrrY4gMp6imUiphz9-0uNwMVNZ'],
  // Dossier où écrire les JSON générés (ID d'un dossier Drive à vous). Vide = dossier ERP_MOBILE.
  dossierSortie: '',
  // Encodage des TSV (UTF-8 par défaut ; mettre 'ISO-8859-1' si les accents sont abîmés)
  encodageTsv: 'UTF-8',
  // Clé simple demandée par la Web App (?cle=...). À changer. Vide = pas de clé.
  cleAcces: 'CHANGER-CETTE-CLE',
  // Catégorie tarifaire utilisée si le client n'en a pas (vide = PrixVente de l'article)
  categorieParDefaut: '',
  // Lien d'image : les dossiers photos doivent être partagés « Tous les utilisateurs disposant du lien ».
  urlPhoto: id => 'https://drive.google.com/thumbnail?id=' + id + '&sz=w800',
};

/* ---------- Colonnes reprises (liste blanche) ---------- */
// Seules ces colonnes de NomenclatureArticle sont lues : rien d'autre ne peut fuiter.
const COLONNES_ARTICLE = [
  'Reference', 'Designation', 'DesignationCourte', 'CODEBARRES', 'IDFamilleProduit',
  'PrixVente', 'PrixTTCConseille', 'PrixHTConseille',
  'NBPIECEParCarton', 'NBPIECEParPalette', 'NbCartonParCouchePalette', 'NBCoucheParPalette',
  'Largeur', 'Hauteur', 'Profondeur', 'VolumeArticle', 'ArticlePoidsBrut',
  'Description', 'EtatCommArticle', 'ArticleArchivé', 'PubliéWeb',
  'WebFlagNouveauté', 'WebFlagPromo', 'WebFlagDestockage', 'WebFlagDernieresPieces',
  'EstUnBestSeller', 'TopTenArticle', 'DateLivraisonEscomptée', 'QT_ATTENDUE',
];

/* =========================================================
   Génération (déclencheur de nuit)
   ========================================================= */
function genererCatalogue() {
  const debut = Date.now();
  const tsv = indexerTsv_(DriveApp.getFolderById(CONFIG.dossierErp));

  // Familles
  const familles = lireTable_(tsv, 'FamilleProduit').map(f => ({
    id: String(f.IDFamilleProduit),
    code: String(f.CodeFamille || ''),
    nom: String(f.IntituléFamille || '').trim(),
  })).filter(f => f.id !== '0' && f.nom);

  // Stock par référence
  const stock = {};
  let dateStock = '';
  lireTable_(tsv, 'Stock').forEach(s => {
    stock[s.Reference] = {
      reel: nombre_(s.StockReel), dispo: nombre_(s.StockDispo),
      cdeFour: nombre_(s.QT_CDE_FOUR), archive: vrai_(s.ArticleArchivé),
    };
    if (s.DateDuStock && String(s.DateDuStock) > dateStock) dateStock = String(s.DateDuStock);
  });

  // Photos : nom de fichier = référence, suivie de $1, $2… pour les photos supplémentaires
  const photos = indexerPhotos_();

  // Articles
  const articles = [];
  lireTable_(tsv, 'NomenclatureArticle', COLONNES_ARTICLE).forEach(a => {
    const ref = String(a.Reference || '').trim();
    if (!ref) return;
    const st = stock[ref] || { reel: 0, dispo: 0, cdeFour: 0 };
    const archive = vrai_(a.ArticleArchivé) || st.archive;
    // Catalogue du site : articles non archivés, publiés web, en stock, attendus ou proposés en FOB
    const garder = !archive && (vrai_(a.PubliéWeb) || st.reel > 0 || st.dispo > 0 || st.cdeFour > 0 || /^FOB_/i.test(ref));
    if (!garder) return;
    articles.push({
      ref,
      designation: String(a.Designation || a.DesignationCourte || '').trim(),
      ean: String(a.CODEBARRES || '').trim() || null,
      famille: String(a.IDFamilleProduit || ''),
      prixVente: nombreOuNull_(a.PrixVente),
      pvcTTC: nombreOuNull_(a.PrixTTCConseille),
      piecesColis: nombreOuNull_(a.NBPIECEParCarton),
      piecesPalette: nombreOuNull_(a.NBPIECEParPalette),
      cartonsParCouche: nombreOuNull_(a.NbCartonParCouchePalette),
      couches: nombreOuNull_(a.NBCoucheParPalette),
      dimensions: { l: nombreOuNull_(a.Largeur), h: nombreOuNull_(a.Hauteur), p: nombreOuNull_(a.Profondeur) },
      volume: nombreOuNull_(a.VolumeArticle),
      poidsBrut: nombreOuNull_(a.ArticlePoidsBrut),
      description: String(a.Description || '').trim() || null,
      etatCommercial: String(a.EtatCommArticle || ''),
      stockReel: st.reel, stockDispo: st.dispo, qteAttendue: nombreOuNull_(a.QT_ATTENDUE),
      dateArrivee: String(a.DateLivraisonEscomptée || '') || null,
      flags: {
        nouveaute: vrai_(a.WebFlagNouveauté), promo: vrai_(a.WebFlagPromo), destockage: vrai_(a.WebFlagDestockage),
        dernieresPieces: vrai_(a.WebFlagDernieresPieces), bestSeller: vrai_(a.EstUnBestSeller), top: vrai_(a.TopTenArticle),
      },
      photos: (photos[ref] || []).map(CONFIG.urlPhoto),
    });
  });

  // Grilles tarifaires par catégorie de client (tarif en vigueur aujourd'hui)
  const aujourdhui = new Date();
  const grilles = {};
  const depuis = {};
  lireTable_(tsv, 'Grille_tarifaire_suivant_categorie').forEach(g => {
    const cat = String(g.AbrevCatégorie || '').trim(), ref = String(g.Reference || '').trim();
    const prix = nombreOuNull_(g.PVSuivantGrilleHT);
    if (!cat || !ref || prix == null) return;
    const debutTarif = date_(g.DateDeDébutDuTarif), fin = date_(g.DateDePeremption);
    if ((debutTarif && debutTarif > aujourdhui) || (fin && fin < aujourdhui)) return;
    const cle = cat + '|' + ref, t = debutTarif ? debutTarif.getTime() : 0;
    if (depuis[cle] != null && depuis[cle] > t) return; // garder le tarif le plus récent
    depuis[cle] = t;
    (grilles[cat] = grilles[cat] || {})[ref] = prix;
  });

  const catalogue = {
    source: 'ERP Jonas France',
    genereLe: Utilities.formatDate(new Date(), 'Europe/Paris', 'dd/MM/yyyy HH:mm'),
    stockArreteAu: dateStock,
    familles,
    articles,
  };
  ecrireJson_('catalogue-site.json', catalogue);
  ecrireJson_('grilles-tarifaires.json', grilles);
  CacheService.getScriptCache().removeAll(['catalogue']);
  console.log(`${articles.length} articles, ${Object.keys(grilles).length} grilles, ${Math.round((Date.now() - debut) / 1000)} s`);
}

/** Crée le déclencheur de nuit (à lancer une fois). Export ERP à 20 h → génération à 21 h. */
function installerDeclencheur() {
  ScriptApp.getProjectTriggers().filter(t => t.getHandlerFunction() === 'genererCatalogue').forEach(t => ScriptApp.deleteTrigger(t));
  ScriptApp.newTrigger('genererCatalogue').timeBased().everyDays(1).atHour(21).inTimezone('Europe/Paris').create();
}

/* =========================================================
   Web App : GET …/exec?cle=…&categorie=…
   Renvoie le catalogue, avec le prix HT de la grille de la catégorie demandée.
   ========================================================= */
function doGet(e) {
  const p = (e && e.parameter) || {};
  if (CONFIG.cleAcces && p.cle !== CONFIG.cleAcces) return json_({ erreur: 'Accès refusé' });
  const catalogue = JSON.parse(lireJson_('catalogue-site.json') || '{"articles":[]}');
  const categorie = p.categorie || CONFIG.categorieParDefaut;
  if (categorie) {
    const grille = (JSON.parse(lireJson_('grilles-tarifaires.json') || '{}'))[categorie] || {};
    catalogue.articles.forEach(a => { if (grille[a.ref] != null) a.prixVente = grille[a.ref]; });
    catalogue.categorie = categorie;
  }
  return json_(catalogue);
}

/* =========================================================
   Outils
   ========================================================= */
function json_(obj) {
  return ContentService.createTextOutput(JSON.stringify(obj)).setMimeType(ContentService.MimeType.JSON);
}

/** Repère tous les .tsv sous le dossier ERP (sous-dossiers compris), par nom de table. */
function indexerTsv_(dossier, index) {
  index = index || {};
  const fichiers = dossier.getFiles();
  while (fichiers.hasNext()) {
    const f = fichiers.next();
    const m = f.getName().match(/^(.+)_(\d+)\.tsv$/i);
    if (m) (index[m[1]] = index[m[1]] || []).push(f);
  }
  const sous = dossier.getFolders();
  while (sous.hasNext()) indexerTsv_(sous.next(), index);
  return index;
}

/** Lit une table (toutes ses parties _01, _02…) et renvoie des objets { colonne: valeur }. */
function lireTable_(index, table, colonnes) {
  const parts = (index[table] || []).sort((a, b) => a.getName().localeCompare(b.getName()));
  if (!parts.length) throw new Error('Export introuvable : ' + table);
  const lignes = [];
  let entetes = null;
  parts.forEach(f => {
    const texte = f.getBlob().getDataAsString(CONFIG.encodageTsv).replace(/^﻿/, '');
    const rangs = texte.split(/\r?\n/);
    let i = 0;
    const premiere = rangs[0].split('\t');
    if (!entetes || premiere.join('\t') === entetes.join('\t')) { entetes = entetes || premiere; i = 1; }
    const garder = colonnes ? entetes.map(c => colonnes.indexOf(c) >= 0) : null;
    for (; i < rangs.length; i++) {
      if (!rangs[i]) continue;
      const v = rangs[i].split('\t'), o = {};
      for (let k = 0; k < entetes.length; k++) if (!garder || garder[k]) o[entetes[k]] = v[k];
      lignes.push(o);
    }
  });
  return lignes;
}

/** Photos par référence : { REF: [id principale, id $1, id $2…] }. */
function indexerPhotos_() {
  const parRef = {};
  CONFIG.dossiersPhotos.forEach(id => {
    const it = DriveApp.getFolderById(id).getFiles();
    while (it.hasNext()) {
      const f = it.next();
      const m = f.getName().match(/^(.+?)(?:\$(\d+))?\.(jpe?g|png|webp)$/i);
      if (!m) continue;
      (parRef[m[1]] = parRef[m[1]] || []).push({ id: f.getId(), rang: m[2] ? +m[2] : 0 });
      // « FOB_REF » : photos aussi rattachées à REF
      if (/^FOB_/i.test(m[1])) {
        const base = m[1].replace(/^FOB_/i, '');
        (parRef[base] = parRef[base] || []).push({ id: f.getId(), rang: 100 + (m[2] ? +m[2] : 0) });
      }
    }
  });
  Object.keys(parRef).forEach(r => {
    const vus = {};
    parRef[r] = parRef[r].sort((a, b) => a.rang - b.rang).map(x => x.id).filter(i => !vus[i] && (vus[i] = 1));
  });
  return parRef;
}

function dossierSortie_() {
  return DriveApp.getFolderById(CONFIG.dossierSortie || CONFIG.dossierErp);
}
function ecrireJson_(nom, obj) {
  const dossier = dossierSortie_(), texte = JSON.stringify(obj);
  const it = dossier.getFilesByName(nom);
  if (it.hasNext()) it.next().setContent(texte);
  else dossier.createFile(nom, texte, MimeType.PLAIN_TEXT);
}
function lireJson_(nom) {
  const cache = CacheService.getScriptCache();
  const cle = nom === 'catalogue-site.json' ? 'catalogue' : null;
  if (cle) { const c = cache.get(cle); if (c) return c; }
  const it = dossierSortie_().getFilesByName(nom);
  if (!it.hasNext()) return null;
  const texte = it.next().getBlob().getDataAsString();
  if (cle && texte.length < 90000) cache.put(cle, texte, 3600); // le cache Apps Script est limité à 100 Ko
  return texte;
}

/** Nombres de l'ERP : « 12 », « 0,70 », « 0.70 ». */
function nombreOuNull_(v) {
  if (v === undefined || v === null || String(v).trim() === '') return null;
  const n = parseFloat(String(v).replace(/\s/g, '').replace(',', '.'));
  return isNaN(n) ? null : n;
}
function nombre_(v) { return nombreOuNull_(v) || 0; }
/** Booléens de l'ERP : 1, -1, Vrai, true → vrai ; 0, vide, Faux → faux. */
function vrai_(v) {
  const s = String(v == null ? '' : v).trim().toLowerCase();
  return s !== '' && s !== '0' && s !== 'faux' && s !== 'false';
}
/** Dates de l'ERP : JJ/MM/AAAA ou AAAAMMJJ. */
function date_(v) {
  const s = String(v || '').trim();
  let m = s.match(/^(\d{2})\/(\d{2})\/(\d{4})/);
  if (m) return new Date(+m[3], +m[2] - 1, +m[1]);
  m = s.match(/^(\d{4})(\d{2})(\d{2})/);
  if (m) return new Date(+m[1], +m[2] - 1, +m[3]);
  return null;
}
