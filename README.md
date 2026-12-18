# Jonas International — Site de commande B2B

Site de commande pour les magasins et enseignes clients de Jonas France (commande **au colis ou à la palette**).
HTML + CSS + JavaScript natif, sans compilation. Responsive : téléphone (390 px) → ordinateur (1400 px).

## Lancer le site

Le catalogue est chargé depuis `produits.json` : il faut passer par un serveur web (un double-clic sur `index.html` ne suffit pas).

```bash
python3 -m http.server 8000
# puis ouvrir http://localhost:8000
```

N'importe quel hébergement de fichiers statiques convient (Netlify, OVH, serveur interne…).

## Back-office : présentation des produits

`#/admin` (lien « Back-office » dans l'Espace client, pour un client `admin`). Quatre écrans :

- **Onglets & ordre** : onglets du menu (un par rayon de l'ERP + onglets créés à la main, ex. « Spécial Noël »), ordre des onglets, renommer, masquer, supprimer ; ordre des produits dans chaque onglet (⤒ en premier, ↑, ↓), ajout d'un produit à un onglet (un produit peut être dans plusieurs onglets).
- **Glisser-déposer** (souris et doigt) : poignée ⠿ pour changer l'ordre des produits dans un onglet ou l'ordre des onglets ; lâcher un produit sur un onglet de la colonne de gauche l'y ajoute (en tête). Les flèches restent pour le clavier.
- **Produits** : par produit, « Ne pas présenter ce produit », « Présenter même en rupture », onglets où il apparaît, et « Présenter à » : tous les clients, ou seulement certaines catégories tarifaires et/ou certains n° de clients.
- **Groupes de produits** : un groupe réunit des références et/ou des familles entières, réservé à des catégories ou des clients (ou masqué).
- **Aperçu client** : voir le site comme une catégorie ou un n° de client, pour vérifier.

Réglages : `presentation.json` (publié) + navigateur de l'administrateur (démo). En production : tables Supabase proposées dans `supabase/presentation.sql` (non appliqué), écriture réservée à `lea_admins`.

## Connexion à l'ERP

Le site lit le catalogue (articles, familles → rayons, stock, prix de la catégorie du client, PVC, CBM et dimensions carton, photos) via `CONFIG.sourceCatalogue` dans `js/app.js`.

**Connecteur : `tools/sync_erp.py`** — lit les exports **XML** de l'ERP (`ERP_MOBILE` : `<Table>_NNN.zip`, XML ISO-8859-1) en flux ; ≈ 10 s pour les 30 000 articles. Liste blanche de colonnes : jamais de prix d'achat, PRMP ni marges.

```bash
python3 tools/sync_erp.py --erp "/chemin/vers/ERP_MOBILE" --sortie data/catalogue-erp.json --categorie MAA26 --photos photos.csv
```

À lancer chaque soir après l'export de 20 h (Planificateur de tâches Windows ou cron, sur un poste où le Drive partagé est synchronisé), puis copier `data/catalogue-erp.json` sur l'hébergement du site.

- `VolumeArticle` = CBM du carton (m³) ; `Largeur` / `Hauteur` / `Profondeur` = dimensions du carton (m).
- Références `FOB_` : le prix ERP (888) est ignoré.
- `photos.csv` (facultatif) : `reference;rang;url` (ex. export de la table Supabase `lea_photos`).

**Dépôt public : `data/` n'est pas versionné** (prix et stock réels). Sans ce fichier, le site affiche le catalogue de démonstration `produits.json`.

`tools/apps-script/` (ancienne version, lecture des TSV) : Apps Script ne peut pas lire les XML (plus de 200 Mo décompressés pour les articles).

## Structure

| Fichier | Rôle |
|---|---|
| `index.html` | Gabarit commun : bande noire, en-tête, menu des rayons, pied de page, boutons flottants, panier, assistant |
| `css/styles.css` | Charte (noir #111, rouge #E2321F, jaune #F2C230, fond blanc), mobile d'abord |
| `js/app.js` | Pages, carte produit, panier, carrousel, recherche, import Excel, assistant. Réglages en haut du fichier (`CONFIG`) |
| `produits.json` | Client connecté, rayons, sélections et produits |
| `images/` | Logos, visuels, photos produits (`images/produits/<réf>.jpg`) |

## Pages (adresse après `#`)

- `#/` accueil · `#/rayon/menage` page rayon · `#/selection/nouveautes` (`imbattables`, `top-ub`)
- `#/catalogue` · `#/recherche?q=…` · `#/marque/Ultranet`
- `#/reassort` Réassort Express · `#/reliquats` Mes Reliquats (bouton retiré, page conservée) · `#/import` Import Excel · `#/compte` Espace client

## Fiche produit

`#/produit/<réf>` : on y entre en cliquant sur la photo ou le nom d'un produit (cartes, panier). Elle montre :

- fil d'Ariane (rayon › sous-catégorie), grande photo, marque, désignation, réf. et EAN ;
- disponibilité (En stock + quantités en pièces / colis / palettes, Rupture, ou Uniquement en FOB) ;
- les blocs d'achat du mode choisi (colis / palette, Trade Pal, FOB) ;
- les caractéristiques : colisage, palettisation (colis par couche × couches), prix colis / palette / camion, PVC, marge, stock disponible avec sa date, famille ERP, produit permanent ;
- l'offre FOB (port, prix au MOQ, MOQ, prix et quantité 20' complet, volume carton) pour les clients autorisés ;
- 4 produits du même rayon.

**Médias, documents, CBM** (champs de `produits.json`, tous facultatifs) :

- `photos` : liste illimitée de chemins d'images (ex. `["images/produits/12385.jpg", "images/produits/12385-2.jpg", …]`). Sans ce champ : `images/produits/<réf>.jpg`. Galerie avec miniatures, flèches, glisser du doigt et compteur.
- `videos` : liste de `{ "titre", "url" }`. Un fichier `.mp4` / `.webm` du site est lu dans la galerie ; un lien YouTube / Vimeo s'ouvre dans un nouvel onglet.
- `documents` : liste de `{ "titre", "fichier", "type" }` (fiche technique, FDS, certificat…).
- `cbmColis` (m³ par colis) et `dimensionsColis` `{ "l", "w", "h" }` en cm. Le CBM palette est calculé (CBM colis × colis par palette). Pour les produits FOB, le CBM vient de `fob.volumeCarton`.

Fiches produit PDF : `python3 tools/generer_fiches.py` régénère `docs/<réf>-fiche-produit.pdf` (sans prix) à partir de `produits.json`.

Démo : photos d'ambiance du kit ajoutées sur 12385, 18885, JO077, MG076 ; `videos/12385-presentation.mp4` est un diaporama de démonstration fait avec les photos du kit.

Données ERP reprises du connecteur Stock Jonas (stock arrêté au 27 octobre 2026) : `familleErp`, `stockDispo`, `cartonsParCouche`, `couches`, et EAN / colisage / palettisation manquants de MG073, JO013 et JCB031.

## Mes statistiques

`#/stats` (carte sur l'accueil, lien dans l'Espace client), à partir de `historique.json` (commandes du client : n°, date, lignes réf / type / quantité ; **données de démonstration** à remplacer par l'export ERP) :

- chiffres clés sur 6 mois (montant HT aux prix actuels, nombre de commandes, commande moyenne, dernière commande) ;
- graphique du montant commandé par mois (mois en cours en rouge, infobulle au survol / toucher, tableau des données) ;
- **conseil de réassort** par référence : rotation = pièces commandées / jours depuis la 1re commande ; stock magasin estimé = dernière commande − rotation × jours écoulés ; « À commander » si ≤ 7 jours de couverture, « À prévoir » si ≤ 21 jours ; suggestion = 1 mois de rotation arrondi au colis ; alternative proposée si le produit est en rupture chez Jonas. C'est une estimation : le site ne connaît pas les ventes en magasin ;
- dernières commandes avec bouton « Recommander ».

## Règles de calcul

- Prix palette = prix colis unitaire × 0,95, arrondi au centime (calculé, pas stocké).
- Total panier = Σ (colis × pièces/colis × prix unitaire) + Σ (palettes × pièces/palette × prix palette).
- Marge = (PVC HT − prix unitaire) / PVC HT, avec PVC HT = PVC TTC / 1,20.
- Donnée manquante (`null` dans `produits.json`) : affichage « X,XX € » / « X pces ». Le produit reste commandable ; sa ligne est marquée « prix à confirmer » et n'entre pas dans le total.
- `paletteDisponible: false` : le + palette est désactivé (« Rupture »).

## Affichage selon le stock

| Produit | Standard / Trade Pal / Trade Truck | FOB |
|---|---|---|
| En stock | Affiché, commandable | Affiché s'il a une offre `fob` |
| Hors stock, **permanent** (`permanent: true`) | Toujours affiché, badge « RUPTURE », ajout bloqué | Affiché s'il a une offre `fob` |
| Hors stock, **non permanent** | Masqué | Affiché (offre `fob`) |
| **Uniquement FOB** (`fobSeulement: true`) | Masqué | Affiché |

`enStock` vient du stock dispo de l'ERP (> 0). `permanent` et `fobSeulement` sont à renseigner par Jonas (démo : tous les produits du kit sont permanents ; 2750 est en rupture, comme dans l'ERP).

**Accès FOB sur autorisation** : `client.autorisationFob`. Sans autorisation, le bouton FOB affiche « Sur autorisation » et renvoie vers le commercial.

## Modes d'achat

Sélecteur en haut de toutes les pages (dans l'en-tête, et dans la barre compacte au défilement sur ordinateur) :

- **Standard** : au colis ou à la palette, cartes avec les deux blocs.
- **Trade Pal** : achat à la palette uniquement. Chaque carte affiche le prix à la palette et le prix au camion complet (`prixCamion`, 33 palettes ; grille à fournir). Seul le bloc palette est affiché, et les produits en rupture palette sont masqués. Le panier montre le remplissage du camion (palettes / 33).
- **Trade Truck** (désactivé pour l'instant : `CONFIG.tradeTruckActif = false`, le code reste en place) (camion complet, MOQ 1 camion) : seuls les produits `eligibleCamion: true` sont affichés. 1 camion = `palettesParCamion` palettes (33 par défaut, `CONFIG.palettesParCamion`) × pièces par palette, au prix `prixCamion`.

Champs ajoutés dans `produits.json` : `eligibleCamion` (désigné par Jonas ; activé pour la démo sur 12385, MG076, 18885, JO095, JO094, JO098), `prixCamion` (grille tarifaire à fournir ; vide = « prix à confirmer »), `palettesParCamion` (facultatif).

## Panier

Le panier montre la composition de tout ce qui est commandé :

- **Au colis** ;
- **À la palette**, avec le camion en cours de remplissage (palettes / 33, case par case) ;
- **Trade Truck**, détail de chaque camion complet (33 palettes × pièces par palette) ;
- **Conteneurs FOB**, un par port : taille, jauge en m³, MOQ, composition (cartons, m³, $), bouton « Réserver ce conteneur ».

Le total en € HT couvre la commande en stock ; les conteneurs FOB sont totalisés à part, en dollars, et réservés séparément.

## Offre FOB

Mode **FOB** dans l'en-tête. Le catalogue garde la même structure (rayons, sous-catégories, sélections, recherche, tri) ; en mode FOB :

- seuls les produits qui ont un bloc `fob` sont affichés, y compris **tous les produits hors stock** (`enStock: false`). Ces derniers n'apparaissent dans aucun autre mode ;
- chaque carte indique son **port de départ**, et des pastilles permettent de **filtrer par port** ;
- prix FOB en dollars US par pièce (`fob.prixFob`), carton = `piecesColis` pièces et `fob.volumeCarton` m³.

**Par référence** : `fob.moqCartons` (MOQ de la référence, en cartons) au prix `fob.prixFob`, et `fob.prixConteneur20` = prix à la pièce pour un conteneur 20' complet de ce produit. Le premier + ajoute directement le MOQ ; sous le MOQ, la référence est retirée. Le prix 20' s'applique automatiquement à une ligne dès qu'elle remplit à elle seule un 20' (28 m³ × 90 %).

**MOQ : 1 conteneur complet par port.** Ajouter un produit crée ou remplit automatiquement le conteneur de son port. Le client choisit 20', 40' ou 40' HC (volumes utiles 28 / 58 / 68 m³ dans `fob.conteneurs`). Le + ajoute `fob.pasCartons` cartons (50) sans dépasser le volume ; « Compléter le conteneur » remplit l'espace restant. « Réserver ce conteneur » s'active à partir de `fob.remplissageMin` (90 %) ; la demande n'est envoyée nulle part pour l'instant (à brancher).

Les 7 produits `FOB-EX-…` sont des **exemples fictifs** (`exemple: true`, sans photo) à remplacer par les vrais produits hors stock.

## À compléter / brancher

- `produits.json` : les champs `null` (prix, EAN, pièces par palette…). À régénérer chaque soir à 20 h depuis l'ERP.
- `js/app.js` → `CONFIG.numeroWhatsApp` (lien `wa.me`), `CONFIG.historique` (Réassort Express) et `CONFIG.reliquats` : données de démonstration à remplacer par l'ERP.
- `CONFIG.panierInitial` : panier de démonstration (2 colis MG076 = 16,80 € HT, comme la maquette). Mettre `[]` en production.
- Bouton « Valider la commande » : envoi vers l'ERP ou le commercial (voir `checkout-btn` dans `app.js`).
- Assistant IA : la fonction `repondre()` répond à partir du catalogue local. La remplacer par un appel à un vrai assistant.
- Pied de page : adresses `[EMAIL]`, pages Mentions légales et CGV.
- Bandeau photo de rayon : seul Ménage en a un (`images/rayons/menage-*.jpg`). Pour un autre rayon, ajouter `<id>-ordinateur.jpg` / `<id>-telephone.jpg` et l'activer dans `pageRayon()`.
- Import Excel : les fichiers `.xlsx` sont lus avec SheetJS, chargé à la demande depuis cdnjs. Les `.csv` et le copier-coller marchent hors ligne.

## Photos (Supabase)

Les photos sont dans le bucket Supabase `lea-photos` (public en lecture), rangées en `REFERENCE/1.jpg`, `REFERENCE/2.jpg`…
Pour mettre à jour le catalogue avec les photos :

```bash
python3 -I tools/photos_supabase.py data/catalogue-erp.json photos.csv      # recense les photos (≈ 4 min)
python3 tools/sync_erp.py --erp <dossier XML> --sortie data/catalogue-erp.json --categorie MAA26 --photos photos.csv
```

Le site affiche des images redimensionnées (1000 px, HD) via l'URL de rendu Supabase.
Les e-mails du pied de page se règlent dans `CONFIG.contacts` (js/app.js) ; laissés vides, ils ne s'affichent pas.

## Bannières des rayons et photos de l'aperçu

- `python3 -I tools/bannieres_rayons.py data/catalogue-erp.json images/rayons` compose une bannière pleine largeur par rayon (photos d'ambiance des produits en stock, sans fond blanc). Liste des rayons concernés : `CONFIG.bannieresRayons`.
- `python3 -I tools/photos_apercu.py data/catalogue-erp.json data/hd` embarque toutes les photos en HD (720 px pour la principale, 600 px pour les suivantes), en paquets chargés à la demande. Elles ne servent que si les photos Supabase sont bloquées (aperçu claude.ai) ; le vrai site affiche directement les photos Supabase.

## Espace administrateur (#/admin)

Tableau de bord en tuiles (produits en ligne, sans photo, marges négatives, masqués, réservés, pastilles, FOB sans port, ruptures), puis :
- **Rayons & emplacements** : créer un rayon, changer sa photo, glisser-déposer l'ordre des produits ;
- **Fiche produit** : masquer, présenter en rupture, pastille (NEW, BEST, TOP, PROMO, DÉSTOCKAGE, EXCLU), nom et description, rayons,
  clients autorisés / clients bloqués, photos (ordre, 1re photo, suppression, ajout par fichier ou adresse), PVC, prix forcé par grille, FOB (port, prix, MOQ, volume) ;
- **Groupes de produits** : réserver ou bloquer une gamme pour des catégories / clients ;
- **Contrôle des prix** : les 15 grilles tarifaires de l'ERP, marges négatives ou faibles, prix forcés ;
- **Ports & clients** : ports FOB, catégories de clients ;
- **Aperçu client** : voir le site comme une catégorie ou un client.

Les grilles viennent de `python3 tools/sync_erp.py … --grilles data/grilles-erp.json`.
Démo : les réglages sont gardés dans le navigateur (bouton « Télécharger les réglages » → `presentation.json`).
En production : réglages, photos ajoutées et grilles dans Supabase, avec accès réservé aux administrateurs
(un fichier statique de grilles serait lisible par n'importe quel visiteur).

## Accès administrateur (sécurité)

- Aucun lien vers l'espace administrateur sur le site client. Accès par l'adresse `…/#/admin`, puis **connexion Google** (Supabase Auth).
- Seuls les e-mails actifs de `lea_admins` passent : fonction `est_admin()` dans `supabase/admin.sql` (à exécuter une fois dans Supabase).
- Le listing clients (groupe, code, identifiant, e-mail, dernière connexion, CA 12 mois, objectif) et le référencement d'un client
  viennent des fonctions `admin_clients()` / `admin_referencement()` : rien n'est dans un fichier du site.
- En ligne, les grilles tarifaires sont lues par `admin_grilles()`. **Ne pas déployer `data/grilles-erp.json`** sur le site public.
- Dans Supabase → Authentication → URL Configuration, ajouter l'adresse du site aux « Redirect URLs » (retour de la connexion Google).

## Arrivages

`data/arrivages.json` : prochaine date et quantité attendue par référence, tirées de `lea_arrivages` (requête dans `tools/arrivages.sql`).
Page « Arrivages » dans le menu ; ligne « En route / Commandé · arrivée le … » sur les cartes des produits en rupture.
Un produit en rupture est masqué, sauf en FOB et sauf « Présenter même en rupture » coché dans l'espace administrateur.

## Excel

- Client (« Import / export Excel ») : export du catalogue (tout, un rayon, les arrivages) avec ses prix, export du panier, import d'une commande.
- Administrateur : export des réglages produits (une ligne par produit, prix forcés par grille), modification, réimport : seules les cellules modifiées s'appliquent.
