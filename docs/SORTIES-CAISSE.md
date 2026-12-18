# Sorties de caisse des clients → site Jonas

Objectif : connaître ce que chaque magasin vend réellement (sell-out) pour calculer son rythme de vente,
proposer son forecast et ses quantités, lui rappeler quand recommander, et éclairer les achats Jonas.

## Trois façons de recevoir les ventes

| Façon | Pour qui | Mise en place |
|---|---|---|
| **1. Dépôt sur le site** | Tout client, tout de suite | « Piloter mon activité » → « Déposer un export de caisse » (CSV ou Excel). Rien à installer. |
| **2. E-mail automatique** | Caisses qui savent envoyer un rapport par e-mail (la plupart) | Le client programme l'envoi quotidien de l'export des ventes à **caisse@jonas-france.com**, depuis l'adresse de son compte. Le script `tools/apps-script/SortiesCaisse.gs` lit la boîte toutes les heures et range les ventes dans Supabase. |
| **3. API** | Éditeurs de caisse qui peuvent appeler un service web | `POST /functions/v1/sorties-caisse` avec une clé par client (`supabase/functions/sorties-caisse`). |

## Format accepté (souple)

Une ligne par article vendu (par jour ou par ticket) ; colonnes reconnues par leur nom :
- **code-barres** (EAN / gencod) ou **référence** Jonas — obligatoire ;
- **quantité** — obligatoire ;
- **date** (18/12/2026, 2026-12-18…) — sinon la date du jour ;
- **montant TTC** — facultatif.

Sans ligne d'en-tête : colonne 1 = code, colonne 2 = quantité, colonne 3 = date.
Les articles qui ne sont pas des produits Jonas sont ignorés.

## À faire pour activer l'e-mail et l'API

1. Exécuter `supabase/admin.sql` (tables `site_comptes`, `site_sorties_caisse`, fonctions).
2. Créer l'adresse **caisse@jonas-france.com** (ou un alias Gmail) et installer le script Apps Script (voir en-tête du fichier).
3. Renseigner l'e-mail de chaque client dans l'espace administrateur → Clients (c'est ainsi que l'expéditeur est reconnu).
4. API : `supabase functions deploy sorties-caisse --no-verify-jwt`, puis générer une clé par client
   et enregistrer son empreinte SHA-256 dans `site_comptes.api_cle_sha256`.
