> **Remplacé par `tools/sync_erp.py`** : l'ERP exporte désormais en XML (archives `<Table>_NNN.zip`). Ces XML dépassent les limites d'Apps Script (plus de 200 Mo décompressés pour les articles). Ce script ne lit que les TSV, tant qu'ils sont encore produits.

# Connecteur ERP → site (Google Apps Script)

Ce script lit chaque nuit les exports de l'ERP déposés dans le Drive (`ERP_MOBILE`) et les photos (`Photos`, `Photos FOB_`), puis publie le catalogue du site : articles, familles, stock, prix de vente HT, PVC conseillé, photos.

**Jamais publiés** : prix d'achat, PRMP, marges, coefficients, champs confidentiels. Le script ne lit que les colonnes de la liste blanche `COLONNES_ARTICLE`.

## Installation (une fois, ≈ 10 minutes)

1. Ouvrir https://script.google.com avec un compte qui a accès au Drive partagé, puis **Nouveau projet**. Le nommer « Catalogue site Jonas ».
2. Remplacer le contenu de `Code.gs` par celui de `Catalogue.gs`.
3. Dans `CONFIG` :
   - `cleAcces` : choisir une clé (une phrase au hasard) ;
   - `dossierSortie` : ID d'un dossier Drive où ranger les JSON générés (sinon ERP_MOBILE) ;
   - `categorieParDefaut` : catégorie tarifaire à appliquer par défaut (vide = PrixVente de l'article).
4. Exécuter `genererCatalogue` une première fois (accepter les autorisations Drive). Le journal affiche le nombre d'articles.
   - Si les accents sont abîmés : `encodageTsv: 'ISO-8859-1'`, puis relancer.
5. Exécuter `installerDeclencheur` : génération automatique chaque jour à 21 h (après l'export de 20 h).
6. **Déployer** → Nouveau déploiement → type **Application Web** → Exécuter en tant que : *Moi* ; Accès : *Tout le monde*. Copier l'URL `…/exec`.
7. Dans le site, `js/app.js` → `CONFIG.sourceCatalogue` :
   ```js
   sourceCatalogue: 'https://script.google.com/macros/s/XXXX/exec?cle=VOTRE-CLE',
   ```
   Ajouter `&categorie=XX` pour appliquer la grille tarifaire d'une catégorie de client.

## Photos

Le site affiche les photos du Drive via leur lien (`drive.google.com/thumbnail?id=…`). Pour qu'elles s'affichent chez les clients, partager **uniquement** les dossiers `Photos` et `Photos FOB_` en « Tous les utilisateurs disposant du lien — Lecteur ».

Ne jamais partager `ERP_MOBILE` ni les JSON générés : ils sont lus par le script, pas par le public.

Nommage reconnu : `REF.jpg` (photo principale), `REF$1.jpg`, `REF$2.jpg`… (photos suivantes). `FOB_REF…` est aussi rattaché à `REF`.

## Ce que le site en fait

- Rayons = super-familles (code famille `2501` Maison, `2502` Ménage, `2503` Cuisine, `2504` Beauté, `2505` Textile, `2506` Épicerie, `2507` Bagagerie, `2508` Bazar, `2509` Loisirs) ; sous-catégories = familles.
- Marque : tirée de la désignation (« Tampons à récurer x 4 - ultranet » → Ultranet).
- Références `FOB_…` : visibles uniquement en mode FOB (port, prix FOB et volume carton restent à fournir).
- Les données du kit (photos locales, PVC, documents, vidéos) complètent l'ERP pour les mêmes références.

## Limites connues

- **Sécurité** : la clé est visible dans le code du site ; elle évite seulement les curieux. Les prix par catégorie seront vraiment protégés quand la connexion client sera en place (le site demandera la catégorie du client connecté).
- **Statut « permanent »** : pas encore identifié dans l'ERP (peut-être `EtatCommArticle`). Réglage provisoire `CONFIG.permanentParDefaut` dans le site.
- Script écrit d'après les noms de colonnes des exports (`info.json`) : à valider au premier lancement (étape 4).
