# Sorties de caisse des clients → site Jonas

Objectif : connaître ce que chaque magasin vend réellement (sell-out) pour calculer son rythme de vente,
proposer son forecast et ses quantités, lui rappeler quand recommander, et éclairer les achats Jonas.

## La plus simple : le client donne sa clé API (en place)

« Piloter mon activité » → « Connecter ma caisse » : le client choisit son logiciel, colle sa clé, coche l'accord.
1. La fonction `connecter-caisse` vérifie la clé auprès du logiciel (Square : vérification immédiate) ;
2. la clé est chiffrée dans **Supabase Vault** (jamais dans le site ni dans le navigateur) ;
3. Jonas valide la connexion dans l'espace administrateur → onglet « Caisses connectées » ;
4. chaque nuit à 3 h 17 (tâche `pg_cron` « recuperer-caisses »), la fonction `recuperer-caisses` récupère les ventes
   de la veille (les 8 dernières semaines la première fois) et les range dans `site_sorties_caisse`.

Connecteurs disponibles : **Square**. Les autres logiciels (SumUp, Zettle, Lightspeed, Hiboutik, Tiller, Zelty, Cashpad…) :
la clé est enregistrée avec le statut « connecteur à développer » ; l'onglet admin montre lesquels sont les plus demandés.
Ajouter un connecteur = un objet `{ nom, verifier, ventes }` dans `supabase/functions/_partage/connecteurs.ts`, puis redéployer les deux fonctions.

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
