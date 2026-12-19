# Appli Jonas — iPhone et Android (Samsung)

Même code que le site (`index.html`, `css/`, `js/`, `images/`), emballé avec **Capacitor 9** :
une seule base à maintenir pour le site, l'iPhone et l'Android. Prix, stock et comptes viennent de Supabase,
comme sur le site ; le dossier `data/` n'est jamais embarqué.

- Identifiant de l'appli : `fr.jonas.commande` — nom affiché : **Jonas**
- Fonctions natives : scanner de codes-barres (ML Kit), appareil photo (sourcing), écran de démarrage, barre d'état
- Connexion : e-mail, n° client ou identifiant + **code à 6 chiffres** reçu par e-mail (Google est masqué dans l'appli : Google refuse la connexion dans une appli intégrée)

## Mettre à jour l'appli après un changement du site

```bash
cd mobile
npm install            # la première fois
npm run sync           # copie le site dans www/ puis met à jour android/ et ios/
```

Capacitor 9 demande **Node 24** (`npx -p node@24 …` si la machine a une version plus ancienne).

## Android (Samsung) — Google Play

1. `npm run apk` → APK de test dans `android/app/build/outputs/apk/debug/` (à installer directement sur un téléphone).
2. Pour le Play Store : Android Studio › *Build › Generate Signed App Bundle* (fichier `.aab`), avec une clé de signature
   **à conserver précieusement** (sans elle, plus de mise à jour possible).
3. Compte **Google Play Console** (25 $ une fois) au nom de Jonas France, fiche de l'appli, captures d'écran, politique de confidentialité.
4. Pour une diffusion réservée aux clients : test fermé, ou appli privée via Google Play géré.

## iPhone — App Store

Nécessite un **Mac avec Xcode** (ou un service de compilation en ligne comme Codemagic / Ionic Appflow).

1. `npm run ios` → ouvre le projet dans Xcode (dépendances via Swift Package Manager, pas de CocoaPods).
2. Compte **Apple Developer** (99 $/an) au nom de Jonas France — demande le numéro **D-U-N-S** (gratuit, 1 à 2 semaines).
3. Xcode › *Signing & Capabilities* : équipe Jonas France ; puis *Product › Archive* et envoi sur App Store Connect.
4. Diffusion :
   - **publique** : l'appli apparaît dans l'App Store (validation Apple ; le scanner et l'appareil photo justifient une appli plutôt qu'un simple site) ;
   - **privée (B2B)** : « appli sur mesure » via Apple Business Manager, visible seulement par les clients invités.

## Icônes et écran de démarrage

Sources dans `assets/` (générées depuis le logo). Pour les régénérer :
`npx -p node@24 -p @capacitor/assets@3 capacitor-assets generate --iconBackgroundColor '#111111' --splashBackgroundColor '#111111'`

## Réglage Supabase indispensable

Dans Supabase › *Authentication › Email Templates › Magic Link*, ajouter le code dans l'e-mail, par exemple :
`Votre code de connexion : {{ .Token }}` — sans lui, le client ne reçoit que le lien, qui ouvre le navigateur et pas l'appli.
